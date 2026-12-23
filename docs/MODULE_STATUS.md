# Status Modul (jujur, per rilis 3.0.0)

Definisi: **Planned** · **In development** · **Awaiting configuration** (kode ada, perlu kredensial/data/keputusan sekolah) · **Ready for UAT** · **Production verified** (lulus UAT sekolah) · **Disabled**.

| Modul | Status | Catatan |
|---|---|---|
| Portal siswa / orang tua | Disabled (disembunyikan) | **3.0.0:** tidak ada akun siswa, portal siswa, atau voting. Akun & data siswa/wali tetap tersimpan; akun siswa/orang tua yang membuka `/portal` hanya melihat pemberitahuan. Tab izin/pesan guru disembunyikan. |
| OSIS (tanpa voting) | Ready for UAT | **3.0.0:** `osis_candidates`, `osis_officials`, halaman `/osis`, admin `/admin/osis` dengan “Tetapkan sebagai Ketua OSIS” / “Batalkan penetapan” (data calon tetap). Calon contoh masih draf; belum ada ketua ditetapkan. |
| Panduan admin, tur & bantuan | Ready for UAT | **3.0.0:** `/admin/panduan` bergambar (10 tangkapan layar asli) & dapat dicari, tombol “?” di semua halaman admin, tur pengguna baru 5 langkah. |
| Backup & ekspor | Ready for UAT (sebagian) | **3.0.0:** `/admin/backup` — jumlah baris 13 modul, ekspor CSV, langkah backup/pemulihan. Backup penuh database/storage & uji restore tetap prosedur Supabase. |
| Buku digital (baca digital) | Awaiting configuration | **3.0.0:** tabel `book_digital` + tombol “Baca digital” di detail buku; belum ada berkas PDF. |
| Website publik | Ready for UAT | Semua halaman membaca data nyata. Audit responsif 320–1920 px: 0 overflow. **2.0.0:** tema Gratha Jnana (ivory/navy/sky/gold, judul serif, pemisah candi bentar + teratai), mode gelap, hero slider, 8 layanan cepat, banner SPMB, carousel satu baris, bagian tanpa data disembunyikan. |
| CMS & page content | Ready for UAT | CRUD, filter, pagination, aksi massal, alur status, riwayat versi, audit. Editor HTML bertoolbar. **2.0.0:** halaman Beranda (Section & Banner) dengan sakelar per bagian, editor layanan cepat, banner SPMB; resource Slider Beranda, Galeri Video, Poster Kampanye; unggah gambar otomatis potong + kompres. |
| Announcement Manager (popup, banner atas, ticker, alert bar, kartu melayang) | Ready for UAT | Tabel `banners` + RLS; target perangkat/halaman, jadwal tayang, warna, frekuensi, dismiss permanen; **1.2.0:** versi `id:updated_at` (popup tampil lagi setelah konten diubah), kartu popup bersama untuk situs & pratinjau admin, `85dvh` + isi bergulir + tombol penuh di ponsel. Teruji di UA Android 360×800. |
| QA otomatis (Playwright overflow + smoke API) | Ready for UAT | 224 pemeriksaan publik + 92 admin/portal → 0 overflow; skrip ada di `tests/` dan hasil di `docs/QA_REPORT.md`. Belum dijalankan di CI. |
| Media manager & Storage | Ready for UAT | Validasi MIME/ekstensi/magic bytes, maks 3 MB (batas body Vercel 4,5 MB), signed URL, cek pemakaian sebelum hapus. **2.0.0:** gambar dipotong ke rasio & dikompres di peramban sebelum unggah (uji: PNG 14,9 MB → JPEG 1,05 MB). |
| Admin Control Center | Ready for UAT | Dashboard, analytics, pengguna, role, pengaturan, audit, status modul. |
| Auth email/password | Ready for UAT | Akun dibuat admin; tanpa registrasi mandiri. |
| Google OAuth | Awaiting configuration | Tombol & alur popup siap. Perlu authorized domain, redirect URL, consent screen di Google Cloud + Supabase. Login Google tidak memberi role otomatis. |
| RLS | Ready for UAT | 40+ policy; tabel sensitif default-deny. |
| Analytics | Ready for UAT | Event nyata, agregat harian, tanpa PII. |
| Portal siswa/wali/guru/tendik | Ready for UAT | **1.2.0:** pengajuan izin/sakit (siswa & wali) + keputusan wali kelas, poin prestasi/pelanggaran, pesan ke wali kelas, rekap absensi & nilai (CSV) untuk guru. Perlu penautan akun siswa (`students.user_id`) dan verifikasi wali. |
| Modul akademik (jadwal, absensi, jurnal, materi, tugas, nilai) | Ready for UAT | Data master via admin; transaksi via portal guru. |
| Rapor digital & PDF | Awaiting configuration | Rumus & format rapor resmi belum ditetapkan. |
| Perpustakaan | Ready for UAT | Denda belum aktif (kebijakan sekolah). |
| Mading & moderasi | Ready for UAT | Berkas privat dipindah ke publik saat terbit. |
| Pengaduan, buku tamu, PPID, kontak | Ready for UAT | Tiket unik, pelacakan aman, rate limit. **1.2.0:** pengajuan surat online + pelacakan, survei kepuasan. |
| SPMB/PPDB | Awaiting configuration | **3.0.0:** halaman SPMB dengan keunggulan, jalur, langkah, FAQ, bagikan, hitung mundur/brosur/WhatsApp (tampil bila diisi); admin `/admin/admissions` (verifikasi, berkas privat via signed URL, catatan, ekspor Excel/CSV). Pendaftaran tetap ditutup (`ppdb_open=false`) sampai jadwal resmi ditetapkan. | **1.2.0:** daftar online (gate `ppdb_open`), unggah berkas privat (maks. 8), pelacakan + daftar berkas, cetak bukti, bagian pengumuman SPMB/kelulusan. Formulir tetap ditutup (`ppdb_open=false`) sampai jadwal/jalur/kuota resmi ditetapkan. |
| Operasional (surat, rapat, inventaris, fasilitas) | Ready for UAT | — |
| Email transaksional | Awaiting configuration | Perlu SMTP/penyedia email di Supabase + template. |
| WhatsApp | Awaiting configuration | Perlu penyedia resmi + persetujuan. |
| Firebase Auth | Disabled | Tidak dipakai; Supabase Auth kanonis. |
| PWA | Ready for UAT (sebagian) | **1.2.0:** manifest, service worker konservatif (tanpa cache API/admin/portal), tombol 'Pasang aplikasi'. Prompt pemasangan belum diuji di perangkat nyata; ikon PNG resmi belum ada. Push notification tetap Planned. |
| Bank soal & ujian online | Planned | — |
| 2FA | Planned | Dapat via Supabase MFA. |
| Backup terjadwal | Awaiting configuration | Mengikuti paket Supabase; prosedur di BACKUP_RESTORE.md. |
| SEO teknis | Ready for UAT | Sitemap `/api/sitemap`, metadata client-side, JSON-LD, Open Graph + Twitter card. SSR penuh butuh Next.js. |
| Pencarian global | Ready for UAT | — |
| Virtual tour 360° | Awaiting configuration | Perlu foto panorama resmi. |
| Logo resmi sekolah | Ready for UAT (sebagian) | `logo_url` diisi admin dengan lambang sekolah unggahan `IMG-20261222-WA0039.jpg` (500×500 JPEG, latar hitam) → tampil di header, footer, login, admin, portal, favicon. **Logo HD transparan `logo_smpn1_amlapura_hd.png` belum tersedia**; tidak ada logo pengganti yang dibuat. Ikon PNG 192/512 untuk PWA belum ada. |
| Anti salin teks halaman publik | Ready for UAT | Pengaturan `protect_content` (aktif). Menghambat salin/potong/klik kanan/seret gambar; pengecualian input, tautan, `.allow-copy`. Bukan pengamanan penuh. |
| Impor CSV | Ready for UAT | 8 resource (guru, buku, siswa, aset, tautan, kategori), maks. 500 baris, validasi per baris + laporan gagal, templat, proteksi formula injection saat ekspor. |
| Mode gelap | Ready for UAT (sebagian) | **2.0.0:** tombol Mode gelap/terang di footer, kelas `.dark` + override token warna utama, tersimpan di peramban. Komponen bergradien/gambar belum disetel ulang per komponen. |
| Kontras tinggi | Planned | Belum dikerjakan. |
| Hero slider, galeri video, poster kampanye | Ready for UAT | **2.0.0:** tabel `hero_slides`, `videos`, `posters` + RLS + admin. Slide tanpa foto memakai gradien + ornamen; poster & video tersembunyi sampai ada data terbit. Pemutar video belum diuji dengan video nyata. |
| Kontrol ukuran huruf | Ready for UAT | Tombol A−/A/A+ di footer, tersimpan di peramban. |

