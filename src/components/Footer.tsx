/* eslint-disable @typescript-eslint/no-explicit-any */
import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useSite } from '../contexts/SiteContext';
import { useFetch } from '../lib/hooks';
import Icon from './Icon';
import SiteLogo from './SiteLogo';
import SocialLinks from './SocialLinks';
import SiteControls from './SiteControls';

const INFO_FALLBACK = [
  { label: 'Pengaduan', to: '/informasi/pengaduan' },
  { label: 'Pengumuman', to: '/informasi/pengumuman' },
  { label: 'Pelayanan', to: '/informasi/layanan' },
  { label: 'FAQ', to: '/informasi/faq' },
  { label: 'Buku Tamu', to: '/informasi/buku-tamu' },
  { label: 'PPID', to: '/informasi/ppid' },
  { label: 'Download', to: '/informasi/download' },
  { label: 'Tautan Penting', to: '/informasi/tautan' },
  { label: 'Live Streaming', to: '/informasi/live' },
];

const SERVICE_LINKS = [
  { to: '/informasi/pengaduan', label: 'Pengaduan' },
  { to: '/informasi/ppid', label: 'PPID' },
  { to: '/informasi/buku-tamu', label: 'Buku Tamu' },
  { to: '/informasi/download', label: 'Download Center' },
  { to: '/kalender', label: 'Kalender Akademik' },
  { to: '/alumni', label: 'Alumni' },
  { to: '/barang-hilang', label: 'Barang Hilang' },
  { to: '/spmb', label: 'SPMB / PPDB' },
  { to: '/perpustakaan', label: 'Perpustakaan' },
  { to: '/ulasan', label: 'Ulasan Sekolah' },
];

export default function Footer() {
  const { settings, menus } = useSite();
  const statsRes = useFetch<any>('/api/stats');
  const stats = statsRes.data;

  const topItems = useMemo(() => menus.filter((m) => !m.parent_id && m.is_visible).sort((a, b) => a.sort_order - b.sort_order), [menus]);
  const childrenOf = (id: number) => menus.filter((m) => m.parent_id === id && m.is_visible).sort((a, b) => a.sort_order - b.sort_order);
  const infoMenu = topItems.find((m) => m.url.startsWith('/informasi'));
  const infoChildren = infoMenu ? childrenOf(infoMenu.id) : [];
  const infoLinks: { id: string | number; label: string; url: string }[] = infoChildren.length
    ? infoChildren.slice(0, 12).map((c) => ({ id: c.id, label: c.label, url: c.url }))
    : INFO_FALLBACK.map((c, i) => ({ id: `fallback-${i}`, label: c.label, url: c.to }));

  const terkait = useMemo<{ label: string; url: string }[]>(() => {
    let arr: any[] = [];
    try { arr = JSON.parse(settings.situs_terkait || '[]'); } catch { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    return arr.filter((s) => s && typeof s.url === 'string' && /^https:\/\//.test(s.url) && typeof s.label === 'string' && s.label.trim()).slice(0, 6)
      .map((s) => ({ label: s.label.trim(), url: s.url }));
  }, [settings.situs_terkait]);

  const fbUrl = (settings.fb_page_url || '').trim();
  const fbOn = settings.fb_plugin_aktif !== 'tidak' && /^https:\/\/(www\.)?facebook\.com\/./.test(fbUrl);

  return (
    <footer className="relative overflow-hidden bg-navy-deep text-white/70">
      <div className="absolute inset-0 bg-[radial-gradient(700px_300px_at_10%_0%,rgba(200,169,91,0.16),transparent_60%),radial-gradient(700px_400px_at_95%_100%,rgba(36,85,138,0.5),transparent_60%)]" aria-hidden="true" />
      <div className="hero-pattern absolute inset-0 opacity-[0.18]" aria-hidden="true" />
      <div className="container-school relative pb-28 pt-14 md:pb-10">
        {/* Sitemap utama */}
        <div className="grid gap-10 lg:grid-cols-[1.45fr_1fr_1fr_1.05fr]">
          <div>
            <div className="flex items-center gap-3">
              <SiteLogo className="h-12 w-12" />
              <div>
                <p className="text-base font-extrabold tracking-tight text-white">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">{settings.motto || 'Portal Resmi Sekolah'}</p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed">{settings.footer_description || 'Platform digital resmi sekolah.'}</p>
            <div className="mt-4">
              <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.18em] text-white/45">Media sosial resmi</p>
              <SocialLinks variant="icons" />
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Navigasi</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {topItems.map((m) => (
                <li key={m.id}>
                  <Link to={m.url} className="transition-colors hover:text-white">{m.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Informasi</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {infoLinks.map((c) => (
                <li key={c.id}>
                  <Link to={c.url} className="transition-colors hover:text-white">{c.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Layanan</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {SERVICE_LINKS.map((s) => (
                <li key={s.to}>
                  <Link to={s.to} className="transition-colors hover:text-white">{s.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Kontak, statistik, situs terkait */}
        <div className="mt-10 grid gap-8 border-t border-white/10 pt-8 lg:grid-cols-[1.1fr_1fr_1.1fr]">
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
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(settings.koordinat || '-8.4336,115.6114')}`} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/15 px-3 py-1.5 text-xs hover:bg-white/10">Petunjuk arah</a>
              <Link to="/ulasan" className="rounded-xl border border-white/15 px-3 py-1.5 text-xs hover:bg-white/10">Ulasan</Link>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Statistik</h3>
            {stats ? (
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div><dt className="text-white/50">Pengunjung hari ini</dt><dd className="mt-0.5 font-bold text-white">{stats.today?.visitors ?? 0}</dd></div>
                <div><dt className="text-white/50">Total pengunjung</dt><dd className="mt-0.5 font-bold text-white">{stats.total?.visitors ?? 0}</dd></div>
                <div><dt className="text-white/50">Kunjungan hari ini</dt><dd className="mt-0.5 font-bold text-white">{stats.today?.page_views ?? 0}</dd></div>
                <div><dt className="text-white/50">Total kunjungan</dt><dd className="mt-0.5 font-bold text-white">{stats.total?.page_views ?? 0}</dd></div>
                <div className="col-span-2"><dt className="inline-flex items-center gap-1.5 text-white/50">Pengunjung daring <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /></dt><dd className="mt-0.5 font-bold text-white">{stats.online ?? 0}</dd></div>
              </dl>
            ) : (
              <p className="mt-4 text-sm text-white/50">Statistik pengunjung akan tampil setelah layanan analytics aktif. Angka tidak pernah dipalsukan.</p>
            )}
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Situs Terkait</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {terkait.map((s) => (
                <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">{s.label}</a></li>
              ))}
            </ul>
            {fbOn && (
              <div className="mt-5 overflow-hidden rounded-2xl border border-white/15 bg-white">
                <iframe
                  title={`Halaman Facebook ${settings.school_name || 'SMP Negeri 1 Amlapura'}`}
                  src={`https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(fbUrl)}&tabs=timeline&width=340&height=300&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false`}
                  width={340}
                  height={300}
                  style={{ border: 'none', overflow: 'hidden', width: '100%' }}
                  scrolling="no"
                  allow="encrypted-media"
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            )}
          </div>
        </div>

        {/* Pita bawah */}
        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-white/50 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="flex items-center gap-2 font-semibold text-white/80"><span className="h-1.5 w-1.5 rounded-full bg-gold" /> Situs resmi {settings.school_name || 'SMP Negeri 1 Amlapura'}</p>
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
          <SocialLinks variant="icons" className="opacity-90" />
        </div>
      </div>
    </footer>
  );
}
