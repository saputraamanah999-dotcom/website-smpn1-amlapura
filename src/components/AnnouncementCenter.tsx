import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { cn } from './ui';
import AnnouncementPopupCard, { BANNER_PALETTE } from './AnnouncementPopupCard';
import { useMediaQuery } from '../lib/hooks';
import { track } from '../lib/analytics';

export type BannerItem = {
  id: number;
  title: string;
  body?: string | null;
  display_type?: string | null;
  category?: string | null;
  priority?: string | null;
  image_url?: string | null;
  alt_text?: string | null;
  cta_label?: string | null;
  cta_url?: string | null;
  color?: string | null;
  device_target?: string | null;
  page_target?: string | null;
  frequency?: string | null;
  target_audience?: string | null;
  updated_at?: string | null;
};

const DISMISS_KEY = 'smpn1_banners_dismissed_v2';
const SEEN_PREFIX = 'smpn1_banner_seen_v2_';

/**
 * A banner "version" changes whenever the admin edits the banner
 * (`updated_at`), so edited popups/banners appear again for visitors who
 * previously saw or dismissed the old content.
 */
const versionOf = (b: BannerItem) => `${b.id}:${b.updated_at || '0'}`;

function readDismissed(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(DISMISS_KEY) || '[]');
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

function hasSeen(version: string, frequency?: string | null) {
  try {
    if (frequency === 'always') return false;
    if (frequency === 'day') return localStorage.getItem(`${SEEN_PREFIX}${version}`) === new Date().toISOString().slice(0, 10);
    return sessionStorage.getItem(`${SEEN_PREFIX}${version}`) === '1';
  } catch {
    return false;
  }
}

function markSeen(version: string, frequency?: string | null) {
  try {
    if (frequency === 'always') return;
    if (frequency === 'day') localStorage.setItem(`${SEEN_PREFIX}${version}`, new Date().toISOString().slice(0, 10));
    else sessionStorage.setItem(`${SEEN_PREFIX}${version}`, '1');
  } catch {
    /* storage may be unavailable (private mode) — popup still works */
  }
}

function isExternal(url: string) {
  return /^https?:\/\//i.test(url);
}

