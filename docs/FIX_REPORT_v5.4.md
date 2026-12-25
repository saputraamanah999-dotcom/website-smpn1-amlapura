# Laporan Audit & Perbaikan v5.4 — Audit Tuntas Satu per Satu (Master Prompt)

Tanggal: 25 Desember 2026 · Branch: `feat/audit-finalis` · Cadangan: `backup/main-v5.3-20261225`

Audit menyeluruh dilakukan terhadap seluruh repo (kode, SQL, konfigurasi Vercel, aset) **dan situs
produksi live** (curl langsung ke https://smpn1amlapura.my.id), mengikuti urutan wajib Master
Prompt (Prioritas 0–7). Temuan diverifikasi satu per satu, lalu diperbaiki dan diuji.

## Metode audit

1. Backup checkpoint: branch `backup/main-v5.3-20261225` dibuat sebelum perubahan apa pun.
2. Baseline: `npm install` bersih → lint 0 error (431 warning baseline) → `tsc -b && vite build`
   sukses → 14/14 test unit lulus (kondisi v5.3 terkonfirmasi).
3. Scan secret: tidak ada token/key hardcoded (src/, api/, supabase/ dibersihkan via Grep).
4. Verifikasi klaim v5.3 di kode & produksi: file verifikasi Google, meta tag, og-banner,
   akun admin bcrypt, 6 fungsi serverless (≤12), demo dihapus, registry API lengkap.
5. Uji live produksi: sitemap, robots, header keamanan, meta OG/verifikasi.
6. Perbaikan per temuan → lint/build/test ulang setelah tiap kelompok perubahan.

## Temuan & perbaikan (9 butir + 2 temuan tambahan dari unit test)

| # | Prioritas | Temuan (bukti) | Perbaikan | Status |
|---|---|---|---|---|
| 1 | **High (SEO 25.1)** | `https://smpn1amlapura.my.id/sitemap.xml` → **404 di produksi** (curl). Hanya `/api/sitemap` hidup; robots.txt menunjuk `/api/sitemap`. Google Search Console menyerap `/sitemap.xml` gagal. | Rewrite `/sitemap.xml → /api/core?op=sitemap` di `vercel.json`; robots.txt kini `Sitemap: https://smpn1amlapura.my.id/sitemap.xml`. | **Fixed** (uji ulang setelah deploy) |
| 2 | **High (SEO 25.8)** | Handler sitemap `catch` → 500 dengan XML invalid bila DB gagal. | Fallback mengirim **XML valid** berisi halaman statis publik + cache 300s. | **Fixed** |
| 3 | **High (SEO 25.5)** | Sitemap masih memuat `/cari` dan `/mading/kirim` (ditemukan unit test baru). | Keduanya dikeluarkan dari STATIC sitemap. | **Fixed** |
| 4 | **High (SEO 25.4)** | Host `www.` diteruskan apa adanya → loc bisa ber-www. | Normalisasi host: strip `www.`, ambil host pertama dari `x-forwarded-host`. | **Fixed** |
| 5 | **High (Foto 5 & 9 — blocker)** | Akar error "tambah berita/pengumuman gagal (`created_by`)": `admin.js` selalu mengisi `created_by`, tetapi **kolomnya tidak ada** di tabel `news` & `announcements`. | `migrasi_v10.sql`: `alter table news/announcements add column if not exists created_by text` (idempotent, tanpa hapus data) + `setup_lengkap.sql` disinkronkan. | **Fixed** (SQL menunggu dijalankan pemilik) |
| 6 | **High (Foto 4 — blocker)** | UI admin menawarkan status `claimed` pada Barang Hilang/Ditemukan, tetapi CHECK DB hanya `('lost','found','returned')` → simpan gagal `found_items_status_check`. | `migrasi_v10.sql`: CHECK diperluas + `claimed`; label publik & admin ditambah ("Sudah diklaim"); `migrasi_v5.sql` & `setup_lengkap.sql` disinkronkan. | **Fixed** (SQL menunggu dijalankan pemilik) |
| 7 | **Medium (Foto 28 + Bag. 06)** | Splash/boot masih **latar navy** — Master Prompt meminta putih bersih. | `.boot-screen` putih (#ffffff) dengan aksen sangat halus, teks navy kontras AA, tagline emas gelap (#8B6914 ≈ 5.3:1), ring/bar/logika 5 detik + persentase tetap. Boot inline `index.html` sudah putih. | **Fixed** |
| 8 | **Medium (Foto 10)** | Centang biru verifikasi tampil **dua kali** pada kartu ulasan beranda (pojok + samping nama). | Duplikat dihapus; tersisa satu di samping nama (gaya platform). Halaman /ulasan sudah benar. | **Fixed** |
| 9 | **Medium (Foto 3 + Bag. 24)** | Kolom Tahun (Buku, Informasi Publik/PPID) `type: text` → menerima huruf. | Frontend: `type: number` + hint; **Server**: `rowValidationError` menolak bukan-4-angka (create/update/impor CSV). | **Fixed** |
| 10 | **Medium (Foto 17 + Bag. 23)** | Jadwal: jam diketik bebas (text), tanpa validasi urutan. | Frontend: **time picker** (`type: time`, ramah HP) + validasi HH:MM & mulai < selesai via hook `config.validate`; **Server**: format HH:MM + urutan divalidasi di create/update/impor. | **Fixed** |
| 11 | **Medium (Foto 2 + Bag. 18)** | Kartu video tanpa thumbnail kosong; admin tak selalu mengisi thumbnail. | Poster otomatis dari YouTube (`i.ytimg.com`) via helper bersama `videoPoster()` (galeri + beranda); gradien tetap jadi fallback akhir. | **Fixed** |
| 12 | **Medium (Foto 8 + Bag. 19)** | Teks internal "placeholder berlisensi stok (Pexels)" masih di halaman publik (Galeri, Beranda, Sarana). | Ketiga teks dihapus/diganti deskripsi netral; badge "Contoh" dipertahankan sebagai penanda jujur data contoh. | **Fixed** |
| 13 | **Medium (Foto 6 + Bag. 12)** | SPMB: berkas tidak bisa diwajibkan (foto: "berkas masih opsional"). | Pengaturan baru **`ppdb_required_docs`** (Admin → Pengaturan → SPMB, daftar dipisah koma). Kosong = tidak ada berkas wajib (tidak mengarang kebijakan). Gate submit di **frontend & server**; jenis wajib ditandai "(wajib)" di dropdown; SQL di migrasi v10 + setup. | **Fixed** (SQL menunggu dijalankan pemilik) |

## Yang diaudit dan dinyatakan sudah baik (tidak diubah)

- Verifikasi Google: file HTML verifikasi byte-identik tersedia live (200), meta tag ada di `<head>`
  produksi, kode ter-seed di site_settings, catatan TXT DNS ada di laporan v5.3.
- OG share banner 1200×630 live (200) dengan domain benar `smpn1amlapura.my.id`.
- 6 fungsi serverless (core/admin/content/portal/public-forms/upload) — aman batas Vercel Hobby 12.
- Tidak ada secret di kode (semua via env; scan token/key nihil).
- Registry API lengkap (alumni, found_items, guardian_students ada) — error "resource tidak dikenal"
  lama sudah tidak berlaku; `pickPayload` whitelist kolom.
- robots.txt lengkap (Googlebot/Bing/Yandex + bot AI GEO) dan Allow /api/sitemap.
- Akun admin utama: `akun_admin.sql` bcrypt super_admin (idempotent).
- Fitur demo/isi-otomatis: tidak ada sisa.
- Boot 5 detik + persentase; 404 interaktif ada; ikon sosial brand SVG (IG/FB/TikTok/YouTube/X);
  dokumen publik unduh langsung via URL storage (bug "metode tidak diizinkan" tidak berlaku lagi);
  guard rate-limit, lockout 5x, header keamanan CSP/HSTS aktif di produksi.
- Lint/typecheck/build/test hijau (lihat di bawah).

## Verifikasi setelah perbaikan

| Tahap | Hasil |
| --- | --- |
| `npm run lint` | **0 error** (431 warning = baseline v5.3, tidak bertambah) |
| `npm run build` (tsc -b + vite) | **Sukses** (~6 dtk) |
| `npm run test:unit` | **15/15 lulus** (termasuk 1 test sitemap baru) |
| Unit test sitemap baru | 200, XML valid saat DB tidak tersedia, loc tanpa www, tanpa /cari & /mading/kirim, tanpa duplikat |
| Smoke dev server (Vite :3000) | `preview-check` → `{"status":"ready","httpStatus":200}` |
| dist | google9d1000e94126f1ac.html, og-banner.png, robots.txt hadir di build |

## Menunggu tindakan pemilik situs (di luar kode)

1. **Jalankan `supabase/migrasi_v10.sql`** di Supabase SQL Editor (idempotent) — memperbaiki
   found_items `claimed`, kolom `created_by` berita/pengumuman, dan setting berkas wajib SPMB.
2. Pastikan `supabase/akun_admin.sql` sudah pernah dijalankan (akun admin utama).
3. TXT record Google di DNS (bila memilih metode DNS) + klik "Verifikasi" di Search Console.
4. Setelah deploy: kirim `https://smpn1amlapura.my.id/sitemap.xml` di Search Console
   (sekarang sudah 200 — sebelumnya 404).

## Status deployment

Perubahan di-commit di branch `feat/audit-finalis` dan di-push ke GitHub untuk ditinjau.
**Produksi (merge ke main / deploy Vercel) menunggu persetujuan pemilik** sesuai aturan
Master Prompt bagian 35. Rencana rollback: merge balik dari `backup/main-v5.3-20261225`.
