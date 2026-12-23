# Laporan Prompt Lengkap v2 — Rilis 2.0.0 (22 Desember 2026)

Lingkungan uji: Chromium 151 (Playwright) terhadap deployment produksi; viewport 320, 360, 390, 768, 1024, 1280, 1366, 1440, 1920 px; UA Android (Pixel 8) untuk popup. Build `npm run build` lulus; unit test 8/8 lulus. Data uji (`[UJI]`, unggahan uji) dihapus setelah pengujian; sakelar FAQ dikembalikan ke kondisi semula.

## Tahap 1 — Perbaikan

| Masalah | Penyebab (akar) | Perbaikan | Hasil uji |
|---|---|---|---|
| Grafik trafik Dashboard & Analytics kosong walau kunjungan tercatat | (a) Tinggi batang memakai `height: X%` di dalam kolom flex tanpa tinggi eksplisit → persentase dihitung terhadap parent auto → batang 0 px. (b) `analytics_daily` punya banyak baris duplikat per tanggal. (c) Bucket tanggal memakai UTC, bukan WITA. | Kolom grafik `h-full` + label angka di atas batang + tooltip; agregasi per tanggal saat baca + penggabungan duplikat saat tulis; bucket harian WITA (UTC+8); judul grafik memuat rentang | **LOLOS** — tinggi batang Dashboard [12, 138] px, Analytics [16, 208] px; judul berubah `30 → 7` hari (Dashboard) dan `30 → 90` hari (Analytics); tooltip & angka tampil |
| Teks "Buat pengumuman" keluar dari border kartu Aksi Cepat | Label flex tanpa `min-w-0`/`break-words` | `min-w-0`, `break-words`, `leading-snug`, ikon `shrink-0` | **LOLOS** — tepi teks 336 px ≤ tepi kartu 349 px, tidak terpotong |
| Nama sekolah terpotong di header | `truncate` satu baris | Nama boleh dua baris (`break-words`, tanpa `truncate`), ukuran responsif 13 → 15,5 → 16 px | **LOLOS** — "SMP NEGERI 1 AMLAPURA" utuh, `scrollWidth == clientWidth` |
| Header menimpa teks (transparan) | `glass` (backdrop-blur) pada header sticky | Header solid putih + border + bayangan tipis | **LOLOS** — `backgroundColor: rgb(255,255,255)` |
| Menu bawah menutupi konten | Padding bawah belum cukup + safe area | `main pb-32`, footer `pb-28`, nav `pb-[max(0.75rem,env(safe-area-inset-bottom))]` | **LOLOS** — kontrol footer dapat diklik di 390 px |
| Badge "Portal Resmi Sekolah – Gratha Jnana" dua baris | `flex-wrap` + teks panjang | Badge ringkas satu baris: "Portal Resmi · Gratha Jnana" (10–11 px, `whitespace-nowrap`) | **LOLOS** — tinggi 32 px, satu baris |
| Popup Android | (lihat rilis 1.2: versi `id:updated_at`) | Diuji ulang setelah perubahan tema | **LOLOS** — popup tampil di UA Android 360×800, dapat ditutup, diatur admin |
| Logo masih perisai lama | Saat audit: `logo_url` kosong → placeholder perisai. **Kemudian admin (akun Super Admin) mengunggah `IMG-20261222-WA0039.jpg` (500×500 JPEG, latar hitam) dan mengisi `logo_url` pada 07:02 UTC.** File `logo_smpn1_amlapura_hd.png` (HD transparan) tidak tersedia di prompt ini. | Tidak membuat/menggambar ulang logo. `SiteLogo` membaca `logo_url` di header, footer, login, sidebar admin, header portal; favicon mengikuti `logo_url`. | **SEBAGIAN** — lambang resmi sekolah (unggahan admin) tampil & termuat (`naturalWidth 500`) di header/footer/login + favicon. **Logo HD transparan belum terpasang**; disarankan unggah PNG HD lalu perbarui `logo_url`. Tidak ada logo yang diubah warna/dipotong/digepengkan. |

## Tahap 2 — Tema "Gratha Jnana" & beranda

