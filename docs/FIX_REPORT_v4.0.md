# Laporan Perbaikan & Penambahan Fitur v4.0.0

Tanggal: 2026-12-23
Basis: `website-smpn1-amlapura-main` (rilis 3.0.0). Tidak ada file/fitur yang dihapus; semua perubahan bersifat tambahan atau perbaikan.

## 1. Loading awal

- **Masalah:** spinner di `index.html` hilang begitu React mount, sehingga di koneksi cepat pengunjung tidak sempat melihat loading.
- **Perbaikan:** komponen `src/components/BootScreen.tsx` + CSS `.boot-screen`. Loading tampil **minimal 1,1 detik**, menunggu data situs, sesi, dan font (maksimal 6 detik), lalu memudar halus 0,65 detik. Ada logo sekolah, nama sekolah, progress bar, dan teks status.
- **Hasil:** loading terlihat dan tidak berkedip; konten tetap dirender di belakangnya.

## 2. Latar hero: full-bleed, opasitas, unggah foto

- **Masalah:** watermark logo hanya di sisi kanan dengan opasitas 15% sehingga hampir tidak terlihat; garis candi hanya di sisi kanan; tidak ada cara mengganti logo dengan foto.
- **Perbaikan:**
  - Latar belakang hero kini **full-bleed** (menutupi seluruh bagian atas, desktop dan mobile).
  - Admin dapat mengunggah **foto latar hero** di **Admin → Konten → Beranda → Latar Hero Beranda**. Jika kosong, watermark logo transparan `public/logo-watermark.png` dipakai.
  - **Opasitas foto/logo 0–100** dan **opasitas garis candi 0–100** diatur admin dengan slider + pratinjau live.
  - Garis candi (`hero-pattern`) kini full-bleed pada hero dan blok ajakan “Bingung Memilih Sekolah?”.
  - `logo-watermark.png` dibuat dari logo sekolah asli (latar putih dihapus) — bukan logo sekolah lain.
- **Pengaturan baru:** `hero_bg_image`, `hero_bg_opacity`, `hero_ornamen_opacity` (tabel `site_settings`).

## 3. Navigasi lengkap + drawer mobile

- **Masalah:** menu mobile memakai ikon fallback berbentuk “bola” karena menu induk tidak punya ikon; submenu tidak tersedia; fitur tersembunyi dan harus lewat pencarian.
- **Perbaikan:**
  - Seed menu: **Warga Sekolah** dan **Mading** ditambahkan sebagai menu induk; semua menu induk diberi ikon.
  - Submenu lengkap: Profil (Profil Sekolah, Visi & Misi, Sambutan Kepala Sekolah, Guru & Tendik, Fasilitas, Prestasi), Akademik (Kurikulum, Program Unggulan, Ekstrakurikuler, Agenda & Kalender, Prestasi), Warga Sekolah (Guru & Tendik, Alumni, OSIS, Mading Digital), Berita, Galeri, Informasi (Pengaduan, Pengumuman, Pengumuman Kelulusan, Download, Tautan Penting, Pelayanan, FAQ, Buku Tamu, PPID, Live Streaming), Perpustakaan, Mading, dan SPMB.
  - Desktop: dropdown lebar 2 kolom untuk submenu > 4 item, ikon submenu, tombol “Buka halaman”.
  - Mobile: drawer **slide-in** halus, ikon hamburger beranimasi, submenu **accordion** dengan `grid-template-rows` transition, semua fitur terlihat tanpa pencarian. Tombol Menu di navigasi bawah membuka drawer lengkap.
  - Tidak ada lagi “bola bullet”: ikon menu induk dan submenu memakai ikon Lucide.
  - Tautan submenu kini berfungsi: **Pengumuman Kelulusan/SPMB** memakai filter kategori, **Buku Digital** memakai filter koleksi digital, **Fasilitas** menggulir ke bagian fasilitas, **Poster** ke bagian poster. Halaman CMS placeholder (`sambutan-kepala-sekolah`, `visi-misi`, `kurikulum`, dll.) disediakan di `supabase/halaman_placeholder.sql` agar tidak 404.
- **File SQL:** `supabase/migrasi_v6.sql`, `supabase/setup_lengkap.sql`, `supabase/halaman_placeholder.sql`.

