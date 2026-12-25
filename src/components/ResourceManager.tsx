import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { del, get, post, put, qs } from '../lib/api';
import { downloadCsv, fmtDateTimeLocal, statusLabel, statusTone } from '../lib/format';
import { parseCsv, toCsv } from '../lib/csv';
import { useDebounced } from '../lib/hooks';
import { useFingerprintPolling } from '../lib/realtime';
import { useAuth } from '../contexts/AuthContext';
import Icon from './Icon';
import { Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, ErrorState, Field, Input, LinkButton, Modal, Pagination, Select, Skeleton, Textarea, Toggle, UploadButton, cn, useToast } from './ui';
import RichText from './RichText';
import RichTextEditor from './RichTextEditor';

export type FieldDef = {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'html' | 'number' | 'select' | 'toggle' | 'datetime' | 'date' | 'time' | 'image' | 'file' | 'relation' | 'readonly';
  /** Rasio potong otomatis (lebar/tinggi) untuk unggahan gambar, mis. 0.8 = potret 4:5. */
  aspect?: number;
  required?: boolean;
  hint?: string;
  options?: { value: string; label: string }[];
  optionsFrom?: string;
  optionLabel?: string;
  folder?: string;
  rows?: number;
  placeholder?: string;
  span?: 1 | 2;
  locked?: boolean;
};

export type ColumnDef = { key: string; label: string; render?: (row: any) => ReactNode; className?: string };

export type ResourceConfig = {
  resource: string;
  title: string;
  description?: string;
  perm: string | string[];
  icon?: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  filters?: { key: string; label: string; options: { value: string; label: string }[] }[];
  searchPlaceholder?: string;
  statusField?: string;
  statuses?: string[];
  publishField?: 'is_published' | 'status';
  publishPerm?: string;
  approvePerm?: string;
  canCreate?: boolean;
  canDelete?: boolean;
  exportable?: boolean;
  viewUrl?: (row: any) => string;
  emptyHint?: string;
  limit?: number;
  importable?: boolean;
  /** Validasi lintas kolom sebelum kirim. Kembalikan pesan error bila tidak valid, atau null bila OK. */
  validate?: (payload: Record<string, unknown>, mode: 'create' | 'edit') => string | null;
};

type Option = { value: string | number; label: string };

const NO_EDIT = new Set(['id', 'created_at', 'updated_at', 'slug', 'created_by']);

function toFormValue(f: FieldDef, row: any) {
  const v = row?.[f.name];
  if (v === null || v === undefined) return f.type === 'toggle' ? false : '';
  if (f.type === 'datetime') return fmtDateTimeLocal(v);
  if (f.type === 'relation') return String(v);
  return v;
}

function toPayload(f: FieldDef, value: any) {
  if (f.type === 'toggle') return !!value;
  if (value === '' || value === null || value === undefined) return null;
  if (f.type === 'number' || f.type === 'relation') return Number(value);
  if (f.type === 'datetime') return new Date(value).toISOString();
  return value;
}

