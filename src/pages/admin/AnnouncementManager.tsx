import { useState } from 'react';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import AnnouncementPopupCard, { BANNER_PALETTE } from '../../components/AnnouncementPopupCard';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, Select, Skeleton, Tabs, Textarea, Toggle, UploadButton, cn, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { del, post, put, qs } from '../../lib/api';
import { fmtDate, fmtDateTimeLocal, statusLabel, statusTone } from '../../lib/format';

type Banner = any;

const TYPES = [
  { key: '', label: 'Semua' }, { key: 'banner', label: 'Banner Atas' }, { key: 'popup', label: 'Popup' },
  { key: 'ticker', label: 'Ticker' }, { key: 'alert', label: 'Alert Bar' }, { key: 'card', label: 'Kartu Melayang' },
  { key: 'floating_banner', label: 'Banner Melayang Foto' },
];
const TYPE_LABEL: Record<string, string> = { banner: 'Banner Atas', popup: 'Popup', ticker: 'Ticker', alert: 'Alert Bar', card: 'Kartu Melayang', floating_banner: 'Banner Melayang Foto' };
const TYPE_ICON: Record<string, string> = { banner: 'megaphone', popup: 'square-pen', ticker: 'radio', alert: 'warning', card: 'layers', floating_banner: 'image' };
const COLOR_LABEL: Record<string, string> = { navy: 'Navy (identitas)', gold: 'Emas (hangat)', teal: 'Teal (info)', red: 'Merah (darurat)' };
const DEVICE_LABEL: Record<string, string> = { all: 'Semua perangkat', mobile: 'Ponsel saja', tablet: 'Tablet saja', desktop: 'Desktop saja' };
const FREQ_LABEL: Record<string, string> = { session: 'Sekali per sesi', day: 'Sekali per hari', always: 'Selalu tampil' };

const emptyForm = {
  title: '', body: '', display_type: 'banner', category: 'umum', priority: 'normal', image_url: '', alt_text: '', cta_label: '', cta_url: '',
  color: 'navy', device_target: 'all', page_target: 'all', frequency: 'session', target_audience: 'public', start_date: '', end_date: '', status: 'draft', is_active: true,
};

const PALETTE: Record<string, { bar: string; popup: string; btn: string }> = {
  navy: { bar: 'border-white/10 bg-navy text-white', popup: 'from-navy to-royal text-white', btn: 'bg-gold text-navy' },
  gold: { bar: 'border-gold/30 bg-[#FBF6EA] text-[#6b5318]', popup: 'from-[#FBF6EA] to-white text-[#6b5318]', btn: 'bg-navy text-white' },
  teal: { bar: 'border-teal-200 bg-teal-50 text-teal-900', popup: 'from-teal-50 to-white text-teal-900', btn: 'bg-navy text-white' },
  red: { bar: 'border-red-700/30 bg-[#8f1d14] text-white', popup: 'from-[#8f1d14] to-[#6d150e] text-white', btn: 'bg-gold text-navy' },
};

/**
 * Device-framed preview. Popups reuse the exact same AnnouncementPopupCard as the
 * live site so the admin preview matches production; strips mirror the real markup.
 */
