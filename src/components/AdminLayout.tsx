import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import NotifBell from './NotifBell';
import Icon from './Icon';
import SiteLogo from './SiteLogo';
import AdminTour from './AdminTour';
import { Avatar, Badge, Button, EmptyState, Input, Modal, cn, useToast } from './ui';

type NavItem = { label: string; to: string; icon: string; perm: string | string[]; end?: boolean };
type NavGroup = { title: string; items: NavItem[] };

export const ADMIN_NAV: NavGroup[] = [
  { title: 'Pusat Kendali', items: [
    { label: 'Dashboard', to: '/admin', icon: 'dashboard', perm: 'dashboard.view', end: true },
    { label: 'Analytics Pengunjung', to: '/admin/analytics', icon: 'chart', perm: 'analytics.view' },
    { label: 'Status Modul', to: '/admin/modules', icon: 'list', perm: 'dashboard.view' },
    { label: 'Notifikasi', to: '/admin/notifications', icon: 'bell', perm: 'dashboard.view' },
    { label: 'Panduan', to: '/admin/panduan', icon: 'help-circle', perm: 'dashboard.view' },
  ] },
  { title: 'Konten (CMS)', items: [
    { label: 'Beranda (Section & Banner)', to: '/admin/cms/home', icon: 'home', perm: 'settings.manage' },
    { label: 'Slider Beranda', to: '/admin/cms/hero-slides', icon: 'image', perm: 'pages.manage' },
    { label: 'OSIS', to: '/admin/osis', icon: 'flag', perm: 'profile.manage' },
    { label: 'Halaman', to: '/admin/cms/pages', icon: 'file-text', perm: 'pages.manage' },
    { label: 'Berita', to: '/admin/cms/news', icon: 'newspaper', perm: 'news.manage' },
    { label: 'Komentar Berita', to: '/admin/cms/comments', icon: 'quote', perm: 'news.manage' },
    { label: 'Kategori Berita', to: '/admin/cms/news-categories', icon: 'tag', perm: 'news.manage' },
    { label: 'Banner & Popup', to: '/admin/cms/banners', icon: 'megaphone', perm: 'announcements.manage' },
    { label: 'Pengumuman', to: '/admin/cms/announcements', icon: 'inbox', perm: 'announcements.manage' },
    { label: 'Agenda', to: '/admin/cms/agendas', icon: 'calendar', perm: 'agendas.manage' },
    { label: 'Galeri', to: '/admin/cms/galleries', icon: 'image', perm: 'galleries.manage' },
    { label: 'Item Galeri', to: '/admin/cms/gallery-items', icon: 'image-plus', perm: 'galleries.manage' },
    { label: 'Galeri Video', to: '/admin/cms/videos', icon: 'video', perm: 'galleries.manage' },
    { label: 'Poster Kampanye', to: '/admin/cms/posters', icon: 'shield-check', perm: 'galleries.manage' },
    { label: 'Dokumen', to: '/admin/cms/documents', icon: 'download', perm: 'documents.manage' },
    { label: 'Tautan Penting', to: '/admin/cms/links', icon: 'link', perm: 'links.manage' },
    { label: 'FAQ', to: '/admin/cms/faqs', icon: 'help-circle', perm: 'faqs.manage' },
    { label: 'Katalog Layanan', to: '/admin/cms/services', icon: 'concierge-bell', perm: 'services.manage' },
    { label: 'Menu Navigasi', to: '/admin/cms/navigation', icon: 'list', perm: 'navigation.manage' },
    { label: 'Profil Sekolah', to: '/admin/cms/profile', icon: 'school', perm: 'profile.manage' },
    { label: 'Guru & Tendik', to: '/admin/people', icon: 'users', perm: 'profile.manage' },
    { label: 'Alumni', to: '/admin/people/alumni', icon: 'user-round', perm: 'profile.manage' },
    { label: 'Media Manager', to: '/admin/media', icon: 'folder', perm: 'media.manage' },
  ] },
  { title: 'Layanan Publik', items: [
    { label: 'Pengaduan', to: '/admin/services/complaints', icon: 'message-square-warning', perm: 'services_queue.manage' },
    { label: 'Buku Tamu', to: '/admin/services/guestbook', icon: 'book-user', perm: 'services_queue.manage' },
    { label: 'Mading & Moderasi', to: '/admin/services/mading', icon: 'pen-tool', perm: 'services_queue.manage' },
    { label: 'Informasi Publik (PPID)', to: '/admin/services/ppid', icon: 'file-search', perm: 'services_queue.manage' },
    { label: 'Permohonan Informasi', to: '/admin/services/info-requests', icon: 'inbox', perm: 'services_queue.manage' },
    { label: 'Pesan Kontak', to: '/admin/services/contact', icon: 'mail', perm: 'services_queue.manage' },
    { label: 'Live Streaming', to: '/admin/services/live', icon: 'radio', perm: 'services_queue.manage' },
    { label: 'Pengajuan Surat', to: '/admin/services/letters', icon: 'file-text', perm: 'services_queue.manage' },
    { label: 'Survei Kepuasan', to: '/admin/services/surveys', icon: 'star', perm: 'services_queue.manage' },
    { label: 'SPMB / PPDB', to: '/admin/admissions', icon: 'clipboard-list', perm: 'admissions.manage' },
  ] },
  { title: 'Akademik', items: [
    { label: 'Tahun Ajaran', to: '/admin/academics/years', icon: 'calendar-days', perm: 'academics.manage' },
    { label: 'Kelas / Rombel', to: '/admin/academics/classes', icon: 'users', perm: 'academics.manage' },
    { label: 'Mata Pelajaran', to: '/admin/academics/subjects', icon: 'book-open', perm: 'academics.manage' },
    { label: 'Jadwal Pelajaran', to: '/admin/academics/schedules', icon: 'calendar', perm: 'academics.manage' },
    { label: 'Data Siswa', to: '/admin/academics/students', icon: 'user', perm: 'academics.manage' },
    { label: 'Wali & Siswa', to: '/admin/academics/guardians', icon: 'user-check', perm: 'academics.manage' },
    { label: 'Poin Siswa', to: '/admin/academics/points', icon: 'star', perm: 'academics.manage' },
    { label: 'Pengajuan Izin', to: '/admin/academics/permissions', icon: 'calendar-days', perm: 'academics.manage' },
  ] },
  { title: 'Perpustakaan', items: [
    { label: 'Katalog Buku', to: '/admin/library/books', icon: 'library', perm: 'library.manage' },
    { label: 'Kategori Buku', to: '/admin/library/categories', icon: 'tag', perm: 'library.manage' },
    { label: 'Buku Digital', to: '/admin/library/digital', icon: 'book-open', perm: 'library.manage' },
    { label: 'Sirkulasi', to: '/admin/library/circulation', icon: 'refresh', perm: 'library.manage' },
    { label: 'Reservasi', to: '/admin/library/reservations', icon: 'book-user', perm: 'library.manage' },
  ] },
  { title: 'Operasional', items: [
    { label: 'Surat Masuk', to: '/admin/operations/letters-in', icon: 'inbox', perm: 'operations.manage' },
    { label: 'Surat Keluar', to: '/admin/operations/letters-out', icon: 'send', perm: 'operations.manage' },
    { label: 'Rapat & Notulen', to: '/admin/operations/meetings', icon: 'users', perm: 'operations.manage' },
    { label: 'Inventaris Aset', to: '/admin/operations/assets', icon: 'database', perm: 'operations.manage' },
    { label: 'Peminjaman Fasilitas', to: '/admin/operations/bookings', icon: 'calendar', perm: 'operations.manage' },
    { label: 'Barang Hilang / Ditemukan', to: '/admin/operations/found-items', icon: 'package-open', perm: 'operations.manage' },
  ] },
  { title: 'Sistem', items: [
    { label: 'Pengguna', to: '/admin/users', icon: 'user-plus', perm: 'users.manage' },
    { label: 'Role & Permission', to: '/admin/roles', icon: 'key', perm: 'roles.manage' },
    { label: 'Ulasan', to: '/admin/ulasan', icon: 'star', perm: 'settings.manage' },
    { label: 'Pengaturan Situs', to: '/admin/settings', icon: 'settings', perm: 'settings.manage' },
    { label: 'Backup & Ekspor', to: '/admin/backup', icon: 'database', perm: 'settings.manage' },
    { label: 'Audit Log', to: '/admin/audit', icon: 'shield-check', perm: 'audit.view' },
  ] },
];