export default function ResourceManager({ config }: { config: ResourceConfig }) {
  const { can } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 350);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [data, setData] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [editing, setEditing] = useState<{ mode: 'create' | 'edit'; row: any } | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<Record<string, Option[]>>({});
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<Record<string, string>[]>([]);
  const [importHeaders, setImportHeaders] = useState<string[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{ inserted: number; failed: { row: number; error: string }[] } | null>(null);
  const [importing, setImporting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const allowed = can(config.perm);
  const limit = config.limit || 15;
  const reload = useCallback(() => setTick((t) => t + 1), []);

  // Real-time: bila data modul ini diubah (dari tab/sesi lain, mis. kolaborasi
  // admin), daftar otomatis dimuat ulang lewat sidik-jari perubahan — tanpa
  // menimpa saat pengguna sedang menulis (form terbuka) atau menyimpan.
  useFingerprintPolling(
    [config.resource],
    useCallback(() => {
      if (!editing && !saving && !importOpen && !importing && !deleting) reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editing, saving, importOpen, importing, deleting, reload]),
    6000,
  );

  const query = useMemo(() => {
    const params: Record<string, unknown> = { resource: config.resource, page, limit, search: debouncedSearch };
    Object.entries(filterValues).forEach(([k, v]) => {
      if (v !== '') params[`f_${k}`] = v;
    });
    return `/api/admin${qs(params)}`;
  }, [config.resource, page, limit, debouncedSearch, filterValues]);

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    get<any>(query)
      .then((res) => {
        if (!alive) return;
        setData(res.data || []);
        setCount(res.count || 0);
        setPages(res.pages || 1);
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e?.message || 'Gagal memuat data.');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query, tick, allowed]);

  useEffect(() => {
    setPage(1);
    setSelected([]);
  }, [debouncedSearch, filterValues, config.resource]);

  const loadOptions = useCallback(async (field: FieldDef) => {
    if (!field.optionsFrom || options[field.optionsFrom]) return;
    try {
      let list: Option[] = [];
      if (field.optionsFrom === 'profiles_lookup') {
        const res = await get<any>('/api/users?lookup=1');
        list = (res.data || []).map((u: any) => ({ value: u.id, label: `${u.full_name} — ${u.email}` }));
      } else {
        const res = await get<any>(`/api/admin${qs({ resource: field.optionsFrom, limit: 100 })}`);
        const labelKey = field.optionLabel || 'name';
        list = (res.data || []).map((r: any) => ({ value: r.id, label: r[labelKey] || r.title || `#${r.id}` }));
      }
      setOptions((o) => ({ ...o, [field.optionsFrom as string]: list }));
    } catch {
      setOptions((o) => ({ ...o, [field.optionsFrom as string]: [] }));
    }
  }, [options]);

  const openCreate = () => {
    const init: Record<string, any> = {};
    config.fields.forEach((f) => {
      init[f.name] = f.type === 'toggle' ? f.name === 'is_published' : f.type === 'select' ? f.options?.[0]?.value ?? '' : '';
    });
    setForm(init);
    setFormError(null);
    setShowPreview(false);
    setEditing({ mode: 'create', row: null });
    config.fields.forEach((f) => void loadOptions(f));
  };

  const openEdit = (row: any) => {
    const init: Record<string, any> = {};
    config.fields.forEach((f) => {
      init[f.name] = toFormValue(f, row);
    });
    setForm(init);
    setFormError(null);
    setShowPreview(false);
    setEditing({ mode: 'edit', row });
    config.fields.forEach((f) => void loadOptions(f));
  };

  const submit = async () => {
    if (!editing) return;
    for (const f of config.fields) {
      if (f.required && (form[f.name] === '' || form[f.name] === null || form[f.name] === undefined)) {
        setFormError(`Kolom "${f.label}" wajib diisi.`);
        return;
      }
    }
    const payload: Record<string, any> = { resource: config.resource };
    config.fields.forEach((f) => {
      if (f.type === 'readonly' || NO_EDIT.has(f.name)) return;
      payload[f.name] = toPayload(f, form[f.name]);
    });
    // Validasi lintas kolom per resource (mis. jadwal: jam mulai < jam selesai).
    if (config.validate) {
      const vErr = config.validate(payload, editing.mode);
      if (vErr) {
        setFormError(vErr);
        return;
      }
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing.mode === 'create') {
        await post('/api/admin', payload);
        toast.success('Data berhasil ditambahkan.');
      } else {
        await put('/api/admin', { ...payload, id: editing.row.id });
        toast.success('Perubahan tersimpan.');
      }
      setEditing(null);
      reload();
    } catch (e: any) {
      setFormError(e?.message || 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await del('/api/admin', { resource: config.resource, id: deleting.id });
      toast.success('Data dihapus.');
      setDeleting(null);
      setSelected([]);
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menghapus data.');
    } finally {
      setBusy(false);
    }
  };

  const bulk = async (op: 'publish' | 'unpublish' | 'archive' | 'delete') => {
    if (!selected.length) return;
    if (op === 'delete' && !window.confirm(`Hapus ${selected.length} data terpilih? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(true);
    try {
      await post('/api/admin', { resource: config.resource, action: 'bulk', op, ids: selected });
      toast.success('Aksi massal selesai.');
      setSelected([]);
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Aksi massal gagal.');
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (row: any) => {
    setBusy(true);
    try {
      if (config.statusField) {
        const next = row[config.statusField] === 'published' ? 'draft' : 'published';
        await put('/api/admin', { resource: config.resource, id: row.id, [config.statusField]: next });
      } else if (config.publishField) {
        await put('/api/admin', { resource: config.resource, id: row.id, [config.publishField]: !row[config.publishField] });
      }
      toast.success('Status publikasi diperbarui.');
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengubah status.');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!data.length) {
      toast.info('Tidak ada data untuk diekspor pada halaman ini.');
      return;
    }
    const rows = data.map((r) => {
      const o: Record<string, unknown> = {};
      config.columns.forEach((c) => {
        const v = r[c.key];
        o[c.label] = v && typeof v === 'object' ? JSON.stringify(v) : v;
      });
      o.id = r.id;
      return o;
    });
    downloadCsv(`${config.resource}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    toast.success('CSV berhasil diunduh.');
  };

  const importColumns = config.fields.filter((f) => f.type !== 'readonly' && !NO_EDIT.has(f.name)).map((f) => f.name);

  const downloadTemplate = () => {
    const csv = toCsv(importColumns, [Object.fromEntries(importColumns.map((c) => [c, '']))]);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `templat-impor-${config.resource}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onImportFile = async (file: File | null) => {
    setImportError(null);
    setImportResult(null);
    setImportRows([]);
    setImportHeaders([]);
    setImportFileName('');
    if (!file) return;
    if (file.size > 1024 * 1024) return setImportError('Berkas CSV maksimal 1 MB.');
    const text = await file.text();
    const { headers, rows } = parseCsv(text);
    if (!headers.length || !rows.length) return setImportError('Berkas CSV kosong atau tidak memiliki baris data.');
    const allowedCols = new Set(importColumns);
    const unknown = headers.filter((h) => !allowedCols.has(h));
    if (unknown.length) return setImportError(`Kolom tidak dikenal: ${unknown.join(', ')}. Gunakan templat yang disediakan.`);
    if (rows.length > 500) return setImportError('Maksimal 500 baris per impor.');
    setImportHeaders(headers);
    setImportRows(rows.slice(0, 500));
    setImportFileName(file.name);
  };

  const runImport = async () => {
    if (!importRows.length) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await post<any>('/api/admin', { resource: config.resource, action: 'import', rows: importRows });
      setImportResult({ inserted: res.inserted, failed: res.failed || [] });
      if (res.inserted > 0) toast.success(`${res.inserted} baris berhasil diimpor.`);
      if (res.failed?.length) toast.error(`${res.failed.length} baris gagal — lihat rinciannya.`);
      reload();
    } catch (e: any) {
      setImportError(e?.message || 'Impor gagal.');
    } finally {
      setImporting(false);
    }
  };

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Role Anda tidak memiliki izin untuk mengelola modul ini. Akses bersifat default-deny dan harus diberikan oleh Super Admin." />
      </Card>
    );
  }

  const allSelected = data.length > 0 && data.every((r) => selected.includes(r.id));
  const showPublish = !!(config.statusField || config.publishField);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic sm:flex">
            <Icon name={config.icon || 'layers'} className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy">{config.title}</h1>
            {config.description && <p className="mt-1 max-w-2xl text-sm text-muted">{config.description}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {config.exportable !== false && (
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Icon name="download" className="h-4 w-4" /> Export CSV
            </Button>
          )}
          {config.importable && (
            <Button variant="outline" size="sm" onClick={() => { setImportOpen(true); setImportRows([]); setImportHeaders([]); setImportError(null); setImportResult(null); setImportFileName(''); }}>
              <Icon name="upload" className="h-4 w-4" /> Impor CSV
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={reload}>
            <Icon name="refresh" className="h-4 w-4" /> Muat ulang
          </Button>
          {config.canCreate !== false && (
            <Button size="sm" onClick={openCreate}>
              <Icon name="plus" className="h-4 w-4" /> Tambah
            </Button>
          )}
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={config.searchPlaceholder || 'Cari…'} className="pl-10" aria-label="Cari data" />
          </div>
          {config.filters?.map((f) => (
            <Select key={f.key} value={filterValues[f.key] || ''} onChange={(e) => setFilterValues((v) => ({ ...v, [f.key]: e.target.value }))} className="lg:w-52" aria-label={f.label}>
              <option value="">{f.label}: Semua</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
          ))}
          {(search || Object.values(filterValues).some(Boolean)) && (
            <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setFilterValues({}); }}>
              <Icon name="x" className="h-4 w-4" /> Reset
            </Button>
          )}
        </div>
      </Card>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-academic/20 bg-softblue px-4 py-3 text-sm">
          <span className="font-semibold text-navy">{selected.length} data dipilih</span>
          {showPublish && (
            <>
              <Button size="sm" variant="primary" disabled={busy} onClick={() => bulk('publish')}><Icon name="check" className="h-4 w-4" /> Terbitkan</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk('unpublish')}>Tarik ke draf</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk('archive')}>Arsipkan</Button>
            </>
          )}
          {config.canDelete !== false && (
            <Button size="sm" variant="danger" disabled={busy} onClick={() => bulk('delete')}><Icon name="trash" className="h-4 w-4" /> Hapus</Button>
          )}
          <button type="button" onClick={() => setSelected([])} className="ml-auto text-xs font-semibold text-academic hover:underline">Batalkan pilihan</button>
        </div>
      )}

      {loading ? (
        <Card className="overflow-hidden p-0">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-28 sm:block" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={config.icon || 'inbox'}
          title="Belum ada data"
          description={config.emptyHint || 'Belum ada data yang cocok. Tambahkan data baru atau ubah filter pencarian.'}
          action={config.canCreate !== false ? <Button size="sm" onClick={openCreate}><Icon name="plus" className="h-4 w-4" /> Tambah data</Button> : undefined}
        />
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted">
                    <th className="w-10 px-4 py-3">
                      <input type="checkbox" aria-label="Pilih semua" checked={allSelected} onChange={(e) => setSelected(e.target.checked ? data.map((r) => r.id) : [])} className="h-4 w-4 accent-[#24558A]" />
                    </th>
                    {config.columns.map((c) => (
                      <th key={c.key} className={cn('px-4 py-3 font-semibold', c.className)}>{c.label}</th>
                    ))}
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((row) => (
                    <tr key={row.id} className="border-b border-line/70 last:border-0 hover:bg-mist/50">
                      <td className="px-4 py-3.5">
                        <input type="checkbox" aria-label={`Pilih baris ${row.id}`} checked={selected.includes(row.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, row.id] : s.filter((x) => x !== row.id)))} className="h-4 w-4 accent-[#24558A]" />
                      </td>
                      {config.columns.map((c) => (
                        <td key={c.key} className={cn('px-4 py-3.5 align-middle', c.className)}>
                          {c.render ? c.render(row) : <span className="line-clamp-2 text-slate-700">{row[c.key] === null || row[c.key] === undefined || row[c.key] === '' ? '—' : String(row[c.key])}</span>}
                        </td>
                      ))}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {showPublish && (
                            <button type="button" onClick={() => togglePublish(row)} disabled={busy} title={row[config.statusField || config.publishField || ''] === 'published' || row[config.publishField || ''] === true ? 'Tarik dari publikasi' : 'Terbitkan'} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-softblue hover:text-navy">
                              <Icon name={row[config.statusField || config.publishField || ''] === 'published' || row[config.publishField || ''] === true ? 'eye' : 'eye-off'} className="h-4 w-4" />
                            </button>
                          )}
                          {config.viewUrl && row[config.statusField || 'is_published'] === 'published' && (
                            <Link to={config.viewUrl(row)} target="_blank" title="Lihat di situs" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-softblue hover:text-navy">
                              <Icon name="external-link" className="h-4 w-4" />
                            </Link>
                          )}
                          {config.fields.length > 0 && (
                            <button type="button" onClick={() => openEdit(row)} title="Ubah" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-softblue hover:text-navy">
                              <Icon name="pencil" className="h-4 w-4" />
                            </button>
                          )}
                          {config.canDelete !== false && (
                            <button type="button" onClick={() => setDeleting(row)} title="Hapus" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-danger">
                              <Icon name="trash" className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {data.map((row) => (
              <Card key={row.id} className="p-4">
                <div className="flex items-start gap-3">
                  <input type="checkbox" aria-label={`Pilih baris ${row.id}`} checked={selected.includes(row.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, row.id] : s.filter((x) => x !== row.id)))} className="mt-1 h-4 w-4 accent-[#24558A]" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {config.columns.slice(0, 3).map((c) => (
                      <div key={c.key} className="text-sm">
                        <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{c.label}:</span>
                        {c.render ? c.render(row) : <span className="text-slate-700">{row[c.key] === null || row[c.key] === undefined || row[c.key] === '' ? '—' : String(row[c.key])}</span>}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-line pt-3">
                  {showPublish && (
                    <Button size="sm" variant="outline" onClick={() => togglePublish(row)} disabled={busy}>
                      <Icon name={row[config.statusField || ''] === 'published' || row[config.publishField || ''] === true ? 'eye-off' : 'eye'} className="h-4 w-4" />
                      {row[config.statusField || ''] === 'published' || row[config.publishField || ''] === true ? 'Tarik' : 'Terbitkan'}
                    </Button>
                  )}
                  {config.fields.length > 0 && <Button size="sm" variant="soft" onClick={() => openEdit(row)}><Icon name="pencil" className="h-4 w-4" /> Ubah</Button>}
                  {config.canDelete !== false && (
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(row)}><Icon name="trash" className="h-4 w-4" /></Button>
                  )}
                </div>
              </Card>
            ))}
          </div>

          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">
              Menampilkan {data.length ? (page - 1) * limit + 1 : 0}–{Math.min(page * limit, count)} dari {count} data
            </p>
            <Pagination page={page} pages={pages} onChange={setPage} />
          </div>
        </>
      )}

      {/* Create / edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.mode === 'create' ? `Tambah ${config.title}` : `Ubah ${config.title}`}
        description={editing?.mode === 'edit' ? `ID #${editing.row?.id}` : undefined}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Batal</Button>
            <Button onClick={submit} loading={saving}><Icon name="save" className="h-4 w-4" /> Simpan</Button>
          </>
        }
      >
        {formError && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" /> {formError}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {config.fields.map((f) => {
            const value = form[f.name];
            const setValue = (v: any) => setForm((s) => ({ ...s, [f.name]: v }));
            const span = f.span === 2 || ['html', 'textarea'].includes(f.type) ? 'sm:col-span-2' : '';
            if (f.type === 'toggle') {
              return (
                <div key={f.name} className={cn('flex items-center justify-between gap-4 rounded-2xl border border-line bg-mist/50 px-4 py-3', span)}>
                  <div>
                    <p className="text-[13px] font-semibold text-navy">{f.label}</p>
                    {f.hint && <p className="text-xs text-muted">{f.hint}</p>}
                  </div>
                  <Toggle checked={value === true || value === 'true'} onChange={(v) => setValue(v)} label={f.label} />
                </div>
              );
            }
            return (
              <Field key={f.name} label={f.label} required={f.required} hint={f.hint} className={span}>
                {f.type === 'textarea' && <Textarea rows={f.rows || 4} value={value ?? ''} onChange={(e) => setValue(e.target.value)} placeholder={f.placeholder} />}
                {f.type === 'html' && (
                  <div className="space-y-2">
                    <RichTextEditor value={value ?? ''} onChange={setValue} rows={f.rows || 10} placeholder={f.placeholder} folder={f.folder || 'konten'} />
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted">Pratinjau dirender seperti tampilan publik (tanpa CSS situs).</p>
                      <button type="button" onClick={() => setShowPreview((s) => !s)} className="shrink-0 text-xs font-semibold text-academic hover:underline">{showPreview ? 'Sembunyikan pratinjau' : 'Pratinjau'}</button>
                    </div>
                    {showPreview && <div className="rounded-2xl border border-line bg-mist/40 p-4"><RichText html={value} className="prose-sm" /></div>}
                  </div>
                )}
                {f.type === 'number' && <Input type="number" value={value ?? ''} onChange={(e) => setValue(e.target.value)} placeholder={f.placeholder} />}
                {f.type === 'datetime' && <Input type="datetime-local" value={value ?? ''} onChange={(e) => setValue(e.target.value)} />}
                {f.type === 'date' && <Input type="date" value={value ?? ''} onChange={(e) => setValue(e.target.value)} />}
                {f.type === 'time' && <Input type="time" value={value ?? ''} onChange={(e) => setValue(e.target.value)} />}
                {f.type === 'select' && (
                  <Select value={value ?? ''} onChange={(e) => setValue(e.target.value)}>
                    <option value="">— Pilih —</option>
                    {(f.options || []).map((o) => {
                      const needsPublish = !!(o.value === 'published' && config.publishPerm && !can(config.publishPerm));
                      const needsApprove = !!(o.value === 'approved' && config.approvePerm && !can(config.approvePerm));
                      return (
                        <option key={o.value} value={o.value} disabled={needsPublish || needsApprove}>
                          {o.label}{needsPublish ? ' (butuh izin terbit)' : needsApprove ? ' (butuh izin approval)' : ''}
                        </option>
                      );
                    })}
                  </Select>
                )}
                {f.type === 'relation' && (
                  <Select value={value ?? ''} onChange={(e) => setValue(e.target.value)}>
                    <option value="">— Pilih —</option>
                    {(options[f.optionsFrom || ''] || []).map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Select>
                )}
                {f.type === 'image' && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input value={value ?? ''} onChange={(e) => setValue(e.target.value)} placeholder="/images/... atau https://..." />
                      <UploadButton folder={f.folder || 'umum'} aspect={f.aspect} onUploaded={(url) => setValue(url)} label="Unggah" />
                    </div>
                    {value && <img src={value} alt="Pratinjau" className="h-24 w-full rounded-xl border border-line object-cover" />}
                  </div>
                )}
                {f.type === 'file' && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input value={value ?? ''} onChange={(e) => setValue(e.target.value)} placeholder="https://... atau unggah berkas" />
                      <UploadButton folder={f.folder || 'dokumen'} accept="application/pdf,.doc,.docx,.xls,.xlsx,.txt" onUploaded={(url) => setValue(url)} label="Unggah" />
                    </div>
                  </div>
                )}
                {(f.type === 'text' || f.type === 'readonly') && <Input value={value ?? ''} onChange={(e) => setValue(e.target.value)} placeholder={f.placeholder} readOnly={f.type === 'readonly'} />}
              </Field>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={`Impor CSV — ${config.title}`}
        description="Unggah CSV sesuai templat. Baris divalidasi satu per satu; baris gagal dilaporkan tanpa membatalkan baris yang valid."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={downloadTemplate}><Icon name="download" className="h-4 w-4" /> Unduh Templat</Button>
            <Button variant="outline" onClick={() => setImportOpen(false)} disabled={importing}>Tutup</Button>
            <Button onClick={runImport} loading={importing} disabled={!importRows.length}><Icon name="upload" className="h-4 w-4" /> Impor {importRows.length || ''} Baris</Button>
          </>
        }
      >
        <div className="space-y-4">
          {importError && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{importError}</p>}
          <div className="rounded-2xl border border-line bg-mist/50 p-4 text-[13px] leading-relaxed text-slate-600">
            <p className="font-semibold text-navy">Kolom yang dikenali</p>
            <p className="mt-1 break-words font-mono text-[12px]">{importColumns.join('; ')}</p>
            <p className="mt-2">Pemisah kolom boleh koma (,) atau titik koma (;). Baris pertama harus berisi nama kolom. Gunakan kolom is_placeholder untuk menandai konten contoh (penanda internal).</p>
          </div>
          <Field label="Berkas CSV" hint="Maksimal 1 MB dan 500 baris per impor.">
            <Input type="file" accept=".csv,text/csv" onChange={(e) => void onImportFile(e.target.files?.[0] || null)} />
          </Field>
          {importFileName && (
            <div className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold text-navy">{importFileName} — {importRows.length} baris siap diimpor</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[12px]">
                  <thead><tr className="border-b border-line text-muted">{importHeaders.map((h) => <th key={h} className="px-2 py-1.5 font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {importRows.slice(0, 5).map((r, i) => (
                      <tr key={i} className="border-b border-line/60 last:border-0">{importHeaders.map((h) => <td key={h} className="max-w-[180px] truncate px-2 py-1.5 text-slate-600">{r[h] || '—'}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {importRows.length > 5 && <p className="mt-2 text-xs text-muted">Menampilkan 5 baris pertama dari {importRows.length}.</p>}
            </div>
          )}
          {importResult && (
            <div className="rounded-2xl border border-line bg-mist/50 p-4">
              <p className="text-[13px] font-bold text-navy">Hasil impor: {importResult.inserted} berhasil, {importResult.failed.length} gagal</p>
              {importResult.failed.length > 0 && (
                <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[12.5px] text-red-700">
                  {importResult.failed.map((f, i) => <li key={i}>Baris {f.row}: {f.error}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Hapus data?"
        message={deleting ? `Data "${deleting.title || deleting.name || deleting.label || deleting.question || `#${deleting.id}`}" akan dihapus permanen. Tindakan ini tercatat di audit log.` : ''}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
        loading={busy}
      />
    </div>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  return <Badge tone={statusTone(status)} dot>{statusLabel(status)}</Badge>;
}

export function PublishBadge({ published }: { published?: boolean | null }) {
  return <Badge tone={published ? 'green' : 'slate'} dot>{published ? 'Terbit' : 'Draf'}</Badge>;
}
