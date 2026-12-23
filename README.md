# Platform Digital SMP Negeri 1 Amlapura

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

## Akun demo (WAJIB dihapus/dinonaktifkan sebelum produksi)

| Role | Email | Kata sandi |
|---|---|---|
| Super Admin | `superadmin@demo.amlapura.sch.id` | `Admin123!` |
| Editor / Redaksi | `editor@demo.amlapura.sch.id` | `Editor123!` |
| Guru | `guru@demo.amlapura.sch.id` | `Guru123!` |
| Siswa | `siswa@demo.amlapura.sch.id` | `Siswa123!` |
| Orang Tua / Wali | `wali@demo.amlapura.sch.id` | `Wali123!` |

Data akademik demo (kelas “VII A (Demo)”, siswa “Siswa Demo”, dsb.) diberi label **Demo** dan dapat dihapus melalui Admin Control Center.

### Cara masuk sebagai admin (bila login gagal)

Akun demo **tidak otomatis dibuat** oleh Supabase. Jika halaman login menampilkan “Email atau kata sandi salah”, buat akun super admin dengan salah satu cara:

1. Supabase Dashboard → **SQL Editor** → New query → paste seluruh isi `supabase/akun_admin.sql` → **Run**. File ini idempotent (aman dijalankan berulang; sandi demo direset ke `Admin123!` agar login berhasil).
2. Lalu buka `/login` dan masuk dengan:
   - Email: `superadmin@demo.amlapura.sch.id`
   - Kata sandi: `Admin123!`
3. Alternatif: jalankan `supabase/migrasi_v6.sql` (sudah termasuk akun demo + menu + ulasan + latar hero) atau `supabase/setup_lengkap.sql` untuk instalasi baru.

Setelah masuk, ganti sandi demo dari **Admin → Pengguna** sebelum publikasi, dan hapus/dinonaktifkan akun demo lain.

## Fitur utama

**Publik** — Popup/banner/ticker/alert bar/kartu pengumuman yang dapat diatur admin (target perangkat, halaman, frekuensi, dismiss), Beranda terkonfigurasi (13 section), Profil & 16 halaman CMS, Akademik (kurikulum, program, agenda + ekspor `.ics`, prestasi), Warga Sekolah (direktori guru/tendik dengan pencarian & pagination), Berita (kategori, pencarian, populer, artikel terkait, share, view count), Galeri (album + lightbox keyboard), Informasi (pengumuman, pengaduan + pelacakan tiket, layanan, FAQ, buku tamu, PPID + permohonan informasi, download center, tautan penting, live streaming, SPMB/PPDB + pelacakan), Perpustakaan (katalog + reservasi), Mading Digital (karya siswa + kirim karya), pencarian global, kontak, kebijakan privasi.

**Admin Control Center** — Dashboard KPI dengan rentang 7/30/90 hari, Analytics, Announcement Manager (popup/banner/ticker/alert/kartu dengan pratinjau ponsel/desktop), CMS generik untuk 40+ resource (CRUD, pencarian, filter, pagination, aksi massal, ekspor CSV, alur status berita, riwayat versi), Menu builder, Media Manager, Pengguna, Role & Permission, Pengaturan situs (identitas & watermark terkunci), Audit log, Status Modul, Pengaduan (thread + balasan), Moderasi Mading, Sirkulasi Perpustakaan, SPMB.

**Portal** — Siswa (jadwal, tugas + pengumpulan, absensi, nilai, materi, perpustakaan), Orang tua/wali (hanya anak terverifikasi, read-only), Guru (jadwal, absensi, jurnal, materi, tugas + penilaian, input nilai), Tendik/staf (ringkasan operasional).

**Keamanan** — verifikasi token Supabase di server, izin dari `role_permissions` (default-deny, wildcard hanya `super_admin`), RLS pada 40+ tabel, sanitasi HTML, validasi & rate limit, audit log setiap mutasi, signed URL untuk berkas privat, deteksi pemakaian sebelum hapus media, kunci identitas/watermark.

## Status modul

Lihat `docs/MODULE_STATUS.md` atau menu **Admin → Status Modul** (data tersimpan di tabel `module_status`). Ringkasnya: fitur inti siap UAT; Google OAuth, email transaksional, WhatsApp, SPMB dibuka, rapor digital, backup terjadwal, dan virtual tour berstatus **menunggu konfigurasi/keputusan sekolah**; bank soal, PWA, 2FA berstatus **Planned**; Firebase Auth **Disabled** (tidak diperlukan).

## Dokumentasi

`docs/FIX_REPORT_v3.0.md` · `docs/FIX_REPORT_v2.0.md` · `docs/FIX_REPORT_v1.2.md` · `docs/AUDIT_REPORT.md` · `docs/QA_REPORT.md` · `docs/ARCHITECTURE.md` · `docs/DEPLOYMENT.md` · `docs/SECURITY_PRIVACY.md` · `docs/ADMIN_GUIDE.md` · `docs/USER_GUIDE.md` · `docs/API.md` · `docs/BACKUP_RESTORE.md` · `docs/MODULE_STATUS.md` · `docs/DATA_REQUIRED.md` · `docs/CHANGELOG.md`
