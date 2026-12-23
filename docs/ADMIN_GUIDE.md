# Panduan Admin

## Masuk
Buka `/login`, gunakan akun yang diberikan Super Admin. Centang “Tetap masuk di perangkat ini” hanya pada perangkat pribadi.

## Dashboard
KPI sesuai izin role: trafik 14 hari, berita terbit/draf/terjadwal, antrean review, pengaduan, antrean moderasi, pendaftar SPMB, media, peminjaman, pengguna. Aksi cepat hanya muncul bila Anda berizin.

## Konten
- **Halaman** (`/admin/cms/pages`): judul, subjudul, isi HTML, sampul, status placeholder, SEO. Halaman terbit butuh izin `pages.publish`.
- **Berita**: alur `Draf → Menunggu Review → Disetujui → Terbit/Terjadwal → Arsip`. Riwayat versi tersimpan otomatis. Centang “Konten contoh/placeholder” untuk konten non-resmi.
- **Pengumuman**: aktifkan “Tampilkan sebagai banner atas” untuk strip di atas header. Atur target audiens & tanggal tayang.
- **Agenda**: tampil di beranda, `/akademik#agenda`, dan dapat diekspor `.ics`.
- **Menu Navigasi**: tambah/ubah/urutkan menu, sembunyikan tanpa menghapus. Menu bersubmenu tidak dapat dihapus sebelum submenunya dipindahkan.
- **Profil Sekolah**: tab Fasilitas, Program, Prestasi, Mitra.
- **Guru & Tendik**: hanya data yang boleh dipublikasikan (tanpa NIK/alamat/nomor pribadi).
- **Media Manager**: unggah multi-berkas (maks 3 MB/berkas), salin URL, isi alt text, hapus (diblokir bila masih dipakai).

## Banner & Popup (Announcement Manager)
Menu **Konten → Banner & Popup** (`/admin/cms/banners`). Pilih jenis tampilan: **Banner Atas**, **Popup**, **Ticker**, **Alert Bar**, atau **Kartu Melayang**. Atur judul, isi HTML, gambar + alt text, label/URL CTA, warna, target perangkat (semua/ponsel/tablet/desktop), target halaman (`all`, `/` untuk beranda, atau prefix seperti `/spmb`), frekuensi (sekali per sesi / sekali per hari / selalu), target audiens, jadwal mulai–selesai, status, dan aktif/nonaktif. Gunakan tombol **Pratinjau** untuk melihat tampilan pada bingkai ponsel 375 px atau desktop sebelum menerbitkan. Popup yang ditutup pengunjung tidak tampil lagi pada sesi tersebut; tombol “Jangan tampilkan lagi” menyimpan pilihan permanen di peramban pengunjung. Konten berstatus draf tidak pernah tampil publik.

## Editor konten
Field HTML pada CMS (halaman, berita, pengumuman, layanan, dll.) memakai toolbar: H2, H3, tebal, miring, daftar berpoin/bernomor, kutipan, tautan, tabel, garis pemisah, dan sisip gambar (unggah). Gunakan tombol **Pratinjau** untuk melihat hasil render; skrip dan atribut berbahaya selalu dibersihkan server.

## Layanan
- **Pengaduan**: buka tiket → baca uraian → balas (tampil ke pelapor) + ubah status. Catatan internal tidak pernah tampil ke pelapor. Lampiran dibuka via signed URL 120 detik.
- **Buku Tamu**: ubah status `pending → approved/rejected`.
- **Mading**: tinjau karya, tulis catatan moderator, lalu Setujui & Terbitkan / Minta Revisi / Tolak / Arsipkan. Lampiran privat otomatis dipindahkan ke bucket publik saat terbit.
- **PPID**: kelola daftar informasi publik; tanggapi permohonan di menu Permohonan Informasi (tanggapan tampil di pelacakan pemohon).
- **SPMB/PPDB**: ubah status seleksi + catatan untuk pendaftar. Formulir publik hanya aktif bila `ppdb_open=true` di Pengaturan.

## Akademik & Perpustakaan
1. Buat Tahun Ajaran → Kelas (tentukan wali kelas) → Mapel → Jadwal (guru pengampu) → Siswa (tautkan akun pengguna) → Wali & Siswa (verifikasi).
2. Guru mengisi absensi, jurnal, materi, tugas, nilai dari **Portal**.
3. Pustakawan mencatat peminjaman/pengembalian di **Sirkulasi**; reservasi dari siswa muncul dan dapat langsung “Pinjamkan”.

## Fitur 3.0.0 — Panduan, OSIS, SPMB, Backup
- **Panduan** (`/admin/panduan`): langkah bernomor bergambar (10 tangkapan layar asli) dan dapat dicari. Tombol **“?”** di kanan bawah tersedia di semua halaman admin. **Tur pengguna baru** muncul otomatis saat pertama masuk dan dapat diulang dari Panduan.
- **OSIS** (`/admin/osis`): tambahkan calon di *Konten → Calon Ketua OSIS* (foto, nama, kelas, nomor urut, visi, misi; terbitkan agar tampil), lalu tekan **“Tetapkan sebagai Ketua OSIS”**. Halaman publik `/osis` otomatis menampilkan profil resmi. “Batalkan penetapan” mengembalikan tampilan kartu calon. Tidak ada voting daring. Wakil & pengurus dikelola di *Konten → Pengurus OSIS*.
- **SPMB / PPDB** (`/admin/admissions`): buka pendaftar untuk melihat data & berkas (tautan sementara 120 detik, hanya petugas), ubah status + catatan untuk pendaftar, dan **Ekspor Excel/CSV**. Pendaftaran dibuka/ditutup lewat Pengaturan → `ppdb_open`. Isi jadwal, persyaratan, kuota, batas akhir (hitung mundur), brosur, dan WhatsApp panitia di Pengaturan → SPMB.
- **Backup & Ekspor** (`/admin/backup`): jumlah baris 13 modul, unduh CSV per modul, dan langkah backup/pemulihan.
- **Buku Digital** (`/admin/library/digital`): unggah PDF dan kaitkan ke buku agar tombol “Baca digital” tampil di detail buku.
- **Login** hanya dengan akun buatan admin (Google Sign-In dihapus). Portal siswa/orang tua tidak diaktifkan.

