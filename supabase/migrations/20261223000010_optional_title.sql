-- DraftKita: judul artikel boleh kosong sampai dospem ACC.
-- Penulis bisa meminta arahan judul saat mengajukan atau mengajukan ulang.
-- Dospem bisa mengisi atau mengubah judul saat menekan ACC.
-- Saat mengajukan ulang, penulis bisa memperbaiki judul, ringkasan, dan file.

-- ============ KOLOM ============
ALTER TABLE public.articles ALTER COLUMN title DROP NOT NULL;

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS title_source TEXT NULL
  CHECK (title_source IS NULL OR title_source IN ('penulis', 'dospem'));

UPDATE public.articles
SET title_source = 'penulis'
WHERE title IS NOT NULL AND title_source IS NULL;

-- Judul wajib terisi setelah pengajuan di-ACC.
ALTER TABLE public.articles
  ADD CONSTRAINT articles_title_required
  CHECK (title IS NOT NULL OR status IN ('PENDING_APPROVAL', 'REJECTED'));

-- ============ TRANSISI STATUS ============
-- Parameter baru: p_title (judul final saat ACC) dan p_title_source.
DROP FUNCTION IF EXISTS public.transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, public.publish_substatus, TEXT);

CREATE OR REPLACE FUNCTION public.transition_article_status(
  p_article_id UUID,
  p_actor_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_journal_target TEXT DEFAULT NULL,
  p_substatus public.publish_substatus DEFAULT NULL,
  p_doi_link TEXT DEFAULT NULL,
  p_title TEXT DEFAULT NULL,
  p_title_source TEXT DEFAULT NULL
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
  v_new_title TEXT;
BEGIN
  SELECT * INTO v_article FROM public.articles WHERE id = p_article_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ARTIKEL_TIDAK_ADA';
  END IF;

  SELECT role INTO v_actor_role FROM public.users WHERE id = p_actor_id;

  v_new_title := NULLIF(btrim(coalesce(p_title, '')), '');

  -- Tentukan status tujuan dan aktor yang sah.
  CASE p_action
    WHEN 'accept_title' THEN
      v_to := 'IN_PROGRESS';
      IF v_article.status <> 'PENDING_APPROVAL' OR v_actor_role <> 'dospem' OR v_article.supervisor_id <> p_actor_id THEN RETURN false; END IF;
      -- Judul final wajib ada: dari dospem atau dari penulis.
      v_new_title := coalesce(v_new_title, v_article.title);
      IF v_new_title IS NULL THEN RETURN false; END IF;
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
    title = CASE WHEN p_action = 'accept_title' THEN v_new_title ELSE title END,
    title_source = CASE
      WHEN p_action = 'accept_title' THEN coalesce(p_title_source, title_source)
      ELSE title_source
    END,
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
  VALUES (
    p_article_id,
    v_article.status,
    v_to,
    p_actor_id,
    CASE
      WHEN p_action = 'accept_title' AND v_article.title IS DISTINCT FROM v_new_title
        THEN 'Judul diisi dospem saat ACC'
      ELSE p_note
    END
  );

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

REVOKE ALL ON FUNCTION public.transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, public.publish_substatus, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, public.publish_substatus, TEXT, TEXT, TEXT) TO service_role;

-- ============ AJUKAN ULANG ============
-- Satu transaksi: perbarui dospem, judul, ringkasan, status, dan (opsional)
-- versi draft baru. p_title: NULL = pakai judul lama, '' = kosongkan judul.
CREATE OR REPLACE FUNCTION public.resubmit_article(
  p_article_id UUID,
  p_actor_id UUID,
  p_supervisor_id UUID,
  p_title TEXT,
  p_theory_summary TEXT,
  p_file_url TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_article public.articles%ROWTYPE;
  v_role public.user_role;
  v_supervisor public.users%ROWTYPE;
  v_new_title TEXT;
  v_new_source TEXT;
  v_next INTEGER;
  v_version_id UUID;
  v_version_number INTEGER;
BEGIN
  SELECT * INTO v_article FROM public.articles WHERE id = p_article_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  END IF;

  SELECT role INTO v_role FROM public.users WHERE id = p_actor_id;
  IF v_role IS DISTINCT FROM 'penulis' OR v_article.author_id <> p_actor_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  END IF;

  IF v_article.status <> 'REJECTED' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_STATUS');
  END IF;

  SELECT * INTO v_supervisor FROM public.users WHERE id = p_supervisor_id;
  IF NOT FOUND OR v_supervisor.role <> 'dospem' OR p_supervisor_id = p_actor_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_SUPERVISOR');
  END IF;

  IF p_theory_summary IS NULL OR btrim(p_theory_summary) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_DATA');
  END IF;

  IF p_title IS NULL THEN
    v_new_title := v_article.title;
    v_new_source := v_article.title_source;
  ELSIF btrim(p_title) = '' THEN
    v_new_title := NULL;
    v_new_source := NULL;
  ELSE
    v_new_title := btrim(p_title);
    v_new_source := 'penulis';
  END IF;

  IF p_file_url IS NOT NULL THEN
    SELECT coalesce(max(version_number), 0) + 1 INTO v_next
    FROM public.article_versions
    WHERE article_id = p_article_id AND type = 'draft';

    INSERT INTO public.article_versions
      (article_id, uploaded_by, version_number, type, file_url, notes)
    VALUES
      (p_article_id, p_actor_id, v_next, 'draft', p_file_url, p_notes)
    RETURNING id, version_number INTO v_version_id, v_version_number;
  END IF;

  UPDATE public.articles SET
    supervisor_id = p_supervisor_id,
    title = v_new_title,
    title_source = v_new_source,
    theory_summary = btrim(p_theory_summary),
    status = 'PENDING_APPROVAL'
  WHERE id = p_article_id;

  INSERT INTO public.article_status_history
    (article_id, from_status, to_status, changed_by, note)
  VALUES
    (p_article_id, v_article.status, 'PENDING_APPROVAL', p_actor_id, NULL);

  RETURN jsonb_build_object(
    'ok', true,
    'status', 'PENDING_APPROVAL',
    'version_id', v_version_id,
    'version_number', v_version_number
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resubmit_article(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resubmit_article(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;
