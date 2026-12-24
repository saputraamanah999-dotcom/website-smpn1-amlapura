import { cn } from './ui';

/** Pemisah bagian elegan: garis emas dengan belah ketupat kecil di tengah.
 *  Tanpa motif bangunan — bersih dan profesional. */
export default function SectionDivider({ className }: { className?: string }) {
  return (
    <div className={cn('container-school', className)} aria-hidden="true">
      <div className="flex items-center gap-3 py-1">
        <span className="section-divider-line h-px flex-1" />
        <svg width="46" height="20" viewBox="0 0 46 20" fill="none" className="shrink-0 text-gold" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 3.4 26.6 10 23 16.6 19.4 10Z" fill="currentColor" fillOpacity="0.14" />
          <circle cx="23" cy="10" r="1.4" fill="currentColor" stroke="none" />
          <path d="M4 10h11M31 10h11" opacity="0.55" strokeDasharray="1 3.4" />
        </svg>
        <span className="section-divider-line h-px flex-1 rotate-180" />
      </div>
    </div>
  );
}
