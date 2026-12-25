-- Migrasi v5 — 23 Desember 2026
-- Fitur: grafik sumber SPMB, alumni, barang hilang/ditemukan, statistik footer,
-- kartu Facebook, situs terkait, tombol WhatsApp.
-- Jalankan di SQL Editor Supabase (project ref aagpwtkisifntknoukxd).
-- Semua perintah aman untuk diulang (idempotent).

-- 1) Kolom sumber info untuk pendaftar SPMB/PPDB ------------------------------
alter table ppdb_registrations add column if not exists source_info text;
-- Ringkasan per sumber untuk grafik admin (opsional, diperbarui manual):
-- select coalesce(source_info,'Tidak diisi') as sumber, count(*) from ppdb_registrations group by 1;

-- 2) Tabel alumni --------------------------------------------------------------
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
alter table alumni enable row level security;
create index if not exists alumni_year_idx on alumni (graduation_year desc);
do $$
begin
  if not exists (select 1 from pg_policies where tablename='alumni') then
    create policy "alumni public read" on alumni for select using (is_published = true);
  end if;
end $$;

-- 3) Tabel barang hilang / ditemukan ------------------------------------------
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
alter table found_items enable row level security;
create index if not exists found_items_status_idx on found_items (status);
do $$
begin
  if not exists (select 1 from pg_policies where tablename='found_items') then
    create policy "found_items public read" on found_items for select using (is_published = true);
  end if;
end $$;

-- 4) Pengaturan baru (admin dapat mengubahnya di Pengaturan Situs) ------------
insert into site_settings (key,value,label,group_name,description)
select * from (values
  ('fb_page_url','','URL Halaman Facebook','sosial','Contoh: https://www.facebook.com/NamaHalaman. Kosong = kartu tidak tampil.'),
  ('fb_plugin_aktif','tidak','Plugin Halaman Facebook (ya/tidak)','sosial','Ya = kartu Facebook resmi tampil di footer (memuat iframe facebook.com).'),
  ('situs_terkait','[{"label":"Kementerian Pendidikan Dasar dan Menengah","url":"https://www.kemdikdasmen.go.id"}]','Situs terkait footer','beranda','Array JSON [{"label":"Nama","url":"https://..."}]. Tautan nyata saja.'),
  ('whatsapp','','Nomor WhatsApp resmi sekolah','kontak','Format internasional tanpa +, contoh 6281234567890. Kosong = tombol disembunyikan.'),
  ('whatsapp_aktif','tidak','Tombol WhatsApp melayang (ya/tidak)','kontak','Ya = tombol WhatsApp tampil di sisi kanan bawah situs publik.'),
  ('cta_blok_aktif','ya','Blok ajakan pendaftaran di beranda (ya/tidak)','beranda','Blok "Bingung memilih sekolah?" dengan tombol Daftar Sekarang.'),
  ('cta_blok_judul','Bingung Memilih Sekolah?','Judul blok ajakan','beranda',''),
  ('cta_blok_deskripsi','Kami membantu Anda menemukan sekolah yang sesuai. Temukan minat, asah kemampuan, dan gali potensi Anda bersama kami. Informasi lengkap penerimaan murid baru tersedia di halaman SPMB.','Deskripsi blok ajakan','beranda',''),
  ('cta_blok_foto','','Foto siswa untuk blok ajakan','beranda','URL foto (unggah lewat Media, wajib izin siswa/orang tua). Kosong = ornamen.'),
  ('cta_blok_label','Daftar Sekarang','Teks tombol blok ajakan','beranda','')
) v(key,value,label,group_name,description)
where not exists (select 1 from site_settings s where s.key=v.key);

-- 5) Statistik footer membaca analytics_daily (sudah ada); tanpa tabel baru.
--    Kolom unik per sesi anonim sudah disediakan analytics_events.session_id.

-- 6) RLS untuk tabel baru mengikuti pola proyek: publik hanya boleh membaca
--    baris terbit; tulis via service role (API admin) saja.
