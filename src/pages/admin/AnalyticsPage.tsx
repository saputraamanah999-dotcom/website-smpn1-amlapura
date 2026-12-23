import { useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { downloadCsv, fmtNumber } from '../../lib/format';

function Bars({ data }: { data: { date: string; page_views: number; unique_visitors: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.page_views || 0));
  const showLabels = data.length <= 31;
  return (
    <div className="flex h-52 items-stretch gap-1" role="img" aria-label="Grafik page views harian">
      {data.map((d) => {
        const pct = Math.max(3, ((d.page_views || 0) / max) * 100);
        return (
          <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            {showLabels && <span className="mb-1 hidden text-[9.5px] font-semibold tabular-nums text-muted sm:block">{d.page_views || 0}</span>}
            <div className="w-full max-w-[26px] rounded-t-md bg-gradient-to-t from-academic to-royal transition-all group-hover:from-gold group-hover:to-gold" style={{ height: `${pct}%` }} />
            <span className="pointer-events-none absolute -top-8 z-10 hidden whitespace-nowrap rounded-lg bg-navy px-2 py-1 text-[10px] font-semibold text-white shadow group-hover:block">{d.date} · {d.page_views} views · {d.unique_visitors} sesi</span>
          </div>
        );
      })}
    </div>
  );
}

function Breakdown({ title, items, total, icon }: { title: string; items: { label: string; value: number }[]; total: number; icon: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <Card className="h-full min-w-0 p-5">
      <h3 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name={icon} className="h-4 w-4 shrink-0 text-academic" /> <span className="min-w-0 break-words">{title}</span></h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Belum ada data.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((it) => (
            <li key={it.label}>
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="min-w-0 truncate font-medium text-slate-700">{it.label}</span>
                <span className="shrink-0 tabular-nums text-muted">{fmtNumber(it.value)}{total > 0 ? ` · ${Math.round((it.value / total) * 100)}%` : ''}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-gradient-to-r from-academic to-royal" style={{ width: `${(it.value / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function AnalyticsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [range, setRange] = useState(30);
  const { data, loading, error, reload } = useFetch<any>(can('analytics.view') ? `/api/analytics?range=${range}` : null, [range]);

  if (!can('analytics.view')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Role Anda tidak memiliki izin analytics.view." />
      </Card>
    );
  }

  const cur = data?.current;
  const prev = data?.previous;
  const delta = (a?: number, b?: number) => {
    if (a === undefined || b === undefined || !b) return null;
    return Math.round(((a - b) / b) * 100);
  };
  const daily = data?.daily || [];

  const exportCsv = () => {
    if (!cur) return;
    const rows = [
      ...cur.top_pages.map((p: any) => ({ section: 'top_pages', label: p.label, value: p.value })),
      ...cur.referrers.map((p: any) => ({ section: 'referrers', label: p.label, value: p.value })),
      ...cur.devices.map((p: any) => ({ section: 'devices', label: p.label, value: p.value })),
      ...cur.browsers.map((p: any) => ({ section: 'browsers', label: p.label, value: p.value })),
      ...cur.searches.map((p: any) => ({ section: 'internal_search', label: p.label, value: p.value })),
      ...(cur.cta_clicks || []).map((p: any) => ({ section: 'cta_click', label: p.label, value: p.value })),
      ...(cur.banner_interactions || []).map((p: any) => ({ section: 'banner', label: p.label, value: p.value })),
    ];
    downloadCsv(`analytics-${range}hari-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    toast.success('Data analytics diekspor.');
  };

  const kpis = cur
    ? [
        { label: 'Page views', value: cur.page_views, delta: delta(cur.page_views, prev?.page_views), icon: 'eye' },
        { label: 'Pengunjung unik (perkiraan sesi)', value: cur.unique_visitors, delta: delta(cur.unique_visitors, prev?.unique_visitors), icon: 'users' },
        { label: 'Sesi dimulai', value: cur.sessions, delta: delta(cur.sessions, prev?.sessions), icon: 'activity' },
        { label: 'Pengunjung kembali (perkiraan)', value: cur.returning_visitors, delta: delta(cur.returning_visitors, prev?.returning_visitors), icon: 'refresh' },
        { label: 'Event tercatat', value: cur.events, delta: delta(cur.events, prev?.events), icon: 'layers' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Analytics Pengunjung</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Statistik dari event nyata yang tercatat di database. Tanpa fingerprinting dan tanpa PII — pengunjung anonim tidak dapat diidentifikasi namanya.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-line bg-white p-1">
            {[7, 30, 90].map((r) => (
              <button key={r} type="button" onClick={() => setRange(r)} className={cn('rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors', range === r ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue')}>{r} hari</button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!cur}><Icon name="download" className="h-4 w-4" /> Export CSV</Button>
          <Button variant="outline" size="sm" onClick={reload}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {kpis.map((c) => (
              <Card key={c.label} className="h-full p-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12.5px] font-medium leading-snug text-muted">{c.label}</p>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={c.icon} className="h-4 w-4" /></span>
                </div>
                <div className="mt-2 flex items-end gap-2">
                  <p className="text-[26px] font-bold leading-none tracking-tight text-navy">{fmtNumber(c.value)}</p>
                  {c.delta !== null && c.delta !== undefined && <span className={cn('mb-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold', c.delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')}>{c.delta >= 0 ? '+' : ''}{c.delta}%</span>}
                </div>
                <p className="mt-1.5 text-[11px] text-muted">vs periode sebelumnya</p>
              </Card>
            ))}
          </div>

          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-navy">Tren Harian {range} Hari Terakhir</h2>
                <p className="text-xs text-muted">Page views harian {range} hari terakhir menurut WITA (agregat harian, traffic internal admin dipisahkan). Arahkan kursor ke batang untuk melihat angka.</p>
              </div>
              <Badge tone="blue">Diperbarui {new Date(data.generated_at).toLocaleString('id-ID')}</Badge>
            </div>
            {daily.length === 0 ? (
              <p className="mt-6 rounded-2xl bg-mist px-4 py-10 text-center text-sm text-muted">Belum ada data pada rentang ini. Data akan muncul setelah pengunjung membuka halaman publik.</p>
            ) : (
              <>
                <div className="mt-6"><Bars data={daily} /></div>
                <div className="mt-2 flex justify-between text-[10.5px] text-muted"><span>{daily[0]?.date}</span><span>{daily[daily.length - 1]?.date}</span></div>
              </>
            )}
          </Card>

          <div className="grid items-stretch gap-5 lg:grid-cols-2 [&>*]:min-w-0">
            <Breakdown title="Halaman Terpopuler" items={cur.top_pages} total={cur.page_views} icon="file-text" />
            <Breakdown title="Sumber Trafik (referrer)" items={cur.referrers} total={cur.page_views} icon="link" />
            <Breakdown title="Perangkat" items={cur.devices} total={cur.events} icon="monitor" />
            <Breakdown title="Peramban" items={cur.browsers} total={cur.events} icon="globe" />
            <Breakdown title="Sistem Operasi" items={cur.os} total={cur.events} icon="layers" />
            <Breakdown title="Kelas Layar" items={cur.screens} total={cur.events} icon="monitor" />
            <Breakdown title="Kata Kunci Pencarian Internal" items={cur.searches} total={cur.searches.reduce((n: number, s: any) => n + s.value, 0)} icon="search" />
            <Breakdown title="Sumber Kampanye (UTM)" items={cur.utm_sources} total={cur.events} icon="tag" />
            <Breakdown title="Klik CTA (hero, akses cepat, ajakan)" items={cur.cta_clicks || []} total={cur.events} icon="target" />
            <Breakdown title="Interaksi Banner & Popup (tayang / klik)" items={cur.banner_interactions || []} total={cur.events} icon="megaphone" />
          </div>

          <Card className="p-6">
            <h2 className="text-lg font-bold text-navy">Berita Paling Banyak Dibaca</h2>
            {(data.top_news || []).length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada berita terbit.</p>
            ) : (
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {(data.top_news || []).map((n: any, i: number) => (
                  <li key={n.id} className="flex items-center gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[13px] font-bold text-academic shadow-sm">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-navy">{n.title}</span>
                    <span className="shrink-0 text-xs font-semibold text-muted">{fmtNumber(n.views)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-bold text-navy">Definisi Metrik &amp; Privasi</h2>
            <dl className="mt-4 grid gap-4 text-[13px] leading-relaxed text-slate-600 sm:grid-cols-2">
              <div><dt className="font-bold text-navy">Page views</dt><dd>Jumlah event page_view pada halaman publik.</dd></div>
              <div><dt className="font-bold text-navy">Pengunjung unik (perkiraan)</dt><dd>Jumlah session_id berbeda yang menghasilkan page_view. Session id acak disimpan di peramban, bukan identitas pribadi.</dd></div>
              <div><dt className="font-bold text-navy">Sesi</dt><dd>Jumlah event session_start (satu per tab per sesi kunjungan).</dd></div>
              <div><dt className="font-bold text-navy">Pengunjung kembali (perkiraan)</dt><dd>Sesi yang tercatat pada lebih dari satu tanggal berbeda.</dd></div>
              <div><dt className="font-bold text-navy">Traffic internal</dt><dd>Event dari akun staf yang sedang login ditandai internal dan tidak dihitung dalam statistik publik.</dd></div>
              <div><dt className="font-bold text-navy">Retensi</dt><dd>Event mentah disimpan sesuai kebijakan retensi sekolah (default 90 hari). Kami tidak mengetahui nama pengunjung anonim.</dd></div>
            </dl>
          </Card>
        </>
      )}
    </div>
  );
}
