import { useState } from 'react';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, Pagination, Select, Skeleton, Tabs, Textarea, Toggle, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { get, post } from '../../lib/api';
import { fmtDate, statusLabel, statusTone } from '../../lib/format';

const TABS = [
  { key: '', label: 'Semua' }, { key: 'pending', label: 'Menunggu' }, { key: 'approved', label: 'Disetujui' }, { key: 'published', label: 'Terbit' }, { key: 'revision', label: 'Perlu Revisi' }, { key: 'rejected', label: 'Ditolak' }, { key: 'archived', label: 'Arsip' },
];

export default function MadingAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [tick, setTick] = useState(0);
  const { data, loading, error, reload } = useFetch<any>(can('services_queue.manage') ? `/api/admin?resource=student_works&limit=10&page=${page}&f_status=${status}&search=${encodeURIComponent(debounced)}` : null, [status, page, debounced, tick]);
  const [active, setActive] = useState<any | null>(null);
  const [notes, setNotes] = useState('');
  const [featured, setFeatured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fileUrl, setFileUrl] = useState<string | null>(null);

  if (!can('services_queue.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Moderasi mading memerlukan izin services_queue.manage." />
      </Card>
    );
  }

  const rows: any[] = data?.data || [];

  const open = async (w: any) => {
    setActive(w);
    setNotes(w.moderator_notes || '');
    setFeatured(!!w.is_featured);
    setFileUrl(null);
    if (w.file_path) {
      try {
        const res = await get<any>(`/api/upload?sign=${encodeURIComponent(w.file_path)}`);
        setFileUrl(res.url);
      } catch {
        setFileUrl(null);
      }
    }
  };

  const moderate = async (next: string) => {
    if (!active) return;
    setBusy(true);
    try {
      await post('/api/cases', { action: 'work:moderate', id: active.id, status: next, moderator_notes: notes, is_featured: featured });
      toast.success(`Karya ditandai: ${statusLabel(next)}.`);
      setActive(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memoderasi karya.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Mading &amp; Moderasi Karya</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Karya siswa masuk berstatus Menunggu. Berkas lampiran disimpan privat dan baru dipindahkan ke bucket publik saat karya diterbitkan. Semua keputusan tercatat di moderation_logs dan audit log.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
      </div>

      <Tabs tabs={TABS} active={status} onChange={(k) => { setStatus(k); setPage(1); }} />
      <Card className="p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari judul atau nama penulis…" className="pl-10" aria-label="Cari karya" />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <EmptyState icon="pen-tool" title="Tidak ada karya pada status ini" description="Karya yang dikirim siswa melalui halaman Mading akan muncul di sini untuk dimoderasi." />
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((w) => (
              <Card key={w.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-softblue text-academic">
                  {w.file_url && /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(w.file_url) ? <img src={w.file_url} alt="" className="h-full w-full object-cover" /> : <Icon name="pen-tool" className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(w.status)} dot>{statusLabel(w.status)}</Badge>
                    {w.is_featured && <Badge tone="gold">Pilihan</Badge>}
                    {w.file_path && <Badge tone="slate">Lampiran privat</Badge>}
                    <span className="text-xs text-muted">{fmtDate(w.created_at, true)}</span>
                  </div>
                  <p className="mt-1.5 text-[15px] font-bold leading-snug text-navy">{w.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-slate-600">{w.author_name} · {w.author_class} — {w.description}</p>
                </div>
                <Button size="sm" variant="soft" onClick={() => open(w)} className="shrink-0"><Icon name="eye" className="h-4 w-4" /> Tinjau</Button>
              </Card>
            ))}
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">Total {data?.count || 0} karya</p>
            <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
          </div>
        </>
      )}

      <Modal open={!!active} onClose={() => setActive(null)} title={active?.title || 'Tinjau Karya'} description={active ? `${active.author_name} · ${active.author_class}` : ''} size="lg">
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(active.status)} dot>{statusLabel(active.status)}</Badge>
              <span className="text-xs text-muted">Dikirim {fmtDate(active.created_at, true)}</span>
            </div>
            <div className="rounded-2xl border border-line p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Deskripsi</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-slate-700">{active.description}</p>
              {active.content && <RichText html={active.content} className="prose-sm mt-4 border-t border-line pt-3" />}
            </div>
            {active.file_path && (
              <div className="rounded-2xl border border-line p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Lampiran (privat — signed URL 120 detik)</p>
                {fileUrl ? (
                  /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(active.file_path) ? <img src={fileUrl} alt={active.title} className="mt-3 max-h-80 w-full rounded-xl object-contain" /> : <a href={fileUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline"><Icon name="external-link" className="h-4 w-4" /> Buka lampiran</a>
                ) : <p className="mt-2 text-xs text-muted">Menyiapkan tautan…</p>}
              </div>
            )}
            <div className="rounded-2xl border border-line bg-mist/40 p-4">
              <Field label="Catatan moderator" hint="Catatan tampil sebagai panduan bagi penulis bila karya perlu revisi.">
                <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: mohon perbaiki ejaan dan hilangkan nama teman." />
              </Field>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-4 py-3">
                <span className="text-[13px] font-semibold text-navy">Tandai sebagai karya pilihan</span>
                <Toggle checked={featured} onChange={setFeatured} label="Karya pilihan" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" loading={busy} onClick={() => moderate('published')}><Icon name="check" className="h-4 w-4" /> Setujui &amp; Terbitkan</Button>
              <Button variant="soft" loading={busy} onClick={() => moderate('approved')}>Setujui (belum terbit)</Button>
              <Button variant="outline" loading={busy} onClick={() => moderate('revision')}>Minta Revisi</Button>
              <Button variant="danger" loading={busy} onClick={() => moderate('rejected')}>Tolak</Button>
              <Button variant="ghost" loading={busy} onClick={() => moderate('archived')}>Arsipkan</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
