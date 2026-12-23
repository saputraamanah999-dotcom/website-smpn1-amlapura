/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { RatingFaceIcon } from './RatingFaces';
import VerifiedBadge from './VerifiedBadge';
import ReviewsStats, { type ReviewStats } from './ReviewsStats';
import { useFetch } from '../lib/hooks';
import { fmtDate } from '../lib/format';

type ReviewsPayload = { stats: ReviewStats; recent: any[] };

export default function ReviewsHome({ title = 'Ulasan Warga Sekolah' }: { title?: string }) {
  const { data, loading, error, reload } = useFetch<ReviewsPayload>('/api/reviews?stats=1', []);
  const stats = data?.stats;
  const recent = useMemo(() => (data?.recent || []).slice(0, 3), [data]);

  // "Real-time" praktis: angka diperbarui otomatis tiap 15 detik dan saat tab
  // dibuka kembali, tanpa memaksa pengunjung memuat ulang halaman.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 15000);
    const onVis = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [reload]);

  return (
    <section className="container-school py-12 sm:py-16" id="ulasan" data-reveal aria-label="Ulasan pengunjung">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-[13px] font-semibold text-academic">Kata Mereka</p>
          <h2 className="mt-2 text-balance font-display text-[26px] font-bold leading-tight text-navy sm:text-[36px]">{title}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">Ulasan nyata dari warga sekolah dan pengunjung. Semua angka dihitung langsung dari database, bukan angka karangan.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-muted">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>
            Diperbarui otomatis
          </span>
          <Link to="/ulasan#tulis" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy px-4 text-[13px] font-semibold text-white transition-colors hover:bg-royal">
            <Icon name="pen-tool" className="h-4 w-4" /> Tulis ulasan
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="h-56 animate-pulse rounded-[1.75rem] bg-softblue" />
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-48 animate-pulse rounded-[1.5rem] bg-softblue" />)}
          </div>
        </div>
      ) : error ? (
        <div className="rounded-[1.75rem] border border-line bg-white p-6 text-sm text-muted">
          <p className="font-semibold text-navy">Statistik ulasan belum dapat dimuat.</p>
          <p className="mt-1">{error}</p>
          <button type="button" onClick={reload} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-softblue px-3 py-2 text-[13px] font-semibold text-navy">Coba lagi</button>
        </div>
      ) : !stats || stats.total === 0 ? (
        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-[1.75rem] border border-line bg-white p-6 shadow-[var(--shadow-card)]">
            <ReviewsStats stats={stats} />
            <p className="mt-4 rounded-2xl bg-softblue p-4 text-[14px] leading-relaxed text-navy">Belum ada ulasan. Jadilah yang pertama berbagi pengalaman tentang {`SMP Negeri 1 Amlapura`}.</p>
            <Link to="/ulasan#tulis" className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gold px-4 text-[13px] font-bold text-navy">Buat ulasan pertama <Icon name="arrow-right" className="h-4 w-4" /></Link>
          </div>
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-line bg-tint p-8 text-center">
            <RatingFaceIcon rating={4} size={64} />
            <p className="mt-4 font-display text-[22px] font-bold text-navy">Bagikan kesan Anda</p>
            <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted">Ulasan Anda membantu keluarga lain mengenal sekolah. Pilih wajah bintang yang paling menggambarkan pengalaman Anda.</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-[1.75rem] border border-line bg-white p-6 shadow-[var(--shadow-card)]">
            <ReviewsStats stats={stats} />
            <Link to="/ulasan" className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-academic hover:underline">
              Lihat semua ulasan <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {recent.map((r) => (
              <article key={r.id} className="flex flex-col rounded-[1.5rem] border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <RatingFaceIcon rating={r.rating} size={38} />
                  {r.is_verified && <VerifiedBadge size={16} />}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <p className="line-clamp-1 text-[13.5px] font-bold text-navy">{r.name}</p>
                  {r.is_verified && <VerifiedBadge size={15} />}
                </div>
                <p className="mt-0.5 text-[11px] text-muted">{fmtDate(r.created_at)}</p>
                <p className="mt-2 line-clamp-4 flex-1 text-[13px] leading-relaxed text-slate-600">{r.body}</p>
                {r.reply && (
                  <div className="mt-3 rounded-xl bg-softblue p-2.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-academic">Balasan sekolah</p>
                    <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-navy">{r.reply}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
