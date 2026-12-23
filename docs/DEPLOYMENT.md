# Deployment

## Prasyarat
- Proyek Supabase (PostgreSQL + Storage + Auth).
- Akun Vercel (atau hosting setara yang mendukung fungsi serverless `/api`).
- Domain sekolah (opsional, disarankan) + DNS.

## Variabel lingkungan (Vercel → Project Settings → Environment Variables)
| Nama | Cakupan | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `VITE_SUPABASE_URL` | server + client | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY` | server + client | anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | server saja | **rahasia** — jangan pernah diekspos ke client |
| `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_AUTH_PROXY` | client | opsional untuk Google OAuth |
| `FULLSTACK_PROJECT_REF`, `FULLSTACK_RESTORE_API_URL` | server | dipakai `api/db-wake.js` |

## Langkah
1. `npm ci && npm run build` — pastikan typecheck + build lulus.
2. Deploy ke Vercel (`vercel --prod` atau integrasi Git).
3. Di Supabase → Authentication → URL Configuration: tambahkan domain produksi ke Site URL & Redirect URLs (`https://<domain>/reset-password`).
4. Google OAuth (opsional): buat OAuth Client, tambahkan redirect URI proxy, isi env, aktifkan Google provider di Supabase, tambahkan domain ke authorized domains.
5. Buat bucket: `public-school-assets`, `public-news-media`, `public-documents` (publik), `private-attachments` (privat).
6. Jalankan migrasi tabel (lihat `docs/ARCHITECTURE.md` untuk daftar tabel) dan seed `role_permissions`, `site_settings`, `navigation_menus`, `module_status`.
7. Buat Super Admin pertama melalui Supabase Dashboard → Authentication → Add user, lalu tambahkan baris `profiles` + `user_roles` (`super_admin`).
8. **Hapus akun & data demo** sebelum produksi (lihat README).
9. Isi `site_settings` dengan data resmi sekolah.
10. Uji: login tiap role, CRUD konten, unggah media, form publik, portal, audit log.

## Pasca-deploy
- Tambahkan `/api/sitemap` ke Google Search Console (perlu rewrite `/sitemap.xml` → `/api/sitemap` di hosting).
- Atur header keamanan (CSP, HSTS, X-Frame-Options) di `vercel.json` atau dashboard.
- Aktifkan backup harian Supabase sesuai paket.
- Hapus `robots.txt` Disallow untuk `/admin` sudah tersedia di `public/robots.txt`.
