# Log edit (23 Des 2026, rilis v5). Build hijau, 11/11 unit test pass.

## Perbaikan bug (ditemukan saat audit, sebelum penambahan fitur)
- **SiteContext crash (kritis):** sebuah `useEffect` dipanggil di dalam `useEffect` lain (hook di dalam callback) → seluruh aplikasi crash saat runtime. Sekarang hook berada di level komponen; favicon ikut logo, warna utama (`warna_utama`) mengganti `--color-navy`.
- **Respons API tidak valid tidak lagi menghancurkan halaman:** bila endpoint mengembalikan HTML/null (mis. fallback saat dev), SiteContext menganggapnya kosong, bukan error.
- `api/db-wake.js` dan `api/db-client.js` dipindah ke `api/_lib/` — sebelumnya Vercel mencoba menjadikannya serverless function tanpa default export (risiko gagal deploy + menghabiskan kuota).

## Batas fungsi Vercel Hobby (12) — 15 → 10
- Endpoint kecil digabung ke `api/core.js` dengan dispatch `?op=`; logika dipindah utuh ke `api/_lib/handlers.js` (tanpa mengubah perilaku):
  - `/api/me` → `core?op=me`, `/api/notifications` → `op=notifications`, `/api/cases` → `op=cases`, `/api/reviews` → `op=reviews`, `/api/search` → `op=search`, `/api/sitemap` → `op=sitemap` (rewrite di `vercel.json`).
- Daftar function akhir: admin, analytics, content, core, osis, portal, public-forms, stats, upload, users = **10** (≤ 12). `_lib` diawali garis bawah sehingga tidak dihitung.
- CSP di `vercel.json` ditambah `https://www.facebook.com` pada `frame-src` untuk plugin resmi Facebook.

## Fitur baru v5 (semua dikendalikan dari admin)
- **Footer v2 (mengikuti referensi smkn1denpasar):** pita **Statistik** (pengunjung hari ini, total, kunjungan hari ini/total, pengunjung daring — angka nyata dari `analytics_daily`/`analytics_events`, endpoint publik baru `/api/stats`, tanpa IP mentah), **Situs Terkait** (JSON dari Pengaturan), dan **kartu Facebook** (plugin Page resmi; sakelar `fb_plugin_aktif` + `fb_page_url`; mati = iframe tidak dirender sama sekali).
- **Beranda — hero:** kartu **foto Kepala Sekolah** (sudut melengkung + papan nama, dari `principal_photo`/`principal_name`) dan **kolase 4 guru** di bawahnya; tampil hanya bila foto resmi sudah diunggah, tanpa foto tetap kartu fakta (NPSN/Akreditasi).
- **Beranda — blok "Bingung Memilih Sekolah?"** sesuai referensi: blok navy gelap, foto kiri, judul/deskripsi/tombol dari Pengaturan (`cta_blok_*`), tombol utama ke SPMB. Editor lengkap di Admin → Beranda.
- **Galeri:** kartu **3 foto bertumpuk ala polaroid** yang menyebar saat hover/disentuh (`:active`), **jumlah foto nyata** dari API (`photo_count` dihitung per album), tanggal + lokasi; lightbox keyboard sudah ada dari v4.
- **SPMB:** banner foto di atas halaman (Admin → Galeri → Poster Kampanye kategori `spmb`, dengan urutan & terbit), pertanyaan **"Tahu sekolah ini dari mana?"** (Website, TikTok, Instagram, Facebook, YouTube, Teman/keluarga, SD asal, Lainnya + isian), jawaban tersimpan di kolom baru `ppdb_registrations.source_info` (API tetap menerima pendaftaran sebelum migrasi dijalankan), **draf tersimpan** otomatis di peramban + tombol Lanjutkan/Hapus Draf.
- **Admin SPMB:** kartu **grafik sumber informasi** (bar + persentase) dan **unduh CSV sumber**; kolom "Sumber info" ikut dalam ekspor Excel/CSV pendaftar dan modal detail.
- **Halaman baru:** `/kalender` (Kalender Akademik, grid bulanan dari data agenda, navigasi bulan, daftar agenda bulan ini), `/alumni` (profil alumni), `/barang-hilang` (barang hilang/ditemukan). Ketiganya masuk hub Informasi, footer, menu HP, dan `/api/sitemap`.
- **Admin baru:** resource `alumni` (Admin → Profil → Alumni, izin `profile.manage`) dan `found_items` (Admin → Operasional → Barang Hilang/Ditemukan, izin `operations.manage`).
- **Tombol WhatsApp melayang** resmi (nomor + sakelar `whatsapp_aktif` di Pengaturan; kosong/matikan = disembunyikan, tanpa API pihak ketiga).
- **Kontras tinggi** (aksesibilitas): tombol di footer menyimpan preferensi di peramban, override token warna lewat kelas `.hc`.
- **Media sosial di menu HP** (drawer) dan tetap di header 2xl/footer.

## Migrasi database
- `supabase/migrasi_v5.sql` (idempotent): kolom `source_info`, tabel `alumni` & `found_items` + RLS + index, dan seed pengaturan baru (`fb_page_url`, `fb_plugin_aktif`, `situs_terkait`, `whatsapp`, `whatsapp_aktif`, `cta_blok_*`). Jalankan di SQL Editor Supabase sebelum/bersamaan deploy.

## Uji yang dilakukan
- `npm install --ignore-scripts` + `npm rebuild sharp` → sharp OK.
- `tsc -b` + `vite build` hijau; `eslint` pada file baru hanya menemukan pola `any` yang sudah jadi konvensi proyek; `node --test` **11/11 pass** (termasuk test baru: agregat statistik, registry resource baru, rewrite core).
- Uji visual Playwright (agent-browser): beranda/kalender/faq/galeri/spmb di 375 dan 1440 px → **tidak ada scroll menyamping**; loader boot berlogo tampil dan hilang; footer statistik, kartu galeri bertumpuk, blok ajakan, kartu kepala sekolah terverifikasi dengan data tiruan (mock) dan tanpa data (empty state jujur).
- Error console di sandbox hanya `supabaseUrl`/gagal fetch — kredensial Supabase memang tidak diisi di lingkungan lokal, bukan bug kode.

## Belum / menunggu (jujur)
- Deploy Vercel + migrasi Supabase belum dijalankan (butuh akun/keputusan pemilik).
- RLS untuk tabel baru sudah ditulis; belum diuji dengan Supabase live.
- Facebook Page Plugin belum diuji dengan URL halaman asli (menunggu URL halaman sekolah).
- WAF tetap harus diaktifkan di dashboard hosting (tidak ada tombol palsu di website).
- Portal warga sekolah per role belum diuji satu per satu dengan akun nyata.
- Angka/akun sosial/foto siswa tidak pernah dikarang — menunggu data & izin resmi sekolah.
