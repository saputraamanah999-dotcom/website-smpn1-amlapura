import { Link } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import Carousel from '../../components/Carousel';
import { Badge, Card, EmptyState, ErrorState, LinkButton, Notice, PageHero, SectionHeading, Skeleton } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { fmtDate } from '../../lib/format';

export default function OsisPage() {
  const osis = useFetch<any>('/api/content?resource=osis');
  const page = useFetch<any>('/api/content?resource=pages&slug=osis');
  const agendas = useFetch<any>('/api/content?resource=agendas&limit=30');

  const loading = osis.loading;
  const d = osis.data?.data;
  const elected = !!d?.elected;
  const chair = d?.chair;
  const officials: any[] = (d?.officials || []).filter((o: any) => !chair || o.id !== chair.id);
  const candidates: any[] = d?.candidates || [];
  const kegiatan: any[] = (agendas.data?.data || []).filter((a: any) => a.category === 'osis');
  const body = page.data?.data?.body;

  return (
    <>
      <Seo title="OSIS — SMP Negeri 1 Amlapura" description="Organisasi Siswa Intra Sekolah SMP Negeri 1 Amlapura: ketua, wakil, pengurus, program kerja, dan kegiatan." />
      <PageHero
        title="OSIS"
        subtitle="Organisasi Siswa Intra Sekolah (OSIS) SMP Negeri 1 Amlapura — wadah kepemimpinan, kreativitas, dan pengabdian peserta didik."
        crumbs={[{ label: 'Beranda', to: '/' }, { label: 'OSIS' }]}
      />

      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
        ) : osis.error ? (
          <ErrorState message={osis.error} onRetry={osis.reload} />
        ) : elected && chair ? (
          <>
            {/* Official chair profile */}
            <div className="grid gap-6 rounded-[2rem] border border-line bg-white p-6 shadow-[var(--shadow-card)] sm:grid-cols-[260px_1fr] sm:p-9">
              <div className="aspect-[4/5] overflow-hidden rounded-3xl bg-tint">
                {chair.photo_url ? <img src={chair.photo_url} alt={chair.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center font-display text-7xl font-black text-academic/30">{String(chair.name || '?').slice(0, 1)}</div>}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-academic">Profil Resmi</p>
                <Badge tone="gold" className="mt-2">Ketua OSIS{chair.period ? ` ${chair.period}` : ''}</Badge>
                <h2 className="mt-3 font-display text-[30px] font-bold leading-tight text-navy sm:text-[38px]">{chair.name}</h2>
                {chair.class_name && <p className="mt-1 text-[15px] text-muted">Kelas {chair.class_name}</p>}
                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600">Ketua OSIS ditetapkan oleh sekolah melalui mekanisme internal. Tidak ada voting daring pada website ini.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <LinkButton to="/halaman/osis" variant="soft" size="sm">Program Kerja</LinkButton>
                  <LinkButton to="/kontak" variant="outline" size="sm">Hubungi Pembina OSIS</LinkButton>
                </div>
              </div>
            </div>

            {officials.length > 0 && (
              <div className="mt-10">
                <SectionHeading eyebrow="Pengurus" title="Wakil Ketua & Pengurus OSIS" description="Susunan pengurus OSIS yang telah ditetapkan sekolah." />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {officials.map((o: any) => (
                    <Card key={o.id} className="flex items-center gap-4 p-4">
                      {o.photo_url ? <img src={o.photo_url} alt={o.name} className="h-16 w-16 shrink-0 rounded-2xl object-cover" loading="lazy" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-academic to-navy text-xl font-bold text-white">{String(o.name || '?').slice(0, 1)}</span>}
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-academic">{o.position}{o.period ? ` · ${o.period}` : ''}</p>
                        <p className="mt-0.5 line-clamp-2 text-[16px] font-bold leading-snug text-navy">{o.name}</p>
                        {o.class_name && <p className="text-[13px] text-muted">Kelas {o.class_name}</p>}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : candidates.length > 0 ? (
          <>
            <Notice tone="info" className="mb-6">
              <strong>Calon Ketua OSIS.</strong> Tampilan ini memperkenalkan calon kepada warga sekolah. <strong>Tidak ada voting daring</strong> — penetapan Ketua OSIS dilakukan sekolah melalui mekanisme internal. Setelah ditetapkan, halaman ini menampilkan profil resmi pengurus.
            </Notice>
            <SectionHeading eyebrow="Calon" title="Calon Ketua OSIS" description="Foto, nama, kelas, nomor urut, serta visi dan misi singkat setiap calon." />
            <Carousel ariaLabel="Calon Ketua OSIS" itemClass="w-[78%] sm:w-[44%] lg:w-[31%] xl:w-[24%]">
              {candidates.map((c: any) => (
                <article key={c.id} className="flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-card)]">
                  <div className="relative aspect-[4/5] overflow-hidden bg-gradient-to-br from-navy via-royal to-academic">
                    {c.photo_url ? <img src={c.photo_url} alt={c.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center font-display text-7xl font-black text-white/25">{String(c.name || '?').replace('[Contoh] ', '').slice(0, 1)}</div>}
                    <span className="absolute left-4 top-4 rounded-full bg-gold px-3 py-1 text-[12px] font-bold text-navy">No. {c.serial_no}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-[18px] font-bold leading-snug text-navy">{c.name}</h3>
                    <p className="text-[13.5px] text-muted">{c.class_name || '—'}</p>
                    {c.vision && <div className="mt-3"><p className="text-[12px] font-semibold text-academic">Visi</p><p className="text-[14.5px] leading-relaxed text-slate-600">{c.vision}</p></div>}
                    {c.mission && <div className="mt-2"><p className="text-[12px] font-semibold text-academic">Misi</p><p className="text-[14.5px] leading-relaxed text-slate-600">{c.mission}</p></div>}
                  </div>
                </article>
              ))}
            </Carousel>
          </>
        ) : (
          <EmptyState icon="flag" title="Data OSIS belum tersedia" description="Calon Ketua OSIS dan pengurus OSIS akan ditampilkan setelah sekolah menetapkannya melalui Admin → OSIS." />
        )}

        {/* Program kerja (CMS page) */}
        {body && (
          <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_320px]">
            <Card className="p-6 sm:p-9">
              <SectionHeading eyebrow="Program Kerja" title="Program Kerja OSIS" />
              <RichText html={body} />
            </Card>
            <aside className="space-y-5">
              <Card className="p-5">
                <p className="text-[15px] font-bold text-navy">Struktur &amp; Kegiatan</p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">Ketua, wakil, pengurus, program kerja, dan kegiatan OSIS dikelola sekolah melalui Admin Control Center.</p>
                <div className="mt-4 flex flex-col gap-2">
                  <LinkButton to="/akademik#agenda" variant="soft" size="sm">Agenda Sekolah</LinkButton>
                  <LinkButton to="/galeri" variant="outline" size="sm">Galeri Kegiatan</LinkButton>
                </div>
              </Card>
              {kegiatan.length > 0 && (
                <Card className="p-5">
                  <p className="text-[15px] font-bold text-navy">Kegiatan OSIS</p>
                  <ul className="mt-3 space-y-3">
                    {kegiatan.slice(0, 5).map((a: any) => (
                      <li key={a.id}><p className="text-[14.5px] font-semibold leading-snug text-navy">{a.title}</p><p className="text-[12.5px] text-muted">{fmtDate(a.start_at, true)}{a.location ? ` · ${a.location}` : ''}</p></li>
                    ))}
                  </ul>
                </Card>
              )}
            </aside>
          </div>
        )}

        <div className="mt-10">
          <Link to="/" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-academic hover:underline"><Icon name="arrow-left" className="h-4 w-4" /> Kembali ke beranda</Link>
        </div>
      </section>
    </>
  );
}
