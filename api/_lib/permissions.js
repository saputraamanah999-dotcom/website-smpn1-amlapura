// Canonical permission catalog + default role matrix. Used by the users API
// and mirrored in the database (role_permissions) which is the source of truth.
export const PERMISSIONS = [
  { key: 'dashboard.view', label: 'Melihat dashboard admin', group: 'Umum' },
  { key: 'analytics.view', label: 'Melihat analytics pengunjung', group: 'Umum' },
  { key: 'portal.use', label: 'Menggunakan portal warga sekolah', group: 'Umum' },
  { key: 'pages.manage', label: 'Mengelola halaman (buat/ubah/hapus)', group: 'Konten' },
  { key: 'pages.publish', label: 'Menerbitkan halaman', group: 'Konten' },
  { key: 'news.manage', label: 'Mengelola berita', group: 'Konten' },
  { key: 'news.publish', label: 'Menerbitkan berita', group: 'Konten' },
  { key: 'news.approve', label: 'Menyetujui berita (approval)', group: 'Konten' },
  { key: 'announcements.manage', label: 'Mengelola pengumuman', group: 'Konten' },
  { key: 'agendas.manage', label: 'Mengelola agenda', group: 'Konten' },
  { key: 'galleries.manage', label: 'Mengelola galeri', group: 'Konten' },
  { key: 'documents.manage', label: 'Mengelola dokumen unduhan', group: 'Konten' },
  { key: 'links.manage', label: 'Mengelola tautan penting', group: 'Konten' },
  { key: 'faqs.manage', label: 'Mengelola FAQ', group: 'Konten' },
  { key: 'services.manage', label: 'Mengelola katalog layanan', group: 'Konten' },
  { key: 'navigation.manage', label: 'Mengelola menu navigasi', group: 'Konten' },
  { key: 'profile.manage', label: 'Mengelola profil sekolah (fasilitas, program, prestasi, mitra, guru)', group: 'Konten' },
  { key: 'media.manage', label: 'Mengelola media & storage', group: 'Konten' },
  { key: 'services_queue.manage', label: 'Mengelola pengaduan, buku tamu, PPID, mading, live', group: 'Layanan' },
  { key: 'admissions.manage', label: 'Mengelola SPMB/PPDB', group: 'Layanan' },
  { key: 'library.manage', label: 'Mengelola perpustakaan & sirkulasi', group: 'Layanan' },
  { key: 'academics.manage', label: 'Mengelola data akademik & siswa', group: 'Akademik' },
  { key: 'operations.manage', label: 'Mengelola surat, rapat, inventaris, fasilitas', group: 'Operasional' },
  { key: 'users.manage', label: 'Mengelola pengguna', group: 'Sistem' },
  { key: 'roles.manage', label: 'Mengelola role & permission', group: 'Sistem' },
  { key: 'settings.manage', label: 'Mengelola pengaturan situs', group: 'Sistem' },
  { key: 'audit.view', label: 'Melihat audit log', group: 'Sistem' },
];

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

export const DEFAULT_ROLE_PERMISSIONS = {
  super_admin: ['*'],
  admin: ['dashboard.view', 'analytics.view', 'pages.manage', 'pages.publish', 'news.manage', 'news.publish', 'announcements.manage', 'agendas.manage', 'galleries.manage', 'documents.manage', 'links.manage', 'faqs.manage', 'services.manage', 'navigation.manage', 'profile.manage', 'media.manage', 'services_queue.manage', 'admissions.manage', 'settings.manage'],
  kepala_sekolah: ['dashboard.view', 'analytics.view', 'news.approve', 'pages.publish', 'audit.view'],
  wakasek: ['dashboard.view', 'analytics.view', 'academics.manage', 'news.manage', 'agendas.manage', 'profile.manage'],
  operator: ['dashboard.view', 'admissions.manage', 'services_queue.manage', 'library.manage', 'operations.manage', 'academics.manage', 'profile.manage', 'media.manage', 'documents.manage'],
  editor: ['dashboard.view', 'news.manage', 'pages.manage', 'galleries.manage', 'media.manage', 'documents.manage', 'links.manage', 'faqs.manage', 'services.manage', 'services_queue.manage'],
  guru: ['dashboard.view', 'portal.use'],
  tendik: ['dashboard.view', 'portal.use', 'operations.manage'],
  pustakawan: ['dashboard.view', 'portal.use', 'library.manage'],
  ppid: ['dashboard.view', 'portal.use', 'services_queue.manage'],
  siswa: ['portal.use'],
  orang_tua: ['portal.use'],
};

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Administrator Website',
  kepala_sekolah: 'Kepala Sekolah',
  wakasek: 'Wakil Kepala Sekolah',
  operator: 'Operator',
  editor: 'Editor / Redaksi',
  guru: 'Guru',
  tendik: 'Tenaga Kependidikan',
  pustakawan: 'Pustakawan',
  ppid: 'Petugas PPID / Pelayanan',
  siswa: 'Siswa',
  orang_tua: 'Orang Tua / Wali',
  pengunjung: 'Pengunjung',
};
