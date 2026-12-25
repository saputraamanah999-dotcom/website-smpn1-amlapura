import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import { Avatar, Badge, Breadcrumbs, Button, Card, Checkbox, EmptyState, ErrorState, Field, Input, LinkButton, Notice, PageHero, Pagination, Select, Skeleton, Textarea, UploadButton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { fmtDate, stripHtml } from '../../lib/format';
import { post } from '../../lib/api';
import { track } from '../../lib/analytics';

function isImage(url?: string | null) {
  return !!url && /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url);
}

/* Warna badge kategori: dipetakan dari slug agar konsisten di daftar maupun detail. */
const CAT_TONES: Record<string, string> = {
  puisi: 'gold', cerpen: 'green', artikel: 'blue', opini: 'navy', poster: 'red',
  fotografi: 'amber', ilustrasi: 'gold', komik: 'amber', projek: 'navy', 'karya-projek': 'navy',
};
function catTone(slug?: string | null) {
  if (slug && CAT_TONES[slug]) return CAT_TONES[slug];
  if (!slug) return 'slate';
  const pool = ['navy', 'blue', 'slate'];
  return pool[slug.length % pool.length];
}

/* Ikon kategori untuk kartu tanpa gambar: bukan gambar AI, hanya ikon netral. */
function catIcon(slug?: string | null) {
  if (slug === 'puisi' || slug === 'cerpen') return 'quote';
  if (slug === 'poster' || slug === 'ilustrasi' || slug === 'komik') return 'palette';
  if (slug === 'fotografi') return 'image';
  if (slug === 'projek' || slug === 'karya-projek') return 'layers';
  return 'pen-tool';
}

