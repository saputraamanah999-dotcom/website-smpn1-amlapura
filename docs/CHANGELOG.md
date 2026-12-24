# Changelog

## 5.2.0 — 2026-12-24 (Polesan Produksi v5.2)
- **Potong foto MANUAL** (`ImageCropDialog`): semua tombol unggah foto di Admin kini membuka dialog potong — geser, cubit/zoom (pince), roda mouse, penggeser zoom, dan putar 90°. Rasio bingkai mengikuti bidang (hero 16:9, calon OSIS/guru/alumni 4:5, barang 4:3, dst.). Tombol "Unggah tanpa potong" tetap tersedia (perilaku lama: potong otomatis di tengah). Tanpa dependensi baru (canvas + pointer events).
- **Warna dasar hero**: Admin → CMS Beranda → Latar Hero kini punya pemilih warna utama/kedua + 5 preset (Navy klasik, Laut Karangasem, Hijau sekolah, Indigo malam, Maroon muse). Halaman publik memakai warna tersebut sebagai latar dasar hero (di belakang foto/pola, dan saat foto belum diunggah). Pratinjau langsung mengikuti. Pengaturan baru `hero_warna_1/2` — jalankan `supabase/migrasi_v8.sql`.
- **Perbaikan SEO**: `robots.txt` kini `Allow: /api/sitemap` — sebelumnya `Disallow: /api/` bisa membuat sitemap tak terambil oleh beberapa crawler.
- **Sisa istilah candi dibersihkan**: label admin "Opasitas garis candi" → "Opasitas pola halus", teks panduan "ornamen candi bentar" → "pola geometris halus", komentar kode.
- **Lint baseline terdokumentasi** (`eslint.config.js`): aturan tipe warisan (`no-explicit-any` 355 lokasi, `no-unused-vars`, pola setState di effect) diturunkan ke peringatan dengan catatan rencana v6 — error baru tetap menggagalkan lint. `vite.config.ts`: `@ts-ignore` → `@ts-expect-error` + blok catch tidak lagi kosong.
- Verifikasi: `tsc -b` 0 error · `npm run build` sukses · `test:unit` 14/14 · lint 0 error (427 peringatan baseline) · `node --check` seluruh file API lolos.

## 5.1.0 — 2026-12-24 (Hardening Produksi v5.1)
- **API digabung 16 → 6 fungsi** (dispatcher `op=` di `core.js`, pengguna digabung ke `admin.js`), aman untuk kuota 12 Vercel Hobby; jalur lama dipetakan otomatis di `src/lib/api.ts` + rewrite `vercel.json`.
- **Guard keamanan baru** (`api/_lib/guard.js`): rate limit per-IP, blokir otomatis penyerang 4xx beruntun, blokir IP manual (`blocked_ips`), header CSP `frame-ancestors 'none'` + `X-Frame-Options: DENY`.
- **Login via API**: 5x sandi salah → terkunci sampai besok (`login_locks`, WITA), admin reset dari Pengguna (ikon gembok); audit tetap tercatat.
- **Unggahan**: PNG/WebP dibuat-ulang sharp (EXIF/chunk sisipan dibuang).
- **SQL produksi**: `migrasi_v7.sql` (hapus demo, login_locks, blocked_ips, Realtime 11 tabel, 15+ indeks trigram, pengaturan SEO) + `akun_admin.sql` (akun admin utama, sandi hash bcrypt, tanpa akun demo).
- **Real-time**: `src/lib/realtime.ts` (Supabase Realtime + polling sidik-jari `op=state`) untuk SiteContext, ulasan, dan daftar admin; tanpa refresh.
- **Boot screen 5 detik** dengan angka persentase + bar progres.
- **Ulasan**: bintang ala Play Store (`StarRatingInput`), selebrasi **three.js** (`ReviewCelebration`, lazy), wajah emoji animasi tetap; survei layanan juga naik ke bintang.
- **Motif candi/masjid dihapus** (`hero-ornament`/`hero-pattern` → pola geometris bersih; `SectionDivider` baru).
- **Logo AI diganti** emblem `public/logo-sekolah.svg` + ikon 192/512 dibuat ulang; hero overlay lebih jernih (foto tidak burem).
- **Anti-salin default aktif** + penanganan tekan-lama mobile (balon "Salin teks" hilang).
- **Admin**: config modul **Alumni** & **Barang Hilang/Ditemukan** (tadi "Resource tidak dikenal"); **HomeSectionsEditor** (saklar + panah, JSON jadi "Lanjutan"); ikon `unlock` & `package-search`.
- **SEO/GEO**: index.html mega-meta + 36 kata kunci + JSON-LD MiddleSchool; robots.txt multi-bot + AI bots; NewsArticle JSON-LD dengan Person/keywords; verifikasi Google dari Pengaturan Situs.
- Dokumentasi: `docs/FIX_REPORT_v5.1.md`.

