-- ============================================================================
-- MIGRASI v12 — SMP Negeri 1 Amlapura
-- Jalankan di Supabase Dashboard → SQL Editor → paste seluruh isi → Run.
-- IDEMPOTENT: aman dijalankan berulang; tidak menghapus/mengubah data lama.
--
-- Isi:
--   1) Tabel push_subscriptions — langganan Web Push browser (VAPID).
--      Staf menerima lonceng push saat ada pengaduan/SPMB/reservasi/komentar/
--      pesan/mading/ulasan baru; warga sekolah menerima kabar personal
--      (buku siap diambil, nilai tugas, keputusan izin).
--   2) Kunci VAPID (Web Push) di site_settings dengan prefix "x_" — prefix ini
--      SENGaja dikecualikan dari map settings publik, jadi kunci privat aman.
--   3) Supabase Realtime: daftarkan notifications + admin_notifications ke
--      publication supabase_realtime → lonceng beranda & admin menerima
--      pesan INSTAN (websocket, < 1 detik), bukan lagi polling 15 detik.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) PUSH SUBSCRIPTIONS
-- ---------------------------------------------------------------------------
create table if not exists push_subscriptions (
  id bigint generated always as identity primary key,
  endpoint text not null unique,          -- URL unik dari push service browser
  p256dh text not null,                   -- kunci publik enkripsi langganan
  auth text not null,                     -- kunci rahasia enkripsi langganan
  user_id uuid references auth.users(id) on delete set null,
  is_staff boolean not null default false,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx  on push_subscriptions (user_id);
create index if not exists push_subscriptions_staff_idx on push_subscriptions (is_staff);

alter table push_subscriptions enable row level security;

-- Semua baca/tulis langganan lewat API (service role). Tidak ada policy
-- publik: anon tidak bisa menyentuh tabel ini secara langsung.

-- ---------------------------------------------------------------------------
-- 2) KUNCI VAPID (prefix x_ = rahasia server; tidak tampil di settings publik)
-- ---------------------------------------------------------------------------
insert into site_settings (key, value, label, group_name, description)
values (
  'x_vapid_public_key',
  'BJxWCGpaJJgOGkE255GiBCZRQNDBDSDU7Hw_hhbPsVdKR-FbEecjA4vwON31Fq4bXMcS6yM9QDDDaxl3a3AsIcs',
  'Kunci publik Web Push (VAPID)',
  'sistem',
  'Kunci publik VAPID untuk notifikasi browser. Dipakai server saat mendaftarkan langganan pengunjung. Jangan diubah tanpa memutar pasangan kuncinya.'
) on conflict (key) do nothing;

insert into site_settings (key, value, label, group_name, description)
values (
  'x_vapid_private_key',
  '7HSa245T8bXxal_SnV_ZYfFGJJ9mLloewYG0IDdpSZk',
  'Kunci privat Web Push (VAPID) — RAHASIA',
  'sistem',
  'Kunci privat VAPID. Hanya dipakai fungsi server (api/_lib/push.js) untuk menandatangani push. Jangan pernah dibagikan atau dipindah ke klien.'
) on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 3) SUPABASE REALTIME untuk lonceng notifikasi (instan, bukan polling)
-- ---------------------------------------------------------------------------
-- add table yang sudah jadi anggota akan error → dibungkus try per tabel.
do $$
declare t text;
begin
  foreach t in array array[
    'public.notifications',
    'public.admin_notifications'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when others then null; -- sudah jadi anggota / publication belum ada
    end;
  end loop;
end $$;

-- Selesai. Jalankan, lalu periksa Output: harus "Success. No rows returned".
