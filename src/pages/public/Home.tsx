/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import Carousel from '../../components/Carousel';
import ReviewsHome from '../../components/ReviewsHome';
import { Accordion, Badge, Button, Card, ErrorState, Input, LinkButton, SectionHeading, Skeleton, cn } from '../../components/ui';
import { useFetch, useMediaQuery } from '../../lib/hooks';
import { useSite } from '../../contexts/SiteContext';
import { buildIcs, fmtDate, stripHtml, videoPoster } from '../../lib/format';
import { publicText } from '../../lib/publicText';
import { track } from '../../lib/analytics';

const DEFAULT_QUICK_LINKS = [
  { label: 'SPMB', desc: 'Penerimaan murid baru', icon: 'clipboard-list', url: '/spmb' },
  { label: 'Kalender', desc: 'Agenda & kalender akademik', icon: 'calendar', url: '/akademik#agenda' },
  { label: 'Perpustakaan', desc: 'Katalog koleksi buku', icon: 'library', url: '/perpustakaan' },
  { label: 'Pengumuman', desc: 'Informasi resmi terbaru', icon: 'megaphone', url: '/informasi/pengumuman' },
  { label: 'Download', desc: 'Dokumen & formulir', icon: 'download', url: '/informasi/download' },
  { label: 'Pengaduan', desc: 'Sampaikan pengaduan', icon: 'message-square-warning', url: '/informasi/pengaduan' },
  { label: 'Galeri', desc: 'Album & video kegiatan', icon: 'image', url: '/galeri' },
  { label: 'Dapodik', desc: 'Data Pokok Pendidikan', icon: 'database', url: 'https://dapo.kemendikdasmen.go.id/', external: true },
];

