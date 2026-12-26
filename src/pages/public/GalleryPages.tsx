import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, LinkButton, PageHero, Pagination, Skeleton, cn } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { fmtDate, stripHtml, videoPoster, youtubeId } from '../../lib/format';

/**
 * Thumbnail kartu video:
 * - YouTube tanpa thumbnail admin → https://i.ytimg.com/vi/{id}/hqdefault.jpg (via videoPoster)
 * - Video berkas (platform 'file' / mp4) → elemen <video> sebagai thumbnail (frame pertama,
 *   tanpa kontrol, memvalidasi src) dengan poster admin bila tersedia + overlay ikon play
 * - Sumber kosong / gagal dimuat → div fallback dengan ikon video
 */
function VideoThumb({ v }: { v: any }) {
  const [failed, setFailed] = useState(false);
  const url: string = v.url || '';
  const isFile = v.platform === 'file' || /\.mp4(\?|#|$)/i.test(url);
  const poster = videoPoster(v);

  if (failed || (!poster && !isFile)) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-white/70">
        <Icon name="video" className="h-10 w-10 opacity-70" />
      </div>
    );
  }
  if (isFile) {
    return (
      <>
        <video
          src={url}
          poster={v.thumbnail_url || undefined}
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <span className="absolute inset-0 bg-navy-deep/20" aria-hidden="true" />
      </>
    );
  }
  return <img src={poster || undefined} alt="" onError={() => setFailed(true)} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-90" />;
}