## Fitur 2.0.0 — Beranda & tema
- **Konten → Beranda (Section & Banner)** (`/admin/cms/home`): sakelar tampil/sembunyi untuk 21 bagian beranda, judul section, jumlah kartu, editor 8 menu **Layanan Cepat** (label, keterangan, ikon, URL, eksternal), dan field **Banner SPMB** (judul, deskripsi, tahun ajaran, gambar, label/URL tombol, aktif/nonaktif). Perubahan langsung tampil setelah disimpan.
- **Konten → Slider Beranda**: kelola slide hero (judul, subjudul, foto 16:9, alt text, tombol, urutan, tampil). Tanpa foto, slide memakai latar gradien + ornamen.
- **Konten → Galeri Video**: tambah tautan YouTube/MP4, thumbnail, kategori, durasi, urutan, tampil. Bagian video tersembunyi sampai ada video terbit.
- **Konten → Poster Kampanye**: unggah poster Stop Narkoba / Stop Bullying / Stop Miras buatan sekolah lalu terbitkan. Tersembunyi sampai ada poster terbit.
- **Unggah gambar dari HP**: gambar otomatis dipotong (rasio opsional, mis. 16:9 untuk banner) dan dikompres ke JPEG sebelum diunggah.
- **Logo resmi**: unggah `logo_smpn1_amlapura_hd.png` melalui Media Manager, lalu isi **Pengaturan → Identitas → `logo_url`** (header, footer, login, admin, portal, popup, favicon mengikuti). File logo belum tersedia di proyek.

## Fitur 1.2.0
- **Pengaturan → Identitas:** `logo_url` (logo resmi — file belum tersedia), `motto` (GRATHA JNANA). **Privasi:** `protect_content` (anti salin halaman publik), `ppdb_open` (buka/tutup SPMB online).
- **Akademik → Poin Siswa / Pengajuan Izin:** catat poin prestasi/pelanggaran; lihat & putuskan pengajuan izin (wali kelas juga dapat memutuskan di portal).
- **Layanan → Pengajuan Surat / Survei Kepuasan:** proses permohonan surat (status, catatan, berkas hasil) dan lihat hasil survei.
- **Impor CSV:** tombol **Impor CSV** tersedia di Guru & Tendik, Katalog Buku, Data Siswa, Inventaris, Tautan Penting, dan Kategori. Unduh templat → isi → unggah → pratinjau → impor. Baris gagal dilaporkan per baris.
- **Banner & Popup:** setelah mengubah isi popup dan menyimpan, popup akan tampil lagi bagi pengunjung yang sebelumnya sudah melihat/menutupnya (versi konten berubah).

## Fitur 4.0.0 — Latar hero, ulasan, centang biru, pencarian
- **Konten → Beranda → Latar Hero Beranda** (`/admin/cms/home`): unggah **foto latar hero** (rasio 16:9) atau tempel URL. Atur **Opasitas foto/logo 0–100** (0 = tidak terlihat, 100 = penuh) dan **Opasitas garis candi 0–100**. Pratinjau live tersedia di kanan. Simpan dengan tombol **Simpan Latar Hero**. Jika foto kosong, watermark logo sekolah yang dipakai; foto menggantikan logo/watermark di belakang hero.
- **Ulasan** (`/admin/ulasan`): statistik real-time (total, rata-rata, sebaran 1–5 bintang, persentase 4–5 bintang). Setiap ulasan punya:
  - **Centang biru** — toggle untuk memberi/menghapus tanda verifikasi admin. Centang biru tampil di beranda, halaman `/ulasan`, dan kartu ulasan.
  - **Balasan** — tulis balasan resmi sekolah lalu Simpan balasan.
  - **Hapus** — hapus ulasan yang tidak pantas (tidak dapat dibatalkan).
  - Pencarian nama/isi ulasan tersedia di kanan atas.
- **Beranda → Section**: section **Ulasan Warga Sekolah** dapat diaktifkan/dinonaktifkan; jumlah kartu diatur di kolom kanan. Statistik dihitung dari tabel `reviews` dan diperbarui otomatis tiap 15 detik.
- **Pencarian**: ikon kaca pembesar di header membuka modal pencarian live (debounce 300 ms). Tekan Enter/Cari untuk halaman hasil lengkap di `/cari`. Endpoint `/api/search` kini berupa fungsi terpisah, bukan rewrite.
- **Login admin**: bila “Email atau kata sandi salah”, jalankan `supabase/akun_admin.sql` di SQL Editor. Akun super admin demo: `superadmin@demo.amlapura.sch.id` / `Admin123!` (ganti sandi sebelum produksi).

## Sistem
- **Pengguna**: buat akun, atur role, aktif/nonaktif, reset kata sandi sementara.
- **Role & Permission**: centang izin per role lalu Simpan. Super Admin selalu penuh.
- **Pengaturan**: identitas, beranda (termasuk `home_sections` JSON), kontak, sosial, SPMB, privasi. Nama resmi sekolah & watermark terkunci (hanya Super Admin).
- **Audit Log**: filter & lihat detail JSON setiap tindakan.
- **Status Modul**: status jujur tiap modul.
