# Laporan Perbaikan Portal — Rilis 1.2.0 (22 Desember 2026)

Lingkungan uji: Chromium 151 (Playwright) terhadap deployment produksi, UA Android (Pixel 8, Chrome 124) pada 360×800, viewport 320–1440 px, ditambah uji API dengan token peran (Super Admin, Guru, Siswa, Wali). Build: `npm run build` lulus; unit test 8/8 lulus. Tidak ada data sekolah resmi yang dikarang; data uji diberi label `[UJI]` dan sudah dihapus setelah pengujian.

## 1. Tahap 1 — Popup Android & responsivitas

| Masalah | Penyebab (akar) | Perbaikan | Hasil uji |
|---|---|---|---|
| Popup tidak muncul di HP / muncul lagi setelah isi diganti admin | Status "sudah dilihat/dismiss" disimpan per `id` banner saja, sehingga konten baru dengan id sama tidak pernah tampil lagi; `banners` juga tidak memperbarui `updated_at` saat diedit | Kunci frekuensi & dismiss memakai versi `id:updated_at`; `banners` masuk `UPDATED_AT_TABLES`; API publik mengembalikan `updated_at`; jeda tampil 500 ms | **LOLOS** — popup tampil di 360×800 UA Android; setelah ditutup tidak muncul lagi di sesi yang sama; setelah admin mengubah banner (PUT), popup tampil lagi (diuji otomatis) |
| Teks tombol "Buka Portal Sekolah" keluar kotak; tombol berdempetan di layar sempit | Tombol memakai tinggi tetap `h-11` dan dua tombol berbagi satu baris (`flex gap-2`) | Kartu popup dijadikan satu komponen bersama (`AnnouncementPopupCard`): tombol `min-h-11 w-full` bertumpuk di ponsel (CTA → Tutup → "Jangan tampilkan lagi"), `leading-snug`, ikon `shrink-0` | **LOLOS** — CTA 318×44 px di dalam kartu 360 px, `scrollWidth == clientWidth` (tidak terpotong), tombol tersusun penuh |
| Isi popup terpotong ("menghormati pilihan") | Area isi terlalu pendek karena gambar tinggi + footer tetap | `max-h-[85dvh]`, gambar `h-28` di ponsel (`sm:h-44`), area isi `min-h-0 flex-1 overflow-y-auto overscroll-contain` | **LOLOS** — kartu 543 px (≤ 85% × 800), isi dapat digulir, tombol selalu terlihat |
| Modal pratinjau admin: tombol tab tertutup header; pratinjau beda dengan aslinya | Toggle perangkat berada di dalam area gulir; pratinjau memakai markup tiruan | Toggle "Ponsel 375px / Desktop" dipindah ke footer modal; pratinjau popup memakai komponen `AnnouncementPopupCard` yang sama dengan situs | **LOLOS** — toggle terlihat di viewport, kartu pratinjau identik (tombol Tutup & "Jangan tampilkan lagi") |
| Bar atas "Situs resmi" tidak terlihat di HP | Bar disembunyikan `hidden sm:block` tanpa padanan di menu | Drawer mobile mendapat kelompok **Tautan Cepat** (PPID, Pengaduan, Kontak, Peta Situs) + teks "Situs resmi SMP NEGERI 1 AMLAPURA" di bawah menu; footer memuat baris "Situs resmi …" dan keempat tautan; bar atas desktop tetap | **LOLOS** — keempat tautan & teks situs resmi ada di drawer dan footer |
| Bar pengumuman panjang bertabrakan dengan tautan/tombol X | Teks `truncate` satu baris | `line-clamp-2` di ponsel, CTA `shrink-0`, tombol X 44×44 | **Diimplementasikan** — belum diuji dengan judul sangat panjang |
| Panel notifikasi admin terpotong di kiri | Dropdown `absolute right-0 w-[min(92vw,360px)]` relatif terhadap tombol lonceng | Di ponsel menjadi panel `fixed inset-x-2 top-[72px] max-h-[70vh]` dengan isi bergulir; desktop tetap dropdown; menutup saat klik/tap di luar atau Escape | **LOLOS** — panel x=8…382 pada viewport 390, tinggi 152 px (≤ 70vh), tertutup saat klik luar |
| "Tandai semua terbaca" & lencana | — | Diuji ulang | **LOLOS** — lencana 1 → 0 setelah klik |
| Header Analytics menimpa isi / hanya sebagian layar | Topbar admin memakai `glass` (transparan) | Topbar admin berlatar putih solid + border; konten tidak tembus | **LOLOS** — `backgroundColor` topbar `rgb(255,255,255)` |
| Grafik kunjungan kosong/aneh | `analytics_daily` tidak punya unique constraint → event bersamaan membuat **banyak baris untuk tanggal yang sama**; grafik memetakan tiap baris sebagai satu hari | Agregasi per tanggal saat membaca; penulisan menggabungkan duplikat ke baris pertama (self-healing) | **LOLOS** — grafik menampilkan 2 batang (2 tanggal) dan teks "Belum ada data" untuk breakdown kosong |
| Halaman Analytics melebar 172 px di 390 px | Label halaman panjang (`truncate`) di dalam kartu grid tanpa `min-w-0` | `min-w-0` pada kartu, label, dan grid; kartu `h-full` | **LOLOS** — overflow 0 px di 390 px |
| Catatan Status Modul terpotong | `line-clamp-2` tanpa pembuka | Komponen `ExpandableText` dengan tombol **Selengkapnya/Tutup** | **LOLOS** — tombol ada dan membuka teks |
| Elemen tersembunyi di belakang kartu kepala sekolah; kotak foto kosong terlalu tinggi | Kotak dekoratif `absolute -left-3 -top-3`; placeholder `aspect-[4/5]` | Kotak dekoratif dihapus; placeholder tanpa foto menjadi kartu ringkas (`py-7`, `sm:aspect-[4/5]`) | **LOLOS** (pemeriksaan visual kode & render) |
| Foto hero bergedung beraksara Tionghoa & popup berfoto stok siswa | Aset stok Pexels dipakai sebagai hero/popup | `hero_image` dikosongkan → latar gradien navy + ornamen candi bentar halus; `image_url` popup dikosongkan → header gradien; foto stok hero dihapus dari halaman publik & galeri | **LOLOS** — 0 permintaan `hero-school.jpg` di beranda; popup tanpa gambar |
| Tipografi & target sentuh | Ukuran tombol 36–40 px, judul hero tetap besar di ponsel | Tombol `min-h-11` (44 px), input `min-h-11`, pagination 44 px; judul hero `clamp(1.5rem, 7.2vw, 2rem)` (25,9 px di 360 px); lantai ukuran teks mobile (isi 14–15 px, keterangan ≥ 12 px) | **LOLOS** untuk yang diukur (judul 25,92 px; CTA 44 px) |
| Anti salin teks | Belum ada | `site_settings.protect_content` (aktif) + `ContentProtection`: blokir salin/potong/klik kanan/seret gambar/tekan-lama di halaman publik; pengecualian input, tautan, `code`, dan blok `.allow-copy` (kontak footer, email, unduhan); tidak memblokir gulir, zoom, keyboard, pembaca layar | **LOLOS** — kelas `content-protected` aktif, salin pada teks diblokir, pada `.allow-copy` diizinkan. Catatan: hanya menghambat penyalinan biasa |
| Ganti logo `logo_smpn1_amlapura_hd.png` | **File logo tidak tersedia** di workspace/prompt | **Tidak dibuat logo pengganti.** Logo dibuat dapat dikonfigurasi: `site_settings.logo_url` + komponen `SiteLogo` (header, footer, login, admin, portal, popup) + favicon mengikuti `logo_url`; placeholder berlabel tetap tampil sampai file resmi diunggah | **GAGAL / MENUNGGU FILE** — tidak diklaim terpasang |
| Semboyan & ornamen | Belum ada | `site_settings.motto = "GRATHA JNANA"` tampil di header, footer, login; ornamen garis candi bentar halus di hero | **LOLOS** (teks tampil) |

