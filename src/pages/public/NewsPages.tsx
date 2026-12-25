import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import BrandIcon from '../../components/BrandIcon';
import RichText from '../../components/RichText';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, LinkButton, PageHero, Pagination, Select, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { fmtDate, stripHtml } from '../../lib/format';
import { post } from '../../lib/api';
import { track } from '../../lib/analytics';

/* ============================ Komentar berita ============================ */

/** Waktu relatif sederhana: "baru saja", "X menit lalu", "X jam lalu", "X hari lalu". */
function relTime(value?: string | null): string {
  if (!value) return '';
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return '';
  const mins = Math.floor(Math.max(0, Date.now() - t) / 60000);
  if (mins < 1) return 'baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return fmtDate(value);
}

const COMMENT_ROLES: { value: string; label: string }[] = [
  { value: 'siswa', label: 'Siswa' },
  { value: 'orang_tua', label: 'Orang Tua' },
  { value: 'wali', label: 'Wali' },
  { value: 'umum', label: 'Umum' },
];
// API hanya menerima siswa|orang_tua|umum — "Wali" masuk kategori orang tua/wali.
const ROLE_API: Record<string, string> = { siswa: 'siswa', orang_tua: 'orang_tua', wali: 'orang_tua', umum: 'umum' };

// Tombol bagikan: logo merek asli + label, semua min-h-11 rounded-xl border hover:bg-softblue.
const SHARE_CLS = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold text-navy transition-colors hover:bg-softblue';

/** Avatar lingkaran huruf pertama nama pemberi komentar. */
function CommentAvatar({ name }: { name?: string | null }) {
  const letter = (String(name || '').trim()[0] || '?').toUpperCase();
  return (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-academic to-navy text-sm font-bold text-white">
      {letter}
    </span>
  );
}

