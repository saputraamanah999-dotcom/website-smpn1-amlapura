import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import { get, post } from '../lib/api';
import { timeAgo } from '../lib/format';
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
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  // Lonceng notifikasi kiriman publik (tabel admin_notifications, migrasi v11).
  const [adminAvail, setAdminAvail] = useState<boolean | null>(null);
  const [adminNotifs, setAdminNotifs] = useState<any[]>([]);
  const [adminUnread, setAdminUnread] = useState(0);
  const [adminOpen, setAdminOpen] = useState(false);

  const visibleNav = useMemo(
    () => ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm)) })).filter((g) => g.items.length),
    [can]
  );
  const flatNav = useMemo(() => visibleNav.flatMap((g) => g.items), [visibleNav]);
  const current = flatNav.find((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)));
  const currentGroup = visibleNav.find((g) => g.items.some((i) => i.to === current?.to));

  useEffect(() => {
    setDrawer(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setAdminOpen(false);
  }, [location.pathname]);

  // Close notification/profile panels when tapping or clicking outside of them.
  useEffect(() => {
    if (!notifOpen && !profileOpen && !adminOpen) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el.closest('[data-admin-popover]')) return;
      setNotifOpen(false);
      setProfileOpen(false);
      setAdminOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setAdminOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [notifOpen, profileOpen, adminOpen]);

  const loadNotifs = async () => {
    try {
      const res = await get<any>('/api/notifications');
      setNotifs(res.data || []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (me) void loadNotifs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.user?.id]);

  // Notifikasi kiriman publik utk staf (op=admin_notifs): polling 15 detik +
  // refresh setiap kali route admin berubah. Bila tabel belum dibuat
  // (available=false) lonceng tidak dirender sama sekali.
  const loadAdminNotifs = async () => {
    try {
      const res = await get<any>('/api/core?op=admin_notifs');
      if (res && res.available === false) {
        setAdminAvail(false);
        return;
      }
      setAdminAvail(true);
      setAdminNotifs(Array.isArray(res?.data) ? res.data : []);
      setAdminUnread(Number(res?.unread) || 0);
    } catch {
      /* diamkan — polling berikutnya akan mencoba lagi */
    }
  };

  useEffect(() => {
    if (!me) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAdminNotifs();
    const timer = setInterval(() => void loadAdminNotifs(), 15000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.user?.id, location.pathname]);

  const checkAdminNotif = async (n: any) => {
    setAdminOpen(false);
    if (!n.is_checked) {
      setAdminNotifs((list) => list.map((x) => (x.id === n.id ? { ...x, is_checked: true } : x)));
      setAdminUnread((u) => Math.max(0, u - 1));
      try {
        await post('/api/core?op=admin_notifs', { action: 'check', id: n.id });
      } catch {
        /* diamkan */
      }
    }
    if (n.link) navigate(n.link);
  };

  const checkAllAdminNotifs = async () => {
    try {
      await post('/api/core?op=admin_notifs', { action: 'check-all' });
      setAdminNotifs((list) => list.map((x) => ({ ...x, is_checked: true })));
      setAdminUnread(0);
      toast.success('Semua notifikasi ditandai sudah dicek.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memperbarui notifikasi.');
    }
  };

  const unread = notifs.filter((n) => !n.is_read).length;

  const markAll = async () => {
    try {
      await post('/api/notifications', { action: 'read-all' });
      setNotifs((n) => n.map((x) => ({ ...x, is_read: true })));
      toast.success('Semua notifikasi ditandai terbaca.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memperbarui notifikasi.');
    }
  };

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
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink to={i.to} end={i.end} className={({ isActive }) => cn('flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors', isActive ? 'bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]' : 'text-white/65 hover:bg-white/8 hover:text-white')}>
                    {({ isActive }) => (
                      <>
                        <Icon name={i.icon} className={cn('h-4 w-4 shrink-0', isActive ? 'text-gold' : 'text-white/45')} />
                        <span className="truncate">{i.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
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
            {adminAvail && (
              <div className="relative" data-admin-popover>
                <button type="button" onClick={() => { setAdminOpen((o) => !o); setNotifOpen(false); setProfileOpen(false); if (!adminOpen) void loadAdminNotifs(); }} aria-label="Notifikasi kiriman publik" aria-expanded={adminOpen} className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy hover:bg-softblue">
                  <Icon name="bell" className="h-[18px] w-[18px]" />
                  {adminUnread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{adminUnread > 99 ? '99+' : adminUnread}</span>}
                </button>
                {adminOpen && (
                  <div className="fixed inset-x-2 top-[72px] z-50 flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-glass)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80">
                    <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                      <p className="text-sm font-bold text-navy">Notifikasi Kiriman</p>
                      <button type="button" onClick={checkAllAdminNotifs} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-academic hover:bg-softblue hover:underline">Tandai semua sudah dicek</button>
                    </div>
                    <div className="max-h-96 overflow-y-auto overscroll-contain">
                      {adminNotifs.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-muted">Tidak ada pesan baru</p>
                      ) : (
                        adminNotifs.map((n) => (
                          <button key={n.id} type="button" onClick={() => void checkAdminNotif(n)} className={cn('block w-full border-b border-line/70 px-4 py-3 text-left transition-colors last:border-0 hover:bg-softblue/60', !n.is_checked && 'bg-softblue/40')}>
                            <span className="flex items-start gap-2">
                              {!n.is_checked && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />}
                              <span className="min-w-0 flex-1 break-words text-[13.5px] font-bold leading-snug text-navy">{n.title}</span>
                            </span>
                            {n.detail && <span className="mt-0.5 block break-words text-[12.5px] leading-relaxed text-slate-600">{n.detail}</span>}
                            <span className="mt-1 block text-[10.5px] text-muted">{timeAgo(n.created_at)}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="relative" data-admin-popover>
              <button type="button" onClick={() => { setNotifOpen((o) => !o); setProfileOpen(false); if (!notifOpen) void loadNotifs(); }} data-tour="bell" aria-label="Notifikasi" aria-expanded={notifOpen} className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy hover:bg-softblue">
                <Icon name="bell" className="h-[18px] w-[18px]" />
                {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread}</span>}
              </button>
              {notifOpen && (
                <div className="fixed inset-x-2 top-[72px] z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-glass)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[360px]">
                  <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <p className="text-sm font-bold text-navy">Notifikasi</p>
                    <button type="button" onClick={markAll} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-academic hover:bg-softblue hover:underline">Tandai semua terbaca</button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {notifs.length === 0 ? (
                      <p className="px-4 py-8 text-center text-sm text-muted">Belum ada notifikasi.</p>
                    ) : (
                      notifs.slice(0, 12).map((n) => (
                        <div key={n.id} className={cn('border-b border-line/70 px-4 py-3 last:border-0', !n.is_read && 'bg-softblue/50')}>
                          <p className="break-words text-[13.5px] font-semibold text-navy">{n.title}</p>
                          <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-slate-600">{n.message}</p>
                          <p className="mt-1 text-[10.5px] text-muted">{timeAgo(n.created_at)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="relative" data-admin-popover>
              <button type="button" data-tour="account" onClick={() => { setProfileOpen((o) => !o); setNotifOpen(false); }} className="flex items-center gap-2 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-3 hover:bg-softblue" aria-label="Menu akun">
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