export function Gallery() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=galleries&limit=9&page=${page}`);
  const videosRes = useFetch<any>('/api/content?resource=videos&limit=24');
  const videos: any[] = videosRes.data?.data || [];
  const [playing, setPlaying] = useState<any | null>(null);
  // TATA LETAK GALERI VIDEO (referensi Galeri Video sekolah lain):
  // satu VIDEO UTAMA besar di kiri + deretan daftar turun di kanan.
  // Menekan item daftar menukarnya menjadi video utama; menekan video utama
  // membuka pemutar penuh dengan autoplay.
  const [featuredIdx, setFeaturedIdx] = useState(0);
  useEffect(() => { setFeaturedIdx(0); }, [videosRes.data]);
  const featured = videos[featuredIdx] || videos[0];
  const rest = videos.filter((_, i) => i !== featuredIdx);
  const embed = useMemo(() => {
    if (!playing) return null;
    const yt = youtubeId(playing.url);
    // Autoplay saat dibuka: YouTube via parameter URL (tanpa mute paksa), Vimeo via player embed.
    if (yt) return { type: 'iframe' as const, src: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=0&rel=0` };
    const vm = String(playing.url || '').match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vm) return { type: 'iframe' as const, src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1` };
    if (playing.platform === 'file' || /\.mp4(\?|#|$)/i.test(playing.url || '')) return { type: 'video' as const, src: playing.url };
    return { type: 'link' as const, src: playing.url };
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPlaying(null); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [playing]);

  return (
    <>
      <Seo title="Galeri — SMP Negeri 1 Amlapura" description="Galeri foto dan video kegiatan SMP Negeri 1 Amlapura." />
      <PageHero title="Galeri Sekolah" subtitle="Album dokumentasi kegiatan, fasilitas, dan prestasi sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Galeri' }]} image="/images/field.jpg" />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (data?.data || []).length === 0 ? (
          <EmptyState icon="image" title="Belum ada album" description="Album dokumentasi kegiatan akan tampil setelah diunggah admin sekolah." />
        ) : (
          <>
            <div className="stagger-cascade grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.data || []).map((g: any) => (
                <Link key={g.id} to={`/galeri/${g.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                  {/* Kartu 3 foto bertumpuk ala polaroid; menyebar saat hover/disentuh; jumlah foto nyata dari API */}
                  <div className="album-stack h-52 bg-tint p-3" aria-hidden="true">
                    {(g.photo_urls || (g.cover_url ? [g.cover_url] : [])).slice(0, 3).map((url: string, i: number) => (
                      <div key={i} className="stack-photo">
                        <img src={url} alt="" loading="lazy" />
                      </div>
                    ))}
                    {!(g.photo_urls || g.cover_url) && (
                      <div className="flex h-full items-center justify-center text-academic"><Icon name="image" className="h-10 w-10 opacity-40" /></div>
                    )}
                  </div>
                  <div className="relative -mt-14 flex-1 rounded-t-3xl border-t border-line bg-white px-5 pb-5 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="navy">{g.category || 'Galeri'}</Badge>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-softblue px-2.5 py-1 text-[11.5px] font-bold text-academic">
                        <Icon name="image" className="h-3.5 w-3.5" /> {(g.photo_count ?? 0)} FOTO
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs text-muted">{g.event_date ? fmtDate(g.event_date) : ''}{g.event_date && g.location ? ' · ' : ''}{g.location || ''}</p>
                    <h2 className="mt-1.5 line-clamp-2 text-[16.5px] font-bold leading-snug text-navy group-hover:text-academic">{g.title}</h2>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{stripHtml(g.description, 110)}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic">Buka album <Icon name="arrow-right" className="h-4 w-4" /></span>
                  </div>
                </Link>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Total {data?.count || 0} album</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}

        <div id="video" className="mt-16 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-navy">Galeri Video</h2>
              <p className="mt-1.5 text-sm text-muted">Video kegiatan dan dokumentasi resmi sekolah. Pilih daftar di kanan untuk menukar video utama; klik video utama untuk memutar penuh.</p>
            </div>
          </div>
          {videosRes.loading ? (
            <div className="mt-5 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
              <Skeleton className="h-[420px] rounded-3xl" />
              <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
            </div>
          ) : videos.length === 0 ? (
            <EmptyState className="mt-5" icon="video" title="Belum ada video resmi" description="Galeri video akan tampil setelah sekolah menambahkan tautan video resmi melalui Admin → Galeri Video. Siaran langsung dapat dilihat di halaman Live Streaming." action={<LinkButton to="/informasi/live" size="sm" variant="outline">Live Streaming</LinkButton>} />
          ) : featured ? (
            <div className="mt-5 grid gap-5 lg:grid-cols-[1.55fr_1fr] lg:items-start">
              {/* ===== VIDEO UTAMA ===== */}
              <button type="button" onClick={() => setPlaying(featured)} className="group overflow-hidden rounded-3xl border border-line bg-white text-left shadow-[var(--shadow-card)] transition-all hover:shadow-[var(--shadow-lift)]">
                <div className="relative aspect-video w-full bg-gradient-to-br from-navy to-royal">
                  <VideoThumb key={`feat-${featured.id}:${featured.url || ''}`} v={featured} />
                  <span className="absolute inset-0 bg-gradient-to-t from-navy-deep/70 via-navy-deep/5 to-transparent" aria-hidden="true" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-navy shadow-[0_14px_34px_-12px_rgba(10,32,56,0.6)] transition-transform duration-300 group-hover:scale-110">
                      <Icon name="play" className="h-8 w-8" />
                    </span>
                  </span>
                  {featured.duration && <span className="absolute right-3 top-3 rounded-md bg-navy-deep/80 px-2 py-0.5 text-[11px] font-semibold text-white">{featured.duration}</span>}
                  {featured.category && <span className="absolute left-3 top-3"><Badge tone="gold">{featured.category}</Badge></span>}
                </div>
                <div className="p-5">
                  <h3 className="line-clamp-2 text-[18px] font-bold leading-snug text-navy group-hover:text-academic">{featured.title}</h3>
                  {featured.description && <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-slate-600">{featured.description}</p>}
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic">Putar video <Icon name="play" className="h-4 w-4" /></span>
                </div>
              </button>

              {/* ===== DERETAN VIDEO DI KANAN ===== */}
              <div className="no-scrollbar flex max-h-[520px] flex-col gap-3 overflow-y-auto pr-0.5">
                {rest.map((v) => {
                  const idx = videos.indexOf(v);
                  return (
                    <button key={v.id} type="button" onClick={() => { setFeaturedIdx(idx); }} className="group flex shrink-0 items-center gap-3 rounded-2xl border border-line bg-white p-2.5 text-left shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-academic/40 hover:shadow-[var(--shadow-lift)]">
                      <div className="relative h-[68px] w-[118px] shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-navy to-royal">
                        <VideoThumb key={`side-${v.id}:${v.url || ''}`} v={v} />
                        <span className="absolute inset-0 flex items-center justify-center bg-navy-deep/25">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-navy transition-transform group-hover:scale-110"><Icon name="play" className="h-4 w-4" /></span>
                        </span>
                        {v.duration && <span className="absolute bottom-1 right-1 rounded bg-navy-deep/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">{v.duration}</span>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Badge tone="blue">{v.category || v.platform || 'Video'}</Badge>
                        <p className="mt-1.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-navy group-hover:text-academic">{v.title}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {playing && embed && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-navy-deep/90 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label={`Pemutar video: ${playing.title}`} onMouseDown={(e) => e.target === e.currentTarget && setPlaying(null)}>
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-navy shadow-2xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
              <p className="min-w-0 truncate text-[14px] font-bold">{playing.title}</p>
              <button type="button" onClick={() => setPlaying(null)} aria-label="Tutup pemutar video" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><Icon name="x" className="h-5 w-5" /></button>
            </div>
            <div className="aspect-video w-full bg-black">
              {embed.type === 'iframe' && <iframe src={embed.src} title={playing.title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
              {embed.type === 'video' && <video src={embed.src} controls autoPlay playsInline className="h-full w-full" />}
              {embed.type === 'link' && (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
                  <Icon name="video" className="h-10 w-10 text-gold" />
                  <p className="text-sm">Video ini dibuka melalui tautan eksternal.</p>
                  <a href={embed.src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold px-4 text-sm font-semibold text-navy">Buka video <Icon name="external-link" className="h-4 w-4" /></a>
                </div>
              )}
            </div>
            {playing.description && <p className="px-4 py-3 text-[13px] leading-relaxed text-white/70">{playing.description}</p>}
          </div>
        </div>
      )}
    </>
  );
}

export function GalleryDetail() {
  const { slug } = useParams();
  const { data, loading, error, reload } = useFetch<any>(slug ? `/api/content?resource=galleries&slug=${encodeURIComponent(slug)}` : null, [slug]);
  const [index, setIndex] = useState<number | null>(null);
  const items: any[] = data?.items || [];

  const close = useCallback(() => setIndex(null), []);
  const next = useCallback(() => setIndex((i) => (i === null ? null : (i + 1) % items.length)), [items.length]);
  const prev = useCallback(() => setIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, close, next, prev]);

  if (loading) {
    return <div className="container-school space-y-4 py-16"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-96 w-full rounded-3xl" /></div>;
  }
  if (error || !data?.data) {
    return (
      <div className="container-school py-20">
        <EmptyState icon="image" title="Album tidak ditemukan" description="Album yang Anda cari belum diterbitkan." action={<LinkButton to="/galeri" size="sm">Semua album</LinkButton>} />
      </div>
    );
  }
  const g = data.data;

  return (
    <>
      <Seo title={`${g.title} — Galeri SMP Negeri 1 Amlapura`} description={stripHtml(g.description, 160)} image={g.cover_url || undefined} />
      <PageHero title={g.title} subtitle={stripHtml(g.description, 220)} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Galeri', to: '/galeri' }, { label: g.title }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
          {g.event_date && <span className="inline-flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4" /> {fmtDate(g.event_date)}</span>}
          {g.location && <span className="inline-flex items-center gap-1.5"><Icon name="map-pin" className="h-4 w-4" /> {g.location}</span>}
          {g.photographer && <span className="inline-flex items-center gap-1.5"><Icon name="user" className="h-4 w-4" /> {g.photographer}</span>}
          <span className="inline-flex items-center gap-1.5"><Icon name="image" className="h-4 w-4" /> {items.length} foto</span>
        </div>

        {items.length === 0 ? (
          <EmptyState icon="image" title="Album masih kosong" description="Foto pada album ini belum diunggah." />
        ) : (
          <div className="stagger-cascade grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {items.map((it, i) => (
              <button key={it.id} type="button" onClick={() => setIndex(i)} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-softblue text-left focus-visible:outline-3">
                <img src={it.media_url} alt={it.alt_text || it.caption || `Foto ${i + 1}`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                <span className="absolute inset-0 bg-gradient-to-t from-navy-deep/80 via-transparent to-transparent opacity-80" />
                <span className="absolute inset-x-0 bottom-0 line-clamp-2 p-3 text-[12px] font-medium leading-snug text-white">{it.caption || `Foto ${i + 1}`}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-2">
          <LinkButton to="/galeri" variant="outline" size="sm"><Icon name="arrow-left" className="h-4 w-4" /> Semua album</LinkButton>
          <LinkButton to="/kontak?subject=Permintaan%20Foto%20Resmi" variant="soft" size="sm">Minta dokumentasi resmi</LinkButton>
        </div>
      </section>

      {index !== null && items[index] && (
        <div className="fixed inset-0 z-[85] flex flex-col bg-navy-deep/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Penampil foto">
          <div className="flex items-center justify-between px-4 py-3 text-white sm:px-6">
            <p className="text-sm font-semibold">{index + 1} / {items.length}</p>
            <button type="button" onClick={close} aria-label="Tutup penampil" className="rounded-xl p-2 hover:bg-white/10"><Icon name="x" className="h-5 w-5" /></button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-4 pb-4 sm:px-16">
            <button type="button" onClick={prev} aria-label="Foto sebelumnya" className="absolute left-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-4"><Icon name="chevron-left" className="h-5 w-5" /></button>
            <figure className="flex max-h-full flex-col items-center">
              <img src={items[index].media_url} alt={items[index].alt_text || items[index].caption || ''} className="max-h-[72vh] max-w-full rounded-2xl object-contain shadow-2xl" />
              <figcaption className="mt-3 max-w-2xl text-center text-sm text-white/80">{items[index].caption}</figcaption>
            </figure>
            <button type="button" onClick={next} aria-label="Foto berikutnya" className="absolute right-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-4"><Icon name="chevron-right" className="h-5 w-5" /></button>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-5 sm:justify-center">
            {items.map((it, i) => (
              <button key={it.id} type="button" onClick={() => setIndex(i)} aria-label={`Lihat foto ${i + 1}`} className={cn('h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-opacity', i === index ? 'border-gold' : 'border-transparent opacity-60 hover:opacity-100')}>
                <img src={it.media_url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
