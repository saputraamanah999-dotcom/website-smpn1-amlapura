import { useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, LinkButton, SectionHeading, Skeleton, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { post } from '../../lib/api';

export default function OsisAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const allowed = can('profile.manage');
  const [tick, setTick] = useState(0);
  const cand = useFetch<any>(allowed ? '/api/admin?resource=osis_candidates&limit=50&sort=serial_no&order=asc' : null, [tick]);
  const off = useFetch<any>(allowed ? '/api/admin?resource=osis_officials&limit=50&sort=sort_order&order=asc' : null, [tick]);
  const [period, setPeriod] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Menu OSIS memerlukan izin profile.manage." />
      </Card>
    );
  }

  const candidates: any[] = cand.data?.data || [];
  const officials: any[] = off.data?.data || [];
  const chair = officials.find((o) => /ketua osis/i.test(o.position || '') && !/wakil/i.test(o.position || '') && o.is_published !== false);

  const elect = async (c: any) => {
    setBusy(c.id);
    try {
      await post('/api/osis', { action: 'elect', candidate_id: c.id, period });
      toast.success(`${c.name} ditetapkan sebagai Ketua OSIS. Halaman OSIS kini menampilkan profil resmi.`);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menetapkan Ketua OSIS.');
    } finally {
      setBusy(null);
    }
  };

  const unelect = async () => {
    setBusy(-1);
    try {
      await post('/api/osis', { action: 'unelect' });
      toast.success('Penetapan dibatalkan. Kartu calon tampil kembali di halaman OSIS.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal membatalkan penetapan.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-academic">Konten</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-navy">OSIS — Penetapan Ketua</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-muted">Tidak ada voting daring. Admin menetapkan salah satu calon sebagai Ketua OSIS; tampilan calon di halaman publik otomatis diganti profil resmi. Data calon tetap tersimpan dan dapat diubah.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/admin/cms/osis-candidates" variant="outline" size="sm"><Icon name="users" className="h-4 w-4" /> Kelola Calon</LinkButton>
          <LinkButton to="/admin/cms/osis-officials" variant="outline" size="sm"><Icon name="flag" className="h-4 w-4" /> Kelola Pengurus</LinkButton>
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
        </div>
      </div>

      <Card className="p-6">
        <SectionHeading eyebrow="Status" title={chair ? 'Ketua OSIS sudah ditetapkan' : 'Belum ada Ketua OSIS yang ditetapkan'} description={chair ? 'Halaman publik /osis menampilkan profil resmi di bawah ini.' : 'Halaman publik /osis menampilkan kartu poster calon (tanpa voting).'} />
        {chair ? (
          <div className="flex flex-col gap-4 rounded-3xl border border-line bg-tint/60 p-5 sm:flex-row sm:items-center">
            {chair.photo_url ? <img src={chair.photo_url} alt={chair.name} className="h-24 w-24 shrink-0 rounded-2xl object-cover" /> : <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-navy font-display text-3xl font-bold text-gold">{String(chair.name || '?').slice(0, 1)}</span>}
            <div className="min-w-0 flex-1">
              <Badge tone="gold">Ketua OSIS{chair.period ? ` ${chair.period}` : ''}</Badge>
              <p className="mt-2 font-display text-2xl font-bold text-navy">{chair.name}</p>
              <p className="text-[14px] text-muted">{chair.class_name || ''}</p>
            </div>
            <Button variant="outline" size="sm" onClick={unelect} loading={busy === -1}><Icon name="refresh" className="h-4 w-4" /> Batalkan penetapan</Button>
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line bg-tint/40 p-5 text-[15px] text-slate-600">Pilih salah satu calon di bawah lalu tekan <strong>“Tetapkan sebagai Ketua OSIS”</strong>. Anda juga dapat mengisi periode kepengurusan (opsional).</div>
        )}
        {!chair && (
          <div className="mt-4 max-w-xs"><Field label="Periode kepengurusan (opsional)"><Input value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="2026/2027" /></Field></div>
        )}
      </Card>

      <Card className="p-6">
        <SectionHeading eyebrow="Calon" title="Calon Ketua OSIS" description="Hanya calon berstatus terbit yang tampil di publik. Menetapkan calon tidak menghapus data apa pun." />
        {cand.loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
        ) : cand.error ? (
          <ErrorState message={cand.error} onRetry={cand.reload} />
        ) : candidates.length === 0 ? (
          <EmptyState icon="users" title="Belum ada calon" description="Tambahkan calon Ketua OSIS melalui tombol “Kelola Calon”." action={<LinkButton to="/admin/cms/osis-candidates" size="sm" variant="primary">Tambah Calon</LinkButton>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {candidates.map((c) => (
              <div key={c.id} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)]">
                <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-navy to-academic">
                  {c.photo_url ? <img src={c.photo_url} alt={c.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center font-display text-6xl font-black text-white/25">{String(c.name || '?').replace('[Contoh] ', '').slice(0, 1)}</div>}
                  <span className="absolute left-3 top-3 rounded-full bg-gold px-2.5 py-1 text-[12px] font-bold text-navy">No. {c.serial_no}</span>
                  <span className="absolute right-3 top-3"><Badge tone={c.is_published ? 'green' : 'slate'}>{c.is_published ? 'Terbit' : 'Draf'}</Badge></span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[16px] font-bold leading-snug text-navy">{c.name}</p>
                  <p className="text-[13px] text-muted">{c.class_name || '—'}</p>
                  {c.vision && <p className="mt-2 line-clamp-2 text-[14px] text-slate-600">{c.vision}</p>}
                  <div className="mt-4">
                    {chair && chair.name === c.name ? (
                      <Badge tone="gold">Ketua OSIS terpilih</Badge>
                    ) : (
                      <Button size="sm" className="w-full" loading={busy === c.id} onClick={() => elect(c)} disabled={!c.is_published} title={!c.is_published ? 'Terbitkan calon terlebih dahulu' : undefined}>
                        <Icon name="flag" className="h-4 w-4" /> Tetapkan sebagai Ketua OSIS
                      </Button>
                    )}
                    {!c.is_published && <p className="mt-2 text-[12.5px] text-muted">Calon masih draf — terbitkan dulu melalui “Kelola Calon”.</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
