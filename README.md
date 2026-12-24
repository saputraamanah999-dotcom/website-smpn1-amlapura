# Platform Digital SMP Negeri 1 Amlapura

**Rilis 5.1.0 (Hardening Produksi v5.1)** — API digabung dari 16 menjadi **6 fungsi serverless** (aman untuk kuota 12 Vercel Hobby, respons lebih cepat dengan indeks trigram), **guard keamanan** (rate limit per-IP, blokir serangan otomatis, blokir IP manual, header CSP ketat), **login terkunci otomatis 5 kali sandi salah sampai besok + reset dari Admin → Pengguna**, unggahan gambar PNG/WebP ikut dibuat-ulang (EXIF/chunk sisipan dibuang), **akun demo dihapus** dengan SQL produksi baru (`migrasi_v7.sql` + `akun_admin.sql`, sandi tersimpan sebagai hash bcrypt), **real-time tanpa refresh** (websocket Supabase + polling sidik-jari untuk beranda, ulasan, dan panel admin), **intro loading 5 detik dengan animasi persentase**, **ulasan ala Play Store** (bintang tinggal pencet) dengan **selebrasi three.js** dan wajah emoji animasi, **motif candi/masjid dihapus total** diganti pola geometris bersih, **logo AI diganti emblem SVG resmi yang bersih** (`/logo-sekolah.svg`, mudah diganti admin), **hero lebih jernih** (overlay lebih ringan), **anti-salin teks aktif default** (termasuk tekan-lama mobile), **modul Alumni & Barang Hilang/Ditemukan kini terkelola penuh di admin**, **Pengaturan Situs ramah non-koder** (urutan bagian beranda pakai saklar + panah, JSON hanya di "Lanjutan"), **SEO/GEO total** (meta + kata kunci luas, JSON-LD School & NewsArticle dengan nama perorangan, robots.txt multi-bot termasuk mesin pencari AI, sitemap, verifikasi Google dari Pengaturan). Laporan: `docs/FIX_REPORT_v5.1.md`.

**Rilis 4.0.0 (Prompt Perbaikan & Penambahan Fitur v4)** — layar pemuatan awal yang benar-benar terlihat (minimal 1,1 detik, memudar halus, menunggu data situs + sesi + font), latar hero **full-bleed** dengan **opasitas foto/logo 0–100** dan **unggah foto latar dari Admin → Beranda**, garis candi full-bleed dengan opasitas terpisah, navigasi lengkap dengan **submenu dropdown** di desktop dan **drawer mobile beranimasi** (Warga Sekolah, Mading, Informasi, SPMB, dll.), **footer sitemap** dengan media sosial di samping/kanan, **pencarian live** di modal + endpoint `/api/search` langsung, **ulasan di beranda** dengan statistik **real-time** (rata-rata, sebaran 1–5 bintang, persentase kepuasan), **5 wajah bintang animasi** (🤩😃😎😐🥹) pengganti dropdown, halaman `/ulasan` baru, **centang biru verifikasi dari admin** yang bisa ditambah/dihapus, dan **akun admin demo** yang dapat dibuat lewat SQL. Laporan: `docs/FIX_REPORT_v4.0.md`.

**Rilis 3.0.0 (Prompt Eksekusi Penuh v3)** (Prompt Eksekusi Penuh v3)** — desain majalah dengan font Fraunces + Plus Jakarta Sans, palet biru laut/biru langit/emas, beranda baru berurutan (hero layar penuh, layanan cepat, banner gambar utuh + kartu SPMB, mengapa memilih, sehari di sekolah, OSIS), SPMB lengkap, OSIS tanpa voting dengan “Tetapkan sebagai Ketua OSIS”, Panduan bergambar + tur + tombol “?”, Backup & ekspor, login Google dihapus, portal siswa/orang tua disembunyikan tanpa menghapus data, “Menunggu data”/“Latar polos” tidak tampil di publik. Laporan: `docs/FIX_REPORT_v3.0.md`.

