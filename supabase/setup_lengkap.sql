-- ============================================================================
-- SETUP SUPABASE LENGKAP — Website SMP Negeri 1 Amlapura (v5)
-- ============================================================================
-- FILE: supabase/setup_lengkap.sql
-- Tujuan: membuat SELURUH struktur database website dari nol di Supabase
--         (SQL Editor → New query → paste semua isi file ini → Run).
--         Menggantikan kebutuhan menjalankan ulasan.sql dan migrasi_v5.sql:
--         keduanya SUDAH termasuk di sini (tabel alumni, found_items, reviews,
--         kolom source_info, serta semua pengaturan baru).
-- Sifat : IDEMPOTENT — aman dijalankan berulang. Tabel/kolom/baris seed yang
--         sudah ada tidak akan dibuat ulang dan data Anda tidak dihapus.
-- Catatan: WAJIB dijalankan dengan SQL Editor Supabase project yang benar
--         (service role digunakan API, jadi seluruh tabel ini hanya butuh
--         dibuat sekali). Setelah selesai, isi konten via Admin dashboard.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1) IDENTITAS & KEAMANAN
-- ============================================================================

-- Profil pengguna (1:1 dengan auth.users Supabase)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'pengunjung',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Role ganda per pengguna (satu akun boleh punya beberapa role)
create table if not exists user_roles (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- Matriks izin per role (sumber kebenaran untuk API admin)
create table if not exists role_permissions (
  id bigint generated always as identity primary key,
  role text not null,
  permission text not null,
  unique (role, permission)
);

-- Jejak audit semua aksi staf
create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid,
  user_email text,
  action text not null,
  resource text,
  resource_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on audit_logs (created_at desc);
create index if not exists audit_logs_resource_idx on audit_logs (resource);

-- ============================================================================
-- 2) PENGATURAN SITUS + SEED LENGKAP
-- ============================================================================

create table if not exists site_settings (
  id bigint generated always as identity primary key,
  key text not null unique,
  value text not null default '',
  label text,
  group_name text not null default 'umum',
  description text,
  updated_at timestamptz not null default now()
);

-- Seed seluruh kunci pengaturan yang dipakai kode.
-- Nilai faktual sekolah (alamat, telepon, email, NPSN, dll.) SENGAJA dikosongkan:
-- silakan diisi lewat Admin → Pengaturan Situs.
insert into site_settings (key, value, label, group_name, description)
select * from (values
  -- Identitas
  ('school_name','SMP Negeri 1 Amlapura','Nama sekolah','identitas','Dipakai di header, footer, login, dan SEO.'),
  ('motto','GRATHA JNANA','Motto sekolah','identitas','Tampil di header, footer, dan halaman login.'),
  ('tagline','','Tagline singkat','identitas','Satu kalimat di bawah nama sekolah pada footer.'),
  ('npsn','','NPSN','identitas','Nomor Pokok Sekolah Nasional.'),
  ('accreditation','','Akreditasi','identitas','Contoh: A (BAN-S/M), tahun.'),
  ('curriculum','','Kurikulum','identitas','Contoh: Kurikulum Merdeka.'),
  ('logo_url','','URL logo sekolah','identitas','Unggah lewat Media lalu tempel URL; favicon mengikutinya.'),
  ('warna_utama','#12355B','Warna utama situs','identitas','Kode hex; mengubah warna navy di seluruh situs.'),
  ('watermark','','Teks watermark gambar','identitas','Kosong = tanpa watermark.'),
  ('site_version','5.0.0','Versi situs','identitas','Ditampilkan kecil di footer.'),
  ('protect_content','true','Proteksi salin teks (ya/tidak)','identitas','Menghambat salin/klik kanan pada halaman publik. Bukan pengaman penuh.'),
  -- Kontak
  ('address','','Alamat lengkap sekolah','kontak','Dipakai di footer dan halaman kontak.'),
  ('phone','','Telepon resmi','kontak','Contoh: (0363) 21000.'),
  ('email','','Email resmi','kontak','Contoh: info@sekolah.sch.id.'),
  ('office_hours','','Jam layanan','kontak','Contoh: Senin–Kamis 07.00–15.00 WITA.'),
  ('koordinat','','Koordinat peta','kontak','Format: lat,lng. Contoh: -8.4523,115.6081. Dipakai SchoolMap.'),
  ('map_embed_url','','URL embed Google Maps','kontak','URL iframe embed maps. Kosong = peta ornamen.'),
  ('whatsapp','','Nomor WhatsApp resmi sekolah','kontak','Format internasional tanpa +, contoh 6281234567890. Kosong = tombol disembunyikan.'),
  ('whatsapp_aktif','tidak','Tombol WhatsApp melayang (ya/tidak)','kontak','Ya = tombol WhatsApp tampil di kanan bawah situs publik.'),
  -- Sosial media
  ('instagram','','URL Instagram','sosial','https://instagram.com/... kosong = ikon tampil.'),
  ('facebook','','URL Facebook','sosial','https://facebook.com/...'),
  ('youtube','','URL YouTube','sosial','https://youtube.com/...'),
  ('x','','URL X (Twitter)','sosial','https://x.com/...'),
  ('tiktok','','Link TikTok','sosial','https://tiktok.com/@...'),
  ('instagram_aktif','ya','Tampilkan Instagram (ya/tidak)','sosial',''),
  ('facebook_aktif','ya','Tampilkan Facebook (ya/tidak)','sosial',''),
  ('tiktok_aktif','ya','Tampilkan TikTok (ya/tidak)','sosial',''),
  ('youtube_aktif','ya','Tampilkan YouTube (ya/tidak)','sosial',''),
  ('x_aktif','ya','Tampilkan X (ya/tidak)','sosial',''),
  ('fb_page_url','','URL Halaman Facebook','sosial','Contoh: https://www.facebook.com/NamaHalaman. Kosong = kartu tidak tampil.'),
  ('fb_plugin_aktif','tidak','Plugin Halaman Facebook (ya/tidak)','sosial','Ya = kartu Facebook resmi tampil di footer (memuat iframe facebook.com).'),
  ('nama_balasan','SMP Negeri 1 Amlapura','Nama akun balasan ulasan','sosial','Tampil dengan centang biru di halaman ulasan.'),
  -- Beranda
  ('hero_title','','Judul hero beranda','beranda','Kosong = memakai "Selamat Datang di {nama sekolah}".'),
  ('hero_subtitle','','Subjudul hero beranda','beranda',''),
  ('hero_image','','Foto hero beranda','beranda','URL foto 16:9 lewat Media. Kosong = gradien + ornamen.'),
  ('hero_warna_1','#0A2038','Gradasi beranda: warna 1','beranda','Kode hex'),
  ('hero_warna_2','#1A4A78','Gradasi beranda: warna 2','beranda','Kode hex'),
  ('principal_name','','Nama kepala sekolah','beranda','Tampil pada sambutan kepala sekolah.'),
  ('principal_photo','','Foto kepala sekolah','beranda','URL foto lewat Media. Kosong = bagian disembunyikan.'),
  ('principal_greeting','','Teks sambutan kepala sekolah','beranda','Boleh memakai HTML sederhana.'),
  ('why_choose','[]','Alasan memilih sekolah','beranda','JSON: [{"title":"...","description":"..."}] — tampil bila diisi.'),
  ('quick_links','[]','Layanan cepat beranda','beranda','JSON: [{"icon":"book-open","label":"...","url":"/..."}]. Kosong = memakai bawaan.'),
  ('home_sections','[]','Susunan bagian beranda','beranda','JSON: [{"key":"news","enabled":true,"title":"...","limit":8}]. Kosong = semua bagian bawaan.'),
  ('school_day','[]','Sehari di sekolah','beranda','JSON: [{"time":"07.15","title":"...","description":"..."}].'),
  ('footer_description','','Deskripsi footer','beranda','Satu-dua kalimat tentang sekolah.'),
  ('situs_terkait','[{"label":"Kementerian Pendidikan Dasar dan Menengah","url":"https://www.kemdikdasmen.go.id"}]','Situs terkait footer','beranda','Array JSON [{"label":"Nama","url":"https://..."}]. Tautan nyata saja.'),
  ('cta_blok_aktif','ya','Blok ajakan pendaftaran di beranda (ya/tidak)','beranda','Blok "Bingung memilih sekolah?" dengan tombol Daftar Sekarang.'),
  ('cta_blok_judul','Bingung Memilih Sekolah?','Judul blok ajakan','beranda',''),
  ('cta_blok_deskripsi','Kami membantu Anda menemukan sekolah yang sesuai. Temukan minat, asah kemampuan, dan gali potensi Anda bersama kami. Informasi lengkap penerimaan murid baru tersedia di halaman SPMB.','Deskripsi blok ajakan','beranda',''),
  ('cta_blok_foto','','Foto siswa untuk blok ajakan','beranda','URL foto (unggah lewat Media, wajib izin siswa/orang tua). Kosong = ornamen.'),
  ('cta_blok_label','Daftar Sekarang','Teks tombol blok ajakan','beranda',''),
  -- SPMB / PPDB
  ('ppdb_open','false','Pendaftaran SPMB online dibuka (true/false)','spmb','Hanya true yang menerima pendaftaran online. Buka setelah jadwal resmi ditetapkan.'),
  ('ppdb_required_docs','','Berkas wajib SPMB (pisahkan dengan koma)','spmb','Kosong = tidak ada berkas wajib. Pilihan: Akta Kelahiran, Kartu Keluarga, Ijazah / Surat Keterangan Lulus, KTP Orang Tua/Wali, Pas Foto. Pendaftar tidak dapat mengirim bila jenis berkas wajib belum diunggah.'),
  ('ppdb_year','','Tahun ajaran SPMB','spmb','Contoh: 2027/2028.'),
  ('spmb_banner_enabled','ya','Kartu banner SPMB di beranda (ya/tidak)','spmb','Kartu tampil bila judul diisi dan tidak dinonaktifkan.'),
  ('spmb_banner_title','','Judul kartu SPMB beranda','spmb','Kosong = kartu disembunyikan.'),
  ('spmb_banner_subtitle','','Subjudul kartu SPMB','spmb',''),
  ('spmb_banner_year','','Tahun ajaran pada kartu SPMB','spmb','Contoh: 2027/2028.'),
  ('spmb_banner_image','','Gambar banner SPMB','spmb','URL gambar lebar lewat Media.'),
  ('spmb_banner_cta_label','','Teks tombol kartu SPMB','spmb','Bawaan: Lihat SPMB / PPDB.'),
  ('spmb_banner_cta_url','','URL tombol kartu SPMB','spmb','Bawaan: /spmb.'),
  ('spmb_advantages','[]','Keunggulan sekolah di halaman SPMB','spmb','JSON: [{"title":"...","description":"..."}].'),
  ('spmb_schedule','[]','Jadwal/tahapan SPMB','spmb','JSON: [{"stage":"...","date":"...","description":"..."}].'),
  ('spmb_requirements','[]','Persyaratan SPMB','spmb','JSON array string: ["...","..."].'),
  ('spmb_quota','[]','Kuota per jalur SPMB','spmb','JSON: [{"pathway":"Reguler","quota":288}].'),
  ('spmb_close_date','','Batas akhir pendaftaran','spmb','YYYY-MM-DD — memicu hitung mundur.'),
  ('spmb_brochure_url','','URL brosur SPMB (PDF)','spmb','Unggah lewat Media lalu tempel URL.'),
  ('spmb_whatsapp','','WhatsApp panitia SPMB','spmb','Format internasional tanpa +. Kosong = memakai WhatsApp sekolah.')
) v(key,value,label,group_name,description)
where not exists (select 1 from site_settings s where s.key = v.key);

