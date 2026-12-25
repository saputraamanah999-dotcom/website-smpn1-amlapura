// Halaman tambahan v5: Kalender Akademik, Alumni, dan Barang Hilang/Ditemukan.
// Semua data nyata dari CMS admin; tanpa data = pesan kosong yang jujur.
import { useMemo, useState } from 'react';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import { Badge, Card, EmptyState, ErrorState, LinkButton, PageHero, Pagination, Skeleton, cn } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { fmtDate, stripHtml } from '../../lib/format';

/* ----------------------------- Kalender Akademik ---------------------------- */
const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function monthMatrix(year: number, month: number) {
  // Senin sebagai awal minggu (Indonesia).
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= days; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const sameDay = (a: Date | string, b: Date) => {
  const d = typeof a === 'string' ? new Date(a) : a;
  return d.getFullYear() === b.getFullYear() && d.getMonth() === b.getMonth() && d.getDate() === b.getDate();
};

export function KalenderAkademik() {
  const { data, loading, error, reload } = useFetch<any>('/api/content?resource=agendas&limit=48');
  const agendas: any[] = (data?.data || []).filter((a: any) => a.start_at);
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const cells = useMemo(() => monthMatrix(cursor.year, cursor.month), [cursor]);
  const agendaOn = (d: Date | null) => (d ? agendas.filter((a) => sameDay(a.start_at, d)) : []);
  const go = (dir: 1 | -1) => {
    setCursor((c) => {
      const m = c.month + dir;
      if (m < 0) return { year: c.year - 1, month: 11 };
      if (m > 11) return { year: c.year + 1, month: 0 };
      return { year: c.year, month: m };
    });
  };
  const monthAgendas = agendas.filter((a) => {
    const d = new Date(a.start_at);
    return d.getFullYear() === cursor.year && d.getMonth() === cursor.month;
  }).sort((a, b) => String(a.start_at).localeCompare(String(b.start_at)));

  return (
    <>
      <Seo title="Kalender Akademik — SMP Negeri 1 Amlapura" description="Kalender akademik dan agenda kegiatan SMP Negeri 1 Amlapura per bulan." />
      <PageHero title="Kalender Akademik" subtitle="Agenda kegiatan sekolah per bulan. Diperbarui langsung dari data agenda resmi." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Kalender Akademik' }]} />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]"><Skeleton className="h-96 rounded-3xl" /><Skeleton className="h-96 rounded-3xl" /></div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : agendas.length === 0 ? (
          <EmptyState icon="calendar-days" title="Belum ada agenda terjadwal" description="Kalender akan terisi setelah admin menambahkan agenda kegiatan sekolah." action={<LinkButton to="/informasi" size="sm">Lihat Informasi Sekolah</LinkButton>} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
            <Card className="p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={() => go(-1)} aria-label="Bulan sebelumnya" className="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-navy hover:bg-softblue"><Icon name="chevron-left" className="h-5 w-5" /></button>
                <div className="text-center">
                  <h2 className="font-display text-2xl font-bold text-navy">{MONTHS_ID[cursor.month]} {cursor.year}</h2>
                  <p className="text-[12.5px] text-muted">{monthAgendas.length} agenda bulan ini</p>
                </div>
                <button type="button" onClick={() => go(1)} aria-label="Bulan berikutnya" className="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-navy hover:bg-softblue"><Icon name="chevron-right" className="h-5 w-5" /></button>
              </div>
              <div className="mt-5 grid grid-cols-7 gap-1 text-center">
                {DAYS_ID.map((d) => <span key={d} className="py-1.5 text-[11.5px] font-bold uppercase tracking-wide text-muted">{d}</span>)}
                {cells.map((d, i) => {
                  if (!d) return <span key={`x${i}`} />;
                  const evs = agendaOn(d);
                  const isToday = sameDay(today, d);
                  return (
                    <div key={d.toISOString()} className={cn('flex min-h-11 flex-col items-center justify-center rounded-xl border text-[13.5px]', isToday ? 'border-gold bg-gold/10 font-bold text-navy' : 'border-transparent', evs.length > 0 && 'bg-softblue/70 font-semibold text-navy')} title={evs.map((e) => e.title).join(', ')}>
                      {d.getDate()}
                      {evs.length > 0 && <span className="mt-0.5 flex gap-0.5">{evs.slice(0, 3).map((e, j) => <span key={j} className={cn('h-1.5 w-1.5 rounded-full', j === 0 ? 'bg-academic' : 'bg-gold')} />)}</span>}
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-academic" /> Ada agenda</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold" /> Agenda tambahan</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border border-gold bg-gold/20" /> Hari ini</span>
              </p>
            </Card>
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-navy">Agenda {MONTHS_ID[cursor.month]}</h2>
              {monthAgendas.length === 0 ? (
                <EmptyState icon="calendar" title="Tidak ada agenda bulan ini" description="Pilih bulan lain pada kalender untuk melihat agenda terdekat." />
              ) : monthAgendas.map((a) => (
                <Card key={a.id} className="flex gap-4 p-4">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-navy text-white">
                    <span className="font-display text-xl font-bold leading-none">{new Date(a.start_at).getDate()}</span>
                    <span className="mt-0.5 text-[11px] font-semibold text-gold">{new Date(a.start_at).toLocaleDateString('id-ID', { month: 'short' })}</span>
                  </div>
                  <div className="min-w-0">
                    {a.category && <Badge tone="blue">{a.category}</Badge>}
                    <p className="mt-1 text-[15px] font-bold leading-snug text-navy">{a.title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[12.5px] text-muted">
                      {a.location && <span className="inline-flex items-center gap-1"><Icon name="map-pin" className="h-3.5 w-3.5" /> {a.location}</span>}
                      {a.end_at && <span className="inline-flex items-center gap-1"><Icon name="clock" className="h-3.5 w-3.5" /> s.d. {fmtDate(a.end_at)}</span>}
                    </p>
                  </div>
                </Card>
              ))}
              <LinkButton to="/akademik#agenda" variant="outline" size="sm" className="w-full">Semua agenda di halaman Akademik</LinkButton>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

/* ----------------------------------- Alumni --------------------------------- */
export function Alumni() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=alumni&limit=12&page=${page}`);
  const rows: any[] = data?.data || [];

  return (
    <>
      <Seo title="Alumni — SMP Negeri 1 Amlapura" description="Profil alumni SMP Negeri 1 Amlapura dan kelanjutan pendidikan mereka." />
      <PageHero title="Alumni Sekolah" subtitle="Jejak pendidik dan peserta didik setelah menyelesaikan pendidikan di SMP Negeri 1 Amlapura." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Alumni' }]} />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : rows.length === 0 ? (
          <EmptyState icon="user-round" title="Data alumni belum tersedia" description="Profil alumni ditambahkan oleh admin sekolah setelah data diverifikasi. Tidak ada data yang dipalsukan." action={<LinkButton to="/warga-sekolah" size="sm">Lihat Warga Sekolah</LinkButton>} />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((a) => (
                <Card key={a.id} className="flex h-full flex-col p-5">
                  <div className="flex items-center gap-4">
                    {a.photo_url ? (
                      <img src={a.photo_url} alt={a.name} className="h-16 w-16 rounded-2xl object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-academic to-navy font-display text-2xl font-bold text-white">{String(a.name || '?').slice(0, 1)}</span>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-[16.5px] font-bold leading-snug text-navy">{a.name}</h2>
                      {a.graduation_year ? <Badge tone="gold" className="mt-1">Angkatan {a.graduation_year}</Badge> : null}
                    </div>
                  </div>
                  {a.education_after && <p className="mt-3 text-[14px] leading-relaxed text-slate-600"><span className="font-semibold text-navy">Lanjut studi:</span> {a.education_after}{a.organization ? ` — ${a.organization}` : ''}</p>}
                  {a.occupation && <p className="mt-1.5 text-[14px] text-slate-600"><span className="font-semibold text-navy">Pekerjaan:</span> {a.occupation}</p>}
                  {a.story && <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed text-muted">{stripHtml(a.story, 160)}</p>}
                </Card>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Total {data?.count || 0} alumni</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}
      </section>
    </>
  );
}

/* ------------------------ Barang Hilang / Ditemukan ------------------------- */
const ITEM_STATUS: Record<string, { label: string; tone: 'blue' | 'gold' | 'navy' }> = {
  lost: { label: 'Hilang', tone: 'gold' },
  found: { label: 'Ditemukan', tone: 'blue' },
  claimed: { label: 'Sudah diklaim', tone: 'blue' },
  returned: { label: 'Sudah dikembalikan', tone: 'navy' },
};

export function LostFound() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=found_items&limit=12&page=${page}`);
  const rows: any[] = data?.data || [];

  return (
    <>
      <Seo title="Barang Hilang & Ditemukan — SMP Negeri 1 Amlapura" description="Papan informasi barang hilang dan ditemukan di lingkungan SMP Negeri 1 Amlapura." />
      <PageHero title="Barang Hilang & Ditemukan" subtitle="Papan pengumuman barang hilang/ditemukan. Laporkan melalui layanan sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Barang Hilang' }]} />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : rows.length === 0 ? (
          <EmptyState icon="package-open" title="Belum ada laporan barang" description="Daftar barang hilang/ditemukan tampil setelah admin menerbitkannya. Klaim barang dilakukan langsung di kantor tata usaha dengan membawa bukti kepemilikan." action={<LinkButton to="/informasi/layanan" size="sm">Layanan Sekolah</LinkButton>} />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((it) => {
                const st = ITEM_STATUS[it.status] || ITEM_STATUS.lost;
                return (
                  <Card key={it.id} className="flex h-full flex-col overflow-hidden">
                    <div className="relative h-44 bg-softblue">
                      {it.photo_url ? <img src={it.photo_url} alt={it.title} className="h-full w-full object-cover" loading="lazy" /> : (
                        <div className="flex h-full items-center justify-center text-academic"><Icon name="package-open" className="h-10 w-10 opacity-40" /></div>
                      )}
                      <Badge tone={st.tone} className="absolute left-3 top-3">{st.label}</Badge>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h2 className="line-clamp-2 text-[16.5px] font-bold leading-snug text-navy">{it.title}</h2>
                      <p className="mt-1.5 line-clamp-3 text-[14px] leading-relaxed text-slate-600">{stripHtml(it.description, 140)}</p>
                      <div className="mt-auto space-y-1 pt-4 text-[12.5px] text-muted">
                        {it.location && <p className="inline-flex items-center gap-1.5"><Icon name="map-pin" className="h-3.5 w-3.5" /> {it.location}</p>}
                        {it.occurred_on && <p className="inline-flex items-center gap-1.5"><Icon name="calendar" className="h-3.5 w-3.5" /> {fmtDate(it.occurred_on)}</p>}
                        {it.contact_hint && <p className="inline-flex items-center gap-1.5"><Icon name="info" className="h-3.5 w-3.5" /> {it.contact_hint}</p>}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Total {data?.count || 0} laporan</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}
        <Card className="mt-10 flex flex-col items-start justify-between gap-4 bg-gradient-to-br from-navy to-royal p-6 text-white sm:flex-row sm:items-center">
          <div>
            <p className="font-bold">Menemukan atau kehilangan barang di sekolah?</p>
            <p className="mt-1 text-sm text-white/75">Laporkan melalui halaman layanan sekolah agar diumumkan resmi di papan ini.</p>
          </div>
          <LinkButton to="/informasi/pengaduan" variant="gold" size="sm">Laporkan Sekarang</LinkButton>
        </Card>
      </section>
    </>
  );
}

