import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import ImageCropDialog from './ImageCropDialog';
import { uploadFile } from '../lib/api';

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

/* ---------------------------------- Buttons --------------------------------- */
const BTN_BASE = 'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] whitespace-nowrap';
const BTN_VARIANT: Record<string, string> = {
  primary: 'bg-navy text-white hover:bg-royal shadow-[0_12px_26px_-16px_rgba(16,43,80,0.9)]',
  gold: 'bg-gold text-navy hover:bg-[#d6b96c] shadow-[0_12px_26px_-16px_rgba(200,169,91,0.95)]',
  outline: 'border border-line bg-white text-navy hover:border-academic/40 hover:bg-softblue',
  ghost: 'text-navy hover:bg-softblue',
  danger: 'bg-danger text-white hover:bg-[#97190f]',
  soft: 'bg-softblue text-navy hover:bg-[#d9e8fb]',
  white: 'bg-white text-navy hover:bg-white/90 shadow-[0_12px_26px_-16px_rgba(0,0,0,0.4)]',
};
const BTN_SIZE: Record<string, string> = {
  sm: 'min-h-11 px-4 py-2 text-[13.5px]',
  md: 'min-h-11 px-5 py-2.5 text-sm',
  lg: 'min-h-12 px-6 py-3 text-[15px]',
  icon: 'h-11 w-11',
};

export function btn(variant = 'primary', size = 'md', extra = '') {
  return cn(BTN_BASE, BTN_VARIANT[variant] || BTN_VARIANT.primary, BTN_SIZE[size] || BTN_SIZE.md, extra);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string; size?: string; loading?: boolean };

