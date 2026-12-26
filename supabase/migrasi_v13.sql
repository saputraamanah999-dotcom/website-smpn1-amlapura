-- ============================================================================
-- MIGRASI v13 — SMP Negeri 1 Amlapura (26 Desember 2026)
-- Jalankan SATU FILE ini di Supabase → SQL Editor → Run. IDEMPOTENT: aman
-- dijalankan berulang (tidak menduplikasi apa pun).
--
-- Isi:
--  1. Kunci pengaturan SPMB baru + jaminan semua kunci jadwal ada (upsert)
--  2. Pembersihan SISA FASE DEMO/PLACEHOLDER (caption foto "placeholder
--     berlisensi", data uji ssss/vvvv, reservasi uji "Administrator" tanpa data)
--  3. Halaman CMS kebijakan-privasi tidak lagi placeholder
--  4. Default nilai site_settings (cegah error not-null)
--  5. Mengaktifkan Supabase REALTIME untuk semua tabel yang dipakai halaman
--     (wajib supaya websocket berfungsi; polling jadi cadangan saja)
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Kunci pengaturan SPMB (kalender jadwal dipakai admin SPMB/PPDB)
-- ---------------------------------------------------------------------------
insert into site_settings (key, value, label, description, group_name)
values
  ('ppdb_open', 'false', 'Status pendaftaran SPMB (buka/tutup)', 'true = formulir SPMB menerima kiriman; false = ditolak dengan pesan belum dibuka.', 'spmb'),
  ('spmb_open_date', '', 'Tanggal mulai pendaftaran SPMB', 'YYYY-MM-DD lewat kalender. Kosong = sudah dianggap buka.', 'spmb'),
  ('spmb_close_date', '', 'Tanggal akhir pendaftaran SPMB', 'YYYY-MM-DD lewat kalender — hari terakhir menerima formulir.', 'spmb'),
  ('spmb_deadline', '', 'Batas hitung mundur SPMB', 'YYYY-MM-DD — memunculkan kartu hitung mundur di halaman /spmb.', 'spmb'),
  ('spmb_announce_date', '', 'Tanggal pengumuman hasil SPMB', 'YYYY-MM-DD lewat kalender — tampil sebagai pita pengumuman di halaman /spmb.', 'spmb')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Pembersihan sisa fase demo / placeholder (fase uji sudah berakhir)
-- ---------------------------------------------------------------------------
-- 2a. Caption foto berita berisi teks placeholder → kosongkan (foto tetap tampil
--     tanpa caption karangan).
update news set source = null
where source is not null and (
        source ilike '%placeholder%'
     or source ilike '%berlisensi%'
     or source ilike '%dokumentasi sekolah /%'
     or source ilike '%contoh foto%'
     or source ilike '%foto ilustrasi demo%'
);

-- 2b. Data uji layanan (ssss / vvvv / test) dihapus dari katalog layanan.
delete from services
where name ~* '^(s{2,}|v{2,}|t{3,}|test|tes|asdasd|abc+)$'
   or requirements ilike '%vvvv%' or flow ilike '%vvvv%' or description ilike '%vvvv%';

-- 2c. Reservasi uji "Administrator" tanpa kelas/kontak (sisa pengujian) dihapus.
delete from reservations
where lower(borrower_name) = 'administrator'
  and (borrower_class is null or borrower_class = '')
  and (borrower_contact is null or borrower_contact = '');

-- 2d. Judul/isi kiriman uji di konten publik dibersihkan.
delete from faqs where question ~* '^(s{2,}|v{2,}|test|tes)$';
delete from guestbook_entries where name ~* '^(s{2,}|v{2,}|test|tes)$';
delete from news where title ~* '^(s{2,}|v{2,}|test|tes|ujicoba|uji coba)$';
delete from announcements where title ~* '^(s{2,}|v{2,}|test|tes|ujicoba|uji coba)$';

-- ---------------------------------------------------------------------------
-- 3. Halaman CMS kebijakan-privasi tidak lagi placeholder
-- ---------------------------------------------------------------------------
update pages
set is_placeholder = false,
    body = '<p>Kebijakan Privasi resmi SMP Negeri 1 Amlapura kini tersedia sebagai halaman khusus di <a href="/kebijakan-privasi"><strong>/kebijakan-privasi</strong></a> — mencakup data yang dikumpulkan, penggunaan, keamanan, retensi, dan hak Anda sesuai UU PDP No. 27 Tahun 2022.</p><p>Halaman ini ditautkan pada footer setiap halaman situs.</p>'
where slug = 'kebijakan-privasi'
  and (is_placeholder is distinct from false);

-- ---------------------------------------------------------------------------
-- 4. site_settings.value: default string kosong (kolom NOT NULL dipertahankan)
-- ---------------------------------------------------------------------------
update site_settings set value = '' where value is null;
alter table site_settings alter column value set default '';

-- ---------------------------------------------------------------------------
-- 5. AKTIFKAN SUPABASE REALTIME (wajib agar data "nyata seketika")
--    Tanpa langkah ini, websocket Supabase tidak mengirim perubahan tabel dan
--    halaman memakai polling sidik-jari (tetap berjalan, hanya sedikit lebih
--    lambat). Jalankan sekali — blok DO membuatnya idempoten.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'site_settings', 'navigation_menus', 'banners',
    'news', 'announcements', 'galleries', 'reviews', 'news_comments',
    'ppdb_registrations', 'complaints', 'contact_messages',
    'letter_requests', 'information_requests', 'guestbook_entries',
    'student_works', 'satisfaction_surveys',
    'reservations', 'loans', 'admin_notifications'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null; -- sudah ada: abaikan
             when undefined_table then raise notice 'tabel % belum ada — lewati', t;
    end;
  end loop;
end $$;

-- Selesai. Verifikasi cepat:
--   select key, value from site_settings where key like 'spmb_%';
--   select count(*) from services;                       -- data uji hilang
--   select schemaname, tablename from pg_publication_tables where pubname='supabase_realtime' order by tablename;
