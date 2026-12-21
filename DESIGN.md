# DESIGN.md: Sistem Desain & Panduan UI/UX

## 1. Arah & Prinsip

* **Arah:** meja kerja peneliti. Kertas folio, garis ledger, tinta, dan stempel status.
* **Karakter:** tenang, presisi, seperti buku kerja.
* **Prioritas UX:** status artikel langsung terbaca; pemisahan tegas antara draft berversi dan bank referensi; satu aksen saja.
* **Chrome tenang, isi yang bicara:** latar kertas netral, kartu putih tulang, garis tipis. Warna hanya untuk status, aksi utama, dan angka poin.
* **Tanda khas:** stempel status (chip persegi dengan titik warna) dan trek progres bergaya garis ledger.

---

## 2. Palet Warna (Token di `app/globals.css`)

| Peran | Nilai |
| --- | --- |
| Background kertas | `#F4F1E9` |
| Permukaan / kartu | `#FFFDF8` |
| Permukaan terangkat / muted | `#EDE9DF` |
| Teks utama (tinta) | `#1C1A16` |
| Teks sekunder / muted | `#6B655B` |
| Garis / border | `#DFDACD` |
| Aksen utama (hijau tinta) | `#1D5B4A` (hover `#184A3C`) |
| Sidebar | `#EFECE3` |
| Destruktif | `#A33232` |

Tanpa gradasi warna, glow, atau bayangan berwarna. Bayangan hanya netral dan tipis.

### Warna Semantik Status

Setiap status punya latar lembut (`--status-*`) dan tinta gelap (`--status-*-ink`). Dipakai di chip status, titik status, dan garis aktif trek progres.

* `PENDING_APPROVAL` → `#F4E5BE` / `#6B4A0C`
* `REJECTED` → `#F5DCDC` / `#8A2530`
* `IN_PROGRESS` → `#DDE5F1` / `#274B80`
* `REVISION_NEEDED` → `#F5E0CD` / `#854A1D`
* `READY_TO_PUBLISH` → `#E4E0F1` / `#443B83`
* `SUBMITTED` → `#D7EBED` / `#175A63`
* `PUBLISHED` → `#D6E8D9` / `#225A37`

---

## 3. Tipografi

* **UI & Body:** `Geist` (sans-serif).
* **Angka, tanggal, versi, meta:** `Geist Mono`, selalu `tabular-nums`.
* **Skala:**
  * Judul halaman (H1): `26px`, `font-medium`, `tracking-tight`, `leading-tight`
  * Judul kartu / section: `16px`, `font-medium`
  * Body: `14px`–`15px`, `leading-relaxed`
  * Label, badge, meta: `12px`–`13px`
* Bobot hanya 400, 500, dan 600 (jarang). Tanpa huruf kapital bertracking lebar, tanpa italic.

---

## 4. Layout & Struktur

* **Navigasi desktop:** sidebar `240px`, latar kertas, baris nav `36px` dengan ikon garis `16px` (stroke 1.5), item aktif berupa permukaan terangkat dengan garis tipis.
* **Navigasi mobile:** top bar `64px` dengan wordmark dan drawer.
* **Konten:** lebar maksimum `1024px`, padding halaman `16px` (HP) sampai `40px` (laptop).
* **Header halaman:** H1, satu baris meta, lalu isi. Tanpa sapaan "Halo".
* **Dashboard:** satu strip ringkasan berbingkai dengan garis pemisah tipis (label + angka), lalu daftar artikel sebagai ledger berbingkai.
* **Ruang bimbingan (`/articles/[id]`):** header + stempel status + trek progres 7 tahap, lalu tab garis (`Timeline & Revisi`, `Bank Referensi`, `Progres Publish`) dan grid 2 kolom (`1fr` + `300px`) di desktop.
* **Daftar referensi dan timeline:** baris dipisah garis tipis; tanpa kartu di dalam kartu.

---

## 5. Komponen & Gerak

* **Radius:** tombol/input `8px`, kartu `12px`, chip status `6px`. Tidak semua elemen berbentuk pil.
* **Tombol:** primer hijau tinta, sekunder permukaan dengan garis, ghost untuk aksi tenang. Transisi hanya warna (`transition-colors`).
* **Empty state & error:** ikon garis `20px` (atau `16px` untuk error), satu kalimat jelas, satu aksi bila perlu. Error memakai latar `status-rejected` lembut dengan ikon segitiga.
* **Fokus keyboard:** ring `3px` warna aksen.
* **Gerak:** hanya transisi warna dan spinner saat memuat. Tanpa animasi berulang, parallax, atau `hover:scale`.

---

## 6. Larangan

* Tanpa gradasi warna, teks bergradasi, glow, blob, atau bayangan berwarna.
* Tanpa ikon sebagai hiasan di kartu angka.
* Tanpa emoji di antarmuka.
* Tanpa kartu di dalam kartu.
* Tanpa sapaan dan tanda seru di teks antarmuka.
