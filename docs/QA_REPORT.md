# Laporan QA — Rilis 1.1.0 (22 Desember 2026)

Lingkungan: Node 24, Vite 7, Chromium 151 (Playwright) terhadap deployment produksi. Tanggal/waktu pengujian: 22 Desember 2026 (UTC).

## 1. Build & unit test

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Typecheck + build produksi | `npm run build` | **PASS** — `tsc -b` tanpa error, `vite build` sukses (chunk utama ~208 kB gzip; admin/portal di-code-split) |
| Unit test | `npm run test:unit` | **PASS** — 8/8 (sanitasi HTML, validasi URL, slugify, kode acak, katalog izin, default-deny, registry resource) |

## 2. Audit responsif (Playwright, `documentElement.scrollWidth > innerWidth + 1`)

| Ruang lingkup | Lebar diuji | Pemeriksaan | Hasil |
|---|---|---|---|
| Publik: 28 route (`/`, `/profil`, `/akademik`, `/warga-sekolah`, `/berita`, detail berita, `/galeri`, detail album, `/informasi` + 9 subhalaman, `/spmb`, `/perpustakaan`, detail buku, `/mading`, `/mading/kirim`, detail karya, `/cari`, `/kontak`, `/login`, `/halaman/visi-misi`) | 320, 360, 390, 430, 768, 1024, 1280, 1440 | 224 | **PASS — 0 overflow** |
| Admin + portal: 23 route (`/admin`, analytics, pages, news, banners, announcements, navigation, profile, people, media, complaints, mading, admissions, students, books, circulation, letters-in, users, roles, settings, audit, modules, `/portal`) dengan sesi Super Admin | 390, 768, 1024, 1440 | 92 | **PASS — 0 overflow**, 0 console error |

Catatan: sebelum perbaikan ditemukan 18 kasus overflow publik dan 1 kasus admin — lihat `docs/AUDIT_REPORT.md`.

## 3. Popup / banner / notifikasi

| Test case | Expected | Actual | Status |
|---|---|---|---|
| Popup contoh tampil di beranda (390 px & 1280 px) | Tampil, dapat ditutup | Tampil di kedua ukuran | PASS |
| Tekan Escape | Popup tertutup | Tertutup | PASS |
| Muat ulang halaman pada sesi yang sama (`frequency=session`) | Tidak muncul lagi | Tidak muncul lagi | PASS |
| Banner atas contoh | Tampil di atas header | Tampil | PASS |
| API publik `banners` | Hanya banner terbit & aktif | 2 item (`banner`, `popup`) | PASS |
| Admin membuat banner draf via API | Tersimpan, HTML `<script>` dibersihkan | `id=3`, body `<p>Uji</p>` | PASS |
| Terbitkan → hitung publik → hapus | 2 → 3 → 2 | 2 → 3 → 2 | PASS |
| Token siswa akses `/api/admin?resource=banners` (GET & POST) | 403 | 403 | PASS |
| Halaman admin Banner & Popup + modal pratinjau | Heading, kartu, tombol pratinjau, toggle Ponsel 375px | Semua ada | PASS |

## 4. API & keamanan (smoke test produksi)

| Test case | Expected | Actual | Status |
|---|---|---|---|
| `GET /api/content?resource=home` | 200 + 13 key | 200; news 3, agendas 3, galleries 2, stats lengkap | PASS |
| `GET /api/content?resource=news&limit=2` | Embed kategori | 3 berita, kategori terisi | PASS |
| `GET /api/search?q=perpustakaan` | Hasil terkelompok | 1 grup (`Layanan`) | PASS |
| `GET /api/admin?resource=news` tanpa token | 401 | 401 | PASS |
| `GET /api/portal` tanpa token | 401 | 401 | PASS |
| `GET /api/sitemap` | 200 XML | 200 `application/xml` | PASS |
| Route SPA dalam (`/berita/...`) | 200 HTML | 200 | PASS |
| `robots.txt`, `favicon.svg`, `logo-placeholder.svg`, bundle JS | 200 | 200 | PASS |
| Form pengaduan publik | 201 + nomor tiket | `ADU-JYE9-2026-QHCG` | PASS |
| Pelacakan tiket | Status + pesan | `received`, 1 pesan | PASS |
| Header keamanan | CSP, nosniff, Referrer-Policy, Permissions-Policy, HSTS | Semua ada (curl -I) | PASS |
| Console error halaman publik (setelah CSP disesuaikan) | 0 | 0 | PASS |

## 5. Belum diuji / tidak dapat diuji di lingkungan ini
- Safari iOS, Firefox, Edge, dan perangkat fisik (hanya Chromium headless yang tersedia).
- Zoom browser 200%, ukuran teks sistem, keyboard virtual, notch/safe-area pada perangkat nyata.
- Screen reader (NVDA/VoiceOver) dan audit kontras otomatis (axe/Lighthouse).
- Pengukuran Core Web Vitals/Lighthouse dan load test konkurensi.
- Login Google OAuth end-to-end (menunggu konfigurasi authorized domain/consent screen).
- Reset kata sandi via email (menunggu SMTP), unggah media lewat UI pada rilis ini, alur guru/siswa/wali di portal pada rilis ini (diimplementasikan di 1.0.0, tidak diuji ulang di sini).
- Uji RLS langsung dengan anon key terhadap setiap tabel (policy ditinjau manual; API memakai service role + otorisasi server).

## 6. Kesimpulan
Perbaikan prioritas (responsif, Announcement Manager, editor CMS, analytics, header keamanan, SEO) **lulus pengujian otomatis yang tersedia**. Sistem **belum** dapat disebut siap produksi sampai: data resmi sekolah diisi, akun & data demo dihapus, Google OAuth/email dikonfigurasi, uji lintas peramban & perangkat nyata, audit aksesibilitas, dan UAT sekolah selesai.