## 2. Tahap 2 — Portal, SPMB, dan layanan

| Fitur | Implementasi | Hasil uji |
|---|---|---|
| SPMB daftar online | Formulir publik + gate `ppdb_open` (API menolak 403 saat ditutup) | **LOLOS** — saat dibuka: pendaftaran via UI berhasil (`SPMB-…`), saat ditutup API menolak dengan pesan jelas |
| SPMB unggah berkas | Berkas pendukung saat mendaftar + panel "Unggah berkas tambahan" (maks. 8 berkas, privat, signed URL untuk panitia) | **LOLOS** — unggah via UI menampilkan "Berkas terunggah"; pelacakan menampilkan "Berkas terunggah (1)"; bug `id` yang membuat daftar berkas kosong di pelacakan sudah diperbaiki |
| SPMB cek status | Nomor pendaftaran + tanggal lahir; menampilkan status, catatan panitia, daftar berkas | **LOLOS** |
| SPMB cetak bukti | Area cetak `#print-area` + tombol "Cetak Bukti Pendaftaran" (CSS print hanya mencetak area bukti) | **LOLOS** (area & tombol ada; dialog cetak fisik tidak dapat diuji headless) |
| SPMB pengumuman hasil | Bagian "Pengumuman SPMB & Kelulusan" dari pengumuman berkategori `spmb`/`kelulusan` | **LOLOS** setelah contoh pengumuman SPMB berlabel `[Contoh]` ditambahkan |
| Siswa: pengajuan izin/sakit | Tabel `permission_requests`; form + riwayat di portal siswa; RLS siswa/wali | **LOLOS** — pengajuan muncul di riwayat (0,9 detik setelah kirim) |
| Siswa: poin prestasi & pelanggaran | Tabel `student_points`; ringkasan total + daftar di portal; CRUD admin; input wali kelas | **LOLOS** (API & tampilan) |
| Guru: putuskan izin | `permission:review` (hanya wali kelas / admin akademik) + notifikasi ke siswa & wali | **LOLOS** — 3 menunggu → 0 setelah disetujui; siswa lain ditolak 403 |
| Guru: pesan dari wali/siswa | Tabel `portal_messages`; daftar + "Tandai dibaca" | **LOLOS** |
| Guru: rekap unduhan | Rekap absensi & nilai kelas yang diampu + tombol **Unduh CSV** | **LOLOS** — 2 tombol CSV, tabel rekap tampil |
| Wali: izin & pesan ke wali kelas | Form izin (atas nama anak terverifikasi) + form pesan | **LOLOS** — kedua form tampil; pengajuan wali tercatat `orang_tua` |
| Perpustakaan: pengingat jatuh tempo | Aksi `loan:remind` (peminjaman ≤ 2 hari / terlambat) + tombol di Sirkulasi | **LOLOS** API (`sent: 0` karena tidak ada pinjaman aktif); tombol UI ada, belum diuji dengan pinjaman aktif |
| Layanan: pengajuan surat online | Tabel `letter_requests`; form + lacak kode di `/informasi/layanan`; panel admin | **LOLOS** — kode `SRT-…` terbit dan pelacakan menampilkan status |
| Layanan: survei kepuasan | Tabel `satisfaction_surveys`; form di halaman Pengaduan; daftar admin | **LOLOS** |
| Admin: impor CSV | Aksi `import` (8 resource, maks. 500 baris, validasi per baris, laporan baris gagal, templat CSV, pratinjau) + proteksi formula injection saat ekspor | **LOLOS** — 1 baris valid masuk, 1 baris gagal dilaporkan "Baris 3: Kolom wajib kosong: full_name"; guru ditolak 403 |
| Admin: menu baru | Poin Siswa, Pengajuan Izin, Pengajuan Surat, Survei Kepuasan | **LOLOS** — 0 overflow di 390 px |

