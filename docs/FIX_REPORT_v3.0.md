# Laporan Prompt Eksekusi Penuh v3 — Rilis 3.0.0 (22 Desember 2026)

Lingkungan uji: Chromium 151 (Playwright) terhadap deployment produksi; viewport 320, 360, 390, 768, 1024, 1280, 1366 px; UA Android (Pixel 8) untuk popup. Build `npm run build` lulus; unit test 8/8 lulus. Data uji/OSIS dikembalikan ke kondisi semula setelah pengujian (calon OSIS kembali draf, tidak ada ketua ditetapkan).

## 1. Perbaikan wajib

| Masalah | Penyebab | Perbaikan | Hasil uji |
|---|---|---|---|
| Grafik trafik harus tampil | (rilis 2.0) tinggi batang `%` di kolom tanpa tinggi; duplikat `analytics_daily` | Dipertahankan & diuji ulang | **LOLOS** — batang Dashboard [12, 138] px, Analytics [16, 208] px; judul mengikuti 7/30/90 hari |
| Banner bertumpuk dengan teks | Gambar banner dipakai sebagai latar di belakang teks kartu SPMB | Banner gambar kini **gambar utuh selebar layar** (jenis `banner_image` di tabel `banners` + `spmb_banner_image` ditampilkan di atas kartu); kartu SPMB polos tanpa gambar latar | **LOLOS** — kartu SPMB tanpa gambar latar; banner gambar dirender `object-contain` lebar penuh; belum ada gambar banner resmi sehingga bagian ini tersembunyi |
| Judul admin terpotong | Label topbar memakai `truncate` | `break-words leading-tight` (tanpa truncate) | **LOLOS** — `clipped: false`, `white-space: normal` |
| Menu bawah menutupi isi | Padding bawah kurang | `main pb-32`, footer `pb-28`, kontrol hero di atas bottom nav (`pb-24 md:pb-8`), safe-area | **LOLOS** — overflow 0; kontrol footer & hero dapat diklik di 390 px |
| Kontras mode gelap | Token lama kurang kontras | Palet gelap baru: latar `#0B1B2E`, kartu `#11263D`, judul `#F2F7FD`, teks `#C3D2E2`, garis `#1F3A57` | **LOLOS** — body rgb(11,27,46), h2 rgb(242,247,253), kartu rgb(14,33,54) |
| "Menunggu data" & "Latar polos" tampil di publik | Teks placeholder di hero, kartu program/fasilitas, kontak, footer, SPMB | Dihapus dari tampilan publik; helper `publicText()` menyembunyikan nilai berisi "Menunggu data"; fakta/tile kosong tidak dirender; SPMB tanpa chip "Menunggu data" | **LOLOS** — beranda: 0 "menunggu data", 0 "latar polos"; halaman SPMB: 0 "Menunggu data". Catatan: pemberitahuan editorial CMS "Konten menunggu konfirmasi sekolah" tetap dipertahankan sebagai penanda kejujuran (kata berbeda, bukan "Menunggu data") |
| Logo HD transparan | **File `logo_smpn1_amlapura_hd.png` tidak tersedia.** `logo_url` berisi lambang sekolah unggahan admin `IMG-20261222-WA0039.jpg` (500×500 JPEG, latar hitam) | Tidak membuat/menggambar ulang logo. `SiteLogo` + favicon dinamis memakai `logo_url` | **BELUM** — lambang unggahan admin tampil di header/footer/login/admin/portal/favicon; logo HD transparan belum terpasang dan tidak diklaim |

## 2. Arah desain & beranda