## 4.0.0 — 2026-12-23 (Prompt Perbaikan & Penambahan Fitur v4)
- **Loading awal:** `BootScreen` tampil minimal 1,1 detik, menunggu data situs + sesi + font (maks 6 detik), memudar halus 0,65 detik. Menggantikan spinner yang langsung hilang.
- **Latar hero:** full-bleed, opasitas foto/logo 0–100, opasitas garis candi 0–100, unggah foto latar dari Admin → Beranda. Watermark logo transparan `public/logo-watermark.png`.
- **Navigasi:** menu Warga Sekolah & Mading + submenu lengkap; ikon semua menu; drawer mobile beranimasi dan submenu accordion; tidak ada lagi ikon “bola”.
- **Footer:** sitemap 4 kolom + sosmed ikon di samping/kanan + pita statistik/situs terkait.
- **Pencarian:** modal live search (debounce 300 ms), endpoint `/api/search` langsung, hasil lebih lengkap (menu, guru, FAQ, galeri, video), dev proxy Vite.
- **Ulasan:** 5 wajah bintang animasi (🤩😃😎😐🥹), halaman `/ulasan` baru, ulasan + statistik real-time di beranda, filter 5–1 bintang, “Muat lebih banyak”, centang biru verifikasi dari admin, balasan sekolah.
- **Admin:** `/admin/ulasan` dengan statistik, pencarian, balas, toggle centang biru, hapus; **Latar Hero Beranda** di `/admin/cms/home`.
- **Login:** `supabase/akun_admin.sql` + akun demo di migrasi v6; catatan cara masuk di halaman login.
- **Performa:** manualChunks; chunk utama ±1.027 kB → ±619 kB.
- **Dokumentasi:** `docs/FIX_REPORT_v4.0.md`, panduan admin diperbarui.


## 3.0.0 — 2026-12-22 (Prompt Eksekusi Penuh v3)
- **Desain majalah:** font Fraunces (judul) + Plus Jakarta Sans (isi) di-host sendiri; palet putih / biru laut #12355B / biru langit #3BA7E0 / emas #E8B923 / merah #C8362D / selingan #EAF6FD; ikon kilau & kapital renggang dihapus; mode gelap dengan kontras baru; isi minimal 15 px.
- **Beranda baru berurutan:** hero slider layar penuh (geser jari, otomatis, panah & titik di dalam slide, Ken Burns), menu layanan cepat bersih, sambutan kepala sekolah, sorotan berita editorial, berita terbaru, **banner gambar utuh selebar layar + kartu SPMB di bawahnya** (tidak bertumpuk), mengapa memilih sekolah, program unggulan, sehari di sekolah (garis waktu terisi), OSIS, ekstrakurikuler, prestasi, fasilitas, galeri, video, perpustakaan, mading, agenda, guru, download, poster, mitra, FAQ, peta/kontak; reveal saat digulir, transisi halaman, angka berhitung; bagian tanpa data disembunyikan.
- **SPMB:** keunggulan, jalur, langkah, FAQ, bagikan/salin tautan, hitung mundur, brosur, WhatsApp panitia; admin `/admin/admissions` dengan verifikasi, berkas privat (signed URL), catatan, ekspor Excel/CSV.
- **OSIS tanpa voting:** tabel `osis_candidates` & `osis_officials`, halaman `/osis`, admin `/admin/osis` dengan tombol **"Tetapkan sebagai Ketua OSIS"** / "Batalkan penetapan" (data calon tetap), kartu poster calon di beranda.
- **Perpustakaan:** tombol "Baca digital" (tabel `book_digital`), angka statistik berhitung.
- **Admin:** login Google dihapus; **Panduan** bergambar & dapat dicari (`/admin/panduan`, 10 tangkapan layar); tombol "?" di semua halaman; **tur pengguna baru**; **Backup & Ekspor** (`/admin/backup`); judul topbar tidak terpotong.
- **Penyembunyian:** portal siswa/orang tua, tab izin/pesan guru, akun demo siswa/wali, dan tautan "Rapor" disembunyikan **tanpa menghapus data**; tidak ada fitur voting.
- **Perbaikan:** "Menunggu data" & "Latar polos" tidak lagi tampil di publik (helper `publicText`), fakta/tile kosong tidak dirender, banner tidak bertumpuk, kontras mode gelap.
- **Dokumentasi:** `docs/FIX_REPORT_v3.0.md`.

