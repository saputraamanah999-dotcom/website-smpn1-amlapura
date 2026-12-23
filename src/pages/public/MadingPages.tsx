import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import { Badge, Button, Card, Checkbox, EmptyState, ErrorState, Field, Input, LinkButton, Notice, PageHero, Pagination, SectionHeading, Select, Skeleton, Textarea, UploadButton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { fmtDate, stripHtml } from '../../lib/format';
import { post } from '../../lib/api';
import { track } from '../../lib/analytics';

function isImage(url?: string | null) {
  return !!url && /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url);
}

export function Mading() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const cats = useFetch<any>('/api/content?resource=work_categories');
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=student_works&limit=12&page=${page}&category=${encodeURIComponent(category)}`, [page, category]);

  return (
    <>
      <Seo title="Mading Digital — SMP Negeri 1 Amlapura" description="Galeri karya siswa SMP Negeri 1 Amlapura: artikel, puisi, cerpen, poster, fotografi, dan karya projek." />
      <PageHero title="Mading Digital" subtitle="Ruang karya siswa: artikel, puisi, cerpen, opini, poster, ilustrasi, fotografi, komik edukatif, dan karya projek." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Mading' }]}>
        <LinkButton to="/mading/kirim" variant="gold" size="md"><Icon name="upload" className="h-4 w-4" /> Kirim Karya</LinkButton>
      </PageHero>
      <section className="container-school py-10 sm:py-14">
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => { setCategory(''); setPage(1); }} className={cn('shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors', !category ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}>Semua Karya</button>
          {(cats.data?.data || []).map((c: any) => (
            <button key={c.id} type="button" onClick={() => { setCategory(c.slug); setPage(1); }} className={cn('shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors', category === c.slug ? 'border-navy bg-navy text-white' : 'border-line bg-white text-slate-600 hover:border-academic/40 hover:text-navy')}>{c.name}</button>
          ))}
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (data?.data || []).length === 0 ? (
          <EmptyState icon="pen-tool" title="Belum ada karya terbit" description={category ? 'Belum ada karya pada kategori ini.' : 'Karya siswa yang telah lolos moderasi akan tampil di sini. Jadilah yang pertama mengirim karya!'} action={<LinkButton to="/mading/kirim" size="sm" variant="primary"><Icon name="upload" className="h-4 w-4" /> Kirim Karya</LinkButton>} />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.data || []).map((w: any) => (
                <Link key={w.id} to={`/mading/karya/${w.slug}`} className="group overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                  <div className="relative h-44 overflow-hidden bg-gradient-to-br from-softblue to-white">
                    {isImage(w.file_url) ? <img src={w.file_url} alt={w.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" /> : (
                      <div className="flex h-full flex-col items-center justify-center text-academic">
                        <Icon name={w.work_categories?.slug === 'puisi' || w.work_categories?.slug === 'cerpen' ? 'quote' : 'pen-tool'} className="h-9 w-9 opacity-60" />
                        <p className="mt-2 px-6 text-center text-[12px] font-medium text-slate-500">{stripHtml(w.description, 70)}</p>
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge tone="navy" className="bg-white/90">{w.work_categories?.name || 'Karya'}</Badge>
                      {w.is_featured && <Badge tone="gold" className="bg-white/90">Pilihan</Badge>}
                    </div>
                  </div>
                  <div className="p-5">
                    <h2 className="line-clamp-2 text-[16.5px] font-bold leading-snug text-navy group-hover:text-academic">{w.title}</h2>
                    <p className="mt-1.5 text-xs text-muted">{w.author_name} · {w.author_class} · {fmtDate(w.published_at)}</p>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{w.description}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic">Baca karya <Icon name="arrow-right" className="h-4 w-4" /></span>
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

  return (
    <>
      <Seo title={`${w.title} — Mading SMP Negeri 1 Amlapura`} description={w.description} type="article" />
      <PageHero title={w.title} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Mading', to: '/mading' }, { label: w.work_categories?.name || 'Karya' }]}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-white/70">
          <Badge tone="white">{w.work_categories?.name || 'Karya'}</Badge>
          <span className="inline-flex items-center gap-1.5"><Icon name="user" className="h-4 w-4" /> {w.author_name} · {w.author_class}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4" /> {fmtDate(w.published_at)}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="eye" className="h-4 w-4" /> {w.views || 0} kali dibaca</span>
        </div>
      </PageHero>
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <article>
            <Card className="p-6 sm:p-9">
              <p className="border-l-4 border-gold pl-4 text-[15.5px] font-medium leading-relaxed text-navy">{w.description}</p>
              {w.file_url && isImage(w.file_url) && <img src={w.file_url} alt={w.title} className="mt-6 w-full rounded-2xl object-cover shadow-[var(--shadow-card)]" />}
              {w.content && <RichText html={w.content} className="mt-6" />}
              {w.file_url && !isImage(w.file_url) && (
                <a href={w.file_url} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-softblue"><Icon name="file-text" className="h-4 w-4" /> Buka lampiran karya</a>
              )}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted">
                <span>Karya oleh <strong className="text-navy">{w.author_name}</strong> ({w.author_class})</span>
                <span className="inline-flex items-center gap-1.5"><Icon name="shield-check" className="h-3.5 w-3.5" /> Telah dimoderasi</span>
              </div>
            </Card>
            {related.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-4 text-xl font-bold text-navy">Karya Lainnya</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  {related.map((r: any) => (
                    <Link key={r.id} to={`/mading/karya/${r.slug}`} className="group rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5">
                      <Badge tone="gold">{r.work_categories?.name || 'Karya'}</Badge>
                      <p className="mt-2 line-clamp-2 text-[14px] font-bold leading-snug text-navy group-hover:text-academic">{r.title}</p>
                      <p className="mt-1 text-xs text-muted">{r.author_name}</p>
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
