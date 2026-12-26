import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, Pagination, Select, Skeleton, Textarea, Toggle, useToast, cn } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { useSite } from '../../contexts/SiteContext';
import { get, put, qs } from '../../lib/api';
import { downloadCsv, fmtDate, statusLabel, statusTone } from '../../lib/format';

const STATUSES = ['submitted', 'review', 'needs_correction', 'accepted', 'rejected', 'waitlisted'];

/** Kunci pengaturan jadwal SPMB yang bisa diatur langsung dari halaman ini. */
const SPMB_KEYS = ['ppdb_open', 'spmb_open_date', 'spmb_close_date', 'spmb_deadline', 'spmb_announce_date'] as const;

export default function PpdbAdmin() {
  const { can, me } = useAuth();
  const toast = useToast();
  const { settings: publicSettings } = useSite();
  const allowed = can('admissions.manage');
  const canSettings = can('settings.manage');
  const isSuper = !!me?.roles?.includes('super_admin');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [status, setStatus] = useState('');
  const [tick, setTick] = useState(0);
  const list = useFetch<any>(allowed ? `/api/admin${qs({ resource: 'ppdb_registrations', limit: 12, page, search: debounced, f_status: status })}` : null, [page, debounced, status, tick]);
  const [openId, setOpenId] = useState<number | null>(null);
  const detail = useFetch<any>(openId ? `/api/admin?resource=ppdb_registrations&id=${openId}` : null, [openId, tick]);
  const docs = useFetch<any>(openId ? `/api/admin?resource=ppdb_documents&f_registration_id=${openId}&limit=20` : null, [openId, tick]);
  const [form, setForm] = useState({ status: 'submitted', notes: '' });
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportSources, setExportSources] = useState(false);
  // Grafik "Tahu sekolah ini dari mana?" — agregat sumber info pendaftar.
  const summary = useFetch<any>(allowed ? '/api/admin?resource=ppdb_registrations&op=summary' : null, [tick]);
  const sources: { label: string; value: number }[] = summary.data?.data || [];
  const maxSource = Math.max(1, ...sources.map((s) => s.value));

  /* ---- Pengaturan jadwal SPMB (buka/tutup, batas, tanggal pengumuman) ---- */
  const settingRowsRes = useFetch<any>(allowed && canSettings ? '/api/admin?resource=site_settings&limit=100&sort=id&order=asc' : null);
  const settingRows: any[] = settingRowsRes.data?.data || [];
  const [spmbForm, setSpmbForm] = useState<Record<string, string>>({});
  const [spmbSaving, setSpmbSaving] = useState(false);
  useEffect(() => {
    const init: Record<string, string> = {};
    SPMB_KEYS.forEach((k) => { init[k] = (settingRows.find((r) => r.key === k)?.value ?? publicSettings[k] ?? '') as string; });
    setSpmbForm(init);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingRowsRes.data]);

  const spmbDirty = SPMB_KEYS.filter((k) => {
    const row = settingRows.find((r) => r.key === k);
    return row && (spmbForm[k] ?? '') !== (row.value ?? '');
  });

  const saveSpmbSchedule = async () => {
    if (!spmbDirty.length) return toast.info('Tidak ada perubahan jadwal yang perlu disimpan.');
    setSpmbSaving(true);
    const fails: string[] = [];
    for (const k of spmbDirty) {
      const row = settingRows.find((r) => r.key === k);
      if (!row) { fails.push(k); continue; }
      try {
        await put('/api/admin', { resource: 'site_settings', id: row.id, value: spmbForm[k] ?? '' });
      } catch (e: any) { fails.push(`${k}: ${e?.message || 'gagal'}`); }
    }
    setSpmbSaving(false);
    if (fails.length) toast.error(`Sebagian gagal: ${fails.join(' · ')}`);
    else toast.success('Jadwal SPMB tersimpan — halaman publik langsung mengikuti.');
    settingRowsRes.reload?.();
    setTick((t) => t + 1);
  };

  const spmbOpenNow = spmbForm.ppdb_open === 'true' || spmbForm.ppdb_open === 'ya';

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Modul SPMB/PPDB memerlukan izin admissions.manage." />
      </Card>
    );
  }

  const rows: any[] = list.data?.data || [];
  const reg = detail.data?.data;

  const open = (r: any) => {
    setOpenId(r.id);
    setForm({ status: r.status || 'submitted', notes: r.notes || '' });
  };

  const save = async () => {
    if (!openId) return;
    setSaving(true);
    try {
      await put('/api/admin', { resource: 'ppdb_registrations', id: openId, status: form.status, notes: form.notes });
      toast.success('Status pendaftar disimpan.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const openDoc = async (d: any) => {
    try {
      const res = await get<any>(`/api/upload?sign=${encodeURIComponent(d.file_path)}`);
      window.open(res.url, '_blank', 'noopener');
    } catch (e: any) {
      toast.error(e?.message || 'Berkas tidak dapat dibuka.');
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const res = await get<any>(`/api/admin${qs({ resource: 'ppdb_registrations', limit: 100, page: 1, search: debounced, f_status: status })}`);
      const data: any[] = res.data || [];
      if (!data.length) return toast.info('Tidak ada data untuk diekspor.');
      downloadCsv(`spmb-pendaftar-${new Date().toISOString().slice(0, 10)}.csv`, data.map((r) => ({
        'No. Pendaftaran': r.registration_no, Nama: r.full_name, NISN: r.nisn, 'Jenis Kelamin': r.gender, 'Tempat Lahir': r.birth_place, 'Tanggal Lahir': r.birth_date,
        'Sekolah Asal': r.school_origin, 'Nama Orang Tua/Wali': r.parent_name, 'Telepon Wali': r.parent_phone, Alamat: r.address, Jalur: r.pathway,
        'Sumber Info': r.source_info || 'Tidak diisi', Status: statusLabel(r.status), Catatan: r.notes || '', 'Tanggal Daftar': fmtDate(r.created_at),
      })));
      toast.success('Berkas Excel/CSV diunduh.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor data.');
    } finally {
      setExporting(false);
    }
  };

  const exportSumberCsv = async () => {
    setExportSources(true);
    try {
      const res = await get<any>('/api/admin?resource=ppdb_registrations&op=summary');
      const rows: { label: string; value: number }[] = res.data || [];
      if (!rows.length) return toast.info('Belum ada data sumber informasi.');
      downloadCsv(`spmb-sumber-info-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((r, i) => ({ Peringkat: i + 1, 'Sumber Informasi': r.label, 'Jumlah Pendaftar': r.value })));
      toast.success('CSV sumber informasi diunduh.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor sumber informasi.');
    } finally {
      setExportSources(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-academic">Layanan</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-navy">SPMB / PPDB</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-muted">Verifikasi pendaftar, buka berkas (hanya petugas, tautan sementara 120 detik), tetapkan status, tulis catatan untuk pendaftar, dan ekspor data. Data pendaftar bersifat rahasia.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" loading={exporting} onClick={exportExcel}><Icon name="download" className="h-4 w-4" /> Ekspor Excel/CSV</Button>
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
        </div>
      </div>

      {/* PENGATURAN JADWAL SPMB — bukan cuma cek pendaftar: sekolah bisa
          membuka/menutup pendaftaran dan menetapkan tanggal lewat kalender. */}
      {canSettings ? (
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-[16px] font-bold text-navy"><Icon name="calendar-days" className="h-4 w-4 text-academic" /> Jadwal &amp; Status Pendaftaran SPMB</h2>
              <p className="mt-1 max-w-2xl text-[13.5px] text-muted">Sakelar membuka/menutup pendaftaran; tanggal dipilih lewat kalender. Halaman SPMB publik, formulir, dan hitung mundur otomatis mengikuti nilai di sini.</p>
            </div>
            <Badge tone={spmbOpenNow ? 'green' : 'red'} dot>{spmbOpenNow ? 'Pendaftaran TERBUKA' : 'Pendaftaran TERTUTUP'}</Badge>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-line bg-mist/30 p-4 sm:col-span-2 lg:col-span-1">
              <p className="text-[12.5px] font-bold text-navy">Status pendaftaran</p>
              <div className="mt-3 flex items-center gap-3">
                <Toggle checked={spmbOpenNow} onChange={(v) => setSpmbForm((f) => ({ ...f, ppdb_open: v ? 'true' : 'false' }))} label="Buka/tutup pendaftaran SPMB" disabled={!isSuper && !canSettings} />
                <span className={cn('text-[12.5px] font-semibold', spmbOpenNow ? 'text-success' : 'text-muted')}>{spmbOpenNow ? 'Aktif' : 'Nonaktif'}</span>
              </div>
              <p className="mt-2 text-[11.5px] text-muted">Nonaktif = formulir ditolak server dengan pesan "belum dibuka".</p>
            </div>
            <Field label="Tanggal mulai pendaftaran" hint="Kosong = sudah dianggap buka">
              <Input type="date" value={spmbForm.spmb_open_date || ''} onChange={(e) => setSpmbForm((f) => ({ ...f, spmb_open_date: e.target.value }))} aria-label="Tanggal mulai SPMB" />
            </Field>
            <Field label="Tanggal akhir pendaftaran" hint="Hari terakhir menerima formulir">
              <Input type="date" value={spmbForm.spmb_close_date || ''} onChange={(e) => setSpmbForm((f) => ({ ...f, spmb_close_date: e.target.value }))} aria-label="Tanggal akhir SPMB" />
            </Field>
            <Field label="Tanggal pengumuman hasil" hint="Tampil di halaman SPMB publik">
              <Input type="date" value={spmbForm.spmb_announce_date || ''} onChange={(e) => setSpmbForm((f) => ({ ...f, spmb_announce_date: e.target.value }))} aria-label="Tanggal pengumuman SPMB" />
            </Field>
            <Field label="Batas hitung mundur (deadline)" hint="Memunculkan kartu hitung mundur di /spmb">
              <Input type="date" value={spmbForm.spmb_deadline || ''} onChange={(e) => setSpmbForm((f) => ({ ...f, spmb_deadline: e.target.value }))} aria-label="Batas waktu SPMB" />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[12.5px] text-muted">{spmbDirty.length > 0 ? `${spmbDirty.length} jadwal berubah — simpan sekali.` : 'Jadwal sudah tersimpan.'}</p>
            <Button onClick={saveSpmbSchedule} loading={spmbSaving} disabled={spmbDirty.length === 0}><Icon name="save" className="h-4 w-4" /> Simpan Jadwal</Button>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <p className="text-[13.5px] text-muted"><Icon name="info" className="mr-1.5 inline h-4 w-4 text-academic" /> Membuka/menutup pendaftaran dan mengatur jadwal memerlukan izin <b>Pengaturan Situs</b>. Hubungi Super Admin bila tombol jadwal tidak tampil.</p>
        </Card>
      )}

      {/* Grafik sumber informasi pendaftar (pertanyaan "Tahu sekolah ini dari mana?") */}
      <Card className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-[16px] font-bold text-navy"><Icon name="chart" className="h-4 w-4 text-academic" /> Sumber Informasi Pendaftar</h2>
            <p className="mt-1 text-[13.5px] text-muted">Hasil pertanyaan “Tahu sekolah ini dari mana?” pada formulir SPMB. Data agregat, tanpa identitas pendaftar.</p>
          </div>
          <Button variant="outline" size="sm" loading={exportSources} onClick={exportSumberCsv}><Icon name="download" className="h-4 w-4" /> Unduh CSV</Button>
        </div>
        {summary.loading ? (
          <div className="mt-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 rounded-xl" />)}</div>
        ) : sources.length === 0 ? (
          <p className="mt-4 text-[14px] text-muted">Belum ada jawaban sumber informasi. Grafik terisi otomatis setelah pendaftar mengisi formulir.</p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {sources.slice(0, 12).map((s) => (
              <li key={s.label} className="grid grid-cols-[140px_1fr_auto] items-center gap-3">
                <span className="truncate text-[13.5px] font-semibold text-navy" title={s.label}>{s.label}</span>
                <span className="h-3.5 overflow-hidden rounded-full bg-tint" role="presentation"><span className="block h-full rounded-full bg-academic" style={{ width: `${Math.max(6, Math.round((s.value / maxSource) * 100))}%` }} /></span>
                <span className="text-[13.5px] font-bold text-navy">{s.value}<span className="ml-1 text-[11.5px] font-medium text-muted">({Math.round((s.value / (summary.data?.total || s.value)) * 100)}%)</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nomor pendaftaran, nama, NISN, sekolah asal…" className="pl-10" aria-label="Cari pendaftar" />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-56" aria-label="Filter status">
            <option value="">Semua status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </Select>
        </div>
      </Card>

      {list.loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-3xl" />)}</div>
      ) : list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : rows.length === 0 ? (
        <EmptyState icon="clipboard-list" title="Belum ada pendaftar" description="Pendaftaran yang dikirim melalui halaman SPMB akan tampil di sini. Pastikan pendaftaran sudah dibuka di Pengaturan." />
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((r) => (
              <Card key={r.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-lg bg-navy px-2 py-1 text-[12px] font-bold tracking-wide text-white">{r.registration_no}</code>
                    <Badge tone={statusTone(r.status)} dot>{statusLabel(r.status)}</Badge>
                    <Badge tone="blue">{r.pathway || 'Reguler'}</Badge>
                    <span className="text-[13px] text-muted">{fmtDate(r.created_at, true)}</span>
                  </div>
                  <p className="mt-2 text-[16px] font-bold leading-snug text-navy">{r.full_name}</p>
                  <p className="text-[14px] text-slate-600">NISN {r.nisn} · {r.school_origin} · Wali: {r.parent_name}</p>
                </div>
                <Button size="sm" variant="soft" onClick={() => open(r)} className="shrink-0"><Icon name="eye" className="h-4 w-4" /> Buka</Button>
              </Card>
            ))}
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-[13px] text-muted">Total {list.data?.count || 0} pendaftar</p>
            <Pagination page={page} pages={list.data?.pages || 1} onChange={setPage} />
          </div>
        </>
      )}

      <Modal open={!!openId} onClose={() => setOpenId(null)} title={reg ? `Pendaftar ${reg.registration_no}` : 'Detail Pendaftar'} description={reg?.full_name} size="lg">
        {detail.loading || !reg ? (
          <div className="space-y-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
        ) : (
          <div className="space-y-5">
            <dl className="grid gap-2.5 sm:grid-cols-2">
              {[
                ['Nama lengkap', reg.full_name], ['NISN', reg.nisn], ['Jenis kelamin', reg.gender === 'P' ? 'Perempuan' : 'Laki-laki'],
                ['Tempat, tanggal lahir', `${reg.birth_place || '—'}, ${reg.birth_date || '—'}`], ['Sekolah asal', reg.school_origin], ['Jalur', reg.pathway],
                ['Nama orang tua/wali', reg.parent_name], ['Telepon wali', reg.parent_phone], ['Alamat', reg.address], ['Sumber info', reg.source_info || 'Tidak diisi'], ['Tanggal daftar', fmtDate(reg.created_at, true)],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-2xl bg-tint px-4 py-2.5">
                  <dt className="text-[12px] text-muted">{k}</dt>
                  <dd className="mt-0.5 break-words text-[14.5px] font-semibold text-navy">{v || '—'}</dd>
                </div>
              ))}
            </dl>

            <div className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold text-navy">Berkas pendukung (privat — hanya petugas)</p>
              {(docs.data?.data || []).length === 0 ? (
                <p className="mt-2 text-[14px] text-muted">Pendaftar belum mengunggah berkas.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {(docs.data?.data || []).map((d: any) => (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist/60 px-3.5 py-2.5">
                      <span className="min-w-0 break-words text-[14px]"><span className="font-semibold text-navy">{d.doc_type}</span> — {d.file_name}</span>
                      <Button size="sm" variant="outline" onClick={() => openDoc(d)}><Icon name="file-text" className="h-4 w-4" /> Buka berkas</Button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-[12.5px] text-muted">Tautan berkas berlaku 120 detik dan tidak dapat diakses publik.</p>
            </div>

            <div className="rounded-2xl border border-academic/20 bg-softblue/40 p-4">
              <p className="text-[14px] font-bold text-navy">Verifikasi &amp; pengumuman</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[200px_1fr]">
                <Field label="Status seleksi">
                  <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                    {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                  </Select>
                </Field>
                <Field label="Catatan untuk pendaftar" hint="Tampil saat pendaftar mengecek status.">
                  <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} maxLength={1000} />
                </Field>
              </div>
              <div className="mt-3 flex justify-end"><Button onClick={save} loading={saving}><Icon name="save" className="h-4 w-4" /> Simpan Status</Button></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
