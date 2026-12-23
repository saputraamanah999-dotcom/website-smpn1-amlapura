import { Link } from 'react-router-dom';
import Icon from './Icon';
import RichText from './RichText';
import { cn } from './ui';
import { track } from '../lib/analytics';
import type { BannerItem } from './AnnouncementCenter';

export const BANNER_PALETTE: Record<string, { bar: string; chip: string; icon: string; popup: string; btn: string }> = {
  navy: { bar: 'border-white/10 bg-navy text-white', chip: 'bg-white/10 text-white border-white/20', icon: 'text-gold', popup: 'from-navy to-royal text-white', btn: 'bg-gold text-navy hover:bg-[#d6b96c]' },
  gold: { bar: 'border-gold/30 bg-[#FBF6EA] text-[#6b5318]', chip: 'bg-white/60 text-[#6b5318] border-gold/30', icon: 'text-gold', popup: 'from-[#FBF6EA] to-white text-[#6b5318]', btn: 'bg-navy text-white hover:bg-royal' },
  teal: { bar: 'border-teal-200 bg-teal-50 text-teal-900', chip: 'bg-white/60 text-teal-900 border-teal-200', icon: 'text-teal-600', popup: 'from-teal-50 to-white text-teal-900', btn: 'bg-navy text-white hover:bg-royal' },
  red: { bar: 'border-red-700/30 bg-[#8f1d14] text-white', chip: 'bg-white/10 text-white border-white/20', icon: 'text-amber-300', popup: 'from-[#8f1d14] to-[#6d150e] text-white', btn: 'bg-gold text-navy hover:bg-[#d6b96c]' },
};

type Props = {
  item: BannerItem;
  onClose?: () => void;
  onDismissForever?: () => void;
  /** When true the card is rendered statically inside the admin preview (no real actions). */
  preview?: boolean;
};

/**
 * The single source of truth for how an announcement popup looks.
 * Used by the live AnnouncementCenter AND by the admin preview, so the
 * preview always matches the real popup. Mobile-first: max 85dvh, scrollable
 * body, full-width stacked buttons that grow with their label.
 */
export default function AnnouncementPopupCard({ item, onClose, onDismissForever, preview = false }: Props) {
  const pal = BANNER_PALETTE[item.color || 'navy'] || BANNER_PALETTE.navy;
  const external = /^https?:\/\//i.test(item.cta_url || '');
  const ctaClass = cn('inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center text-sm font-semibold leading-snug transition-colors sm:w-auto', pal.btn);
  const onCta = () => {
    if (preview) return;
    track('banner_click', { meta: { id: item.id, title: item.title, type: 'popup' } });
    onClose?.();
  };

  return (
    <div className="relative flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/60 bg-white shadow-[var(--shadow-glass)] sm:max-w-lg sm:rounded-3xl">
      {item.image_url ? (
        <div className="relative h-28 shrink-0 overflow-hidden sm:h-44">
          <img src={item.image_url} alt={item.alt_text || item.title} className="h-full w-full object-cover" draggable={false} />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/70 via-transparent to-transparent" />
          {!preview && (
            <button type="button" onClick={onClose} aria-label="Tutup pengumuman" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-navy shadow-lg transition-colors hover:bg-white">
              <Icon name="x" className="h-5 w-5" />
            </button>
          )}
          <span className={cn('absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider backdrop-blur', pal.chip)}>
            <Icon name="megaphone" className="h-3.5 w-3.5" /> Pengumuman
          </span>
        </div>
      ) : (
        <div className={cn('relative flex shrink-0 items-center gap-3 bg-gradient-to-r px-5 py-3.5 sm:px-6', pal.popup)}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15"><Icon name="megaphone" className="h-5 w-5" /></span>
          <p className="min-w-0 flex-1 text-[11px] font-bold uppercase tracking-[0.16em] opacity-80">Pengumuman Sekolah</p>
          {!preview && (
            <button type="button" onClick={onClose} aria-label="Tutup pengumuman" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25">
              <Icon name="x" className="h-5 w-5" />
            </button>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
        <h2 id={preview ? undefined : 'announcement-popup-title'} className="text-balance text-[17px] font-bold leading-snug text-navy sm:text-xl">{item.title}</h2>
        {item.body && <RichText html={item.body} className="prose-sm mt-2.5" />}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-mist/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        {item.cta_url && item.cta_label ? (
          preview ? (
            <span className={cn(ctaClass, 'order-1 sm:order-3')}>{item.cta_label} <Icon name="arrow-right" className="h-4 w-4 shrink-0" /></span>
          ) : external ? (
            <a href={item.cta_url} target="_blank" rel="noopener noreferrer" onClick={onCta} className={cn(ctaClass, 'order-1 sm:order-3')}>
              <span className="min-w-0">{item.cta_label}</span> <Icon name="arrow-right" className="h-4 w-4 shrink-0" />
            </a>
          ) : (
            <Link to={item.cta_url} onClick={onCta} className={cn(ctaClass, 'order-1 sm:order-3')}>
              <span className="min-w-0">{item.cta_label}</span> <Icon name="arrow-right" className="h-4 w-4 shrink-0" />
            </Link>
          )
        ) : null}
        {preview ? (
          <span className="order-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy sm:order-2 sm:w-auto">Tutup</span>
        ) : (
          <button type="button" onClick={onClose} className="order-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy transition-colors hover:bg-softblue sm:order-2 sm:w-auto">
            Tutup
          </button>
        )}
        {preview ? (
          <span className="order-3 inline-flex min-h-11 w-full items-center justify-center px-2 text-center text-xs font-semibold text-slate-500 sm:order-1 sm:w-auto">Jangan tampilkan lagi</span>
        ) : (
          <button type="button" onClick={onDismissForever} className="order-3 inline-flex min-h-11 w-full items-center justify-center px-2 text-center text-xs font-semibold text-slate-500 underline-offset-2 transition-colors hover:text-navy hover:underline sm:order-1 sm:w-auto">
            Jangan tampilkan lagi
          </button>
        )}
      </div>
    </div>
  );
}