export function Mading() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const cats = useFetch<any>('/api/content?resource=work_categories');
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=student_works&limit=12&page=${page}&category=${encodeURIComponent(category)}`, [page, category]);
  const items: any[] = data?.data || [];

  return (
    <>
      <Seo title="Mading Digital — SMP Negeri 1 Amlapura" description="Galeri karya siswa SMP Negeri 1 Amlapura: artikel, puisi, cerpen, poster, fotografi, dan karya projek." />

      {/* Hero mading: pola geometris + aksen emas agar terasa hidup namun tetap elegan */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 bg-[radial-gradient(900px_400px_at_85%_-10%,rgba(200,169,91,0.28),transparent_60%),linear-gradient(120deg,#0A1D36_0%,#102B50_45%,#153B68_100%)]" />
        <div className="hero-ornament pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="hero-pattern pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
        <div className="container-school relative py-12 sm:py-16">
          <div className="mb-4 text-white/70">
            <Breadcrumbs items={[{ label: 'Beranda', to: '/' }, { label: 'Mading' }]} />
          </div>
          <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.18em] text-gold"><span className="h-px w-6 bg-gold" /> Mading Digital</p>
              <h1 className="mt-3 max-w-2xl text-balance text-3xl font-bold leading-tight sm:text-4xl lg:text-[2.75rem]">Ruang Karya Siswa</h1>
              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/75 sm:text-base">
                Artikel, puisi, cerpen, opini, poster, ilustrasi, fotografi, komik edukatif, dan karya projek — ditulis langsung oleh peserta didik dan tampil setelah lolos moderasi.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <LinkButton to="/mading/kirim" variant="gold" size="md"><Icon name="upload" className="h-4 w-4" /> Kirim Karya</LinkButton>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white/85">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Kurasi oleh guru pendamping
                </span>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 sm:max-w-xs">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dd className="font-display text-2xl font-black leading-none text-gold" aria-hidden="true">{typeof data?.count === 'number' ? data.count : '…'}</dd>
                <dt className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/65">Karya terbit</dt>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dd className="font-display text-2xl font-black leading-none text-gold" aria-hidden="true">{cats.data?.data?.length || '…'}</dd>
                <dt className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/65">Jenis karya</dt>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section className="container-school py-10 sm:py-14">
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter kategori karya">
          <button type="button" onClick={() => { setCategory(''); setPage(1); }} className={cn('shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors', !category ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}>Semua Karya</button>
          {(cats.data?.data || []).map((c: any) => (
            <button key={c.id} type="button" onClick={() => { setCategory(c.slug); setPage(1); }} className={cn('shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors', category === c.slug ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}>{c.name}</button>
          ))}
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : items.length === 0 ? (
          <EmptyState icon="pen-tool" title="Belum ada karya terbit" description={category ? 'Belum ada karya pada kategori ini.' : 'Karya siswa yang telah lolos moderasi akan tampil di sini. Jadilah yang pertama mengirim karya!'} action={<LinkButton to="/mading/kirim" size="sm" variant="primary"><Icon name="upload" className="h-4 w-4" /> Kirim Karya</LinkButton>} />
        ) : (
          <>
            <div className="stagger-cascade grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((w: any) => (
                <Link
                  key={w.id}
                  to={`/mading/karya/${w.slug}`}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
                >
                  <div className="relative h-44 overflow-hidden bg-gradient-to-br from-softblue to-white">
                    {isImage(w.file_url) ? (
                      <img src={w.file_url} alt={w.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center px-6 text-academic">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm"><Icon name={catIcon(w.work_categories?.slug)} className="h-6 w-6 opacity-80" /></span>
                        <p className="mt-3 text-center text-[12px] font-medium leading-snug text-slate-500">{stripHtml(w.description, 70)}</p>
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <Badge tone={catTone(w.work_categories?.slug)} className="bg-white/95" dot>{w.work_categories?.name || 'Karya'}</Badge>
                      {w.is_featured && <Badge tone="gold" className="bg-white/95"><Icon name="star" className="h-3 w-3" /> Pilihan</Badge>}
                    </div>
                    {w.file_url && !isImage(w.file_url) && (
                      <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-navy/85 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">PDF</span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={w.author_name} size="sm" className="h-8 w-8 rounded-lg text-[10px]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold leading-tight text-navy">{w.author_name}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted"><Icon name="graduation-cap" className="h-3 w-3" /> Kelas {w.author_class}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">{fmtDate(w.published_at)}</span>
                    </div>
                    <h2 className="mt-3 line-clamp-2 text-[16.5px] font-bold leading-snug text-navy group-hover:text-academic">{w.title}</h2>
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{w.description}</p>
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[13px] font-semibold text-academic">Baca karya <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
                  </div>
                </Link>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Total {data?.count || 0} karya terbit</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}
      </section>
    </>
  );
}

export function MadingSubmit() {
  const toast = useToast();
  const cats = useFetch<any>('/api/content?resource=work_categories');
  const [form, setForm] = useState({ title: '', category_id: '', description: '', content: '', author_name: '', author_class: '', allow_publish: false, agree: false });
  const [filePath, setFilePath] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!form.category_id && cats.data?.data?.length) setForm((f) => ({ ...f, category_id: String(cats.data.data[0].id) }));
  }, [cats.data, form.category_id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.title.trim().length < 3) errs.title = 'Judul minimal 3 karakter.';
    if (!form.category_id) errs.category_id = 'Kategori wajib dipilih.';
    if (form.description.trim().length < 20) errs.description = 'Deskripsi minimal 20 karakter.';
    if (!form.author_name.trim()) errs.author_name = 'Nama wajib diisi.';
    if (!form.author_class.trim()) errs.author_class = 'Kelas wajib diisi.';
    if (!form.allow_publish) errs.allow_publish = 'Izin publikasi diperlukan.';
    if (!form.agree) errs.agree = 'Anda harus menyetujui aturan karya.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      await post('/api/public-forms', { form: 'mading', ...form, category_id: Number(form.category_id), file_path: filePath });
      track('form_submit', { meta: { form: 'mading' } });
      setSent(true);
      setForm({ title: '', category_id: form.category_id, description: '', content: '', author_name: '', author_class: '', allow_publish: false, agree: false });
      setFilePath(null);
      toast.success('Karya terkirim dan menunggu moderasi.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim karya.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Seo title="Kirim Karya — Mading Digital SMP Negeri 1 Amlapura" description="Kirim puisi, cerpen, artikel, poster, fotografi, atau karya projek ke Mading Digital sekolah." />
      <PageHero title="Kirim Karya ke Mading" subtitle="Karya akan dimoderasi sebelum diterbitkan. Kontak pribadi dan foto siswa tanpa izin tidak akan ditampilkan." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Mading', to: '/mading' }, { label: 'Kirim Karya' }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <Card className="p-6 sm:p-8">
            {sent && <Notice tone="gold" className="mb-5">Karya Anda telah terkirim dan masuk antrean moderasi. Pantau halaman Mading untuk melihat karya yang telah diterbitkan.</Notice>}
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Judul karya" required error={errors.title} className="sm:col-span-2">
                  <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Judul karya" maxLength={160} />
                </Field>
                <Field label="Kategori" required error={errors.category_id}>
                  <Select value={form.category_id} onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}>
                    {(cats.data?.data || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
                <Field label="Kelas" required error={errors.author_class}>
                  <Input value={form.author_class} onChange={(e) => setForm((f) => ({ ...f, author_class: e.target.value }))} placeholder="Contoh: VIII B" maxLength={40} />
                </Field>
                <Field label="Nama penulis/kreator" required error={errors.author_name}>
                  <Input value={form.author_name} onChange={(e) => setForm((f) => ({ ...f, author_name: e.target.value }))} placeholder="Nama atau nama pena" maxLength={100} />
                </Field>
                <Field label="Lampiran karya (opsional)" hint="Gambar atau PDF maks 3 MB. Disimpan privat sampai karya disetujui.">
                  <div className="flex flex-wrap items-center gap-3">
                    <UploadButton folder="mading" scope="form" accept="image/*,application/pdf" label="Unggah Karya" onUploaded={(path) => setFilePath(path)} />
                    {filePath && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"><Icon name="check" className="h-3.5 w-3.5" /> Berkas siap</span>}
                  </div>
                </Field>
              </div>
              <Field label="Deskripsi singkat" required error={errors.description}>
                <Textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Jelaskan karya Anda dalam 1–3 kalimat" maxLength={1200} />
              </Field>
              <Field label="Isi karya (opsional, untuk puisi/cerpen/artikel)" hint="Teks akan ditampilkan sebagai isi karya. HTML dasar diizinkan.">
                <Textarea rows={8} value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} placeholder="Tulis isi karya di sini…" />
              </Field>
              <div className="space-y-2">
                <Checkbox checked={form.allow_publish} onChange={(v) => setForm((f) => ({ ...f, allow_publish: v }))} label="Saya memberikan izin kepada sekolah untuk mempublikasikan karya ini di website resmi sekolah." />
                {errors.allow_publish && <p className="text-xs font-medium text-danger">{errors.allow_publish}</p>}
                <Checkbox checked={form.agree} onChange={(v) => setForm((f) => ({ ...f, agree: v }))} label="Karya ini asli milik saya, tidak mengandung ujaran kebencian, perundungan, data pribadi orang lain, atau konten yang melanggar hukum." />
                {errors.agree && <p className="text-xs font-medium text-danger">{errors.agree}</p>}
              </div>
              <Button type="submit" size="lg" loading={sending}><Icon name="send" className="h-4 w-4" /> Kirim Karya</Button>
            </form>
          </Card>
          <aside className="space-y-5">
            <Card className="p-6">
              <h2 className="text-[15px] font-bold text-navy">Aturan Karya</h2>
              <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-slate-600">
                {['Karya asli dan belum pernah dipublikasikan di tempat lain.', 'Tidak memuat data pribadi (nomor telepon, alamat, akun media sosial).', 'Foto siswa lain hanya boleh diunggah dengan izin.', 'Moderator dapat meminta revisi atau menolak karya.', 'Karya yang diterbitkan dapat diarsipkan sewaktu-waktu.'].map((r) => (
                  <li key={r} className="flex items-start gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-academic" /> {r}</li>
                ))}
              </ul>
            </Card>
            <Card className="p-6">
              <h2 className="text-[15px] font-bold text-navy">Alur Moderasi</h2>
              <ol className="mt-3 space-y-2 text-[13px] text-slate-600">
                {['Karya masuk (Menunggu)', 'Moderator menelaah', 'Disetujui / Perlu Revisi / Ditolak', 'Terbit di Mading Digital', 'Arsip'].map((s, i) => (
                  <li key={s} className="flex items-center gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-softblue text-[11px] font-bold text-academic">{i + 1}</span>{s}</li>
                ))}
              </ol>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

export function WorkDetail() {
  const { slug } = useParams();
  const toast = useToast();
  const { data, loading, error } = useFetch<any>(slug ? `/api/content?resource=student_works&slug=${encodeURIComponent(slug)}` : null, [slug]);

  if (loading) {
    return <div className="container-school space-y-4 py-16"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-64 w-full rounded-3xl" /></div>;
  }
  if (error || !data?.data) {
    return (
      <div className="container-school py-20">
        <EmptyState icon="pen-tool" title="Karya tidak ditemukan" description="Karya yang Anda cari belum diterbitkan atau telah diarsipkan." action={<LinkButton to="/mading" size="sm">Semua karya</LinkButton>} />
      </div>
    );
  }
  const w = data.data;
  const related: any[] = data.related || [];
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const waText = `Lihat karya "${w.title}" oleh ${w.author_name} (${w.author_class}) di Mading Digital SMP Negeri 1 Amlapura: ${shareUrl}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Tautan karya disalin.');
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  };

  return (
    <>
      <Seo title={`${w.title} — Mading SMP Negeri 1 Amlapura`} description={w.description} type="article" />
      <PageHero title={w.title} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Mading', to: '/mading' }, { label: w.work_categories?.name || 'Karya' }]}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-white/70">
          <Badge tone="white" dot>{w.work_categories?.name || 'Karya'}</Badge>
          {w.is_featured && <Badge tone="gold"><Icon name="star" className="h-3 w-3" /> Karya Pilihan</Badge>}
          <span className="inline-flex items-center gap-1.5"><Icon name="user" className="h-4 w-4" /> {w.author_name} · {w.author_class}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4" /> {fmtDate(w.published_at)}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="eye" className="h-4 w-4" /> {w.views || 0} kali dibaca</span>
        </div>
      </PageHero>

      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <article>
            {/* Kartu identitas penulis: avatar huruf + nama + kelas + status moderasi */}
            <Card className="mb-6 flex flex-wrap items-center gap-4 p-4 sm:p-5">
              <Avatar name={w.author_name} size="md" className="h-11 w-11 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-bold text-navy">{w.author_name}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted">
                  <span className="inline-flex items-center gap-1"><Icon name="graduation-cap" className="h-3.5 w-3.5" /> Kelas {w.author_class}</span>
                  <span className="inline-flex items-center gap-1"><Icon name="calendar" className="h-3.5 w-3.5" /> Terbit {fmtDate(w.published_at)}</span>
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-700"><Icon name="shield-check" className="h-3.5 w-3.5" /> Telah dimoderasi</span>
            </Card>

            <Card className="p-6 sm:p-9">
              <p className="border-l-4 border-gold pl-4 text-[16px] font-medium leading-relaxed text-navy">{w.description}</p>
              {w.file_url && isImage(w.file_url) && (
                <img src={w.file_url} alt={w.title} className="mt-7 w-full rounded-2xl object-cover shadow-[var(--shadow-card)]" />
              )}
              {w.content && <RichText html={w.content} className="mt-7" />}
              {w.file_url && !isImage(w.file_url) && (
                <a href={w.file_url} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-softblue"><Icon name="file-text" className="h-4 w-4" /> Buka lampiran karya (PDF)</a>
              )}

              {/* Aksi berbagi: WA dengan pesan judul + tautan, dan salin tautan */}
              <div className="mt-9 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[12.5px] font-semibold text-muted">Sukai karyanya? Bagikan kepada teman dan keluarga:</p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => track('share', { method: 'whatsapp', content_type: 'mading' })}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 text-[13px] font-semibold text-white transition-transform hover:scale-[1.02]"
                    aria-label={`Bagikan karya ${w.title} melalui WhatsApp`}
                  >
                    <Icon name="whatsapp" className="h-4 w-4" /> Bagikan via WhatsApp
                  </a>
                  <button type="button" onClick={copyLink} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-[13px] font-semibold text-navy transition-colors hover:bg-softblue">
                    <Icon name="copy" className="h-4 w-4" /> Salin tautan
                  </button>
                </div>
              </div>
            </Card>

            {related.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-4 text-xl font-bold text-navy">Karya Lainnya</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  {related.map((r: any) => (
                    <Link key={r.id} to={`/mading/karya/${r.slug}`} className="group rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                      <Badge tone={catTone(r.work_categories?.slug)} dot>{r.work_categories?.name || 'Karya'}</Badge>
                      <p className="mt-2 line-clamp-2 text-[14px] font-bold leading-snug text-navy group-hover:text-academic">{r.title}</p>
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted"><span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-softblue text-[9px] font-bold text-academic">{String(r.author_name || '?').trim().charAt(0).toUpperCase()}</span> {r.author_name}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </article>

          <aside className="space-y-5">
            <Card className="bg-gradient-to-br from-navy to-royal p-5 text-white">
              <p className="text-sm font-bold">Punya karya sendiri?</p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">Kirim puisi, cerpen, poster, fotografi, atau karya projek Anda untuk dimoderasi.</p>
              <LinkButton to="/mading/kirim" variant="gold" size="sm" className="mt-4 w-full"><Icon name="upload" className="h-4 w-4" /> Kirim Karya</LinkButton>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-bold text-navy">Lihat juga</p>
              <div className="mt-3 flex flex-col gap-2">
                <LinkButton to="/mading" variant="soft" size="sm">Semua karya</LinkButton>
                <LinkButton to="/perpustakaan" variant="outline" size="sm">Perpustakaan</LinkButton>
              </div>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}
