import { useSite } from '../contexts/SiteContext';

const NAMES = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', x: 'X' } as const;

export default function SocialLinks({ className = '' }: { className?: string }) {
  const { settings } = useSite();
  const keys = (Object.keys(NAMES) as (keyof typeof NAMES)[]).filter((k) => /^https:\/\//.test(settings[k] || '') && settings[`${k}_aktif`] !== 'tidak');
  return (
    <div className={`flex-wrap items-center gap-2 ${className}`}>
      {keys.map((k) => <a key={k} href={settings[k]} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-navy transition hover:-translate-y-0.5">{NAMES[k]}</a>)}
    </div>
  );
}
