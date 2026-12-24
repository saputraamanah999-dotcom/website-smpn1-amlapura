import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import BrandPanel from '../../components/BrandPanel';
import HomeSectionsEditor from '../../admin/HomeSectionsEditor';
import { put } from '../../lib/api';

const GROUP_LABELS: Record<string, string> = {
  identitas: 'Identitas Sekolah', beranda: 'Beranda', kontak: 'Kontak & Lokasi', sosial: 'Media Sosial', spmb: 'SPMB / PPDB', privasi: 'Privasi & Retensi',
};

export default function SettingsAdmin() {
  const { can, me } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch<any>(can('settings.manage') ? '/api/admin?resource=site_settings&limit=100&sort=id&order=asc' : null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const rows: any[] = data?.data || [];
  const isSuper = !!me?.roles?.includes('super_admin');

  useEffect(() => {
    const init: Record<string, string> = {};
    rows.forEach((r) => { init[r.key] = r.value ?? ''; });
    setDraft(init);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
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

  const save = async (row: any) => {
    const value = draft[row.key] ?? '';
    if (row.key === 'home_sections') {
      try {
        const parsed = JSON.parse(value);
        if (!Array.isArray(parsed)) throw new Error('Harus berupa array JSON.');
        parsed.forEach((s: any) => { if (!s.key) throw new Error('Setiap item wajib memiliki "key".'); });
        setJsonError(null);
      } catch (e: any) {
        setJsonError(`JSON tidak valid: ${e?.message}`);
        return;
      }
    }
    setSavingKey(row.key);
    try {
      await put('/api/admin', { resource: 'site_settings', id: row.id, value });
      toast.success(`"${row.label}" disimpan.`);
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingKey(null);
    }
  };

  const formatJson = () => {
    try {
      const parsed = JSON.parse(draft.home_sections || '[]');
      setDraft((d) => ({ ...d, home_sections: JSON.stringify(parsed, null, 2) }));
      setJsonError(null);
    } catch (e: any) {
      setJsonError(`JSON tidak valid: ${e?.message}`);
    }
  };

  const locked = (row: any) => row.is_locked && !isSuper;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Pengaturan Situs</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">Identitas sekolah dan watermark terkunci untuk melindungi dari perubahan tidak sah. Nilai kosong ditampilkan sebagai placeholder “Menunggu konfirmasi sekolah” di situs publik — tidak ada data yang dikarang.</p>
      </div>

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        [<BrandPanel key="brand" rows={rows} onSaved={reload} />, ...Object.entries(grouped).map(([group, list]) => (
          <Card key={group} className="p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={group === 'kontak' ? 'phone' : group === 'sosial' ? 'share' : group === 'spmb' ? 'clipboard-list' : group === 'privasi' ? 'shield-check' : group === 'beranda' ? 'home' : 'building'} className="h-4 w-4" /></span>
              <h2 className="text-lg font-bold text-navy">{GROUP_LABELS[group] || group}</h2>
            </div>
            <div className="space-y-4">
              {list.map((row) => {
                const isLocked = locked(row);
                const dirty = (draft[row.key] ?? '') !== (row.value ?? '');
                const long = row.key === 'hero_subtitle' || row.key === 'footer_description' || row.key === 'watermark' || row.key === 'seo_keywords';
                return (
                  <div key={row.id} className={cn('rounded-2xl border p-4', isLocked ? 'border-gold/30 bg-gold/5' : 'border-line bg-mist/30')}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold text-navy">
                          {row.label}
                          {row.is_locked && <Badge tone="gold"><Icon name="lock" className="h-3 w-3" /> Terkunci</Badge>}
                          <code className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-muted">{row.key}</code>
                        </p>
                        {row.description && <p className="mt-1 text-xs leading-relaxed text-muted">{row.description}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {row.key === 'home_sections' && <Button variant="outline" size="sm" onClick={formatJson}>Rapikan JSON</Button>}
                        <Button size="sm" onClick={() => save(row)} loading={savingKey === row.key} disabled={!dirty || isLocked}><Icon name="save" className="h-4 w-4" /> Simpan</Button>
                      </div>
                    </div>
                    <div className="mt-3">
                      {row.key === 'home_sections' ? (
                        <>
                          <HomeSectionsEditor value={draft[row.key] ?? '[]'} onChange={(v) => setDraft((d) => ({ ...d, home_sections: v }))} disabled={isLocked} />
                          <details className="mt-3 rounded-xl border border-line bg-white p-3">
                            <summary className="cursor-pointer text-xs font-semibold text-muted">Lanjutan (JSON — untuk pengguna mahir)</summary>
                            <div className="mt-2">
                              <Textarea rows={8} value={draft[row.key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [row.key]: e.target.value }))} disabled={isLocked} className="font-mono text-[12.5px]" />
                              {jsonError && <p className="mt-1.5 text-xs font-medium text-danger">{jsonError}</p>}
                            </div>
                          </details>
                        </>
                      ) : row.key.endsWith('_aktif') ? (
                        <button type="button" role="switch" aria-checked={draft[row.key] !== 'tidak'} aria-label={row.label} disabled={isLocked}
                          onClick={() => setDraft((d) => ({ ...d, [row.key]: d[row.key] === 'tidak' ? 'ya' : 'tidak' }))}
                          className={cn('h-8 w-14 rounded-full p-1 transition-colors duration-300', draft[row.key] !== 'tidak' ? 'bg-academic' : 'bg-slate-300')}>
                          <span className={cn('block h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 motion-reduce:transition-none', draft[row.key] !== 'tidak' && 'translate-x-6')} />
                        </button>
                      ) : long ? (
                        <Textarea rows={row.key === 'home_sections' ? 8 : 2} value={draft[row.key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [row.key]: e.target.value }))} disabled={isLocked} className={cn(row.key === 'home_sections' && 'font-mono text-[12.5px]')} />
                      ) : (
                        <Input value={draft[row.key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [row.key]: e.target.value }))} disabled={isLocked} />
                      )}
                      {isLocked && <p className="mt-1.5 text-xs text-[#8a6d20]">Hanya Super Admin yang dapat mengubah pengaturan ini. Nama resmi sekolah dan watermark juga dilindungi di sisi server.</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))]
      )}
    </div>
  );
}
