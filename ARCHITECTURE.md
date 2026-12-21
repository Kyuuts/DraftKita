# ARCHITECTURE.md — DraftKita

Dokumen ini menjelaskan rekomendasi tech stack, struktur aplikasi, alur status, dan skema database untuk MVP sesuai `PRD.md`.

---

## 1. Rekomendasi Tech Stack

| Lapisan | Pilihan | Alasan |
| :--- | :--- | :--- |
| Bahasa | TypeScript | Satu bahasa untuk frontend dan backend. Tipe data status artikel aman. |
| Framework | Next.js 16 (App Router) | Satu proyek untuk UI dan API. Mudah deploy ke Vercel. Server Component bisa cek akses di server. |
| UI | Tailwind CSS + shadcn/ui | Komponen siap pakai. Responsif di laptop dan HP. |
| Komponen status | Progress bar dari shadcn/ui + ikon `lucide-react` | Menampilkan 7 status artikel secara visual. |
| Database | PostgreSQL (Supabase) | Relasional. Mendukung enum, transaksi untuk poin, dan Row Level Security. |
| Auth | Supabase Auth (email + password) | Menangani sesi login. Role disimpan di tabel `users`. |
| File Storage | Supabase Storage | Menyimpan draft, feedback, dan PDF referensi. URL file tetap aman. |
| Akses Data | Supabase JS Client + `@supabase/ssr` | Query dari server dan client. RLS menjaga data per user. |
| Validasi | Zod | Validasi form dan input API dengan skema yang sama. |
| Form | React Hook Form + Zod | Form pengajuan, revisi, dan progres submit. |
| Poin | Fungsi PostgreSQL `award_points()` dalam transaksi | Poin tidak bisa dobel atau hilang. |
| Deploy | Vercel (app) + Supabase Cloud (DB, auth, storage) | Cepat untuk MVP. |

**Alternatif:** jika tim lebih nyaman dengan Laravel, gunakan Laravel 11 + Blade/Livewire + MySQL. Skema database di bawah tetap bisa dipakai dengan sedikit perubahan tipe data (enum → string check).

---

## 2. Struktur Aplikasi (Next.js App Router)

```
app/
├── (auth)/
│   ├── login/page.tsx
│   └── register/page.tsx
├── (author)/
│   ├── dashboard/page.tsx              # daftar artikel penulis + poin
│   ├── dosen/page.tsx                  # direktori dospem
│   ├── pengajuan/baru/page.tsx         # form pengajuan artikel
│   └── articles/[id]/page.tsx          # ruang bimbingan (timeline, referensi, progres)
├── (supervisor)/
│   ├── dashboard/page.tsx              # daftar pengajuan masuk + artikel bimbingan
│   └── articles/[id]/page.tsx          # ruang bimbingan sisi dospem
├── api/
│   ├── articles/route.ts               # POST buat artikel
│   ├── articles/[id]/status/route.ts   # POST transisi status
│   ├── articles/[id]/versions/route.ts # POST upload draft/feedback
│   ├── articles/[id]/sources/route.ts  # POST tambah referensi
│   └── articles/[id]/publish/route.ts  # POST approve rekomendasi + update progres
└── layout.tsx

components/
├── status-progress-bar.tsx
├── timeline-thread.tsx
├── source-list.tsx
├── upload-dialog.tsx
└── point-badge.tsx

lib/
├── supabase/server.ts
├── supabase/client.ts
├── auth.ts                  # helper getCurrentUser, requireRole
├── state-machine.ts         # daftar transisi status yang sah
├── points.ts                # konstanta jumlah poin
└── validators.ts            # skema Zod
```

Aturan akses:
- Semua halaman `/articles/[id]` memanggil `requireArticleAccess(userId, articleId)` di server sebelum render.
- Semua query juga dilindungi RLS di database. Ini lapisan kedua jika ada bug di UI.

---

## 3. Alur Status (State Machine)

Transisi yang sah. Transisi lain ditolak di API dan di database.

