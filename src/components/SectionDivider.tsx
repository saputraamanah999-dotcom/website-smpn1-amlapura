import { cn } from './ui';

/** Thin candi-bentar (split gate) + lotus divider used between home sections. */
export default function SectionDivider({ className }: { className?: string }) {
  return (
    <div className={cn('container-school', className)} aria-hidden="true">
      <div className="flex items-center gap-3 py-1">
        <span className="section-divider-line h-px flex-1" />
        <svg width="132" height="24" viewBox="0 0 132 24" fill="none" className="shrink-0 text-gold" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
          {/* candi bentar kiri */}
          <path d="M10 20V9l3.2-3.2L16.4 9v11M9 20h8M13.2 5.8V3.6" />
          <path d="M19.5 20V11l2.4-2.4 2.4 2.4v9M18.8 20h6.2" opacity="0.75" />
          {/* teratai tengah */}
          <path d="M66 5.5c3 3.6 3 7.4 0 11-3-3.6-3-7.4 0-11Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M59.5 9.2c3.4.7 5.4 3 6 6.4-3.4-.4-5.6-2.7-6-6.4Z" fill="currentColor" fillOpacity="0.12" />
          <path d="M72.5 9.2c-3.4.7-5.4 3-6 6.4 3.4-.4 5.6-2.7 6-6.4Z" fill="currentColor" fillOpacity="0.12" />
          <path d="M54.5 13.8c3.2-.2 5.8 1 7.6 3.6-3.3.6-6-.4-7.6-3.6Z" opacity="0.8" />
          <path d="M77.5 13.8c-3.2-.2-5.8 1-7.6 3.6 3.3.6 6-.4 7.6-3.6Z" opacity="0.8" />
          <path d="M58 19.2h16" />
          {/* candi bentar kanan (cermin) */}
          <path d="M122 20V9l-3.2-3.2L115.6 9v11M114 20h8M118.8 5.8V3.6" />
          <path d="M112.5 20V11l-2.4-2.4-2.4 2.4v9M106.8 20h6.2" opacity="0.75" />
          <path d="M32 17h18M82 17h18" opacity="0.45" strokeDasharray="1 4" />
        </svg>
        <span className="section-divider-line h-px flex-1 rotate-180" />
      </div>
    </div>
  );
}
