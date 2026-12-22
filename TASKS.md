# TASKS.md — Checklist MVP DraftKita

Checklist pengerjaan MVP dari setup awal sampai selesai, sesuai `PRD.md` dan `ARCHITECTURE.md`.

Tandai `[x]` jika sudah selesai.

---

## 0. Persiapan & Setup

- [x] Buat proyek Supabase (database, auth, storage) — remote sudah terhubung (`npx supabase db push --linked --yes` sukses, 8 migrasi terpasang)
- [x] Inisialisasi proyek Next.js 16 + TypeScript + Tailwind
- [x] Pasang shadcn/ui dan `lucide-react`
- [x] Pasang `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `react-hook-form`, `@hookform/resolvers`
- [x] Isi `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (nama lama `..._ANON_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` masih didukung) (contoh ada di `.env.example`)
- [x] Buat helper client: `lib/supabase/server.ts`, `lib/supabase/client.ts`
- [x] Buat helper `lib/auth.ts`: `getCurrentUser()`, `requireRole(role)`
- [x] Buat layout dasar dan navigasi (responsif mobile): sidebar 240px di desktop, drawer di mobile (`components/app-shell.tsx`)

## 1. Database

- [x] Tulis migrasi enum: `user_role`, `article_status`, `publish_substatus`, `version_type` (`supabase/migrations/20261220000001_init_schema.sql`)
- [x] Tulis migrasi tabel `users`, `articles`, `article_versions`, `article_sources`, `point_logs`, `article_status_history`
- [x] Tulis index, trigger `articles_touch`, fungsi `award_points()`, dan fungsi `transition_article_status()`
- [x] Tulis RLS semua tabel + batas kolom (`supabase/migrations/20261220000002_rls.sql`)
- [x] Tulis bucket storage `article-files` dan `article-sources` + policy (`supabase/migrations/20261220000003_storage.sql`)
- [x] Tulis seed data uji: 1 penulis, 1 dospem, 1 artikel (`supabase/seed.sql`)
- [x] Tambah konfigurasi Supabase lokal (`supabase/config.toml`) dan script npm `db:start`, `db:reset`, `db:stop`, `db:status`
- [x] Jalankan migrasi dan seed di database Supabase (lokal: `npm run db:reset`, butuh Docker; remote: `npx supabase db push --include-seed --linked --yes`)
- [x] Uji RLS: penulis tidak bisa baca artikel penulis lain; dospem tidak bisa baca artikel dospem lain
- [x] Uji batas kolom: user tidak bisa ubah `points` atau `role` sendiri

## 2. Autentikasi & Role

- [x] Halaman register: nama, email, password, pilih role (`penulis` | `dospem`) (`app/(auth)/register`)
- [x] Simpan profil ke tabel `users` setelah sign up (trigger `handle_new_user` di `supabase/migrations/20261220000004_profile_trigger.sql`)
- [x] Halaman login (`app/(auth)/login`)
- [x] Logout (`components/logout-button.tsx`)
- [x] Redirect dashboard sesuai role (`/dashboard` → `/penulis/dashboard` atau `/dospem/dashboard`)
- [x] Proteksi halaman: user belum login diarahkan ke `/login` (`proxy.ts` + `requireUser`/`requireRole`)
- [x] Jalankan migrasi trigger profil ke Supabase (`npx supabase db push` atau `npm run db:reset`)
- [x] Uji register, login, logout, dan proteksi rute di browser

## 3. Direktori Dospem & Pengajuan

- [x] Halaman daftar dospem (nama, email) (`app/penulis/dosen`)
- [x] Form pengajuan baru: pilih dospem, judul, ringkasan teori/latar belakang, upload file proposal awal (`app/penulis/pengajuan/baru`)
- [x] `POST /api/articles`: simpan artikel dengan status `PENDING_APPROVAL` + simpan versi draft V1 (`app/api/articles/route.ts`)
- [x] Halaman dashboard penulis: daftar artikel + badge status + total poin (`app/penulis/dashboard`)
- [x] Halaman dashboard dospem: daftar pengajuan `PENDING_APPROVAL` + daftar artikel bimbingan (`app/dospem/dashboard`)

## 4. ACC / REJECT Pengajuan

- [x] Detail pengajuan di sisi dospem: judul, teori, file awal
- [x] Tombol ACC: status `PENDING_APPROVAL` → `IN_PROGRESS`, poin penulis +10
- [x] Tombol REJECT dengan catatan: status `PENDING_APPROVAL` → `REJECTED`
- [x] Sisi penulis: artikel `REJECTED` bisa diajukan ulang ke dospem yang sama atau dospem lain
- [x] Semua transisi memakai validasi `lib/state-machine.ts` dan tulis `article_status_history`

## 5. Ruang Bimbingan: Timeline & Versioning

- [x] Halaman `/articles/[id]` dengan cek akses (penulis pemilik atau dospem tujuan)
- [x] Timeline kronologis gabungan draft, feedback, perubahan status, dan referensi
- [x] Upload draft baru: label otomatis `Draft V{n} (Penulis)`, versi lama tidak tertimpa
- [x] Upload feedback / catatan revisi: label `Feedback V{n} (Dospem)`, status → `REVISION_NEEDED`
- [x] Penulis upload draft setelah revisi → status `IN_PROGRESS`
- [x] Penulis dan dospem bisa melihat dan mengunduh semua file lama
- [x] Nomor versi dihitung di server dalam transaksi

