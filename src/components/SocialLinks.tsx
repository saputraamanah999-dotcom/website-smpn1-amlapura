import { useSite } from '../contexts/SiteContext';
import BrandIcon from './BrandIcon';
import { cn } from './ui';

const NAMES = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', x: 'X' } as const;
const ICONS: Record<keyof typeof NAMES, string> = { instagram: 'instagram', facebook: 'facebook', tiktok: 'tiktok', youtube: 'youtube', x: 'x' };

/**
 * Tombol media sosial resmi dengan LOGO MEREK ASLI (SVG bentuk asli
 * YouTube, TikTok, WhatsApp, Instagram, Facebook, X). Hanya tampil bila
 * URL https sudah diisi dan sakelar aktif di Pengaturan Situs.
 */
export default function SocialLinks({ className = '', variant = 'text' }: { className?: string; variant?: 'text' | 'icons' }) {
  const { settings } = useSite();
  const keys = (Object.keys(NAMES) as (keyof typeof NAMES)[]).filter((k) => /^https:\/\//.test(settings[k] || '') && settings[`${k}_aktif`] !== 'tidak');
  if (!keys.length) return null;

  if (variant === 'icons') {
    return (
      <div className={cn('flex flex-wrap items-center gap-2', className)}>
        {keys.map((k) => (
          <a
            key={k}
            href={settings[k]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${NAMES[k]} SMP Negeri 1 Amlapura`}
            title={NAMES[k]}
            className="group flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]"
          >
            {/* Logo merek asli dengan WARNA RESMI platform (YouTube merah,
                Facebook biru, Instagram pink, TikTok hitam, dst.) — bukan lagi
                lingkaran abu-abu generik. */}
            <BrandIcon name={ICONS[k]} className="h-[19px] w-[19px]" colored />
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {keys.map((k) => (
        <a
          key={k}
          href={settings[k]}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-navy transition hover:-translate-y-0.5 hover:border-academic/30"
        >
          <BrandIcon name={ICONS[k]} className="h-3.5 w-3.5" colored />
          {NAMES[k]}
        </a>
      ))}
    </div>
  );
}
