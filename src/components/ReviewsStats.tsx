import { RatingFaceIcon, RATING_LABELS, type RatingFace } from './RatingFaces';
import { cn } from './ui';

export type ReviewStats = {
  total: number;
  average: number;
  counts: Record<string, number>;
  positive: number;
  positivePercent: number;
  verified: number;
  distribution: { rating: number; count: number; percent: number }[];
};

const fmtAvg = (n: number) =>
  new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Number(n) || 0);
const fmtPct = (n: number) => `${Math.round(Number(n) || 0)}%`;

export default function ReviewsStats({ stats, compact = false, className }: { stats?: ReviewStats | null; compact?: boolean; className?: string }) {
  const total = stats?.total || 0;
  const avg = stats?.average || 0;
  const positive = stats?.positivePercent || 0;
  const rounded = (Math.round(avg) || 3) as RatingFace;

  return (
    <div className={cn('review-stats', className)}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex items-center gap-3.5">
          {total > 0 ? (
            <RatingFaceIcon rating={rounded} size={compact ? 46 : 58} />
          ) : (
            <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border border-dashed border-line bg-softblue text-xl font-bold text-muted">—</span>
          )}
          <div>
            <p className="font-display text-[34px] font-black leading-none text-navy sm:text-[42px]">{fmtAvg(avg)}</p>
            <p className="mt-1 text-[12.5px] font-semibold text-muted">dari 5 · {total.toLocaleString('id-ID')} ulasan</p>
          </div>
        </div>
        <div className="min-w-[150px] flex-1">
          <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-navy">
            <span>Tingkat kepuasan</span>
            <span className="text-academic">{fmtPct(positive)}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-softblue">
            <div className="h-full rounded-full bg-gradient-to-r from-sky to-gold transition-all duration-700" style={{ width: `${Math.min(100, positive)}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-muted">Ulasan 4–5 bintang dari total ulasan.</p>
        </div>
      </div>

      <ul className={cn('mt-4 space-y-1.5', compact && 'mt-3')}>
        {(stats?.distribution || [5, 4, 3, 2, 1].map((r) => ({ rating: r, count: 0, percent: 0 }))).map((d) => {
          const rating = d.rating as RatingFace;
          return (
            <li key={rating} className="flex items-center gap-2.5">
              <span className="flex w-14 shrink-0 items-center gap-1 text-[11.5px] font-bold text-navy">
                <RatingFaceIcon rating={rating} size={19} /> {rating}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-softblue">
                <div
                  className={cn('h-full rounded-full transition-all duration-700', rating >= 4 ? 'bg-academic' : rating === 3 ? 'bg-gold' : 'bg-rose/70')}
                  style={{ width: `${Math.min(100, d.percent || 0)}%` }}
                />
              </div>
              <span className="w-9 shrink-0 text-right text-[11.5px] font-semibold tabular-nums text-muted">
                {(d.count || 0).toLocaleString('id-ID')}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="mt-2.5 text-[11px] text-muted">
        {total > 0 ? (
          <>{stats?.verified ? `${stats.verified.toLocaleString('id-ID')} ulasan bercentang biru · ` : ''}{RATING_LABELS[rounded]} berdasarkan {total.toLocaleString('id-ID')} ulasan nyata.</>
        ) : (
          'Belum ada ulasan. Statistik akan tampil setelah ulasan pertama masuk.'
        )}
      </p>
    </div>
  );
}
