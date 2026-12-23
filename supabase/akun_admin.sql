-- ============================================================================
-- AKUN ADMIN DEMO — jalankan bila login admin gagal ("Email atau kata sandi salah")
-- ============================================================================
-- Supabase Dashboard → SQL Editor → New query → paste seluruh isi file → Run.
-- Idempotent: akun yang sudah ada tidak dibuat ulang. Sandi demo direset ke
-- Admin123! agar login selalu berhasil (akun ini khusus demo, bukan produksi).
--
-- Setelah selesai, masuk di https://<domain-anda>/login dengan:
--   Email    : superadmin@demo.amlapura.sch.id
--   Password : Admin123!
--
-- PENTING: akun ini untuk pengujian. Sebelum produksi, ganti sandi dari
-- Admin → Pengguna, lalu hapus/dinonaktifkan akun demo lain.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1) Buat user di Supabase Auth (email langsung terkonfirmasi)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'superadmin@demo.amlapura.sch.id',
  crypt('Admin123!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where email = 'superadmin@demo.amlapura.sch.id');

-- Pastikan sandi demo diketahui (hanya untuk akun demo).
update auth.users
set encrypted_password = crypt('Admin123!', gen_salt('bf')),
    email_confirmed_at = now()
where email = 'superadmin@demo.amlapura.sch.id';

-- 2) Profil + role super_admin
insert into profiles (id, email, full_name, role, is_active)
select id, email, 'Super Admin Demo', 'super_admin', true
from auth.users
where email = 'superadmin@demo.amlapura.sch.id'
  and not exists (select 1 from profiles p where p.id = auth.users.id);

insert into user_roles (user_id, role)
select id, 'super_admin'
from auth.users
where email = 'superadmin@demo.amlapura.sch.id'
  and not exists (
    select 1 from user_roles ur
    where ur.user_id = auth.users.id and ur.role = 'super_admin'
  );

-- 3) Pastikan profil aktif (untuk akun yang sudah ada tapi terkunci)
update profiles
set role = 'super_admin', is_active = true
where id = (select id from auth.users where email = 'superadmin@demo.amlapura.sch.id');

insert into user_roles (user_id, role)
select id, 'super_admin' from auth.users
where email = 'superadmin@demo.amlapura.sch.id'
on conflict (user_id, role) do nothing;

-- Selesai. Muat ulang halaman login lalu masuk.
