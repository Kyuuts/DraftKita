-- DraftKita: skema awal (enum, tabel, index, trigger, fungsi poin)
-- Sumber: ARCHITECTURE.md bagian 4.

-- ============ ENUM ============
CREATE TYPE user_role AS ENUM ('penulis', 'dospem');

CREATE TYPE article_status AS ENUM (
  'PENDING_APPROVAL',
  'REJECTED',
  'IN_PROGRESS',
  'REVISION_NEEDED',
  'READY_TO_PUBLISH',
  'SUBMITTED',
  'PUBLISHED'
);

CREATE TYPE publish_substatus AS ENUM (
  'SUBMITTED',
  'UNDER_REVIEW',
  'LOA',
  'PUBLISHED'
);

CREATE TYPE version_type AS ENUM ('draft', 'feedback');

-- ============ TABEL ============

-- Profil pengguna. id merujuk ke auth.users.id dari Supabase Auth.
CREATE TABLE users (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  role          user_role NOT NULL,
  points        INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  quota_limit   INTEGER NULL CHECK (quota_limit IS NULL OR quota_limit > 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE articles (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  supervisor_id      UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title              TEXT NOT NULL,
  theory_summary     TEXT NOT NULL,
  status             article_status NOT NULL DEFAULT 'PENDING_APPROVAL',
  journal_target     TEXT NULL,
  publish_substatus  publish_substatus NULL,
  doi_link           TEXT NULL,
  will_submit        BOOLEAN NOT NULL DEFAULT FALSE,
  supervisor_note    TEXT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (author_id <> supervisor_id)
);

CREATE INDEX idx_articles_author ON articles(author_id);
CREATE INDEX idx_articles_supervisor ON articles(supervisor_id);
CREATE INDEX idx_articles_status ON articles(status);

-- Riwayat versi file. Tidak pernah menimpa data lama.
CREATE TABLE article_versions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id      UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  uploaded_by     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version_number  INTEGER NOT NULL CHECK (version_number > 0),
  type            version_type NOT NULL,
  file_url        TEXT NOT NULL,
  notes           TEXT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, type, version_number)
);

CREATE INDEX idx_versions_article ON article_versions(article_id, created_at);

CREATE TABLE article_sources (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id          UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  added_by            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title               TEXT NOT NULL,
  source_url_or_file  TEXT NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sources_article ON article_sources(article_id, created_at);

CREATE TABLE point_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id  UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, article_id, reason)
);

CREATE INDEX idx_point_logs_user ON point_logs(user_id, created_at);

-- Log perubahan status untuk audit.
CREATE TABLE article_status_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id  UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  from_status article_status NULL,
  to_status   article_status NOT NULL,
  changed_by  UUID NOT NULL REFERENCES users(id),
  note        TEXT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_history_article ON article_status_history(article_id, created_at);

-- ============ TRIGGER updated_at ============
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER articles_touch
BEFORE UPDATE ON articles
FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ============ FUNGSI POIN (atomik) ============
-- Hanya dipanggil server (service role). Poin tidak cair dua kali karena
-- unique constraint (user_id, article_id, reason).
CREATE OR REPLACE FUNCTION award_points(
  p_user_id UUID,
  p_article_id UUID,
  p_reason TEXT,
  p_amount INTEGER
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.point_logs (user_id, article_id, reason, amount)
  VALUES (p_user_id, p_article_id, p_reason, p_amount)
  ON CONFLICT (user_id, article_id, reason) DO NOTHING;

  IF FOUND THEN
    UPDATE public.users SET points = points + p_amount WHERE id = p_user_id;
  END IF;
END;
$$;

-- Fungsi transisi status. Semua langkah dalam satu transaksi:
-- update status, catat riwayat, beri poin jika perlu.
-- Mengembalikan true jika berhasil, false jika transisi tidak sah.
CREATE OR REPLACE FUNCTION transition_article_status(
  p_article_id UUID,
  p_actor_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_journal_target TEXT DEFAULT NULL,
  p_substatus publish_substatus DEFAULT NULL,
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

-- Fungsi publik dibatasi. Fungsi hanya dipanggil lewat service role.
REVOKE ALL ON FUNCTION award_points(UUID, UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, publish_substatus, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION award_points(UUID, UUID, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION transition_article_status(UUID, UUID, TEXT, TEXT, TEXT, publish_substatus, TEXT) TO service_role;