-- ============================================================================
-- 3) NAVIGASI (menu utama) + KATEGORI BAWAAN
-- ============================================================================

create table if not exists navigation_menus (
  id bigint generated always as identity primary key,
  label text not null,
  url text not null,
  parent_id bigint references navigation_menus(id) on delete cascade,
  icon text,
  sort_order int not null default 0,
  target text not null default '_self',
  is_visible boolean not null default true,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

insert into navigation_menus (label,url,sort_order,is_system,is_visible)
select * from (values
  ('Beranda','/',1,true,true),
  ('Profil','/profil',2,true,true),
  ('Akademik','/akademik',3,true,true),
  ('Berita','/berita',4,true,true),
  ('Galeri','/galeri',5,true,true),
  ('Informasi','/informasi',6,true,true),
  ('Perpustakaan','/perpustakaan',7,true,true),
  ('SPMB','/spmb',8,true,true),
  ('Kontak','/kontak',9,true,true)
) v(label,url,sort_order,is_system,is_visible)
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id is null);

-- Kategori berita bawaan (dapat diubah/dihapus di Admin)
create table if not exists news_categories (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique,
  color text,
  created_at timestamptz not null default now()
);
insert into news_categories (name,slug,color)
select * from (values
  ('Berita Sekolah','berita-sekolah','#3BA7E0'),
  ('Prestasi','prestasi','#E8B923'),
  ('Kegiatan','kegiatan','#3BA7E0'),
  ('Pengumuman','pengumuman','#C8362D')
) v(name,slug,color)
where not exists (select 1 from news_categories c where c.slug = v.slug);

-- ============================================================================
-- 4) CMS: HALAMAN, BERITA, PENGUMUMAN, BANNER, AGENDA, LAYANAN, DOKUMEN, DST.
-- ============================================================================