## 6. Bank Referensi / Source

- [x] Tab "Referensi" terpisah dari tab draft di halaman bimbingan
- [x] Form tambah referensi: judul, link URL atau upload PDF
- [x] Daftar referensi: judul, siapa yang menambah, link/file, tanggal
- [x] Penulis dan dospem bisa menambah referensi
- [x] Referensi bisa dihapus oleh penambahnya

## 7. Rekomendasi Publish & Pelacakan Submit

- [x] Tombol "Rekomendasi Publish" di sisi dospem (`IN_PROGRESS` → `READY_TO_PUBLISH`, poin dospem +20)
- [x] Tombol "Approve & Mulai Submit" di sisi penulis (`READY_TO_PUBLISH` → `SUBMITTED`)
- [x] Form progres jurnal: nama jurnal target, sub-status (`SUBMITTED` | `UNDER_REVIEW` | `LOA` | `PUBLISHED`), link/DOI/LoA
- [x] Validasi bukti: link valid wajib saat memilih `PUBLISHED`
- [x] Saat `PUBLISHED`: poin +100 penulis dan +100 dospem, tidak bisa dobel
- [x] Penulis bisa update sub-status berkali-kali sebelum `PUBLISHED`
- [x] Status `PUBLISHED` final (tidak bisa diubah)

## 8. Sistem Poin

- [x] Tampilkan total poin di dashboard dan halaman artikel
- [x] Riwayat perolehan poin per user (dari `point_logs`) — halaman `/poin` + kartu "Poin Artikel Ini" di ruang bimbingan
- [x] Uji: ACC judul +10, rekomendasi publish +20, terbit +100/+100
- [x] Uji: data yang sama tidak memberi poin dua kali

## 9. Progress Bar & UI

- [x] Komponen `StatusProgressBar`: tampilkan 7 status, sorot status aktif (`components/status-progress-bar.tsx`)
- [x] Komponen `point-badge` dan `status-badge` (`components/point-badge.tsx`, `components/status-badge.tsx`)
- [x] Semua halaman responsif di HP dan laptop
- [x] Empty state dan pesan error yang jelas (`components/error-state.tsx` + error state tiap halaman)
- [x] Loading state saat upload dan simpan (spinner + teks status di semua tombol simpan/unggah)

## 10. Validasi & Keamanan

- [x] Skema Zod untuk semua form dan route API (`lib/validators.ts`, termasuk validasi UUID parameter route dan aksi status)
- [x] Cek role dan pemilik artikel di setiap route API
- [x] Cek tipe dan ukuran file upload (PDF/DOC/DOCX maks 10 MB + cek tanda tangan isi file, `lib/upload.ts`)
- [x] File di storage hanya bisa diakses lewat signed URL (`supabase/migrations/20261220000008_security_hardening.sql`)
- [x] Uji manual: user A tidak bisa membuka URL artikel user B

## 11. Pengujian & Rilis MVP

- [x] Uji alur lengkap: daftar → pengajuan → ACC → revisi → draft V2 → rekomendasi → submit → LoA → PUBLISHED (21 Des 2026, data uji sudah dihapus)
- [x] Uji alur REJECT lalu ajukan ulang (catatan wajib, status kembali `PENDING_APPROVAL`)
- [x] Uji poin: total di `users.points` sama dengan jumlah `point_logs` (semua user cocok; penulis +10/+100, dospem +20/+100)
- [x] Cek build produksi (`npm run build`) tanpa error
- [x] Deploy app ke Vercel dan sambungkan environment Supabase — proyek `kyuut-s-projects/draftkita`, URL produksi https://draftkita.vercel.app (deploy 21 Des 2026 via Vercel CLI). Env `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` terpasang untuk Production dan Preview. Repo GitHub `Kyuuts/DraftKita` tersambung dengan Production Branch `main`, jadi push ke `main` otomatis deploy ke produksi
- [x] Smoke test di URL produksi (21 Des 2026): `/`, `/login`, `/register` 200; halaman terproteksi (`/dashboard`, `/penulis/dashboard`, `/dospem/dashboard`, `/poin`) redirect 307 ke `/login`; login penulis → dashboard (tab Aktif/Riwayat, kartu ringkasan, detail artikel, form pengajuan + daftar dospem) tanpa error konsol; logout → `/login`; login dospem → dashboard (pengajuan masuk, tab, detail artikel) tanpa error konsol; splash DraftKita tampil lalu fade-out. Tidak ada data uji yang dibuat di produksi
- [x] Bersihkan data dummy produksi (22 Des 2026): hapus 7 akun uji dari Supabase Auth (semua kecuali `labib.imam.fai24@mail.umy.ac.id`), semua artikel/versi/riwayat/poin terkait, file di bucket `article-files` dan `article-sources`; sisa 1 akun, 0 artikel. Hapus juga kartu pratinjau "Contoh ruang bimbingan" di halaman depan `app/page.tsx`

---

## Fase 2 (V2 — jangan dikerjakan di MVP)

- [ ] Kuota bimbingan dospem (`3/5 Penulis Aktif`)
- [ ] Bobot poin dinamis per indeks jurnal (Sinta, Scopus, Prosiding)
- [ ] Notifikasi in-app dan email
- [ ] Leaderboard & statistik
- [ ] Export rekap data publikasi
- [ ] Role admin: verifikasi dospem, atur bobot poin
