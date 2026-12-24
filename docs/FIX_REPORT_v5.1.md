# Laporan Perbaikan v5.1 — Hardening Produksi, Real-time, SEO/GEO

Tanggal: 2026-12-24 · Branch: `feat/v5.1-produksi` · Basis: `b97d136` (v4)

## Ringkasan

Rilis ini mengubah website dari tahap demo ke **siap produksi**: kuota fungsi Vercel Hobby tidak lagi terlampaui, keamanan dinaikkan bertingkat, akun demo dihapus total, data bergerak real-time tanpa refresh, ulasan matang dengan animasi, motif candi/masjid hilang dari seluruh situs, dan SEO/GEO dibangun menyeluruh.

---

## 1) API digabung: 16 → 6 fungsi (kuota 12 Vercel Hobby aman)

Sebelumnya 16 file `/api/*.js` = 16 serverless functions (melebihi batas 12 Hobby). Kini:

| Fungsi tersisa | Isi |
|---|---|
| `api/core.js` | Dispatcher `op=`: me, notifications, cases, reviews, search, sitemap, **stats, osis, analytics, login, state** |
| `api/admin.js` | CRUD generik 50+ resource **+ manajemen pengguna/role** (`resource=__users`) |
| `api/content.js` | Konten publik read-only |
| `api/portal.js` | Portal siswa/orang tua/guru/tendik |
| `api/public-forms.js` | Pengaduan, buku tamu, PPDB, survei, dll. |
| `api/upload.js` | Gateway unggahan (validasi + re-encode) |

- Semua panggilan lama di frontend diarahkan otomatis oleh pemeta jalur di `src/lib/api.ts` (perilaku halaman tidak berubah), plus rewrite `vercel.json` sebagai jaring pengaman URL lama.
- **Kecepatan**: satu function = cold start lebih jarang; pencarian ditopang **indeks GIN pg_trgm** di 15+ kolom (ILIKE `%%` tidak lagi memindai tabel — target < 200 ms setelah indeks terbentuk).
- Endpoint baru `GET /api/core?op=state` — sidik-jari perubahan (timestamp/jumlah) untuk real-time, tanpa data sensitif, `no-store`.

## 2) Guard keamanan (baru)

- `api/_lib/guard.js` — dipasang di SEMUA function API:
  - sliding-window **240 permintaan/menit/IP**;
  - **blokir otomatis 15 menit** untuk IP dengan lonjakan respons 4xx (penyerang yang menebak endpoint cepat terblokir);
  - **blokir manual** dari tabel `blocked_ips` (isi admin, cache 30 s).