**Rilis 2.0.0 (Prompt Lengkap v2)** — perbaikan grafik trafik (batang `%` di kolom `h-full`, bucket WITA, label & tooltip, 7/30/90 hari), teks Aksi Cepat tidak meluber, nama sekolah utuh dua baris, header solid, badge ringkas; tema **Gratha Jnana** (putih gading, biru tua, biru langit, emas, judul serif, pemisah candi bentar + teratai, mode gelap); beranda baru (hero slider, 8 layanan cepat, ticker dapat dijeda, banner SPMB, carousel satu baris, bagian tanpa data disembunyikan); Perpustakaan dengan statistik nyata; Galeri Video dengan pemutar; halaman admin **Beranda (Section & Banner)**; unggah gambar otomatis potong + kompres. Laporan: `docs/FIX_REPORT_v2.0.md`. **Logo:** lambang sekolah yang diunggah admin (`IMG-20261222-WA0039.jpg`, 500×500 JPEG) tampil di header/footer/login/admin/portal/favicon melalui `logo_url`; berkas HD transparan `logo_smpn1_amlapura_hd.png` belum tersedia sehingga belum terpasang (tidak ada logo pengganti yang dibuat).

**Rilis 1.2.0** — perbaikan popup Android (muncul lagi setelah konten diubah admin), pratinjau popup identik, navigasi mobile (Tautan Cepat), panel notifikasi admin, analytics harian, portal izin/poin/pesan, SPMB (unggah berkas, cetak bukti, pengumuman), pengajuan surat online, survei kepuasan, impor CSV, PWA, kontrol ukuran huruf, anti salin teks, dan logo yang dapat dikonfigurasi. Laporan: `docs/FIX_REPORT_v1.2.md`. **Logo resmi belum terpasang** karena file `logo_smpn1_amlapura_hd.png` tidak tersedia.

Website sekolah full-stack: **website publik**, **CMS + Admin Control Center**, dan **portal warga sekolah** (siswa, orang tua/wali, guru, tendik) dengan autentikasi, otorisasi granular default-deny, RLS, audit log, dan analytics privacy-aware.

> **Kejujuran konten:** platform ini tidak mengarang identitas, logo, foto, statistik, atau informasi resmi sekolah. Semua data faktual yang belum tersedia ditandai *“Menunggu konfirmasi sekolah”* dan dapat diisi admin melalui Admin Control Center. Logo dan foto yang tampil adalah **placeholder** yang diberi label jelas.

## Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | Vite + React 19 + TypeScript strict + Tailwind CSS v4 + Framer Motion + Lucide |
| Backend | Vercel Serverless Functions (`/api`) — Node ESM |
| Database | Supabase PostgreSQL (59 tabel) + Row Level Security |
| Storage | Supabase Storage (3 bucket publik + 1 bucket privat) |
| Auth | Supabase Auth (email/password + Google OAuth via proxy). Firebase Auth **tidak** digunakan. |
| Analytics | Event first-party di tabel `analytics_events` + agregat `analytics_daily` |

> Catatan runtime: spesifikasi menyebut Next.js App Router. Lingkungan eksekusi proyek ini adalah **Vite SPA + Vercel Functions**; arsitektur, API, database, keamanan, dan fitur dibuat setara. Konsekuensinya: SSR/SSG/ISR penuh tidak tersedia (metadata diatur client-side, sitemap dinamis di `/api/sitemap`). Detail di `docs/ARCHITECTURE.md`.

## Mulai cepat

```bash
npm install
cp .env.example .env   # isi kredensial Supabase Anda
npm run dev            # frontend (API routes berjalan di Vercel dev / deploy)
npm run build          # typecheck + build produksi
npm run test:unit      # unit test helper & matriks izin
```

Deploy: `vercel` (atau tombol deploy). Variabel lingkungan ada di `.env.example`.

## Akun produksi (tanpa akun demo)

Rilis 5.1 **menghapus seluruh akun demo**. Satu akun super admin utama dibuat dari SQL dengan kata sandi tersimpan sebagai **hash bcrypt** (bukan teks asli — aman untuk repositori publik).

### Urutan setup database (produksi)

1. Supabase Dashboard → **SQL Editor** → jalankan `supabase/setup_lengkap.sql` (instalasi baru / pembaruan skema).
2. Jalankan `supabase/migrasi_v7.sql` — hardening produksi: hapus akun demo, tabel `login_locks` & `blocked_ips`, Realtime, indeks pencarian trigram, pengaturan SEO.
3. Jalankan `supabase/akun_admin.sql` — membuat akun admin utama (email resmi pemilik situs, terkonfirmasi, role super_admin) dan membersihkan sisa demo.

