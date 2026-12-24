-- ============================================================================
-- MIGRASI v7 — HARDENING PRODUKSI (keamanan, real-time, kecepatan, SEO)
-- ============================================================================
-- Jalankan di Supabase SQL Editor SETELAH setup_lengkap.sql (dan migrasi v6).
-- IDEMPOTENT: aman dijalankan berulang. Tidak menghapus data konten.
--
-- Isi:
--   1) Hapus semua akun demo (auth + profil + role)
--   2) Tabel login_locks  : kunci otomatis setelah 5x sandi salah (sampai besok)
--   3) Tabel blocked_ips  : blokir IP manual dari admin (guard API membaca ini)
--   4) Realtime Supabase  : perubahan konten langsung terdeteksi tanpa refresh
--   5) Indeks pg_trgm     : pencarian situs cepat (target < 200 ms)
--   6) Pengaturan baru    : SEO (domain, verifikasi Google, kata kunci),
--      anti-salin aktif, opasitas latar hero default lebih jernih
-- ============================================================================

-- ---------------------------------------------------------------- 1) akun demo
delete from user_roles
where user_id in (select id from auth.users where email like '%@demo.amlapura.sch.id');
delete from profiles
where id in (select id from auth.users where email like '%@demo.amlapura.sch.id');
delete from auth.users where email like '%@demo.amlapura.sch.id';

-- ------------------------------------------------------------- 2) login_locks
create table if not exists login_locks (
  email text primary key,
  failed_count integer not null default 0,
  locked_until timestamptz,
  last_ip text,
  last_attempt timestamptz default now()
);

-- API serverless memakai service_role (bypass RLS). Klien anon tidak boleh
-- membaca/menulis tabel ini sama sekali.
alter table login_locks enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'login_locks' and policyname = 'login_locks_staff_read') then
    create policy login_locks_staff_read on login_locks for select to authenticated
      using (exists (
        select 1 from user_roles ur
        where ur.user_id = auth.uid() and ur.role in ('super_admin','admin')
      ));
  end if;
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------ 3) blocked_ips
create table if not exists blocked_ips (
  id bigserial primary key,
  ip text not null unique,
  reason text,
  created_by text,
  created_at timestamptz default now(),
  expires_at timestamptz
);
alter table blocked_ips enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'blocked_ips' and policyname = 'blocked_ips_staff_read') then
    create policy blocked_ips_staff_read on blocked_ips for select to authenticated
      using (exists (
        select 1 from user_roles ur
        where ur.user_id = auth.uid() and ur.role in ('super_admin','admin')
      ));
  end if;
exception when duplicate_object then null; end $$;

-- -------------------------------------------------------- 4) Supabase Realtime
-- Daftarkan tabel publik ke publication realtime supabase_realtime sehingga
-- perubahan dari Admin langsung terdorong ke semua pengunjung (tanpa refresh).
-- add table yang sudah jadi anggota akan error → dibungkus try per tabel.
do $$
declare t text;
begin
  foreach t in array array[
    'public.news','public.announcements','public.agendas','public.galleries',
    'public.reviews','public.site_settings','public.banners','public.navigation_menus',
    'public.teachers','public.hero_slides','public.documents'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when others then null; -- sudah jadi anggota / publication belum ada
    end;
  end loop;
end $$;

-- ------------------------------------------------------------- 5) indeks trgm
-- Mempercepat ILIKE '%kata%' yang dipakai /api/search (tanpa ini pencarian
-- memindai seluruh tabel dan bisa > 1 detik; dengan GIN trgm ≈ puluhan ms).
create extension if not exists pg_trgm;

create index if not exists news_title_trgm   on news   using gin (title gin_trgm_ops);
create index if not exists news_excerpt_trgm on news   using gin (excerpt gin_trgm_ops);
create index if not exists news_tags_trgm    on news   using gin (tags gin_trgm_ops);
create index if not exists pages_title_trgm  on pages  using gin (title gin_trgm_ops);
create index if not exists announ_title_trgm on announcements using gin (title gin_trgm_ops);
create index if not exists agendas_title_trgm on agendas using gin (title gin_trgm_ops);
create index if not exists docs_title_trgm   on documents using gin (title gin_trgm_ops);
create index if not exists services_name_trgm on services using gin (name gin_trgm_ops);
create index if not exists teachers_name_trgm on teachers using gin (full_name gin_trgm_ops);
create index if not exists books_title_trgm  on books  using gin (title gin_trgm_ops);
create index if not exists books_author_trgm on books  using gin (author gin_trgm_ops);
create index if not exists works_title_trgm  on student_works using gin (title gin_trgm_ops);
create index if not exists galleries_title_trgm on galleries using gin (title gin_trgm_ops);
create index if not exists faqs_question_trgm on faqs using gin (question gin_trgm_ops);
create index if not exists menus_label_trgm  on navigation_menus using gin (label gin_trgm_ops);

-- Berita: pencarian Google & situs selalu ambil yang terbaru dulu.
create index if not exists news_published_idx on news (published_at desc) where status = 'published';
create index if not exists news_slug_idx on news (slug) where status = 'published';
create index if not exists agendas_start_idx on agendas (start_at) where is_published = true;

-- --------------------------------------------------------- 6) pengaturan baru
insert into site_settings (key, value, label, group_name, description)
select * from (values
  ('seo_domain','n1amlapura.my.id','Domain utama situs','identitas','Dipakai untuk canonical, sitemap, dan Open Graph. Ganti bila domain berubah.'),
  ('google_site_verification','','Kode verifikasi Google Search Console','identitas','Isi kode meta verifikasi dari Google Search Console agar indeks cepat. Kosong = lewati.'),
  ('seo_keywords','SMP Negeri 1 Amlapura, SMPN 1 Amlapura, SMP 1 Amlapura, SMPN1 Amlapura, n1amlapura, sekolah Amlapura, SMP terbaik Amlapura, SMP terbaik Karangasem, sekolah menengah pertama Karangasem, SMP Negeri Karangasem, sekolah Bali timur, pendaftaran SMP Amlapura, PPDB SMPN 1 Amlapura, SPMB SMPN 1 Amlapura, prestasi SMPN 1 Amlapura, ekstrakurikuler SMPN 1 Amlapura, perpustakaan SMPN 1 Amlapura, guru SMPN 1 Amlapura, alumni SMPN 1 Amlapura, sekolah negeri Amlapura','Kata kunci SEO','identitas','Kata kunci yang membantu Google mengenali situs. Dipakai pada meta keywords, JSON-LD, dan halaman pencarian.'),
  ('og_image','','Gambar berbagi sosial (OG image)','identitas','URL gambar 1200x630 untuk pratinjau WhatsApp/Google/Facebook. Kosong = logo sekolah.')
) v(key,value,label,group_name,description)
where not exists (select 1 from site_settings s where s.key = v.key);

-- Anti-salin: pastikan aktif di produksi.
update site_settings set value = 'true' where key = 'protect_content';

-- Latar hero: default lebih jernih (foto terlihat, tidak burem).
update site_settings set value = '45' where key = 'hero_bg_opacity' and value in ('', '35');
update site_settings
set label = 'Opasitas pola halus (0-100)', description = 'Pola geometris halus di latar hero (tanpa gambar bangunan). 0 = polos.'
where key = 'hero_ornamen_opacity';

-- Selesai. Setelah migrasi ini: jalankan akun_admin.sql bila belum, lalu
-- deploy ulang situs dan submit sitemap di Google Search Console.
-- ============================================================================
