import { useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, Pagination, Select, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { get, post, put } from '../../lib/api';
import { fmtDate, statusLabel, statusTone } from '../../lib/format';

const STATUSES = ['received', 'in_progress', 'waiting_info', 'resolved', 'closed'];

export default function ComplaintsAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [status, setStatus] = useState('');
  const [tick, setTick] = useState(0);
  const { data, loading, error, reload } = useFetch<any>(can('services_queue.manage') ? `/api/admin?resource=complaints&limit=12&page=${page}&search=${encodeURIComponent(debounced)}&f_status=${status}` : null, [page, debounced, status, tick]);
  const [openId, setOpenId] = useState<number | null>(null);
  const detail = useFetch<any>(openId ? `/api/admin?resource=complaints&id=${openId}` : null, [openId, tick]);
  const messages = useFetch<any>(openId ? `/api/admin?resource=complaint_messages&f_complaint_id=${openId}&limit=100` : null, [openId, tick]);
  const [reply, setReply] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);

  if (!can('services_queue.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Modul pengaduan memerlukan izin services_queue.manage." />
      </Card>
    );
  }

  const rows: any[] = data?.data || [];
  const c = detail.data?.data;

  const open = async (row: any) => {
    setOpenId(row.id);
    setReply('');
    setNewStatus(row.status);
    setNotes(row.internal_notes || '');
    setAttachmentUrl(null);
  };

  const sendReply = async () => {
    if (!openId) return;
    if (!reply.trim()) return toast.error('Isi balasan wajib diisi.');
    setSending(true);
    try {
      await post('/api/cases', { action: 'complaint:reply', complaint_id: openId, message: reply.trim(), status: newStatus });
      toast.success('Balasan terkirim ke pelapor.');
      setReply('');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengirim balasan.');
    } finally {
      setSending(false);
    }
  };

  const saveNotes = async () => {
    if (!openId) return;
    try {
      await put('/api/admin', { resource: 'complaints', id: openId, internal_notes: notes });
      toast.success('Catatan internal disimpan.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan catatan.');
    }
  };

  const viewAttachment = async () => {
    if (!c?.attachment_path) return;
    try {
      const res = await get<any>(`/api/upload?sign=${encodeURIComponent(c.attachment_path)}`);
      setAttachmentUrl(res.url);
      window.open(res.url, '_blank', 'noopener');
    } catch (e: any) {
      toast.error(e?.message || 'Lampiran tidak dapat dibuka.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Pengaduan</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Pengaduan bersifat rahasia dan tidak pernah dipublikasikan. Balasan petugas tampil pada halaman pelacakan tiket pelapor; catatan internal tidak pernah ditampilkan.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nomor tiket, judul, kategori…" className="pl-10" aria-label="Cari pengaduan" />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-56" aria-label="Filter status">
            <option value="">Semua status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <EmptyState icon="message-square-warning" title="Tidak ada pengaduan" description="Pengaduan yang dikirim melalui halaman publik akan tampil di sini." />
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((r) => (
              <Card
                key={r.id}
                className="flex cursor-pointer flex-col gap-3 p-5 transition-colors hover:border-academic/30 sm:flex-row sm:items-center"
                role="button"
                tabIndex={0}
                aria-label={`Buka detail pengaduan ${r.ticket_code}`}
                onClick={() => open(r)}
                onKeyDown={(e: ReactKeyboardEvent<HTMLDivElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-lg bg-navy px-2 py-1 text-[11px] font-bold tracking-wide text-white">{r.ticket_code}</code>
                    <Badge tone={statusTone(r.status)} dot>{statusLabel(r.status)}</Badge>
                    <Badge tone="blue">{r.category}</Badge>
                    {r.is_anonymous && <Badge tone="slate">Anonim</Badge>}
                    <span className="text-xs text-muted">{fmtDate(r.created_at, true)}</span>
                  </div>
                  <p className="mt-2 text-[15px] font-bold leading-snug text-navy">{r.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-slate-600">{r.description}</p>
                </div>
                <Button size="sm" variant="soft" onClick={(e) => { e.stopPropagation(); open(r); }} className="shrink-0"><Icon name="message-square" className="h-4 w-4" /> Buka</Button>
              </Card>
            ))}
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">Total {data?.count || 0} pengaduan</p>
            <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
          </div>
        </>
      )}

      <Modal open={!!openId} onClose={() => setOpenId(null)} title={c ? `Pengaduan ${c.ticket_code}` : 'Detail Pengaduan'} description={c?.title} size="lg">
        {detail.loading || !c ? (
          <div className="space-y-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded-lg bg-navy px-2 py-1 text-[11px] font-bold tracking-wide text-white">{c.ticket_code}</code>
              <Badge tone={statusTone(c.status)} dot>{statusLabel(c.status)}</Badge>
              <Badge tone="blue">{c.category}</Badge>
              {c.is_anonymous && <Badge tone="slate">Anonim</Badge>}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-mist/60 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Pelapor</p><p className="mt-0.5 text-sm font-semibold text-navy">{c.is_anonymous ? 'Anonim' : c.reporter_name || '—'}</p><p className="text-xs text-muted">{c.is_anonymous ? 'Identitas tidak diminta' : c.reporter_contact || ''}</p></div>
              <div className="rounded-2xl bg-mist/60 px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Kategori &amp; waktu</p><p className="mt-0.5 text-sm font-semibold text-navy">{c.category}</p><p className="text-xs text-muted">{fmtDate(c.created_at, true)}</p></div>
            </div>

            <div className="rounded-2xl border border-line p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Uraian pelapor</p>
              <p className="mt-1.5 whitespace-pre-line text-[14px] leading-relaxed text-slate-700">{c.description}</p>
              {c.attachment_path && (
                <Button variant="outline" size="sm" className="mt-3" onClick={viewAttachment}><Icon name="file-text" className="h-4 w-4" /> Buka lampiran (signed URL 120 detik)</Button>
              )}
              {attachmentUrl && <p className="mt-2 break-all text-[11px] text-muted">URL sementara: {attachmentUrl.slice(0, 80)}…</p>}
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Riwayat percakapan</p>
              <ol className="space-y-3 border-l-2 border-line pl-4">
                {(messages.data?.data || []).map((m: any) => (
                  <li key={m.id} className="relative">
                    <span className={cn('absolute -left-[22px] top-1.5 h-3 w-3 rounded-full border-2 border-white', m.sender === 'petugas' ? 'bg-academic' : 'bg-gold')} />
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{m.sender === 'petugas' ? 'Petugas' : 'Pelapor'} · {fmtDate(m.created_at, true)}</p>
                    <p className="mt-0.5 whitespace-pre-line rounded-2xl bg-mist/60 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-slate-700">{m.message}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-academic/20 bg-softblue/40 p-4">
              <p className="text-[13px] font-bold text-navy">Balas pelapor</p>
              <div className="mt-3 space-y-3">
                <Textarea rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Tulis balasan yang akan tampil pada pelacakan tiket pelapor…" />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <Field label="Status tiket" className="sm:w-56">
                    <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                      {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                    </Select>
                  </Field>
                  <Button onClick={sendReply} loading={sending}><Icon name="send" className="h-4 w-4" /> Kirim Balasan</Button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-gold/30 bg-gold/5 p-4">
              <p className="text-[13px] font-bold text-navy">Catatan internal (tidak tampil ke pelapor)</p>
              <Textarea rows={3} className="mt-3" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan untuk petugas lain…" />
              <Button variant="outline" size="sm" className="mt-3" onClick={saveNotes}><Icon name="save" className="h-4 w-4" /> Simpan Catatan Internal</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
