/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import SchoolKid from '../../components/SchoolKid';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Input, LinkButton, Notice, PageHero, Pagination, SectionHeading, Select, Skeleton, Tabs, cn } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useSite } from '../../contexts/SiteContext';
import { buildIcs, fmtDate, stripHtml } from '../../lib/format';
import { publicText } from '../../lib/publicText';
import { track } from '../../lib/analytics';

/* ------------------------------- Profil Sekolah ------------------------------ */
export function Profile() {
  const { settings } = useSite();
  const pages = useFetch<any>('/api/content?resource=pages');
  const facilities = useFetch<any>('/api/content?resource=facilities');
  const partners = useFetch<any>('/api/content?resource=partners');

  const facts = [
    { label: 'Nama resmi', value: settings.school_name || 'SMP NEGERI 1 AMLAPURA' },
    { label: 'Jenjang', value: 'Sekolah Menengah Pertama (SMP)' },
    { label: 'NPSN', value: settings.npsn },
    { label: 'Akreditasi', value: settings.accreditation },
    { label: 'Kurikulum', value: settings.curriculum },
    { label: 'Alamat', value: settings.address },
    { label: 'Telepon', value: settings.phone },
    { label: 'Email', value: settings.email },
  ];

  return (
    <>
      <Seo title="Profil Sekolah — SMP Negeri 1 Amlapura" description="Profil, sejarah, visi-misi, struktur organisasi, sarana, dan kemitraan SMP Negeri 1 Amlapura." />
      <PageHero title="Profil Sekolah" subtitle="Identitas, sejarah, visi-misi, struktur organisasi, sarana, dan kemitraan sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Profil Sekolah' }]} />

      <section className="container-school py-12 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <Card className="p-6 sm:p-8">
            <SectionHeading eyebrow="Identitas" title="Identitas Sekolah" description="Data faktual hanya diisi dari dokumen resmi. Kolom bertanda menunggu konfirmasi belum memiliki data." />
            <dl className="grid gap-3 sm:grid-cols-2">
              {facts.filter((f) => (f.value || '').trim()).map((f) => (
                <div key={f.label} className="rounded-2xl border border-line bg-tint px-4 py-3">
                  <dt className="text-[12px] font-medium text-muted">{f.label}</dt>
                  <dd className="mt-1 text-[15px] font-semibold text-navy">{f.value}</dd>
                </div>
              ))}
              {facts.filter((f) => (f.value || '').trim()).length === 0 && (
                <div className="rounded-2xl border border-dashed border-line bg-tint px-4 py-4 text-[14.5px] text-slate-600 sm:col-span-2">Data identitas resmi sekolah akan ditampilkan setelah dikonfirmasi pihak sekolah.</div>
              )}
            </dl>
            <Notice tone="gold" className="mt-5">
              Foto dan aset resmi sekolah akan ditampilkan setelah diserahkan dan diizinkan oleh pihak sekolah.
            </Notice>
          </Card>

          <div className="space-y-4">
            <Card className="p-6">
              <h3 className="flex items-center gap-2.5 text-lg font-bold text-navy"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name="landmark" className="h-4 w-4" /></span> Halaman Profil</h3>
              {pages.loading ? (
                <div className="mt-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
              ) : pages.error ? (
                <ErrorState message={pages.error} onRetry={pages.reload} className="mt-4" />
              ) : (
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {(pages.data?.data || []).map((p: any) => (
                    <li key={p.id}>
                      <Link to={`/halaman/${p.slug}`} className="group flex items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-2.5 text-[13.5px] font-semibold text-navy transition-colors hover:border-academic/30 hover:bg-softblue">
                        <span className="truncate">{p.title}</span>
                        <Icon name="arrow-right" className="h-4 w-4 shrink-0 text-academic opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="p-6" id="fasilitas">
              <h3 className="flex items-center gap-2.5 text-lg font-bold text-navy"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold/15 text-[#7a5f1c]"><Icon name="school" className="h-4 w-4" /></span> Fasilitas</h3>
              {facilities.loading ? (
                <div className="mt-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
              ) : (
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {(facilities.data?.data || []).map((f: any) => (
                    <li key={f.id} className="rounded-xl bg-mist/60 px-3.5 py-2.5 text-[13.5px] font-medium text-navy">{f.name}</li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-muted">Daftar fasilitas disusun dari data resmi sekolah.</p>
            </Card>
          </div>
        </div>
      </section>

      <section className="container-school pb-16">
        <SectionHeading eyebrow="Sarana" title="Sarana & Prasarana" description="Dokumentasi fasilitas gedung, ruang belajar, dan penunjang pembelajaran." />
        {facilities.loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(facilities.data?.data || []).map((f: any) => (
              <Card key={f.id} className="overflow-hidden">
                <div className="h-44 bg-softblue">
                  {f.image_url ? <img src={f.image_url} alt={f.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center text-academic"><Icon name="school" className="h-10 w-10 opacity-40" /></div>}
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[16px] font-bold text-navy">{f.name}</h3>
                    <Badge tone="blue">{f.category || 'Fasilitas'}</Badge>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{stripHtml(f.description, 160)}</p>
                  {(publicText(f.capacity) || publicText(f.condition)) && (
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      {publicText(f.capacity) && <div className="rounded-xl bg-tint px-3 py-2"><dt className="text-muted">Kapasitas</dt><dd className="mt-0.5 font-semibold text-navy">{publicText(f.capacity)}</dd></div>}
                      {publicText(f.condition) && <div className="rounded-xl bg-tint px-3 py-2"><dt className="text-muted">Kondisi</dt><dd className="mt-0.5 font-semibold text-navy">{publicText(f.condition)}</dd></div>}
                    </dl>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="container-school pb-16">
        <SectionHeading eyebrow="Kerja Sama" title="Mitra Sekolah" description="Daftar mitra resmi akan tampil setelah perjanjian kerja sama disetujui untuk dipublikasikan." />
        {(partners.data?.data || []).length === 0 ? (
          <EmptyState icon="handshake" title="Belum ada data mitra" description="Admin sekolah dapat menambahkan mitra beserta dokumen kerja sama yang boleh dipublikasikan." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(partners.data?.data || []).map((p: any) => (
              <Card key={p.id} className="p-5">
                <div className="flex items-center gap-3">
                  {p.logo_url ? <img src={p.logo_url} alt={p.name} className="h-12 w-12 rounded-xl object-contain" /> : <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name="handshake" className="h-5 w-5" /></span>}
                  <div><p className="font-bold text-navy">{p.name}</p><p className="text-xs text-muted">{p.type || 'Mitra'}</p></div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{p.description}</p>
                {p.website_url && <a href={p.website_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline">Kunjungi situs <Icon name="external-link" className="h-4 w-4" /></a>}
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/* --------------------------------- CMS Page --------------------------------- */
export function CmsPage() {
  const { slug } = useParams();
  const { data, loading, error } = useFetch<any>(slug ? `/api/content?resource=pages&slug=${encodeURIComponent(slug)}` : null, [slug]);
  const page = data?.data;
  const siblings: any[] = data?.siblings || [];

  if (loading) {
    return (
      <div className="container-school space-y-4 py-16">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );
  }
  if (error || !page) {
    return (
      <div className="container-school py-20">
        <EmptyState icon="file-text" title="Halaman tidak ditemukan" description="Halaman yang Anda cari belum tersedia atau belum diterbitkan." action={<LinkButton to="/" size="sm">Kembali ke beranda</LinkButton>} />
      </div>
    );
  }

  return (
    <>
      <Seo title={`${page.meta_title || page.title} — SMP Negeri 1 Amlapura`} description={page.meta_description || page.subtitle || undefined} image={page.cover_url || undefined} />
      <PageHero title={page.title} subtitle={page.subtitle || undefined} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Profil', to: '/profil' }, { label: page.title }]} />
      <section className="container-school py-12 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <article>
            {page.cover_url && <img src={page.cover_url} alt={page.title} className="mb-6 aspect-[16/7] w-full rounded-3xl object-cover shadow-[var(--shadow-card)]" />}
            <Card className="p-6 sm:p-9">
              <RichText html={page.body} />
              <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-xs text-muted">
                <span>Terakhir diperbarui: {fmtDate(page.updated_at)}</span>
                <span className="inline-flex items-center gap-1.5"><Icon name="shield-check" className="h-3.5 w-3.5" /> Konten dikelola Admin Control Center</span>
              </div>
            </Card>
          </article>
          <aside className="space-y-4">
            <Card className="p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-academic">Halaman Lainnya</p>
              <ul className="mt-3 space-y-1">
                {siblings.map((s: any) => (
                  <li key={s.id}>
                    <Link to={`/halaman/${s.slug}`} className={cn('flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors', s.slug === slug ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue hover:text-navy')}>
                      <span className="truncate">{s.title}</span>
                      {s.slug === slug && <Icon name="chevron-right" className="h-4 w-4 shrink-0" />}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="bg-gradient-to-br from-navy to-royal p-5 text-white">
              <p className="text-sm font-bold">Butuh informasi lain?</p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">Sampaikan pertanyaan atau permohonan informasi melalui layanan sekolah.</p>
              <div className="mt-4 flex flex-col gap-2">
                <LinkButton to="/informasi/pengaduan" variant="gold" size="sm">Kirim Pengaduan</LinkButton>
                <LinkButton to="/kontak" variant="white" size="sm">Hubungi Sekolah</LinkButton>
              </div>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

/* --------------------------------- Akademik --------------------------------- */
export function Academic() {
  const programs = useFetch<any>('/api/content?resource=programs');
  const agendas = useFetch<any>('/api/content?resource=agendas&upcoming=1&limit=12');
  const achievements = useFetch<any>('/api/content?resource=achievements&limit=9');
  const [tab, setTab] = useState('semua');

  const allPrograms: any[] = programs.data?.data || [];
  const filtered = tab === 'semua' ? allPrograms : allPrograms.filter((p) => p.category === tab);
  const agendaList: any[] = agendas.data?.data || [];
  const tabs = [
    { key: 'semua', label: 'Semua', count: allPrograms.length },
    { key: 'unggulan', label: 'Program Unggulan', count: allPrograms.filter((p) => p.category === 'unggulan').length },
    { key: 'ekstrakurikuler', label: 'Ekstrakurikuler', count: allPrograms.filter((p) => p.category === 'ekstrakurikuler').length },
    { key: 'projek', label: 'Projek', count: allPrograms.filter((p) => p.category === 'projek').length },
  ];

  const exportIcs = () => {
    const ics = buildIcs(agendaList.map((a) => ({ title: a.title, start: a.start_at, end: a.end_at, location: a.location, description: a.description })));
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kalender-akademik-smpn1-amlapura.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Seo title="Akademik — SMP Negeri 1 Amlapura" description="Kurikulum, program unggulan, ekstrakurikuler, agenda akademik, dan prestasi SMP Negeri 1 Amlapura." />
      <PageHero title="Akademik & Program" subtitle="Kurikulum, program unggulan, ekstrakurikuler, agenda akademik, dan prestasi peserta didik." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Akademik' }]} image="/images/classroom.jpg" />

      <section className="container-school py-12 sm:py-16">
        <div className="grid gap-5 lg:grid-cols-3">
          {[
            { icon: 'book-open', title: 'Kurikulum', desc: 'Struktur kurikulum dan program pembelajaran sekolah.', to: '/halaman/kurikulum' },
            { icon: 'flag', title: 'OSIS', desc: 'Organisasi Siswa Intra Sekolah: profil dan program kerja.', to: '/halaman/osis' },
            { icon: 'heart', title: '7 Kebiasaan Anak Indonesia Hebat', desc: 'Gerakan pembiasaan harian peserta didik.', to: '/halaman/kebiasaan-anak-indonesia-hebat' },
          ].map((c) => (
            <Link key={c.to} to={c.to} className="group rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-academic/30">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-softblue text-academic transition-colors group-hover:bg-navy group-hover:text-gold"><Icon name={c.icon} className="h-5 w-5" /></span>
              <h3 className="mt-4 text-[17px] font-bold text-navy">{c.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{c.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic">Pelajari <Icon name="arrow-right" className="h-4 w-4" /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-school pb-12 sm:pb-16" id="program">
        <SectionHeading eyebrow="Program" title="Program & Ekstrakurikuler" description="Program unggulan, ekstrakurikuler, dan projek peserta didik sekolah." />
        <Tabs tabs={tabs} active={tab} onChange={setTab} className="mb-6 max-w-2xl" />
        {programs.loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
        ) : programs.error ? (
          <ErrorState message={programs.error} onRetry={programs.reload} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="trophy" title="Belum ada program pada kategori ini" description="Program akan tampil setelah ditambahkan admin sekolah." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <Card key={p.id} className="flex h-full flex-col overflow-hidden">
                {p.image_url && (
                  <div className="h-44 bg-softblue">
                    <img src={p.image_url} alt={p.title} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start gap-3">
                    {!p.image_url && (
                      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic transition-colors hover:bg-navy hover:text-gold">
                        <Icon name={p.category === 'ekstrakurikuler' ? 'target' : 'sparkles'} className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <Badge tone="blue">{p.category === 'unggulan' ? 'Program Unggulan' : p.category === 'ekstrakurikuler' ? 'Ekstrakurikuler' : p.category}</Badge>
                      <h3 className="mt-2.5 text-[16px] font-bold leading-snug text-navy">{p.title}</h3>
                    </div>
                  </div>
                  <RichText html={p.description} className="prose-sm mt-2" />
                  <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-mist px-3 py-2"><dt className="text-muted">Pembina</dt><dd className="mt-0.5 font-semibold text-navy">{publicText(p.coach) || 'Belum diisi'}</dd></div>
                    <div className="rounded-xl bg-mist px-3 py-2"><dt className="text-muted">Jadwal</dt><dd className="mt-0.5 font-semibold text-navy">{publicText(p.schedule) || 'Belum diisi'}</dd></div>
                  </dl>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white py-12 sm:py-16" id="agenda">
        <div className="container-school">
          <SectionHeading eyebrow="Kalender" title="Agenda & Kalender Akademik" description="Agenda kegiatan sekolah yang dijadwalkan. Unduh berkas .ics untuk menambahkannya ke kalender Anda." action={<Button variant="outline" size="sm" onClick={exportIcs} disabled={!agendaList.length}><Icon name="download" className="h-4 w-4" /> Ekspor .ics</Button>} />
          {agendas.loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
          ) : agendas.error ? (
            <ErrorState message={agendas.error} onRetry={agendas.reload} />
          ) : agendaList.length === 0 ? (
            <EmptyState icon="calendar" title="Belum ada agenda terjadwal" description="Agenda akademik dan kegiatan akan tampil setelah ditambahkan admin." />
          ) : (
            <ol className="relative space-y-4 border-l-2 border-line pl-6">
              {agendaList.map((a) => {
                const d = new Date(a.start_at);
                return (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[35px] flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-navy shadow"><span className="h-1.5 w-1.5 rounded-full bg-gold" /></span>
                    <Card className="p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-softblue text-navy">
                          <span className="text-xl font-bold leading-none">{d.getDate()}</span>
                          <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-academic">{d.toLocaleDateString('id-ID', { month: 'short' })} {d.getFullYear()}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="blue">{a.category || 'kegiatan'}</Badge>
                            <span className="text-xs text-muted">{fmtDate(a.start_at, true)}{a.end_at ? ` – ${fmtDate(a.end_at, true)}` : ''}</span>
                          </div>
                          <h3 className="mt-1.5 text-[16.5px] font-bold text-navy">{a.title}</h3>
                          <RichText html={a.description} className="prose-sm mt-1" />
                          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                            {a.location && <span className="inline-flex items-center gap-1.5"><Icon name="map-pin" className="h-3.5 w-3.5" /> {a.location}</span>}
                            {a.organizer && <span className="inline-flex items-center gap-1.5"><Icon name="users" className="h-3.5 w-3.5" /> {a.organizer}</span>}
                            {a.audience && <span className="inline-flex items-center gap-1.5"><Icon name="user" className="h-3.5 w-3.5" /> {a.audience}</span>}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      <section className="container-school py-12 sm:py-16" id="prestasi">
        <SectionHeading eyebrow="Capaian" title="Prestasi Peserta Didik" description="Hanya prestasi dengan bukti resmi yang akan dipublikasikan." />
        {achievements.loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>
        ) : (achievements.data?.data || []).length === 0 ? (
          <EmptyState icon="medal" title="Belum ada data prestasi" description="Daftar prestasi siswa dan sekolah akan tampil setelah sekolah mempublikasikan data resmi beserta buktinya." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(achievements.data?.data || []).map((a: any) => (
              <Card key={a.id} className="p-5">
                <div className="flex items-center gap-2"><Badge tone="gold">{a.level || 'Prestasi'}</Badge><span className="text-xs text-muted">{a.date ? fmtDate(a.date) : ''}</span></div>
                <h3 className="mt-2.5 text-[16px] font-bold leading-snug text-navy">{a.title}</h3>
                <p className="mt-1 text-sm font-semibold text-academic">{a.result}</p>
                <RichText html={a.description} className="prose-sm mt-2" />
                {a.participants && <p className="mt-3 text-xs text-muted">Peserta: {a.participants}</p>}
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/* ------------------------------ Warga Sekolah ------------------------------- */
export function People() {
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState('direktori');
  const q = useMemo(() => `/api/content?resource=teachers&limit=12&page=${page}&search=${encodeURIComponent(debounced)}&category=${category}`, [page, debounced, category]);
  const { data, loading, error, reload } = useFetch<any>(q);

  useEffect(() => {
    const t = setTimeout(() => setPage(1), 0);
    return () => clearTimeout(t);
  }, [debounced, category]);

  const teachers: any[] = data?.data || [];

  return (
    <>
      <Seo title="Warga Sekolah — SMP Negeri 1 Amlapura" description="Direktori guru dan tenaga kependidikan, informasi alumni, dan komite sekolah SMP Negeri 1 Amlapura." />
      <PageHero title="Warga Sekolah" subtitle="Direktori guru dan tenaga kependidikan, alumni, serta komite sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Warga Sekolah' }]} image="/images/ceremony.jpg" />
      <section className="container-school py-12 sm:py-16">
        <Tabs tabs={[{ key: 'direktori', label: 'Guru & Tendik' }, { key: 'alumni', label: 'Alumni' }, { key: 'komite', label: 'Komite Sekolah' }]} active={tab} onChange={setTab} className="mb-6 max-w-md" />

        {tab === 'direktori' && (
          <>
            <div className="mb-6 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, jabatan, atau mata pelajaran…" className="pl-10" aria-label="Cari guru atau tendik" />
              </div>
              <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-56" aria-label="Filter kategori">
                <option value="">Semua kategori</option>
                <option value="kepala_sekolah">Kepala Sekolah</option>
                <option value="guru">Guru</option>
                <option value="tendik">Tenaga Kependidikan</option>
              </Select>
            </div>
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>
            ) : error ? (
              <ErrorState message={error} onRetry={reload} />
            ) : teachers.length === 0 ? (
              <EmptyState icon="users" title="Data guru & tendik menunggu konfirmasi sekolah" description="Direktori hanya menampilkan data yang telah diizinkan untuk dipublikasikan. Admin sekolah dapat menambahkan nama, jabatan, foto, dan profil melalui Admin Control Center." />
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {teachers.map((t) => (
                    <Card key={t.id} className="p-5">
                      <div className="flex items-start gap-4">
                        <Avatar name={t.full_name} src={t.photo_url} size="lg" />
                        <div className="min-w-0">
                          <h3 className="text-[16px] font-bold leading-snug text-navy">{t.full_name}</h3>
                          {t.position && <p className="mt-0.5 text-[13px] font-semibold text-academic">{t.position}</p>}
                          {t.subject && <p className="mt-0.5 text-xs text-muted">{t.subject}</p>}
                        </div>
                      </div>
                      {t.education && <p className="mt-3 text-xs text-muted">Pendidikan: {t.education}</p>}
                      {t.bio && <RichText html={t.bio} className="prose-sm mt-2" />}
                      {t.email && <a href={`mailto:${t.email}`} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline"><Icon name="mail" className="h-4 w-4" /> {t.email}</a>}
                    </Card>
                  ))}
                </div>
                <div className="flex flex-col items-center gap-2">
                  <p className="mt-6 text-xs text-muted">Menampilkan {teachers.length} dari {data?.count || 0} data</p>
                  <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
                </div>
              </>
            )}
          </>
        )}

        {tab === 'alumni' && (
          <div id="alumni" className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <Card className="p-6 sm:p-8">
              <SectionHeading eyebrow="Alumni" title="Jejaring Alumni" description="Profil alumni bersifat sukarela. Data pribadi tidak dipublikasikan tanpa persetujuan." />
              <p className="text-sm leading-relaxed text-slate-600">Halaman ini disiapkan untuk cerita, prestasi, dan kegiatan alumni. Daftar angkatan serta profil alumni akan dimuat setelah ada data resmi dan izin dari yang bersangkutan.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <LinkButton to="/kontak?subject=Pembaruan%20Data%20Alumni" size="sm" variant="primary"><Icon name="send" className="h-4 w-4" /> Kirim Pembaruan Data Alumni</LinkButton>
                <LinkButton to="/informasi/buku-tamu" size="sm" variant="outline">Tulis di Buku Tamu</LinkButton>
              </div>
            </Card>
            <Card className="p-6">
              <h3 className="text-base font-bold text-navy">Data yang Kami Butuhkan</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                {['Nama lengkap', 'Angkatan/tahun lulus', 'Kegiatan atau prestasi setelah lulus', 'Cerita singkat (opsional)', 'Izin publikasi'].map((x) => (
                  <li key={x} className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-academic" /> {x}</li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {tab === 'komite' && (
          <Card className="p-6 sm:p-8">
            <SectionHeading eyebrow="Komite" title="Komite Sekolah" description="Struktur, program kerja, dan kanal komunikasi komite sekolah." />
            <p className="text-sm leading-relaxed text-slate-600">Susunan komite sekolah, program kerja, dan dokumen publik komite akan dimuat setelah dikonfirmasi sekolah.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <LinkButton to="/halaman/komite-sekolah" size="sm" variant="primary">Halaman Komite Sekolah</LinkButton>
              <LinkButton to="/kontak" size="sm" variant="outline">Hubungi Sekolah</LinkButton>
            </div>
          </Card>
        )}
      </section>
    </>
  );
}

/* --------------------------------- Pencarian -------------------------------- */
function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const parts = String(text || '').split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'));
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="rounded bg-gold/35 px-0.5 text-navy">{p}</mark>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const initial = params.get('q') || '';
  const [input, setInput] = useState(initial);
  const q = initial.trim();
  const { data, loading, error, reload } = useFetch<any>(q.length >= 2 ? `/api/search?q=${encodeURIComponent(q)}` : null, [q]);
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => setInput(initial), 0);
    return () => clearTimeout(t);
  }, [initial]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = input.trim();
    if (term.length < 2) return;
    track('search', { search_term: term });
    setParams({ q: term });
  };

  return (
    <>
      <Seo title={`${q ? `Pencarian: ${q}` : 'Pencarian'} — SMP Negeri 1 Amlapura`} description="Cari berita, halaman, pengumuman, agenda, dokumen, buku, layanan, dan karya siswa." noindex />
      <PageHero title="Pencarian" subtitle="Temukan berita, halaman, pengumuman, agenda, dokumen, buku, layanan, dan karya siswa." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Pencarian' }]} />
      <section className="container-school py-10 sm:py-14">
        <form onSubmit={submit} className="mx-auto flex max-w-2xl gap-2">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ketik minimal 2 karakter…" className="h-12 pl-10" aria-label="Kata kunci pencarian" />
          </div>
          <Button type="submit" size="lg" disabled={input.trim().length < 2}>Cari</Button>
        </form>

        <div className="mx-auto mt-8 max-w-3xl">
          {q.length < 2 ? (
            <EmptyState icon="search" title="Mulai pencarian" description="Masukkan kata kunci minimal 2 karakter untuk mencari konten yang telah diterbitkan." />
          ) : loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data || data.total === 0 ? (
            <EmptyState icon="search" title={`Tidak ada hasil untuk "${q}"`} description="Coba kata kunci lain yang lebih umum, atau telusuri menu navigasi." action={<Button variant="outline" size="sm" onClick={() => navigate('/berita')}>Lihat berita</Button>} />
          ) : (
            <>
              <p className="mb-4 text-sm text-muted">{data.total} hasil ditemukan untuk <strong className="text-navy">“{q}”</strong></p>
              <div className="space-y-8">
                {data.groups.map((g: any) => (
                  <div key={g.type}>
                    <h2 className="mb-3 flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-academic"><span className="h-px w-5 bg-gold" /> {g.type} <span className="rounded-full bg-softblue px-2 py-0.5 text-[11px] text-academic">{g.items.length}</span></h2>
                    <div className="space-y-2.5">
                      {g.items.map((it: any, i: number) => (
                        <Link key={i} to={it.url} className="group block rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-academic/30">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-[15px] font-bold leading-snug text-navy group-hover:text-academic"><Highlight text={it.title} q={q} /></h3>
                            <span className="shrink-0 text-[11px] text-muted">{it.meta}</span>
                          </div>
                          {it.excerpt && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-slate-600"><Highlight text={it.excerpt} q={q} /></p>}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

/* ---------------------------------- 404 ------------------------------------- */
export function NotFound() {
  // Easter egg ringan: tombol kecil membuat karakter melambai lebih cepat 3 detik.
  const [fastWave, setFastWave] = useState(false);
  const press = () => {
    if (fastWave) return;
    setFastWave(true);
    window.setTimeout(() => setFastWave(false), 3000);
  };

  return (
    <>
      <Seo title="Halaman tidak ditemukan — SMP Negeri 1 Amlapura" noindex />
      <section className="container-school flex min-h-[62vh] flex-col items-center justify-center py-16 text-center sm:py-20">
        {/* Angka 404 besar dengan animasi mengambang CSS (hormati reduced-motion) */}
        <div className="relative select-none" aria-hidden="true">
          <div className="absolute left-1/2 top-1/2 -z-10 h-40 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-softblue blur-2xl sm:h-48 sm:w-80" />
          <span className="float-404 inline-block font-display text-[88px] font-black leading-none text-navy sm:text-[124px]">4</span>
          <span className="float-404-slow inline-block font-display text-[88px] font-black leading-none text-academic sm:text-[124px]">0</span>
          <span className="float-404 inline-block font-display text-[88px] font-black leading-none text-gold sm:text-[124px]" style={{ animationDelay: '1.2s' }}>4</span>
        </div>

        <SchoolKid mode="greet" mood="curious" fastWave={fastWave} className="-mt-7 w-44 sm:w-52" />

        <h1 className="mt-1 max-w-xl text-balance font-display text-[25px] font-bold leading-tight text-navy sm:text-4xl">
          Halaman tidak ditemukan — sepertinya kamu salah lorong kelas
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
          Alamat yang kamu buka tidak tersedia, sudah dipindahkan, atau belum diterbitkan. Tenang, petugas piket siap mengantar kembali.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <LinkButton to="/"><Icon name="home" className="h-4 w-4" /> Kembali ke Beranda</LinkButton>
          <LinkButton to="/berita" variant="outline"><Icon name="newspaper" className="h-4 w-4" /> Lihat Berita</LinkButton>
        </div>
        <button
          type="button"
          onClick={press}
          className="mt-7 rounded-full border border-gold/50 bg-gold/10 px-4 py-1.5 text-[11.5px] font-bold text-[#8B6914] transition-colors hover:bg-gold/20"
        >
          Pencet aku
        </button>
      </section>
    </>
  );
}
