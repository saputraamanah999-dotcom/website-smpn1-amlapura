-- ============================================================================
-- MIGRASI v9 (Finalis) — SMP Negeri 1 Amlapura
-- Jalankan di Supabase Dashboard → SQL Editor → paste seluruh isi → Run.
-- IDEMPOTENT: aman dijalankan berulang, tidak menghapus data apa pun.
--
-- Isi:
--   1) Tipe banner baru "floating_banner" (banner melayang berbasis FOTO,
--      teks opsional) di tabel banners + update setup_lengkap untuk instalasi baru.
--   2) Kolom "likes" pada tabel news untuk tombol suka berita.
--   3) Pengaturan identitas: domain utama smpn1amlapura.my.id dan kode
--      verifikasi Google Search Console (dipakai meta tag + sitemap + OG).
-- ============================================================================

-- 1a) Perluas CHECK display_type (drop constraint lama lalu pasang yang baru)
alter table banners drop constraint if exists banners_display_type_check;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'banners_display_type_check'
  ) then
    alter table banners
      add constraint banners_display_type_check
      check (display_type in ('banner','popup','ticker','alert','card','floating_banner'));
  end if;
end $$;

-- 1b) Frekuensi default boleh "always" untuk banner foto tanpa mengganggu lainnya
--     (tidak perlu perubahan — kolom frequency sudah mendukung 'always').

-- 2) Kolom likes untuk berita + fungsi tambah-suka atomik (dipakai API)
alter table news add column if not exists likes int not null default 0;

create or replace function public.news_like(p_id bigint)
returns int
language sql
security definer
set search_path = public
as $$
  update news set likes = likes + 1 where id = p_id and status = 'published' returning likes;
$$;
grant execute on function public.news_like(bigint) to anon, authenticated, service_role;

-- 3) Identitas domain resmi + verifikasi Google
insert into site_settings (key, value, label, description, group_name)
values
  ('seo_domain', 'smpn1amlapura.my.id', 'Domain utama situs', 'Dipakai untuk canonical, sitemap, dan Open Graph.', 'identitas'),
  ('google_site_verification', 'RjpZgoUBAg2_xxOV1n9ojtZ4wkdBO2ig-y4w3ULsu_g', 'Kode verifikasi Google Search Console', 'Tempel konten meta google-site-verification di sini bila berganti kode.', 'identitas')
on conflict (key) do update
  set value = excluded.value,
      label = excluded.label,
      description = excluded.description,
      group_name = excluded.group_name;

-- Catatan verifikasi DNS (dilakukan di penyedia domain, bukan di SQL):
-- TXT record: google-site-verification=RjpZgoUBAg2_xxOV1n9ojtZ4wkdBO2ig-y4w3ULsu_g
-- File HTML verifikasi sudah di bundled di public/google9d1000e94126f1ac.html
-- ============================================================================