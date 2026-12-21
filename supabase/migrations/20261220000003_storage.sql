-- DraftKita: bucket dan policy storage.
-- Sumber: ARCHITECTURE.md bagian 6.
-- Path file: {article_id}/{type}/v{n}-{filename} atau {article_id}/{filename}.
-- Folder pertama harus UUID artikel.

-- ============ BUCKET ============
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('article-files', 'article-files', false, 10485760,
   ARRAY['application/pdf',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/msword']),
  ('article-sources', 'article-sources', false, 10485760,
   ARRAY['application/pdf',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/msword'])
ON CONFLICT (id) DO NOTHING;

-- ============ POLICY ============
-- Akses hanya untuk penulis pemilik artikel atau dospem yang dituju.
-- Foldername(name) memberi potongan path tanpa nama file.
-- [1] adalah article_id.

CREATE POLICY article_storage_select ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('article-files', 'article-sources')
    AND (storage.foldername(name))[1] IN (
      SELECT a.id::text FROM public.articles a
      WHERE a.author_id = auth.uid() OR a.supervisor_id = auth.uid()
    )
  );

CREATE POLICY article_storage_insert ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('article-files', 'article-sources')
    AND (storage.foldername(name))[1] IN (
      SELECT a.id::text FROM public.articles a
      WHERE a.author_id = auth.uid() OR a.supervisor_id = auth.uid()
    )
  );

CREATE POLICY article_storage_update ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('article-files', 'article-sources')
    AND (storage.foldername(name))[1] IN (
      SELECT a.id::text FROM public.articles a
      WHERE a.author_id = auth.uid() OR a.supervisor_id = auth.uid()
    )
  );

CREATE POLICY article_storage_delete ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('article-files', 'article-sources')
    AND (storage.foldername(name))[1] IN (
      SELECT a.id::text FROM public.articles a
      WHERE a.author_id = auth.uid() OR a.supervisor_id = auth.uid()
    )
  );
