import { useState } from 'react';
import { cn } from './ui';

/** Truncated text with an accessible "Selengkapnya" toggle (used for long notes in admin tables). */
export default function ExpandableText({ text, lines = 2, className }: { text?: string | null; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const value = String(text || '').trim();
  if (!value) return <span className="text-slate-400">—</span>;
  const long = value.length > 110;
  return (
    <div className={cn('min-w-0', className)}>
      <p className={cn('break-words text-[13px] leading-relaxed text-slate-600', !open && long && (lines === 2 ? 'line-clamp-2' : 'line-clamp-3'))}>{value}</p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-1 inline-flex min-h-8 items-center text-[12px] font-semibold text-academic underline-offset-2 hover:underline">
          {open ? 'Tutup' : 'Selengkapnya'}
        </button>
      )}
    </div>
  );
}
