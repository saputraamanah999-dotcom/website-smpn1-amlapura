/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Skeleton, Textarea, Toggle, UploadButton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import BrandPanel from '../../components/BrandPanel';
import HomeSectionsEditor from '../../admin/HomeSectionsEditor';
import { put } from '../../lib/api';

const GROUP_LABELS: Record<string, string> = {
  identitas: 'Identitas Sekolah', beranda: 'Beranda', kontak: 'Kontak & Lokasi', sosial: 'Media Sosial', spmb: 'SPMB / PPDB', privasi: 'Privasi & Retensi',
};

const GROUP_HINTS: Record<string, string> = {
  sosial: 'Isi semua alamat sekaligus, lalu tekan TOMBOL SIMPAN SATU KALI di bagian bawah — tidak perlu menyimpan satu per satu.',
  spmb: 'Jadwal, persyaratan, dan kuota diatur lewat tombol kalender/tanggal, tombol tambah-baris, dan sakelar — tidak perlu menulis JSON.',
};

/* ---------------- Jenis pengaturan (bukan JSON mentah lagi) ---------------- */

type SettingRow = { id: number; key: string; label: string; value: string; description?: string; group_name?: string; is_locked?: boolean };

const JSON_KEYS = ['spmb_requirements', 'spmb_schedule', 'spmb_quota', 'spmb_advantages', 'home_sections'];

function kindOf(row: SettingRow): string {
  const k = row.key;
  if (JSON_KEYS.includes(k)) return k === 'home_sections' ? 'home_sections' : k;
  const v = String(row.value ?? '').trim().toLowerCase();
  if (k.endsWith('_aktif') || k.startsWith('tampilkan_') || k.endsWith('_enabled') || v === 'ya' || v === 'tidak' || v === 'true' || v === 'false') return 'bool';
  if (k.endsWith('_date') || k.endsWith('_deadline') || k.includes('tanggal')) return 'date';
  if (k.endsWith('_time') || k.includes('jam_layanan') || k.includes('_jam')) return 'text'; // jam layanan bebas ("07.30–16.00 WITA")
  if (k.endsWith('_image') || k === 'logo_url') return 'image';
  if (k.endsWith('_url') || k.startsWith('url_')) return 'url';
  if (k === 'ppdb_required_docs') return 'commaList';
  if (['warna_utama'].includes(k)) return 'color';
  return 'text';
}

function parseJsonSafe(raw: string | undefined, fallback: any = []): any {
  try { const v = JSON.parse(raw || ''); return v ?? fallback; } catch { return fallback; }
}

/* ---------------- Editor daftar sederhana (array of string) ---------------- */