## 4. Footer sitemap

- **Masalah:** footer lama kurang rapi; sosmed tidak di samping/kanan.
- **Perbaikan:** `src/components/Footer.tsx`:
  - Brand + deskripsi + ikon sosmed di kiri.
  - Empat kolom sitemap: **Navigasi** (semua menu induk), **Informasi** (submenu Informasi), **Layanan** (pengaduan, PPID, buku tamu, download, kalender, alumni, barang hilang, SPMB, perpustakaan, ulasan), **Kontak**.
  - Pita statistik + situs terkait + kartu Facebook (opsional).
  - Pita bawah: copyright, link kebijakan/PPID/sitemap/login/versi, ikon sosmed di kanan, kontrol aksesibilitas.
  - Responsif: kolom menjadi satu kolom di ponsel.

## 5. Pencarian

- **Masalah:** pencarian terasa tidak berfungsi; `/api/search` bergantung pada rewrite Vercel yang bisa kehilangan query string.
- **Perbaikan:**
  - Endpoint langsung `api/search.js` (dan `me.js`, `notifications.js`, `cases.js`, `reviews.js`, `sitemap.js`) — bukan rewrite.
  - `vercel.json` tidak lagi me-rewrite `/api/*`; rewrite tersisa hanya untuk SPA.
  - Vite dev proxy `/api` → `http://localhost:3000` untuk `vercel dev`.
  - Modal pencarian kini **live search** (debounce 300 ms) dengan hasil per kategori; tombol “Cari” tetap membuka `/cari` untuk hasil lengkap.
  - Pencarian mencakup halaman, berita, pengumuman, agenda, dokumen, buku, layanan, karya siswa, galeri, video, guru & tendik, FAQ, dan menu. Satu tabel gagal tidak mematikan pencarian lain.
  - Halaman `/cari` tetap ada dengan highlight kata kunci.

## 6. Ulasan (fitur baru)

- **Masalah:** rating memakai dropdown `<select>` bintang; ulasan hanya di `/ulasan`; tidak ada statistik real-time; tidak ada centang biru admin.
- **Perbaikan:**
  - **5 wajah bintang animasi** di `src/components/RatingFaces.tsx`:
    - 5 = 🤩 mata bintang + senyum lebar + kilau berputar.
    - 4 = 😃 mata senang + senyum lebar.
    - 3 = 😎 kacamata hitam + kilau lensa.
    - 2 = 😐 netral + kedip.
    - 1 = 🥹 menangis + air mata jatuh.
  - Animasi hanya transform/opacity, menghormati `prefers-reduced-motion`; tanpa dependensi three.js agar bundle dan loading tetap ringan.
  - **Kolom `reviews.is_verified`** (centang biru) + **API `is_verified`** + **admin toggle** di `/admin/ulasan`.
  - **Statistik real-time** di `api/_lib/review-stats.js`: total, rata-rata, sebaran 1–5 bintang, persentase 4–5 bintang, jumlah terverifikasi. Dihitung dari baris nyata, bukan angka karangan. Polling 15 detik + saat tab kembali aktif.
  - **Ulasan di beranda** (`src/components/ReviewsHome.tsx`): statistik + 3 ulasan terbaru + “Lihat semua ulasan” + “Tulis ulasan”. Section bisa diaktifkan/dinonaktifkan dari Admin → Beranda.
  - **Halaman `/ulasan` baru**: form dengan wajah bintang (bukan dropdown), filter 5–1 bintang, “Muat lebih banyak”, centang biru, balasan sekolah.
  - **Admin `/admin/ulasan`**: statistik, pencarian, balas, centang biru, hapus.
- **SQL:** `alter table reviews add column if not exists is_verified boolean not null default false;` di `supabase/migrasi_v6.sql`, `supabase/setup_lengkap.sql`, dan `supabase/ulasan.sql`.

## 7. Login admin