create table if not exists pages (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  subtitle text,
  body text,
  cover_url text,
  meta_title text,
  meta_description text,
  is_published boolean not null default false,
  show_in_menu boolean not null default false,
  is_placeholder boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists news (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  excerpt text,
  body text,
  cover_url text,
  category_id bigint references news_categories(id) on delete set null,
  tags text,
  author_name text,
  editor_name text,
  source text,
  status text not null default 'draft' check (status in ('draft','review','approved','scheduled','published','archived')),
  published_at timestamptz,
  scheduled_at timestamptz,
  is_featured boolean not null default false,
  is_placeholder boolean not null default false,
  meta_title text,
  meta_description text,
  created_by text,
  views int not null default 0,
  likes int not null default 0,
  reading_time int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists news_status_pub_idx on news (status, published_at desc);

create table if not exists announcements (
  id bigint generated always as identity primary key,
  title text not null,
  body text,
  category text,
  priority text not null default 'normal',
  cta_label text,
  cta_url text,
  target_audience text not null default 'public',
  start_date timestamptz,
  end_date timestamptz,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  is_banner boolean not null default false,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists banners (
  id bigint generated always as identity primary key,
  title text not null,
  body text,
  display_type text not null default 'banner' check (display_type in ('banner','popup','ticker','alert','card','floating_banner')),
  category text,
  priority text not null default 'normal',
  image_url text,
  alt_text text,
  cta_label text,
  cta_url text,
  color text,
  device_target text not null default 'all' check (device_target in ('all','mobile','tablet','desktop')),
  page_target text not null default 'all',
  frequency text not null default 'session' check (frequency in ('session','day','always')),
  target_audience text not null default 'public',
  start_date timestamptz,
  end_date timestamptz,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists hero_slides (
  id bigint generated always as identity primary key,
  title text not null,
  subtitle text,
  image_url text,
  alt_text text,
  cta_label text,
  cta_url text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists videos (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  url text not null,
  platform text,
  thumbnail_url text,
  category text,
  duration text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists posters (
  id bigint generated always as identity primary key,
  title text not null,
  category text,
  description text,
  image_url text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists agendas (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  description text,
  category text,
  start_at timestamptz,
  end_at timestamptz,
  location text,
  organizer text,
  audience text,
  poster_url text,
  status text not null default 'draft',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agendas_start_idx on agendas (start_at);

create table if not exists faqs (
  id bigint generated always as identity primary key,
  question text not null,
  answer text not null,
  category text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists services (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique,
  description text,
  requirements text,
  flow text,
  duration text,
  cost text,
  contact text,
  icon text,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists documents (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  category text,
  file_url text not null,
  file_size text,
  file_type text,
  version text,
  download_count int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists links (
  id bigint generated always as identity primary key,
  label text not null,
  url text not null,
  category text,
  icon text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists livestreams (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  platform text,
  embed_url text,
  poster_url text,
  scheduled_at timestamptz,
  status text not null default 'draft',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public_information (
  id bigint generated always as identity primary key,
  title text not null,
  category text,
  description text,
  file_url text,
  year text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists content_revisions (
  id bigint generated always as identity primary key,
  resource text not null,
  resource_id bigint,
  title text,
  body text,
  snapshot jsonb,
  edited_by text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5) PROFIL SEKOLAH: GURU, FASILITAS, PROGRAM, PRESTASI, MITRA, ALUMNI
-- ============================================================================

create table if not exists teachers (
  id bigint generated always as identity primary key,
  full_name text not null,
  nip text,
  position text,
  subject text,
  category text,
  bio text,
  education text,
  email text,
  photo_url text,
  profile_id uuid,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists facilities (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  category text,
  image_url text,
  capacity text,
  condition text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists programs (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  category text,
  description text,
  coach text,
  schedule text,
  location text,
  image_url text,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists achievements (
  id bigint generated always as identity primary key,
  title text not null,
  level text,
  category text,
  date text,
  result text,
  participants text,
  description text,
  image_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists partners (
  id bigint generated always as identity primary key,
  name text not null,
  type text,
  description text,
  logo_url text,
  website_url text,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Alumni (fitur v5)
create table if not exists alumni (
  id bigint generated always as identity primary key,
  name text not null,
  graduation_year int,
  education_after text,
  occupation text,
  organization text,
  photo_url text,
  story text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists alumni_year_idx on alumni (graduation_year desc);

-- Barang hilang / ditemukan (fitur v5)
create table if not exists found_items (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  location text,
  photo_url text,
  status text not null default 'lost' check (status in ('lost','found','claimed','returned')),
  occurred_on date,
  contact_hint text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists found_items_status_idx on found_items (status);

-- ============================================================================
-- 6) MEDIA & GALERI
-- ============================================================================

create table if not exists media_files (
  id bigint generated always as identity primary key,
  file_name text not null,
  url text,
  path text,
  mime_type text,
  size_bytes bigint,
  folder text,
  alt_text text,
  caption text,
  category text,
  uploaded_by text,
  created_at timestamptz not null default now()
);

create table if not exists galleries (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  description text,
  category text,
  cover_url text,
  event_date text,
  location text,
  photographer text,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists gallery_items (
  id bigint generated always as identity primary key,
  gallery_id bigint not null references galleries(id) on delete cascade,
  media_url text not null,
  caption text,
  alt_text text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists gallery_items_gallery_idx on gallery_items (gallery_id, sort_order);

-- ============================================================================
-- 7) MADING (KARYA SISWA)
-- ============================================================================

create table if not exists work_categories (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique
);
insert into work_categories (name,slug)
select * from (values
  ('Puisi','puisi'),
  ('Cerpen','cerpen'),
  ('Esai','esai'),
  ('Lukisan','lukisan'),
  ('Fotografi','fotografi')
) v(name,slug)
where not exists (select 1 from work_categories w where w.slug = v.slug);

create table if not exists student_works (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  category_id bigint references work_categories(id) on delete set null,
  description text,
  content text,
  author_name text not null,
  author_class text not null,
  file_path text,
  file_url text,
  allow_publish boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','revision','rejected','published','archived')),
  moderator_notes text,
  published_at timestamptz,
  views int not null default 0,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_works_status_idx on student_works (status);

create table if not exists moderation_logs (
  id bigint generated always as identity primary key,
  work_id bigint not null references student_works(id) on delete cascade,
  action text not null,
  notes text,
  moderator_id uuid,
  moderator_email text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 8) LAYANAN PUBLIK: PENGADUAN, BUKU TAMU, PPID, KONTAK, SPMB, SURAT, SURVEI
-- ============================================================================

create table if not exists complaints (
  id bigint generated always as identity primary key,
  ticket_code text not null unique,
  category text not null default 'Umum',
  title text not null,
  description text not null,
  attachment_path text,
  reporter_name text,
  reporter_contact text,
  is_anonymous boolean not null default false,
  consent boolean not null default false,
  assigned_to text,
  internal_notes text,
  status text not null default 'received' check (status in ('received','in_progress','waiting_info','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists complaint_messages (
  id bigint generated always as identity primary key,
  complaint_id bigint not null references complaints(id) on delete cascade,
  sender text not null default 'pelapor',
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists complaint_messages_idx on complaint_messages (complaint_id, created_at);

create table if not exists guestbook_entries (
  id bigint generated always as identity primary key,
  name text not null,
  organization text,
  purpose text,
  message text not null,
  consent boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists contact_messages (
  id bigint generated always as identity primary key,
  name text not null,
  email text,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new','read','replied','archived')),
  created_at timestamptz not null default now()
);

create table if not exists information_requests (
  id bigint generated always as identity primary key,
  request_code text not null unique,
  applicant_name text not null,
  contact text not null,
  information_needed text not null,
  purpose text not null,
  response text,
  status text not null default 'received' check (status in ('received','in_progress','waiting_info','resolved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- SPMB / PPDB online — tabel inti yang sebelumnya hilang (penyebab error 42P01)
create table if not exists ppdb_registrations (
  id bigint generated always as identity primary key,
  registration_no text not null unique,
  full_name text not null,
  nisn text,
  gender text,
  birth_place text,
  birth_date text,
  school_origin text,
  parent_name text,
  parent_phone text,
  address text,
  pathway text not null default 'Reguler',
  source_info text,
  notes text,
  status text not null default 'submitted' check (status in ('draft','submitted','review','needs_correction','accepted','rejected','waitlisted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ppdb_status_idx on ppdb_registrations (status);

create table if not exists ppdb_documents (
  id bigint generated always as identity primary key,
  registration_id bigint not null references ppdb_registrations(id) on delete cascade,
  doc_type text,
  file_path text not null,
  file_name text,
  created_at timestamptz not null default now()
);
create index if not exists ppdb_documents_idx on ppdb_documents (registration_id);

create table if not exists letter_requests (
  id bigint generated always as identity primary key,
  request_code text not null unique,
  applicant_name text not null,
  contact text not null,
  letter_type text not null,
  purpose text,
  notes text,
  result_url text,
  status text not null default 'submitted' check (status in ('submitted','processing','ready','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists satisfaction_surveys (
  id bigint generated always as identity primary key,
  service_type text,
  ticket_code text,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- Ulasan pengunjung (ulasan.sql — kini termasuk di setup lengkap)
create table if not exists reviews (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 60),
  rating int not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 5 and 800),
  ip_hash text not null unique,
  edit_token uuid not null default gen_random_uuid(),
  is_verified boolean not null default false,
  reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 9) PERPUSTAKAAN
-- ============================================================================

create table if not exists book_categories (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique
);

create table if not exists books (
  id bigint generated always as identity primary key,
  title text not null,
  author text,
  publisher text,
  year text,
  isbn text,
  category_id bigint references book_categories(id) on delete set null,
  cover_url text,
  language text,
  summary text,
  shelf text,
  inventory_code text,
  total_copies int not null default 1,
  available_copies int not null default 1,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists book_digital (
  id bigint generated always as identity primary key,
  book_id bigint not null references books(id) on delete cascade,
  label text not null,
  file_url text not null,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists loans (
  id bigint generated always as identity primary key,
  book_id bigint not null references books(id) on delete cascade,
  borrower_id uuid,
  borrower_name text,
  borrowed_at timestamptz not null default now(),
  due_at timestamptz,
  returned_at timestamptz,
  status text not null default 'borrowed' check (status in ('borrowed','returned','overdue')),
  notes text,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists loans_status_idx on loans (status);

create table if not exists reservations (
  id bigint generated always as identity primary key,
  book_id bigint not null references books(id) on delete cascade,
  borrower_id uuid,
  borrower_name text,
  status text not null default 'pending' check (status in ('pending','ready','fulfilled','cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 10) AKADEMIK
-- ============================================================================

create table if not exists academic_years (
  id bigint generated always as identity primary key,
  name text not null,
  start_date text,
  end_date text,
  is_active boolean not null default false
);

create table if not exists classes (
  id bigint generated always as identity primary key,
  name text not null,
  grade text,
  academic_year_id bigint references academic_years(id) on delete set null,
  homeroom_teacher_id uuid,
  homeroom_teacher_name text,
  capacity int,
  created_at timestamptz not null default now()
);

create table if not exists subjects (
  id bigint generated always as identity primary key,
  name text not null,
  code text,
  category text
);

create table if not exists schedules (
  id bigint generated always as identity primary key,
  class_id bigint not null references classes(id) on delete cascade,
  subject_id bigint not null references subjects(id) on delete cascade,
  teacher_id uuid,
  teacher_name text,
  day text not null,
  start_time text not null,
  end_time text not null,
  room text,
  created_at timestamptz not null default now()
);

create table if not exists students (
  id bigint generated always as identity primary key,
  user_id uuid,
  nis text,
  nisn text,
  full_name text not null,
  gender text,
  class_id bigint references classes(id) on delete set null,
  guardian_name text,
  guardian_phone text,
  status text not null default 'aktif',
  created_at timestamptz not null default now()
);
create index if not exists students_user_idx on students (user_id);
create index if not exists students_class_idx on students (class_id);

create table if not exists guardian_students (
  id bigint generated always as identity primary key,
  guardian_user_id uuid not null,
  student_id bigint not null references students(id) on delete cascade,
  relation text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists attendance (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  class_id bigint not null references classes(id) on delete cascade,
  date date not null,
  status text not null default 'hadir' check (status in ('hadir','izin','sakit','alpa','terlambat')),
  note text,
  recorded_by text,
  created_at timestamptz not null default now()
);
create index if not exists attendance_class_date_idx on attendance (class_id, date desc);
create index if not exists attendance_student_idx on attendance (student_id);

create table if not exists teaching_journals (
  id bigint generated always as identity primary key,
  teacher_id uuid not null,
  teacher_name text,
  class_id bigint references classes(id) on delete set null,
  subject_id bigint references subjects(id) on delete set null,
  date date not null,
  topic text not null,
  activity text,
  notes text,
  attachment_url text,
  created_at timestamptz not null default now()
);

create table if not exists learning_materials (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  class_id bigint references classes(id) on delete cascade,
  subject_id bigint references subjects(id) on delete set null,
  teacher_id uuid,
  teacher_name text,
  file_url text,
  link_url text,
  video_url text,
  visibility text not null default 'class',
  created_at timestamptz not null default now()
);

create table if not exists assignments (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  class_id bigint not null references classes(id) on delete cascade,
  subject_id bigint references subjects(id) on delete set null,
  teacher_id uuid,
  teacher_name text,
  due_at timestamptz,
  attachment_url text,
  max_score int not null default 100,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists submissions (
  id bigint generated always as identity primary key,
  assignment_id bigint not null references assignments(id) on delete cascade,
  student_id bigint not null references students(id) on delete cascade,
  student_name text,
  content text,
  file_url text,
  submitted_at timestamptz,
  status text not null default 'draft',
  score numeric,
  feedback text,
  graded_by text,
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

create table if not exists grades (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  subject_id bigint not null references subjects(id) on delete cascade,
  semester text,
  component text not null default 'Penilaian',
  score numeric not null check (score >= 0 and score <= 100),
  weight numeric not null default 100,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists grades_student_idx on grades (student_id);

create table if not exists permission_requests (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  submitted_by uuid not null,
  submitted_role text not null default 'siswa',
  type text not null default 'izin' check (type in ('izin','sakit')),
  start_date date not null,
  end_date date,
  reason text not null,
  attachment_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists student_points (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  type text not null default 'prestasi' check (type in ('prestasi','pelanggaran')),
  title text not null,
  points int not null default 1,
  date text,
  note text,
  recorded_by text,
  created_at timestamptz not null default now()
);

create table if not exists portal_messages (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  sender_id uuid not null,
  sender_name text,
  sender_role text not null default 'orang_tua',
  subject text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 11) OSIS
-- ============================================================================

create table if not exists osis_candidates (
  id bigint generated always as identity primary key,
  name text not null,
  class_name text,
  serial_no int not null default 0,
  photo_url text,
  vision text,
  mission text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists osis_officials (
  id bigint generated always as identity primary key,
  position text not null,
  name text not null,
  class_name text,
  photo_url text,
  period text,
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 12) OPERASIONAL: SURAT, RAPAT, INVENTARIS, PEMINJAMAN FASILITAS
-- ============================================================================

create table if not exists incoming_letters (
  id bigint generated always as identity primary key,
  letter_no text,
  received_date text,
  sender text,
  subject text not null,
  category text,
  file_url text,
  disposition text,
  status text not null default 'received' check (status in ('received','in_progress','resolved','archived')),
  created_at timestamptz not null default now()
);

create table if not exists outgoing_letters (
  id bigint generated always as identity primary key,
  letter_no text,
  date text,
  recipient text,
  subject text not null,
  body text,
  signer text,
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived')),
  file_url text,
  created_at timestamptz not null default now()
);

create table if not exists meetings (
  id bigint generated always as identity primary key,
  title text not null,
  date text,
  agenda text,
  attendees text,
  minutes text,
  decisions text,
  follow_up text,
  file_url text,
  created_at timestamptz not null default now()
);

create table if not exists assets (
  id bigint generated always as identity primary key,
  name text not null,
  code text,
  category text,
  location text,
  condition text,
  acquired_date text,
  responsible_person text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists facility_bookings (
  id bigint generated always as identity primary key,
  facility_name text not null,
  requester text not null,
  purpose text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 13) SISTEM: NOTIFIKASI, ANALYTICS, STATUS MODUL
-- ============================================================================

create table if not exists notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  title text not null,
  message text not null,
  type text not null default 'info',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists analytics_events (
  id bigint generated always as identity primary key,
  event_type text not null,
  path text,
  referrer text,
  session_id text,
  device text,
  browser text,
  os text,
  screen_class text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  search_term text,
  meta jsonb,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists analytics_events_created_idx on analytics_events (created_at desc);
create index if not exists analytics_events_type_idx on analytics_events (event_type, created_at desc);
create index if not exists analytics_events_session_idx on analytics_events (session_id);

create table if not exists analytics_daily (
  id bigint generated always as identity primary key,
  date date not null,
  page_views int not null default 0,
  sessions int not null default 0,
  unique_visitors int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists analytics_daily_date_idx on analytics_daily (date);

create table if not exists module_status (
  id bigint generated always as identity primary key,
  module_key text,
  name text not null,
  status text not null default 'Planned',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 14) SEED MATRIKS IZIN (role_permissions)
-- ============================================================================
-- super_admin tidak di-seed: kodenya selalu berarti '*' (semua izin).

insert into role_permissions (role, permission)
select r.role, r.perm
from (values
  ('admin','dashboard.view'),('admin','analytics.view'),('admin','pages.manage'),('admin','pages.publish'),
  ('admin','news.manage'),('admin','news.publish'),('admin','announcements.manage'),('admin','agendas.manage'),
  ('admin','galleries.manage'),('admin','documents.manage'),('admin','links.manage'),('admin','faqs.manage'),
  ('admin','services.manage'),('admin','navigation.manage'),('admin','profile.manage'),('admin','media.manage'),
  ('admin','services_queue.manage'),('admin','admissions.manage'),('admin','settings.manage'),
  ('kepala_sekolah','dashboard.view'),('kepala_sekolah','analytics.view'),('kepala_sekolah','news.approve'),
  ('kepala_sekolah','pages.publish'),('kepala_sekolah','audit.view'),
  ('wakasek','dashboard.view'),('wakasek','analytics.view'),('wakasek','academics.manage'),
  ('wakasek','news.manage'),('wakasek','agendas.manage'),('wakasek','profile.manage'),
  ('operator','dashboard.view'),('operator','admissions.manage'),('operator','services_queue.manage'),
  ('operator','library.manage'),('operator','operations.manage'),('operator','academics.manage'),
  ('operator','profile.manage'),('operator','media.manage'),('operator','documents.manage'),
  ('editor','dashboard.view'),('editor','news.manage'),('editor','pages.manage'),('editor','galleries.manage'),
  ('editor','media.manage'),('editor','documents.manage'),('editor','links.manage'),('editor','faqs.manage'),
  ('editor','services.manage'),('editor','services_queue.manage'),
  ('guru','dashboard.view'),('guru','portal.use'),
  ('tendik','dashboard.view'),('tendik','portal.use'),('tendik','operations.manage'),
  ('pustakawan','dashboard.view'),('pustakawan','portal.use'),('pustakawan','library.manage'),
  ('ppid','dashboard.view'),('ppid','portal.use'),('ppid','services_queue.manage'),
  ('siswa','portal.use'),
  ('orang_tua','portal.use')
) as r(role, perm)
where not exists (
  select 1 from role_permissions rp where rp.role = r.role and rp.permission = r.perm
);

-- ============================================================================
-- 15) SEED STATUS MODUL (Admin → Status Modul)
-- ============================================================================

insert into module_status (module_key, name, status, notes)
select * from (values
  ('website_publik','Website publik','Ready for UAT','Semua halaman membaca data nyata.'),
  ('cms','CMS & konten halaman','Ready for UAT','CRUD, alur status, riwayat versi, audit, editor HTML.'),
  ('announcement_center','Pengumuman (popup/banner/ticker/alert/kartu)','Ready for UAT','Target perangkat/halaman, jadwal, warna, frekuensi, dismiss.'),
  ('media_storage','Media manager & storage','Ready for UAT','Validasi MIME/magic bytes, maks 3 MB, signed URL, cek pemakaian.'),
  ('admin_center','Admin Control Center','Ready for UAT','Dashboard, analytics, pengguna, role, pengaturan, audit, modul.'),
  ('auth_email','Autentikasi email/kata sandi','Ready for UAT','Akun dibuat admin; tanpa registrasi mandiri.'),
  ('google_oauth','Google OAuth','Awaiting configuration','Perlu authorized domain, redirect URL, consent screen.'),
  ('rls','Row Level Security','Ready for UAT','Konten publik terbit dapat dibaca; tabel sensitif default-deny.'),
  ('analytics','Analytics pengunjung','Ready for UAT','Event nyata, agregat harian WITA, tanpa PII.'),
  ('portal_siswa','Portal siswa / orang tua','Disabled','Disembunyikan sejak 3.0.0; akun & data tetap tersimpan.'),
  ('portal_staf','Portal guru/tendik','Ready for UAT','Absensi, jurnal, materi, tugas, nilai, izin, poin, pesan.'),
  ('akademik','Modul akademik','Ready for UAT','Master data via admin; transaksi via portal guru.'),
  ('rapor','Rapor digital & PDF','Awaiting configuration','Format & rumus rapor resmi belum ditetapkan sekolah.'),
  ('perpustakaan','Perpustakaan & sirkulasi','Ready for UAT','Denda belum aktif (kebijakan sekolah).'),
  ('buku_digital','Buku digital (baca digital)','Awaiting configuration','Tabel siap; menunggu berkas PDF sekolah.'),
  ('mading','Mading & moderasi','Ready for UAT','Berkas privat dipindah ke publik saat karya terbit.'),
  ('layanan','Pengaduan, buku tamu, PPID, kontak, surat, survei','Ready for UAT','Tiket unik, pelacakan aman, rate limit.'),
  ('spmb','SPMB/PPDB online','Awaiting configuration','Pendaftaran tertutup (ppdb_open=false) sampai jadwal resmi.'),
  ('operasional','Operasional (surat, rapat, inventaris, fasilitas)','Ready for UAT','Surat masuk/keluar, rapat, aset, peminjaman fasilitas.'),
  ('osis','OSIS (tanpa voting)','Ready for UAT','Penetapan ketua oleh admin; data calon tetap.'),
  ('alumni','Alumni','Ready for UAT','Tabel + admin + halaman siap; data menunggu sekolah.'),
  ('barang_hilang','Barang hilang / ditemukan','Ready for UAT','Tabel + admin + halaman siap; laporan via petugas.'),
  ('statistik_footer','Statistik footer (hari ini/total/online)','Ready for UAT','Endpoint publik /api/stats, angka analytics nyata.'),
  ('facebook_card','Kartu Facebook (plugin resmi)','Awaiting configuration','Isi fb_page_url lalu nyalakan fb_plugin_aktif.'),
  ('whatsapp','Tombol WhatsApp melayang','Awaiting configuration','Isi nomor lalu nyalakan whatsapp_aktif.'),
  ('email','Email transaksional','Awaiting configuration','Perlu SMTP/penyedia email di Supabase.'),
  ('backup','Backup & ekspor CSV','Ready for UAT','13 modul; backup penuh tetap prosedur Supabase.'),
  ('backup_terjadwal','Backup terjadwal','Awaiting configuration','Mengikuti paket Supabase.'),
  ('pwa','PWA (aplikasi terpasang)','Ready for UAT','Manifest + service worker konservatif; ikon PNG resmi menunggu sekolah.'),
  ('seo','SEO teknis','Ready for UAT','Sitemap, metadata, JSON-LD, Open Graph.'),
  ('pencarian','Pencarian global','Ready for UAT','Berita, halaman, pengumuman, agenda, dokumen, buku, layanan, mading.'),
  ('impor_csv','Impor CSV','Ready for UAT','Guru, buku, siswa, aset, tautan, kategori; maks 500 baris.'),
  ('mode_gelap','Mode gelap','Ready for UAT','Tombol di footer; preferensi tersimpan di peramban.'),
  ('kontras','Kontras tinggi','Ready for UAT','Tombol di footer; preferensi tersimpan di peramban.'),
  ('logo','Logo resmi sekolah','Ready for UAT','logo_url dapat diperbarui admin; PNG HD transparan menunggu sekolah.'),
  ('virtual_tour','Virtual tour 360°','Awaiting configuration','Perlu foto panorama resmi.'),
  ('bank_soal','Bank soal & ujian online','Planned','Belum dikerjakan.'),
  ('twofa','2FA','Planned','Dapat via Supabase MFA.'),
  ('firebase','Firebase Auth','Disabled','Tidak dipakai; Supabase Auth kanonis.')
) v(module_key,name,status,notes)
where not exists (select 1 from module_status m where m.name = v.name);

-- ============================================================================
-- 16) ROW LEVEL SECURITY (RLS)
-- ============================================================================
-- Prinsip (sesuai docs/ARCHITECTURE.md):
--  a) Semua tabel: RLS aktif. Tanpa policy = default deny untuk anon/authenticated;
--     API server (service role) tetap bisa penuh.
--  b) Tabel konten publik: policy SELECT hanya baris terbit.
--  c) Tabel milik pengguna: policy SELECT barisnya sendiri (authenticated).

alter table profiles            enable row level security;
alter table user_roles          enable row level security;
alter table role_permissions    enable row level security;
alter table audit_logs          enable row level security;
alter table site_settings       enable row level security;
alter table navigation_menus    enable row level security;
alter table news_categories     enable row level security;
alter table news                enable row level security;
alter table announcements       enable row level security;
alter table banners             enable row level security;
alter table hero_slides         enable row level security;
alter table videos              enable row level security;
alter table posters             enable row level security;
alter table agendas             enable row level security;
alter table faqs                enable row level security;
alter table services            enable row level security;
alter table documents           enable row level security;
alter table links               enable row level security;
alter table livestreams         enable row level security;
alter table public_information  enable row level security;
alter table pages               enable row level security;
alter table content_revisions   enable row level security;
alter table teachers            enable row level security;
alter table facilities          enable row level security;
alter table programs            enable row level security;
alter table achievements        enable row level security;
alter table partners            enable row level security;
alter table alumni              enable row level security;
alter table found_items         enable row level security;
alter table media_files         enable row level security;
alter table galleries           enable row level security;
alter table gallery_items       enable row level security;
alter table work_categories     enable row level security;
alter table student_works       enable row level security;
alter table moderation_logs     enable row level security;
alter table complaints          enable row level security;
alter table complaint_messages  enable row level security;
alter table guestbook_entries   enable row level security;
alter table contact_messages    enable row level security;
alter table information_requests enable row level security;
alter table ppdb_registrations  enable row level security;
alter table ppdb_documents      enable row level security;
alter table letter_requests     enable row level security;
alter table satisfaction_surveys enable row level security;
alter table reviews             enable row level security;
alter table book_categories     enable row level security;
alter table books               enable row level security;
alter table book_digital        enable row level security;
alter table loans               enable row level security;
alter table reservations        enable row level security;
alter table academic_years      enable row level security;
alter table classes             enable row level security;
alter table subjects            enable row level security;
alter table schedules           enable row level security;
alter table students            enable row level security;
alter table guardian_students   enable row level security;
alter table attendance          enable row level security;
alter table teaching_journals   enable row level security;
alter table learning_materials  enable row level security;
alter table assignments         enable row level security;
alter table submissions         enable row level security;
alter table grades              enable row level security;
alter table permission_requests enable row level security;
alter table student_points      enable row level security;
alter table portal_messages     enable row level security;
alter table osis_candidates     enable row level security;
alter table osis_officials      enable row level security;
alter table incoming_letters    enable row level security;
alter table outgoing_letters    enable row level security;
alter table meetings            enable row level security;
alter table assets              enable row level security;
alter table facility_bookings   enable row level security;
alter table notifications       enable row level security;
alter table analytics_events    enable row level security;
alter table analytics_daily     enable row level security;
alter table module_status       enable row level security;

-- ---- (b) Konten publik: SELECT baris terbit untuk anon + authenticated ----
do $$
declare t text;
begin
  -- Tabel dengan is_published
  for t in select unnest(array[
    'pages','hero_slides','videos','posters','agendas','faqs','services','documents',
    'links','livestreams','public_information','teachers','facilities','programs',
    'achievements','partners','alumni','found_items','galleries','osis_candidates','osis_officials','books'
  ])
  loop
    execute format($f$
      drop policy if exists "public read published" on %I;
      create policy "public read published" on %I for select to anon, authenticated using (is_published = true);
    $f$, t, t);
  end loop;

  -- Tabel dengan status = published
  for t in select unnest(array['news','announcements','student_works'])
  loop
    execute format($f$
      drop policy if exists "public read published" on %I;
      create policy "public read published" on %I for select to anon, authenticated using (status = 'published');
    $f$, t, t);
  end loop;

  -- Banner: published + aktif
  execute $f$
    drop policy if exists "public read published" on banners;
    create policy "public read published" on banners for select to anon, authenticated
    using (status = 'published' and is_active = true);
  $f$;

  -- Kategori/katalog: semua baris boleh dibaca publik
  for t in select unnest(array['news_categories','work_categories','book_categories'])
  loop
    execute format($f$
      drop policy if exists "public read all" on %I;
      create policy "public read all" on %I for select to anon, authenticated using (true);
    $f$, t, t);
  end loop;

  -- Item galeri: ikut galeri terbit
  execute $f$
    drop policy if exists "public read items of published gallery" on gallery_items;
    create policy "public read items of published gallery" on gallery_items for select to anon, authenticated
    using (exists (select 1 from galleries g where g.id = gallery_items.gallery_id and g.is_published = true));
  $f$;

  -- Buku digital: bagian publik saja
  execute $f$
    drop policy if exists "public read public digital books" on book_digital;
    create policy "public read public digital books" on book_digital for select to anon, authenticated
    using (is_public = true and exists (select 1 from books b where b.id = book_digital.book_id and b.is_published = true));
  $f$;

  -- Menu navigasi: hanya menu tampil
  execute $f$
    drop policy if exists "public read visible menus" on navigation_menus;
    create policy "public read visible menus" on navigation_menus for select to anon, authenticated
    using (is_visible = true);
  $f$;
end $$;

-- ---- (c) Tabel milik pengguna: SELECT baris sendiri -----------------------
do $$
begin
  execute $f$
    drop policy if exists "own profile read" on profiles;
    create policy "own profile read" on profiles for select to authenticated using (id = auth.uid());
  $f$;
  execute $f$
    drop policy if exists "own notifications" on notifications;
    create policy "own notifications" on notifications for select to authenticated using (user_id = auth.uid());
  $f$;
  execute $f$
    drop policy if exists "own student record" on students;
    create policy "own student record" on students for select to authenticated using (user_id = auth.uid());
  $f$;
  execute $f$
    drop policy if exists "own guardian links" on guardian_students;
    create policy "own guardian links" on guardian_students for select to authenticated using (guardian_user_id = auth.uid());
  $f$;
  execute $f$
    drop policy if exists "own attendance" on attendance;
    create policy "own attendance" on attendance for select to authenticated
    using (exists (select 1 from students s where s.id = attendance.student_id and s.user_id = auth.uid()));
  $f$;
  execute $f$
    drop policy if exists "own submissions" on submissions;
    create policy "own submissions" on submissions for select to authenticated
    using (exists (select 1 from students s where s.id = submissions.student_id and s.user_id = auth.uid()));
  $f$;
  execute $f$
    drop policy if exists "own grades" on grades;
    create policy "own grades" on grades for select to authenticated
    using (exists (select 1 from students s where s.id = grades.student_id and s.user_id = auth.uid()));
  $f$;
  execute $f$
    drop policy if exists "own loans" on loans;
    create policy "own loans" on loans for select to authenticated using (borrower_id = auth.uid());
  $f$;
  execute $f$
    drop policy if exists "own reservations" on reservations;
    create policy "own reservations" on reservations for select to authenticated using (borrower_id = auth.uid());
  $f$;
end $$;

-- ============================================================================
-- 17) STORAGE BUCKETS
-- ============================================================================
-- Bucket yang dipakai api/upload.js. Bucket publik = URL publik bisa dibuat;
-- private-attachments hanya lewat signed URL dari API (pengaduan, SPMB, mading).
-- Jika bucket sudah dibuat lewat Dashboard, perintah ini melewatinya (idempotent).

insert into storage.buckets (id, name, public)
values
  ('public-school-assets','public-school-assets', true),
  ('public-news-media','public-news-media', true),
  ('public-documents','public-documents', true),
  ('private-attachments','private-attachments', false)
on conflict (id) do nothing;

-- ============================================================================
-- 18) FITUR v6 (ULASAN, LATAR HERO, MENU LENGKAP, AKUN DEMO)
-- ============================================================================
-- Bagian ini sama dengan migrasi_v6.sql. Disertakan di sini agar instalasi
-- baru tidak perlu menjalankan file terpisah.
-- ============================================================================
-- MIGRASI v6 — Website SMP Negeri 1 Amlapura (fitur ulasan, latar hero, menu)
-- ============================================================================
-- Jalankan di Supabase SQL Editor setelah setup_lengkap.sql.
-- IDEMPOTENT: aman dijalankan berulang, tidak menghapus data.
-- Isi:
--   1) reviews.is_verified (centang biru dari admin)
--   2) Pengaturan latar hero (foto, opasitas, ornamen candi)
--   3) Menu & submenu lengkap (Profil, Akademik, Warga Sekolah, Informasi, dll.)
--   4) Akun demo (super admin, editor, guru, siswa, wali) — WAJIB dihapus
--      sebelum produksi. Jangan gunakan di sekolah nyata tanpa mengganti sandi.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1) Ulasan: centang biru verifikasi dari admin
alter table reviews add column if not exists is_verified boolean not null default false;
create index if not exists reviews_created_idx on reviews (created_at desc);
create index if not exists reviews_rating_idx on reviews (rating);

-- 2) Pengaturan latar hero beranda
insert into site_settings (key, value, label, group_name, description)
select * from (values
  ('hero_bg_image','','Foto latar hero beranda','beranda','URL foto latar penuh di belakang hero. Kosong = gradien + ornamen.'),
  ('hero_bg_opacity','35','Opasitas latar hero (0-100)','beranda','0 = tidak terlihat, 100 = penuh. Berlaku untuk foto latar dan watermark logo.'),
  ('hero_ornamen_opacity','55','Opasitas garis candi (0-100)','beranda','0 = tanpa garis, 100 = penuh.')
) v(key,value,label,group_name,description)
where not exists (select 1 from site_settings s where s.key = v.key);

-- 3) Menu: ikon untuk menu induk (agar tidak ada "bola" kosong di mobile)
update navigation_menus set icon = v.icon
from (values
  ('/','home'),
  ('/profil','building'),
  ('/akademik','graduation-cap'),
  ('/warga-sekolah','users'),
  ('/berita','newspaper'),
  ('/galeri','image'),
  ('/informasi','info'),
  ('/perpustakaan','library'),
  ('/mading','pen-tool'),
  ('/spmb','clipboard-list'),
  ('/kontak','mail')
) as v(url, icon)
where navigation_menus.url = v.url
  and navigation_menus.parent_id is null
  and (navigation_menus.icon is null or navigation_menus.icon = '');

-- Menu induk baru yang belum ada (Warga Sekolah & Mading)
insert into navigation_menus (label, url, sort_order, icon, is_system, is_visible)
select * from (values
  ('Warga Sekolah','/warga-sekolah',4,'users',true,true),
  ('Mading','/mading',9,'pen-tool',true,true)
) v(label,url,sort_order,icon,is_system,is_visible)
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id is null);

-- Rapikan urutan menu induk agar sama dengan referensi
update navigation_menus set sort_order = v.sort_order, icon = v.icon
from (values
  ('/',1,'home'),
  ('/profil',2,'building'),
  ('/akademik',3,'graduation-cap'),
  ('/warga-sekolah',4,'users'),
  ('/berita',5,'newspaper'),
  ('/galeri',6,'image'),
  ('/informasi',7,'info'),
  ('/perpustakaan',8,'library'),
  ('/mading',9,'pen-tool'),
  ('/spmb',10,'clipboard-list'),
  ('/kontak',11,'mail')
) as v(url,sort_order,icon)
where navigation_menus.url = v.url
  and navigation_menus.parent_id is null
  and navigation_menus.is_system = true;

-- 3b) Submenu lengkap. Parent dicari berdasarkan URL menu induk.
--     Profil
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Profil Sekolah','/profil','building',1),
  ('Visi & Misi','/halaman/visi-misi','target',2),
  ('Sambutan Kepala Sekolah','/halaman/sambutan-kepala-sekolah','quote',3),
  ('Guru & Tendik','/warga-sekolah','users',4),
  ('Fasilitas','/profil#fasilitas','school',5),
  ('Prestasi','/akademik#prestasi','trophy',6)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/profil' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Akademik
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Kurikulum','/halaman/kurikulum','book-open',1),
  ('Program Unggulan','/akademik#program','trophy',2),
  ('Ekstrakurikuler','/akademik#program','sparkles',3),
  ('Agenda & Kalender','/akademik#agenda','calendar-days',4),
  ('Prestasi','/akademik#prestasi','medal',5)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/akademik' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Warga Sekolah
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Guru & Tendik','/warga-sekolah','users',1),
  ('Alumni','/alumni','user-round',2),
  ('OSIS','/osis','flag',3),
  ('Mading Digital','/mading','pen-tool',4)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/warga-sekolah' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Berita
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Berita Terbaru','/berita','newspaper',1),
  ('Pengumuman','/informasi/pengumuman','megaphone',2),
  ('Agenda Terdekat','/akademik#agenda','calendar-days',3)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/berita' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Galeri
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Album Foto','/galeri','image',1),
  ('Galeri Video','/galeri#video','video',2),
  ('Poster Kampanye','/#posters','image-plus',3)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/galeri' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Informasi (submenu sesuai referensi)
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Pengaduan','/informasi/pengaduan','message-square-warning',1),
  ('Pengumuman','/informasi/pengumuman','megaphone',2),
  ('Pengumuman Kelulusan','/informasi/pengumuman?kategori=kelulusan','graduation-cap',3),
  ('Download Center','/informasi/download','download',4),
  ('Tautan Penting','/informasi/tautan','link',5),
  ('Pelayanan','/informasi/layanan','concierge-bell',6),
  ('FAQ','/informasi/faq','help-circle',7),
  ('Buku Tamu','/informasi/buku-tamu','book-user',8),
  ('PPID','/informasi/ppid','file-search',9),
  ('Live Streaming','/informasi/live','radio',10)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/informasi' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Perpustakaan
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Katalog Buku','/perpustakaan','library',1),
  ('Buku Digital','/perpustakaan?digital=1','book-open',2)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/perpustakaan' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     Mading
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Mading Digital','/mading','pen-tool',1),
  ('Kirim Karya','/mading/kirim','upload',2)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/mading' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

--     SPMB
insert into navigation_menus (label, url, parent_id, icon, sort_order, is_system, is_visible)
select v.label, v.url, p.id, v.icon, v.sort_order, true, true
from (values
  ('Informasi SPMB','/spmb','clipboard-list',1),
  ('Formulir Pendaftaran','/spmb#daftar','file-text',2),
  ('Pengumuman SPMB','/informasi/pengumuman?kategori=spmb','megaphone',3)
) as v(label,url,icon,sort_order)
join navigation_menus p on p.url = '/spmb' and p.parent_id is null
where not exists (select 1 from navigation_menus m where m.url = v.url and m.parent_id = p.id);

-- 4) Akun demo (WAJIB dihapus/dinonaktifkan sebelum produksi)
--    Kata sandi disimpan sebagai hash bcrypt, email langsung terkonfirmasi.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
       v.email, crypt(v.password, gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('superadmin@demo.amlapura.sch.id','Admin123!'),
  ('editor@demo.amlapura.sch.id','Editor123!'),
  ('guru@demo.amlapura.sch.id','Guru123!'),
  ('siswa@demo.amlapura.sch.id','Siswa123!'),
  ('wali@demo.amlapura.sch.id','Wali123!')
) as v(email, password)
where not exists (select 1 from auth.users u where u.email = v.email);

insert into profiles (id, email, full_name, role, is_active)
select u.id, u.email, v.full_name, v.role, true
from auth.users u
join (values
  ('superadmin@demo.amlapura.sch.id','Super Admin Demo','super_admin'),
  ('editor@demo.amlapura.sch.id','Editor Demo','editor'),
  ('guru@demo.amlapura.sch.id','Guru Demo','guru'),
  ('siswa@demo.amlapura.sch.id','Siswa Demo','siswa'),
  ('wali@demo.amlapura.sch.id','Wali Demo','orang_tua')
) as v(email, full_name, role) on u.email = v.email
where not exists (select 1 from profiles p where p.id = u.id);

insert into user_roles (user_id, role)
select u.id, v.role
from auth.users u
join (values
  ('superadmin@demo.amlapura.sch.id','super_admin'),
  ('editor@demo.amlapura.sch.id','editor'),
  ('guru@demo.amlapura.sch.id','guru'),
  ('siswa@demo.amlapura.sch.id','siswa'),
  ('wali@demo.amlapura.sch.id','orang_tua')
) as v(email, role) on u.email = v.email
where not exists (select 1 from user_roles ur where ur.user_id = u.id and ur.role = v.role);

-- ============================================================================
-- SELESAI — migrasi v6.
-- Akun demo: superadmin@demo.amlapura.sch.id / Admin123!
-- Hapus akun demo sebelum produksi (lihat README bagian "Akun demo").
-- ============================================================================

-- ============================================================================
-- 19) HALAMAN CMS PLACEHOLDER (tautan menu baru)
-- ============================================================================
-- ============================================================================
-- HALAMAN CMS PLACEHOLDER — mencegah tautan 404 pada menu/submenu baru.
-- Jalankan setelah setup_lengkap.sql / migrasi_v6.sql. IDEMPOTENT: halaman yang
-- sudah dibuat admin tidak akan ditimpa. Isi sengaja kosong/placeholder dan
-- diberi is_placeholder = true (tampil "menunggu konfirmasi sekolah").
-- ============================================================================

insert into pages (slug, title, subtitle, body, is_published, show_in_menu, is_placeholder, sort_order)
select * from (values
  ('sambutan-kepala-sekolah', 'Sambutan Kepala Sekolah', 'Sambutan resmi kepala sekolah',
   '<p>Konten halaman ini menunggu konfirmasi sekolah. Admin dapat mengisi sambutan resmi melalui Admin Control Center.</p>',
   true, false, true, 10),
  ('visi-misi', 'Visi & Misi', 'Visi dan misi SMP Negeri 1 Amlapura',
   '<p>Visi dan misi resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 20),
  ('kurikulum', 'Kurikulum', 'Kurikulum dan program pembelajaran',
   '<p>Informasi kurikulum resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 30),
  ('kebiasaan-anak-indonesia-hebat', '7 Kebiasaan Anak Indonesia Hebat', 'Gerakan pembiasaan harian peserta didik',
   '<p>Informasi program pembiasaan akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 40),
  ('kemitraan', 'Kemitraan', 'Mitra dan kerja sama sekolah',
   '<p>Daftar mitra resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 50),
  ('kebijakan-privasi', 'Kebijakan Privasi', 'Kebijakan privasi situs sekolah',
   '<p>Kebijakan privasi resmi akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 60),
  ('tentang-website', 'Tentang Website', 'Tentang situs resmi sekolah',
   '<p>Informasi tentang website resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 70)
) v(slug, title, subtitle, body, is_published, show_in_menu, is_placeholder, sort_order)
where not exists (select 1 from pages p where p.slug = v.slug);

-- ============================================================================
-- SELESAI.
-- Langkah berikutnya (di aplikasi, bukan di sini):
--  1) Masuk admin: superadmin@demo.amlapura.sch.id / Admin123!
--     (akun demo dibuat di bagian 18 di atas; WAJIB diganti/dihapus sebelum produksi).
--     Bila akun belum ada, jalankan supabase/akun_admin.sql.
--  2) Isi konten & data sekolah via Admin (Berita, Halaman, Guru, dst).
--  3) Isi Pengaturan Situs (alamat, kontak, SPMB) lalu terbitkan konten.
--  4) Atur latar hero, section beranda, dan ulasan di Admin → Beranda / Ulasan.
-- ============================================================================