function StringListEditor({ raw, onChange, placeholder, addLabel }: { raw: string; onChange: (v: string) => void; placeholder?: string; addLabel: string }) {
  const items: string[] = Array.isArray(parseJsonSafe(raw)) ? parseJsonSafe(raw) : [];
  const set = (next: string[]) => onChange(JSON.stringify(next.filter((x) => x.trim() !== '')));
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-softblue text-[12px] font-bold text-academic">{i + 1}</span>
          <Input value={it} placeholder={placeholder} onChange={(e) => set(items.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Item ${i + 1}`} />
          <Button type="button" variant="outline" size="sm" onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Hapus baris"><Icon name="trash" className="h-4 w-4 text-danger" /></Button>
        </div>
      ))}
      <Button type="button" variant="soft" size="sm" onClick={() => onChange(JSON.stringify([...items, '']))}><Icon name="plus" className="h-4 w-4" /> {addLabel}</Button>
    </div>
  );
}

/* ------------- Editor jadwal SPMB (tahap + kalender + uraian) ------------- */

function ScheduleListEditor({ raw, onChange }: { raw: string; onChange: (v: string) => void }) {
  const items: any[] = Array.isArray(parseJsonSafe(raw)) ? parseJsonSafe(raw) : [];
  const set = (next: any[]) => onChange(JSON.stringify(next.filter((x) => (x.stage || '').trim() !== '')));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border border-line bg-mist/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-navy">Tahap {i + 1}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Hapus tahap"><Icon name="trash" className="h-4 w-4 text-danger" /></Button>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_180px]">
            <Input value={it.stage || ''} placeholder="Nama tahap (contoh: Pendaftaran Online)" onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, stage: e.target.value } : x)))} aria-label="Nama tahap" />
            <Input type="date" value={it.date || ''} onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} aria-label="Tanggal tahap" title="Pilih tanggal lewat kalender" />
          </div>
          <Input className="mt-2" value={it.description || ''} placeholder="Keterangan singkat (opsional)" onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} aria-label="Keterangan tahap" />
        </div>
      ))}
      <Button type="button" variant="soft" size="sm" onClick={() => onChange(JSON.stringify([...items, { stage: '', date: '', description: '' }]))}><Icon name="plus" className="h-4 w-4" /> Tambah tahap</Button>
    </div>
  );
}

/* --------------------- Editor kuota per jalur SPMB ------------------------ */

const JALUR_SPMB = ['Reguler', 'Prestasi', 'Afirmasi', 'Zonasi', 'Inklusi'];

function QuotaListEditor({ raw, onChange }: { raw: string; onChange: (v: string) => void }) {
  const items: any[] = Array.isArray(parseJsonSafe(raw)) ? parseJsonSafe(raw) : [];
  const set = (next: any[]) => onChange(JSON.stringify(next.filter((x) => (x.pathway || '').trim() !== '')));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-mist/40 p-3">
          <Field label="Jalur" className="min-w-[160px] flex-1">
            <Input list="jalur-spmb" value={it.pathway || ''} placeholder="Reguler" onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, pathway: e.target.value } : x)))} aria-label="Nama jalur" />
          </Field>
          <Field label="Kuota (kursi)" className="w-36">
            <Input type="number" min={0} value={it.quota ?? ''} placeholder="288" onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, quota: parseInt(e.target.value, 10) || 0 } : x)))} aria-label="Jumlah kuota" />
          </Field>
          <Button type="button" variant="outline" size="sm" onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Hapus jalur"><Icon name="trash" className="h-4 w-4 text-danger" /></Button>
        </div>
      ))}
      <datalist id="jalur-spmb">{JALUR_SPMB.map((j) => <option key={j} value={j} />)}</datalist>
      <Button type="button" variant="soft" size="sm" onClick={() => onChange(JSON.stringify([...items, { pathway: '', quota: 0 }]))}><Icon name="plus" className="h-4 w-4" /> Tambah jalur</Button>
    </div>
  );
}

/* ------------------ Editor keunggulan (judul + deskripsi) ----------------- */

function TitleDescListEditor({ raw, onChange }: { raw: string; onChange: (v: string) => void }) {
  const items: any[] = Array.isArray(parseJsonSafe(raw)) ? parseJsonSafe(raw) : [];
  const set = (next: any[]) => onChange(JSON.stringify(next.filter((x) => (x.title || '').trim() !== '')));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border border-line bg-mist/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-navy">Keunggulan {i + 1}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Hapus keunggulan"><Icon name="trash" className="h-4 w-4 text-danger" /></Button>
          </div>
          <Input className="mt-2" value={it.title || ''} placeholder="Judul singkat" onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} aria-label="Judul keunggulan" />
          <Textarea className="mt-2" rows={2} value={it.description || ''} placeholder="Penjelasan singkat" onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} aria-label="Deskripsi keunggulan" />
        </div>
      ))}
      <Button type="button" variant="soft" size="sm" onClick={() => onChange(JSON.stringify([...items, { title: '', description: '' }]))}><Icon name="plus" className="h-4 w-4" /> Tambah keunggulan</Button>
    </div>
  );
}

/* --------------------- Editor daftar dipisah koma ------------------------- */

function CommaListEditor({ raw, onChange, placeholder }: { raw: string; onChange: (v: string) => void; placeholder?: string }) {
  const items = String(raw || '').split(',').map((s) => s.trim()).filter(Boolean);
  const set = (next: string[]) => onChange(next.map((s) => s.trim()).filter(Boolean).join(','));
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input value={it} placeholder={placeholder} onChange={(e) => set(items.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Item ${i + 1}`} />
          <Button type="button" variant="outline" size="sm" onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Hapus baris"><Icon name="trash" className="h-4 w-4 text-danger" /></Button>
        </div>
      ))}
      <Button type="button" variant="soft" size="sm" onClick={() => set([...items, ''])}><Icon name="plus" className="h-4 w-4" /> Tambah item</Button>
    </div>
  );
}

/* ------------------------------- Halaman ---------------------------------- */

