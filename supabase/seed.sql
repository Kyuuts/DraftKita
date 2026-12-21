-- DraftKita: seed data uji (lokal).
-- 2 akun login + 1 artikel contoh.
-- Akun:
--   penulis@example.test / password123  (penulis)
--   dospem@example.test  / password123  (dospem)
-- Jalankan dengan: supabase db reset (lokal) atau SQL editor.
-- Jangan jalankan di database produksi.

-- ============ AUTH USERS ============
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-1111-1111-111111111111',
    'authenticated', 'authenticated',
    'penulis@example.test',
    extensions.crypt('password123', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Penulis Uji","role":"penulis"}',
    now(), now(), '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-2222-2222-222222222222',
    'authenticated', 'authenticated',
    'dospem@example.test',
    extensions.crypt('password123', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Dospem Uji","role":"dospem"}',
    now(), now(), '', '', '', ''
  )
ON CONFLICT (id) DO NOTHING;

-- Identitas email (dibutuhkan login email/password).
INSERT INTO auth.identities (
  user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    '11111111-1111-1111-1111-111111111111',
    'email',
    '{"sub":"11111111-1111-1111-1111-111111111111","email":"penulis@example.test","email_verified":true}',
    now(), now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '22222222-2222-2222-2222-222222222222',
    'email',
    '{"sub":"22222222-2222-2222-2222-222222222222","email":"dospem@example.test","email_verified":true}',
    now(), now(), now()
  )
ON CONFLICT (provider_id, provider) DO NOTHING;

-- ============ PROFIL (public.users) ============
INSERT INTO public.users (id, name, email, role, points)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Penulis Uji', 'penulis@example.test', 'penulis', 0),
  ('22222222-2222-2222-2222-222222222222', 'Dospem Uji', 'dospem@example.test', 'dospem', 0)
ON CONFLICT (id) DO NOTHING;

-- ============ ARTIKEL CONTOH ============
INSERT INTO public.articles (
  id, author_id, supervisor_id, title, theory_summary, status
)
VALUES
  (
    '33333333-3333-3333-3333-333333333333',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    'Pengaruh Literasi Digital terhadap Kualitas Penulisan Artikel Mahasiswa',
    'Penelitian ini memakai teori literasi digital dan teori belajar sosial untuk melihat kualitas draf artikel mahasiswa.',
    'PENDING_APPROVAL'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.article_status_history (
  article_id, from_status, to_status, changed_by, note
)
SELECT
  '33333333-3333-3333-3333-333333333333',
  NULL,
  'PENDING_APPROVAL',
  '11111111-1111-1111-1111-111111111111',
  'Pengajuan awal (seed)'
WHERE NOT EXISTS (
  SELECT 1 FROM public.article_status_history
  WHERE article_id = '33333333-3333-3333-3333-333333333333'
);
