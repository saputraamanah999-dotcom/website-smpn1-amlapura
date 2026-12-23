# Keamanan & Privasi

## Kontrol yang diterapkan
- **Autentikasi:** Supabase Auth; token diverifikasi di server pada setiap request (`auth.getUser`). Sesi nonaktif ditolak (`profiles.is_active=false` + ban akun).
- **Otorisasi default-deny:** izin diambil dari `role_permissions`; tidak ada izin = 403. Super Admin satu-satunya wildcard. Resource admin memakai whitelist kolom (`api/_lib/resources.js`).
- **RLS:** aktif pada tabel publik (hanya baris terbit) dan tabel milik pengguna. Tabel sensitif tanpa policy.
- **Validasi & sanitasi:** tipe kolom dikoersi server-side; HTML dibersihkan (`sanitizeHtml`: hapus script/style/iframe/event handler/javascript:), URL divalidasi (`isSafeUrl`), slug unik, batas panjang.
- **Rate limit:** form publik 8 kiriman/10 menit/IP; unggahan publik 6/10 menit; pelacakan 30/menit; event analytics 180/menit.
- **Upload:** allowlist MIME + ekstensi, cek magic bytes (PDF/PNG/JPEG/GIF/WEBP), nama objek acak, batas 3 MB, bucket privat untuk lampiran formulir, signed URL 120 detik.
- **Audit:** `audit_logs` mencatat pengguna, aksi, resource, objek, detail, waktu. Login/logout dicatat.
- **Identitas terkunci:** `school_name` dan `watermark` (`is_locked=true`) ditolak untuk non-Super Admin di server.
- **Kebijakan kata sandi:** minimal 8 karakter saat pembuatan akun & reset; reset memakai kata sandi sementara acak yang ditampilkan sekali, tanpa disimpan di log.
- **Pesan tidak membocorkan akun:** lupa kata sandi selalu menampilkan pesan generik.
- **Konten sensitif:** pengaduan, PPDB, data siswa, nilai, absensi, lampiran tidak pernah dikembalikan API publik.

## Header keamanan (rilis 1.1.0)
`vercel.json` mengatur untuk semua route: `Content-Security-Policy` (`default-src 'self'`; `script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net`; `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://designarena.ai https://www.designarena.ai`; `frame-src` YouTube/Google Maps/OpenStreetMap; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (kamera, mikrofon, lokasi, pembayaran dimatikan).
Catatan: `'unsafe-inline'` masih diperlukan untuk skrip inline (element picker & JSON-LD) dan style inline React; untuk CSP berbasis nonce diperlukan perubahan pada pipeline build. `cdn.jsdelivr.net` dan `designarena.ai` hanya untuk instrumentation lingkungan preview.

## Privasi analytics
- Tidak ada fingerprinting, cookie pihak ketiga, atau PII. Hanya `session_id` acak di localStorage.
- Retensi event mentah: default 90 hari (dapat diatur sekolah). Hapus manual: `DELETE FROM analytics_events WHERE created_at < now() - interval '90 days'` melalui dashboard Supabase.
- Pengunjung anonim tidak dapat diidentifikasi.

## Batasan yang harus diketahui
- Runtime SPA: header keamanan (CSP/HSTS) perlu diatur di hosting/CDN; tidak ada SSR sehingga proteksi CSRF mengandalkan Bearer token (tanpa cookie sesi).
- Rate limit disimpan di memori instance serverless (per-instance, bukan global). Untuk produksi skala besar gunakan penyimpanan bersama (mis. Redis/Upstash).
- Email reset kata sandi memerlukan SMTP kustom di Supabase.
- 2FA belum aktif.
- Unggahan dibatasi 3 MB karena batas body Vercel 4,5 MB (base64 +33%). Untuk berkas lebih besar gunakan Supabase Storage client langsung dengan signed upload.

## Insiden
1. Nonaktifkan akun terkait (Admin → Pengguna) atau cabut sesi via dashboard Supabase.
2. Periksa `audit_logs` untuk aksi terkait.
3. Rotasi kunci service role bila diduga bocor (Vercel env + Supabase).
4. Pulihkan data dari backup (lihat BACKUP_RESTORE.md).
