-- DraftKita: Row Level Security.
-- Sumber: ARCHITECTURE.md bagian 5.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE point_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_status_history ENABLE ROW LEVEL SECURITY;

-- ============ users ============
-- Semua user login bisa melihat daftar dospem.
CREATE POLICY users_select ON users FOR SELECT
  USING (auth.role() = 'authenticated');

-- User hanya boleh mengubah kolom name miliknya.
CREATE POLICY users_update_own ON users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY users_insert_own ON users FOR INSERT
  WITH CHECK (auth.uid() = id);

-- points, role, quota_limit, email tidak boleh diubah dari client.
-- Perubahan kolom itu hanya lewat server dengan service role.
REVOKE UPDATE ON users FROM authenticated, anon;
GRANT UPDATE (name) ON users TO authenticated;

-- Saat registrasi, client hanya mengisi kolom profil. points mulai dari 0 (default).
REVOKE INSERT ON users FROM authenticated, anon;
GRANT INSERT (id, name, email, role) ON users TO authenticated;

-- ============ articles ============
CREATE POLICY articles_select ON articles FOR SELECT
  USING (auth.uid() = author_id OR auth.uid() = supervisor_id);

CREATE POLICY articles_insert ON articles FOR INSERT
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY articles_update_participant ON articles FOR UPDATE
  USING (auth.uid() = author_id OR auth.uid() = supervisor_id);

-- Client hanya boleh ubah kolom yang aman. Status diubah lewat fungsi server.
REVOKE UPDATE ON articles FROM authenticated, anon;
GRANT UPDATE (title, theory_summary, journal_target, doi_link, will_submit)
  ON articles TO authenticated;

-- ============ article_versions ============
CREATE POLICY versions_select ON article_versions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM articles a WHERE a.id = article_id
    AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
  ));

CREATE POLICY versions_insert ON article_versions FOR INSERT
  WITH CHECK (
    uploaded_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM articles a WHERE a.id = article_id
      AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
    )
  );

-- ============ article_sources ============
CREATE POLICY sources_select ON article_sources FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM articles a WHERE a.id = article_id
    AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
  ));

CREATE POLICY sources_insert ON article_sources FOR INSERT
  WITH CHECK (
    added_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM articles a WHERE a.id = article_id
      AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
    )
  );

CREATE POLICY sources_delete ON article_sources FOR DELETE
  USING (added_by = auth.uid());

-- ============ point_logs ============
-- Hanya baca milik sendiri. Tulis hanya lewat fungsi award_points (service role).
CREATE POLICY point_logs_select ON point_logs FOR SELECT
  USING (auth.uid() = user_id);

-- ============ article_status_history ============
CREATE POLICY history_select ON article_status_history FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM articles a WHERE a.id = article_id
    AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
  ));
-- Tulis hanya lewat fungsi server.
