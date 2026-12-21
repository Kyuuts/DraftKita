# PRD (Product Requirements Document): Web App Monitoring Bimbingan Kepenulisan Artikel

## 1. Gambaran Umum Produk
* **Nama Produk:** *(Sementara: DraftKita / BimbinganPublikasi)*
* **Masalah yang Diselesaikan:** Proses bimbingan penulisan artikel ilmiah sering kali tidak terstruktur karena file revisi, catatan dosen, dan referensi tercecer di WhatsApp atau email. Selain itu, status publikasi jurnal sulit dilacak setelah bimbingan selesai.
* **Solusi:** Web app terpusat untuk memantau alur bimbingan kepenulisan artikel dari pengajuan judul, revisi terstruktur, bank referensi, rekomendasi *publish*, pelacakan progres submit jurnal, hingga sistem poin (gamifikasi) saat artikel berhasil terbit.

---

## 2. Pengguna & Hak Akses (Roles)

### A. Penulis (Author)
* Memilih Dosen Pembimbing (Dospem) dari daftar yang tersedia.
* Mengajukan proposal artikel (judul, teori, kerangka/draft awal).
* Mengunggah revisi draft artikel (V1, V2, dst.) dan menambahkan referensi/source.
* Menyetujui (*approve*) rekomendasi *publish* dari Dospem.
* Memperbarui progres pasca-rekomendasi (status submit, review, LoA, terbit) beserta bukti link/DOI.
* Melihat perolehan poin pribadi dan riwayat bimbingan.

### B. Dosen Pembimbing (Dospem)
* Melihat daftar pengajuan bimbingan yang masuk beserta detail judul/teori.
* Menyetujui (`ACC`) atau menolak (`REJECT`) pengajuan judul disertai catatan/usulan awal.
* Memberikan catatan revisi, mengunggah file feedback, atau membagikan link/PDF referensi (*source*).
* Memberikan status **Rekomendasi Publish** jika artikel dinilai sudah siap.
* Memantau progres submit jurnal penulis bimbingannya dan mendapatkan poin saat artikel terbit.

### C. Admin *(V2 / Pengembangan Lanjutan)*
* Memverifikasi akun Dospem.
* Mengatur bobot poin berdasarkan indeks jurnal (Sinta, Scopus, Prosiding, dll.).
* Melihat rekapitulasi total publikasi dan bimbingan aktif.

---

## 3. Alur & Status Aplikasi (*State Machine*)

Setiap proyek artikel memiliki satu status aktif agar progres mudah divisualisasikan dengan *progress bar*:

| Status | Deskripsi | Aktor Pemicu |
| :--- | :--- | :--- |
| `PENDING_APPROVAL` | Penulis baru mengajukan judul, teori, dan file awal ke Dospem. | Penulis |
| `REJECTED` | Pengajuan judul ditolak. Penulis bisa merevisi pengajuan atau memilih Dospem lain. | Dospem |
| `IN_PROGRESS` | Dospem menyetujui pengajuan. Ruang bimbingan aktif dibuka (saling kirim file & referensi). | Dospem |
| `REVISION_NEEDED` | Dospem mengirim catatan revisi / feedback dan menunggu pembaruan draft dari penulis. | Dospem |
| `READY_TO_PUBLISH` | Dospem menilai artikel sudah layak dan memberikan rekomendasi *publish*. | Dospem |
| `SUBMITTED` | Penulis menyetujui rekomendasi dan mulai memproses submit ke jurnal (sub-status: *Submitted*, *Under Review*, *LoA*). | Penulis |
| `PUBLISHED` | Artikel resmi terbit dengan bukti valid (DOI/Link/LoA). **Poin otomatis cair ke keduanya.** | Penulis (tervalidasi) |

---

## 4. Fitur Utama

### Fase 1: MVP (Wajib Ada di Versi Awal)
1. **Autentikasi & Pemilihan Role:** Registrasi dan login untuk 2 role (`penulis` & `dospem`).
2. **Direktori Dospem & Pengajuan Baru:** Penulis dapat melihat daftar Dospem dan mengirim formulir pengajuan (Judul, Ringkasan Teori/Latar Belakang, File Proposal/Draft Awal).
3. **Timeline Bimbingan & *Versioning* File:**
   * Riwayat interaksi berbentuk *thread* kronologis (tidak menimpa file lama).
   * Label versi otomatis: `Draft V1 (Penulis)` -> `Feedback V1 (Dospem)` -> `Draft V2 (Penulis)`.
4. **Bank Referensi / *Source* (Terpisah dari Draft):**
   * Tab khusus di dalam halaman bimbingan untuk menyimpan link jurnal, DOI, atau file PDF referensi pendukung agar tidak tenggelam di riwayat draft.
5. **Alur Rekomendasi & Pelacakan *Publish*:**
   * Tombol "Rekomendasi Publish" di sisi Dospem.
   * Tombol "Approve & Mulai Submit" di sisi Penulis.
   * Form pembaruan progres jurnal (*Nama Jurnal Target*, *Sub-status*, *Input Link Artikel/DOI/LoA*).
6. **Sistem Poin Dasar (Gamifikasi):**
   * **Mini-Points:** Poin kecil saat mencapai *milestone* tertentu (misal: ACC Judul `+10`, Rekomendasi Publish `+20`).
   * **Big-Points:** Poin utama saat status menjadi `PUBLISHED` dengan menyertakan bukti link/DOI yang valid (misal: `+100` untuk masing-masing Penulis dan Dospem).

### Fase 2: Pengembangan Lanjutan (V2)
* **Kuota Bimbingan Dospem:** Menampilkan indikator beban bimbingan (misal: `3/5 Penulis Aktif`) agar tidak menumpuk di satu dosen.
* **Bobot Poin Dinamis:** Pengali poin otomatis berdasarkan target indeks jurnal (misal: Scopus, Sinta 1–2, Sinta 3–4, Prosiding).
* **Notifikasi:** Notifikasi *in-app* (ikon lonceng) dan email saat ada pengajuan baru, catatan revisi, atau perubahan status.
* **Leaderboard & Statistik:** Peringkat penulis dan dosen paling produktif serta export rekap data publikasi.

---

## 5. Kebutuhan Non-Fungsional & Batasan MVP
* **UI/UX:** Bersih, responsif (nyaman dibuka di laptop maupun HP), dan menampilkan status progres artikel secara visual (*step progress bar*).
* **Keamanan Akses:** Penulis hanya bisa melihat dan mengedit proyek bimbingannya sendiri; Dospem hanya bisa mengakses proyek yang ditujukan kepadanya.
* **Batasan MVP:** Tidak perlu membuat fitur *real-time chat* websocket yang rumit (cukup sistem *thread/komentar* per versi file) dan tidak perlu integrasi API eksternal ke Sinta/Scopus di versi awal.

---

## 6. Usulan Entitas Data Awal (Referensi Skema Database)
* `users`: `id`, `name`, `email`, `password`, `role` (`penulis` | `dospem`), `points`, `quota_limit` *(opsional)*
* `articles`: `id`, `author_id`, `supervisor_id`, `title`, `theory_summary`, `status`, `journal_target`, `publish_substatus`, `doi_link`, `created_at`, `updated_at`
* `article_versions`: `id`, `article_id`, `uploaded_by`, `version_number`, `file_url`, `notes`, `type` (`draft` | `feedback`), `created_at`
* `article_sources`: `id`, `article_id`, `added_by`, `title`, `source_url_or_file`, `created_at`
* `point_logs`: `id`, `user_id`, `article_id`, `reason`, `amount`, `created_at`