| Item | Implementasi | Hasil uji |
|---|---|---|
| Font | **Fraunces** (judul) + **Plus Jakarta Sans** (isi), di-host sendiri via `@fontsource` (tanpa request ke Google, ramah CSP) | **LOLOS** — `h1` Fraunces, body Plus Jakarta Sans, ukuran body 15 px |
| Warna | Putih, biru laut `#12355B`, biru langit `#3BA7E0`, emas `#E8B923`, merah `#C8362D` (aksen), selingan `#EAF6FD`; mode terang bawaan | **LOLOS** |
| Ikon kilau & kapital renggang | Ikon `sparkles` diganti (hati/bendera) di menu & halaman; eyebrow/badge tidak lagi kapital renggang | **LOLOS** |
| Ciri Karangasem | Pemisah candi bentar + teratai, ornamen hero, semboyan Gratha Jnana | **LOLOS** |
| Animasi | Reveal saat digulir (IntersectionObserver + `data-in`), foto hero Ken Burns, garis waktu "Sehari di Sekolah" terisi, angka berhitung (CountUp di statistik perpustakaan), transisi halaman, kerangka pemuatan; semuanya mati dengan `prefers-reduced-motion` | **LOLOS** — reveal aktif (15 elemen, muncul saat digulir) |
| Hero slider layar penuh | `min-h-[calc(100svh-68px)]`, geser jari (touch), otomatis 6,5 dtk, panah & titik **di dalam slide**, tombol jeda, 3 slide (selamat datang, SPMB, kegiatan) | **LOLOS** |
| Menu layanan cepat | Baris ikon bersih di atas latar `#EAF6FD` (bukan kartu kotak): SPMB, Kalender, Perpustakaan, Pengumuman, Download, Pengaduan, Galeri, Dapodik | **LOLOS** — 8 tautan |
| Urutan beranda | Popup → hero → layanan cepat → sambutan → sorotan berita → berita terbaru → banner gambar + kartu SPMB → mengapa memilih → program unggulan → sehari di sekolah → OSIS → ekstrakurikuler → prestasi → fasilitas → galeri → video → perpustakaan → mading → agenda → guru → download → poster → mitra → FAQ → peta/kontak → footer | **LOLOS** |
| Bagian tanpa data disembunyikan | Video, prestasi, guru, poster, mitra, OSIS (calon masih draf), banner gambar | **LOLOS** — 0 kemunculan di beranda |
| Carousel | Geser samping dengan "Lihat semua" & "Baca selengkapnya" di tiap kartu | **LOLOS** |

## 3. SPMB, OSIS, halaman & admin

| Item | Hasil uji |
|---|---|
| SPMB: keunggulan, jalur, langkah, FAQ, bagikan, salin tautan, hitung mundur, brosur, WhatsApp panitia | **LOLOS (sebagian)** — keunggulan `[Contoh]`, jalur (4 jalur), langkah, FAQ SPMB (bila ada), bagikan/salin tautan tampil; hitung mundur/brosur/WhatsApp/jadwal/persyaratan/kuota tersembunyi sampai admin mengisi pengaturan |
| SPMB: daftar tanpa login, unggah berkas, cetak bukti, cek status | Sudah ada sejak 1.2; gate `ppdb_open` diuji ulang: **403 "Pendaftaran SPMB/PPDB belum dibuka oleh sekolah."** (sengaja ditutup sampai sekolah menetapkan jadwal) |
| SPMB admin: verifikasi, berkas hanya petugas, catatan, ekspor Excel/CSV | **LOLOS** — halaman `/admin/admissions`: daftar + filter, modal detail, berkas via signed URL 120 dtk, ubah status + catatan, tombol Ekspor Excel/CSV |
| OSIS calon: foto, nama, kelas, nomor urut, visi misi; kartu poster geser; tanpa voting | **LOLOS** — 3 calon `[Contoh]` tersimpan sebagai draf; setelah diterbitkan tampil sebagai kartu poster "No. 1/2/3" di beranda & `/osis` dengan catatan "Tidak ada voting daring" |
| OSIS: "Tetapkan sebagai Ketua OSIS" → profil resmi; data calon tetap | **LOLOS** — diuji otomatis: terbitkan calon 1 → elect → `/osis` menampilkan "Profil Resmi" + nama ketua, data calon tetap 1; "Batalkan penetapan" → kartu calon tampil lagi; calon dikembalikan ke draf |
| OSIS: halaman `/osis` (ketua, wakil, pengurus, program kerja, kegiatan) | **LOLOS** — profil ketua, daftar pengurus, program kerja (halaman CMS), kegiatan OSIS (agenda kategori osis, tersembunyi bila kosong) |
| Perpustakaan: katalog, kategori, cari, baca digital, catatan pinjam-kembali admin | **LOLOS (sebagian)** — katalog/kategori/cari/sirkulasi admin sudah ada; tombol "Baca digital" tampil bila admin mengunggah PDF di menu Buku Digital (belum ada berkas) |
| Admin: Panduan bergambar & dapat dicari, langkah bernomor | **LOLOS** — `/admin/panduan`: 7 bagian, pencarian ("osis" menemukan langkah "Tetapkan sebagai Ketua OSIS"), 10 tangkapan layar asli (`/guide/*.jpg`, termuat) |
| Tombol "?" di tiap halaman admin | **LOLOS** — tombol melayang "?" di semua halaman admin |
| Tur pengguna baru | **LOLOS** — muncul otomatis saat pertama masuk (5 langkah, sorotan ke menu/pencarian/notifikasi/tombol ?/akun), dapat dilewati, dapat diulang dari Panduan |
| Login hanya akun buatan admin; hapus "Login dengan Google" | **LOLOS** — tombol Google & pemisah "atau" dihapus; hanya email + kata sandi |
| Backup & riwayat aktivitas | **LOLOS (sebagian)** — `/admin/backup`: jumlah baris 13 modul + ekspor CSV + langkah backup/pemulihan; backup penuh database/storage tetap prosedur Supabase (docs) |
| Konfirmasi sebelum hapus | Sudah ada di ResourceManager, Media, Menu, Pengguna (tidak diubah) |