```
PENDING_APPROVAL ──(dospem ACC)──▶ IN_PROGRESS
PENDING_APPROVAL ──(dospem REJECT)──▶ REJECTED
REJECTED ──(penulis ajukan ulang)──▶ PENDING_APPROVAL

IN_PROGRESS ──(dospem kirim revisi)──▶ REVISION_NEEDED
REVISION_NEEDED ──(penulis upload draft baru)──▶ IN_PROGRESS   (opsional: tetap REVISION_NEEDED sampai dospem cek)
IN_PROGRESS ──(dospem rekomendasi publish)──▶ READY_TO_PUBLISH

READY_TO_PUBLISH ──(penulis approve & mulai submit)──▶ SUBMITTED
READY_TO_PUBLISH ──(penulis tolak/diskusi)──▶ IN_PROGRESS      (opsional)

SUBMITTED ──(penulis update: Submitted / Under Review / LoA)──▶ SUBMITTED (sub-status berubah)
SUBMITTED ──(penulis isi bukti valid + status terbit)──▶ PUBLISHED

PUBLISHED (final)
```

Sub-status `publish_substatus` (dipakai saat status `SUBMITTED`):
`SUBMITTED` | `UNDER_REVIEW` | `LOA` | `PUBLISHED`

### Poin

| Kejadian | Alasan (`reason`) | Penerima | Jumlah |
| :--- | :--- | :--- | :--- |
| Pengajuan judul di-ACC | `TITLE_ACCEPTED` | Penulis | +10 |
| Rekomendasi publish diberikan | `READY_TO_PUBLISH` | Dospem | +20 |
| Artikel terbit (`PUBLISHED`) | `ARTICLE_PUBLISHED` | Penulis | +100 |
| Artikel terbit (`PUBLISHED`) | `ARTICLE_PUBLISHED` | Dospem | +100 |

Poin dicatat di `point_logs` dan ditambahkan ke `users.points` dalam satu transaksi. Ada unique constraint `(user_id, article_id, reason)` agar poin yang sama tidak cair dua kali.

---

## 4. Skema Database (PostgreSQL)

```sql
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
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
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

-- ============ TRIGGER updated_at ============
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END; $$;

CREATE TRIGGER articles_touch
BEFORE UPDATE ON articles
FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ============ FUNGSI POIN (atomik) ============
CREATE OR REPLACE FUNCTION award_points(
  p_user_id UUID,
  p_article_id UUID,
  p_reason TEXT,
  p_amount INTEGER
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO point_logs (user_id, article_id, reason, amount)
  VALUES (p_user_id, p_article_id, p_reason, p_amount)
  ON CONFLICT (user_id, article_id, reason) DO NOTHING;

  IF FOUND THEN
    UPDATE users SET points = points + p_amount WHERE id = p_user_id;
  END IF;
END; $$;
```

Catatan kolom tambahan dibanding PRD:
- `articles.will_submit` dan `articles.supervisor_note` dipakai untuk alur `REJECTED` dan diskusi.
- `article_status_history` dicatat untuk audit. PRD hanya mengambil log dari timeline, tetapi tabel ini memudahkan debug.

### Nomor versi otomatis

Saat upload draft: `version_number = max(version_number) + 1` untuk `type = 'draft'` di artikel itu. Saat upload feedback: sama untuk `type = 'feedback'`. Label tampilan:
- `Draft V{n} (Penulis)`
- `Feedback V{n} (Dospem)`

Hitung di server di dalam transaksi, bukan di client.

---

## 5. Keamanan (Row Level Security)

Aktifkan RLS di semua tabel.

```sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE point_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_status_history ENABLE ROW LEVEL SECURITY;

-- users: semua user login bisa melihat daftar dospem.
-- User hanya boleh mengubah kolom name miliknya. Kolom points, role, quota_limit,
-- dan email tidak boleh diubah dari client. Perubahan kolom itu hanya lewat server
-- dengan service role (misal: award_points).
CREATE POLICY users_select ON users FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY users_update_own ON users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
CREATE POLICY users_insert_own ON users FOR INSERT WITH CHECK (auth.uid() = id);

-- Batasi hak UPDATE di level kolom. Hanya name yang boleh diubah role authenticated.
REVOKE UPDATE ON users FROM authenticated, anon;
GRANT UPDATE (name) ON users TO authenticated;
-- INSERT juga dibatasi ke kolom profil. points selalu mulai dari 0 (default).
REVOKE INSERT ON users FROM authenticated, anon;
GRANT INSERT (id, name, email, role) ON users TO authenticated;

-- articles: hanya penulis pemilik atau dospem yang dituju
CREATE POLICY articles_select ON articles FOR SELECT
USING (auth.uid() = author_id OR auth.uid() = supervisor_id);

CREATE POLICY articles_insert ON articles FOR INSERT
WITH CHECK (auth.uid() = author_id);

CREATE POLICY articles_update_participant ON articles FOR UPDATE
USING (auth.uid() = author_id OR auth.uid() = supervisor_id);

-- article_versions & article_sources: ikut akses artikel
CREATE POLICY versions_all ON article_versions FOR ALL
USING (EXISTS (
  SELECT 1 FROM articles a WHERE a.id = article_id
  AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
));

CREATE POLICY sources_all ON article_sources FOR ALL
USING (EXISTS (
  SELECT 1 FROM articles a WHERE a.id = article_id
  AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
));

-- point_logs & history: hanya baca milik sendiri
CREATE POLICY point_logs_select ON point_logs FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY history_select ON article_status_history FOR SELECT
USING (EXISTS (
  SELECT 1 FROM articles a WHERE a.id = article_id
  AND (a.author_id = auth.uid() OR a.supervisor_id = auth.uid())
));
```

Write untuk `point_logs`, status, dan transisi dilakukan lewat Route Handler server yang memakai service role setelah cek aturan. RLS tetap melindungi baca dari client.

### Aturan transisi di server

Validasi di `lib/state-machine.ts`:

| Aksi | Dari status | Ke status | Aktor | Efek poin |
| :--- | :--- | :--- | :--- | :--- |
| ACC pengajuan | `PENDING_APPROVAL` | `IN_PROGRESS` | dospem pemilik | `award_points(penulis, ..., 'TITLE_ACCEPTED', 10)` |
| REJECT pengajuan | `PENDING_APPROVAL` | `REJECTED` | dospem pemilik | - |
| Ajukan ulang | `REJECTED` | `PENDING_APPROVAL` | penulis pemilik | - |
| Kirim revisi | `IN_PROGRESS` | `REVISION_NEEDED` | dospem pemilik | - |
| Upload draft | `REVISION_NEEDED` | `IN_PROGRESS` | penulis pemilik | - |
| Rekomendasi publish | `IN_PROGRESS` | `READY_TO_PUBLISH` | dospem pemilik | `award_points(dospem, ..., 'READY_TO_PUBLISH', 20)` |
| Approve & submit | `READY_TO_PUBLISH` | `SUBMITTED` | penulis pemilik | - |
| Update progres | `SUBMITTED` | `SUBMITTED` / `PUBLISHED` | penulis pemilik | jika `PUBLISHED` dan bukti valid: +100 penulis dan +100 dospem |

Bukti valid untuk `PUBLISHED`: `doi_link` tidak kosong dan berformat URL http/https, atau `journal_target` terisi.

---

## 6. Storage

Bucket Supabase Storage:

| Bucket | Isi | Akses |
| :--- | :--- | :--- |
| `article-files` | draft dan feedback | privat, path `{article_id}/{type}/v{n}-{filename}` |
| `article-sources` | PDF referensi | privat, path `{article_id}/{filename}` |

Path file memakai `article_id`. Policy storage mengecek akses artikel sebelum izin baca/tulis.

---

## 7. Alur Data Utama (Contoh: Rekomendasi Publish)

1. Dospem klik tombol "Rekomendasi Publish".
2. Client memanggil `POST /api/articles/[id]/status` dengan `{ action: "recommend_publish" }`.
3. Server cek user login, cek `user.id === article.supervisor_id`, cek status saat ini `IN_PROGRESS`.
4. Server update status menjadi `READY_TO_PUBLISH`, tulis `article_status_history`, panggil `award_points`.
5. Semua langkah dalam satu transaksi database.
6. Server mengembalikan status baru. Client refresh halaman.

---

## 8. Rencana Pengembangan V2 (tidak dibangun di MVP)

- Kuota bimbingan: pakai kolom `users.quota_limit` dan hitung artikel aktif per dospem.
- Bobot poin dinamis: tambah tabel `journal_index_weights` (kode, label, pengali) dan kolom `articles.journal_index`. `award_points` menerima pengali.
- Notifikasi: tabel `notifications` + email.
- Leaderboard: query ringkasan dari `point_logs` atau `users.points`.
- Role admin: tambah `admin` ke enum `user_role` dan policy khusus.
