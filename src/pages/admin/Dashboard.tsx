import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Badge, Button, Card, LinkButton, SectionHeading, Skeleton, cn } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { fmtDate, fmtNumber, timeAgo } from '../../lib/format';
import { get, qs } from '../../lib/api';

function MiniBars({ data }: { data: { date: string; page_views: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.page_views || 0));
  return (
    <div className="flex h-40 items-stretch gap-1.5" role="img" aria-label="Grafik page views harian">
      {data.map((d) => {
        const pct = Math.max(3, ((d.page_views || 0) / max) * 100);
        return (
          <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className="mb-1 text-[10px] font-semibold tabular-nums text-muted">{d.page_views || 0}</span>
            <div className="w-full max-w-[34px] rounded-t-md bg-gradient-to-t from-academic to-royal transition-all group-hover:from-gold group-hover:to-gold" style={{ height: `${pct}%` }} />
            <span className="pointer-events-none absolute -top-8 z-10 hidden whitespace-nowrap rounded-lg bg-navy px-2 py-1 text-[10px] font-semibold text-white shadow group-hover:block">{d.page_views} page views · {d.date}</span>
          </div>
        );
      })}
    </div>
  );
}

async function countOf(resource: string, filters: Record<string, string> = {}) {
  try {
    const res = await get<any>(`/api/admin${qs({ resource, limit: 1, ...filters })}`);
    return res.count as number;
  } catch {
    return null;
  }
}

