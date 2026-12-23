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
