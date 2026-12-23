# Laporan Audit & Perbaikan — Rilis 1.1.0 (22 Desember 2026)

Audit dilakukan pada project yang sudah berjalan (bukan rebuild): source code di workspace, database Supabase, dan deployment produksi. Pengujian responsif memakai Playwright (Chromium 151) terhadap deployment nyata.

## Ringkasan temuan

| # | Severity | Area | Temuan (bukti) | Penyebab | Perbaikan | Status |
|---|---|---|---|---|---|---|
| 1 | **High** | Header publik | `scrollWidth` 1121 px pada viewport 1024 px di **semua** halaman publik (+97 px). Tombol “Portal / Login” terpotong di tepi kanan. | Navigasi desktop 9 item + logo + aksi tampil pada `lg` (1024 px) dan tidak muat. | Breakpoint nav desktop dipindah ke `xl` (1280 px); item nav dipadatkan (`px-2.5`, 13 px); label tombol login diringkas menjadi “Portal”; logo `min-w-0 shrink`. 1024–1279 px memakai drawer. | **Fixed** — 0 overflow |
| 2 | **High** | `/berita` | `scrollWidth` 867 px @768 dan 1227 px @1024. Kolom konten melebar mengikuti baris tombol kategori. | Kontainer scroll kategori `flex-1` tanpa `min-w-0`; grid `1fr` tanpa `minmax(0,1fr)`. | `min-w-0` pada scroller & kolom, `lg:grid-cols-[minmax(0,1fr)_320px]`, `min-w-0` pada aside. | **Fixed** |
| 3 | **Medium** | `body { overflow-x: hidden }` | Overflow horizontal tertutupi sehingga tidak terlihat sebagai scrollbar, tetapi konten tetap terpotong. | Masking oleh CSS global. | Sumber overflow diperbaiki (lihat #1–#2) lalu diverifikasi ulang dengan `documentElement.scrollWidth`. `overflow-x: hidden` dipertahankan hanya sebagai pengaman. | **Fixed** |
| 4 | **Medium** | Admin `/admin/library/circulation` | `scrollWidth` 1075 px @1024 (area konten 672 px karena sidebar 288 px). | Grid `lg:grid-cols-[1fr_380px]` menyisakan ~272 px untuk kolom kiri. | `xl:grid-cols-[minmax(0,1fr)_360px]` + `min-w-0`. Grid admin lain (Dashboard, Notifikasi) juga diberi `minmax(0,1fr)`. | **Fixed** |
| 5 | **Medium** | Keamanan header | Tidak ada `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS. | Header belum diatur di hosting. | Ditambahkan di `vercel.json` untuk semua route. CSP mengizinkan instrumentation preview Design Arena (`cdn.jsdelivr.net`, `designarena.ai`); untuk produksi mandiri entri tersebut dapat dihapus. | **Fixed** (lihat risiko) |
| 6 | **Medium** | CMS editor | Field HTML hanya textarea + pratinjau; tidak ada toolbar. | Implementasi awal minimal. | `RichTextEditor`: toolbar H2/H3, tebal, miring, list, kutipan, tautan, tabel, HR, sisip gambar (unggah) + pratinjau. | **Fixed** |
| 7 | **Medium** | Popup/banner | Hanya ada banner atas dari tabel `announcements`; belum ada popup, ticker, alert bar, kartu, target perangkat/halaman, frekuensi, aturan dismiss. | Fitur belum dibuat pada rilis 1.0.0. | Tabel `banners` + RLS, API publik, `AnnouncementCenter` (5 jenis tampilan), `AnnouncementManager` admin dengan pratinjau ponsel/desktop, frekuensi `session/day/always`, dismiss permanen, target perangkat/halaman/audiens, jadwal tayang, warna. | **Fixed** |
| 8 | **Low** | Analytics | Belum ada event klik CTA dan interaksi banner. | — | Event `cta_click`, `banner_view`, `banner_click` + breakdown di halaman Analytics; dashboard admin kini punya rentang 7/30/90 hari. | **Fixed** |
| 9 | **Low** | SEO | Meta Twitter card, `og:image`, `og:site_name`, `og:locale` belum ada. | — | Ditambahkan di `index.html`. | **Fixed** |
| 10 | **Low** | Tes E2E | Selektor `getByLabel('Kata sandi')` ambigu (cocok dengan tombol “Tampilkan kata sandi”). | Strict mode Playwright. | Selektor diubah ke `input[type="password"]`. | **Fixed** |
| 11 | **Info** | CSP vs preview | CSP awal memblokir skrip instrumentation preview (`rrweb`, `agon/page-views`) sehingga muncul error console di lingkungan preview. | Allowlist CSP terlalu ketat untuk harness preview. | `script-src` + `connect-src` diperluas; diverifikasi console bersih. | **Fixed** |

## Yang diaudit dan dinyatakan baik (tidak diubah)
- Struktur 59 tabel + FK, RLS 60+ policy, bucket storage, seed data berlabel, akun demo, audit log.
- Otorisasi server default-deny (diuji ulang: siswa → 403 pada `/api/admin?resource=banners`; tanpa token → 401).
- Sanitasi HTML server (skrip pada body banner terhapus: `<p>Uji</p><script>…` → `<p>Uji</p>`).
- Popup: tampil di 390 px dan 1280 px, menutup dengan Escape, tidak muncul lagi pada sesi yang sama (`frequency=session`), banner atas tampil.
- Semua route SPA mengembalikan 200 (rewrite `vercel.json`), aset & favicon 200.

## Bukti pengukuran (sebelum → sesudah)

| Ruang lingkup | Sebelum | Sesudah |
|---|---|---|
| Publik: 28 route × 8 lebar (320–1440) = 224 pemeriksaan | 18 kasus overflow (1024 px semua route; 768 px `/berita`) | **0 kasus** |
| Admin+portal: 23 route × 4 lebar (390, 768, 1024, 1440) = 92 pemeriksaan | 1 kasus (`/admin/library/circulation` @1024) | **0 kasus** (lihat QA_REPORT) |
| Console error halaman publik | 1 jenis (CSP memblokir instrumentation preview) | **0** |

## Risiko & batasan yang tersisa
- `body { overflow-x: hidden }` dapat menyembunyikan regresi overflow baru; audit Playwright sebaiknya dijalankan di CI.
- CSP memakai `'unsafe-inline'` untuk skrip (skrip inline element-picker & JSON-LD) dan style (inline style React) — belum nonce-based.
- Pengujian dilakukan pada Chromium; Safari iOS, Firefox, Edge, dan perangkat fisik belum diuji dalam lingkungan ini.
- Zoom 200% dan ukuran teks sistem belum diuji otomatis.
- Lihat `docs/MODULE_STATUS.md` untuk fitur yang menunggu kredensial/keputusan sekolah.
