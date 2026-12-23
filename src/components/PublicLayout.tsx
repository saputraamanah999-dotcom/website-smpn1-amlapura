import SocialLinks from './SocialLinks';
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSite, type MenuItem } from '../contexts/SiteContext';
import { useFetch } from '../lib/hooks';
import Icon from './Icon';
import AnnouncementCenter from './AnnouncementCenter';
import SiteLogo from './SiteLogo';
import ContentProtection from './ContentProtection';
import SiteControls from './SiteControls';
import { Avatar, Button, cn, Input, Modal } from './ui';
import { startSession, track } from '../lib/analytics';

const navCls = (active: boolean) =>
  cn('inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-2 py-2 text-[13px] font-semibold transition-colors 2xl:px-2.5', active ? 'bg-softblue text-navy' : 'text-slate-600 hover:bg-softblue/70 hover:text-navy');

function DesktopNavItem({ item, children, open, setOpen, pathname }: { item: MenuItem; children: MenuItem[]; open: number | null; setOpen: (id: number | null) => void; pathname: string }) {
  const active = pathname === item.url || (item.url !== '/' && pathname.startsWith(item.url.split('#')[0]));
  if (!children.length) {
    return (
      <Link to={item.url} className={navCls(active)}>
        {item.label}
      </Link>
    );
  }
  const wide = children.length > 4;
  return (
    <div className="relative" onMouseEnter={() => setOpen(item.id)} onMouseLeave={() => setOpen(null)}>
      <button type="button" className={navCls(active)} aria-expanded={open === item.id} aria-haspopup="true" onClick={() => setOpen(open === item.id ? null : item.id)}>
        {item.label}
        <Icon name="chevron-down" className={cn('h-3.5 w-3.5 transition-transform', open === item.id && 'rotate-180')} />
      </button>
      {open === item.id && (
        <div className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3">
          <div className={cn('rise rounded-3xl border border-white/70 bg-white/95 p-2.5 shadow-[var(--shadow-glass)] backdrop-blur-xl', wide ? 'w-[min(92vw,620px)]' : 'w-[280px]')}>
            <div className={cn('grid gap-0.5', wide && 'sm:grid-cols-2')}>
              {children.map((c) => (
                <Link key={c.id} to={c.url} onClick={() => setOpen(null)} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-softblue">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic transition-colors group-hover:bg-navy group-hover:text-white">
                    <Icon name={c.icon} className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold leading-snug text-navy">{c.label}</span>
                </Link>
              ))}
            </div>
            <Link to={item.url} onClick={() => setOpen(null)} className="mt-2 flex items-center justify-between rounded-2xl bg-mist px-4 py-2.5 text-[13px] font-semibold text-academic hover:bg-softblue">
              Buka halaman {item.label} <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PublicLayout() {
  const { settings, menus, banners } = useSite();
  const { user, me, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');

  const topItems = useMemo(() => menus.filter((m) => !m.parent_id).sort((a, b) => a.sort_order - b.sort_order), [menus]);
  const childrenOf = (id: number) => menus.filter((m) => m.parent_id === id).sort((a, b) => a.sort_order - b.sort_order);

  useEffect(() => {
    setDrawer(false);
    setOpenMenu(null);
    if (location.hash) {
      setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setDrawer(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawer]);

  useEffect(() => {
    startSession();
    track('page_view');
  }, [location.pathname]);

  // Scroll-reveal: elements with [data-reveal] fade/slide in once when they enter the viewport.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).setAttribute('data-in', 'true'); io.unobserve(e.target); } }),
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );
    const scan = () => document.querySelectorAll('[data-reveal]:not([data-in])').forEach((el) => io.observe(el));
    scan();
    const main = document.querySelector('main');
    const mo = new MutationObserver(() => scan());
    if (main) mo.observe(main, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [location.pathname]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term.length < 2) return;
    track('search', { search_term: term });
    setSearchOpen(false);
    navigate(`/cari?q=${encodeURIComponent(term)}`);
  };

  // Statistik pengunjung nyata (endpoint publik tanpa PII). Gagal = tampil keterangan.
  const statsRes = useFetch<any>('/api/stats');
  const stats = statsRes.data;

  // Situs terkait dari Pengaturan (JSON array). Hanya tautan https yang valid.
  const terkait = useMemo<{ label: string; url: string }[]>(() => {
    let arr: any[] = [];
    try { arr = JSON.parse(settings.situs_terkait || '[]'); } catch { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    return arr.filter((s) => s && typeof s.url === 'string' && /^https:\/\//.test(s.url) && typeof s.label === 'string' && s.label.trim()).slice(0, 8)
      .map((s) => ({ label: s.label.trim(), url: s.url }));
  }, [settings.situs_terkait]);

  // Kartu Facebook resmi (plugin Page). Mati/URL salah = tidak dirender sama sekali.
  const fbUrl = (settings.fb_page_url || '').trim();
  const fbOn = settings.fb_plugin_aktif !== 'tidak' && /^https:\/\/(www\.)?facebook\.com\/./.test(fbUrl);

  // Tombol WhatsApp melayang: nomor valid + sakelar aktif dari Pengaturan.
  const waUrl = (settings.whatsapp || '').replace(/\D/g, '').length >= 8 && settings.whatsapp_aktif === 'ya' ? (settings.whatsapp || '').replace(/\D/g, '') : '';

  const portalTarget = me?.isStaff ? '/admin' : '/portal';
  const portalLabel = me?.isStaff ? 'Admin' : 'Portal';

  return (
    <div className="flex min-h-screen flex-col">
      {/* Utility strip */}
      <div className="hidden bg-navy-deep text-white/70 sm:block">
        <div className="container-school flex h-9 items-center justify-between text-[11.5px] font-medium">
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Situs resmi {settings.school_name || 'SMP NEGERI 1 AMLAPURA'}
          </span>
          <div className="flex items-center gap-5">
            <Link to="/informasi/ppid" className="transition-colors hover:text-white">PPID</Link>
            <Link to="/informasi/pengaduan" className="transition-colors hover:text-white">Pengaduan</Link>
            <Link to="/kontak" className="transition-colors hover:text-white">Kontak</Link>
            <a href="/api/sitemap" target="_blank" rel="noreferrer" className="transition-colors hover:text-white">Peta Situs</a>
          </div>
        </div>
      </div>

      {/* Announcement surfaces: alert bar, banner, ticker, floating card, popup (managed in Admin → Banner & Popup) */}
      <AnnouncementCenter items={banners} />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-white shadow-[0_2px_10px_-6px_rgba(16,43,80,0.25)]">
        <div className="container-school flex h-[68px] items-center gap-2 sm:gap-3">
          <Link to="/" className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 xl:flex-none" aria-label="Beranda SMP Negeri 1 Amlapura">
            <SiteLogo className="h-10 w-10 sm:h-11 sm:w-11" />
            <span className="min-w-0 leading-[1.12]">
              <span className="block break-words text-[13px] font-extrabold tracking-tight text-navy sm:text-[15.5px] xl:text-[16px]">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</span>
              <span className="mt-0.5 block truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-academic sm:text-[10px]">{settings.motto ? `Portal Resmi · ${settings.motto}` : 'Portal Resmi Sekolah'}</span>
            </span>
          </Link>

          <nav className="ml-auto hidden items-center gap-0.5 xl:flex" aria-label="Navigasi utama">
            {topItems.map((item) => (
              <DesktopNavItem key={item.id} item={item} children={childrenOf(item.id)} open={openMenu} setOpen={setOpenMenu} pathname={location.pathname} />
            ))}
          </nav>

          <SocialLinks className="hidden 2xl:flex" />

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5 xl:ml-2">
            <button type="button" onClick={() => setSearchOpen(true)} aria-label="Cari di situs" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-softblue hover:text-navy">
              <Icon name="search" className="h-[18px] w-[18px]" />
            </button>
            {user ? (
              <Link to={portalTarget} className="hidden items-center gap-2 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-3.5 transition-colors hover:border-academic/40 sm:inline-flex">
                <Avatar name={me?.profile?.full_name} src={me?.profile?.avatar_url} size="sm" className="h-8 w-8 rounded-lg" />
                <span className="text-[13px] font-semibold text-navy">{portalLabel}</span>
              </Link>
            ) : (
              <Link to="/login" className="hidden h-11 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-royal sm:inline-flex" aria-label="Masuk ke Portal atau Login">
                <Icon name="lock" className="h-4 w-4" /> Portal
              </Link>
            )}
            <button type="button" onClick={() => setDrawer(true)} aria-label="Buka menu navigasi" aria-expanded={drawer} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy xl:hidden">
              <Icon name="menu" className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[70] xl:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div className="absolute inset-0 bg-navy-deep/50 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="absolute right-0 top-0 flex h-full w-[88%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <SiteLogo className="h-9 w-9" />
                <span className="truncate text-sm font-extrabold text-navy">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</span>
              </div>
              <button type="button" onClick={() => setDrawer(false)} aria-label="Tutup menu" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-softblue hover:text-navy">
                <Icon name="x" className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-4 py-4" aria-label="Navigasi mobile">
              <ul className="space-y-1">
                {topItems.map((item) => {
                  const kids = childrenOf(item.id);
                  const isOpen = drawerOpen === item.id;
                  return (
                    <li key={item.id}>
                      <div className="flex items-center gap-1">
                        <Link to={item.url} className="flex flex-1 items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold text-navy hover:bg-softblue">
                          <Icon name={item.icon} className="h-[18px] w-[18px] text-academic" /> {item.label}
                        </Link>
                        {kids.length > 0 && (
                          <button type="button" onClick={() => setDrawerOpen(isOpen ? null : item.id)} aria-expanded={isOpen} aria-label={`Submenu ${item.label}`} className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-softblue">
                            <Icon name="chevron-down" className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
                          </button>
                        )}
                      </div>
                      {kids.length > 0 && isOpen && (
                        <ul className="ml-4 mt-1 space-y-0.5 border-l border-line pl-3">
                          {kids.map((c) => (
                            <li key={c.id}>
                              <Link to={c.url} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-softblue hover:text-navy">
                                <Icon name={c.icon} className="h-4 w-4 text-academic/80" /> {c.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5 rounded-2xl border border-line bg-mist/60 p-2">
                <p className="px-3 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-academic">Tautan Cepat</p>
                <ul className="space-y-0.5">
                  {[
                    { to: '/informasi/ppid', icon: 'file-search', label: 'PPID' },
                    { to: '/informasi/pengaduan', icon: 'message-square-warning', label: 'Pengaduan' },
                    { to: '/kontak', icon: 'mail', label: 'Kontak' },
                    { to: '/kalender', icon: 'calendar-days', label: 'Kalender Akademik' },
                  ].map((l) => (
                    <li key={l.to}>
                      <Link to={l.to} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-white hover:text-navy">
                        <Icon name={l.icon} className="h-4 w-4 text-academic/80" /> {l.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <a href="/api/sitemap" target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-white hover:text-navy">
                      <Icon name="globe" className="h-4 w-4 text-academic/80" /> Peta Situs
                    </a>
                  </li>
                </ul>
              </div>
              <div className="mt-4 px-3">
                <p className="pb-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-academic">Media Sosial Resmi</p>
                <SocialLinks className="flex" />
              </div>
              <p className="mt-4 flex items-center justify-center gap-2 px-3 text-center text-[11.5px] font-semibold text-muted">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> Situs resmi {settings.school_name || 'SMP NEGERI 1 AMLAPURA'}
              </p>
            </nav>
            <div className="space-y-2 border-t border-line p-4 safe-bottom">
              {user ? (
                <>
                  <Link to={portalTarget} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-sm font-semibold text-white">
                    <Icon name="dashboard" className="h-4 w-4" /> Buka {portalLabel}
                  </Link>
                  <Button variant="outline" className="w-full" onClick={() => { void signOut(); setDrawer(false); }}>
                    <Icon name="log-out" className="h-4 w-4" /> Keluar
                  </Button>
                </>
              ) : (
                <Link to="/login" className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-sm font-semibold text-white">
                  <Icon name="lock" className="h-4 w-4" /> Masuk Portal / Login
                </Link>
              )}
              <p className="pt-1 text-center text-[11px] text-muted">Situs resmi {settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Search modal */}
      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Pencarian" description="Cari berita, halaman, pengumuman, agenda, buku, layanan, dan karya siswa." size="md">
        <form onSubmit={submitSearch} className="space-y-4">
          <div className="flex gap-2">
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Contoh: perpustakaan, pengumuman, SPMB" aria-label="Kata kunci pencarian" />
            <Button type="submit" disabled={q.trim().length < 2}>
              <Icon name="search" className="h-4 w-4" /> Cari
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {['pengumuman', 'agenda', 'perpustakaan', 'mading', 'SPMB'].map((s) => (
              <button key={s} type="button" onClick={() => setQ(s)} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-academic/40 hover:text-navy">
                {s}
              </button>
            ))}
          </div>
        </form>
      </Modal>

      <ContentProtection enabled={settings.protect_content === 'true'} />
      <main key={location.pathname} className="page-enter flex-1 pb-32 md:pb-0">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="relative overflow-hidden bg-navy-deep text-white/70">
        <div className="absolute inset-0 bg-[radial-gradient(700px_300px_at_10%_0%,rgba(200,169,91,0.16),transparent_60%),radial-gradient(700px_400px_at_95%_100%,rgba(36,85,138,0.5),transparent_60%)]" />
        <div className="container-school relative pb-28 pt-14 md:pb-14">
          <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
            <div>
              <div className="flex items-center gap-3">
                <SiteLogo className="h-12 w-12" />
                <div>
                  <p className="text-base font-extrabold tracking-tight text-white">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">{settings.motto || 'Portal Resmi Sekolah'}</p>
                </div>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed">{settings.footer_description || 'Platform digital resmi sekolah.'}</p>
              <p className="mt-4 text-xs leading-relaxed text-white/50">Logo, foto, dan konten faktual sekolah masih berupa placeholder dan menunggu konfirmasi resmi.</p>
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Navigasi</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {topItems.slice(0, 7).map((m) => (
                  <li key={m.id}>
                    <Link to={m.url} className="transition-colors hover:text-white">{m.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Layanan</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link to="/informasi/pengaduan" className="hover:text-white">Pengaduan</Link></li>
                <li><Link to="/informasi/ppid" className="hover:text-white">PPID</Link></li>
                <li><Link to="/informasi/buku-tamu" className="hover:text-white">Buku Tamu</Link></li>
                <li><Link to="/informasi/download" className="hover:text-white">Download Center</Link></li>
                <li><Link to="/kalender" className="hover:text-white">Kalender Akademik</Link></li>
                <li><Link to="/alumni" className="hover:text-white">Alumni</Link></li>
                <li><Link to="/barang-hilang" className="hover:text-white">Barang Hilang</Link></li>
                <li><Link to="/spmb" className="hover:text-white">SPMB / PPDB</Link></li>
                <li><Link to="/perpustakaan" className="hover:text-white">Perpustakaan</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Kontak</h3>
              <ul className="allow-copy mt-4 space-y-3 text-sm">
                {[
                  { icon: 'map-pin', value: settings.address },
                  { icon: 'phone', value: settings.phone },
                  { icon: 'mail', value: settings.email },
                  { icon: 'clock', value: settings.office_hours },
                ].filter((x) => (x.value || '').trim()).map((x) => (
                  <li key={x.icon} className="flex gap-2.5"><Icon name={x.icon} className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span>{x.value}</span></li>
                ))}
                {![settings.address, settings.phone, settings.email, settings.office_hours].some((v) => (v || '').trim()) && (
                  <li><Link to="/kontak" className="font-semibold text-white/90 underline underline-offset-2 hover:text-white">Hubungi sekolah melalui halaman kontak</Link></li>
                )}
              </ul>
              <div className="mt-4 flex gap-2">
                {(['instagram', 'facebook', 'tiktok', 'youtube', 'x'] as const).filter((k) => /^https:\/\//.test(settings[k] || '') && settings[`${k}_aktif`] !== 'tidak').map((k) => (
                  <a key={k} href={settings[k]} target="_blank" rel="noopener noreferrer" aria-label={`${k} sekolah`} className="rounded-xl border border-white/15 px-3 py-1.5 text-xs capitalize transition hover:-translate-y-0.5 hover:bg-white/10">{k}</a>
                ))}
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(settings.koordinat || '-8.4336,115.6114')}`} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/15 px-3 py-1.5 text-xs hover:bg-white/10">Petunjuk arah</a>
                <Link to="/ulasan" className="rounded-xl border border-white/15 px-3 py-1.5 text-xs hover:bg-white/10">Ulasan</Link>
              </div>
            </div>
          </div>

          {/* Pita statistik, situs terkait, dan kartu Facebook (angka nyata dari analytics) */}
          <div className="mt-12 grid gap-8 border-t border-white/10 pt-8 lg:grid-cols-[1.1fr_1fr_1.1fr]">
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Statistik</h3>
              {stats ? (
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-white/50">Pengunjung hari ini</dt>
                    <dd className="mt-0.5 font-bold text-white">{stats.today?.visitors ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-white/50">Total pengunjung</dt>
                    <dd className="mt-0.5 font-bold text-white">{stats.total?.visitors ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-white/50">Kunjungan hari ini</dt>
                    <dd className="mt-0.5 font-bold text-white">{stats.today?.page_views ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-white/50">Total kunjungan</dt>
                    <dd className="mt-0.5 font-bold text-white">{stats.total?.page_views ?? 0}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="inline-flex items-center gap-1.5 text-white/50">Pengunjung daring <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /></dt>
                    <dd className="mt-0.5 font-bold text-white">{stats.online ?? 0}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-4 text-sm text-white/50">Statistik pengunjung akan tampil setelah layanan analytics aktif. Angka tidak pernah dipalsukan.</p>
              )}
            </div>
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Situs Terkait</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {terkait.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">{s.label}</a>
                  </li>
                ))}
              </ul>
            </div>
            {fbOn && (
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Facebook</h3>
                <div className="mt-4 overflow-hidden rounded-2xl border border-white/15 bg-white">
                  <iframe
                    title={`Halaman Facebook ${settings.school_name || 'SMP Negeri 1 Amlapura'}`}
                    src={`https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(fbUrl)}&tabs=timeline&width=340&height=500&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=true`}
                    width={340}
                    height={500}
                    style={{ border: 'none', overflow: 'hidden', width: '100%' }}
                    scrolling="no"
                    allow="encrypted-media"
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
                <p className="mt-2 text-xs text-white/50">Kartu resmi dari Facebook. Ikuti halaman untuk pembaruan kegiatan sekolah.</p>
              </div>
            )}
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/50 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="flex items-center gap-2 font-semibold text-white/80"><span className="h-1.5 w-1.5 rounded-full bg-gold" /> Situs resmi {settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
              <p className="mt-1">{settings.watermark || '© SMP Negeri 1 Amlapura — Situs resmi sekolah.'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link to="/informasi/ppid" className="hover:text-white">PPID</Link>
              <Link to="/informasi/pengaduan" className="hover:text-white">Pengaduan</Link>
              <Link to="/kontak" className="hover:text-white">Kontak</Link>
              <a href="/api/sitemap" target="_blank" rel="noreferrer" className="hover:text-white">Peta Situs</a>
              <Link to="/halaman/kebijakan-privasi" className="hover:text-white">Kebijakan Privasi</Link>
              <Link to="/halaman/tentang-website" className="hover:text-white">Tentang Website</Link>
              <Link to="/login" className="hover:text-white">Login</Link>
              <span>v{settings.site_version || '1.0.0'}</span>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <SiteControls />
          </div>
        </div>
      </footer>

      {/* Tombol WhatsApp resmi (aktif dari Pengaturan; nomor kosong = disembunyikan) */}
      {waUrl && (
        <a
          href={`https://wa.me/${waUrl}?text=${encodeURIComponent('Halo, saya ingin bertanya kepada pengelola situs sekolah.')}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Hubungi sekolah melalui WhatsApp"
          className="wa-float fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[var(--shadow-card)] transition-transform hover:scale-105 md:right-6"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)' }}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-7 w-7">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.347-.347.52-.52.174-.174.232-.298.347-.497.116-.199.058-.372-.006-.521-.064-.148-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
          </svg>
        </a>
      )}

      {/* Mobile floating bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden" aria-label="Navigasi cepat">
        <div className="mx-auto flex max-w-md items-center justify-between gap-1 rounded-2xl border border-white/70 bg-white/85 p-1.5 shadow-[var(--shadow-glass)] backdrop-blur-xl">
          {[
            { to: '/', label: 'Home', icon: 'home', end: true },
            { to: '/berita', label: 'Berita', icon: 'newspaper' },
            { to: '/profil', label: 'Halaman', icon: 'layers' },
            { to: '/mading', label: 'Mading', icon: 'pen-tool' },
            user ? { to: portalTarget, label: me?.isStaff ? 'Admin' : 'Portal', icon: 'user' } : { to: '/login', label: 'Login', icon: 'lock' },
          ].map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end as boolean | undefined} className={({ isActive }) => cn('flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[10.5px] font-semibold transition-colors', isActive ? 'bg-navy text-white' : 'text-slate-500 hover:text-navy')}>
              {({ isActive }) => (
                <>
                  <Icon name={it.icon} className={cn('h-[18px] w-[18px]', isActive && 'text-gold')} />
                  {it.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
