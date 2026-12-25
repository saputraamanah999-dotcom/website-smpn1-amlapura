-- ============================================================================
-- MIGRASI v10 — SMP Negeri 1 Amlapura
-- Jalankan di Supabase Dashboard → SQL Editor → paste seluruh isi → Run.
-- IDEMPOTENT: aman dijalankan berulang, tidak menghapus/mengubah data apa pun.
--
-- Isi:
--   1) Perluas CHECK status tabel found_items (Barang Hilang / Ditemukan)
--      dari ('lost','found','returned') menjadi + 'claimed'.
--      Latar belakang: formulir admin menawarkan status "Diklaim (claimed)"
--      sehingga penyimpanan gagal dengan error found_items_status_check
--      (temuan audit 25 Des 2026). Migrasi menyamakan DB dengan UI.
--   2) Tambah kolom created_by pada news & announcements (kolom yang diisi
--      otomatis oleh API admin.js untuk jejak audit "siapa menambahkan").
--      Latar belakang: API selalu mengisi created_by, tetapi kolomnya belum ada
--      pada kedua tabel → tambah/ubah berita & pengumuman bisa gagal
--      (error "column created_by does not exist" — Foto 5 & 9 Master Prompt).
-- ============================================================================

-- 1a) Perluas CHECK status found_items
alter table found_items drop constraint if exists found_items_status_check;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'found_items_status_check'
  ) then
    alter table found_items
      add constraint found_items_status_check
      check (status in ('lost','found','claimed','returned'));
  end if;
end $$;

-- 1b) RLS tetap seperti sebelumnya — tidak ada perubahan policy di sini.

-- 2) Kolom created_by untuk jejak pembuat berita & pengumuman
alter table news          add column if not exists created_by text;
alter table announcements add column if not exists created_by text;

-- 3) Pengaturan "berkas wajib SPMB" (Admin → Pengaturan → grup SPMB).
--    Nilai: daftar jenis berkas dipisah koma. KOSONG secara bawaan — artinya
--    tidak ada berkas yang diwajibkan sampai sekolah menetapkan kebijakannya
--    (tidak mengarang kebijakan; Master Prompt bagian 12).
insert into site_settings (key, value, label, group_name, description)
values ('ppdb_required_docs', '', 'Berkas wajib SPMB (pisahkan dengan koma)', 'spmb',
        'Kosong = tidak ada berkas wajib. Pilihan: Akta Kelahiran, Kartu Keluarga, Ijazah / Surat Keterangan Lulus, KTP Orang Tua/Wali, Pas Foto. Pendaftar tidak dapat mengirim bila jenis berkas wajib belum diunggah.')
on conflict (key) do nothing;

-- Sinkronisasi instalasi baru: setup_lengkap.sql juga diperbarui (lihat repo).
