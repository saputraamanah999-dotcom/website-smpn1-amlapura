import { Fragment, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Input, Pagination, Skeleton, cn } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { fmtDate, timeAgo } from '../../lib/format';

export default function AuditLogPage() {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const { data, loading, error, reload } = useFetch<any>(can('audit.view') ? `/api/admin?resource=audit_logs&limit=20&page=${page}&search=${encodeURIComponent(debounced)}` : null, [page, debounced]);

  if (!can('audit.view')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Audit log hanya dapat diakses oleh role dengan izin audit.view (mis. Super Admin, Kepala Sekolah)." />
      </Card>
    );
  }

  const rows: any[] = data?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Audit Log</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Catatan siapa melakukan apa, kapan, pada objek apa. Setiap mutasi melalui API admin dan aksi layanan tercatat otomatis.</p>
        </div>
        <Button variant="outline" size="sm" onClick={reload}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari aksi, resource, atau email pengguna…" className="pl-10" aria-label="Cari audit log" />
        </div>
      </Card>

      {loading ? (
        <Card className="p-0">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="border-b border-line px-5 py-4 last:border-0"><Skeleton className="h-5 w-full" /></div>)}</Card>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <EmptyState icon="shield-check" title="Belum ada aktivitas tercatat" description="Audit log akan terisi saat admin atau pengguna berizin melakukan tindakan." />
      ) : (
        <>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted">
                    <th className="px-4 py-3 font-semibold">Waktu</th>
                    <th className="px-4 py-3 font-semibold">Pengguna</th>
                    <th className="px-4 py-3 font-semibold">Aksi</th>
                    <th className="px-4 py-3 font-semibold">Resource</th>
                    <th className="px-4 py-3 font-semibold">Objek</th>
                    <th className="px-4 py-3 text-right font-semibold">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((l) => (
                    <Fragment key={l.id}>
                      <tr className="border-b border-line/70 last:border-0 hover:bg-mist/50">
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted"><span className="block font-medium text-slate-700">{timeAgo(l.created_at)}</span>{fmtDate(l.created_at, true)}</td>
                        <td className="px-4 py-3.5 text-[13px] text-slate-700">{l.user_email || 'system'}</td>
                        <td className="px-4 py-3.5"><Badge tone={l.action.includes('delete') ? 'red' : l.action.includes('publish') || l.action.includes('approve') ? 'green' : l.action.startsWith('auth') ? 'slate' : 'blue'}>{l.action}</Badge></td>
                        <td className="px-4 py-3.5 text-[13px] text-slate-700">{l.resource}</td>
                        <td className="px-4 py-3.5 font-mono text-xs text-muted">{l.resource_id || '—'}</td>
                        <td className="px-4 py-3.5 text-right">
                          {l.details && <button type="button" onClick={() => setOpen(open === l.id ? null : l.id)} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-academic hover:bg-softblue">{open === l.id ? 'Tutup' : 'Lihat'}</button>}
                        </td>
                      </tr>
                      {open === l.id && l.details && (
                        <tr className="border-b border-line/70 bg-mist/40">
                          <td colSpan={6} className="px-4 py-3">
                            <pre className="max-h-64 overflow-auto rounded-xl bg-navy p-3 text-[11.5px] leading-relaxed text-white/85">{JSON.stringify(l.details, null, 2)}</pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">Total {data?.count || 0} catatan audit</p>
            <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}
