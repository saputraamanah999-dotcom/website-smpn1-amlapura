-- ============================================================================
-- MIGRASI v11 — SMP Negeri 1 Amlapura
-- Jalankan di Supabase Dashboard → SQL Editor → paste seluruh isi → Run.
-- IDEMPOTENT: aman dijalankan berulang; tidak menghapus/mengubah data lama.
--
-- Isi:
--   1) Tabel news_comments — komentar berita publik dengan moderasi admin.
--   2) Tabel admin_notifications — pusat notifikasi staf: pendaftar SPMB,
--      pengaduan, pesan kontak, karya mading, ulasan, komentar, dsb.
--      Badge "N pesan baru" di panel admin; hilang setelah ditandai dicek.
--   3) Perpustakaan: kolom data diri peminjam TANPA akun (nama, kelas,
--      kontak, status) + status baru (rejected/returned) + judul buku bebas.
--   4) Perbaikan penautan wali-siswa (guardian_students): tidak lagi
--      menuntut UUID mentah — admin boleh mengisi email, diverifikasi
--      server (lihat api/admin.js). Kolom dibuat longgar + index pencarian.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) KOMENTAR BERITA
-- ---------------------------------------------------------------------------
create table if not exists news_comments (
  id bigint generated always as identity primary key,
  news_id bigint not null references news(id) on delete cascade,
  name text not null,
  class_name text,
  role text not null default 'umum' check (role in ('siswa','orang_tua','umum')),
  message text not null,
  likes integer not null default 0,
  status text not null default 'pending' check (status in ('pending','approved','rejected','deleted')),
  admin_reply text,
  replied_by text,
  moderated_by text,
  ip text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists news_comments_news_idx      on news_comments (news_id, status, created_at);
create index if not exists news_comments_pending_idx   on news_comments (status, created_at);

alter table news_comments enable row level security;

-- Publik hanya boleh BACA komentar yang sudah disetujui; tulis lewat API
-- (service role, tidak lewat kunci anon). Ini mencegah spam langsung ke DB.
drop policy if exists "komentar tampil bila approved" on news_comments;
create policy "komentar tampil bila approved" on news_comments
  for select to anon, authenticated using (status = 'approved');

-- ---------------------------------------------------------------------------
-- 2) NOTIFIKASI ADMIN (staf)
-- ---------------------------------------------------------------------------
create table if not exists admin_notifications (
  id bigint generated always as identity primary key,
  kind text not null,                     -- ppdb | complaint | contact | mading | survey | comment | guestbook | ppid | letter
  title text not null,
  detail text,
  link text,
  is_checked boolean not null default false,
  checked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_unchecked_idx on admin_notifications (is_checked, created_at);

alter table admin_notifications enable row level security;

-- Tabel ini hanya dibaca/ditulis API admin (service role). Untuk keamanan,
-- tidak ada policy publik: anon tidak bisa apa-apa langsung ke tabel ini.

-- ---------------------------------------------------------------------------
-- 3) PERPUSTAKAAN — pengajuan TANPA akun (isi data diri dulu)
-- ---------------------------------------------------------------------------
-- Perluasan status: rejected (ditolak) & returned (sudah kembali).
do $$
begin
  if exists (
    select 1 from pg_constraint where conname = 'reservations_status_check'
  ) then
    alter table reservations drop constraint reservations_status_check;
    alter table reservations
      add constraint reservations_status_check
      check (status in ('pending','ready','fulfilled','cancelled','rejected','returned'));
  end if;
end $$;

alter table reservations add column if not exists borrower_kind    text;   -- siswa | guru | umum
alter table reservations add column if not exists borrower_class   text;   -- kelas (contoh: VII-A)
alter table reservations add column if not exists borrower_contact text;  -- nomor WA / email penjamin
alter table reservations add column if not exists book_title       text;   -- judul bebas bila buku belum masuk katalog
alter table reservations add column if not exists decided_at       timestamptz;

-- ---------------------------------------------------------------------------
-- 4) PENAUTAN WALI–SISWA
-- ---------------------------------------------------------------------------
-- Admin kadang menempel email di kolom akun wali. Kolom tetap uuid, tetapi
-- API admin kini menerjemahkan email → id akun (lihat api/admin.js). Index
-- profil email mempercepat pencarian itu dan pencarian admin umum.
create index if not exists profiles_email_lower_idx on profiles (lower(email));
create index if not exists guardian_students_student_idx on guardian_students (student_id);

-- ---------------------------------------------------------------------------
-- 5) PENGATURAN TAMBAHAN
-- ---------------------------------------------------------------------------
-- Pengumuman SPMB berjalan (tanggal batas pendaftaran untuk hitung mundur).
insert into site_settings (key, value, label, group_name, description)
values ('spmb_deadline', '', 'Batas akhir SPMB (YYYY-MM-DD, kosong = tanpa hitung mundur)', 'spmb',
        'Tanggal batas pendaftaran SPMB/PPDB. Jika diisi, halaman SPMB menampilkan hitung mundur otomatis sampai tengah malam tanggal itu.')
on conflict (key) do nothing;

insert into site_settings (key, value, label, group_name, description)
values ('spmb_open_date', '', 'Tanggal mulai SPMB (YYYY-MM-DD, kosong = sudah buka)', 'spmb',
        'Tanggal awal periode pendaftaran SPMB/PPDB. Dipakai bersama ppdb_open untuk banner periode.')
on conflict (key) do nothing;

-- Selesai. Jalankan, lalu periksa Output: harus "Success. No rows returned".