## Status tambahan rilis v5 (23 Des 2026)

| Modul | Status | Catatan |
|---|---|---|
| Statistik footer (hari ini/total/online) | Ready for UAT | Endpoint publik `/api/stats`, angka dari analytics nyata; tanpa IP mentah. |
| Kartu Facebook (plugin resmi) | Awaiting configuration | Sakelar + URL halaman di Pengaturan; mati = iframe & data tidak dirender. Perlu URL halaman Facebook resmi. |
| Blok "Bingung Memilih Sekolah?" | Ready for UAT | Judul/deskripsi/foto/tombol dari Pengaturan → Beranda. Foto siswa wajib berizin. |
| Hero kepala sekolah + kolase guru | Ready for UAT | Tampil setelah foto resmi diunggah (principal_photo). |
| Galeri kartu bertumpuk + jumlah foto | Ready for UAT | Jumlah foto dari API; efek sebar hover/disentuh. |
| Sumber info SPMB ("Tahu sekolah ini dari mana?") | Ready for UAT (kode) | Kolom `source_info` perlu migrasi `supabase/migrasi_v5.sql`; grafik + CSV di Admin → SPMB. |
| Draf formulir SPMB | Ready for UAT | Otomatis di peramban; tidak dikirim ke server. |
| Kalender akademik | Ready for UAT | `/kalender` membaca tabel agendas. |
| Alumni | Ready for UAT (kosong) | Tabel + admin + halaman siap; data menunggu sekolah. |
| Barang hilang / ditemukan | Ready for UAT (kosong) | Tabel + admin + halaman siap; laporan lewat admin/tata usaha. |
| Tombol WhatsApp melayang | Awaiting configuration | Nomor + sakelar di Pengaturan; tanpa penyedia pihak ketiga. |
| Kontras tinggi | Ready for UAT | Tombol di footer; preferensi tersimpan di peramban. |
| Batas fungsi Vercel (Hobby ≤ 12) | Production verified (statis) | 10 function setelah penggabungan; uji deploy final saat push. |
| Kontras tinggi (lama) | Ready for UAT | Menggantikan baris "Planned" sebelumnya di tabel atas. |