| Item | Implementasi | Hasil uji |
|---|---|---|
| Palet | Latar putih gading `#FAF7F1`, biru tua `#12305A` untuk judul, biru langit `#7FB3E0`/`#E9F2FB`, emas `#C9A24B` untuk tombol, merah bunga `#B23A48` hanya aksen | **LOLOS** — `body` rgb(250,247,241) |
| Huruf judul serif | `--font-display` = Iowan Old Style / Palatino / Georgia (font sistem, tanpa font proprietary) | **LOLOS** |
| Pemisah bagian candi bentar + teratai | Komponen `SectionDivider` (SVG garis tipis + gerbang + teratai) dipakai 14× di beranda | **LOLOS** |
| Mode gelap | Tombol "Mode gelap/terang" di footer; kelas `.dark` + override token warna utama; tersimpan di peramban | **LOLOS** — latar berubah rgb(250,247,241) → rgb(11,22,38). Catatan: sebagian komponen bergradien/gambar belum dioptimalkan per komponen |
| Isi minimal 14 px di HP | Lantai ukuran teks mobile (CSS) | **LOLOS** — paragraf utama 15,5 px; judul hero 25,9 px |
| Hero slider foto sekolah | Tabel `hero_slides` + komponen slider (auto 6,5 dtk, jeda saat hover/fokus, tombol jeda, titik navigasi, panah). Tanpa foto → latar gradien + ornamen | **LOLOS** — 3 slide, 3 titik, dapat digeser/dipilih |
| Menu layanan cepat 8 item | SPMB, Kalender, Perpustakaan, Pengumuman, Download, Pengaduan, Rapor, Dapodik — dari pengaturan `quick_links` (dapat diedit admin) | **LOLOS** — 8 tautan; Dapodik → `https://dapo.kemendikdasmen.go.id/` (terverifikasi via pencarian) |
| Teks berjalan (ticker) bisa dijeda | Ticker contoh `[Contoh]` + tombol Jeda/Jalankan (aria-pressed) | **LOLOS** — tombol jeda ada |
| Banner SPMB di tengah beranda | Diatur lewat pengaturan `spmb_banner_*` (judul, deskripsi, tahun, gambar, CTA, aktif/nonaktif) | **LOLOS** — tampil, dapat disembunyikan admin |
| Carousel satu baris | Komponen `Carousel` (scroll-snap; HP ±1,15 kartu; desktop 3–4 kartu; panah; hanya kontainer yang bergeser) untuk berita, sorotan, program, ekskul, prestasi, fasilitas, galeri, video, buku, mading, dokumen, poster, guru, mitra | **LOLOS** — semua carousel berisi dapat digeser (`scrollWidth > clientWidth`), halaman tidak bergeser (overflow 0) |
| Bagian tanpa data disembunyikan | Poster (3 draf `[Contoh]`, belum terbit), video (kosong), prestasi, guru, mitra, alumni, statistik warga tidak dirender | **LOLOS** — 0 kemunculan bagian kosong di beranda |
| Data contoh berlabel Contoh | Program & fasilitas contoh diberi awalan `[Contoh]`; slide ke-2/3 & ticker berlabel `[Contoh]` | **LOLOS** |
| Urutan beranda | Popup/ticker → header → hero slider → layanan cepat → sambutan → sorotan berita → berita terbaru → banner SPMB → program unggulan → ekskul → prestasi → fasilitas → galeri foto → galeri video → perpustakaan → mading → agenda → download → poster → guru → mitra → FAQ → kontak → footer | **LOLOS** |

## Tahap 3 — Halaman & admin