function BannerPreview({ b, device }: { b: Banner; device: 'mobile' | 'desktop' }) {
  const pal = BANNER_PALETTE[b.color || 'navy'] || BANNER_PALETTE.navy;
  const type = b.display_type || 'banner';
  const frame = device === 'mobile' ? 'max-w-[375px]' : 'max-w-full';

  return (
    <div className="w-full rounded-2xl bg-mist p-2 sm:p-3">
      <div className={cn('mx-auto overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-card)] transition-all', frame)}>
        {/* fake site header */}
        <div className="flex items-center gap-2 border-b border-line bg-white px-3 py-2">
          <img src="/logo.png" alt="" className="h-6 w-6" />
          <span className="truncate text-[11px] font-extrabold text-navy">SMP NEGERI 1 AMLAPURA</span>
          <span className="ml-auto hidden h-6 w-16 rounded-lg bg-navy sm:block" />
        </div>

        {type === 'alert' && (
          <div className={cn('flex items-center gap-2 border-b px-3 py-2 text-[12.5px]', pal.bar)}>
            <Icon name="warning" className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 py-1 font-bold leading-snug line-clamp-2">{b.title || 'Judul peringatan'}</span>
            <Icon name="x" className="h-4 w-4 shrink-0 opacity-70" />
          </div>
        )}
        {type === 'banner' && (
          <div className={cn('flex items-center gap-2 border-b px-3 py-1.5 text-[12.5px]', pal.bar)}>
            <Icon name="megaphone" className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 py-1 font-semibold leading-snug line-clamp-2 sm:line-clamp-1">{b.title || 'Judul banner'}</span>
            {b.cta_url && <span className="hidden shrink-0 whitespace-nowrap font-semibold underline sm:inline">{b.cta_label || 'Selengkapnya'}</span>}
            <Icon name="x" className="h-4 w-4 shrink-0 opacity-70" />
          </div>
        )}
        {type === 'ticker' && (
          <div className="flex items-center gap-2 border-b border-line bg-white px-3 py-1.5 text-[12px] text-navy">
            <span className="shrink-0 rounded-full bg-softblue px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-academic">Info</span>
            <span className="min-w-0 flex-1 truncate font-medium">{b.title || 'Teks ticker berjalan…'}</span>
            <Icon name="x" className="h-4 w-4 shrink-0 text-slate-400" />
          </div>
        )}

        {type !== 'popup' && (
          <div className="space-y-2 p-4">
            <div className="h-2.5 w-2/3 rounded bg-slate-200" />
            <div className="h-2 w-full rounded bg-slate-100" />
            <div className="h-2 w-5/6 rounded bg-slate-100" />
            {device === 'desktop' && <div className="h-2 w-1/2 rounded bg-slate-100" />}
          </div>
        )}

        {type === 'popup' && (
          <div className="flex items-center justify-center bg-navy-deep/60 p-2 sm:p-4">
            <div className="flex max-h-[420px] w-full justify-center overflow-hidden">
              <AnnouncementPopupCard item={{ ...b, updated_at: b.updated_at || 'preview' }} preview />
            </div>
          </div>
        )}

        {type === 'card' && (
          <div className="mx-3 mb-4 overflow-hidden rounded-2xl border border-line shadow-[var(--shadow-card)]">
            <div className={cn('flex items-center gap-2 bg-gradient-to-r px-3 py-2 text-[12px] font-bold', pal.popup)}><Icon name="megaphone" className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{b.title || 'Judul kartu'}</span><Icon name="x" className="h-3.5 w-3.5 shrink-0 opacity-70" /></div>
            <div className="p-3"><p className="line-clamp-2 text-[12.5px] text-slate-600">{String(b.body || '').replace(/<[^>]*>/g, ' ').slice(0, 120) || 'Isi kartu pengumuman…'}</p>{b.cta_url && <span className={cn('mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold', pal.btn)}>{b.cta_label || 'Selengkapnya'} <Icon name="arrow-right" className="h-3.5 w-3.5" /></span>}</div>
          </div>
        )}

        {type === 'floating_banner' && (
          <div className="relative mx-3 mb-4 overflow-hidden rounded-2xl border border-line shadow-[var(--shadow-card)]">
            {b.image_url ? (
              <>
                <img src={b.image_url} alt={b.alt_text || ''} className="h-40 w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/85 via-navy-deep/15 to-transparent" />
                <Icon name="x" className="absolute right-2 top-2 h-3.5 w-3.5 rounded-full bg-white/90 p-1 text-navy" />
                <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 p-3">
                  <span className="rounded-full border border-white/20 bg-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">Info</span>
                  <span className="min-w-0 flex-1 text-right text-[12px] font-bold leading-snug text-white">{b.title || 'Judul singkat (opsional)'}</span>
                </div>
              </>
            ) : (
              <div className="flex h-32 items-center justify-center gap-2 bg-mist text-[12px] font-semibold text-muted"><Icon name="image" className="h-4 w-4" /> Unggah foto untuk banner melayang</div>
            )}
            {(b.body || b.cta_url) && (
              <div className="space-y-1.5 p-3">
                {b.body && <p className="line-clamp-2 text-[12px] text-slate-600">{String(b.body).replace(/<[^>]*>/g, ' ').slice(0, 120)}</p>}
                {b.cta_url && <span className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-navy px-3 text-[12px] font-semibold text-white">{b.cta_label || 'Selengkapnya'} <Icon name="arrow-right" className="h-3.5 w-3.5" /></span>}
              </div>
            )}
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-[11.5px] text-muted">Pratinjau {device === 'mobile' ? 'ponsel (375 px)' : 'desktop'} — {type === 'popup' ? 'komponen yang sama dengan popup asli di situs' : type === 'floating_banner' ? 'banner foto melayang: ponsel di atas navigasi bawah, desktop kanan-bawah' : 'tampilan mengikuti lebar layar pengunjung'}.</p>
    </div>
  );
}

export default function AnnouncementManager() {
  const { can } = useAuth();
  const toast = useToast();
  const allowed = can('announcements.manage');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [tick, setTick] = useState(0);
  const { data, loading, error, reload } = useFetch<any>(allowed ? `/api/admin${qs({ resource: 'banners', limit: 12, page, search: debounced, f_display_type: type })}` : null, [page, debounced, type, tick]);
  const [editing, setEditing] = useState<{ mode: 'create' | 'edit'; row?: Banner } | null>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<Banner | null>(null);
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [deleting, setDeleting] = useState<Banner | null>(null);
  const [busy, setBusy] = useState(false);

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Announcement Manager memerlukan izin announcements.manage." />
      </Card>
    );
  }

  const rows: Banner[] = data?.data || [];

  const openCreate = (display_type = 'banner') => {
    setForm({ ...emptyForm, display_type, color: display_type === 'alert' ? 'red' : display_type === 'banner' ? 'gold' : 'navy' });
    setFormError(null);
    setEditing({ mode: 'create' });
  };
  const openEdit = (b: Banner) => {
    setForm({
      title: b.title || '', body: b.body || '', display_type: b.display_type || 'banner', category: b.category || 'umum', priority: b.priority || 'normal',
      image_url: b.image_url || '', alt_text: b.alt_text || '', cta_label: b.cta_label || '', cta_url: b.cta_url || '', color: b.color || 'navy',
      device_target: b.device_target || 'all', page_target: b.page_target || 'all', frequency: b.frequency || 'session', target_audience: b.target_audience || 'public',
      start_date: fmtDateTimeLocal(b.start_date), end_date: fmtDateTimeLocal(b.end_date), status: b.status || 'draft', is_active: b.is_active !== false,
    });
    setFormError(null);
    setEditing({ mode: 'edit', row: b });
  };

  // Judul efektif: banner melayang foto boleh tanpa judul — alt text (atau
  // label bawaan) dipakai sebagai nama internal karena kolom DB wajib terisi.
  const effTitle = (s: string) => {
    const t = s.trim();
    if (t) return t;
    if (form.display_type === 'floating_banner' && form.image_url) return (form.alt_text || '').trim() || 'Pengumuman Sekolah';
    return '';
  };

  const payload = () => ({
    resource: 'banners', title: effTitle(form.title), body: form.body, display_type: form.display_type, category: form.category, priority: form.priority,
    image_url: form.image_url || null, alt_text: form.alt_text || null, cta_label: form.cta_label || null, cta_url: form.cta_url || null, color: form.color,
    device_target: form.device_target, page_target: form.page_target.trim() || 'all', frequency: form.frequency, target_audience: form.target_audience,
    start_date: form.start_date ? new Date(form.start_date).toISOString() : null, end_date: form.end_date ? new Date(form.end_date).toISOString() : null,
    status: form.status, is_active: !!form.is_active,
  });

  const save = async () => {
    if (!effTitle(form.title)) return setFormError('Judul wajib diisi.');
    if (form.display_type === 'floating_banner' && !form.image_url) return setFormError('Banner Melayang Foto wajib memiliki gambar. Unggah foto terlebih dahulu.');
    if (form.cta_url && !/^(\/|https?:\/\/)/.test(form.cta_url.trim())) return setFormError('URL CTA harus diawali "/" (internal) atau https:// (eksternal).');
    if (form.page_target && form.page_target !== 'all' && !form.page_target.startsWith('/')) return setFormError('Target halaman harus "all" atau diawali "/" (mis. / atau /spmb).');
    if (form.start_date && form.end_date && new Date(form.end_date) <= new Date(form.start_date)) return setFormError('Tanggal berakhir harus setelah tanggal mulai.');
    setSaving(true);
    setFormError(null);
    try {
      if (editing?.mode === 'create') {
        await post('/api/admin', payload());
        toast.success('Banner/popup dibuat.');
      } else if (editing?.row) {
        await put('/api/admin', { ...payload(), id: editing.row.id });
        toast.success('Banner/popup diperbarui.');
      }
      setEditing(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      setFormError(e?.message || 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (b: Banner) => {
    try {
      await put('/api/admin', { resource: 'banners', id: b.id, status: b.status === 'published' ? 'draft' : 'published' });
      toast.success(b.status === 'published' ? 'Ditarik ke draf.' : 'Dipublikasikan.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengubah status.');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await del('/api/admin', { resource: 'banners', id: deleting.id });
      toast.success('Banner dihapus.');
      setDeleting(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menghapus.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Announcement Manager</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">Kelola popup, banner atas, ticker, alert bar, kartu melayang, dan banner melayang foto dalam satu tempat: target perangkat, target halaman, jadwal tayang, warna, frekuensi, dan aturan dismiss. Popup tidak pernah tampil beruntun dan menghormati pilihan “jangan tampilkan lagi”.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
          <Button size="sm" variant="outline" onClick={() => openCreate('floating_banner')}><Icon name="image" className="h-4 w-4" /> Banner Melayang Foto</Button>
          <Button size="sm" onClick={() => openCreate('popup')}><Icon name="plus" className="h-4 w-4" /> Buat Popup</Button>
        </div>
      </div>

      <Tabs tabs={TYPES} active={type} onChange={(k) => { setType(k); setPage(1); }} />
      <Card className="p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari judul atau isi pengumuman…" className="pl-10" aria-label="Cari banner" />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <EmptyState icon="megaphone" title="Belum ada banner atau popup" description="Buat popup, banner atas, ticker, alert bar, kartu melayang, atau banner melayang foto. Konten berstatus draf tidak tampil di situs publik." action={<div className="flex flex-wrap justify-center gap-2"><Button size="sm" onClick={() => openCreate('popup')}><Icon name="plus" className="h-4 w-4" /> Buat Popup</Button><Button size="sm" variant="outline" onClick={() => openCreate('floating_banner')}><Icon name="image" className="h-4 w-4" /> Banner Foto</Button></div>} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {rows.map((b) => (
              <Card key={b.id} className="flex flex-col gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name={TYPE_ICON[b.display_type] || 'megaphone'} className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="navy">{TYPE_LABEL[b.display_type] || b.display_type}</Badge>
                      <Badge tone={statusTone(b.status)} dot>{statusLabel(b.status)}</Badge>
                      {b.is_active === false && <Badge tone="slate">Nonaktif</Badge>}
                      {b.priority !== 'normal' && <Badge tone={b.priority === 'urgent' ? 'red' : 'amber'}>{b.priority === 'urgent' ? 'Penting' : 'Prioritas'}</Badge>}
                    </div>
                    <p className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug text-navy">{b.title}</p>
                    <p className="mt-1 line-clamp-2 text-[13px] text-slate-600">{String(b.body || '').replace(/<[^>]*>/g, ' ').slice(0, 140)}</p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
                  <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Perangkat</dt><dd className="mt-0.5 font-semibold text-navy">{DEVICE_LABEL[b.device_target] || b.device_target}</dd></div>
                  <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Halaman</dt><dd className="mt-0.5 truncate font-semibold text-navy">{b.page_target === 'all' ? 'Semua' : b.page_target}</dd></div>
                  <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Frekuensi</dt><dd className="mt-0.5 font-semibold text-navy">{FREQ_LABEL[b.frequency] || b.frequency}</dd></div>
                  <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Tayang</dt><dd className="mt-0.5 truncate font-semibold text-navy">{b.start_date ? fmtDate(b.start_date) : 'Sekarang'}{b.end_date ? ` – ${fmtDate(b.end_date)}` : ''}</dd></div>
                </dl>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  <Button size="sm" variant="soft" onClick={() => { setPreview(b); setDevice('mobile'); }}><Icon name="eye" className="h-4 w-4" /> Pratinjau</Button>
                  <Button size="sm" variant="outline" onClick={() => toggleStatus(b)}><Icon name={b.status === 'published' ? 'eye-off' : 'check'} className="h-4 w-4" /> {b.status === 'published' ? 'Tarik ke Draf' : 'Terbitkan'}</Button>
                  <Button size="sm" variant="ghost" onClick={() => openEdit(b)}><Icon name="pencil" className="h-4 w-4" /> Ubah</Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-danger hover:bg-red-50" onClick={() => setDeleting(b)}><Icon name="trash" className="h-4 w-4" /></Button>
                </div>
              </Card>
            ))}
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">Total {data?.count || 0} banner/popup</p>
            {data?.pages > 1 && (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button>
                <span className="text-xs text-muted">Hal. {page} / {data.pages}</span>
                <Button size="sm" variant="outline" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Create / edit */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.mode === 'create' ? 'Buat Banner / Popup' : 'Ubah Banner / Popup'}
        description={editing?.mode === 'edit' ? `ID #${editing.row?.id}` : 'Konten draf tidak tampil di situs publik sampai diterbitkan.'}
        size="lg"
        footer={<><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Batal</Button><Button onClick={save} loading={saving}><Icon name="save" className="h-4 w-4" /> Simpan</Button></>}
      >
        {formError && <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert"><Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" /> {formError}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Judul" required className="sm:col-span-2"><Input value={form.title} onChange={(e) => setForm((f: any) => ({ ...f, title: e.target.value }))} maxLength={160} placeholder="Judul pengumuman" /></Field>
          <Field label="Isi pengumuman (HTML dasar)" className="sm:col-span-2" hint="Gunakan <p>, <strong>, <ul><li>, <a>. Skrip dibersihkan server.">
            <Textarea rows={5} value={form.body} onChange={(e) => setForm((f: any) => ({ ...f, body: e.target.value }))} placeholder="<p>Tulis isi pengumuman…</p>" className="font-mono text-[13px]" />
          </Field>
          <Field label="Jenis tampilan" required>
            <Select value={form.display_type} onChange={(e) => setForm((f: any) => ({ ...f, display_type: e.target.value }))}>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Warna / tema">
            <Select value={form.color} onChange={(e) => setForm((f: any) => ({ ...f, color: e.target.value }))}>
              {Object.entries(COLOR_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Target perangkat">
            <Select value={form.device_target} onChange={(e) => setForm((f: any) => ({ ...f, device_target: e.target.value }))}>
              {Object.entries(DEVICE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Target halaman" hint='Isi "all" untuk semua halaman, "/" untuk beranda saja, atau "/spmb" untuk halaman tertentu.'>
            <Input value={form.page_target} onChange={(e) => setForm((f: any) => ({ ...f, page_target: e.target.value }))} placeholder="all" />
          </Field>
          <Field label="Frekuensi tampil">
            <Select value={form.frequency} onChange={(e) => setForm((f: any) => ({ ...f, frequency: e.target.value }))}>
              {Object.entries(FREQ_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Target audiens">
            <Select value={form.target_audience} onChange={(e) => setForm((f: any) => ({ ...f, target_audience: e.target.value }))}>
              <option value="public">Publik (semua pengunjung)</option>
              <option value="siswa">Siswa (tampil di portal)</option>
              <option value="guru">Guru (tampil di portal)</option>
              <option value="orang_tua">Orang tua/wali (tampil di portal)</option>
              <option value="staf">Staf (tampil di portal)</option>
            </Select>
          </Field>
          <Field label="Prioritas">
            <Select value={form.priority} onChange={(e) => setForm((f: any) => ({ ...f, priority: e.target.value }))}>
              <option value="normal">Normal</option><option value="high">Prioritas</option><option value="urgent">Penting / darurat</option>
            </Select>
          </Field>
          <Field label="Kategori"><Input value={form.category} onChange={(e) => setForm((f: any) => ({ ...f, category: e.target.value }))} placeholder="umum, akademik, kegiatan…" /></Field>
          <Field label="Gambar (untuk popup & banner melayang foto)" className="sm:col-span-2">
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input value={form.image_url} onChange={(e) => setForm((f: any) => ({ ...f, image_url: e.target.value }))} placeholder="/images/... atau unggah" />
                <UploadButton folder="banner" onUploaded={(url) => setForm((f: any) => ({ ...f, image_url: url }))} label="Unggah" />
              </div>
              {form.image_url && <img src={form.image_url} alt="Pratinjau gambar" className="h-24 w-full rounded-xl border border-line object-cover" />}
            </div>
          </Field>
          <Field label="Alt text gambar" hint="Wajib untuk aksesibilitas bila memakai gambar."><Input value={form.alt_text} onChange={(e) => setForm((f: any) => ({ ...f, alt_text: e.target.value }))} maxLength={200} /></Field>
          <Field label="Label CTA"><Input value={form.cta_label} onChange={(e) => setForm((f: any) => ({ ...f, cta_label: e.target.value }))} placeholder="Selengkapnya" /></Field>
          <Field label="URL CTA" hint='Diawali "/" untuk internal atau https:// untuk eksternal.'><Input value={form.cta_url} onChange={(e) => setForm((f: any) => ({ ...f, cta_url: e.target.value }))} placeholder="/informasi/pengumuman" /></Field>
          <Field label="Mulai tayang"><Input type="datetime-local" value={form.start_date} onChange={(e) => setForm((f: any) => ({ ...f, start_date: e.target.value }))} /></Field>
          <Field label="Selesai tayang"><Input type="datetime-local" value={form.end_date} onChange={(e) => setForm((f: any) => ({ ...f, end_date: e.target.value }))} /></Field>
          <Field label="Status"><Select value={form.status} onChange={(e) => setForm((f: any) => ({ ...f, status: e.target.value }))}><option value="draft">Draf</option><option value="published">Terbit</option><option value="archived">Arsip</option></Select></Field>
          <div className="flex items-center justify-between rounded-2xl border border-line bg-mist/50 px-4 py-3">
            <div><p className="text-[13px] font-semibold text-navy">Aktif</p><p className="text-xs text-muted">Nonaktifkan tanpa menghapus.</p></div>
            <Toggle checked={!!form.is_active} onChange={(v) => setForm((f: any) => ({ ...f, is_active: v }))} label="Aktif" />
          </div>
        </div>
        <div className="mt-5 rounded-2xl border border-line bg-mist/40 p-4">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-academic">Pratinjau langsung</p>
          <BannerPreview b={{ ...form }} device="mobile" />
        </div>
      </Modal>

      {/* Preview modal — device switch lives in the footer so it is always reachable */}
      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        title="Pratinjau Banner / Popup"
        description={preview?.title}
        size="lg"
        footer={
          <>
            <div className="mr-auto flex rounded-xl border border-line bg-white p-1" role="group" aria-label="Pilih perangkat pratinjau">
              {(['mobile', 'desktop'] as const).map((d) => (
                <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d} className={cn('inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors', device === d ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue')}>
                  <Icon name={d === 'mobile' ? 'monitor' : 'layers'} className="h-4 w-4" /> {d === 'mobile' ? 'Ponsel 375px' : 'Desktop'}
                </button>
              ))}
            </div>
            <Button variant="outline" onClick={() => setPreview(null)}>Tutup</Button>
            {preview && <Button onClick={() => { setPreview(null); openEdit(preview); }}><Icon name="pencil" className="h-4 w-4" /> Ubah</Button>}
          </>
        }
      >
        {preview && (
          <div className="space-y-4">
            <BannerPreview b={preview} device={device} />
            <dl className="grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
              <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Perangkat</dt><dd className="font-semibold text-navy">{DEVICE_LABEL[preview.device_target] || preview.device_target}</dd></div>
              <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Halaman</dt><dd className="truncate font-semibold text-navy">{preview.page_target === 'all' ? 'Semua halaman' : preview.page_target}</dd></div>
              <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Frekuensi</dt><dd className="font-semibold text-navy">{FREQ_LABEL[preview.frequency] || preview.frequency}</dd></div>
              <div className="rounded-xl bg-mist/70 px-3 py-2"><dt className="text-muted">Status</dt><dd className="font-semibold text-navy">{statusLabel(preview.status)}</dd></div>
            </dl>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleting} title="Hapus banner?" message={deleting ? `"${deleting.title}" akan dihapus permanen dan tercatat di audit log.` : ''} onConfirm={confirmDelete} onClose={() => setDeleting(null)} loading={busy} />
    </div>
  );
}