Semua file idempotent (aman dijalankan berulang). **Kata sandi akun admin hanya diketahui pemiliknya** — jangan dibagikan; ganti berkala dari Admin → Pengguna → “Reset sandi”.

### Aturan login baru (keamanan)

- **5 kali sandi salah** → akun terkunci **sampai besok** (zona WITA) dengan pesan jelas di halaman login.
- Admin dapat mereset kunci: **Admin → Pengguna → ikon gembok terbuka** (reset kunci login).
- Percobaan login per jaringan dibatasi; percobaan beruntun yang abnormal diblokir sementara oleh guard situs.

## Fitur utama

**Publik** — Popup/banner/ticker/alert bar/kartu pengumuman yang dapat diatur admin (target perangkat, halaman, frekuensi, dismiss), Beranda terkonfigurasi (13 section), Profil & 16 halaman CMS, Akademik (kurikulum, program, agenda + ekspor `.ics`, prestasi), Warga Sekolah (direktori guru/tendik dengan pencarian & pagination), Berita (kategori, pencarian, populer, artikel terkait, share, view count), Galeri (album + lightbox keyboard), Informasi (pengumuman, pengaduan + pelacakan tiket, layanan, FAQ, buku tamu, PPID + permohonan informasi, download center, tautan penting, live streaming, SPMB/PPDB + pelacakan), Perpustakaan (katalog + reservasi), Mading Digital (karya siswa + kirim karya), pencarian global, kontak, kebijakan privasi.

**Admin Control Center** — Dashboard KPI dengan rentang 7/30/90 hari, Analytics, Announcement Manager (popup/banner/ticker/alert/kartu dengan pratinjau ponsel/desktop), CMS generik untuk 40+ resource (CRUD, pencarian, filter, pagination, aksi massal, ekspor CSV, alur status berita, riwayat versi), Menu builder, Media Manager, Pengguna, Role & Permission, Pengaturan situs (identitas & watermark terkunci), Audit log, Status Modul, Pengaduan (thread + balasan), Moderasi Mading, Sirkulasi Perpustakaan, SPMB.

**Portal** — Siswa (jadwal, tugas + pengumpulan, absensi, nilai, materi, perpustakaan), Orang tua/wali (hanya anak terverifikasi, read-only), Guru (jadwal, absensi, jurnal, materi, tugas + penilaian, input nilai), Tendik/staf (ringkasan operasional).

**Keamanan** — verifikasi token Supabase di server, izin dari `role_permissions` (default-deny, wildcard hanya `super_admin`), RLS pada 40+ tabel, sanitasi HTML, guard situs (rate limit per-IP, blokir serangan otomatis, blokir IP manual dari tabel `blocked_ips`), kunci login otomatis 5x salah, validasi unggahan ketat (magic bytes + buat-ulang JPG/PNG/WebP membuang EXIF/chunk sisipan), CSP + X-Frame-Options + HSTS di vercel.json, audit log setiap mutasi, signed URL untuk berkas privat, deteksi pemakaian sebelum hapus media, kunci identitas/watermark, anti-salin teks publik.

## Status modul

Lihat `docs/MODULE_STATUS.md` atau menu **Admin → Status Modul** (data tersimpan di tabel `module_status`). Ringkasnya: fitur inti siap UAT; Google OAuth, email transaksional, WhatsApp, SPMB dibuka, rapor digital, backup terjadwal, dan virtual tour berstatus **menunggu konfigurasi/keputusan sekolah**; bank soal, PWA, 2FA berstatus **Planned**; Firebase Auth **Disabled** (tidak diperlukan).

## Dokumentasi

`docs/FIX_REPORT_v5.1.md` · `docs/FIX_REPORT_v4.0.md` · `docs/FIX_REPORT_v3.0.md` · `docs/FIX_REPORT_v2.0.md` · `docs/FIX_REPORT_v1.2.md` · `docs/AUDIT_REPORT.md` · `docs/QA_REPORT.md` · `docs/ARCHITECTURE.md` · `docs/DEPLOYMENT.md` · `docs/SECURITY_PRIVACY.md` · `docs/ADMIN_GUIDE.md` · `docs/USER_GUIDE.md` · `docs/API.md` · `docs/BACKUP_RESTORE.md` · `docs/MODULE_STATUS.md` · `docs/DATA_REQUIRED.md` · `docs/CHANGELOG.md`
