-- ============================================================================
-- HALAMAN CMS PLACEHOLDER — mencegah tautan 404 pada menu/submenu baru.
-- Jalankan setelah setup_lengkap.sql / migrasi_v6.sql. IDEMPOTENT: halaman yang
-- sudah dibuat admin tidak akan ditimpa. Isi sengaja kosong/placeholder dan
-- diberi is_placeholder = true (tampil "menunggu konfirmasi sekolah").
-- ============================================================================

insert into pages (slug, title, subtitle, body, is_published, show_in_menu, is_placeholder, sort_order)
select * from (values
  ('sambutan-kepala-sekolah', 'Sambutan Kepala Sekolah', 'Sambutan resmi kepala sekolah',
   '<p>Konten halaman ini menunggu konfirmasi sekolah. Admin dapat mengisi sambutan resmi melalui Admin Control Center.</p>',
   true, false, true, 10),
  ('visi-misi', 'Visi & Misi', 'Visi dan misi SMP Negeri 1 Amlapura',
   '<p>Visi dan misi resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 20),
  ('kurikulum', 'Kurikulum', 'Kurikulum dan program pembelajaran',
   '<p>Informasi kurikulum resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 30),
  ('kebiasaan-anak-indonesia-hebat', '7 Kebiasaan Anak Indonesia Hebat', 'Gerakan pembiasaan harian peserta didik',
   '<p>Informasi program pembiasaan akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 40),
  ('kemitraan', 'Kemitraan', 'Mitra dan kerja sama sekolah',
   '<p>Daftar mitra resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 50),
  ('kebijakan-privasi', 'Kebijakan Privasi', 'Kebijakan privasi situs sekolah',
   '<p>Kebijakan privasi resmi akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 60),
  ('tentang-website', 'Tentang Website', 'Tentang situs resmi sekolah',
   '<p>Informasi tentang website resmi sekolah akan ditampilkan di halaman ini setelah dikonfirmasi pihak sekolah.</p>',
   true, false, true, 70)
) v(slug, title, subtitle, body, is_published, show_in_menu, is_placeholder, sort_order)
where not exists (select 1 from pages p where p.slug = v.slug);
