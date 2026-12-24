# Laporan Perbaikan v5.3 — Finalis (Google Verifikasi, Share Preview, Banner Melayang Foto, Like Berita, Logo Resmi)

Tanggal: 24 Desember 2026 · Branch: `feat/v5.3-finalis` · Cadangan: `backup/main-v5.2-20261224`

## Ringkasan

Rilis ini mengerjakan 9 permintaan terakhir sebelum produksi penuh. Semua perubahan
ditambah di atas v5.2 tanpa menghapus file/fitur. Status tiap butir: selesai & diuji
(lint 0 error, typecheck lolos, build sukses, 14/14 test unit lulus) kecuali butir
yang ditandai "menunggu tindakan pemilik situs" (eksekusi SQL/DNS di luar kode).

## 1. Verifikasi Google Search Console — SELESAI (tinggal klik Verifikasi di Google)

- `public/google9d1000e94126f1ac.html` — file verifikasi metode HTML, byte-per-byte
  identik dengan file yang diberikan Google. Tersedia di `https://smpn1amlapura.my.id/google9d1000e94126f1ac.html`.
- `<meta name="google-site-verification" content="RjpZgoUBAg2_xxOV1n9ojtZ4wkdBO2ig-y4w3ULsu_g" />`
  ditambahkan di `<head>` index.html (sebelum script apa pun, sesuai syarat Google).
- Kode yang sama juga di-seed ke `site_settings` lewat migrasi v9 sehingga tetap
  tampil meskipun situs dibuka lewat SPA (komponen GoogleVerification).
- **Tindakan pemilik (di luar kode):** pastikan TXT record DNS
  `google-site-verification=RjpZgoUBAg2_xxOV1n9ojtZ4wkdBO2ig-y4w3ULsu_g` sudah ditambahkan
  di penyedia domain (pilih salah satu metode sudah cukup; keduanya dipasang agar aman).

## 2. Preview tautan seperti brosur saat dibagikan (OG) — SELESAI

- Gambar share baru `public/og-banner.png` (1200×630): lambang asli sekolah + nama +
  motto di latar navy/emas — tampil rapi di WhatsApp, Facebook, X, dan Telegram.
- `og:image`, `og:image:width/height/alt/type`, `twitter:image` diarahkan ke banner baru.
- Halaman berita otomatis memakai foto berita sebagai gambar share (sudah ada di
  Seo.tsx, kini konsisten dengan banner default baru).
- Perbaikan penting: domain di canonical/OG/sitemap/robots salah tulis
  `n1amlapura.my.id` → diganti `smpn1amlapura.my.id` (domain resmi yang benar).

## 3. Banner melayang berbasis foto (fitur baru) — SELESAI

- Tipe banner baru **"Banner Melayang Foto"** di Announcement Manager:
  unggah foto (wajib), judul & isi opsional, CTA opsional, target perangkat/halaman,
  jadwal, frekuensi (sekali per sesi/hari/selalu), warna fallback bila tanpa foto.
- Tampil di semua perangkat: ponsel melayang di atas navigasi bawah, desktop di
  kanan-bawah. Tombol tutup + "jangan tampilkan lagi" menghormati preferensi pengunjung.
- SQL: constraint `display_type` diperluas (`floating_banner`) — `migrasi_v9.sql`
  untuk database yang sudah jalan, `setup_lengkap.sql` diperbarui untuk instalasi baru.
- Pratinjau admin memakai markup yang sama dengan situs publik.

## 4. Suka (like) berita + metadata lengkap — SELESAI

- Kolom `news.likes` + fungsi atomik `news_like(bigint)` (migrasi v9).
- API: `POST /api/core?op=news_like` (masuk dispatcher tunggal — kuota fungsi tetap 6;
  rate limit guard 20 permintaan/menit per IP, fallback read+write bila RPC belum ada).