export default function AdminLayout() {
  const { me, loading, can, signOut } = useAuth();
  const { settings } = useSite();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [drawer, setDrawer] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [cmdQ, setCmdQ] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  // Lonceng notifikasi (kiriman publik + kabar personal) kini satu komponen
  // NotifBell: realtime websocket + push browser + badge.
  const [adminFlagList, setAdminFlagList] = useState<any[]>([]);
  const handleAdminUpdate = useCallback((list: any[]) => setAdminFlagList(list || []), []);

  const visibleNav = useMemo(
    () => ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm)) })).filter((g) => g.items.length),
    [can]
  );
  const flatNav = useMemo(() => visibleNav.flatMap((g) => g.items), [visibleNav]);
  const current = flatNav.find((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)));
  const currentGroup = visibleNav.find((g) => g.items.some((i) => i.to === current?.to));

  useEffect(() => {
    setDrawer(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Close the profile panel when tapping or clicking outside of it.
  useEffect(() => {
    if (!profileOpen) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el.closest('[data-admin-popover]')) return;
      setProfileOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileOpen]);

  // BADGE per fitur di sidebar: jumlah kiriman publik yang belum dicek per
  // tautan fitur (pengaduan, SPMB, reservasi, komentar, pesan, dsb.).
  // Angka hilang otomatis setelah halaman fiturnya dibuka — NotifBell
  // memanggil op=admin_notifs action=check-link saat route berubah.
  const navBadges = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of adminFlagList) {
      if (n.is_checked) continue;
      const link = String(n.link || '').replace(/\/$/, '');
      if (!link.startsWith('/admin')) continue;
      map.set(link, (map.get(link) || 0) + 1);
    }
    return map;
  }, [adminFlagList]);
  const badgeFor = (to: string) => navBadges.get(to.replace(/\/$/, '')) || 0;

  const cmdResults = flatNav.filter((i) => i.label.toLowerCase().includes(cmdQ.toLowerCase()));

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist">
        <Icon name="loader" className="h-7 w-7 animate-spin text-academic" />
      </div>
    );
  }

  if (!me || !can('dashboard.view')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist px-4">
        <div className="w-full max-w-lg rounded-3xl border border-line bg-white p-8 text-center shadow-[var(--shadow-card)]">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-softblue text-academic">
            <Icon name="lock" className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-bold text-navy">Akses Admin Control Center ditolak</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {me
              ? 'Akun Anda belum memiliki izin dashboard.view. Akses admin bersifat default-deny dan harus diberikan oleh Super Admin melalui menu Pengguna.'
              : 'Anda belum masuk. Silakan masuk dengan akun yang telah diberi role oleh Super Admin.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {me ? (
              <>
                <Link to="/portal" className="inline-flex h-11 items-center rounded-xl bg-navy px-5 text-sm font-semibold text-white">Buka Portal</Link>
                <Button variant="outline" onClick={() => void signOut()}>Keluar</Button>
              </>
            ) : (
              <Link to="/login" className="inline-flex h-11 items-center rounded-xl bg-navy px-5 text-sm font-semibold text-white">Masuk</Link>
            )}
            <Link to="/" className="inline-flex h-11 items-center rounded-xl border border-line px-5 text-sm font-semibold text-navy">Kembali ke situs</Link>
          </div>
        </div>
      </div>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <SiteLogo className="h-10 w-10" />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-extrabold leading-tight text-white">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">Admin Control Center</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigasi admin">
        {visibleNav.map((g) => (
          <div key={g.title} className="mb-5">
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">{g.title}</p>
            <ul className="space-y-0.5">
              {g.items.map((i) => {
                const b = badgeFor(i.to);
                return (
                  <li key={i.to}>
                    <NavLink to={i.to} end={i.end} className={({ isActive }) => cn('flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors', isActive ? 'bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]' : 'text-white/65 hover:bg-white/8 hover:text-white')}>
                      {({ isActive }) => (
                        <>
                          <Icon name={i.icon} className={cn('h-4 w-4 shrink-0', isActive ? 'text-gold' : 'text-white/45')} />
                          <span className="truncate">{i.label}</span>
                          {/* BADGE "1 pesan" dst. di samping fitur — hilang setelah
                              halaman fitur dibuka (auto check-link). */}
                          {b > 0 && (
                            <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-danger px-1.5 text-[10px] font-bold text-white shadow" title={`${b} kiriman baru untuk fitur ini`}>
                              {b > 99 ? '99+' : b}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link to="/" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium text-white/70 hover:bg-white/8 hover:text-white">
          <Icon name="external-link" className="h-4 w-4" /> Lihat situs publik
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-mist">
      {/* Desktop sidebar */}
      <aside data-tour="nav" className="fixed inset-y-0 left-0 z-40 hidden w-72 bg-gradient-to-b from-navy to-navy-deep lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu admin">
          <div className="absolute inset-0 bg-navy-deep/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="absolute left-0 top-0 h-full w-[86%] max-w-xs bg-gradient-to-b from-navy to-navy-deep shadow-2xl">
            <button type="button" onClick={() => setDrawer(false)} aria-label="Tutup menu" className="absolute right-3 top-4 rounded-xl p-2 text-white/70 hover:bg-white/10">
              <Icon name="x" className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-72">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-line bg-white shadow-[0_1px_0_0_rgba(220,229,239,0.9)]">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={() => setDrawer(true)} data-tour="menu" aria-label="Buka menu admin" className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy lg:hidden">
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="hidden text-[11px] font-semibold uppercase tracking-wider text-muted sm:block">{currentGroup?.title || 'Admin'}</p>
              <p className="break-words text-[14px] font-bold leading-tight text-navy sm:text-[15px]">{current?.label || 'Admin Control Center'}</p>
            </div>
            <button type="button" data-tour="search" onClick={() => { setCmd(true); setCmdQ(''); }} className="hidden h-10 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-[13px] text-slate-500 transition-colors hover:border-academic/40 md:flex md:w-64">
              <Icon name="search" className="h-4 w-4" /> Cari menu atau aksi…
              <kbd className="ml-auto rounded-md border border-line bg-mist px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">Ctrl K</kbd>
            </button>
            {/* Lonceng notifikasi gabungan: kiriman publik utk staf + kabar
                personal. Realtime (websocket Supabase) + push browser +
                polling cadangan ringan — bukan lagi polling 15 detik. */}
            <NotifBell variant="admin" tourId="bell" pathname={location.pathname} onAdminUpdate={handleAdminUpdate} />
            <div className="relative" data-admin-popover>
              <button type="button" data-tour="account" onClick={() => setProfileOpen((o) => !o)} className="flex items-center gap-2 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-3 hover:bg-softblue" aria-label="Menu akun">
                <Avatar name={me.profile?.full_name} src={me.profile?.avatar_url} size="sm" className="h-8 w-8 rounded-lg" />
                <span className="hidden text-left sm:block">
                  <span className="block max-w-[140px] truncate text-[12.5px] font-semibold leading-tight text-navy">{me.profile?.full_name}</span>
                  <span className="block text-[10.5px] text-muted">{me.roles[0] || 'pengunjung'}</span>
                </span>
                <Icon name="chevron-down" className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
              </button>
              {profileOpen && (
                <div className="fixed inset-x-2 top-[72px] z-50 overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-glass)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-64">
                  <div className="border-b border-line px-4 py-3">
                    <p className="truncate text-sm font-bold text-navy">{me.profile?.full_name}</p>
                    <p className="truncate text-xs text-muted">{me.user?.email}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {me.roles.map((r) => <Badge key={r} tone="blue">{r}</Badge>)}
                    </div>
                  </div>
                  <Link to="/portal" className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy hover:bg-softblue"><Icon name="user" className="h-4 w-4" /> Portal warga sekolah</Link>
                  <Link to="/" className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy hover:bg-softblue"><Icon name="external-link" className="h-4 w-4" /> Lihat situs publik</Link>
                  <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-left text-sm text-danger hover:bg-red-50"><Icon name="log-out" className="h-4 w-4" /> Keluar</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<div className="flex items-center justify-center gap-2 rounded-3xl border border-line bg-white py-20 text-sm text-muted"><Icon name="loader" className="h-5 w-5 animate-spin text-academic" /> Memuat modul…</div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Command palette */}
      <Modal open={cmd} onClose={() => setCmd(false)} title="Command Palette" description="Lompat cepat ke menu admin yang diizinkan untuk role Anda." size="md">
        <Input autoFocus value={cmdQ} onChange={(e) => setCmdQ(e.target.value)} placeholder="Ketik nama menu…" aria-label="Cari menu" onKeyDown={(e) => { if (e.key === 'Enter' && cmdResults[0]) { navigate(cmdResults[0].to); setCmd(false); } }} />
        <div className="mt-3 max-h-80 space-y-1 overflow-y-auto">
          {cmdResults.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Tidak ada menu yang cocok.</p>
          ) : (
            cmdResults.map((i) => (
              <button key={i.to} type="button" onClick={() => { navigate(i.to); setCmd(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-navy hover:bg-softblue">
                <Icon name={i.icon} className="h-4 w-4 text-academic" /> {i.label}
                <Icon name="arrow-right" className="ml-auto h-4 w-4 text-slate-300" />
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Help button “?” on every admin page */}
      <Link to="/admin/panduan" data-tour="help" aria-label="Buka panduan admin" title="Panduan" className="fixed bottom-5 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-navy font-display text-xl font-bold text-gold shadow-[var(--shadow-lift)] ring-4 ring-white/70 transition-transform hover:scale-105 hover:bg-royal sm:bottom-6 sm:right-6">
        ?
      </Link>
      <AdminTour />
    </div>
  );
}
