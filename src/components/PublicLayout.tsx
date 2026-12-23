/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSite, type MenuItem } from '../contexts/SiteContext';
import { useDebounced, useFetch } from '../lib/hooks';
import Icon from './Icon';
import AnnouncementCenter from './AnnouncementCenter';
import SiteLogo from './SiteLogo';
import ContentProtection from './ContentProtection';
import SocialLinks from './SocialLinks';
import Footer from './Footer';
import { Avatar, Button, cn, Input, Modal, Skeleton } from './ui';
import { startSession, track } from '../lib/analytics';

const navCls = (active: boolean) =>
  cn('inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-2 py-2 text-[12.5px] font-semibold transition-colors 2xl:px-2.5', active ? 'bg-softblue text-navy' : 'text-slate-600 hover:bg-softblue/70 hover:text-navy');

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
        <Icon name="chevron-down" className={cn('h-3.5 w-3.5 transition-transform duration-200', open === item.id && 'rotate-180')} />
      </button>
      {open === item.id && (
        <div className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3">
          <div className={cn('rise rounded-3xl border border-white/70 bg-white/95 p-2.5 shadow-[var(--shadow-glass)] backdrop-blur-xl', wide ? 'w-[min(92vw,620px)]' : 'w-[280px]')}>
            <div className={cn('grid gap-0.5', wide && 'sm:grid-cols-2')}>
              {children.map((c) => (
                <Link key={c.id} to={c.url} onClick={() => setOpen(null)} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-softblue">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic transition-colors group-hover:bg-navy group-hover:text-white">
                    <Icon name={c.icon || 'dot'} className="h-4 w-4" />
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
  const dq = useDebounced(q, 300);

  const topItems = useMemo(() => menus.filter((m) => !m.parent_id && m.is_visible).sort((a, b) => a.sort_order - b.sort_order), [menus]);
  const childrenOf = (id: number) => menus.filter((m) => m.parent_id === id && m.is_visible).sort((a, b) => a.sort_order - b.sort_order);

  useEffect(() => {
    const close = setTimeout(() => { setDrawer(false); setOpenMenu(null); }, 0);
    if (location.hash) {
      setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
    return () => clearTimeout(close);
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

  // Pencarian live saat mengetik (debounce 300 ms). Tombol "Cari" tetap membuka
  // halaman hasil lengkap agar pencarian benar-benar berfungsi di semua perangkat.
  const liveRes = useFetch<any>(dq.trim().length >= 2 ? `/api/search?q=${encodeURIComponent(dq.trim())}` : null, [dq]);
  const liveGroups = (liveRes.data?.groups || []) as any[];

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term.length < 2) return;
    track('search', { search_term: term });
    setSearchOpen(false);
    navigate(`/cari?q=${encodeURIComponent(term)}`);
  };

  const openResult = (url: string) => {
    setSearchOpen(false);
    if (/^https?:\/\//.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
    else navigate(url);
  };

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

          <nav className="ml-auto hidden items-center gap-0 xl:flex" aria-label="Navigasi utama">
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
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawer}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy xl:hidden"
            >
              <span className="relative block h-5 w-5" aria-hidden="true">
                <span className={cn('absolute left-0 top-[3px] h-0.5 w-5 rounded bg-navy transition-all duration-300', drawer && 'top-1/2 rotate-45')} />
                <span className={cn('absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 rounded bg-navy transition-all duration-300', drawer && 'opacity-0')} />
                <span className={cn('absolute bottom-[3px] left-0 h-0.5 w-5 rounded bg-navy transition-all duration-300', drawer && 'bottom-auto top-1/2 -rotate-45')} />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer — selalu dirender agar animasi buka/tutup smooth */}
      <div className={cn('fixed inset-0 z-[70] xl:hidden', drawer ? 'pointer-events-auto' : 'pointer-events-none')} role="dialog" aria-modal={drawer} aria-hidden={!drawer} aria-label="Menu navigasi" inert={!drawer}>
        <div className={cn('absolute inset-0 bg-navy-deep/50 backdrop-blur-sm transition-opacity duration-500', drawer ? 'opacity-100' : 'opacity-0')} onClick={() => setDrawer(false)} />
        <aside
          className={cn(
            'absolute right-0 top-0 flex h-full w-[90%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            drawer ? 'translate-x-0' : 'translate-x-full'
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <SiteLogo className="h-9 w-9" />
              <span className="truncate text-sm font-extrabold text-navy">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</span>
            </div>
            <button
              type="button"
              onClick={() => setDrawer(false)}
              aria-label="Tutup menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-transform duration-300 hover:bg-softblue hover:text-navy hover:rotate-90"
            >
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
                    {kids.length ? (
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(isOpen ? null : item.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-semibold text-navy transition-colors hover:bg-softblue"
                      >
                        {item.icon && <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0 text-academic" />}
                        <span className="flex-1">{item.label}</span>
                        <Icon name="chevron-down" className={cn('h-4 w-4 shrink-0 text-slate-500 transition-transform duration-300', isOpen && 'rotate-180')} />
                      </button>
                    ) : (
                      <Link to={item.url} onClick={() => setDrawer(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold text-navy transition-colors hover:bg-softblue">
                        {item.icon && <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0 text-academic" />}
                        {item.label}
                      </Link>
                    )}
                    {kids.length > 0 && (
                      <div className={cn('grid transition-[grid-template-rows] duration-300 ease-out', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                        <div className="min-h-0 overflow-hidden">
                          <ul className="ml-4 mt-1 space-y-0.5 border-l border-line pl-3">
                            <li>
                              <Link to={item.url} onClick={() => setDrawer(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold text-academic hover:bg-softblue">
                                <Icon name="arrow-right" className="h-3.5 w-3.5" /> Buka halaman {item.label}
                              </Link>
                            </li>
                            {kids.map((c) => (
                              <li key={c.id}>
                                <Link to={c.url} onClick={() => setDrawer(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-softblue hover:text-navy">
                                  {c.icon ? <Icon name={c.icon} className="h-4 w-4 text-academic/80" /> : <span className="h-1.5 w-1.5 rounded-full bg-gold" />}
                                  {c.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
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
                  { to: '/ulasan', icon: 'star', label: 'Ulasan Sekolah' },
                ].map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} onClick={() => setDrawer(false)} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-white hover:text-navy">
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
              <SocialLinks variant="icons" />
            </div>
            <p className="mt-4 flex items-center justify-center gap-2 px-3 text-center text-[11.5px] font-semibold text-muted">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> Situs resmi {settings.school_name || 'SMP NEGERI 1 AMLAPURA'}
            </p>
          </nav>
          <div className="space-y-2 border-t border-line p-4 safe-bottom">
            {user ? (
              <>
                <Link to={portalTarget} onClick={() => setDrawer(false)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-sm font-semibold text-white">
                  <Icon name="dashboard" className="h-4 w-4" /> Buka {portalLabel}
                </Link>
                <Button variant="outline" className="w-full" onClick={() => { void signOut(); setDrawer(false); }}>
                  <Icon name="log-out" className="h-4 w-4" /> Keluar
                </Button>
              </>
            ) : (
              <Link to="/login" onClick={() => setDrawer(false)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-sm font-semibold text-white">
                <Icon name="lock" className="h-4 w-4" /> Masuk Portal / Login
              </Link>
            )}
            <p className="pt-1 text-center text-[11px] text-muted">Situs resmi {settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
          </div>
        </aside>
      </div>

      {/* Search modal with live results */}
      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Pencarian" description="Cari berita, halaman, pengumuman, agenda, buku, layanan, dan karya siswa." size="lg">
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

          {q.trim().length < 2 ? (
            <p className="text-xs text-muted">Ketik minimal 2 karakter untuk mencari. Tekan Enter untuk membuka halaman hasil lengkap.</p>
          ) : liveRes.loading ? (
            <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}</div>
          ) : liveRes.error ? (
            <p className="text-sm text-danger">Pencarian live tidak tersedia. Tekan “Cari” untuk membuka halaman hasil. {liveRes.error}</p>
          ) : liveGroups.length === 0 ? (
            <p className="text-sm text-muted">Tidak ada hasil untuk “{dq.trim()}”. Coba kata kunci lain atau tekan “Cari”.</p>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-muted">{liveRes.data?.total || 0} hasil ditemukan — klik untuk membuka.</p>
              {liveGroups.map((g) => (
                <div key={g.type}>
                  <p className="mb-1.5 flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-academic"><span className="h-px w-4 bg-gold" /> {g.type}</p>
                  <div className="space-y-1">
                    {g.items.slice(0, 4).map((it: any, i: number) => (
                      <button
                        key={`${g.type}-${i}`}
                        type="button"
                        onClick={() => openResult(it.url)}
                        className="flex w-full items-start justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5 text-left transition-colors hover:border-academic/30 hover:bg-softblue/40"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-semibold text-navy">{it.title}</span>
                          {it.excerpt && <span className="mt-0.5 block truncate text-[11.5px] text-muted">{it.excerpt}</span>}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-muted">{it.meta}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <button type="submit" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline">
                Lihat semua hasil <Icon name="arrow-right" className="h-4 w-4" />
              </button>
            </div>
          )}
        </form>
      </Modal>

      <ContentProtection enabled={settings.protect_content === 'true'} />
      <main key={location.pathname} className="page-enter flex-1 pb-32 md:pb-0">
        <Outlet />
      </main>

      <Footer />

      {/* Tombol WhatsApp resmi (aktif dari Pengaturan; nomor kosong = disembunyikan) */}
      {(() => {
        const waUrl = (settings.whatsapp || '').replace(/\D/g, '').length >= 8 && settings.whatsapp_aktif === 'ya' ? (settings.whatsapp || '').replace(/\D/g, '') : '';
        if (!waUrl) return null;
        return (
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
        );
      })()}

      {/* Mobile floating bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden" aria-label="Navigasi cepat">
        <div className="mx-auto flex max-w-md items-center justify-between gap-1 rounded-2xl border border-white/70 bg-white/85 p-1.5 shadow-[var(--shadow-glass)] backdrop-blur-xl">
          {[
            { to: '/', label: 'Home', icon: 'home', end: true },
            { to: '/berita', label: 'Berita', icon: 'newspaper' },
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
          <button type="button" onClick={() => setDrawer(true)} className="flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[10.5px] font-semibold text-slate-500 transition-colors hover:text-navy" aria-label="Buka menu lengkap">
            <Icon name="menu" className="h-[18px] w-[18px]" />
            Menu
          </button>
        </div>
      </nav>
    </div>
  );
}
