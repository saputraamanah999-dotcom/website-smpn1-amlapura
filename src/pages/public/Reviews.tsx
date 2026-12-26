/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import { RatingFaceIcon, RATING_LABELS, type RatingFace } from '../../components/RatingFaces';
import StarRatingInput from '../../components/StarRatingInput';
import ReviewCelebration from '../../components/ReviewCelebration';
import VerifiedBadge from '../../components/VerifiedBadge';
import ReviewsStats, { type ReviewStats } from '../../components/ReviewsStats';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Notice, PageHero, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useLiveTables } from '../../lib/realtime';
import { post } from '../../lib/api';
import { fmtDate } from '../../lib/format';

const KEY = 'ulasan_token';
const FILTERS: (RatingFace | 0)[] = [0, 5, 4, 3, 2, 1];
const FILTER_LABELS: Record<number, string> = { 0: 'Semua', 5: '5 bintang', 4: '4 bintang', 3: '3 bintang', 2: '2 bintang', 1: '1 bintang' };

export default function Reviews() {
  const toast = useToast();
  const statsRes = useFetch<{ stats: ReviewStats; recent: any[] }>('/api/reviews?stats=1');
  const listRes = useFetch<{ data: any[] }>('/api/reviews');
  const reloadStats = statsRes.reload;
  const reloadList = listRes.reload;
  const [form, setForm] = useState({ name: '', rating: 5 as RatingFace, body: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [celebrate, setCelebrate] = useState(false);
  const [hasToken] = useState(() => { try { return !!localStorage.getItem(KEY); } catch { return false; } });
  const [filter, setFilter] = useState<number>(0);
  const [visible, setVisible] = useState(6);

  // REALTIME: daftar & angka diperbarui seketika lewat Supabase Realtime
  // (websocket) dengan polling sidik-jari sebagai cadangan — tidak lagi
  // menunggu 15 detik. Balasan sekolah langsung tampil begitu disimpan admin.
  useLiveTables(['reviews'], () => { reloadStats(); reloadList(); }, 6000);
  // Tetap muat ulang saat tab kembali aktif (perangkat tidur dapat melewatkan event).
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') { reloadStats(); reloadList(); } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [reloadStats, reloadList]);

  const changeFilter = (f: number) => { setFilter(f); setVisible(6); };
  const filtered = useMemo(() => {
    const list = listRes.data?.data || [];
    return filter ? list.filter((r) => r.rating === filter) : list;
  }, [listRes.data, filter]);
  const shown = filtered.slice(0, visible);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Nama minimal 2 karakter.');
    if (form.body.trim().length < 5) return setError('Tulis ulasan minimal 5 karakter.');
    setBusy(true);
    try {
      let token: string | null = null;
      try { token = localStorage.getItem(KEY); } catch { /* abaikan */ }
      const r: any = await post('/api/reviews', { ...form, token });
      try { if (r?.token) localStorage.setItem(KEY, r.token); } catch { /* abaikan */ }
      setForm((f) => ({ ...f, body: '' }));
      toast.success('Ulasan berhasil dikirim. Terima kasih!');
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 3200);
      await Promise.all([reloadStats(), reloadList()]);
    } catch (err: any) {
      setError(err?.message || 'Gagal mengirim ulasan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const stats = statsRes.data?.stats;
  const loading = statsRes.loading || listRes.loading;

  return (
    <>
      <Seo title="Ulasan Sekolah — SMP Negeri 1 Amlapura" description="Baca dan tulis ulasan tentang SMP Negeri 1 Amlapura. Statistik rating dihitung langsung dari ulasan nyata." />
      <PageHero
        title="Ulasan Sekolah"
        subtitle="Bagikan pengalaman Anda tentang SMP Negeri 1 Amlapura. Semua ulasan dan rating di halaman ini dihitung langsung dari database."
        crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Ulasan' }]}
      />

      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Form + ringkasan */}
          <div className="space-y-5">
            <Card className="p-5 sm:p-6" id="tulis">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gold/20 text-gold"><Icon name="pen-tool" className="h-5 w-5" /></span>
                <div>
                  <h2 className="text-[19px] font-bold text-navy">Tulis ulasan</h2>
                  <p className="mt-0.5 text-[12.5px] text-muted">Pilih wajah bintang yang paling pas, lalu ceritakan pengalaman Anda.</p>
                </div>
              </div>
              {hasToken && <Notice tone="info" className="mt-4">Anda sudah pernah mengirim ulasan dari perangkat ini. Mengirim ulang akan memperbarui ulasan lama, bukan menambah baris baru.</Notice>}
              {celebrate && (
                <div className="mt-4 rounded-2xl border border-gold/40 bg-gold/5">
                  <p className="pt-3 text-center text-[13.5px] font-bold text-navy">Terima kasih! Ulasan Anda sudah tampil di beranda.</p>
                  <ReviewCelebration onDone={() => setCelebrate(false)} />
                </div>
              )}
              <form onSubmit={submit} className={celebrate ? 'mt-2 space-y-4' : 'mt-4 space-y-4'}>
                <Field label="Nama" required>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama Anda" maxLength={60} autoComplete="name" aria-label="Nama" />
                </Field>
                <div>
                  <span className="mb-1.5 flex items-center gap-1 text-[13px] font-semibold text-navy">Rating <span className="text-danger">*</span></span>
                  <div className="flex flex-wrap items-center gap-3">
                    <StarRatingInput value={form.rating} onChange={(r) => setForm({ ...form, rating: r })} size={42} disabled={busy} />
                    <span className="rating-face-follow" aria-hidden="true"><RatingFaceIcon rating={form.rating} size={46} /></span>
                  </div>
                </div>
                <Field label="Ulasan" required>
                  <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Ceritakan pengalaman Anda di sekolah ini…" maxLength={800} aria-label="Ulasan" />
                  <div className="mt-1 text-right text-[11px] text-muted">{form.body.length}/800</div>
                </Field>
                {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800">{error}</p>}
                <Button type="submit" loading={busy} className="w-full"><Icon name="send" className="h-4 w-4" /> Kirim ulasan</Button>
              </form>
            </Card>

            <Card className="p-5 sm:p-6">
              {statsRes.loading ? <Skeleton className="h-48 w-full" /> : statsRes.error ? <ErrorState message={statsRes.error} onRetry={statsRes.reload} /> : <ReviewsStats stats={stats} compact />}
            </Card>
          </div>

          {/* Daftar ulasan */}
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[22px] font-bold text-navy">Ulasan Pengunjung</h2>
                <p className="text-[12.5px] text-muted">{filtered.length} ulasan{filter ? ` dengan ${FILTER_LABELS[filter]}` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter rating">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => changeFilter(f)}
                    aria-pressed={filter === f}
                    className={cn('min-h-9 rounded-full border px-3 text-[12px] font-semibold transition-colors', filter === f ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}
                  >
                    {FILTER_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
            ) : listRes.error ? (
              <ErrorState message={listRes.error} onRetry={listRes.reload} />
            ) : filtered.length === 0 ? (
              <EmptyState icon="star" title={filter ? `Belum ada ulasan ${FILTER_LABELS[filter]}` : 'Belum ada ulasan'} description="Jadilah yang pertama berbagi pengalaman tentang sekolah ini." />
            ) : (
              <>
                <div className="space-y-3">
                  {shown.map((r) => {
                    const rating = Math.min(5, Math.max(1, Math.round(r.rating))) as RatingFace;
                    return (
                      <article key={r.id} className="rounded-2xl border border-line bg-white p-5 shadow-[var(--shadow-card)]">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <RatingFaceIcon rating={rating} size={42} />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="text-[15px] font-bold text-navy">{r.name}</p>
                                {r.is_verified && <VerifiedBadge size={16} />}
                              </div>
                              <p className="mt-0.5 text-[11.5px] text-muted">{fmtDate(r.created_at)} · {rating} bintang</p>
                            </div>
                          </div>
                          <Badge tone={rating >= 4 ? 'green' : rating === 3 ? 'gold' : 'red'}>{RATING_LABELS[rating]}</Badge>
                        </div>
                        <p className="mt-3 whitespace-pre-line text-[14px] leading-relaxed text-slate-600">{r.body}</p>
                        {r.reply && (
                          <div className="mt-3 rounded-xl bg-softblue p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-academic">Balasan sekolah</p>
                            <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-navy">{r.reply}</p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
                {filtered.length > visible && (
                  <div className="flex justify-center pt-2">
                    <Button variant="outline" onClick={() => setVisible((v) => v + 6)}>Muat lebih banyak ({Math.max(0, filtered.length - visible)} lagi)</Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
