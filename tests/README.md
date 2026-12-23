# Pengujian

## Unit test (berjalan tanpa jaringan)
```bash
npm run test:unit
```
Menguji: sanitasi HTML (XSS), validasi URL, slugify, kode acak, katalog izin & default-deny, serta integritas registry resource admin.

## E2E (Playwright)
```bash
npm i -D @playwright/test@1.62.0
BASE_URL=https://<deployment> npx playwright test tests/e2e.spec.ts
```
Skenario: beranda, pencarian, label placeholder, pengaduan + pelacakan tiket, katalog perpustakaan, redirect anonim dari `/admin`, login Super Admin → CMS, penolakan akses admin untuk siswa, guru mengisi absensi via portal.

## Audit responsif & smoke API (Playwright, rilis 1.1.0)
Skrip audit dijalankan terhadap deployment produksi (Chromium headless): 28 route publik × 8 lebar (320–1440) = 224 pemeriksaan → 0 overflow; 23 route admin/portal × 4 lebar = 92 pemeriksaan → 0 overflow. Hasil lengkap: `docs/QA_REPORT.md`. Skrip yang dipakai (Python Playwright) memeriksa `document.documentElement.scrollWidth > window.innerWidth + 1` setelah setiap navigasi, ditambah uji popup (tampil, Escape, tidak berulang dalam sesi) dan uji CRUD banner melalui API.

## Audit rilis 1.2.0 (hasil aktual)
- Popup Android (UA Pixel 8, 360×800): tampil, kartu 360×543 px (≤ 85% layar), CTA 318×44 px tidak terpotong, tombol bertumpuk, Tutup menutup, tidak berulang dalam sesi, **tampil lagi setelah banner diedit admin**.
- Overflow: 0 kasus pada 48 pemeriksaan publik (8 route × 320/360/390/768/1024/1366) dan 0 kasus pada seluruh tab portal siswa di 390 px; `/admin/analytics` 0 px di 390 px.
- Panel notifikasi admin 390 px: x=8…382, tinggi 152 px, menutup saat klik luar, lencana 1 → 0 setelah "Tandai semua terbaca".
- API: SPMB daftar + berkas + pelacakan + gate `ppdb_open`; surat online + lacak; survei; izin siswa/wali → keputusan guru → notifikasi; pesan wali → guru; poin; pengingat pinjaman; impor CSV (1 valid, 1 gagal) + 403 untuk guru; siswa 403 pada aksi guru.
- PWA: manifest tertaut, service worker terdaftar (1). Kontrol ukuran huruf 16 → 18 px.
- Belum diuji: Safari iOS/Firefox/Edge, perangkat fisik, prompt pemasangan PWA, dialog cetak fisik, pembaca layar, Lighthouse. Lihat `docs/FIX_REPORT_v1.2.md`.

## Audit rilis 3.0.0 (hasil aktual)
- Beranda (390 px): popup tampil, hero layar penuh dengan 3 slide/titik/panah, 8 layanan cepat, 15 elemen reveal (aktif saat digulir), 0 "menunggu data", 0 "latar polos", overflow 0; sweep 320–1366 px (7 route) → 0 overflow.
- Font: h1 Fraunces, body Plus Jakarta Sans 15 px. Mode gelap: body rgb(11,27,46), h2 rgb(242,247,253).
- Login: 0 tombol Google, 0 akun demo siswa/wali.
- OSIS: terbitkan calon → elect → `/osis` menampilkan "Profil Resmi" + nama ketua (data calon tetap) → unelect → kartu calon tampil lagi → calon dikembalikan draf.
- SPMB: gate tertutup → 403; halaman tanpa "Menunggu data"; keunggulan/jalur/langkah tampil.
- Admin: tur muncul (dapat dilewati), tombol "?" ada, Panduan 7 bagian + pencarian "osis" + 10 gambar termuat, `/admin/osis` 3 tombol elect, `/admin/backup` 13 tombol CSV, `/admin/admissions` ekspor tersedia; judul topbar tidak terpotong; overflow 0 di 390 px.
- Belum diuji: Safari iOS/Firefox/Edge, perangkat fisik, pembaca layar, Lighthouse, prompt PWA, dialog cetak fisik. Lihat `docs/FIX_REPORT_v3.0.md`.

## Uji keamanan manual yang disarankan (checklist)
- [ ] Tanpa token: `GET /api/admin?resource=news` → 401; `GET /api/portal` → 401.
- [ ] Token siswa: `GET /api/admin?resource=news` → 403; `POST /api/portal {action:'grade:create'}` → 403.
- [ ] Token guru: `POST /api/portal {action:'attendance:save', class_id:<kelas lain>}` → 403.
- [ ] Token editor: `PUT /api/admin {resource:'news', status:'published'}` → 403; `resource:'users'` → 404/403.
- [ ] Token admin (bukan super): ubah `site_settings` `school_name` → 403.
- [ ] `GET /api/upload?sign=forms/...` tanpa token → 401.
- [ ] `DELETE /api/upload?id=<media terpakai>` → 409.
- [ ] Form publik > 8 kiriman/10 menit → 429.
- [ ] Wali tanpa `is_verified=true` tidak melihat data anak di `/api/portal`.