/** Section komentar berita: daftar komentar (approved saja) + form pengunjung (pending → moderasi admin). */
function NewsComments({ newsId }: { newsId: number }) {
  const toast = useToast();
  const { data, loading, error } = useFetch<any>(`/api/core?op=comments&news_id=${newsId}`);
  const comments: any[] = data?.data || [];

  // Suka per komentar: sekali per perangkat (localStorage) + update optimistis.
  const [likes, setLikes] = useState<Record<number, number>>({});
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [likeBusy, setLikeBusy] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const list = data?.data;
    if (!Array.isArray(list)) return;
    const nextLikes: Record<number, number> = {};
    const nextLiked: Record<number, boolean> = {};
    for (const c of list) {
      nextLikes[c.id] = c.likes || 0;
      nextLiked[c.id] = false;
    }
    try {
      for (const c of list) nextLiked[c.id] = localStorage.getItem(`smpn1_cmt_liked_${c.id}`) === '1';
    } catch { /* penyimpanan tidak tersedia */ }
    setLikes(nextLikes);
    setLiked(nextLiked);
  }, [data]);

  const likeComment = async (id: number) => {
    if (liked[id] || likeBusy[id]) return;
    setLikeBusy((s) => ({ ...s, [id]: true }));
    setLikes((s) => ({ ...s, [id]: (s[id] || 0) + 1 }));
    setLiked((s) => ({ ...s, [id]: true }));
    try { localStorage.setItem(`smpn1_cmt_liked_${id}`, '1'); } catch { /* penyimpanan tidak tersedia */ }
    try {
      const r: any = await post('/api/core?op=comments', { action: 'like', id }, { auth: false });
      if (typeof r?.likes === 'number') setLikes((s) => ({ ...s, [id]: r.likes }));
    } catch { /* biarkan angka optimistis */ }
    finally { setLikeBusy((s) => ({ ...s, [id]: false })); }
  };

  // Form komentar pengunjung → status pending, tidak langsung tampil.
  const [name, setName] = useState('');
  const [kelas, setKelas] = useState('');
  const [role, setRole] = useState('siswa');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ name?: string; message?: string }>({});
  const [busy, setBusy] = useState(false);

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { name?: string; message?: string } = {};
    if (name.trim().length < 2) errs.name = 'Nama minimal 2 karakter.';
    if (message.trim().length < 3) errs.message = 'Komentar minimal 3 karakter.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setBusy(true);
    try {
      await post('/api/core?op=comments', { news_id: newsId, name: name.trim(), class_name: kelas.trim(), role: ROLE_API[role] || 'umum', message: message.trim() }, { auth: false });
      toast.success('Komentar terkirim! Komentar tampil setelah disetujui admin.');
      setName(''); setKelas(''); setRole('siswa'); setMessage(''); setErrors({});
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim komentar. Coba lagi beberapa saat.');
    } finally {
      setBusy(false);
    }
  };

  // Fetch gagal / fitur belum aktif → sembunyikan seluruh section (tanpa pesan error).
  if (error || data?.available === false) return null;

  return (
    <section id="komentar" aria-label="Komentar pembaca" className="mt-10">
      <h2 className="mb-5 flex items-center gap-2.5 text-xl font-bold text-navy">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-academic">
          <Icon name="message-square" className="h-4.5 w-4.5" />
        </span>
        {loading ? 'Komentar' : `Komentar (${comments.length})`}
      </h2>

      <div className="stagger-cascade space-y-4">
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <Card key={i} className="p-5">
              <div className="flex gap-3.5">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-12 w-full" />
                </div>
              </div>
            </Card>
          ))
        ) : comments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-white/70 px-5 py-6 text-center text-sm text-muted">
            Belum ada komentar. Jadilah yang pertama memberikan komentar!
          </p>
        ) : (
          comments.map((c: any) => (
            <Card key={c.id} className="p-5">
              <div className="flex gap-3.5">
                <CommentAvatar name={c.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[14.5px] font-semibold text-navy">{c.name}</span>
                    {c.class_name && <Badge tone="navy">{c.class_name}</Badge>}
                    <span className="text-xs text-muted">{relTime(c.created_at)}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-slate-700">{c.message}</p>
                  {c.admin_reply && (
                    <div className="mt-3 rounded-2xl bg-mist px-4 py-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-academic">
                        <Icon name="check" className="h-3.5 w-3.5" /> Balasan Sekolah
                      </p>
                      <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">{c.admin_reply}</p>
                    </div>
                  )}
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => likeComment(c.id)}
                      disabled={liked[c.id] || likeBusy[c.id]}
                      aria-pressed={liked[c.id] || false}
                      aria-label="Sukai komentar ini"
                      className={cn(
                        'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors',
                        liked[c.id] ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-line bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600',
                      )}
                    >
                      <Icon name="heart" className={cn('h-3.5 w-3.5', liked[c.id] && 'fill-current')} /> {likes[c.id] ?? c.likes ?? 0}
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <Card className="mt-6 p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-[15px] font-bold text-navy">
          <Icon name="quote" className="h-4 w-4 text-academic" /> Tinggalkan Komentar
        </h3>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">Komentar akan tampil setelah dimoderasi admin. Tautan tidak diperbolehkan di dalam komentar.</p>
        <form className="mt-4 space-y-4" onSubmit={submitComment} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama" required error={errors.name}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Anda" maxLength={60} autoComplete="name" />
            </Field>
            <Field label="Kelas">
              <Input value={kelas} onChange={(e) => setKelas(e.target.value)} placeholder="Kelas (opsional) — contoh: VII-A" maxLength={40} />
            </Field>
          </div>
          <Field label="Peran">
            <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Peran">
              {COMMENT_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Komentar" required error={errors.message}>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tulis komentar yang santun dan membangun…" rows={4} maxLength={1200} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={busy}>
              <Icon name="send" className="h-4 w-4" /> Kirim Komentar
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}

export function News() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const [search, setSearch] = useState(params.get('search') || '');
  const debounced = useDebounced(search, 400);
  const q = useMemo(() => `/api/content?resource=news&limit=9&page=${page}&category=${encodeURIComponent(category)}&search=${encodeURIComponent(debounced)}`, [page, category, debounced]);
  const { data, loading, error, reload } = useFetch<any>(q);
  const categories = useFetch<any>('/api/content?resource=news_categories');
  const popular = useFetch<any>('/api/content?resource=news&limit=5&sort=views');

  useEffect(() => {
    const next: Record<string, string> = {};
    if (category) next.category = category;
    if (debounced) next.search = debounced;
    if (page > 1) next.page = String(page);
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, debounced, page]);

  const items: any[] = data?.data || [];
  const setCategory = (slug: string) => setParams(slug ? { category: slug } : {});
  const setPage = (p: number) => {
    const next: Record<string, string> = {};
    if (category) next.category = category;
    if (debounced) next.search = debounced;
    if (p > 1) next.page = String(p);
    setParams(next);
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  return (
    <>
      <Seo title="Berita & Artikel — SMP Negeri 1 Amlapura" description="Berita, artikel, dan dokumentasi kegiatan SMP Negeri 1 Amlapura." />
      <PageHero title="Berita & Artikel" subtitle="Kabar terbaru, dokumentasi kegiatan, dan informasi resmi sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Berita' }]} />

      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
                <button type="button" onClick={() => setCategory('')} className={cn('shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors', !category ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}>Semua</button>
                {(categories.data?.data || []).map((c: any) => (
                  <button key={c.id} type="button" onClick={() => setCategory(c.slug)} className={cn('shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors', category === c.slug ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}>{c.name}</button>
                ))}
              </div>
              <div className="relative sm:w-64">
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari berita…" className="pl-10" aria-label="Cari berita" />
              </div>
            </div>

            {loading ? (
              <div className="stagger-cascade grid gap-5 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
            ) : error ? (
              <ErrorState message={error} onRetry={reload} />
            ) : items.length === 0 ? (
              <EmptyState icon="newspaper" title="Belum ada berita" description={debounced || category ? 'Tidak ada berita yang cocok dengan filter Anda. Coba kata kunci atau kategori lain.' : 'Berita resmi sekolah akan tampil di sini setelah diterbitkan redaksi.'} action={(debounced || category) ? <Button size="sm" variant="outline" onClick={() => { setSearch(''); setCategory(''); }}>Reset filter</Button> : undefined} />
            ) : (
              <>
                <div className="stagger-cascade grid gap-5 sm:grid-cols-2">
                  {items.map((n: any) => (
                    <Link key={n.id} to={`/berita/${n.slug}`} className="group overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                      <div className="relative h-48 overflow-hidden bg-softblue">
                        {n.cover_url ? <img src={n.cover_url} alt={n.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" /> : <div className="flex h-full items-center justify-center text-academic"><Icon name="newspaper" className="h-10 w-10 opacity-40" /></div>}
                        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                          {n.news_categories?.name && <Badge tone="navy" className="bg-white/90">{n.news_categories.name}</Badge>}
                        </div>
                      </div>
                      <div className="p-5">
                        <p className="text-xs font-medium text-muted">{n.author_name ? <><Icon name="user" className="mr-1 inline h-3.5 w-3.5" />{n.author_name} · </> : null}{fmtDate(n.published_at)} · {n.reading_time || 2} menit baca</p>
                        <h2 className="mt-2 line-clamp-2 text-[17px] font-bold leading-snug text-navy group-hover:text-academic">{n.title}</h2>
                        <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed text-slate-600">{n.excerpt}</p>
                        <div className="mt-4 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic">Baca selengkapnya <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
                          <span className="flex items-center gap-3 text-xs font-medium text-muted">
                            <span className="inline-flex items-center gap-1" title="Dibaca"><Icon name="eye" className="h-3.5 w-3.5" /> {n.views || 0}</span>
                            <span className="inline-flex items-center gap-1" title="Disukai"><Icon name="heart" className="h-3.5 w-3.5 text-rose-500" /> {n.likes || 0}</span>
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
                <div className="flex flex-col items-center gap-2">
                  <p className="mt-6 text-xs text-muted">Menampilkan {items.length} dari {data?.count || 0} berita</p>
                  <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
                </div>
              </>
            )}
          </div>

          <aside className="min-w-0 space-y-5">
            <Card className="p-5">
              <h3 className="text-[15px] font-bold text-navy">Kategori</h3>
              <ul className="mt-3 space-y-1">
                <li><button type="button" onClick={() => setCategory('')} className={cn('w-full rounded-xl px-3 py-2 text-left text-[13.5px] font-medium transition-colors', !category ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue hover:text-navy')}>Semua kategori</button></li>
                {(categories.data?.data || []).map((c: any) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setCategory(c.slug)} className={cn('flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium transition-colors', category === c.slug ? 'bg-navy text-white' : 'text-slate-600 hover:bg-softblue hover:text-navy')}>
                      <span className="h-2 w-2 rounded-full" style={{ background: c.color || '#24558A' }} /> {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-5">
              <h3 className="text-[15px] font-bold text-navy">Paling Banyak Dibaca</h3>
              {popular.loading ? (
                <div className="mt-3 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
              ) : (popular.data?.data || []).length === 0 ? (
                <p className="mt-3 text-sm text-muted">Belum ada data.</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {(popular.data?.data || []).map((n: any, i: number) => (
                    <li key={n.id}>
                      <Link to={`/berita/${n.slug}`} className="group flex gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-softblue text-[12px] font-bold text-academic">{i + 1}</span>
                        <span>
                          <span className="block line-clamp-2 text-[13.5px] font-semibold leading-snug text-navy group-hover:text-academic">{n.title}</span>
                          <span className="mt-0.5 block text-[11px] text-muted">{n.views || 0} kali dibaca</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <Card className="bg-gradient-to-br from-navy to-royal p-5 text-white">
              <p className="text-sm font-bold">Punya informasi untuk redaksi?</p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">Kirim usulan berita atau dokumentasi kegiatan melalui halaman kontak.</p>
              <LinkButton to="/kontak?subject=Usulan%20Berita" variant="gold" size="sm" className="mt-4 w-full">Hubungi Redaksi</LinkButton>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

export function NewsDetail() {
  const { slug } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch<any>(slug ? `/api/content?resource=news&slug=${encodeURIComponent(slug)}` : null, [slug]);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);

  useEffect(() => {
    if (data?.data?.id) track('news_view', { meta: { id: data.data.id } });
  }, [data?.data?.id]);

  // Suaka per berita per perangkat — tercatat di localStorage.
  useEffect(() => {
    const item = data?.data;
    if (!item?.id) return;
    setLikes(item.likes || 0);
    try {
      setLiked(localStorage.getItem(`smpn1_news_liked_${item.id}`) === '1');
    } catch { /* penyimpanan tak tersedia */ }
  }, [data?.data?.id]);

  const likeNow = async () => {
    const item = data?.data;
    if (!item?.id || liked || likeBusy) return;
    setLikeBusy(true);
    setLikes((v) => v + 1);
    setLiked(true);
    try { localStorage.setItem(`smpn1_news_liked_${item.id}`, '1'); } catch { /* abaikan */ }
    try {
      const r: any = await post('/api/core?op=news_like', { id: item.id }, { auth: false });
      if (typeof r?.likes === 'number') setLikes(r.likes);
    } catch { /* biarkan angka optimistis; server tetap mencatat bila berhasil */ }
    finally { setLikeBusy(false); }
  };

  if (loading) {
    return (
      <div className="container-school space-y-4 py-16">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-72 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  }
  if (error || !data?.data) {
    return (
      <div className="container-school py-20">
        <EmptyState icon="newspaper" title="Berita tidak ditemukan" description="Berita yang Anda cari belum diterbitkan atau telah dipindahkan." action={<LinkButton to="/berita" size="sm">Lihat semua berita</LinkButton>} />
      </div>
    );
  }
  const n = data.data;
  const related: any[] = data.related || [];
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Tautan berita disalin.');
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  };

  // Pesan bagikan memakai ringkasan berita (bukan teks generik).
  const shareText = n.excerpt ? `${n.excerpt.slice(0, 120)}…` : '';
  const waHref = `https://wa.me/?text=${encodeURIComponent(`${n.title}\n\n${shareText}\n${shareUrl}`)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(n.title)}&url=${encodeURIComponent(shareUrl)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(n.title)}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: n.title,
    description: n.excerpt || stripHtml(n.body, 160),
    datePublished: n.published_at,
    dateModified: n.updated_at || n.published_at,
    inLanguage: 'id-ID',
    keywords: n.tags || undefined,
    articleSection: n.news_categories?.name || undefined,
    // Nama perorangan (penulis/tokoh yang berprestasi) ikut terindeks Google
    // lewat skema Person + mention, mis. nama pemenang lomba di kolom tags.
    author: { '@type': 'Person', name: n.author_name || 'Redaksi Sekolah' },
    publisher: {
      '@type': 'Organization',
      name: 'SMP Negeri 1 Amlapura',
      logo: { '@type': 'ImageObject', url: `${window.location.origin}/icon-512.png` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': window.location.href },
    image: n.cover_url ? (n.cover_url.startsWith('http') ? n.cover_url : `${window.location.origin}${n.cover_url}`) : undefined,
  };

  return (
    <>
      <Seo title={`${n.meta_title || n.title} — SMP Negeri 1 Amlapura`} description={n.meta_description || n.excerpt} image={n.cover_url || undefined} type="article" jsonLd={jsonLd} />
      <PageHero title={n.title} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Berita', to: '/berita' }, { label: n.news_categories?.name || 'Artikel' }]}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-white/70">
          {n.news_categories?.name && <Badge tone="white">{n.news_categories.name}</Badge>}
          <span className="inline-flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4" /> {fmtDate(n.published_at)}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="user" className="h-4 w-4" /> {n.author_name || 'Redaksi Sekolah'}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="clock" className="h-4 w-4" /> {n.reading_time || 2} menit baca</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="eye" className="h-4 w-4" /> {n.views || 0} kali dibaca</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="heart" className="h-4 w-4" /> {likes} suka</span>
        </div>
      </PageHero>

      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <article>
            {n.cover_url && (
              <figure className="mb-7">
                <img src={n.cover_url} alt={n.title} className="aspect-[16/8] w-full rounded-3xl object-cover shadow-[var(--shadow-card)]" />
                {n.source && <figcaption className="mt-2 text-xs text-muted">Foto: {n.source}.</figcaption>}
              </figure>
            )}
            <Card className="p-6 sm:p-9">
              {n.excerpt && <p className="mb-6 border-l-4 border-gold pl-4 text-[16px] font-medium leading-relaxed text-navy">{n.excerpt}</p>}
              <RichText html={n.body} />
              {n.tags && (
                <div className="mt-8 flex flex-wrap gap-2">
                  {String(n.tags).split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full bg-mist px-3 py-1 text-xs font-medium text-slate-600"><Icon name="hash" className="h-3 w-3" /> {t}</span>
                  ))}
                </div>
              )}
              <div className="mt-8 border-t border-line pt-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-muted">
                    <p>Penulis: <span className="font-semibold text-navy">{n.author_name || 'Redaksi Sekolah'}</span>{n.editor_name ? ` · Editor: ${n.editor_name}` : ''}</p>
                    {n.source && <p className="mt-0.5">Sumber: {n.source}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={likeNow}
                    disabled={liked || likeBusy}
                    aria-pressed={liked}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition-colors',
                      liked ? 'bg-rose-600 text-white shadow-sm' : 'border border-line bg-white text-navy hover:bg-rose-50 hover:text-rose-600',
                    )}
                  >
                    <Icon name="heart" className={cn('h-4 w-4', liked && 'fill-current')} /> {likes} suka{liked ? ' — terima kasih!' : ''}
                  </button>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Bagikan berita">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                    <Icon name="share" className="h-3.5 w-3.5" /> Bagikan:
                  </span>
                  <a href={waHref} target="_blank" rel="noreferrer" className={SHARE_CLS}>
                    <BrandIcon name="whatsapp" className="h-4 w-4" /> WhatsApp
                  </a>
                  <a href={fbHref} target="_blank" rel="noreferrer" className={SHARE_CLS}>
                    <BrandIcon name="facebook" className="h-4 w-4" /> Facebook
                  </a>
                  <a href={xHref} target="_blank" rel="noreferrer" className={SHARE_CLS}>
                    <BrandIcon name="x" className="h-4 w-4" /> X / Twitter
                  </a>
                  <a href={tgHref} target="_blank" rel="noreferrer" className={SHARE_CLS}>
                    <BrandIcon name="telegram" className="h-4 w-4" /> Telegram
                  </a>
                  <button type="button" onClick={copyLink} className={SHARE_CLS}>
                    <Icon name="copy" className="h-4 w-4" /> Salin tautan
                  </button>
                </div>
              </div>
            </Card>

            <NewsComments newsId={n.id} />

            {related.length > 0 && (
              <div className="mt-10">
                <h2 className="mb-4 text-xl font-bold text-navy">Artikel Terkait</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  {related.map((r: any) => (
                    <Link key={r.id} to={`/berita/${r.slug}`} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5">
                      <div className="h-32 bg-softblue">{r.cover_url ? <img src={r.cover_url} alt={r.title} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center text-academic"><Icon name="newspaper" className="h-7 w-7 opacity-40" /></div>}</div>
                      <div className="p-4">
                        <p className="text-[11px] text-muted">{fmtDate(r.published_at)}</p>
                        <p className="mt-1 line-clamp-2 text-[14px] font-bold leading-snug text-navy group-hover:text-academic">{r.title}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </article>

          <aside className="space-y-5">
            <Card className="p-5">
              <h3 className="text-[15px] font-bold text-navy">Berita Populer</h3>
              <ol className="mt-3 space-y-3">
                {(data.popular || []).map((p: any, i: number) => (
                  <li key={p.id}>
                    <Link to={`/berita/${p.slug}`} className="group flex gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-softblue text-[12px] font-bold text-academic">{i + 1}</span>
                      <span className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-navy group-hover:text-academic">{p.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>
            <Card className="p-5">
              <h3 className="text-[15px] font-bold text-navy">Ikuti Informasi Resmi</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">Dapatkan pengumuman dan agenda terbaru melalui kanal resmi sekolah.</p>
              <div className="mt-4 flex flex-col gap-2">
                <LinkButton to="/informasi/pengumuman" variant="soft" size="sm">Lihat Pengumuman</LinkButton>
                <LinkButton to="/akademik#agenda" variant="outline" size="sm">Agenda Sekolah</LinkButton>
              </div>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}