- UI berita: tombol suka di detail (1 suka per berita per perangkat, tersimpan lokal),
  jumlah suka di meta hero, dan di kartu daftar kini tampil **penulis · tanggal ·
  dibaca · disukai**.

## 5. Logo resmi sekolah menggantikan logo AI — SELESAI

- Lambang asli (foto `logo_smpn1_amlapura_putih.jpg`) diolah: latar putih dihapus
  (flood-fill + pelembut tepi) → PNG transparan.
- File diperbarui: `logo-sekolah.png` (512), `logo.png` (256, pengganti logo AI),
  `icon-512.png`, `icon-192.png`, `logo-watermark.png` (640) — semua transparan.
- Semua referensi diganti: favicon/apple-touch-icon, layar boot, SiteLogo fallback,
  JSON-LD logo, watermark hero beranda, pratinjau admin. File SVG lama dipertahankan
  sebagai fallback (tidak dihapus, sesuai aturan).

## 6. Hapus seluruh fitur demo — SELESAI

- Kotak "Akun demo untuk pengujian" + daftar 5 akun demo + tombol isi otomatis
  dihalaman login dihapus; diganti catatan mode produksi.
- Pembuangan akun demo dari database tetap dijalankan lewat `akun_admin.sql` (idempotent).

## 7. Akun admin utama — SQL SIAP (menunggu eksekusi di Supabase)

- `supabase/akun_admin.sql`: hanya `saputraamanah999@gmail.com`, peran `super_admin`,
  sandi tersimpan sebagai hash bcrypt (`$2a$10$947YGD…`). Hash diverifikasi cocok
  dengan sandi pilihan pemilik. **Jalankan file ini di Supabase SQL Editor** (jika
  belum), lalu masuk di /login. Catatan: sandi harus diketik lengkap 10 karakter
  (screenshot terakhir tampak berisi 9 karakter).

## 8. Fix tampilan mobile — SELESAI

- Label layanan cepat ("Perpustakaan" dll.) diperkecil di ponsel (11px, truncate)
  sehingga tidak lagi kepanjangan/mepet; tetap normal di desktop.
- Label statistik perpustakaan "Anggota (siswa aktif)" dipendekkan jadi "Anggota siswa".

## 9. Firewall — SELESAI (kode) + panduan (di luar kode)

- Kode: website guard rate-limit per IP (240/menit), blokir serangan beruntun,
  blokir manual admin (`blocked_ips`), header keamanan lengkap di vercel.json,
  CSP ketat, login terkunci 5×.
- Cloudflare (screenshot): status Active — benar. Saran tanpa biaya: nyalakan
  **Bot Protection** di menu Security, dan tambahkan custom rule rate limit bila
  diperlukan. Opsi "Upgrade to Pro" tidak wajib.
- Vercel Firewall: masuk dashboard Vercel → proyek → tab **Firewall** — di sana ada
  Attack Challenge Mode & IP blocks; cukup aktifkan bila terjadi serangan.
  Keduanya opsional; guard di aplikasi sudah berjalan sendiri.

## Verifikasi

| Tahap | Hasil |
| --- | --- |
| `npm run lint` | 0 error (431 warning = baseline v5.2) |
| `npm run build` (tsc -b + vite) | Sukses, 5,29 dtk |
| `npm run test:unit` | 14/14 lulus |
| Asyik dist | og-banner.png, google9d1000e94126f1ac.html, logo-sekolah.png hadir di build |
| Domain lama di dist/index.html | Tidak ada; hanya smpn1amlapura.my.id |

## Menunggu tindakan pemilik situs (bukan bagian kode)

1. Jalankan `supabase/migrasi_v9.sql` di Supabase SQL Editor (idempotent).
2. Jalankan (atau pastikan sudah) `supabase/akun_admin.sql` untuk akun admin utama.
3. Tambah TXT record Google di DNS domain (bila memilih metode DNS).
4. Klik "Verifikasi" di Google Search Console setelah deploy.