function parseJson<T>(raw: string | undefined, fallback: T): T {
  try {
    const v = JSON.parse(raw || '');
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function HomeSkeleton() {
  return (
    <div>
      <div className="bg-navy px-4 py-24">
        <div className="container-school space-y-4">
          <Skeleton className="h-5 w-44 bg-white/10" />
          <Skeleton className="h-14 w-3/4 bg-white/10" />
          <Skeleton className="h-5 w-1/2 bg-white/10" />
        </div>
      </div>
      <div className="container-school grid grid-cols-4 gap-3 py-8 lg:grid-cols-8">
        {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
      </div>
      <div className="container-school grid gap-6 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}
      </div>
    </div>
  );
}

/* --------------------------------- Hero slider -------------------------------- */
function HeroSlider({ slides, settings, teachers = [] }: { slides: any[]; settings: Record<string, string>; teachers?: any[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [heroSwapped, setHeroSwapped] = useState(false);
  const touchX = useRef<number | null>(null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const list = useMemo(() => {
    if (slides.length) return slides;
    return [{ id: 0, title: settings.hero_title || 'Selamat Datang di SMP Negeri 1 Amlapura', subtitle: settings.hero_subtitle || '', cta_label: 'Profil Sekolah', cta_url: '/profil', image_url: settings.hero_image || '' }];
  }, [slides, settings.hero_title, settings.hero_subtitle, settings.hero_image]);

  useEffect(() => {
    if (paused || reduceMotion || list.length < 2) return;
    const t = setInterval(() => setIndex((v) => (v + 1) % list.length), 6500);
    return () => clearInterval(t);
  }, [paused, reduceMotion, list.length]);

  useEffect(() => {
    if (index < list.length) return;
    const t = setTimeout(() => setIndex(0), 0);
    return () => clearTimeout(t);
  }, [index, list.length]);

  // Animasi masuk hanya SEKALI per refresh: setelah selesai, kelas rise-once
  // dilepas sehingga pergantian slide berikutnya terjadi mulus tanpa replai.
  useEffect(() => {
    const t = setTimeout(() => setHeroSwapped(true), 1300);
    return () => clearTimeout(t);
  }, []);

  const s = list[Math.min(index, list.length - 1)] || list[0];
  const go = (dir: 1 | -1) => setIndex((v) => (v + dir + list.length) % list.length);
  const facts = [
    { label: 'NPSN', value: settings.npsn },
    { label: 'Akreditasi', value: settings.accreditation },
    { label: 'Kurikulum', value: settings.curriculum },
    { label: 'Jam Layanan', value: settings.office_hours },
  ].filter((f) => (f.value || '').trim());
  const principalPhoto = (settings.principal_photo || '').trim();
  const principalName = (settings.principal_name || '').trim();
  const teacherPhotos = teachers.filter((t: any) => t && t.photo_url).slice(0, 4);
  const bgPhoto = (settings.hero_bg_image || '').trim();
  const bgOpacity = Math.min(100, Math.max(0, Number(settings.hero_bg_opacity ?? 45) || 0)) / 100;
  const ornamentOpacity = Math.min(100, Math.max(0, Number(settings.hero_ornamen_opacity ?? 40) || 0)) / 100;
  const heroWarna1 = (settings.hero_warna_1 || '').trim() || '#0A2038';
  const heroWarna2 = (settings.hero_warna_2 || '').trim() || '#1A4A78';
  const hasPhoto = !!(bgPhoto || s.image_url);

  return (
    <section
      className="relative isolate flex min-h-[calc(100svh-68px)] flex-col overflow-hidden bg-navy text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
      aria-roledescription="carousel"
      aria-label="Sorotan beranda"
    >
      {/* Latar belakang full-bleed. Urutan layer: gradien dasar → foto bg admin (TANPA watermark
          di atasnya; watermark hanya dipakai saat foto kosong) → pola halus → gradien keterbacaan → konten.
          Foto memakai object-cover penuh dengan titik fokus 60% tengah di ponsel agar objek utama
          tetap terlihat, lalu kembali ke posisi tengah di layar sm ke atas. */}
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0" style={{ background: `radial-gradient(900px 460px at 86% -10%, rgba(232,185,35,0.26), transparent 62%), linear-gradient(118deg, ${heroWarna1} 0%, ${heroWarna2} 100%)` }} />
        {bgPhoto ? (
          <img src={bgPhoto} alt="" className="absolute inset-0 h-full w-full object-cover object-[60%_center] sm:object-center" style={{ opacity: bgOpacity }} loading="eager" />
        ) : (
          <img src="/logo-watermark.png" alt="" className="absolute inset-0 m-auto h-full w-full object-contain object-center p-6 sm:p-10 lg:p-16" style={{ opacity: bgOpacity }} loading="eager" />
        )}
        <div className="hero-pattern absolute inset-0" style={{ opacity: ornamentOpacity }} />
      </div>
      {s.image_url ? (
        <img key={`img-${s.id}-${index}`} src={s.image_url} alt={s.alt_text || ''} className="hero-photo absolute inset-0 h-full w-full object-cover" />
      ) : null}
      <div className="absolute inset-0" style={{ background: hasPhoto
        ? 'linear-gradient(100deg, rgba(10,32,56,0.84) 0%, rgba(18,53,91,0.48) 46%, rgba(10,32,56,0.34) 100%)'
        : 'linear-gradient(100deg, rgba(10,32,56,0.94) 0%, rgba(18,53,91,0.78) 46%, rgba(26,74,120,0.34) 100%)' }} />

      <div className="container-school relative flex flex-1 items-center py-12 pb-28 sm:py-16 md:pb-16">
        <div className="grid w-full gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div key={`slide-${s.id}-${index}`} className={cn('min-w-0', !heroSwapped && 'rise-once')}>
            <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Portal Resmi{settings.motto ? ' · Gratha Jnana' : ''}
            </p>
            <h1 className="hero-title mt-4 text-balance font-bold leading-[1.05]">
              {!heroSwapped
                ? s.title.split(' ').map((w: string, i: number) => (
                    <span key={`${s.id}-${i}`} className="hero-word" style={{ '--d': `${0.15 + i * 0.06}s` } as React.CSSProperties}>{w}{' '}</span>
                  ))
                : s.title}
              {!heroSwapped && <span className="hero-stroke" aria-hidden="true" />}
            </h1>
            {s.subtitle && <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-white/85 sm:text-[18px]">{s.subtitle}</p>}
            <div className="mt-7 flex flex-wrap gap-3">
              {s.cta_url && s.cta_label && (
                <LinkButton to={s.cta_url} variant="gold" size="lg" onClick={() => track('cta_click', { meta: { label: `Hero: ${s.cta_label}` } })}>
                  {s.cta_label} <Icon name="arrow-right" className="h-4 w-4" />
                </LinkButton>
              )}
              <LinkButton to="/spmb" variant="white" size="lg" onClick={() => track('cta_click', { meta: { label: 'Hero: SPMB / PPDB' } })}>
                <Icon name="clipboard-list" className="h-4 w-4" /> SPMB / PPDB
              </LinkButton>
              <LinkButton to="/berita" variant="ghost" size="lg" className="text-white hover:bg-white/10" onClick={() => track('cta_click', { meta: { label: 'Hero: Berita' } })}>
                Berita Terbaru
              </LinkButton>
            </div>
          </div>

          {principalPhoto ? (
            /* Kartu Kepala Sekolah + kolase guru (mengikuti referensi smkn1denpasar) —
               hanya tampil bila foto resmi sudah diunggah admin; tanpa foto = kartu fakta. */
            <div className="hidden lg:block" aria-hidden={false}>
              <figure className="rise glass-dark relative rounded-[2rem] p-3">
                <img src={principalPhoto} alt={`Kepala Sekolah ${settings.school_name || 'SMP Negeri 1 Amlapura'}`} className="aspect-[4/5] w-full rounded-[1.5rem] object-cover" loading="lazy" />
                <figcaption className="mt-3 rounded-2xl bg-navy-deep/70 px-4 py-3 text-center">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">Kepala Sekolah</span>
                  <span className="mt-1 block font-display text-[17px] font-bold text-white">{principalName || 'Kepala Sekolah'}</span>
                </figcaption>
              </figure>
              {teacherPhotos.length >= 4 && (
                <div className="glass-dark mt-3 rounded-[1.5rem] p-3">
                  <div className="grid grid-cols-4 gap-2">
                    {teacherPhotos.slice(0, 4).map((t) => (
                      <img key={t.id} src={t.photo_url} alt={t.full_name} title={t.full_name} className="aspect-square w-full rounded-xl object-cover" loading="lazy" />
                    ))}
                  </div>
                  <p className="mt-2 text-center text-[11.5px] font-semibold text-white/70">Guru &amp; tenaga kependidikan SMP Negeri 1 Amlapura</p>
                </div>
              )}
            </div>
          ) : facts.length >= 2 ? (
            <dl className="glass-dark hidden rounded-3xl p-5 sm:p-6 lg:grid lg:grid-cols-2 lg:gap-3">
              {facts.map((f) => (
                <div key={f.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <dt className="text-[12px] font-medium text-white/60">{f.label}</dt>
                  <dd className="mt-0.5 text-[15px] font-semibold text-white">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>

      {/* Controls live inside the slide, above the mobile bottom nav */}
      {list.length > 1 && (
        <div className="container-school relative pb-24 md:pb-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih slide">
              {list.map((sl, i) => (
                <button
                  key={sl.id ?? i}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Slide ${i + 1}: ${sl.title}`}
                  onClick={() => setIndex(i)}
                  className={cn('h-2.5 rounded-full transition-all', i === index ? 'w-8 bg-gold' : 'w-2.5 bg-white/40 hover:bg-white/70')}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              {!reduceMotion && (
                <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Jalankan slide otomatis' : 'Jeda slide otomatis'} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20">
                  <Icon name={paused ? 'play' : 'pause'} className="h-4 w-4" />
                </button>
              )}
              <button type="button" onClick={() => go(-1)} aria-label="Slide sebelumnya" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20">
                <Icon name="chevron-left" className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Slide berikutnya" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20">
                <Icon name="chevron-right" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------- Card primitives ------------------------------ */
function NewsCard({ n }: { n: any }) {
  return (
    <Link to={`/berita/${n.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
      <div className="relative h-44 overflow-hidden bg-softblue">
        {n.cover_url ? <img src={n.cover_url} alt={n.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" /> : <div className="flex h-full items-center justify-center text-academic"><Icon name="newspaper" className="h-10 w-10 opacity-40" /></div>}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {n.news_categories?.name && <Badge tone="navy" className="bg-white/95">{n.news_categories.name}</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[13px] font-medium text-muted">{fmtDate(n.published_at)} · {n.reading_time || 2} menit baca</p>
        <h3 className="mt-2 line-clamp-2 text-[17px] font-bold leading-snug text-navy group-hover:text-academic">{n.title}</h3>
        <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-slate-600">{n.excerpt}</p>
        <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
      </div>
    </Link>
  );
}

function ProgramCard({ p }: { p: any }) {
  const meta = [publicText(p.coach) ? { icon: 'user', text: publicText(p.coach) } : null, publicText(p.schedule) ? { icon: 'clock', text: publicText(p.schedule) } : null].filter(Boolean) as { icon: string; text: string }[];
  const catLabel = p.category === 'ekstrakurikuler' ? 'Ekstrakurikuler' : p.category === 'unggulan' ? 'Program Unggulan' : p.category === 'projek' ? 'Projek' : p.category;
  return (
    <Card className="group flex h-full flex-col overflow-hidden">
      {p.image_url && (
        <div className="relative h-40 overflow-hidden bg-softblue">
          <img src={p.image_url} alt={p.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
          <div className="absolute left-3 top-3"><Badge tone="navy" className="bg-white/95">{catLabel}</Badge></div>
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          {!p.image_url && (
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic transition-colors group-hover:bg-navy group-hover:text-gold">
              <Icon name={p.category === 'ekstrakurikuler' ? 'target' : 'sparkles'} className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            {!p.image_url && <Badge tone="navy">{catLabel}</Badge>}
            <h3 className={cn('line-clamp-2 text-[17px] font-bold leading-snug text-navy', !p.image_url && 'mt-1.5')}>{p.title}</h3>
          </div>
        </div>
        <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-slate-600">{stripHtml(p.description, 130)}</p>
        {meta.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            {meta.map((m) => <span key={m.text} className="inline-flex items-center gap-1.5"><Icon name={m.icon} className="h-3.5 w-3.5" /> {m.text}</span>)}
          </div>
        )}
        <Link to="/akademik#program" className="mt-auto pt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></Link>
      </div>
    </Card>
  );
}

/* ----------------------------------- Home ------------------------------------ */
export default function Home() {
  const { data, loading, error, reload } = useFetch<any>('/api/content?resource=home');
  const osisRes = useFetch<any>('/api/content?resource=osis');
  const { settings: siteSettings, banners: siteBanners } = useSite();
  const navigate = useNavigate();
  const [libQ, setLibQ] = useState('');

  const settings = useMemo(() => ({ ...(data?.settings || {}), ...siteSettings }), [data, siteSettings]);
  const sections = useMemo(() => {
    const arr = parseJson<any[]>(settings.home_sections, []);
    const map: Record<string, any> = {};
    arr.forEach((s) => { if (s && s.key) map[s.key] = s; });
    return map;
  }, [settings.home_sections]);
  const on = (k: string) => sections[k]?.enabled !== false;
  const t = (k: string, d: string) => sections[k]?.title || d;
  const lim = (k: string, d: number) => Number(sections[k]?.limit) || d;

  const quickLinks = useMemo(() => {
    const arr = parseJson<any[]>(settings.quick_links, []);
    return Array.isArray(arr) && arr.length ? arr.slice(0, 8) : DEFAULT_QUICK_LINKS;
  }, [settings.quick_links]);
  const whyChoose: any[] = useMemo(() => parseJson<any[]>(settings.why_choose, []).filter((x) => x && x.title), [settings.why_choose]);
  const schoolDay: any[] = useMemo(() => parseJson<any[]>(settings.school_day, []).filter((x) => x && x.title), [settings.school_day]);

  if (loading) return <HomeSkeleton />;
  if (error || !data) {
    return (
      <div className="container-school py-20">
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }

  const news: any[] = data.news || [];
  const featured: any[] = data.featured || [];
  const agendas: any[] = data.agendas || [];
  const galleries: any[] = data.galleries || [];
  const programs: any[] = data.programs || [];
  const faqs: any[] = data.faqs || [];
  const works: any[] = data.works || [];
  const books: any[] = data.books || [];
  const slides: any[] = data.slides || [];
  const videos: any[] = data.videos || [];
  const posters: any[] = data.posters || [];
  const facilities: any[] = data.facilities || [];
  const achievements: any[] = data.achievements || [];
  const teachers: any[] = data.teachers || [];
  const partners: any[] = data.partners || [];
  const documents: any[] = data.documents || [];
  const pageBySlug = Object.fromEntries((data.pages || []).map((p: any) => [p.slug, p]));
  const principalPage = pageBySlug['sambutan-kepala-sekolah'];
  const osis = osisRes.data?.data || null;

  const unggulan = programs.filter((p) => p.category !== 'ekstrakurikuler').slice(0, lim('programs', 8));
  const ekskul = programs.filter((p) => p.category === 'ekstrakurikuler').slice(0, lim('extracurricular', 8));
  const bannerImages = (siteBanners || []).filter((b: any) => b.display_type === 'banner_image' && b.image_url).slice(0, lim('banner_images', 3));
  const spmbImage = (settings.spmb_banner_image || '').trim();
  const spmbOn = on('spmb_card') && settings.spmb_banner_enabled !== 'false' && !!settings.spmb_banner_title;
  const ctaBlokOn = settings.cta_blok_aktif !== 'tidak' && !!settings.cta_blok_judul;
  const ctaBlokJudul = settings.cta_blok_judul || 'Bingung Memilih Sekolah?';
  const ctaBlokDeskripsi = settings.cta_blok_deskripsi || 'Kami membantu Anda menemukan sekolah yang sesuai. Temukan minat, asah kemampuan, dan gali potensi Anda bersama kami.';
  const ctaBlokLabel = settings.cta_blok_label || 'Daftar Sekarang';
  const ctaBlokFoto = (settings.cta_blok_foto || '').trim();
  const ornamentOpacity = Math.min(100, Math.max(0, Number(settings.hero_ornamen_opacity ?? 55) || 0)) / 100;
  const contactTiles = [
    { icon: 'map-pin', label: 'Alamat', value: settings.address },
    { icon: 'phone', label: 'Telepon', value: settings.phone },
    { icon: 'mail', label: 'Email', value: settings.email },
    { icon: 'clock', label: 'Jam layanan', value: settings.office_hours },
  ].filter((c) => (c.value || '').trim());
  const principalName = (settings.principal_name || '').trim();
  const principalPhoto = (settings.principal_photo || '').trim();
  const principalGreeting = (settings.principal_greeting || '').trim();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'SMP Negeri 1 Amlapura',
    url: window.location.origin,
    description: settings.tagline || 'Portal resmi SMP Negeri 1 Amlapura',
  };

  const submitLib = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/perpustakaan${libQ.trim() ? `?search=${encodeURIComponent(libQ.trim())}` : ''}`);
  };

  const seeAll = (to: string, label = 'Lihat semua') => (
    <LinkButton to={to} variant="outline" size="sm">{label} <Icon name="arrow-right" className="h-4 w-4" /></LinkButton>
  );

  const lead = featured[0] || null;
  const restFeatured = featured.slice(1, lim('featured', 6));

  return (
    <>
      <Seo title="SMP Negeri 1 Amlapura — Portal Resmi Sekolah" description={settings.tagline || 'Portal resmi SMP Negeri 1 Amlapura: informasi, layanan, berita, galeri, perpustakaan, dan portal warga sekolah.'} image={settings.hero_image || undefined} jsonLd={jsonLd} />

      {/* 1. HERO SLIDER (full screen) */}
      {on('hero') && <HeroSlider slides={slides.slice(0, lim('hero', 6) || 6)} settings={settings} teachers={teachers} />}

      {/* 2. QUICK SERVICES — clean row, not boxed cards */}
      {on('quicklinks') && (
        <section className="border-b border-line bg-tint" aria-label="Layanan cepat">
          <div className="container-school py-5 sm:py-6">
            <div className="grid grid-cols-4 gap-x-2 gap-y-4 lg:grid-cols-8">
              {quickLinks.map((q: any) => {
                const inner = (
                  <>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-academic shadow-sm transition-colors group-hover:bg-navy group-hover:text-gold">
                      <Icon name={q.icon || 'layers'} className="h-5 w-5" />
                    </span>
                    <span className="mt-2 block max-w-full truncate text-[11px] font-semibold leading-tight text-navy sm:whitespace-normal sm:text-[13.5px]">{q.label}</span>
                  </>
                );
                const cls = 'group flex min-w-0 flex-col items-center rounded-2xl px-1 py-2 text-center transition-colors hover:bg-white/70';
                return q.external || /^https?:\/\//.test(q.url || '') ? (
                  <a key={q.label} href={q.url} target="_blank" rel="noopener noreferrer" onClick={() => track('cta_click', { meta: { label: `Layanan Cepat: ${q.label}` } })} className={cls}>{inner}</a>
                ) : (
                  <Link key={q.label} to={q.url || '/'} onClick={() => track('cta_click', { meta: { label: `Layanan Cepat: ${q.label}` } })} className={cls}>{inner}</Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. PRINCIPAL GREETING — magazine layout */}
      {on('principal') && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <div className="grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="relative">
              {principalPhoto ? (
                <img src={principalPhoto} alt={`Kepala Sekolah ${settings.school_name || 'SMP Negeri 1 Amlapura'}`} className="aspect-[4/5] w-full rounded-[2rem] object-cover shadow-[var(--shadow-lift)]" loading="lazy" />
              ) : (
                <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy via-royal to-academic text-white shadow-[var(--shadow-card)] sm:aspect-[4/5]">
                  <div className="hero-ornament pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
                  <span className="relative font-display text-6xl font-black text-gold/90">S</span>
                  <span className="relative mt-2 h-px w-16 bg-gold/70" />
                  <span className="relative mt-2 text-[13px] font-semibold tracking-wide text-white/80">SMP Negeri 1 Amlapura</span>
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-academic">{t('principal', 'Sambutan Kepala Sekolah')}</p>
              <h2 className="mt-3 text-balance font-display text-[26px] font-bold leading-tight text-navy sm:text-4xl">
                “{stripHtml(principalGreeting || (principalPage?.is_placeholder ? '' : principalPage?.body), 150) || 'Selamat datang di portal resmi sekolah.'}”
              </h2>
              <div className="mt-6 flex items-center gap-3">
                <span className="h-px w-10 bg-gold" />
                <div>
                  <p className="text-[15px] font-bold text-navy">{principalName || 'Kepala Sekolah'}</p>
                  <p className="text-[13px] text-muted">{settings.school_name || 'SMP Negeri 1 Amlapura'}</p>
                </div>
              </div>
              {principalPage?.body && !principalPage.is_placeholder && <RichText html={principalPage.body} className="prose-sm mt-5 hidden sm:block" />}
              <LinkButton to="/halaman/sambutan-kepala-sekolah" variant="soft" size="sm" className="mt-5">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></LinkButton>
            </div>
          </div>
        </section>
      )}

      {/* 4. FEATURED NEWS — editorial lead + list */}
      {on('featured') && lead && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school">
            <SectionHeading eyebrow="Sorotan" title={t('featured', 'Sorotan Berita')} description="Berita pilihan redaksi sekolah." action={seeAll('/berita')} />
            <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
              <Link to={`/berita/${lead.slug}`} className="group relative block min-h-[320px] overflow-hidden rounded-[2rem] bg-navy shadow-[var(--shadow-lift)] sm:min-h-[420px]">
                {lead.cover_url ? <img src={lead.cover_url} alt={lead.title} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" /> : <div className="absolute inset-0 bg-gradient-to-br from-navy via-royal to-academic" />}
                <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/95 via-navy-deep/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
                  <div className="flex flex-wrap items-center gap-2">
                    {lead.news_categories?.name && <Badge tone="white">{lead.news_categories.name}</Badge>}
                    <span className="text-[13px] text-white/70">{fmtDate(lead.published_at)}</span>
                  </div>
                  <h3 className="mt-3 max-w-2xl text-balance font-display text-[24px] font-bold leading-tight text-white sm:text-[34px]">{lead.title}</h3>
                  <p className="mt-2 hidden max-w-xl text-[15px] leading-relaxed text-white/80 sm:block">{lead.excerpt}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-gold">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></span>
                </div>
              </Link>
              <div className="flex flex-col gap-3">
                {restFeatured.map((n: any) => (
                  <Link key={n.id} to={`/berita/${n.slug}`} className="group flex flex-1 items-center gap-4 rounded-3xl border border-line bg-white p-3.5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-academic/30">
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-softblue">
                      {n.cover_url ? <img src={n.cover_url} alt={n.title} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center text-academic"><Icon name="newspaper" className="h-6 w-6 opacity-40" /></div>}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] text-muted">{n.news_categories?.name || 'Berita'} · {fmtDate(n.published_at)}</p>
                      <p className="mt-1 line-clamp-2 text-[15px] font-bold leading-snug text-navy group-hover:text-academic">{n.title}</p>
                    </div>
                  </Link>
                ))}
                {restFeatured.length === 0 && (
                  <div className="flex flex-1 items-center rounded-3xl border border-dashed border-line bg-white/60 p-5 text-[15px] text-muted">Berita pilihan lainnya akan tampil di sini.</div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. LATEST NEWS — horizontal scroll */}
      {on('news') && news.length > 0 && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <SectionHeading eyebrow="Informasi" title={t('news', 'Berita Terbaru')} description="Kabar dan dokumentasi kegiatan sekolah." action={seeAll('/berita', 'Lihat semua berita')} />
          <Carousel ariaLabel="Berita terbaru">
            {news.slice(0, lim('news', 8)).map((n: any) => <NewsCard key={n.id} n={n} />)}
          </Carousel>
        </section>
      )}

      {/* 6. FULL-WIDTH BANNER IMAGES (whole image, not behind text) + SPMB CARD below */}
      {on('banner_images') && bannerImages.length > 0 && (
        <section className="container-school pb-4" aria-label="Banner sekolah" data-reveal>
          <div className="space-y-4">
            {bannerImages.map((b: any) => {
              const img = <img src={b.image_url} alt={b.alt_text || b.title || 'Banner sekolah'} className="block h-auto w-full rounded-[1.75rem] object-contain shadow-[var(--shadow-card)]" loading="lazy" />;
              return b.cta_url ? (
                <a key={b.id} href={b.cta_url} onClick={() => track('banner_click', { meta: { id: b.id, title: b.title, type: 'banner_image' } })} className="block transition-transform hover:-translate-y-0.5">{img}</a>
              ) : (
                <div key={b.id}>{img}</div>
              );
            })}
          </div>
        </section>
      )}
      {spmbOn && (
        <section className="container-school py-8 sm:py-10" aria-label="Penerimaan murid baru" data-reveal>
          {spmbImage && (
            <img src={spmbImage} alt={`Banner ${settings.spmb_banner_title || 'Penerimaan Murid Baru'}`} className="mb-5 block h-auto w-full rounded-[1.75rem] object-contain shadow-[var(--shadow-card)]" loading="lazy" />
          )}
          <div className="grid gap-6 rounded-[2rem] border border-line bg-white p-6 shadow-[var(--shadow-card)] sm:p-9 lg:grid-cols-[1.4fr_0.6fr] lg:items-center">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-academic"><Icon name="clipboard-list" className="h-4 w-4" /> Penerimaan Murid Baru · TA {settings.spmb_banner_year || '—'}</p>
              <h2 className="mt-3 text-balance font-display text-[28px] font-bold leading-tight text-navy sm:text-[40px]">{settings.spmb_banner_title}</h2>
              {settings.spmb_banner_subtitle && <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-slate-600">{settings.spmb_banner_subtitle}</p>}
              <div className="mt-6 flex flex-wrap gap-2.5">
                <LinkButton to={settings.spmb_banner_cta_url || '/spmb'} variant="gold" size="lg" onClick={() => track('cta_click', { meta: { label: 'Kartu SPMB' } })}>
                  {settings.spmb_banner_cta_label || 'Lihat SPMB / PPDB'} <Icon name="arrow-right" className="h-4 w-4" />
                </LinkButton>
                <LinkButton to="/informasi/pengumuman" variant="outline" size="lg">Pengumuman SPMB</LinkButton>
              </div>
            </div>
            <div className="flex flex-col items-start gap-2 rounded-3xl bg-tint p-5 lg:items-stretch">
              <p className="text-[13px] font-semibold text-navy">Daftar tanpa login</p>
              <ul className="space-y-2 text-[14px] text-slate-600">
                {['Isi data murid & orang tua', 'Unggah berkas pendukung', 'Cetak bukti pendaftaran', 'Lacak status dengan nomor pendaftaran'].map((x) => (
                  <li key={x} className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-academic" /> {x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 6b. BLOK AJAKAN "BINGUNG MEMILIH SEKOLAH?" — referensi SMP Nasional Denpasar.
             Judul, deskripsi, foto, dan tombol diatur admin (Pengaturan → Beranda).
             Foto kini TAMPIL JUGA DI PONSEL (dulu hidden — pengunjung mobile tidak
             melihat apa pun di blok ini). */}
      {ctaBlokOn && (
        <section className="container-school py-8 sm:py-10" aria-label="Ajakan memilih sekolah" data-reveal>
          <div className="relative grid overflow-hidden rounded-[2rem] bg-navy-deep shadow-[var(--shadow-lift)] lg:grid-cols-[0.9fr_1.1fr]">
            <div className="absolute inset-0 bg-[radial-gradient(700px_340px_at_85%_20%,rgba(232,185,35,0.22),transparent_60%),linear-gradient(118deg,#0A2038_0%,#12355B_100%)]" aria-hidden="true" />
            <div className="hero-pattern absolute inset-0" style={{ opacity: ornamentOpacity }} aria-hidden="true" />
            <div className="relative flex items-center justify-center p-5 sm:p-8 lg:p-6">
              {ctaBlokFoto ? (
                <img src={ctaBlokFoto} alt="Kegiatan siswa SMP Negeri 1 Amlapura" className="aspect-[4/3] w-full max-w-md rounded-[1.5rem] object-cover shadow-2xl" loading="lazy" />
              ) : (
                <div className="flex aspect-[4/3] w-full max-w-md items-center justify-center rounded-[1.5rem] border border-white/15 bg-white/5" aria-hidden="true">
                  <span className="font-display text-6xl font-black text-gold/80">S</span>
                </div>
              )}
            </div>
            <div className="relative p-6 sm:p-9 lg:p-10">
              <h2 className="text-balance font-display text-[26px] font-bold leading-tight text-white sm:text-[36px]">{ctaBlokJudul}</h2>
              <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-white/80">{ctaBlokDeskripsi}</p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <LinkButton to="/spmb" variant="gold" size="lg" onClick={() => track('cta_click', { meta: { label: 'Blok Bingung memilih sekolah' } })}>
                  {ctaBlokLabel} <Icon name="arrow-right" className="h-4 w-4" />
                </LinkButton>
                <LinkButton to="/profil" variant="white" size="lg">Kenali Sekolah Kami</LinkButton>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 7. WHY CHOOSE — editorial numbered list */}
      {on('why_choose') && whyChoose.length > 0 && (
        <section className="bg-navy py-14 text-white sm:py-20" data-reveal>
          <div className="container-school">
            <div className="max-w-2xl">
              <p className="text-[13px] font-semibold text-gold">Profil Singkat</p>
              <h2 className="mt-3 text-balance font-display text-[28px] font-bold leading-tight sm:text-[40px]">{t('why_choose', 'Mengapa Memilih Sekolah Ini')}</h2>
            </div>
            <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {whyChoose.slice(0, lim('why_choose', 4)).map((w: any, i: number) => (
                <div key={i} className="flex gap-5 border-t border-white/15 pt-5">
                  <span className="font-display text-[34px] font-black leading-none text-gold/90">{String(i + 1).padStart(2, '0')}</span>
                  <div className="min-w-0">
                    <h3 className="text-[19px] font-bold leading-snug">{w.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-white/75">{w.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. PROGRAM UNGGULAN */}
      {on('programs') && unggulan.length > 0 && (
        <section className="container-school py-12 sm:py-16" id="program" data-reveal>
          <SectionHeading eyebrow="Akademik" title={t('programs', 'Program Unggulan')} description="Program unggulan sekolah." action={seeAll('/akademik#program')} />
          <Carousel ariaLabel="Program unggulan">
            {unggulan.map((p: any) => <ProgramCard key={p.id} p={p} />)}
          </Carousel>
        </section>
      )}

      {/* 9. SEHARI DI SEKOLAH — timeline with fill animation */}
      {on('school_day') && schoolDay.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-[13px] font-semibold text-academic">Kegiatan Harian</p>
              <h2 className="mt-3 text-balance font-display text-[28px] font-bold leading-tight text-navy sm:text-[40px]">{t('school_day', 'Sehari di Sekolah')}</h2>
              <p className="mt-3 max-w-md text-[15.5px] leading-relaxed text-slate-600">Gambaran alur kegiatan peserta didik dari pagi hingga sore.</p>
            </div>
            <ol className="timeline relative pl-12">
              <span className="timeline-line" aria-hidden="true" />
              {schoolDay.slice(0, lim('school_day', 6)).map((d: any, i: number) => (
                <li key={i} className="relative pb-7 last:pb-0">
                  <span className="absolute -left-12 top-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-navy text-[11px] font-bold text-gold shadow">{i + 1}</span>
                  <p className="font-display text-[22px] font-bold leading-none text-navy">{d.time}</p>
                  <p className="mt-1.5 text-[17px] font-bold text-navy">{d.title}</p>
                  {d.desc && <p className="mt-1 text-[15px] leading-relaxed text-slate-600">{d.desc}</p>}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* 10. OSIS — candidates (no voting) or official profile */}
      {on('osis') && osis && ((osis.elected && osis.chair) || (osis.candidates || []).length > 0) && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <SectionHeading
            eyebrow="Organisasi Siswa"
            title={t('osis', 'OSIS')}
            description={osis.elected ? 'Profil resmi pengurus OSIS.' : 'Calon Ketua OSIS. Tidak ada voting daring — penetapan dilakukan sekolah melalui mekanisme internal.'}
            action={seeAll('/osis', 'Halaman OSIS')}
          />
          {osis.elected && osis.chair ? (
            <div className="grid gap-6 rounded-[2rem] border border-line bg-white p-6 shadow-[var(--shadow-card)] sm:grid-cols-[220px_1fr] sm:p-8">
              <div className="aspect-[4/5] overflow-hidden rounded-3xl bg-tint">
                {osis.chair.photo_url ? <img src={osis.chair.photo_url} alt={osis.chair.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center font-display text-6xl font-black text-academic/40">{String(osis.chair.name || '?').slice(0, 1)}</div>}
              </div>
              <div className="min-w-0">
                <Badge tone="gold">Ketua OSIS{osis.chair.period ? ` ${osis.chair.period}` : ''}</Badge>
                <h3 className="mt-3 font-display text-[28px] font-bold leading-tight text-navy">{osis.chair.name}</h3>
                <p className="mt-1 text-[15px] text-muted">{osis.chair.class_name || ''}</p>
                {(osis.officials || []).length > 1 && (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {osis.officials.filter((o: any) => o.id !== osis.chair.id).slice(0, 6).map((o: any) => (
                      <li key={o.id} className="rounded-2xl bg-tint px-4 py-2.5 text-[14px]"><span className="font-semibold text-navy">{o.name}</span><span className="block text-[12.5px] text-muted">{o.position}{o.class_name ? ` · ${o.class_name}` : ''}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <Carousel ariaLabel="Calon Ketua OSIS" itemClass="w-[72%] sm:w-[42%] lg:w-[30%] xl:w-[23%]">
              {(osis.candidates || []).map((c: any) => (
                <Link key={c.id} to="/osis" className="group block h-full overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-card)] transition-all hover:-translate-y-1">
                  <div className="relative aspect-[4/5] overflow-hidden bg-gradient-to-br from-navy via-royal to-academic">
                    {c.photo_url ? <img src={c.photo_url} alt={c.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" /> : <div className="flex h-full items-center justify-center font-display text-7xl font-black text-white/25">{String(c.name || '?').replace('[Contoh] ', '').slice(0, 1)}</div>}
                    <span className="absolute left-4 top-4 rounded-full bg-gold px-3 py-1 text-[12px] font-bold text-navy">No. {c.serial_no}</span>
                  </div>
                  <div className="p-4">
                    <p className="line-clamp-1 text-[16px] font-bold text-navy">{c.name}</p>
                    <p className="text-[13px] text-muted">{c.class_name || '—'}</p>
                    {c.vision && <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-slate-600">{c.vision}</p>}
                    <span className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></span>
                  </div>
                </Link>
              ))}
            </Carousel>
          )}
        </section>
      )}

      {/* 11. EKSTRAKURIKULER */}
      {on('extracurricular') && ekskul.length > 0 && (
        <section className="container-school pb-12 sm:pb-16" data-reveal>
          <SectionHeading eyebrow="Kegiatan" title={t('extracurricular', 'Ekstrakurikuler')} description="Kegiatan pengembangan bakat dan minat peserta didik." action={seeAll('/akademik#program')} />
          <Carousel ariaLabel="Ekstrakurikuler">
            {ekskul.map((p: any) => <ProgramCard key={p.id} p={p} />)}
          </Carousel>
        </section>
      )}

      {/* 12. PRESTASI */}
      {on('achievements') && achievements.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school">
            <SectionHeading eyebrow="Capaian" title={t('achievements', 'Prestasi')} description="Prestasi sekolah, siswa, dan guru yang telah diverifikasi." action={seeAll('/akademik#prestasi')} />
            <Carousel ariaLabel="Prestasi">
              {achievements.slice(0, lim('achievements', 8)).map((a: any) => (
                <Card key={a.id} className="flex h-full flex-col p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="gold">{a.category || 'Prestasi'}</Badge>
                    {a.level && <Badge tone="blue">{a.level}</Badge>}
                  </div>
                  <h3 className="mt-2.5 line-clamp-2 text-[17px] font-bold leading-snug text-navy">{a.title}</h3>
                  {a.result && <p className="mt-1 text-[15px] font-semibold text-academic">{a.result}</p>}
                  <p className="mt-2 line-clamp-2 text-[15px] text-slate-600">{stripHtml(a.description, 120)}</p>
                  <p className="mt-auto pt-3 text-[13px] text-muted">{a.date ? fmtDate(a.date) : ''}{a.participants ? ` · ${a.participants}` : ''}</p>
                </Card>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      {/* 13. FASILITAS */}
      {on('facilities') && facilities.length > 0 && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <SectionHeading eyebrow="Sarana" title={t('facilities', 'Fasilitas')} description="Sarana dan prasarana pendukung pembelajaran." action={seeAll('/profil', 'Lihat semua')} />
          <Carousel ariaLabel="Fasilitas sekolah">
            {facilities.slice(0, lim('facilities', 8)).map((f: any) => (
              <Card key={f.id} className="flex h-full flex-col overflow-hidden">
                <div className="h-40 bg-softblue">
                  {f.image_url ? <img src={f.image_url} alt={f.name} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center text-academic"><Icon name="school" className="h-10 w-10 opacity-40" /></div>}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="line-clamp-1 text-[17px] font-bold text-navy">{f.name}</h3>
                    {f.category && <Badge tone="blue">{f.category}</Badge>}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-slate-600">{stripHtml(f.description, 120)}</p>
                </div>
              </Card>
            ))}
          </Carousel>
        </section>
      )}

      {/* 14. GALERI FOTO */}
      {on('gallery') && galleries.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school">
            <SectionHeading eyebrow="Media" title={t('gallery', 'Galeri Foto')} description="Album dokumentasi kegiatan sekolah." action={seeAll('/galeri', 'Lihat semua album')} />
            <Carousel ariaLabel="Galeri foto" zoomable itemClass="w-[80%] sm:w-[45%] lg:w-[31.5%] xl:w-[23.5%]">
              {galleries.slice(0, lim('gallery', 8)).map((g: any) => (
                <Link key={g.id} to={`/galeri/${g.slug}`} className="group relative block h-56 overflow-hidden rounded-[1.75rem] bg-navy shadow-[var(--shadow-card)] sm:h-64">
                  {g.cover_url ? <img src={g.cover_url} alt={g.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" /> : <div className="flex h-full items-center justify-center text-white/40"><Icon name="image" className="h-10 w-10" /></div>}
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-[12.5px] font-semibold text-gold">{g.category || 'Galeri'}</p>
                    <p className="line-clamp-2 text-[16px] font-bold leading-snug text-white">{g.title}</p>
                    <span className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/90">Baca selengkapnya <Icon name="arrow-right" className="h-3.5 w-3.5" /></span>
                  </div>
                </Link>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      {/* 15. GALERI VIDEO */}
      {on('videos') && videos.length > 0 && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <SectionHeading eyebrow="Media" title={t('videos', 'Galeri Video')} description="Video kegiatan dan dokumentasi sekolah." action={seeAll('/galeri#video', 'Semua video')} />
          <Carousel ariaLabel="Galeri video">
            {videos.slice(0, lim('videos', 8)).map((v: any) => {
              const poster = videoPoster(v);
              return (
              <Link key={v.id} to="/galeri#video" className="group block overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-card)] transition-all hover:-translate-y-1">
                <div className="relative flex h-44 items-center justify-center bg-gradient-to-br from-navy to-royal">
                  {poster ? <img src={poster} alt={v.title} className="absolute inset-0 h-full w-full object-cover opacity-80" loading="lazy" /> : null}
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-navy shadow-lg transition-transform group-hover:scale-110"><Icon name="play" className="h-7 w-7" /></span>
                  {v.duration && <span className="absolute bottom-2 right-2 rounded-md bg-navy-deep/80 px-2 py-0.5 text-[12px] font-semibold text-white">{v.duration}</span>}
                </div>
                <div className="p-4">
                  <p className="text-[12.5px] font-semibold text-academic">{v.category || v.platform || 'Video'}</p>
                  <h3 className="mt-1 line-clamp-2 text-[16px] font-bold leading-snug text-navy group-hover:text-academic">{v.title}</h3>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></span>
                </div>
              </Link>
              );
            })}
          </Carousel>
        </section>
      )}

      {/* 16. PERPUSTAKAAN */}
      {on('library') && books.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school">
            <SectionHeading eyebrow="Perpustakaan" title={t('library', 'Perpustakaan')} description="Telusuri koleksi buku perpustakaan sekolah." action={seeAll('/perpustakaan', 'Buka katalog')} />
            <form onSubmit={submitLib} className="mb-5 flex max-w-xl flex-col gap-2 sm:flex-row">
              <Input value={libQ} onChange={(e) => setLibQ(e.target.value)} placeholder="Cari judul, penulis, atau ISBN…" aria-label="Cari buku" className="bg-white" />
              <Button type="submit" className="shrink-0"><Icon name="search" className="h-4 w-4" /> Cari</Button>
            </form>
            <Carousel ariaLabel="Koleksi buku" itemClass="w-[46%] sm:w-[30%] lg:w-[23%] xl:w-[17.5%]">
              {books.slice(0, lim('library', 8)).map((b: any) => (
                <Link key={b.id} to={`/perpustakaan/${b.id}`} className="group block h-full rounded-2xl border border-line bg-white p-3 shadow-[var(--shadow-card)] transition-all hover:-translate-y-1">
                  <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-navy to-academic text-white">
                    {b.cover_url ? <img src={b.cover_url} alt={`Sampul ${b.title}`} className="h-full w-full object-cover" loading="lazy" /> : <Icon name="book-open" className="h-8 w-8 opacity-70" />}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[14px] font-bold leading-snug text-navy">{b.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[12.5px] text-muted">{b.author || 'Penulis belum diisi'}</p>
                  <p className="mt-1 text-[12.5px] font-semibold text-academic">{(b.available_copies ?? 0) > 0 ? `Tersedia ${b.available_copies}/${b.total_copies}` : 'Tidak tersedia'}</p>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-3.5 w-3.5" /></span>
                </Link>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      {/* 17. MADING */}
      {on('mading') && works.length > 0 && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <SectionHeading eyebrow="Karya Siswa" title={t('mading', 'Mading Digital')} description="Ruang karya siswa: puisi, cerpen, poster, fotografi, dan karya projek." action={<LinkButton to="/mading/kirim" variant="gold" size="sm"><Icon name="upload" className="h-4 w-4" /> Kirim Karya</LinkButton>} />
          <Carousel ariaLabel="Mading digital">
            {works.slice(0, lim('mading', 8)).map((w: any) => (
              <Link key={w.id} to={`/mading/karya/${w.slug}`} className="group flex h-full flex-col rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="gold">{w.work_categories?.name || 'Karya'}</Badge>
                  {w.is_featured && <Badge tone="blue">Pilihan</Badge>}
                </div>
                <h3 className="mt-2 line-clamp-2 text-[17px] font-bold leading-snug text-navy group-hover:text-academic">{w.title}</h3>
                <p className="mt-1 text-[13px] text-muted">{w.author_name} · {w.author_class} · {fmtDate(w.published_at)}</p>
                <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-slate-600">{w.description}</p>
                <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></span>
              </Link>
            ))}
          </Carousel>
        </section>
      )}

      {/* 18. AGENDA */}
      {on('agenda') && agendas.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" id="agenda" data-reveal>
          <div className="container-school">
            <SectionHeading
              eyebrow="Kalender"
              title={t('agenda', 'Agenda Terdekat')}
              description="Agenda kegiatan sekolah yang dijadwalkan."
              action={
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => { const ics = buildIcs(agendas.map((a: any) => ({ title: a.title, start: a.start_at, end: a.end_at, location: a.location }))); const blob = new Blob([ics], { type: 'text/calendar' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'agenda-smpn1-amlapura.ics'; a.click(); URL.revokeObjectURL(url); }}><Icon name="download" className="h-4 w-4" /> .ics</Button>
                  {seeAll('/akademik#agenda', 'Kalender lengkap')}
                </div>
              }
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {agendas.slice(0, lim('agenda', 4)).map((a: any) => {
                const d = new Date(a.start_at);
                return (
                  <Card key={a.id} className="flex gap-4 p-5">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-navy text-white">
                      <span className="font-display text-2xl font-bold leading-none">{d.getDate()}</span>
                      <span className="mt-1 text-[12px] font-semibold text-gold">{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-academic">{a.category || 'Kegiatan'}</p>
                      <p className="mt-1 text-[16px] font-bold leading-snug text-navy">{a.title}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted">
                        <span className="inline-flex items-center gap-1"><Icon name="clock" className="h-3.5 w-3.5" /> {fmtDate(a.start_at, true)}</span>
                        {a.location && <span className="inline-flex items-center gap-1"><Icon name="map-pin" className="h-3.5 w-3.5" /> {a.location}</span>}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 19. GURU & STAF */}
      {on('teachers') && teachers.length > 0 && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <SectionHeading eyebrow="Warga Sekolah" title={t('teachers', 'Guru & Tenaga Kependidikan')} description="Direktori pendidik dan tenaga kependidikan yang telah diizinkan tampil." action={seeAll('/warga-sekolah', 'Lihat semua')} />
          <Carousel ariaLabel="Guru dan tenaga kependidikan" itemClass="w-[72%] sm:w-[40%] lg:w-[27%] xl:w-[20%]">
            {teachers.slice(0, lim('teachers', 8)).map((tc: any) => (
              <Link key={tc.id} to="/warga-sekolah" className="group flex h-full items-center gap-3 rounded-3xl border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-all hover:-translate-y-1">
                {tc.photo_url ? <img src={tc.photo_url} alt={tc.full_name} className="h-14 w-14 shrink-0 rounded-2xl object-cover" loading="lazy" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-academic to-navy text-lg font-bold text-white">{String(tc.full_name || '?').slice(0, 1)}</span>}
                <span className="min-w-0">
                  <span className="block line-clamp-2 text-[15px] font-bold leading-snug text-navy group-hover:text-academic">{tc.full_name}</span>
                  {tc.position && <span className="mt-0.5 block line-clamp-1 text-[13px] text-muted">{tc.position}</span>}
                  {tc.subject && <span className="block line-clamp-1 text-[12.5px] text-academic">{tc.subject}</span>}
                </span>
              </Link>
            ))}
          </Carousel>
        </section>
      )}

      {/* 20. DOWNLOAD */}
      {on('downloads') && documents.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school">
            <SectionHeading eyebrow="Dokumen" title={t('downloads', 'Download Center')} description="Dokumen, formulir, dan berkas publik sekolah." action={seeAll('/informasi/download', 'Semua dokumen')} />
            <Carousel ariaLabel="Dokumen unduhan">
              {documents.slice(0, lim('downloads', 8)).map((d: any) => (
                <Link key={d.id} to="/informasi/download" className="group flex h-full flex-col rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-1">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name="file-text" className="h-5 w-5" /></span>
                  <p className="mt-3 text-[12.5px] font-semibold text-academic">{d.category || 'Dokumen'}</p>
                  <h3 className="mt-1 line-clamp-2 text-[16px] font-bold leading-snug text-navy group-hover:text-academic">{d.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[15px] text-slate-600">{d.description || ''}</p>
                  <p className="mt-auto pt-3 text-[13px] text-muted">{d.file_type || 'Berkas'}{d.file_size ? ` · ${d.file_size}` : ''}</p>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4" /></span>
                </Link>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      {/* 21. POSTER KAMPANYE */}
      {on('posters') && posters.length > 0 && (
        <section className="container-school py-12 sm:py-16" id="posters" data-reveal>
          <SectionHeading eyebrow="Kampanye" title={t('posters', 'Poster Kampanye Sekolah')} description="Poster Stop Narkoba, Stop Bullying, dan Stop Miras buatan sekolah." action={seeAll('/informasi/pengumuman', 'Informasi')} />
          <Carousel ariaLabel="Poster kampanye sekolah" itemClass="w-[70%] sm:w-[38%] lg:w-[26%] xl:w-[20%]">
            {posters.slice(0, lim('posters', 6)).map((p: any) => (
              <div key={p.id} className="flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-card)]">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.title} className="h-64 w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center bg-gradient-to-br from-navy via-royal to-academic p-5 text-center text-white">
                    <Icon name="shield-check" className="h-9 w-9 text-gold" />
                    <p className="mt-3 font-display text-[19px] font-bold leading-tight">{p.title}</p>
                  </div>
                )}
                <div className="p-4">
                  <p className="text-[12.5px] font-semibold text-academic">{p.category === 'narkoba' ? 'Stop Narkoba' : p.category === 'bullying' ? 'Stop Bullying' : p.category === 'miras' ? 'Stop Miras' : 'Kampanye'}</p>
                  <p className="mt-1 line-clamp-2 text-[15px] font-semibold text-navy">{p.title}</p>
                </div>
              </div>
            ))}
          </Carousel>
        </section>
      )}

      {/* 22. MITRA (hanya bila ada data) */}
      {on('partners') && partners.length > 0 && (
        <section className="bg-tint py-12 sm:py-16" data-reveal>
          <div className="container-school">
            <SectionHeading eyebrow="Kerja Sama" title={t('partners', 'Mitra & Kerja Sama')} description="Jejaring institusi yang mendukung pengembangan sekolah." action={seeAll('/halaman/kemitraan', 'Lihat semua')} />
            <Carousel ariaLabel="Mitra sekolah" itemClass="w-[78%] sm:w-[46%] lg:w-[31.5%] xl:w-[23.5%]">
              {partners.slice(0, lim('partners', 8)).map((p: any) => (
                <Card key={p.id} className="flex h-full flex-col bg-white p-5">
                  <div className="flex items-center gap-3">
                    {p.logo_url ? <img src={p.logo_url} alt={p.name} className="h-12 w-12 rounded-xl object-contain" loading="lazy" /> : <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name="handshake" className="h-5 w-5" /></span>}
                    <div className="min-w-0"><p className="line-clamp-2 font-bold leading-snug text-navy">{p.name}</p><p className="text-[13px] text-muted">{p.type || 'Mitra'}</p></div>
                  </div>
                  <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-slate-600">{p.description}</p>
                  {p.website_url && <a href={p.website_url} target="_blank" rel="noopener noreferrer" className="mt-auto pt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-academic hover:underline">Baca selengkapnya <Icon name="external-link" className="h-4 w-4" /></a>}
                </Card>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      {/* 23. FAQ */}
      {on('faq') && faqs.length > 0 && (
        <section className="container-school py-12 sm:py-16" data-reveal>
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <SectionHeading eyebrow="Bantuan" title={t('faq', 'Pertanyaan Umum')} description="Jawaban atas pertanyaan yang sering diajukan tentang layanan dan website sekolah." action={seeAll('/informasi/faq', 'Semua FAQ')} />
              <div className="rounded-3xl border border-gold/40 bg-gold/10 p-5 text-[15px] leading-relaxed text-[#6b5318]">
                <p className="font-semibold">Tidak menemukan jawaban?</p>
                <p className="mt-1">Sampaikan pertanyaan melalui halaman Kontak atau ajukan pengaduan. Petugas akan menindaklanjuti.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <LinkButton to="/kontak" size="sm" variant="primary">Hubungi Kami</LinkButton>
                  <LinkButton to="/informasi/pengaduan" size="sm" variant="outline">Kirim Pengaduan</LinkButton>
                </div>
              </div>
            </div>
            <Accordion items={faqs.slice(0, lim('faq', 5)).map((f: any) => ({ id: f.id, q: f.question, a: f.answer }))} />
          </div>
        </section>
      )}

      {/* 24. ULASAN — tampil di beranda, statistik real-time, lihat semua di /ulasan */}
      {on('reviews') && <ReviewsHome title={t('reviews', 'Ulasan Warga Sekolah')} />}

      {/* 25. PETA & KONTAK */}
      {on('contact') && (
        <section className="container-school pb-12 sm:pb-16" data-reveal>
          <div className="overflow-hidden rounded-[2rem] bg-navy text-white">
            <div className="grid lg:grid-cols-[1fr_1fr]">
              <div className="relative p-6 sm:p-10">
                <div className="hero-ornament pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] opacity-50 sm:block" aria-hidden="true" />
                <p className="relative text-[13px] font-semibold text-gold">Lokasi &amp; Kontak</p>
                <h2 className="relative mt-3 text-balance font-display text-[28px] font-bold leading-tight sm:text-[38px]">{t('contact', 'Lokasi & Kontak')}</h2>
                <p className="relative mt-3 max-w-lg text-[15px] leading-relaxed text-white/80">Sampaikan pertanyaan, permohonan, atau kunjungan melalui halaman kontak resmi sekolah.</p>
                <div className="relative mt-6 flex flex-wrap gap-2.5">
                  <LinkButton to="/kontak" variant="gold" size="md"><Icon name="send" className="h-4 w-4" /> Kirim Pesan</LinkButton>
                  {settings.whatsapp && <LinkButton to={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`} external variant="white" size="md"><Icon name="phone" className="h-4 w-4" /> WhatsApp Resmi</LinkButton>}
                  <LinkButton to="/informasi/buku-tamu" variant="ghost" size="md" className="text-white hover:bg-white/10">Isi Buku Tamu</LinkButton>
                </div>
                {contactTiles.length > 0 && (
                  <ul className="relative mt-8 grid gap-3 sm:grid-cols-2">
                    {contactTiles.map((c) => (
                      <li key={c.label} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                        <Icon name={c.icon} className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                        <div><p className="text-[12px] text-white/60">{c.label}</p><p className="text-[14px] font-medium leading-snug text-white/95">{c.value}</p></div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="min-h-[260px] bg-navy-deep/60">
                {settings.map_embed_url ? (
                  <iframe src={settings.map_embed_url} title="Peta lokasi sekolah" className="h-full min-h-[260px] w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 p-8 text-center">
                    <Icon name="map-pin" className="h-10 w-10 text-gold" />
                    <p className="font-display text-[22px] font-bold">SMP Negeri 1 Amlapura</p>
                    <p className="text-[14px] text-white/70">Karangasem, Bali</p>
                    <LinkButton to="/kontak" variant="white" size="sm">Buka halaman kontak</LinkButton>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