- **Masalah:** login demo gagal “Email atau kata sandi salah” karena akun demo tidak dibuat oleh Supabase.
- **Perbaikan:** `supabase/akun_admin.sql` membuat akun `superadmin@demo.amlapura.sch.id` / `Admin123!` (idempotent). `supabase/migrasi_v6.sql` juga membuat 5 akun demo (super admin, editor, guru, siswa, wali). Halaman login menampilkan catatan cara mengaktifkan akun demo.
- **Akun demo (WAJIB dihapus sebelum produksi):**
  - Super Admin: `superadmin@demo.amlapura.sch.id` / `Admin123!`
  - Editor: `editor@demo.amlapura.sch.id` / `Editor123!`
  - Guru: `guru@demo.amlapura.sch.id` / `Guru123!`
  - Siswa: `siswa@demo.amlapura.sch.id` / `Siswa123!`
  - Wali: `wali@demo.amlapura.sch.id` / `Wali123!`

## 8. Performa

- `vite.config.ts` menambahkan `manualChunks` untuk react, supabase, motion, leaflet.
- Chunk utama turun dari ±1.027 kB menjadi ±619 kB (plus chunk terpisah yang dapat di-cache).
- `chunkSizeWarningLimit` 900.

## 9. Integritas data

- Tidak ada data sekolah, angka, testimoni, atau akun sosial yang dikarang.
- Ulasan hanya muncul jika ada baris nyata di tabel `reviews`; statistik dimulai dari 0.
- Logo watermark dibuat dari logo sekolah yang sudah ada di proyek; tidak ada logo/foto sekolah lain yang disalin.
- Semua akun demo diberi label demo dan wajib dihapus sebelum produksi.

## 10. Hasil pengujian

| Pemeriksaan | Hasil |
|---|---|
| `npm run build` (tsc + vite) | **Berhasil** |
| Typecheck TypeScript | **Berhasil** |
| `npm run test:unit` | **14/14 lulus** (termasuk 3 test statistik ulasan baru) |
| ESLint pada file yang diubah | **0 error, 2 warning** (`exhaustive-deps` di HomeSettings/InfoPages; bawaan pola yang sama) |
| ESLint seluruh proyek | Gagal karena 501 `no-explicit-any` + error bawaan lain di file lama; tidak diubah agar tidak memperluas cakupan |
| Visual check | **Lulus** — desktop 1440 px, mobile 390 px, `/ulasan`, drawer mobile, modal pencarian, dan loading screen diperiksa dengan Playwright |
| Build ukuran chunk | Chunk utama ±619 kB (gzip ±165 kB) + chunk react/supabase/leaflet terpisah |

### Catatan visual check
- Loading screen tampil di ponsel dan desktop, lalu memudar; konten tidak berkedip.
- Header desktop: 11 menu induk + submenu dropdown terbuka (Profil, Akademik, Warga Sekolah, Informasi).
- Drawer mobile: semua menu + ikon, submenu Informasi terbuka penuh, tidak ada “bola bullet”.
- Beranda: hero full-bleed, watermark logo terlihat, ulasan muncul di bawah FAQ, footer sitemap rapi.
- `/ulasan`: form wajah bintang, statistik, filter, dan kartu ulasan tampil; tidak ada overflow horizontal.
- Modal pencarian: hasil live muncul saat mengetik; tombol Cari tetap membuka `/cari`.
- Bagian dengan `data-reveal` sengaja baru muncul saat digulir (bukan bug); tangkapan layar full-page diambil setelah digulir.

## 11. Cara upgrade

1. Cadangkan database/website.
2. Jalankan `supabase/migrasi_v6.sql` di Supabase SQL Editor (idempotent). Untuk instalasi baru, `supabase/setup_lengkap.sql` sudah memuat perubahan yang sama.
3. Jalankan `supabase/akun_admin.sql` bila belum bisa login admin.
4. Deploy ulang aplikasi (Vercel) setelah variabel environment Supabase terisi.
5. Buka Admin → Konten → Beranda untuk mengatur latar hero, section, dan layanan cepat.

## 12. Catatan batasan

- Animasi wajah memakai SVG + CSS, bukan three.js, untuk menjaga bundle dan kecepatan loading. Bila ingin three.js, dapat ditambahkan kemudian pada komponen terpisah.
- Statistik ulasan memakai polling 15 detik, bukan Supabase Realtime, karena tabel `reviews` tidak punya policy read publik (Privasi `ip_hash` dan `edit_token`). Ini tetap terasa real-time tanpa membuka data sensitif.
- Akun demo adalah akun nyata di Supabase Auth; hapus/dinonaktifkan sebelum produksi.