export default function Dashboard() {
  const { me, can } = useAuth();
  const [range, setRange] = useState(30);
  const analytics = useFetch<any>(can('analytics.view') ? `/api/analytics?range=${range}` : null, [range]);
  const agendas = useFetch<any>('/api/content?resource=agendas&upcoming=1&limit=4');
  const audit = useFetch<any>(can('audit.view') ? '/api/admin?resource=audit_logs&limit=6' : null);
  const modules = useFetch<any>('/api/admin?resource=module_status&limit=50');
  // KPI counts (permission-aware: each call returns null when not allowed)
  const kpiKey = `${me?.user?.id}-${me?.permissions?.join(',')}`;
  const kpis = useFetch<any>(null);
  useEffect(() => {
    const load = async () => {
      const out: Record<string, number | null> = {};
      const jobs: [string, string, Record<string, string>][] = [];
      if (can('news.manage')) {
        jobs.push(['news_total', 'news', {}], ['news_draft', 'news', { f_status: 'draft' }], ['news_review', 'news', { f_status: 'review' }], ['news_published', 'news', { f_status: 'published' }], ['news_scheduled', 'news', { f_status: 'scheduled' }]);
      }
      if (can('services_queue.manage')) {
        jobs.push(['complaints_received', 'complaints', { f_status: 'received' }], ['complaints_progress', 'complaints', { f_status: 'in_progress' }], ['guestbook_pending', 'guestbook_entries', { f_status: 'pending' }], ['works_pending', 'student_works', { f_status: 'pending' }]);
      }
      if (can('admissions.manage')) jobs.push(['ppdb_submitted', 'ppdb_registrations', { f_status: 'submitted' }], ['ppdb_total', 'ppdb_registrations', {}]);
      if (can('media.manage')) jobs.push(['media_total', 'media_files', {}]);
      if (can('pages.manage')) jobs.push(['pages_total', 'pages', {}]);
      if (can('documents.manage')) jobs.push(['docs_total', 'documents', {}]);
      if (can('library.manage')) jobs.push(['loans_active', 'loans', { f_status: 'borrowed' }], ['reservations_pending', 'reservations', { f_status: 'pending' }]);
      if (can('users.manage')) jobs.push(['users_total', 'profiles', {}]);
      await Promise.all(jobs.map(async ([key, res, f]) => { out[key] = await countOf(res, f); }));
      kpis.setData(out);
    };
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kpiKey]);

  const k = kpis.data || {};
  const dailyAll: any[] = analytics.data?.daily || [];
  const daily = dailyAll.slice(-14);
  const cur = analytics.data?.current;
  const prev = analytics.data?.previous;
  const delta = (a?: number, b?: number) => {
    if (a === undefined || b === undefined || b === 0) return null;
    return Math.round(((a - b) / b) * 100);
  };

  const quickActions = [
    { to: '/admin/cms/news', icon: 'newspaper', label: 'Tulis berita', perm: 'news.manage' },
    { to: '/admin/cms/announcements', icon: 'megaphone', label: 'Buat pengumuman', perm: 'announcements.manage' },
    { to: '/admin/media', icon: 'image-plus', label: 'Unggah media', perm: 'media.manage' },
    { to: '/admin/people', icon: 'user-plus', label: 'Tambah guru', perm: 'profile.manage' },
    { to: '/admin/cms/pages', icon: 'file-text', label: 'Buat halaman', perm: 'pages.manage' },
    { to: '/admin/cms/agendas', icon: 'calendar', label: 'Tambah agenda', perm: 'agendas.manage' },
    { to: '/admin/cms/navigation', icon: 'list', label: 'Kelola menu', perm: 'navigation.manage' },
  ].filter((a) => can(a.perm));

  const moduleSummary = useMemo(() => {
    const list: any[] = modules.data?.data || [];
    const map: Record<string, number> = {};
    list.forEach((m) => { map[m.status] = (map[m.status] || 0) + 1; });
    return { total: list.length, map };
  }, [modules.data]);

  const kpiCards = [
    { label: `Page views (${range} hari)`, value: cur ? fmtNumber(cur.page_views) : '—', icon: 'eye', delta: delta(cur?.page_views, prev?.page_views), show: can('analytics.view') },
    { label: 'Pengunjung unik (sesi)', value: cur ? fmtNumber(cur.unique_visitors) : '—', icon: 'users', delta: delta(cur?.unique_visitors, prev?.unique_visitors), show: can('analytics.view') },
    { label: 'Berita terbit', value: k.news_published ?? '—', icon: 'newspaper', hint: k.news_draft !== null && k.news_draft !== undefined ? `${k.news_draft} draf · ${k.news_scheduled ?? 0} terjadwal` : undefined, show: can('news.manage') },
    { label: 'Menunggu review', value: k.news_review ?? '—', icon: 'clock', hint: 'Antrean approval berita', show: can('news.manage') },
    { label: 'Pengaduan masuk', value: k.complaints_received ?? '—', icon: 'message-square-warning', hint: k.complaints_progress !== null && k.complaints_progress !== undefined ? `${k.complaints_progress} sedang diproses` : undefined, show: can('services_queue.manage') },
    { label: 'Antrean moderasi', value: (Number(k.guestbook_pending || 0) + Number(k.works_pending || 0)) || 0, icon: 'inbox', hint: `${k.guestbook_pending ?? 0} buku tamu · ${k.works_pending ?? 0} mading`, show: can('services_queue.manage') },
    { label: 'Pendaftar SPMB', value: k.ppdb_total ?? '—', icon: 'clipboard-list', hint: k.ppdb_submitted ? `${k.ppdb_submitted} baru masuk` : undefined, show: can('admissions.manage') },
    { label: 'Media tersimpan', value: k.media_total ?? '—', icon: 'folder', hint: 'Berkas di Supabase Storage', show: can('media.manage') },
    { label: 'Peminjaman aktif', value: k.loans_active ?? '—', icon: 'library', hint: k.reservations_pending !== null && k.reservations_pending !== undefined ? `${k.reservations_pending} reservasi menunggu` : undefined, show: can('library.manage') },
    { label: 'Pengguna terdaftar', value: k.users_total ?? '—', icon: 'user', hint: 'Profil akun', show: can('users.manage') },
  ].filter((c) => c.show);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-academic">Admin Control Center</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy sm:text-3xl">Selamat datang, {me?.profile?.full_name?.split(' ')[0] || 'Admin'}</h1>
          <p className="mt-1 text-sm text-muted">Ringkasan kondisi situs, konten, layanan, dan antrean pekerjaan sesuai izin role Anda.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/" variant="outline" size="sm"><Icon name="external-link" className="h-4 w-4" /> Lihat situs</LinkButton>
          {can('analytics.view') && <LinkButton to="/admin/analytics" variant="primary" size="sm"><Icon name="chart" className="h-4 w-4" /> Analytics lengkap</LinkButton>}
        </div>
      </div>

      {kpiCards.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((c) => (
            <Card key={c.label} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[13px] font-medium text-muted">{c.label}</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={c.icon} className="h-4 w-4" /></span>
              </div>
              <div className="mt-2 flex items-end gap-2">
                <p className="text-[28px] font-bold leading-none tracking-tight text-navy">{c.value}</p>
                {c.delta !== null && c.delta !== undefined && (
                  <span className={cn('mb-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold', c.delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')}>{c.delta >= 0 ? '+' : ''}{c.delta}%</span>
                )}
              </div>
              {c.hint && <p className="mt-1.5 text-xs text-muted">{c.hint}</p>}
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-navy">Trafik {range} Hari Terakhir</h2>
              <p className="text-xs text-muted">Page views harian dari event nyata (traffic internal admin dipisahkan). Grafik menampilkan 14 hari terakhir.</p>
            </div>
            {can('analytics.view') && (
              <div className="flex shrink-0 items-center gap-2">
                <div className="flex rounded-xl border border-line bg-white p-0.5" role="group" aria-label="Rentang tanggal dashboard">
                  {[7, 30, 90].map((r) => (
                    <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r} className={cn('rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors', range === r ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue')}>{r}h</button>
                  ))}
                </div>
                <Link to="/admin/analytics" className="text-[13px] font-semibold text-academic hover:underline">Detail</Link>
              </div>
            )}
          </div>
          {!can('analytics.view') ? (
            <p className="mt-6 rounded-2xl bg-mist px-4 py-8 text-center text-sm text-muted">Role Anda tidak memiliki izin analytics.view.</p>
          ) : analytics.loading ? (
            <Skeleton className="mt-5 h-36 w-full" />
          ) : daily.length === 0 ? (
            <div className="mt-5 rounded-2xl bg-mist px-4 py-8 text-center text-sm text-muted">Belum ada data. Trafik akan tercatat saat pengunjung membuka halaman publik.</div>
          ) : (
            <>
              <div className="mt-5"><MiniBars data={daily} /></div>
              <div className="mt-2 flex justify-between text-[10.5px] text-muted"><span>{daily[0]?.date?.slice(5)}</span><span>{daily[daily.length - 1]?.date?.slice(5)}</span></div>
            </>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-navy">Aksi Cepat</h2>
          {quickActions.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Tidak ada aksi cepat untuk role Anda.</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 [&>*]:min-w-0">
              {quickActions.map((a) => (
                <Link key={a.to} to={a.to} className="group flex min-w-0 items-start gap-2.5 rounded-2xl border border-line bg-mist/40 px-3 py-3 text-[13px] font-semibold leading-snug text-navy transition-colors hover:border-academic/30 hover:bg-softblue">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-academic shadow-sm transition-colors group-hover:bg-navy group-hover:text-gold"><Icon name={a.icon} className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1 break-words">{a.label}</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy">Agenda Terdekat</h2>
            <Link to="/admin/cms/agendas" className="text-[13px] font-semibold text-academic hover:underline">Kelola</Link>
          </div>
          {agendas.loading ? (
            <div className="mt-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : (agendas.data?.data || []).length === 0 ? (
            <p className="mt-4 text-sm text-muted">Belum ada agenda terjadwal.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {(agendas.data?.data || []).map((a: any) => (
                <li key={a.id} className="flex gap-3">
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-softblue text-navy">
                    <span className="text-base font-bold leading-none">{new Date(a.start_at).getDate()}</span>
                    <span className="text-[9.5px] font-bold uppercase text-academic">{new Date(a.start_at).toLocaleDateString('id-ID', { month: 'short' })}</span>
                  </div>
                  <div className="min-w-0"><p className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-navy">{a.title}</p><p className="text-[11.5px] text-muted">{fmtDate(a.start_at, true)}</p></div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy">Status Modul</h2>
            <Link to="/admin/modules" className="text-[13px] font-semibold text-academic hover:underline">Semua</Link>
          </div>
          {modules.loading ? (
            <div className="mt-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
          ) : (
            <>
              <div className="mt-4 space-y-2.5">
                {Object.entries(moduleSummary.map).map(([status, n]) => (
                  <div key={status} className="flex items-center justify-between gap-3 rounded-xl bg-mist/60 px-3.5 py-2.5">
                    <span className="text-[13px] font-medium text-slate-700">{status}</span>
                    <Badge tone={status === 'Ready for UAT' ? 'green' : status === 'Awaiting configuration' ? 'amber' : status === 'Disabled' ? 'slate' : 'blue'}>{n}</Badge>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-muted">Total {moduleSummary.total} modul tercatat. Status mengikuti definisi resmi: Planned, In development, Awaiting configuration, Ready for UAT, Production verified, Disabled.</p>
            </>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy">Aktivitas Admin Terbaru</h2>
            {can('audit.view') && <Link to="/admin/audit" className="text-[13px] font-semibold text-academic hover:underline">Audit log</Link>}
          </div>
          {!can('audit.view') ? (
            <p className="mt-4 text-sm text-muted">Audit log hanya dapat dilihat oleh role dengan izin audit.view.</p>
          ) : audit.loading ? (
            <div className="mt-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : (audit.data?.data || []).length === 0 ? (
            <p className="mt-4 text-sm text-muted">Belum ada aktivitas tercatat.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {(audit.data?.data || []).map((l: any) => (
                <li key={l.id} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-softblue text-academic"><Icon name="activity" className="h-3.5 w-3.5" /></span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug text-navy">{l.action} <span className="font-normal text-muted">· {l.resource}</span></p>
                    <p className="truncate text-[11.5px] text-muted">{l.user_email} · {timeAgo(l.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {kpiCards.length === 0 && (
        <Card className="p-6">
          <h2 className="text-lg font-bold text-navy">Dasbor Umum</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">Statistik modul spesifik akan muncul setelah izin modul diberikan ke role Anda. Sementara itu, area berikut tetap dapat digunakan langsung.</p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 [&>*]:min-w-0">
            {[
              { to: '/admin/modules', icon: 'list', label: 'Status Modul' },
              { to: '/admin/notifications', icon: 'bell', label: 'Notifikasi' },
              { to: '/admin/panduan', icon: 'help-circle', label: 'Panduan' },
              { to: '/portal', icon: 'user', label: 'Portal Warga' },
            ].map((a) => (
              <Link key={a.to} to={a.to} className="group flex min-w-0 items-start gap-2.5 rounded-2xl border border-line bg-mist/40 px-3 py-3 text-[13px] font-semibold leading-snug text-navy transition-colors hover:border-academic/30 hover:bg-softblue">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-academic shadow-sm transition-colors group-hover:bg-navy group-hover:text-gold"><Icon name={a.icon} className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1 break-words">{a.label}</span>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
