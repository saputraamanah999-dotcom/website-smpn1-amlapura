create table if not exists reviews (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 60),
  rating int not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 5 and 800),
  ip_hash text not null unique,
  edit_token uuid not null default gen_random_uuid(),
  reply text, replied_at timestamptz,
  created_at timestamptz not null default now()
);
alter table reviews enable row level security; -- tanpa policy: hanya server yang bisa akses
insert into site_settings (key,value,label,group_name,description)
select * from (values
 ('tiktok','','Link TikTok','sosial',''),
 ('instagram_aktif','ya','Tampilkan Instagram (ya/tidak)','sosial',''),
 ('facebook_aktif','ya','Tampilkan Facebook (ya/tidak)','sosial',''),
 ('tiktok_aktif','ya','Tampilkan TikTok (ya/tidak)','sosial',''),
 ('youtube_aktif','ya','Tampilkan YouTube (ya/tidak)','sosial',''),
 ('nama_balasan','SMP Negeri 1 Amlapura','Nama akun balasan ulasan','beranda','Tampil dengan centang biru'),
 ('hero_warna_1','#0A2038','Gradasi beranda: warna 1','beranda','Kode hex'),
 ('hero_warna_2','#1A4A78','Gradasi beranda: warna 2','beranda','Kode hex')
) v(key,value,label,group_name,description)
where not exists (select 1 from site_settings s where s.key=v.key);