export function Button({ variant = 'primary', size = 'md', loading, children, className, disabled, ...rest }: ButtonProps) {
  return (
    <button className={btn(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <Icon name="loader" className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function LinkButton({ to, variant = 'primary', size = 'md', children, className, external, ...rest }: { to: string; variant?: string; size?: string; children: ReactNode; className?: string; external?: boolean } & Record<string, any>) {
  if (external || /^https?:|^mailto:|^tel:/.test(to)) {
    return (
      <a href={to} className={btn(variant, size, className)} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={btn(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}

/* ---------------------------------- Badges ---------------------------------- */
const TONES: Record<string, string> = {
  navy: 'bg-navy/8 text-navy border-navy/15',
  blue: 'bg-softblue text-academic border-academic/15',
  gold: 'bg-gold/15 text-[#7a5f1c] border-gold/30',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
  white: 'bg-white/15 text-white border-white/25',
};

export function Badge({ tone = 'blue', children, className, dot }: { tone?: keyof typeof TONES | string; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide', TONES[tone] || TONES.blue, className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

export function Card({ children, className, as: As = 'div', ...rest }: { children: ReactNode; className?: string; as?: any } & Record<string, any>) {
  return (
    <As className={cn('rounded-3xl border border-line bg-white shadow-[var(--shadow-card)]', className)} {...rest}>
      {children}
    </As>
  );
}

/* ---------------------------------- Inputs ---------------------------------- */
export function Field({ label, hint, error, required, children, className }: { label?: string; hint?: string; error?: string | null; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      {label && (
        <span className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">
          {label}
          {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && (
        <span className="mt-1 flex items-center gap-1 text-xs font-medium text-danger">
          <Icon name="error" className="h-3.5 w-3.5" />
          {error}
        </span>
      )}
    </label>
  );
}

const INPUT_CLS = 'min-h-11 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] text-ink sm:text-sm placeholder:text-slate-400 transition-colors focus:border-academic focus:outline-none focus:ring-4 focus:ring-academic/10 disabled:bg-slate-50 disabled:text-slate-500';

export function Input({ className, ...rest }: React.ComponentPropsWithRef<'input'>) {
  return <input className={cn(INPUT_CLS, className)} {...rest} />;
}

export function Textarea({ className, rows = 4, ...rest }: React.ComponentPropsWithRef<'textarea'>) {
  return <textarea rows={rows} className={cn(INPUT_CLS, 'leading-relaxed', className)} {...rest} />;
}

export function Select({ className, children, ...rest }: React.ComponentPropsWithRef<'select'>) {
  return (
    <select className={cn(INPUT_CLS, 'appearance-none bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2364748B%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-[length:18px] bg-[right_0.75rem_center] bg-no-repeat pr-10', className)} {...rest}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50', checked ? 'bg-academic' : 'bg-slate-300')}>
      <span className={cn('inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  );
}

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-start gap-2 text-sm text-ink', disabled && 'cursor-not-allowed opacity-60')}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line accent-[#24558A]" />
      {label && <span>{label}</span>}
    </label>
  );
}

/* ---------------------------------- Feedback -------------------------------- */
export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Icon name="loader" className={cn('animate-spin text-academic', className)} />;
}

export function LoadingBlock({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center" role="status">
      <Spinner className="h-7 w-7" />
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} />;
}

export function EmptyState({ icon = 'inbox', title, description, action, className }: { icon?: string; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white/70 px-6 py-12 text-center', className)}>
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-softblue text-academic">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="text-base font-bold text-navy">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message?: string | null; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-3xl border border-red-100 bg-red-50/60 px-6 py-10 text-center', className)} role="alert">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-danger">
        <Icon name="warning" className="h-6 w-6" />
      </span>
      <h3 className="text-base font-bold text-navy">Terjadi kendala saat memuat data</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{message || 'Silakan coba lagi beberapa saat lagi.'}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <Icon name="refresh" className="h-4 w-4" /> Coba lagi
        </Button>
      )}
    </div>
  );
}

export function Notice({ children, tone = 'info', className }: { children: ReactNode; tone?: 'info' | 'gold' | 'warning'; className?: string }) {
  const map = {
    info: 'border-academic/15 bg-softblue/70 text-navy',
    gold: 'border-gold/30 bg-gold/10 text-[#6b5318]',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
  };
  return (
    <div className={cn('flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-relaxed', map[tone], className)}>
      <Icon name={tone === 'info' ? 'info' : 'warning'} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/* ---------------------------------- Toasts ---------------------------------- */
type Toast = { id: number; kind: 'success' | 'error' | 'info'; message: string };
const ToastCtx = createContext<{ success: (m: string) => void; error: (m: string) => void; info: (m: string) => void }>({ success: () => {}, error: () => {}, info: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const value = {
    success: (m: string) => push('success', m),
    error: (m: string) => push('error', m),
    info: (m: string) => push('info', m),
  };
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-white/70 bg-white/90 px-4 py-3 text-sm shadow-[var(--shadow-glass)] backdrop-blur-xl">
            <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', t.kind === 'success' ? 'bg-emerald-100 text-emerald-700' : t.kind === 'error' ? 'bg-red-100 text-red-700' : 'bg-softblue text-academic')}>
              <Icon name={t.kind === 'success' ? 'check' : t.kind === 'error' ? 'error' : 'info'} className="h-4 w-4" />
            </span>
            <p className="flex-1 leading-snug text-ink">{t.message}</p>
            <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-slate-400 hover:text-navy" aria-label="Tutup notifikasi">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------------------------------- Modal ----------------------------------- */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-navy-deep/50 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div className={cn('rise flex max-h-[92vh] w-full flex-col rounded-t-3xl border border-white/60 bg-white shadow-[var(--shadow-glass)] sm:rounded-3xl', widths[size])}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-navy">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 transition-colors hover:bg-softblue hover:text-navy" aria-label="Tutup dialog">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-mist/60 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Hapus', onConfirm, onClose, loading, danger = true }: { open: boolean; title: string; message: string; confirmLabel?: string; onConfirm: () => void; onClose: () => void; loading?: boolean; danger?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={<><Button variant="outline" onClick={onClose} disabled={loading}>Batal</Button><Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button></>}>
      <p className="text-sm leading-relaxed text-slate-600">{message}</p>
    </Modal>
  );
}

/* -------------------------------- Navigation -------------------------------- */
export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  const nums: (number | string)[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-1.5" aria-label="Navigasi halaman">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy disabled:opacity-40" aria-label="Halaman sebelumnya">
        <Icon name="chevron-left" className="h-4 w-4" />
      </button>
      {nums.map((n, i) =>
        n === '…' ? (
          <span key={`e${i}`} className="px-1 text-sm text-muted">…</span>
        ) : (
          <button key={n} type="button" onClick={() => onChange(n as number)} aria-current={n === page ? 'page' : undefined} className={cn('h-11 min-w-11 rounded-xl border px-3 text-sm font-semibold transition-colors', n === page ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy hover:bg-softblue')}>
            {n}
          </button>
        )
      )}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pages} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy disabled:opacity-40" aria-label="Halaman berikutnya">
        <Icon name="chevron-right" className="h-4 w-4" />
      </button>
    </nav>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          {i > 0 && <Icon name="chevron-right" className="h-3.5 w-3.5 opacity-50" />}
          {it.to ? (
            <Link to={it.to} className="opacity-80 transition-opacity hover:opacity-100 hover:underline">
              {it.label}
            </Link>
          ) : (
            <span className="opacity-100">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function PageHero({ title, subtitle, crumbs, children, image, align = 'left' }: { title: string; subtitle?: string; crumbs?: { label: string; to?: string }[]; children?: ReactNode; image?: string; align?: 'left' | 'center' }) {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      {image && <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" loading="lazy" />}
      <div className="absolute inset-0 bg-[radial-gradient(900px_400px_at_85%_-10%,rgba(200,169,91,0.28),transparent_60%),linear-gradient(120deg,#0A1D36_0%,#102B50_45%,#153B68_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      <div className={cn('container-school relative py-12 sm:py-16', align === 'center' && 'text-center')}>
        {crumbs && (
          <div className="mb-4 text-white/70">
            <Breadcrumbs items={crumbs} />
          </div>
        )}
        <h1 className="max-w-4xl text-balance text-3xl font-bold leading-tight sm:text-4xl lg:text-[2.75rem]">{title}</h1>
        {subtitle && <p className={cn('mt-4 max-w-2xl text-[15px] leading-relaxed text-white/75 sm:text-base', align === 'center' && 'mx-auto')}>{subtitle}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, action, align = 'left', light }: { eyebrow?: string; title: string; description?: string; action?: ReactNode; align?: 'left' | 'center'; light?: boolean }) {
  return (
    <div className={cn('mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', align === 'center' && 'sm:flex-col sm:items-center sm:text-center')}>
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto')}>
        {eyebrow && (
          <div className={cn('mb-2.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em]', light ? 'text-gold' : 'text-academic', align === 'center' && 'justify-center')}>
            <span className="h-px w-6 bg-gold" />
            {eyebrow}
          </div>
        )}
        <h2 className={cn('text-balance text-2xl font-bold leading-tight sm:text-[2rem]', light ? 'text-white' : 'text-navy')}>{title}</h2>
        {description && <p className={cn('mt-3 text-[15px] leading-relaxed', light ? 'text-white/70' : 'text-muted')}>{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Accordion({ items }: { items: { id: string | number; q: string; a: string }[] }) {
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <details key={it.id} className="group rounded-2xl border border-line bg-white px-5 py-4 shadow-[var(--shadow-card)] open:border-academic/25">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[15px] font-semibold text-navy [&::-webkit-details-marker]:hidden">
            <span>{it.q}</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-softblue text-academic transition-transform group-open:rotate-180">
              <Icon name="chevron-down" className="h-4 w-4" />
            </span>
          </summary>
          <div className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-slate-600" dangerouslySetInnerHTML={{ __html: it.a }} />
        </details>
      ))}
    </div>
  );
}

export function Tabs({ tabs, active, onChange, className }: { tabs: { key: string; label: string; count?: number }[]; active: string; onChange: (k: string) => void; className?: string }) {
  return (
    <div className={cn('no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-line bg-white p-1.5', className)} role="tablist">
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={active === t.key} onClick={() => onChange(t.key)} className={cn('inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors', active === t.key ? 'bg-navy text-white shadow-[0_10px_20px_-14px_rgba(16,43,80,0.9)]' : 'text-slate-600 hover:bg-softblue hover:text-navy')}>
          {t.label}
          {t.count !== undefined && <span className={cn('rounded-full px-1.5 py-0.5 text-[10px]', active === t.key ? 'bg-white/20' : 'bg-softblue text-academic')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, src, size = 'md', className }: { name?: string | null; src?: string | null; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const sizes = { sm: 'h-9 w-9 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-lg', xl: 'h-24 w-24 text-2xl' };
  const label = String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  if (src) return <img src={src} alt={name || ''} className={cn('rounded-2xl object-cover', sizes[size], className)} loading="lazy" />;
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-academic to-navy font-bold text-white', sizes[size], className)} aria-hidden="true">
      {label}
    </span>
  );
}

export function StatCard({ label, value, icon, hint, tone = 'navy' }: { label: string; value: ReactNode; icon?: string; hint?: string; tone?: 'navy' | 'gold' | 'blue' }) {
  const tones = { navy: 'bg-navy text-white', gold: 'bg-gold text-navy', blue: 'bg-softblue text-academic' };
  return (
    <div className="rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        {icon && <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tones[tone])}><Icon name={icon} className="h-4.5 w-4.5" /></span>}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/* ------------------------------- File uploads ------------------------------- */
export function UploadButton({ folder = 'umum', scope = 'public', accept = 'image/*,application/pdf', label = 'Unggah Berkas', onUploaded, variant = 'outline', size = 'sm', className, aspect, maxDim }: { folder?: string; scope?: 'public' | 'form' | 'private'; accept?: string; label?: string; onUploaded: (url: string, meta: { path: string; name: string; size: number; url: string | null }) => void; variant?: string; size?: string; className?: string; aspect?: number; maxDim?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const toast = useToast();
  const doUpload = async (file: File) => {
    setBusy(true);
    try {
      const res = await uploadFile(file, { folder, scope, aspect, maxDim });
      onUploaded((res.url || res.path) as string, res);
      toast.success('Berkas berhasil diunggah.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengunggah berkas.');
    } finally {
      setBusy(false);
    }
  };
  const handle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (ref.current) ref.current.value = '';
    if (!file) return;
    // Gambar dengan rasio bidang: buka dialog POTONG MANUAL dulu (v5.2) —
    // admin bisa geser/zoom/putar, atau memilih "unggah tanpa potong".
    const cropable = !!aspect && file.type.startsWith('image/') && file.type !== 'image/svg+xml' && file.type !== 'image/gif';
    if (cropable) setCropFile(file);
    else await doUpload(file);
  };
  return (
    <>
      <input ref={ref} type="file" className="hidden" accept={accept} onChange={handle} />
      <Button type="button" variant={variant} size={size} loading={busy} onClick={() => ref.current?.click()} className={className}>
        <Icon name="upload" className="h-4 w-4" /> {label}
      </Button>
      {cropFile && aspect && (
        <ImageCropDialog
          file={cropFile}
          aspect={aspect}
          maxDim={maxDim}
          onCancel={() => setCropFile(null)}
          onConfirm={(f) => {
            setCropFile(null);
            void doUpload(f);
          }}
          onSkip={(f) => {
            setCropFile(null);
            void doUpload(f);
          }}
        />
      )}
    </>
  );
}