## 3. Tahap 3 — Fitur lainnya

| Fitur | Hasil |
|---|---|
| PWA: manifest, service worker konservatif (tidak pernah meng-cache `/api`, `/admin`, `/portal`), tombol "Pasang aplikasi" saat browser menawarkan | **LOLOS sebagian** — manifest tertaut, service worker terdaftar (1 registrasi); prompt pemasangan tidak dapat diuji di Chromium headless; ikon masih SVG placeholder (belum ada PNG 192/512 resmi) |
| Kontrol ukuran huruf (A− / A / A+) di footer, tersimpan | **LOLOS** — 16 px → 18 px; dapat diklik di 390 px (tidak tertutup bottom nav setelah perbaikan padding footer) |
| Mode gelap & kontras tinggi | **BELUM DIKERJAKAN** — memerlukan pass desain menyeluruh; tidak diklaim |
| Notifikasi, WhatsApp, peta, bagikan berita, direktori, galeri, prestasi, ekstrakurikuler, OSIS, fasilitas, kalender | Sudah ada sejak 1.0/1.1; WhatsApp & peta hanya tampil bila URL resmi diisi admin (menunggu data sekolah) |

## 4. Bug tambahan yang ditemukan saat pengujian & diperbaiki

| Bug | Penyebab | Perbaikan | Hasil |
|---|---|---|---|
| Overflow 110 px di portal siswa (tab Ringkasan) | Grid `grid gap-5 lg:grid-cols-2` tanpa kolom mobile eksplisit → kolom implisit `auto` mengikuti max-content teks `truncate` | Aturan base `.grid { grid-template-columns: minmax(0, 1fr) }` (utilitas `grid-cols-*` tetap menang) | **LOLOS** — 0 overflow di semua tab portal; 0 overflow pada 48 pemeriksaan publik (8 route × 6 lebar) |
| Overflow 3 px di `/login` pada 320 px | Item grid `main` tanpa `min-w-0`; email demo panjang | `min-w-0` + `break-all` pada email | **LOLOS** |
| Guru diarahkan ke `/admin` setelah login | Semua staf dianggap admin | Perutean login per peran: admin/editor/operator/kepsek/wakasek → `/admin`; guru/tendik/pustakawan/PPID → `/portal` | **LOLOS** |
| Kontrol footer tertutup bottom nav di ponsel | Footer berakhir tepat di area bottom nav | Padding bawah footer `pb-28 md:pb-14` | **LOLOS** |
| Pelacakan SPMB tidak menampilkan berkas | Query pelacakan tidak memilih kolom `id` | `id` ditambahkan ke select | **LOLOS** |

