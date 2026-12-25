import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Select, Skeleton, Textarea, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { post } from '../../lib/api';
import { fmtDate, timeAgo } from '../../lib/format';

const STATUS_META: Record<string, { label: string; tone: string }> = {
  pending: { label: 'Menunggu', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  deleted: { label: 'Dihapus', tone: 'slate' },
};

export default function CommentsAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const [replyFor, setReplyFor] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const { data, loading, error, reload } = useFetch<any>(
    can('news.manage') ? `/api/core?op=comments&mode=admin&page=${page}` : null,
    [page]
  );

  const filtered = useMemo(() => {
    const list: any[] = data?.data || [];
    return filter ? list.filter((r) => r.status === filter) : list;
  }, [data, filter]);
  const pages = Number(data?.pages) || 1;

  if (!can('news.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Moderasi komentar berita memerlukan izin news.manage." />
      </Card>
    );
  }

  const moderate = async (c: any, status: string) => {
    setBusyId(c.id);
    try {
      await post('/api/core?op=comments', { action: 'moderate', id: c.id, status });
      toast.success(
        status === 'approved'
          ? 'Komentar disetujui dan kini tampil publik.'
          : status === 'rejected'
            ? 'Komentar ditolak dan disembunyikan dari publik.'
            : 'Komentar telah dihapus.'
      );
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Aksi moderasi gagal.');
    } finally {
      setBusyId(null);
    }
  };

  const sendReply = async (c: any) => {
    if (!replyText.trim()) {
      toast.error('Balasan wajib diisi.');
      return;
    }
    setBusyId(c.id);
    try {
      await post('/api/core?op=comments', { action: 'reply', id: c.id, reply: replyText.trim() });
      toast.success('Balasan admin tersimpan dan tampil pada komentar.');
      setReplyFor(null);
      setReplyText('');
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan balasan.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Komentar Berita</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Moderasi komentar pembaca pada berita: setujui, tolak, hapus, atau balas atas nama sekolah. Komentar baru masuk sebagai “Menunggu” sebelum tampil publik.</p>
        </div>
        <Button variant="outline" size="sm" onClick={reload}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-56" aria-label="Filter status komentar">
            <option value="">Semua status</option>
            <option value="pending">Menunggu</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </Select>
          <p className="text-xs text-muted sm:ml-auto">Total {data?.count || 0} komentar{filter ? ` · ${filtered.length} pada halaman ini` : ''}</p>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data?.available === false ? (
        <EmptyState icon="quote" title="Fitur komentar belum aktif" description="Jalankan migrasi v11 di Supabase untuk membuat tabel news_comments, lalu muat ulang halaman ini." />
      ) : filtered.length === 0 ? (
        <EmptyState icon="quote" title="Tidak ada komentar" description={filter ? 'Tidak ada komentar dengan status yang dipilih pada halaman ini.' : 'Komentar pembaca pada berita akan tampil di sini untuk dimoderasi.'} />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const meta = STATUS_META[c.status] || { label: c.status || '—', tone: 'slate' };
            return (
              <Card key={c.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={meta.tone} dot>{meta.label}</Badge>
                  {c.admin_reply && <Badge tone="blue">Sudah dibalas</Badge>}
                  <span className="text-xs text-muted">{timeAgo(c.created_at)} · {fmtDate(c.created_at, true)}</span>
                </div>

                <div className="mt-3 flex items-start gap-3">
                  <Avatar name={c.name} size="sm" className="h-9 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-[14px] font-bold leading-snug text-navy">
                      <span className="break-words">{c.name || 'Tanpa nama'}</span>
                      <span className="text-[11.5px] font-medium text-muted">{[c.class_name, c.role].filter(Boolean).join(' · ') || 'Umum'}</span>
                    </p>
                    <p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-relaxed text-slate-700">{c.message}</p>
                    {c.news?.title && (
                      <Link to={`/berita/${c.news.slug || ''}`} className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-xl bg-mist/70 px-2.5 py-1.5 text-[12px] font-semibold text-academic transition-colors hover:bg-softblue">
                        <Icon name="newspaper" className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{c.news.title}</span>
                      </Link>
                    )}
                  </div>
                </div>

                {c.admin_reply && (
                  <div className="mt-3 rounded-2xl border border-academic/15 bg-softblue/40 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-academic">Balasan admin</p>
                    <p className="mt-1 whitespace-pre-line break-words text-[13.5px] leading-relaxed text-slate-700">{c.admin_reply}</p>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {c.status === 'pending' && (
                    <>
                      <Button size="sm" loading={busyId === c.id} onClick={() => void moderate(c, 'approved')}><Icon name="check" className="h-4 w-4" /> Setujui</Button>
                      <Button size="sm" variant="danger" disabled={busyId === c.id} onClick={() => void moderate(c, 'rejected')}><Icon name="x" className="h-4 w-4" /> Tolak</Button>
                    </>
                  )}
                  {c.status === 'approved' && (
                    <Button size="sm" variant="danger" loading={busyId === c.id} onClick={() => void moderate(c, 'deleted')}><Icon name="trash" className="h-4 w-4" /> Hapus</Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === c.id}
                    onClick={() => {
                      const opening = replyFor !== c.id;
                      setReplyFor(opening ? c.id : null);
                      setReplyText(opening ? c.admin_reply || '' : '');
                    }}
                  >
                    <Icon name="message-square" className="h-4 w-4" /> Balas
                  </Button>
                </div>

                {replyFor === c.id && (
                  <div className="mt-3 rounded-2xl border border-academic/20 bg-softblue/40 p-4">
                    <p className="text-[13px] font-bold text-navy">Balas komentar ini</p>
                    <Textarea
                      rows={3}
                      className="mt-2.5"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Balasan admin akan tampil di bawah komentar pada halaman berita…"
                      aria-label="Balasan admin"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" loading={busyId === c.id} onClick={() => void sendReply(c)}><Icon name="send" className="h-4 w-4" /> Kirim Balasan</Button>
                      <Button size="sm" variant="ghost" disabled={busyId === c.id} onClick={() => { setReplyFor(null); setReplyText(''); }}>Batal</Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {!loading && !error && data?.available !== false && pages > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Halaman sebelumnya">
            <Icon name="chevron-left" className="h-4 w-4" /> Sebelumnya
          </Button>
          <span className="text-xs font-medium text-muted">Halaman {data?.page || page} dari {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Halaman berikutnya">
            Berikutnya <Icon name="chevron-right" className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
