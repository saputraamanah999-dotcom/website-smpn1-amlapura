import { useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, Pagination, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { del, put, uploadFile } from '../../lib/api';
import { fmtBytes, fmtDate } from '../../lib/format';

export default function MediaManager() {
  const { can } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [uploading, setUploading] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ alt_text: '', caption: '', category: '' });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data, loading, error, reload } = useFetch<any>(can('media.manage') ? `/api/admin?resource=media_files&limit=24&page=${page}&search=${encodeURIComponent(debounced)}` : null, [page, debounced, tick]);
  const stats = useFetch<any>(can('media.manage') ? `/api/admin?resource=media_files&limit=100` : null, [tick]);

  if (!can('media.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Role Anda tidak memiliki izin media.manage untuk mengelola media dan storage." />
      </Card>
    );
  }

  const items: any[] = data?.data || [];
  const totalSize = (stats.data?.data || []).reduce((n: number, m: any) => n + (m.size_bytes || 0), 0);

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const list = Array.from(files).slice(0, 8);
    let okCount = 0;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      setUploading(`Mengunggah ${i + 1}/${list.length}: ${f.name}`);
      try {
        await uploadFile(f, { folder: 'media', scope: 'public' });
        okCount++;
      } catch (e: any) {
        toast.error(`${f.name}: ${e?.message || 'gagal diunggah'}`);
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = '';
    if (okCount) toast.success(`${okCount} berkas berhasil diunggah.`);
    setTick((t) => t + 1);
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('URL disalin ke clipboard.');
    } catch {
      toast.error('Gagal menyalin URL.');
    }
  };

  const openEdit = (m: any) => {
    setEditing(m);
    setForm({ alt_text: m.alt_text || '', caption: m.caption || '', category: m.category || '' });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await put('/api/admin', { resource: 'media_files', id: editing.id, ...form });
      toast.success('Metadata media diperbarui.');
      setEditing(null);
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan metadata.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await del(`/api/upload?id=${deleting.id}`, {});
      toast.success('Berkas dihapus.');
      setDeleting(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menghapus berkas.');
    } finally {
      setBusy(false);
    }
  };

  const isImage = (m: any) => (m.mime_type || '').startsWith('image/');

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Media Manager</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Unggah dan kelola berkas di Supabase Storage. Validasi server: MIME, ekstensi, magic bytes, dan ukuran maksimal 3 MB per berkas. Penghapusan diblokir bila berkas masih dipakai konten.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" multiple className="hidden" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,application/pdf" onChange={(e) => void handleFiles(e.target.files)} />
          <Button size="sm" loading={!!uploading} onClick={() => fileRef.current?.click()}><Icon name="upload" className="h-4 w-4" /> Unggah Berkas</Button>
          <Button size="sm" variant="outline" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5"><p className="text-[13px] text-muted">Total berkas</p><p className="mt-1 text-2xl font-bold text-navy">{stats.data?.count ?? '—'}</p></Card>
        <Card className="p-5"><p className="text-[13px] text-muted">Ukuran (100 berkas terbaru)</p><p className="mt-1 text-2xl font-bold text-navy">{fmtBytes(totalSize)}</p></Card>
        <Card className="p-5"><p className="text-[13px] text-muted">Bucket</p><p className="mt-1 text-[13px] font-semibold leading-relaxed text-navy">public-school-assets<br />public-news-media · public-documents<br />private-attachments</p></Card>
      </div>

      {uploading && (
        <div className="flex items-center gap-3 rounded-2xl border border-academic/20 bg-softblue px-4 py-3 text-sm text-navy">
          <Icon name="loader" className="h-4 w-4 animate-spin" /> {uploading}
        </div>
      )}

      <Card className="p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama berkas, folder, atau alt text…" className="pl-10" aria-label="Cari media" />
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState icon="folder" title="Belum ada media" description="Unggah foto atau dokumen pertama Anda. Berkas akan tersimpan di Supabase Storage dan tercatat di media library." action={<Button size="sm" onClick={() => fileRef.current?.click()}><Icon name="upload" className="h-4 w-4" /> Unggah Berkas</Button>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((m) => (
              <Card key={m.id} className="flex flex-col overflow-hidden">
                <div className="relative h-40 bg-mist">
                  {isImage(m) && m.url ? <img src={m.url} alt={m.alt_text || m.file_name} className="h-full w-full object-cover" loading="lazy" /> : (
                    <div className="flex h-full flex-col items-center justify-center text-academic"><Icon name="file-text" className="h-9 w-9 opacity-60" /><span className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{(m.mime_type || '').split('/')[1] || 'berkas'}</span></div>
                  )}
                  <div className="absolute left-2.5 top-2.5"><Badge tone="navy" className="bg-white/90">{m.folder || 'umum'}</Badge></div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="line-clamp-1 text-[13.5px] font-bold text-navy" title={m.file_name}>{m.file_name}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">{fmtBytes(m.size_bytes)} · {fmtDate(m.created_at)}</p>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-slate-600">{m.alt_text || <span className="text-amber-700">Alt text belum diisi</span>}</p>
                  <div className="mt-3 flex items-center gap-1 border-t border-line pt-3">
                    {m.url && <button type="button" onClick={() => copyUrl(m.url)} title="Salin URL" className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy"><Icon name="copy" className="h-4 w-4" /></button>}
                    {m.url && <a href={m.url} target="_blank" rel="noreferrer" title="Buka berkas" className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy"><Icon name="external-link" className="h-4 w-4" /></a>}
                    <button type="button" onClick={() => openEdit(m)} title="Ubah metadata" className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy"><Icon name="pencil" className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setDeleting(m)} title="Hapus" className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-danger"><Icon name="trash" className="h-4 w-4" /></button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">Total {data?.count || 0} berkas</p>
            <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
          </div>
        </>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Metadata Media" description={editing?.file_name} size="md" footer={<><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Batal</Button><Button onClick={saveEdit} loading={saving}>Simpan</Button></>}>
        <div className="space-y-4">
          <Field label="Alt text" hint="Wajib untuk gambar agar aksesibel. Jelaskan isi gambar secara singkat.">
            <Input value={form.alt_text} onChange={(e) => setForm((f) => ({ ...f, alt_text: e.target.value }))} maxLength={200} />
          </Field>
          <Field label="Keterangan (caption)">
            <Textarea rows={2} value={form.caption} onChange={(e) => setForm((f) => ({ ...f, caption: e.target.value }))} maxLength={300} />
          </Field>
          <Field label="Kategori">
            <Input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} maxLength={60} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleting} title="Hapus berkas?" message={deleting ? `Berkas "${deleting.file_name}" akan dihapus dari storage dan media library. Penghapusan akan ditolak bila berkas masih digunakan pada konten.` : ''} onConfirm={confirmDelete} onClose={() => setDeleting(null)} loading={busy} />
    </div>
  );
}