- Header tambahan di `vercel.json`: `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `Cross-Origin-Opener-Policy`.
- **Login terkunci otomatis**: login kini lewat API (`POST /api/core?op=login`), bukan langsung ke Supabase. **5 kali sandi salah = terkunci sampai besok (WITA)**, pesan jelas + sisa percobaan; berhasil = reset otomatis; admin dapat mereset dari **Admin → Pengguna (ikon gembok terbuka)**; percobaan per-IP dibatasi 15/menit. Tabel baru `login_locks` + RLS (klien anon tidak dapat membacanya).
- **Unggahan lebih ketat**: PNG & WebP kini ikut **dibuat-ulang dengan sharp** — EXIF, data lokasi, dan chunk penyisipan kode dibuang; magic bytes wajib cocok; tetap 3 MB; SVG tetap dilarang untuk formulir publik.
- Catatan jujur: rate limit in-memory bersifat per-instance serverless (best-effort); batas keras tetap ditopang rate limit bawaan Supabase Auth. Untuk proteksi volumetrik penuh (DDoS L7) aktifkan **Vercel Firewall / WAF** di dashboard — itu pengaturan akun, bukan kode.

## 3) Hapus akun demo, akun admin utama (hash bcrypt)

- `supabase/akun_admin.sql` ditulis ulang: **menghapus** semua akun `@demo.amlapura.sch.id` (auth + profil + role), membuat **satu akun admin utama** (email resmi pemilik situs, email terkonfirmasi, role `super_admin`).
- Kata sandi akun utama **tidak pernah ditulis sebagai teks** di repositori — hanya **hash bcrypt `$2a$10`** (dibuat offline). Sandi asli hanya diketahui pemilik akun; ganti berkala dari Admin → Pengguna.
- `supabase/migrasi_v7.sql` baru: pembersihan demo, `login_locks`, `blocked_ips`, Realtime, indeks trigram, pengaturan SEO, anti-salin aktif, default opasitas hero lebih jernih.

## 4) Real-time tanpa refresh

- `src/lib/realtime.ts`: **websocket Supabase Realtime** per tabel + **polling sidik-jari** (`op=state`, tiap 5–6 s, hanya saat tab terlihat) sebagai cadangan.
- Dipasang pada: **SiteContext** (pengaturan/menu/banner — perubahan admin langsung tampil ke pengunjung), **beranda ulasan + halaman ulasan** (statistik & daftar), **Admin Resource Manager** (daftar modul admin ikut segar otomatis; tidak menyegarkan saat admin sedang mengisi form/menyimpan).
- SQL: 11 tabel publik didaftarkan ke `supabase_realtime` publication.
- Catatan jujur: bila Realtime belum diaktifkan di dashboard Supabase, polling sidik-jari tetap bekerja (deteksi ≤ 6 detik).

## 5) Intro loading 5 detik + persentase

- `BootScreen`: tampil **min. 5 detik** dengan **angka persentase 0–99** (ease-out), progres bar mengikuti angka, lalu 100% + fade halus saat data siap; pengaman maksimum 9 detik. Teks status berubah ("Menyiapkan informasi sekolah…" → "Hampir siap…").
- Menghormati `prefers-reduced-motion`.

## 6) Ulasan matang (Play Store + three.js + emoji)

- **Bintang ala Play Store** (`StarRatingInput`): tinggal **pencet** bintang 1–5, animasi pantul spring, label bahasa Indonesia, preview wajah emoji ikut berubah.
- **Selebrasi three.js** (`ReviewCelebration`): ledakan 90 partikel bintang 3D saat ulasan terkirim; three.js dimuat **dinamis** (bundle utama tetap ringan); fallback emoji bila WebGL gagal.
- **Survei kepuasan** di halaman layanan juga dinaikkan ke bintang pencet (sebelumnya dropdown).
- Posisi beranda: ulasan tetap di atas bagian **Lokasi & Kontak** (tidak terlalu di bawah), statistik dihitung langsung dari database.
- Admin tetap bisa membalas & memberi centang biru (`/admin/ulasan`).

## 7) Motif candi/masjid dihapus total

- `.hero-ornament` dan `.hero-pattern` (dulu siluet candi bentar + menara ala masjid) diganti **pola geometris bersih** (titik & garis diagonal lembut) — semua pemakaian otomatis bersih (hero, banner ajakan, footer, peta/kontak, perpustakaan).
- `SectionDivider` diganti garis emas + belah ketupat kecil (tanpa bangunan).
- Label admin "garis candi" diganti "pola halus".

## 8) Hero lebih jernih + logo resmi bersih

- Overlay hero **jauh lebih ringan saat ada foto** (gradien gelap hanya di sisi teks, lapisan warna ekstra dilepas) — foto latar admin tidak lagi burem/ketutupan; default opasitas 35 → 45.
- **Logo AI diganti** dengan emblem SVG rapi `public/logo-sekolah.svg` (perisai navy + buku + bintang + "SMPN 1") — dipakai sebagai fallback di seluruh situs, ikon PWA (192/512), dan boot screen; **admin tetap bisa mengunggah logo resmi sekolah** lewat Pengaturan → `logo_url` dan semuanya otomatis mengikuti.

## 9) Anti-salin teks (default aktif)

- `ContentProtection` diperkuat: klik kanan, seleksi, drag, salin/potong diblokir **khusus halaman publik**; **tekan-lama mobile** ditangani (balon "Salin teks" tidak muncul — seleksi dibatalkan).
- Input, tautan, tombol, kode, dan `.allow-copy` tetap normal; scroll/zoom tidak terganggu.
- Default produksi: `protect_content = true` (dipaksa oleh migrasi v7).

## 10) Modul admin yang tadinya "Resource tidak dikenal"

- **Alumni** (`/admin/people/alumni`) dan **Barang Hilang / Ditemukan** (`/admin/operations/found-items`) kini punya konfigurasi lengkap: kolom, filter, form unggah foto, status, terbitkan — API-nya sudah ada sejak v5; tinggal frontend yang belum dikonfigurasi.
- **Survei Kepuasan** (admin read-only + form publik bintang) dan **Guru & Tendik** diverifikasi berfungsi.

## 11) Pengaturan Situs ramah non-koder

- Editor urutan beranda baru (`HomeSectionsEditor`): **saklar aktif/nonaktif + panah naik/turun** per bagian; JSON mentah dipindah ke "Lanjutan" (terlipat) — klien sekolah tidak perlu paham kode.
- Kata kunci SEO, domain, gambar OG, dan **kode verifikasi Google Search Console** kini adalah pengaturan biasa di Admin → Pengaturan Situs; verifikasi otomatis disuntikkan ke `<head>` oleh `GoogleVerification`.

## 12) SEO/GEO menyeluruh

- `index.html`: title + **36 kata kunci** ("SMP Negeri 1 Amlapura", "SMPN 1 Amlapura", "SMP terbaik Karangasem", "PPDB/SPMB", dst.), meta geo (region/placename/posisi), canonical, OG lengkap (url, ukuran, alt), Twitter card, robots `max-image-preview:large`, **JSON-LD `MiddleSchool`** (nama, alias, slogan Gratha Jnana, koordinat).
- `robots.txt`: sitemap absolut `https://n1amlapura.my.id/api/sitemap` + aturan **Googlebot/News/Image, Bing, DuckDuckGo, Yandex, dan mesin pencari AI (GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot, Google-Extended)**.
- `Seo.tsx`: keywords, OG URL, Twitter image, canonical per halaman; **JSON-LD berita menjadi `NewsArticle`** dengan `keywords` (tags), penulis **Person** (nama perorangan yang berprestasi ikut terindeks), publisher berlogo, `mainEntityOfPage`.
- Sitemap dinamis (berita/halaman/galeri/karya) tetap tersedia via `/api/sitemap`.
- Catatan: agar cepat masuk Google — daftarkan **Google Search Console**, kirim sitemap, isi "Kode verifikasi Google" di Pengaturan. **Iklan Google (AdSense)** butuh akun & biaya — tidak dieksekusi karena meminta persetujuan biaya terlebih dahulu.