## 5. Yang belum selesai / menunggu (jujur)
- **Logo resmi** `logo_smpn1_amlapura_hd.png` tidak tersedia — tidak dibuat pengganti; pasang melalui Media Manager lalu isi `logo_url` di Pengaturan.
- **Mode gelap & kontras tinggi** belum dibuat.
- **Prompt pemasangan PWA** belum teruji di perangkat nyata; ikon PNG resmi belum ada.
- **Uji lintas peramban** (Safari iOS, Firefox, Edge) dan perangkat fisik belum dilakukan — hanya Chromium headless.
- **SPMB online ditutup kembali** (`ppdb_open=false`) karena sekolah belum menetapkan jadwal/jalur/kuota; admin dapat membukanya di Pengaturan.
- **Email/WhatsApp/push** tetap menunggu penyedia resmi & persetujuan.
- **Anti salin** hanya penghambat penyalinan biasa, bukan pengamanan; dapat dimatikan di Pengaturan → Privasi.
- **Impor CSV** bukan transaksi tunggal: baris valid tersimpan meski sebagian baris gagal (dilaporkan per baris).
- **Batas unggah 3 MB/berkas** (batas body Vercel 4,5 MB).
- Sistem **belum** boleh disebut siap produksi sebelum data resmi diisi, akun/data demo dihapus, uji perangkat nyata & UAT sekolah selesai.

## 6. Perubahan skema & API
- Tabel baru (66 total): `ppdb_documents`, `permission_requests`, `student_points`, `portal_messages`, `letter_requests`, `satisfaction_surveys` (+ RLS untuk data siswa/wali/pemohon).
- Pengaturan baru: `logo_url`, `motto`, `protect_content`.
- Form publik baru: `ppdb-document`, `letter-request`, `survey`; pelacakan `type=letter`; `type=ppdb` kini menyertakan daftar berkas.
- Aksi portal baru: `permission:create`, `permission:review`, `message:create`, `message:read`, `point:create`, `loan:remind`.
- Aksi admin baru: `import` (CSV).
- Resource admin baru: `banners`, `student_points`, `permission_requests`, `letter_requests`, `satisfaction_surveys` (baca saja).
