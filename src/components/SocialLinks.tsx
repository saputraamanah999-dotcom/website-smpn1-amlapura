import { useSite } from '../contexts/SiteContext';
import Icon from './Icon';
import { cn } from './ui';

const NAMES = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', x: 'X' } as const;
const ICONS: Record<keyof typeof NAMES, string> = { instagram: 'instagram', facebook: 'facebook', tiktok: 'tiktok', youtube: 'youtube', x: 'twitter' };

/**
 * Tombol media sosial resmi. Hanya tampil bila URL https sudah diisi dan
 * sakelar aktif di Pengaturan Situs. Tidak ada tautan karangan.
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
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-navy transition-all hover:-translate-y-0.5 hover:border-gold hover:bg-navy hover:text-gold"
          >
            <Icon name={ICONS[k]} className="h-[18px] w-[18px]" />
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
          <Icon name={ICONS[k]} className="h-3.5 w-3.5 text-academic" />
          {NAMES[k]}
        </a>
      ))}
    </div>
  );
}