## 4. Penyembunyian akun siswa, portal siswa, voting (tanpa menghapus data)
- **Akun & data siswa/wali tetap di database** (tidak dihapus). Portal siswa/orang tua **disembunyikan**: akun dengan peran siswa/orang tua yang membuka `/portal` hanya melihat pemberitahuan "Portal siswa dan orang tua tidak diaktifkan" tanpa data apa pun.
- Tab "Izin & Pesan" di portal guru (bergantung pada portal siswa) disembunyikan; panel siswa/wali tidak dirender.
- Daftar akun demo di halaman login tidak lagi menampilkan akun siswa/wali; tautan cepat "Rapor" diganti "Galeri".
- **Tidak ada fitur voting** di aplikasi; OSIS memakai penetapan oleh admin.

## 5. Keamanan & aksesibilitas
- `POST /api/osis` memerlukan izin `profile.manage` (default-deny); berkas SPMB hanya dapat dibuka petugas via signed URL 120 detik; `ppdb_documents` hanya dapat dibaca dengan `admissions.manage`.
- Font di-host sendiri (tidak ada request pihak ketiga); CSP tetap berlaku.
- ARIA: tab slide (`role="tablist"/"tab"`, `aria-selected`), tombol panah berlabel, `aria-roledescription="carousel"`, `role="timer"` pada hitung mundur, `aria-expanded` pada Panduan, fokus terlihat, target sentuh ≥ 44 px, `prefers-reduced-motion` menonaktifkan semua animasi.
- Alt text pada gambar konten; heading hierarkis; kontras teks diperiksa di mode terang & gelap.

## 6. Yang belum selesai / belum diuji / menunggu konfigurasi (jujur)
- **Logo HD transparan `logo_smpn1_amlapura_hd.png` belum terpasang** — file tidak tersedia; yang tampil adalah lambang unggahan admin (JPEG 500×500 berlatar hitam). Tidak ada logo pengganti yang dibuat.
- **Foto resmi sekolah** (hero, banner, galeri, fasilitas) belum ada → hero memakai gradien + ornamen; slide ke-2/3, program, fasilitas, galeri, keunggulan SPMB, alasan memilih, dan "Sehari di Sekolah" berlabel `[Contoh]`.
- **Banner gambar lebar** belum ada gambarnya (jenis `banner_image` sudah didukung di admin) → bagian tersembunyi.
- **Poster Stop Bullying/Narkoba/Miras, video, prestasi, guru & staf, mitra, pengurus OSIS** belum ada data → tersembunyi.
- **Calon Ketua OSIS** masih draf `[Contoh]`; belum ada ketua ditetapkan.
- **SPMB**: jadwal, persyaratan, kuota, batas akhir (hitung mundur), brosur, WhatsApp panitia, dan pembukaan pendaftaran (`ppdb_open=false`) menunggu data/keputusan sekolah.
- **Buku digital** belum ada berkas PDF.
- **Backup/pemulihan**: hanya ekspor CSV + prosedur; uji restore belum dilakukan.
- **Belum diuji**: Safari iOS, Firefox, Edge, perangkat fisik, pembaca layar, Lighthouse/Core Web Vitals, prompt pemasangan PWA, dialog cetak fisik, unggah berkas SPMB melalui UI pada rilis ini (diuji pada 1.2).
- **Mode gelap** diterapkan pada token warna utama; komponen bergradien/gambar belum disetel ulang per komponen.
- Pemberitahuan editorial "Konten menunggu konfirmasi sekolah" pada halaman CMS tetap ada (penanda kejujuran); frasa "Menunggu data" dan "Latar polos" sudah tidak tampil di publik.

## 7. Perubahan skema & pengaturan
- Tabel baru (total 72): `osis_candidates`, `osis_officials`, `book_digital` (+ RLS baca publik untuk baris terbit/publik).
- Pengaturan baru: `why_choose`, `school_day`, `spmb_advantages`, `spmb_schedule`, `spmb_requirements`, `spmb_quota`, `spmb_close_date`, `spmb_brochure_url`, `spmb_whatsapp`; `quick_links` (Rapor → Galeri); `home_sections` (26 bagian); `principal_greeting` dikosongkan.
- Resource admin baru: `osis_candidates`, `osis_officials`, `book_digital`, `ppdb_documents` (baca). Resource publik baru: `osis`; detail buku menyertakan `digital`.
- API baru: `POST /api/osis` (`elect`, `unelect`).
- Navigasi: menu OSIS diarahkan ke `/osis`; ikon `sparkles` diganti.
- Screenshot Panduan: `public/guide/*.jpg` (10 berkas, ±688 KB).
