# Backup & Restore

## Backup
- **Database:** Supabase Dashboard → Database → Backups (harian pada paket berbayar; manual via `pg_dump` bila perlu).
- **Storage:** salin bucket `public-*` dan `private-attachments` secara berkala (Supabase CLI `supabase storage cp` atau skrip S3-compatible).
- **Konfigurasi:** simpan `.env.example` + daftar environment Vercel di password manager tim (bukan di repo).

## Restore (uji berkala, jangan hanya mengandalkan job)
1. Buat proyek Supabase baru (atau gunakan staging).
2. Restore dump database ke proyek tersebut.
3. Buat ulang bucket + policy, unggah kembali isi storage.
4. Perbarui environment Vercel (URL, anon key, service role key) dan redeploy.
5. Smoke test: beranda, login tiap role, CRUD konten, unggah media, form publik, portal.
6. Catat waktu & hasil uji restore.

## Retensi data
- Event analytics mentah: default 90 hari (`site_settings.analytics_retention_days`). Pembersihan dapat dijadwalkan via Supabase Scheduled Functions:
  `delete from analytics_events where created_at < now() - interval '90 days';`
- Data PPDB, pengaduan, dan buku tamu mengikuti kebijakan retensi sekolah yang ditetapkan kemudian.
