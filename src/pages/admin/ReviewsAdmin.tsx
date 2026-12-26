/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useFetch } from '../../lib/hooks';
import { useLiveTables } from '../../lib/realtime';
import { del, put } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, Textarea, Toggle, useToast, cn } from '../../components/ui';
import { RatingFaceIcon, RATING_LABELS, type RatingFace } from '../../components/RatingFaces';
import VerifiedBadge from '../../components/VerifiedBadge';
import ReviewsStats, { type ReviewStats } from '../../components/ReviewsStats';
import Icon from '../../components/Icon';

export default function ReviewsAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const statsRes = useFetch<{ stats: ReviewStats; recent: any[] }>('/api/reviews?stats=1');
  const listRes = useFetch<{ data: any[] }>('/api/reviews');
  const reloadStats = statsRes.reload;
  const reloadList = listRes.reload;
  const [reply, setReply] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState('');

  // REALTIME: ulasan baru dan balasan tampil seketika di panel admin juga.
  useLiveTables(['reviews'], () => { reloadList(); }, 6000);
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') { reloadList(); } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [reloadList]);

  if (!can('settings.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Halaman ulasan memerlukan izin settings.manage (Super Admin / Administrator Website)." />
      </Card>
    );
  }

  const list = listRes.data?.data || [];
  const filtered = q.trim() ? list.filter((r) => (r.name || '').toLowerCase().includes(q.toLowerCase()) || (r.body || '').toLowerCase().includes(q.toLowerCase())) : list;
  const stats = statsRes.data?.stats;

  const refreshAll = async () => {
    await Promise.all([reloadStats(), reloadList()]);
  };

  const toggleVerified = async (r: any) => {
    setBusy(`verify-${r.id}`);
    try {
      await put('/api/reviews', { id: r.id, is_verified: !r.is_verified });
      toast.success(r.is_verified ? 'Centang biru dihapus.' : 'Centang biru diberikan.');
      await refreshAll();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengubah centang biru.');
    } finally {
      setBusy(null);
    }
  };

  const saveReply = async (r: any) => {
    setBusy(`reply-${r.id}`);
    try {
      await put('/api/reviews', { id: r.id, reply: reply[r.id] ?? r.reply ?? '' });
      toast.success('Balasan disimpan.');
      await refreshAll();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan balasan.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (r: any) => {
    if (!window.confirm(`Hapus ulasan dari "${r.name}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(`del-${r.id}`);
    try {
      await del('/api/reviews', { id: r.id });
      toast.success('Ulasan dihapus.');
      await refreshAll();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menghapus ulasan.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-academic">Moderasi</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy sm:text-3xl">Ulasan Sekolah</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">Balas ulasan, beri centang biru verifikasi, atau hapus ulasan yang tidak pantas. Statistik di bawah dihitung langsung dari database dan diperbarui otomatis.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refreshAll}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
      </div>

      <Card className="p-5 sm:p-6">
        {statsRes.loading ? <Skeleton className="h-40 w-full" /> : statsRes.error ? <ErrorState message={statsRes.error} onRetry={statsRes.reload} /> : <ReviewsStats stats={stats} compact />}
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-navy">Daftar Ulasan</h2>
            <p className="text-xs text-muted">{filtered.length} dari {list.length} ulasan · {stats?.verified || 0} bercentang biru</p>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama atau isi ulasan…"
            aria-label="Cari ulasan"
            className="min-h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink sm:w-72"
          />
        </div>

        {listRes.loading ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
        ) : listRes.error ? (
          <ErrorState message={listRes.error} onRetry={listRes.reload} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="star" title="Belum ada ulasan" description="Ulasan yang masuk dari pengunjung akan tampil di sini." />
        ) : (
          <div className="space-y-3">
            {filtered.map((r) => {
              const rating = Math.min(5, Math.max(1, Math.round(r.rating))) as RatingFace;
              return (
                <article key={r.id} className="rounded-2xl border border-line bg-mist/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <RatingFaceIcon rating={rating} size={40} />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-[14.5px] font-bold text-navy">{r.name}</p>
                          {r.is_verified && <VerifiedBadge size={16} />}
                          <Badge tone={rating >= 4 ? 'green' : rating === 3 ? 'gold' : 'red'}>{RATING_LABELS[rating]}</Badge>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-muted">{fmtDate(r.created_at)} · {rating} bintang</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-1.5">
                        <span className="text-[11.5px] font-semibold text-navy">Centang biru</span>
                        <Toggle checked={!!r.is_verified} onChange={() => toggleVerified(r)} label={`Centang biru untuk ${r.name}`} disabled={busy === `verify-${r.id}`} />
                      </div>
                      <Button variant="outline" size="sm" onClick={() => remove(r)} disabled={busy === `del-${r.id}`}><Icon name="trash" className="h-4 w-4 text-danger" /> Hapus</Button>
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-line text-[14px] leading-relaxed text-slate-600">{r.body}</p>
                  <div className={cn('mt-3 rounded-xl border p-3', r.reply ? 'border-academic/15 bg-softblue/60' : 'border-line bg-white')}>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-academic">Balasan {`SMP Negeri 1 Amlapura`}</p>
                    <Textarea
                      rows={2}
                      value={reply[r.id] ?? r.reply ?? ''}
                      onChange={(e) => setReply({ ...reply, [r.id]: e.target.value })}
                      placeholder="Tulis balasan resmi…"
                      aria-label={`Balasan untuk ${r.name}`}
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-[11px] text-muted">{r.reply ? `Terakhir dibalas ${fmtDate(r.replied_at)}` : 'Belum dibalas'}</p>
                      <Button size="sm" onClick={() => saveReply(r)} loading={busy === `reply-${r.id}`}><Icon name="save" className="h-4 w-4" /> Simpan balasan</Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
