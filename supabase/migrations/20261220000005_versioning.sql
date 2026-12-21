-- DraftKita: versi draft/feedback dengan nomor versi otomatis dalam transaksi.
-- Sumber: ARCHITECTURE.md bagian 4 (Nomor versi otomatis) dan TASKS.md bagian 5.
--
-- Fungsi ini mengunci baris artikel (FOR UPDATE), menghitung
-- version_number = max + 1 per (artikel, tipe), menyimpan versi, lalu
-- mengubah status + mencatat riwayat dalam satu transaksi.
-- Hanya dipanggil server (service role).

CREATE OR REPLACE FUNCTION add_article_version(
  p_article_id UUID,
  p_actor_id UUID,
  p_type public.version_type,
  p_storage_dir TEXT,
  p_file_name TEXT,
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
  v_next INTEGER;
  v_status public.article_status;
  v_version_id UUID;
  v_history_id UUID;
  v_file_url TEXT;
BEGIN
  SELECT * INTO v_article FROM public.articles WHERE id = p_article_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  END IF;

  SELECT role INTO v_role FROM public.users WHERE id = p_actor_id;
  v_status := v_article.status;

  IF p_type = 'draft' THEN
    IF v_role IS DISTINCT FROM 'penulis' OR v_article.author_id <> p_actor_id THEN
      RETURN jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
    END IF;
    IF v_article.status <> 'REVISION_NEEDED' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'INVALID_STATUS');
    END IF;
    v_status := 'IN_PROGRESS';
  ELSIF p_type = 'feedback' THEN
    IF v_role IS DISTINCT FROM 'dospem' OR v_article.supervisor_id <> p_actor_id THEN
      RETURN jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
    END IF;
    IF v_article.status <> 'IN_PROGRESS' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'INVALID_STATUS');
    END IF;
    v_status := 'REVISION_NEEDED';
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_TYPE');
  END IF;

  -- Baris artikel sudah dikunci, jadi nomor versi aman dari balapan.
  SELECT coalesce(max(version_number), 0) + 1 INTO v_next
  FROM public.article_versions
  WHERE article_id = p_article_id AND type = p_type;

  v_file_url := p_storage_dir || '/v' || v_next || '-' || p_file_name;

  INSERT INTO public.article_versions
    (article_id, uploaded_by, version_number, type, file_url, notes)
  VALUES
    (p_article_id, p_actor_id, v_next, p_type, v_file_url, p_notes)
  RETURNING id INTO v_version_id;

  UPDATE public.articles SET status = v_status WHERE id = p_article_id;

  INSERT INTO public.article_status_history
    (article_id, from_status, to_status, changed_by, note)
  VALUES
    (p_article_id, v_article.status, v_status, p_actor_id, p_notes)
  RETURNING id INTO v_history_id;

  RETURN jsonb_build_object(
    'ok', true,
    'version_id', v_version_id,
    'version_number', v_next,
    'status', v_status,
    'from_status', v_article.status,
    'history_id', v_history_id,
    'file_url', v_file_url
  );
END;
$$;

REVOKE ALL ON FUNCTION add_article_version(UUID, UUID, public.version_type, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION add_article_version(UUID, UUID, public.version_type, TEXT, TEXT, TEXT)
  TO service_role;
