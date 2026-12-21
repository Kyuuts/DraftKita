-- DraftKita: kolom published_at untuk urutan riwayat artikel terbit.
-- Diisi saat artikel bertransisi ke PUBLISHED.

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NULL;

-- Isi data lama: pakai waktu pertama kali masuk PUBLISHED di riwayat status.
UPDATE public.articles a
SET published_at = COALESCE(
  (
    SELECT min(h.created_at)
    FROM public.article_status_history h
    WHERE h.article_id = a.id AND h.to_status = 'PUBLISHED'
  ),
  a.updated_at
)
WHERE a.status = 'PUBLISHED' AND a.published_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_articles_published_at
  ON public.articles (published_at DESC)
  WHERE published_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.transition_article_status(
  p_article_id UUID,
  p_actor_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_journal_target TEXT DEFAULT NULL,
  p_substatus public.publish_substatus DEFAULT NULL,
  p_doi_link TEXT DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_article public.articles%ROWTYPE;
  v_actor_role public.user_role;
  v_to public.article_status;
BEGIN
  SELECT * INTO v_article FROM public.articles WHERE id = p_article_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ARTIKEL_TIDAK_ADA';
  END IF;

  SELECT role INTO v_actor_role FROM public.users WHERE id = p_actor_id;

  -- Tentukan status tujuan dan aktor yang sah.
  CASE p_action
    WHEN 'accept_title' THEN
      v_to := 'IN_PROGRESS';
      IF v_article.status <> 'PENDING_APPROVAL' OR v_actor_role <> 'dospem' OR v_article.supervisor_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'reject_title' THEN
      v_to := 'REJECTED';
      IF v_article.status <> 'PENDING_APPROVAL' OR v_actor_role <> 'dospem' OR v_article.supervisor_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'resubmit' THEN
      v_to := 'PENDING_APPROVAL';
      IF v_article.status <> 'REJECTED' OR v_actor_role <> 'penulis' OR v_article.author_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'request_revision' THEN
      v_to := 'REVISION_NEEDED';
      IF v_article.status <> 'IN_PROGRESS' OR v_actor_role <> 'dospem' OR v_article.supervisor_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'upload_draft' THEN
      v_to := 'IN_PROGRESS';
      IF v_article.status <> 'REVISION_NEEDED' OR v_actor_role <> 'penulis' OR v_article.author_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'recommend_publish' THEN
      v_to := 'READY_TO_PUBLISH';
      IF v_article.status <> 'IN_PROGRESS' OR v_actor_role <> 'dospem' OR v_article.supervisor_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'approve_publish' THEN
      v_to := 'SUBMITTED';
      IF v_article.status <> 'READY_TO_PUBLISH' OR v_actor_role <> 'penulis' OR v_article.author_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'update_progress' THEN
      v_to := 'SUBMITTED';
      IF v_article.status <> 'SUBMITTED' OR v_actor_role <> 'penulis' OR v_article.author_id <> p_actor_id THEN RETURN false; END IF;
    WHEN 'mark_published' THEN
      v_to := 'PUBLISHED';
      IF v_article.status <> 'SUBMITTED' OR v_actor_role <> 'penulis' OR v_article.author_id <> p_actor_id THEN RETURN false; END IF;
      -- Bukti wajib: link valid (http/https) atau nama jurnal target.
      IF coalesce(p_doi_link, v_article.doi_link) IS NULL
         OR coalesce(p_doi_link, v_article.doi_link) !~* '^https?://.+' THEN
        IF coalesce(p_journal_target, v_article.journal_target) IS NULL THEN
          RAISE EXCEPTION 'BUKTI_TIDAK_VALID';
        END IF;
      END IF;
    ELSE
      RAISE EXCEPTION 'AKSI_TIDAK_DIKENAL';
  END CASE;

  -- Update artikel.
  UPDATE public.articles SET
    status = v_to,
    supervisor_note = coalesce(p_note, supervisor_note),
    journal_target = coalesce(p_journal_target, journal_target),
    publish_substatus = CASE
      WHEN p_action = 'mark_published' THEN 'PUBLISHED'::public.publish_substatus
      WHEN p_action = 'update_progress' THEN coalesce(p_substatus, publish_substatus)
      WHEN p_action = 'approve_publish' THEN 'SUBMITTED'::public.publish_substatus
      ELSE publish_substatus
    END,
    doi_link = coalesce(p_doi_link, doi_link),
    published_at = CASE
      WHEN p_action = 'mark_published' THEN now()
      ELSE published_at
    END,
    will_submit = CASE WHEN p_action = 'approve_publish' THEN true ELSE will_submit END
  WHERE id = p_article_id;

  INSERT INTO public.article_status_history (article_id, from_status, to_status, changed_by, note)
  VALUES (p_article_id, v_article.status, v_to, p_actor_id, p_note);

  -- Poin.
  IF p_action = 'accept_title' THEN
    PERFORM public.award_points(v_article.author_id, p_article_id, 'TITLE_ACCEPTED', 10);
  ELSIF p_action = 'recommend_publish' THEN
    PERFORM public.award_points(p_actor_id, p_article_id, 'READY_TO_PUBLISH', 20);
  ELSIF p_action = 'mark_published' THEN
    PERFORM public.award_points(v_article.author_id, p_article_id, 'ARTICLE_PUBLISHED', 100);
    PERFORM public.award_points(v_article.supervisor_id, p_article_id, 'ARTICLE_PUBLISHED', 100);
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, public.publish_substatus, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, public.publish_substatus, TEXT) TO service_role;
