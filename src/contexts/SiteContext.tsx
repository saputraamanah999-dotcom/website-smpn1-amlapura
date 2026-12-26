import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { get } from '../lib/api';
import { useLiveTables } from '../lib/realtime';

export type MenuItem = { id: number; label: string; url: string; parent_id: number | null; icon?: string | null; sort_order: number; target?: string; is_visible: boolean };
export type Banner = { id: number; title: string; body?: string | null; updated_at?: string | null; display_type?: string | null; priority?: string | null; cta_label?: string | null; cta_url?: string | null; category?: string | null; image_url?: string | null; alt_text?: string | null; color?: string | null; device_target?: string | null; page_target?: string | null; frequency?: string | null; target_audience?: string | null };

type SiteValue = {
  settings: Record<string, string>;
  menus: MenuItem[];
  banners: Banner[];
  loading: boolean;
  refresh: () => void;
};

const SiteContext = createContext<SiteValue>({ settings: {}, menus: [], banners: [], loading: true, refresh: () => {} });

/**
 * Terapkan logo dari Pengaturan Situs ke SELURUH ikon browser: favicon.ico,
 * favicon png/svg, dan apple-touch-icon — sehingga logo yang diunggah admin
 * langsung dipakai di tab browser tanpa perlu build ulang.
 */
function applyLogoToIcons(logo: string) {
  const href = /^https?:\/\//i.test(logo) || logo.startsWith('/') ? logo : `${window.location.origin}${logo}`;
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((el) => {
    el.setAttribute('href', href);
  });
  // Sembunyikan ikon SVG lama bila logo baru bukan SVG agar tidak dipilih browser.
  const svgLink = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]');
  if (svgLink && !/\.svg(\?|$)/i.test(href)) svgLink.remove();
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([
      get<{ data: Record<string, string> }>('/api/content?resource=site_settings').catch((): { data: Record<string, string> } => ({ data: {} })),
      get<{ data: MenuItem[] }>('/api/content?resource=navigation_menus').catch(() => ({ data: [] })),
      get<{ data: Banner[] }>('/api/content?resource=banners').catch(() => ({ data: [] })),
    ]).then(([s, m, b]) => {
      if (!alive) return;
      // Respons API yang tidak valid (mis. fallback HTML saat dev) dianggap kosong,
      // bukan error — situs tetap tampil dengan nilai default.
      const settingsMap = (s && typeof s === 'object' && s.data ? s.data : {}) as Record<string, string>;
      setSettings(settingsMap);
      setMenus((m && Array.isArray(m.data) ? m.data : []) as MenuItem[]);
      setBanners((b && Array.isArray(b.data) ? b.data : []) as Banner[]);
      // Favicon awal mengikuti logo sekolah jika sudah diunggah.
      const logo = (settingsMap.logo_url || '').trim();
      if (logo) applyLogoToIcons(logo);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [tick]);

  // Warna utama dan favicon mengikuti pengaturan Brand (hook di level komponen).
  const warna = settings.warna_utama;
  const logoUrl = settings.logo_url;
  useEffect(() => {
    if (/^#[0-9a-fA-F]{6}$/.test(warna || '')) document.documentElement.style.setProperty('--color-navy', warna);
    else document.documentElement.style.removeProperty('--color-navy');
    if (logoUrl) applyLogoToIcons(logoUrl);
  }, [warna, logoUrl]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // Real-time tanpa refresh: perubahan pengaturan/menu/banner dari Admin
  // langsung terlihat oleh semua pengunjung (websocket Supabase + polling
  // sidik-jari sebagai cadangan).
  useLiveTables(['site_settings', 'navigation_menus', 'banners'], refresh, 6000);

  const value = useMemo(() => ({ settings, menus, banners, loading, refresh }), [settings, menus, banners, loading, refresh]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
