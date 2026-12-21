-- DraftKita: penguatan keamanan storage dan tabel inti.
-- Sumber: TASKS.md bagian 10.
--
-- 1. File di storage hanya diakses lewat signed URL yang dibuat server
--    (service role) setelah cek akses. User login tidak punya akses langsung.
-- 2. Semua penulisan data inti hanya lewat route API (service role).
--    User login hanya membaca sesuai RLS.

-- ============ STORAGE ============
DROP POLICY IF EXISTS article_storage_select ON storage.objects;
DROP POLICY IF EXISTS article_storage_insert ON storage.objects;
DROP POLICY IF EXISTS article_storage_update ON storage.objects;
DROP POLICY IF EXISTS article_storage_delete ON storage.objects;

-- ============ TABEL INTI ============
-- Client hanya membaca. Insert/update/delete dilakukan server.
REVOKE INSERT, UPDATE, DELETE ON public.articles FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.article_versions FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.article_sources FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.point_logs FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.article_status_history FROM authenticated, anon;