function CtaLink({ item, onNavigate, className, children }: { item: BannerItem; onNavigate: () => void; className?: string; children: React.ReactNode }) {
  const url = item.cta_url || '';
  const click = () => {
    track('banner_click', { meta: { id: item.id, title: item.title, type: item.display_type } });
    onNavigate();
  };
  if (isExternal(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" onClick={click} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={url} onClick={click} className={className}>
      {children}
    </Link>
  );
}

/** Public announcement surfaces: alert bar, top banner, ticker, floating card and responsive popup modal. */
export default function AnnouncementCenter({ items }: { items: BannerItem[] }) {
  const location = useLocation();
  const isMobile = useMediaQuery('(max-width: 639px)');
  const isTablet = useMediaQuery('(min-width: 640px) and (max-width: 1023px)');
  const device = isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop';
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed());
  const [popupOpen, setPopupOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [tickerPaused, setTickerPaused] = useState(false);

  const eligible = useMemo(() => {
    return (items || []).filter((b) => {
      if (dismissed.includes(versionOf(b))) return false;
      if (b.device_target && b.device_target !== 'all' && b.device_target !== device) return false;
      const target = (b.page_target || 'all').trim();
      if (target && target !== 'all') {
        const path = location.pathname;
        const match = target === '/' ? path === '/' : path === target || path.startsWith(`${target.replace(/\/$/, '')}/`);
        if (!match) return false;
      }
      if (b.target_audience && !['public', 'all', 'semua'].includes(b.target_audience)) return false;
      return true;
    });
  }, [items, dismissed, device, location.pathname]);

  const ofType = (type: string) => eligible.filter((b) => (b.display_type || 'banner') === type);
  const banners = ofType('banner');
  const tickers = ofType('ticker');
  const alerts = ofType('alert');
  const cards = ofType('card');
  const floating = ofType('floating_banner')[0];
  const floatingVersion = floating ? versionOf(floating) : '';
  const popup = ofType('popup')[0];
  const popupVersion = popup ? versionOf(popup) : '';

  // Floating photo banner: frekuensi-aware, satu dalam satu waktu, jeda singkat
  // setelah halaman terbuka agar tidak menutupi konten saat load pertama.
  const [floatingOpen, setFloatingOpen] = useState(false);
  useEffect(() => {
    if (!floating) {
      setFloatingOpen(false);
      return;
    }
    if (hasSeen(floatingVersion, floating.frequency)) {
      setFloatingOpen(false);
      return;
    }
    const t = setTimeout(() => {
      setFloatingOpen(true);
      markSeen(floatingVersion, floating.frequency);
      track('banner_view', { meta: { id: floating.id, title: floating.title, type: 'floating_banner' } });
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floatingVersion, location.pathname, tick]);


  // Popup: frequency-aware, one at a time, re-evaluated on route change and when the admin edits the banner.
  useEffect(() => {
    if (!popup) {
      setPopupOpen(false);
      return;
    }
    if (hasSeen(popupVersion, popup.frequency)) {
      setPopupOpen(false);
      return;
    }
    const t = setTimeout(() => {
      setPopupOpen(true);
      markSeen(popupVersion, popup.frequency);
      track('banner_view', { meta: { id: popup.id, title: popup.title, type: 'popup' } });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popupVersion, location.pathname, tick]);

  // Track impressions for the always-visible surfaces once per route.
  useEffect(() => {
    const visible = [...alerts, ...banners, ...tickers, ...cards];
    visible.slice(0, 3).forEach((b) => track('banner_view', { meta: { id: b.id, title: b.title, type: b.display_type } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, items.length]);

  useEffect(() => {
    if (!popupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopupOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [popupOpen]);

  const dismissForever = useCallback((b: BannerItem) => {
    const v = versionOf(b);
    const next = [...new Set([...readDismissed(), v])];
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    setDismissed(next);
    setPopupOpen(false);
    setFloatingOpen(false);
  }, []);

  const closePopup = () => {
    setPopupOpen(false);
    setTick((t) => t + 1);
  };

  const closeFloating = () => {
    setFloatingOpen(false);
    setTick((t) => t + 1);
  };

  const alert = alerts[0];
  const banner = banners[0];
  // Papan iklan berjalan: SEMUA pengumuman tipe ticker digabung, berulang
  // dua kali agar gulungan ke kiri terlihat tak terputus.
  const tickerItems = tickers.slice(0, 6);
  const tickerLoop = tickerItems.length ? [...tickerItems, ...tickerItems] : [];
  const card = cards[0];
  const a = alert ? BANNER_PALETTE[alert.color || 'red'] || BANNER_PALETTE.red : BANNER_PALETTE.red;
  const b = banner ? BANNER_PALETTE[banner.color || 'gold'] || BANNER_PALETTE.gold : BANNER_PALETTE.gold;

  return (
    <>
      {/* Alert bar (highest urgency) */}
      {alert && (
        <div className={cn('relative z-30 border-b', a.bar)} role="alert">
          <div className="container-school flex items-start gap-3 py-2.5 text-[13.5px] sm:items-center">
            <Icon name="warning" className={cn('mt-0.5 h-4 w-4 shrink-0 sm:mt-0', a.icon)} />
            <div className="min-w-0 flex-1 leading-snug">
              <span className="font-bold">{alert.title}</span>
              {alert.body && <span className="ml-1.5 hidden opacity-80 sm:inline">{String(alert.body).replace(/<[^>]*>/g, ' ').slice(0, 140)}</span>}
            </div>
            {alert.cta_url && alert.cta_label && (
              <CtaLink item={alert} onNavigate={() => {}} className="hidden shrink-0 font-semibold underline underline-offset-2 sm:inline">
                {alert.cta_label}
              </CtaLink>
            )}
            <button type="button" onClick={() => dismissForever(alert)} aria-label="Tutup peringatan" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-black/10">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top banner — long titles wrap to two lines on phones; CTA and close button never collide */}
      {banner && (
        <div className={cn('relative z-30 border-b', b.bar)}>
          <div className="container-school flex items-center gap-2 py-1.5 text-[13.5px] sm:gap-3 sm:py-2">
            <Icon name="megaphone" className={cn('h-4 w-4 shrink-0', b.icon)} />
            <p className="min-w-0 flex-1 py-1 font-semibold leading-snug line-clamp-2 sm:line-clamp-1">{banner.title}</p>
            {banner.cta_url && (
              <CtaLink item={banner} onNavigate={() => {}} className="hidden shrink-0 whitespace-nowrap font-semibold underline underline-offset-2 sm:inline">
                {banner.cta_label || 'Selengkapnya'}
              </CtaLink>
            )}
            <button type="button" onClick={() => dismissForever(banner)} aria-label="Tutup pengumuman" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-black/10">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Ticker — papan iklan berjalan ke kiri, semua pengumuman aktif */}
      {tickerItems.length > 0 && (
        <div className="relative z-30 overflow-hidden border-b border-line bg-white/90 backdrop-blur">
          <div className="container-school flex items-center gap-3 py-1 text-[13px] text-navy">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-softblue px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-academic">
              <Icon name="radio" className="h-3.5 w-3.5" /> Info
            </span>
            <button type="button" onClick={() => setTickerPaused((p) => !p)} aria-pressed={tickerPaused} aria-label={tickerPaused ? 'Jalankan teks berjalan' : 'Jeda teks berjalan'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-softblue hover:text-navy">
              <Icon name={tickerPaused ? 'play' : 'pause'} className="h-4 w-4" />
            </button>
            <div className="relative min-w-0 flex-1 overflow-hidden py-1.5">
              <div className="ticker-track whitespace-nowrap" style={{ animationPlayState: tickerPaused ? 'paused' : 'running' }}>
                {tickerLoop.map((t, i) => (
                  <span key={`${t.id}-${i}`} className="inline-flex items-center font-medium">
                    {t.title}
                    {t.cta_url && (
                      <Link to={t.cta_url} onClick={() => track('banner_click', { meta: { id: t.id, title: t.title, type: 'ticker' } })} className="ml-2 font-semibold text-academic underline underline-offset-2">
                        {t.cta_label || 'Selengkapnya'}
                      </Link>
                    )}
                    <span className="mx-6 text-slate-300" aria-hidden="true">•</span>
                  </span>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => dismissForever(tickerItems[0])} aria-label="Tutup papan berjalan" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-softblue hover:text-navy">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating card (tablet/desktop only so it never covers the mobile bottom nav) */}
      {card && (
        <div className="pointer-events-none fixed bottom-6 right-6 z-30 hidden w-[340px] sm:block">
          <div className="pointer-events-auto rise overflow-hidden rounded-3xl border border-white/70 bg-white/90 shadow-[var(--shadow-glass)] backdrop-blur-xl">
            <div className={cn('flex items-center gap-2 bg-gradient-to-r px-4 py-2.5', (BANNER_PALETTE[card.color || 'navy'] || BANNER_PALETTE.navy).popup)}>
              <Icon name="megaphone" className="h-4 w-4 shrink-0" />
              <p className="min-w-0 flex-1 truncate text-[13px] font-bold">{card.title}</p>
              <button type="button" onClick={() => dismissForever(card)} aria-label="Tutup kartu pengumuman" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-black/10">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              {card.body && <p className="prose-school prose-sm max-h-28 overflow-y-auto">{String(card.body).replace(/<[^>]*>/g, ' ').slice(0, 220)}</p>}
              {card.cta_url && (
                <CtaLink item={card} onNavigate={() => dismissForever(card)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline">
                  {card.cta_label || 'Selengkapnya'} <Icon name="arrow-right" className="h-4 w-4" />
                </CtaLink>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating photo banner — foto dominan, teks opsional; tampil di semua
          perangkat. Di ponsel duduk DI ATAS navigasi bawah agar tidak menutupinya. */}
      {floating && floatingOpen && (
        <div className="pointer-events-none fixed inset-x-4 bottom-[86px] z-[70] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[360px]">
          <div className="rise pointer-events-auto w-full overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[var(--shadow-glass)]">
            {floating.image_url ? (
              <div className="relative">
                <img src={floating.image_url} alt={floating.alt_text || floating.title} className="h-52 w-full object-cover sm:h-56" draggable={false} />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/85 via-navy-deep/15 to-transparent" aria-hidden="true" />
                <button type="button" onClick={closeFloating} aria-label="Tutup banner pengumuman" className="absolute right-2.5 top-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-navy shadow-lg transition-colors hover:bg-white">
                  <Icon name="x" className="h-4.5 w-4.5" />
                </button>
                {floating.title && (
                  <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 p-4">
                    <span className="mb-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                      <Icon name="megaphone" className="h-3 w-3" /> Info
                    </span>
                    <p className="min-w-0 flex-1 text-right text-[13.5px] font-bold leading-snug text-white drop-shadow">{floating.title}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className={cn('relative flex items-center gap-3 bg-gradient-to-r px-4 py-3', (BANNER_PALETTE[floating.color || 'navy'] || BANNER_PALETTE.navy).popup)}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15"><Icon name="megaphone" className="h-4.5 w-4.5" /></span>
                <p className="min-w-0 flex-1 text-[13px] font-bold">{floating.title}</p>
                <button type="button" onClick={closeFloating} aria-label="Tutup banner pengumuman" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25">
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            )}
            {(floating.body || (floating.cta_url && floating.cta_label)) && (
              <div className="space-y-2.5 px-4 py-3">
                {floating.body && <p className="prose-sm max-h-24 overflow-y-auto text-slate-600">{String(floating.body).replace(/<[^>]*>/g, ' ').slice(0, 220)}</p>}
                {floating.cta_url && floating.cta_label && (
                  <CtaLink item={floating} onNavigate={closeFloating} className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-royal">
                    {floating.cta_label} <Icon name="arrow-right" className="h-4 w-4" />
                  </CtaLink>
                )}
                <button type="button" onClick={() => dismissForever(floating)} className="w-full text-center text-[11px] font-semibold text-slate-400 underline-offset-2 transition-colors hover:text-navy hover:underline">
                  Jangan tampilkan lagi
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Popup modal — bottom sheet on phones (max 85dvh, scrollable body, stacked full-width buttons), centred card on desktop */}
      {popup && popupOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center overflow-y-auto bg-navy-deep/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="announcement-popup-title"
          onMouseDown={(e) => e.target === e.currentTarget && closePopup()}
        >
          <AnnouncementPopupCard item={popup} onClose={closePopup} onDismissForever={() => dismissForever(popup)} />
        </div>
      )}
    </>
  );
}