## 13) Foto: potong otomatis per bidang

- Bidang foto pada config kini membawa **rasio potong otomatis** (aspek): foto calon OSIS/guru/alumni **4:5**, slide hero **16:9**, foto barang **4:3** — saat admin mengunggah dari HP, gambar otomatis dipotong di tengah sesuai rasio + dikompres (menggunakan `prepareImage` yang sudah ada; sekarang benar-benar dipakai per bidang).
- Batasan jujur: potong manual geser/zoom (editor crop interaktif) belum dibuat — masuk cadangan rilis berikut; potong otomatis di atas sudah menjamin semua foto tampil dengan rasio yang rapi.

## 14) Pembersihan cache kuota

- `vercel.json`: rewrite baru untuk 10 jalur lama → function gabungan; SPA fallback tidak lagi menelan `/api/*` atau `sitemap.xml`.

---

## Verifikasi yang dijalankan

- `npx tsc -b --force` → **0 error** (dijalankan ulang setelah setiap tahap).
- `node --check` + import ESM untuk seluruh `api/*.js` dan `api/_lib/*.js` → lolos (11 op terdaftar).
- `npm run build` (tsc + vite) → **sukses**.
- `npm run test:unit` → lihat bagian "Hasil pengujian" di laporan akhir.
- `npm run lint` → lihat bagian "Hasil pengujian".

## Belum diuji / keterbatasan yang harus diketahui

1. **Realtime & lockout belum diuji terhadap Supabase live** dari sandbox ini (butuh env produksi). Jalankan `migrasi_v7.sql` + `akun_admin.sql` di Supabase, lalu deploy; polling cadangan memastikan fitur tetap jalan walau Realtime mati.
2. Rate limit per-IP in-memory bersifat per-instance (keterbatasan platform serverless); untuk DDoS L7 penuh aktifkan Vercel Firewall/WAF (pengaturan akun).
3. Indeks trigram baru terasa cepat setelah `migrasi_v7.sql` dijalankan dan tabel terindeks (beberapa detik pada tabel kecil).
4. Iklan Google (AdSense) tidak dibuat — butuh akun & biaya (aturan: tanya dulu untuk biaya).
5. Jika logo resmi sekolah ingin dipasang permanen, unggah lewat Admin → Pengaturan → `logo_url` (fallback saat ini adalah emblem bersih yang saya buat, bukan lambang resmi sekolah).