export default function SettingsAdmin() {
  const { can, me } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch<any>(can('settings.manage') ? '/api/admin?resource=site_settings&limit=100&sort=id&order=asc' : null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [savingGroup, setSavingGroup] = useState<string | null>(null);

  const rows: SettingRow[] = data?.data || [];
  const isSuper = !!me?.roles?.includes('super_admin');

  useEffect(() => {
    const init: Record<string, string> = {};
    rows.forEach((r) => { init[r.key] = r.value ?? ''; });
    setDraft(init);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const grouped = useMemo(() => {
    const map: Record<string, SettingRow[]> = {};
    rows.forEach((r) => { (map[r.group_name || 'lainnya'] ||= []).push(r); });
    return map;
  }, [rows]);

  if (!can('settings.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Pengaturan situs memerlukan izin settings.manage." />
      </Card>
    );
  }

  const locked = (row: SettingRow) => row.is_locked && !isSuper;
  const dirtyCount = (list: SettingRow[]) => list.filter((r) => !locked(r) && (draft[r.key] ?? '') !== (r.value ?? '')).length;

  const validateJsonKeys = (list: SettingRow[]): string | null => {
    for (const r of list) {
      if (JSON_KEYS.includes(r.key) && locked(r)) continue;
      if (JSON_KEYS.includes(r.key)) {
        try { JSON.parse(draft[r.key] || '[]'); } catch { return `${r.label} berisi JSON tidak valid — buka bagian “Lanjutan” untuk memperbaiki.`; }
      }
    }
    return null;
  };

  // SATU tombol simpan per seksi: semua perubahan pada kartu disimpan berurutan.
  const saveGroup = async (group: string, list: SettingRow[]) => {
    const dirty = list.filter((r) => !locked(r) && (draft[r.key] ?? '') !== (r.value ?? ''));
    if (!dirty.length) return toast.info('Tidak ada perubahan yang perlu disimpan.');
    const bad = validateJsonKeys(dirty);
    if (bad) return toast.error(bad);
    setSavingGroup(group);
    const fails: string[] = [];
    for (const r of dirty) {
      try {
        await put('/api/admin', { resource: 'site_settings', id: r.id, value: draft[r.key] ?? '' });
      } catch (e: any) {
        fails.push(`${r.label}: ${e?.message || 'gagal'}`);
      }
    }
    setSavingGroup(null);
    if (fails.length) toast.error(`Sebagian gagal disimpan — ${fails.join(' · ')}`);
    else toast.success(`${dirty.length} pengaturan "${GROUP_LABELS[group] || group}" tersimpan.`);
    reload();
  };

  const renderEditor = (row: SettingRow) => {
    const val = draft[row.key] ?? '';
    const set = (v: string) => setDraft((d) => ({ ...d, [row.key]: v }));
    const kind = kindOf(row);
    const dis = locked(row);
    switch (kind) {
      case 'home_sections':
        return (
          <>
            <HomeSectionsEditor value={val || '[]'} onChange={set} disabled={dis} />
            <details className="mt-3 rounded-xl border border-line bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-muted">Lanjutan (JSON — untuk pengguna mahir)</summary>
              <div className="mt-2">
                <Textarea rows={8} value={val} onChange={(e) => set(e.target.value)} disabled={dis} className="font-mono text-[12.5px]" />
              </div>
            </details>
          </>
        );
      case 'spmb_requirements':
        return (
          <>
            <StringListEditor raw={val} onChange={set} placeholder="Contoh: Fotokopi ijazah SD legalized" addLabel="Tambah persyaratan" />
            <details className="mt-3 rounded-xl border border-line bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-muted">Lanjutan (JSON)</summary>
              <Textarea className="mt-2 font-mono text-[12.5px]" rows={4} value={val} onChange={(e) => set(e.target.value)} disabled={dis} />
            </details>
          </>
        );
      case 'spmb_schedule':
        return (
          <>
            <ScheduleListEditor raw={val} onChange={set} />
            <details className="mt-3 rounded-xl border border-line bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-muted">Lanjutan (JSON)</summary>
              <Textarea className="mt-2 font-mono text-[12.5px]" rows={4} value={val} onChange={(e) => set(e.target.value)} disabled={dis} />
            </details>
          </>
        );
      case 'spmb_quota':
        return (
          <>
            <QuotaListEditor raw={val} onChange={set} />
            <details className="mt-3 rounded-xl border border-line bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-muted">Lanjutan (JSON)</summary>
              <Textarea className="mt-2 font-mono text-[12.5px]" rows={4} value={val} onChange={(e) => set(e.target.value)} disabled={dis} />
            </details>
          </>
        );
      case 'spmb_advantages':
        return (
          <>
            <TitleDescListEditor raw={val} onChange={set} />
            <details className="mt-3 rounded-xl border border-line bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-muted">Lanjutan (JSON)</summary>
              <Textarea className="mt-2 font-mono text-[12.5px]" rows={4} value={val} onChange={(e) => set(e.target.value)} disabled={dis} />
            </details>
          </>
        );
      case 'commaList':
        return <CommaListEditor raw={val} onChange={set} placeholder="Contoh: Akta Kelahiran" />;
      case 'bool': {
        const isTrue = val === 'ya' || val === 'true';
        const writeFormat = val === 'true' || val === 'false' ? (v: boolean) => (v ? 'true' : 'false') : (v: boolean) => (v ? 'ya' : 'tidak');
        return (
          <div className="flex items-center gap-3">
            <Toggle checked={isTrue} onChange={(v) => set(writeFormat(v))} label={row.label} disabled={dis} />
            <span className={cn('text-[12.5px] font-semibold', isTrue ? 'text-success' : 'text-muted')}>{isTrue ? 'Aktif' : 'Nonaktif'}</span>
          </div>
        );
      }
      case 'date':
        return <Input type="date" value={val} onChange={(e) => set(e.target.value)} disabled={dis} title="Pilih tanggal lewat kalender" />;
      case 'url':
        return <Input type="url" inputMode="url" value={val} placeholder="https://…" onChange={(e) => set(e.target.value)} disabled={dis} />;
      case 'color':
        return (
          <div className="flex items-center gap-2">
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(val) ? val : '#12355B'} onChange={(e) => set(e.target.value)} disabled={dis} aria-label="Pilih warna" className="h-10 w-12 cursor-pointer rounded-xl border border-line bg-white p-1" />
            <Input value={val} onChange={(e) => set(e.target.value)} disabled={dis} className="w-32 font-mono" />
          </div>
        );
      case 'image':
        return (
          <div className="flex flex-wrap items-center gap-3">
            {val && <img src={val} alt={row.label} className="h-14 w-24 rounded-xl border border-line bg-white object-cover" />}
            <UploadButton folder="brand" accept="image/*" label={val ? 'Ganti gambar' : 'Unggah gambar'} onUploaded={(url) => set(url)} />
            {val && <Input value={val} onChange={(e) => set(e.target.value)} disabled={dis} className="min-w-[220px] flex-1 font-mono text-[12px]" />}
          </div>
        );
      case 'text':
      default:
        if (row.key === 'seo_keywords' || row.key === 'footer_description' || row.key === 'hero_subtitle' || row.key === 'watermark') {
          return <Textarea rows={2} value={val} onChange={(e) => set(e.target.value)} disabled={dis} />;
        }
        return <Input value={val} onChange={(e) => set(e.target.value)} disabled={dis} placeholder={row.description ? '' : undefined} />;
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Pengaturan Situs</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">Tanggal memakai kalender, ya/tidak memakai sakelar (on/off), dan daftar memakai tombol tambah baris. Setiap SEKSI punya satu tombol Simpan di bagian bawah — isi dulu semua kolom, lalu simpan sekali.</p>
      </div>

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        [<BrandPanel key="brand" rows={rows} onSaved={reload} />, ...Object.entries(grouped).map(([group, list]) => {
          const dirty = dirtyCount(list);
          return (
            <Card key={group} className="p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={group === 'kontak' ? 'phone' : group === 'sosial' ? 'share' : group === 'spmb' ? 'clipboard-list' : group === 'privasi' ? 'shield-check' : group === 'beranda' ? 'home' : 'building'} className="h-4 w-4" /></span>
                  <div>
                    <h2 className="text-lg font-bold text-navy">{GROUP_LABELS[group] || group}</h2>
                    {GROUP_HINTS[group] && <p className="text-xs text-muted">{GROUP_HINTS[group]}</p>}
                  </div>
                </div>
                {dirty > 0 && <Badge tone="gold">{dirty} perubahan belum disimpan</Badge>}
              </div>
              <div className="space-y-4">
                {list.map((row) => {
                  const isLocked = locked(row);
                  const kind = kindOf(row);
                  return (
                    <div key={row.id} className={cn('rounded-2xl border p-4', isLocked ? 'border-gold/30 bg-gold/5' : 'border-line bg-mist/30')}>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13.5px] font-bold text-navy">{row.label}</p>
                        {row.is_locked && <Badge tone="gold"><Icon name="lock" className="h-3 w-3" /> Terkunci</Badge>}
                        <code className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-muted">{row.key}</code>
                      </div>
                      {row.description && <p className="mt-1 text-xs leading-relaxed text-muted">{row.description}</p>}
                      <div className="mt-3">{renderEditor(row)}</div>
                      {isLocked && <p className="mt-1.5 text-xs text-[#c99f2e]">Hanya Super Admin yang dapat mengubah pengaturan ini.</p>}
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-[12.5px] text-muted">{dirty > 0 ? `${dirty} kolom berubah — tekan Simpan Seksi sekali untuk semuanya.` : 'Semua kolom pada seksi ini sudah tersimpan.'}</p>
                <Button onClick={() => saveGroup(group, list)} loading={savingGroup === group} disabled={dirty === 0}><Icon name="save" className="h-4 w-4" /> Simpan Seksi</Button>
              </div>
            </Card>
          );
        })]
      )}
    </div>
  );
}