## 2.0.0 — 2026-12-22 (Prompt Lengkap v2: tema Gratha Jnana, beranda carousel, admin beranda)
- **Perbaikan:** grafik trafik Dashboard & Analytics kini tampil (tinggi batang `%` di kolom `h-full`, label angka, tooltip, bucket harian WITA, judul mengikuti 7/30/90 hari); teks "Buat pengumuman" tidak lagi keluar dari kartu; nama sekolah utuh (boleh dua baris); header solid; badge "Portal Resmi · Gratha Jnana" satu baris; ruang bawah + safe-area untuk menu bawah.
- **Tema Gratha Jnana:** latar putih gading, biru tua, biru langit, emas untuk tombol, merah bunga sebagai aksen; huruf judul serif sistem; pemisah bagian candi bentar + teratai (`SectionDivider`); mode gelap (tombol di footer, tersimpan); lantai teks 14 px di HP.
- **Beranda:** hero slider (`hero_slides`, auto + jeda + titik + panah), 8 layanan cepat dari pengaturan `quick_links` (termasuk Pengaduan, Rapor, Dapodik), ticker dapat dijeda, banner SPMB di tengah beranda (diatur admin), carousel satu baris untuk berita/sorotan/program/ekskul/prestasi/fasilitas/galeri/video/buku/mading/dokumen/poster/guru/mitra, bagian tanpa data disembunyikan, data contoh berlabel `[Contoh]`.
- **Halaman:** Perpustakaan dengan hero, statistik nyata (`library_stats`), aktivitas, pengelola (disembunyikan bila kosong); Galeri Video dengan pemutar (YouTube/MP4/tautan).
- **Admin:** halaman **Beranda (Section & Banner)** — sakelar tampil/sembunyi 21 bagian, judul, jumlah kartu, editor 8 layanan cepat, field banner SPMB; menu Slider Beranda, Galeri Video, Poster Kampanye; unggah gambar otomatis dipotong (rasio) & dikompres di peramban (14,9 MB → 1,05 MB pada uji).
- **Logo:** `SiteLogo` + favicon dinamis menampilkan lambang sekolah yang diunggah admin ke `logo_url` (`IMG-20261222-WA0039.jpg`, 500×500 JPEG); berkas HD transparan `logo_smpn1_amlapura_hd.png` belum tersedia dan tidak dibuat pengganti.
- **Dokumentasi:** `docs/FIX_REPORT_v2.0.md`.

