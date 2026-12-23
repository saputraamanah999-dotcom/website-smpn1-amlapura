import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { post } from '../../lib/api';

export default function RolesAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch<any>(can('roles.manage') ? '/api/users?matrix=1' : null);
  const [role, setRole] = useState('admin');
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const matrix: Record<string, string[]> = data?.matrix || {};
  const permissions: any[] = data?.permissions || [];
  const roles: string[] = data?.roles || [];
  const labels: Record<string, string> = data?.labels || {};

  useEffect(() => {
    if (data) setDraft(matrix[role] || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, role]);

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    permissions.forEach((p) => { (map[p.group] ||= []).push(p); });
    return map;
  }, [permissions]);

  if (!can('roles.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Matriks role & permission hanya dapat diubah oleh Super Admin (roles.manage)." />
      </Card>
    );
  }

  const dirty = JSON.stringify([...(matrix[role] || [])].sort()) !== JSON.stringify([...draft].sort());
  const isSuper = role === 'super_admin';

  const save = async () => {
    setSaving(true);
    try {
      await post('/api/users', { action: 'set-role-permissions', role, permissions: draft });
      toast.success(`Izin untuk role ${labels[role] || role} disimpan.`);
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan izin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Role &amp; Permission</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">Otorisasi granular default-deny: pengguna hanya memperoleh izin yang secara eksplisit diberikan pada role-nya. Super Admin selalu memiliki seluruh izin dan tidak dapat diubah. Setiap perubahan tercatat di audit log.</p>
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]"><Skeleton className="h-96 rounded-3xl" /><Skeleton className="h-96 rounded-3xl" /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          <Card className="p-3">
            <p className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Daftar Role</p>
            <ul className="space-y-1">
              {roles.map((r) => (
                <li key={r}>
                  <button type="button" onClick={() => setRole(r)} className={cn('flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-semibold transition-colors', role === r ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue hover:text-navy')}>
                    <span className="truncate">{labels[r] || r}</span>
                    <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-bold', role === r ? 'bg-white/20 text-white' : 'bg-softblue text-academic')}>{r === 'super_admin' ? 'Semua' : (matrix[r] || []).length}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-navy">{labels[role] || role}</h2>
                <p className="text-xs text-muted">{isSuper ? 'Super Admin selalu memiliki seluruh izin (wildcard).' : `${draft.length} dari ${permissions.length} izin dipilih.`}</p>
              </div>
              <div className="flex items-center gap-2">
                {dirty && !isSuper && <Badge tone="amber">Perubahan belum disimpan</Badge>}
                <Button variant="outline" size="sm" onClick={() => setDraft(matrix[role] || [])} disabled={!dirty || isSuper}>Reset</Button>
                <Button size="sm" onClick={save} loading={saving} disabled={isSuper || !dirty}><Icon name="save" className="h-4 w-4" /> Simpan Izin</Button>
              </div>
            </div>

            <div className="mt-5 space-y-6">
              {Object.entries(grouped).map(([group, perms]) => (
                <div key={group}>
                  <p className="mb-2.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-academic"><span className="h-px w-5 bg-gold" /> {group}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {perms.map((p) => {
                      const checked = isSuper || draft.includes(p.key);
                      return (
                        <label key={p.key} className={cn('flex items-start gap-3 rounded-2xl border px-4 py-3 transition-colors', checked ? 'border-academic/25 bg-softblue/50' : 'border-line bg-white', isSuper ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:border-academic/30')}>
                          <input type="checkbox" checked={checked} disabled={isSuper} onChange={(e) => setDraft((d) => (e.target.checked ? [...d, p.key] : d.filter((x) => x !== p.key)))} className="mt-0.5 h-4 w-4 accent-[#24558A]" />
                          <span className="min-w-0"><span className="block text-[13.5px] font-semibold text-navy">{p.label}</span><code className="mt-0.5 block text-[11px] text-muted">{p.key}</code></span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