| Item | Hasil uji |
|---|---|
| Perpustakaan: hero, statistik nyata, aktivitas, pengelola, katalog, cari, kategori | **LOLOS** — hero + 5 statistik nyata (5 judul, 12 eksemplar, 12 tersedia, 0 dipinjam, 1 anggota), panel Aktivitas, pengelola disembunyikan bila belum ada data, overflow 0 di 390 px |
| Galeri video dapat diputar | **LOLOS (implementasi)** — kartu video membuka pemutar (YouTube nocookie / `<video>` / tautan eksternal); belum diuji dengan video nyata karena data video masih kosong |
| Admin: slider, video, poster, buku, mitra, komite (halaman CMS), popup, ticker, banner | **LOLOS** — menu baru: Beranda (Section & Banner), Slider Beranda, Galeri Video, Poster Kampanye; halaman admin 0 overflow di 390 px |
| Admin: tombol tampil/sembunyi per bagian beranda | **LOLOS** — `/admin/cms/home`: 24 sakelar; FAQ dinonaktifkan → hilang dari beranda; diaktifkan lagi → tampil kembali (diuji otomatis) |
| Admin: edit menu layanan cepat & banner SPMB | **LOLOS (implementasi)** — editor 8 tautan (label, keterangan, ikon, URL, eksternal) dan field banner SPMB dengan unggah gambar |
| Unggah foto dari HP: potong & kompres otomatis | **LOLOS** — PNG 2400×1800 14,86 MB → `big.jpg` JPEG 1,05 MB (dipotong/dikompres di peramban sebelum unggah); berkas uji dihapus |
| Impor/ekspor CSV, akun & hak akses, riwayat aktivitas, reset kata sandi | Sudah ada sejak 1.1/1.2 (tidak diubah) |
| Backup & pemulihan | **Belum ada UI di aplikasi** — prosedur ada di `docs/BACKUP_RESTORE.md` (mengikuti paket Supabase) |

## Tahap 4 — Portal
Portal siswa/guru/wali (jadwal, presensi, nilai, tugas, izin, poin, pesan, rekap CSV) tidak diubah pada rilis ini. Build & smoke test lulus; tidak ada regresi yang ditemukan pada pengujian rilis ini (pengujian portal lengkap dilakukan pada rilis 1.2.0).

## 5. Yang belum berhasil / belum dikerjakan (jujur)
- **Logo HD `logo_smpn1_amlapura_hd.png` belum terpasang** — file tidak tersedia di prompt; tidak dibuat logo pengganti. Yang tampil saat ini adalah lambang sekolah yang diunggah admin melalui Media Manager (`IMG-20261222-WA0039.jpg`, 500×500 JPEG berlatar hitam) dan diisi ke `logo_url`; header, footer, login, admin, portal, dan favicon mengikutinya. Untuk kualitas HD transparan: unggah `logo_smpn1_amlapura_hd.png` lalu perbarui `logo_url`; ikon PNG 192/512 juga dibutuhkan untuk manifest PWA (saat ini masih SVG placeholder).
- **Foto sekolah resmi** belum ada → hero memakai latar gradien + ornamen; slide ke-2/3 berlabel `[Contoh]`; album galeri memakai foto placeholder berlisensi stok yang berlabel jelas.
- **Poster Stop Narkoba/Bullying/Miras** belum ada karya sekolah → 3 draf `[Contoh]` tersimpan **tidak terbit** sehingga bagian poster tersembunyi.
- **Video** belum ada → bagian video tersembunyi; pemutar belum diuji dengan video nyata.
- **Prestasi, guru & staf, mitra, komite, alumni, statistik warga sekolah** belum ada data resmi → bagian disembunyikan (halaman khusus tetap tersedia dengan pesan rapi).
- **Baca digital** di perpustakaan belum dibuat (perlu berkas digital & kebijakan sekolah). **Ketua ekskul** dan **lokasi fasilitas** belum ada kolomnya di skema (yang tampil: pembina/jadwal/lokasi program, kapasitas/kondisi fasilitas).
- **Mode gelap** diterapkan pada token warna utama; beberapa komponen bergradien/gambar belum disetel ulang per komponen.
- **Uji lintas peramban** (Safari iOS, Firefox, Edge) dan perangkat fisik belum dilakukan — hanya Chromium headless.
- **Backup/pemulihan** hanya prosedur terdokumentasi, belum ada tombol di admin.

## 6. Perubahan skema & pengaturan
- Tabel baru (total 69): `hero_slides`, `videos`, `posters` (+ RLS baca publik untuk baris terbit).
- Pengaturan baru: `quick_links` (JSON 8 tautan), `spmb_banner_enabled/title/subtitle/year/image/cta_label/cta_url`.
- `home_sections` diperbarui mengikuti susunan v2 (21 bagian; `profile` & `stats` nonaktif default).
- Resource admin baru: `hero_slides`, `videos`, `posters`. Resource publik baru: `hero_slides`, `videos`, `posters`, `library_stats`.
- Data contoh: program & fasilitas diberi awalan `[Contoh]`; banner ticker `[Contoh]`; 3 slide hero (2 `[Contoh]`); 3 draf poster `[Contoh]`.