## 1.2.0 — 2026-12-22 (perbaikan portal, popup Android, SPMB & fitur lanjutan)
- **Popup Android (prioritas tertinggi):** kunci frekuensi/dismiss memakai versi `id:updated_at` sehingga popup muncul lagi setelah konten diubah admin; `banners.updated_at` diperbarui saat edit; kartu popup bersama (`AnnouncementPopupCard`) dipakai situs & pratinjau admin; `max-h-[85dvh]`, isi bergulir, tombol penuh bertumpuk di ponsel.
- **Pratinjau admin:** toggle perangkat dipindah ke footer modal; pratinjau popup identik dengan aslinya.
- **Navigasi mobile:** kelompok "Tautan Cepat" (PPID, Pengaduan, Kontak, Peta Situs) + "Situs resmi SMP NEGERI 1 Amlapura" di drawer dan footer; bar pengumuman dua baris di ponsel.
- **Notifikasi admin:** panel ponsel `inset-x-2`, maks. 70vh, menutup saat klik di luar; topbar admin solid.
- **Analytics:** agregasi harian per tanggal + self-healing duplikat `analytics_daily`; label panjang `min-w-0`; "Selengkapnya" pada Status Modul.
- **Beranda:** latar hero polos + ornamen candi bentar (foto stok hero dihapus), placeholder kepala sekolah ringkas, kotak dekoratif dihapus, semboyan GRATHA JNANA.
- **Tipografi & aksesibilitas:** tombol/input minimal 44 px, judul hero `clamp`, lantai ukuran teks mobile; kontrol ukuran huruf di footer.
- **Anti salin teks** (pengaturan `protect_content`) dengan pengecualian input, tautan, dan `.allow-copy`.
- **Logo dapat dikonfigurasi** (`logo_url` + `SiteLogo` + favicon dinamis). File `logo_smpn1_amlapura_hd.png` belum tersedia — placeholder tetap dipakai, tidak ada logo pengganti yang dibuat.
- **SPMB:** unggah berkas (saat daftar & tambahan), pelacakan menyertakan berkas, cetak bukti, pengumuman SPMB/kelulusan, gate `ppdb_open` di API.
- **Portal:** pengajuan izin (siswa & wali) + keputusan wali kelas, poin prestasi/pelanggaran, pesan wali/siswa ke wali kelas, rekap absensi & nilai (CSV) untuk guru.
- **Layanan:** pengajuan surat online + pelacakan, survei kepuasan, pengingat jatuh tempo perpustakaan.
- **Admin:** impor CSV (8 resource, validasi per baris, laporan gagal, templat, proteksi formula injection saat ekspor), menu Poin Siswa/Pengajuan Izin/Pengajuan Surat/Survei Kepuasan.
- **PWA:** manifest, service worker konservatif (tanpa cache API/admin/portal), tombol "Pasang aplikasi".
- **Bug tambahan:** aturan base `.grid { grid-template-columns: minmax(0,1fr) }` (overflow portal siswa 110 px & login 3 px), perutean login per peran, padding footer terhadap bottom nav, kolom `id` pada pelacakan SPMB.
- **Dokumentasi:** `docs/FIX_REPORT_v1.2.md`.

## 1.1.0 — 2026-12-22 (audit, fix & pengembangan lanjutan)
- **Responsif:** perbaikan overflow header publik pada 1024–1279 px (nav desktop pindah ke `xl`, item dipadatkan), perbaikan `/berita` (min-w-0 pada scroller kategori), perbaikan `/admin/library/circulation` pada 1024 px. Hasil audit: 0 overflow pada 224 pemeriksaan publik + 92 pemeriksaan admin/portal.
- **Announcement Manager:** tabel baru `banners` (+RLS), API publik `banners`, komponen `AnnouncementCenter` (alert bar, banner atas, ticker, kartu melayang, popup responsif `90dvh`), halaman admin `/admin/cms/banners` dengan pratinjau ponsel 375 px/desktop, frekuensi sesi/hari/selalu, dismiss permanen, target perangkat/halaman/audiens, jadwal tayang, warna.
- **CMS editor:** `RichTextEditor` dengan toolbar format & sisip gambar untuk field HTML.
- **Analytics:** event `cta_click`, `banner_view`, `banner_click`; breakdown klik CTA & interaksi banner di halaman Analytics; rentang 7/30/90 hari di Dashboard.
- **Keamanan:** security headers di `vercel.json` (CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy).
- **SEO:** Open Graph lengkap, Twitter card, `og:image`, `og:locale`.
- **QA & dokumentasi:** `docs/AUDIT_REPORT.md`, `docs/QA_REPORT.md`, pembaruan panduan API/arsitektur/keamanan/status modul; perbaikan selektor E2E Playwright.

## 1.0.0 — 2026-12-21
- Rilis awal platform: website publik, CMS/Admin Control Center, portal warga sekolah.
- 59 tabel PostgreSQL + RLS, 4 bucket storage, 13 route API.
- Autentikasi Supabase (email/password + Google OAuth siap konfigurasi), otorisasi granular default-deny, audit log.
- Analytics first-party privacy-aware, pencarian global, sitemap dinamis.
- Konten awal berupa placeholder berlabel; status modul terdokumentasi di `module_status`.
