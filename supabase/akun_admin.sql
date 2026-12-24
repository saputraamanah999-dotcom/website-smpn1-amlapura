-- ============================================================================
-- AKUN ADMIN UTAMA (PRODUKSI) — SMP Negeri 1 Amlapura
-- ============================================================================
-- Jalankan di Supabase Dashboard → SQL Editor → paste seluruh isi file → Run.
-- IDEMPOTENT: aman dijalankan berulang, tidak menimpa data lain.
--
-- Akun ini adalah SATU-SATUNYA akun super admin utama. Kata sandi disimpan
-- dalam bentuk HASH bcrypt ($2a$10) — bukan teks asli — sehingga berkas ini
-- aman untuk repositori publik. Kata sandi asli hanya diketahui pemilik
-- akun (jangan dibagikan; ganti berkala dari Admin → Pengguna).
--
-- Semua akun demo (superadmin@demo.amlapura.sch.id, editor@..., guru@...,
-- siswa@..., wali@...) DIHAPUS di sini. Lihat juga migrasi_v7.sql.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1) Hapus seluruh akun demo (profil & role ikut dibersihkan)
delete from user_roles
where user_id in (select id from auth.users where email like '%@demo.amlapura.sch.id');
delete from profiles
where id in (select id from auth.users where email like '%@demo.amlapura.sch.id');
delete from auth.users where email like '%@demo.amlapura.sch.id';

-- 2) Pastikan akun admin utama ada (email resmi sekolah/pemilik situs)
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
  'saputraamanah999@gmail.com',
  '$2a$10$947YGDxDBdDHlU/U/2rJme6JlnWfKp17WU7s1FfZMXm0DVsRZ6dcO',
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Administrator"}',
  now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where email = 'saputraamanah999@gmail.com');

-- 3) Profil + role super_admin untuk akun utama
insert into profiles (id, email, full_name, role, is_active)
select id, email, 'Administrator', 'super_admin', true
from auth.users
where email = 'saputraamanah999@gmail.com'
  and not exists (select 1 from profiles p where p.id = auth.users.id);

update profiles
set role = 'super_admin', is_active = true, email = 'saputraamanah999@gmail.com'
where id = (select id from auth.users where email = 'saputraamanah999@gmail.com');

insert into user_roles (user_id, role)
select id, 'super_admin' from auth.users
where email = 'saputraamanah999@gmail.com'
  and not exists (
    select 1 from user_roles ur
    where ur.user_id = auth.users.id and ur.role = 'super_admin'
  );

-- 4) Bersihkan kunci login lama milik akun yang sudah dihapus
delete from login_locks where email like '%@demo.amlapura.sch.id';

-- Selesai. Masuk di /login dengan email admin utama.
-- Jika lupa kata sandi: Admin → Pengguna → "Reset sandi" mengirim sementara,
-- atau jalankan ulang bagian 2) dengan hash baru (bikin hash dengan bcrypt).
-- ============================================================================
