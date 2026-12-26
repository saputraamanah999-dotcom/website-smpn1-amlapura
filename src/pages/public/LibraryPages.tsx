/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import CountUp from '../../components/CountUp';
import { Avatar, Badge, Breadcrumbs, Button, Card, Checkbox, EmptyState, ErrorState, Field, Input, LinkButton, Modal, Notice, PageHero, Pagination, SectionHeading, Select, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { post } from '../../lib/api';

function BookCover({ book, className }: { book: any; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center overflow-hidden bg-gradient-to-br from-navy via-royal to-academic text-white', className)}>
      {book.cover_url ? <img src={book.cover_url} alt={`Sampul ${book.title}`} className="h-full w-full object-cover" loading="lazy" /> : (
        <div className="px-3 text-center">
          <Icon name="book-open" className="mx-auto h-7 w-7 text-gold" />
          <p className="mt-2 line-clamp-3 text-[11.5px] font-bold leading-tight text-white/90">{book.title}</p>
        </div>
      )}
    </div>
  );
}

export function LibraryPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const debounced = useDebounced(search, 350);
  const [category, setCategory] = useState(params.get('category') || '');
  const [available, setAvailable] = useState(false);
  const digital = params.get('digital') === '1';
  const [page, setPage] = useState(1);
  const cats = useFetch<any>('/api/content?resource=book_categories');
  const statsRes = useFetch<any>('/api/content?resource=library_stats');
  const staffRes = useFetch<any>('/api/content?resource=teachers&category=tendik&limit=12');
  const q = `/api/content?resource=books&limit=12&page=${page}&search=${encodeURIComponent(debounced)}&category=${encodeURIComponent(category)}${available ? '&available=1' : ''}${digital ? '&digital=1' : ''}`;
  const { data, loading, error, reload } = useFetch<any>(q, [page, debounced, category, available, digital]);
  const stats = statsRes.data?.data || null;
  const librarians: any[] = (staffRes.data?.data || []).filter((t: any) => /pustaka/i.test(`${t.position || ''} ${t.subject || ''}`));

  useEffect(() => {
    const t = setTimeout(() => setPage(1), 0);
    return () => clearTimeout(t);
  }, [debounced, category, available, digital]);

  useEffect(() => {
    const next: Record<string, string> = {};
    if (debounced) next.search = debounced;
    if (category) next.category = category;
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, category, digital]);

  return (
    <>
      <Seo title="Perpustakaan — SMP Negeri 1 Amlapura" description="Katalog koleksi buku perpustakaan SMP Negeri 1 Amlapura. Telusuri judul, penulis, kategori, dan ketersediaan." />
      <section className="relative isolate overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 bg-[radial-gradient(800px_380px_at_88%_-10%,rgba(201,162,75,0.26),transparent_62%),linear-gradient(115deg,#0A1D36_0%,#12305A_46%,#1B4478_100%)]" aria-hidden="true" />
        <div className="hero-ornament pointer-events-none absolute inset-y-0 right-0 hidden w-[40%] opacity-70 sm:block" aria-hidden="true" />
        <div className="container-school relative py-10 sm:py-14">
          <div className="text-white/70"><Breadcrumbs items={[{ label: 'Beranda', to: '/' }, { label: 'Perpustakaan' }]} /></div>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-gold"><Icon name="library" className="h-3.5 w-3.5" /> Perpustakaan Digital &amp; Fisik</p>
          <h1 className="hero-title mt-3 text-balance font-bold leading-[1.08]">Perpustakaan SMP Negeri 1 Amlapura</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/80">Telusuri katalog koleksi buku, cek ketersediaan eksemplar, dan ajukan peminjaman langsung dari halaman buku — tanpa perlu login.</p>
          <form onSubmit={(e) => { e.preventDefault(); }} className="mt-5 flex max-w-xl flex-col gap-2 sm:flex-row" role="search">
            <div className="relative flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari judul, penulis, ISBN, atau penerbit…" className="h-12 border-white/20 bg-white/95 pl-10 text-ink" aria-label="Cari koleksi perpustakaan" />
            </div>
            <Button type="submit" variant="gold" size="lg" onClick={() => { const el = document.getElementById('katalog'); el?.scrollIntoView({ behavior: 'smooth' }); }}><Icon name="search" className="h-4 w-4" /> Cari Koleksi</Button>
          </form>
          <dl className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
            {[
              { label: 'Judul', value: stats?.titles },
              { label: 'Eksemplar', value: stats?.copies },
              { label: 'Tersedia', value: stats?.available },
              { label: 'Dipinjam', value: stats?.active_loans },
              { label: 'Anggota siswa', value: stats?.members },
            ].map((x) => (
              <div key={x.label} className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <dd className="font-display text-2xl font-bold leading-none text-white">{typeof x.value === 'number' ? <CountUp value={x.value} /> : '—'}</dd>
                <dt className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-white/60">{x.label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[11.5px] text-white/55">Statistik dihitung langsung dari database perpustakaan. Data koleksi resmi menunggu konfirmasi pustakawan.</p>
        </div>
      </section>

      <section className="container-school py-8 sm:py-12" id="katalog">
        <div className="mb-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name="activity" className="h-4 w-4 text-academic" /> Aktivitas Perpustakaan</h2>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { label: 'Sedang dipinjam', value: stats?.active_loans ?? '—', icon: 'book-user' },
                { label: 'Reservasi menunggu', value: stats?.reservations ?? '—', icon: 'clock' },
                { label: 'Eksemplar tersedia', value: stats?.available ?? '—', icon: 'library' },
              ].map((x) => (
                <div key={x.label} className="rounded-2xl bg-mist/70 px-3 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-academic shadow-sm"><Icon name={x.icon} className="h-4 w-4" /></span>
                  <p className="mt-2 text-xl font-bold text-navy">{x.value}</p>
                  <p className="text-[11.5px] leading-snug text-muted">{x.label}</p>
                </div>
              ))}
            </div>
          </Card>
          {librarians.length > 0 ? (
            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name="users" className="h-4 w-4 text-academic" /> Pengelola Perpustakaan</h2>
              <ul className="mt-4 space-y-2.5">
                {librarians.slice(0, 3).map((t: any) => (
                  <li key={t.id} className="flex items-center gap-3">
                    <Avatar name={t.full_name} src={t.photo_url} size="sm" />
                    <div className="min-w-0"><p className="truncate text-[13.5px] font-semibold text-navy">{t.full_name}</p><p className="truncate text-xs text-muted">{t.position || 'Pengelola perpustakaan'}</p></div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <Card className="flex items-center gap-3 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name="users" className="h-5 w-5" /></span>
              <p className="text-[13px] leading-relaxed text-muted">Data pengelola perpustakaan belum dipublikasikan. Admin dapat menambahkan nama pustakawan melalui menu Guru &amp; Tendik.</p>
            </Card>
          )}
        </div>
        {digital && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 text-[13px] text-slate-600">
            <Badge tone="blue">Koleksi digital</Badge>
            <span className="text-[12.5px]">Menampilkan buku yang memiliki berkas digital.</span>
            <Link to="/perpustakaan" className="ml-auto font-semibold text-academic hover:underline">Tampilkan semua buku</Link>
          </div>
        )}
        <Card className="mb-8 p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari judul, penulis, atau ISBN…" className="pl-10" aria-label="Cari buku" />
            </div>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter kategori">
              <option value="">Semua kategori</option>
              {(cats.data?.data || []).map((c: any) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </Select>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-2.5">
              <Checkbox checked={available} onChange={setAvailable} label="Hanya tersedia" />
            </div>
          </div>
        </Card>

        {loading ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (data?.data || []).length === 0 ? (
          <EmptyState icon="library" title="Buku tidak ditemukan" description={debounced || category ? 'Tidak ada buku yang cocok dengan filter Anda. Coba kata kunci lain.' : 'Katalog perpustakaan belum diisi. Pustakawan dapat menambahkan koleksi melalui Admin Control Center.'} action={(debounced || category || available) ? <Button size="sm" variant="outline" onClick={() => { setSearch(''); setCategory(''); setAvailable(false); }}>Reset filter</Button> : undefined} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {(data?.data || []).map((b: any) => (
                <Link key={b.id} to={`/perpustakaan/${b.id}`} className="group overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                  <BookCover book={b} className="h-48" />
                  <div className="p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {b.book_categories?.name && <Badge tone="blue">{b.book_categories.name}</Badge>}
                      {(b.available_copies ?? 0) > 0 ? <Badge tone="green">Tersedia</Badge> : <Badge tone="red">Habis</Badge>}
                    </div>
                    <h2 className="mt-2 line-clamp-2 text-[14.5px] font-bold leading-snug text-navy group-hover:text-academic">{b.title}</h2>
                    <p className="mt-1 line-clamp-1 text-xs text-muted">{b.author || 'Penulis belum diisi'}{b.year ? ` · ${b.year}` : ''}</p>
                    <p className="mt-2 text-[11.5px] font-semibold text-academic">{b.available_copies ?? 0} dari {b.total_copies ?? 0} eksemplar tersedia</p>
                  </div>
                </Link>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Menampilkan {data?.data?.length || 0} dari {data?.count || 0} judul</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}
      </section>

      <section id="panduan" className="bg-white py-12 sm:py-16">
        <div className="container-school">
          <SectionHeading eyebrow="Panduan" title="Cara Meminjam Buku" description="Alur peminjaman koleksi perpustakaan sekolah." />
          <div className="grid gap-5 md:grid-cols-3">
            {[
              { icon: 'search', title: '1. Telusuri Katalog', desc: 'Cari buku berdasarkan judul, penulis, kategori, atau ketersediaan eksemplar.' },
              { icon: 'book-user', title: '2. Isi Formulir Peminjaman', desc: 'Buka detail buku, klik "Ajukan Peminjaman", lalu isi nama, kelas, dan kontak — TANPA perlu login. Pustakawan akan menyiapkan buku dan menghubungi Anda.' },
              { icon: 'library', title: '3. Ambil & Kembalikan', desc: 'Ambil buku di perpustakaan sesuai jam layanan. Pustakawan mencatat peminjaman dan pengembalian.' },
            ].map((s) => (
              <Card key={s.title} className="p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name={s.icon} className="h-5 w-5" /></span>
                <h3 className="mt-4 text-[16px] font-bold text-navy">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.desc}</p>
              </Card>
            ))}
          </div>
          <Notice tone="gold" className="mt-6">Lama peminjaman, denda keterlambatan, dan aturan keanggotaan menunggu kebijakan resmi sekolah. Modul denda belum diaktifkan.</Notice>
        </div>
      </section>
    </>
  );
}

export function BookDetail() {
  const { id } = useParams();
  const { user, can } = useAuth();
  const toast = useToast();
  const { data, loading, error } = useFetch<any>(id ? `/api/content?resource=books&id=${encodeURIComponent(id)}` : null, [id]);
  const [busy, setBusy] = useState(false);
  const [reserved, setReserved] = useState(false);
  const [borrowOpen, setBorrowOpen] = useState(false);

  if (loading) {
    return <div className="container-school grid gap-8 py-16 lg:grid-cols-[320px_1fr]"><Skeleton className="h-96 rounded-3xl" /><div className="space-y-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-40 rounded-3xl" /></div></div>;
  }
  if (error || !data?.data) {
    return (
      <div className="container-school py-20">
        <EmptyState icon="library" title="Buku tidak ditemukan" description="Buku yang Anda cari tidak tersedia di katalog." action={<LinkButton to="/perpustakaan" size="sm">Kembali ke katalog</LinkButton>} />
      </div>
    );
  }
  const b = data.data;
  const related: any[] = data.related || [];
  const digital: any[] = data.digital || [];

  const reserve = async () => {
    setBusy(true);
    try {
      await post('/api/portal', { action: 'reservation:create', book_id: b.id });
      setReserved(true);
      toast.success('Reservasi berhasil diajukan. Pustakawan akan menindaklanjuti.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengajukan reservasi.');
    } finally {
      setBusy(false);
    }
  };

  const meta = [
    { label: 'Penulis', value: b.author }, { label: 'Penerbit', value: b.publisher }, { label: 'Tahun', value: b.year },
    { label: 'ISBN', value: b.isbn }, { label: 'Kategori', value: b.book_categories?.name }, { label: 'Bahasa', value: b.language },
    { label: 'Rak', value: b.shelf }, { label: 'Kode inventaris', value: b.inventory_code },
  ];

  return (
    <>
      <Seo title={`${b.title} — Perpustakaan SMP Negeri 1 Amlapura`} description={b.summary || `Katalog buku ${b.title}`} />
      <PageHero title={b.title} subtitle={b.author ? `Karya ${b.author}` : undefined} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Perpustakaan', to: '/perpustakaan' }, { label: b.title }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
          <div>
            <BookCover book={b} className="aspect-[3/4] w-full rounded-3xl shadow-[var(--shadow-lift)]" />
            <Card className="mt-5 p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-navy">Ketersediaan</span>
                {(b.available_copies ?? 0) > 0 ? <Badge tone="green" dot>Tersedia</Badge> : <Badge tone="red" dot>Habis</Badge>}
              </div>
              <p className="mt-2 text-3xl font-bold text-navy">{b.available_copies ?? 0}<span className="text-base font-semibold text-muted"> / {b.total_copies ?? 0}</span></p>
              <p className="text-xs text-muted">eksemplar tersedia</p>
              {!user || !can('portal.use') ? (
                /* PINJAM TANPA AKUN: wajib isi data diri dulu (permintaan
                   perpustakaan — bu Ibu pustakawan). Data masuk ke panel admin.
                   Berlaku juga untuk pengunjung login yang belum punya akses
                   portal, supaya tidak ada jalan buntu "harus login". */
                <Button className="mt-4 w-full" size="sm" onClick={() => setBorrowOpen(true)}>
                  <Icon name="book-user" className="h-4 w-4" /> Ajukan Peminjaman
                </Button>
              ) : (
                <Button className="mt-4 w-full" size="sm" onClick={reserve} loading={busy} disabled={reserved}>
                  <Icon name="book-user" className="h-4 w-4" /> {reserved ? 'Reservasi terkirim' : 'Ajukan Reservasi'}
                </Button>
              )}
              <p className="mt-3 text-[11.5px] leading-relaxed text-muted">Tanpa akun pun bisa: isi nama, kelas/status, dan kontak — pustakawan akan menghubungi saat buku siap diambil.</p>
            </Card>
            {digital.length > 0 && (
              <Card className="mt-5 p-5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name="book-open" className="h-4 w-4 text-academic" /> Baca Digital</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">Baca berkas digital yang disediakan perpustakaan sekolah.</p>
                <div className="mt-3 flex flex-col gap-2">
                  {digital.map((d: any) => (
                    <a key={d.id} href={d.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-[14px] font-semibold text-white transition-colors hover:bg-royal">
                      <Icon name="book-open" className="h-4 w-4" /> {d.label || 'Baca digital'}
                    </a>
                  ))}
                </div>
              </Card>
            )}
          </div>

          <div>
            <Card className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                {b.book_categories?.name && <Badge tone="blue">{b.book_categories.name}</Badge>}
                {b.language && <Badge tone="slate">{b.language}</Badge>}
              </div>
              <h1 className="mt-3 text-2xl font-bold leading-tight text-navy sm:text-3xl">{b.title}</h1>
              <p className="mt-1.5 text-[15px] text-muted">{b.author || 'Penulis belum diisi'}{b.publisher ? ` · ${b.publisher}` : ''}{b.year ? ` · ${b.year}` : ''}</p>
              <div className="mt-5 border-t border-line pt-5">
                <h2 className="text-[13px] font-bold uppercase tracking-wider text-academic">Ringkasan</h2>
                <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{b.summary || 'Ringkasan buku belum tersedia.'}</p>
              </div>
              <dl className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
                {meta.map((m) => (
                  <div key={m.label} className="rounded-2xl bg-mist/60 px-4 py-3">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{m.label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-navy">{m.value || '—'}</dd>
                  </div>
                ))}
              </dl>
            </Card>

            {related.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-4 text-xl font-bold text-navy">Buku Terkait</h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {related.map((r: any) => (
                    <Link key={r.id} to={`/perpustakaan/${r.id}`} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5">
                      <BookCover book={r} className="h-32" />
                      <div className="p-3">
                        <p className="line-clamp-2 text-[13px] font-bold leading-snug text-navy group-hover:text-academic">{r.title}</p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-muted">{r.author}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Formulir peminjaman tanpa akun — data diri wajib sebelum pengajuan */}
      <BorrowModal open={borrowOpen} onClose={() => setBorrowOpen(false)} book={b} onDone={() => setReserved(true)} />
    </>
  );
}

/** Pengajuan peminjaman untuk pengunjung TANPA akun: isi data diri dulu. */
function BorrowModal({ open, onClose, book, onDone }: { open: boolean; onClose: () => void; book: any; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('siswa');
  const [className, setClassName] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!name.trim() || name.trim().length < 2) return toast.error('Nama peminjam wajib diisi (minimal 2 karakter).');
    if (kind === 'siswa' && !className.trim()) return toast.error('Kelas wajib diisi untuk pelajar.');
    if (!contact.trim() || contact.trim().length < 6) return toast.error('Nomor WhatsApp atau email wajib diisi agar pustakawan dapat menghubungi Anda.');
    setBusy(true);
    try {
      await post('/api/public-forms', { form: 'library-request', book_id: book.id, borrower_name: name.trim(), borrower_kind: kind, borrower_class: className.trim(), borrower_contact: contact.trim(), notes: notes.trim() }, { auth: false });
      setDone(true);
      onDone();
      toast.success('Pengajuan peminjaman terkirim. Pustakawan akan menghubungi Anda.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengirim pengajuan.');
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    onClose();
    if (done) { setName(''); setClassName(''); setContact(''); setNotes(''); setDone(false); }
  };

  return (
    <Modal open={open} onClose={close} title="Ajukan Peminjaman Buku" description={done ? undefined : `Isi data diri terlebih dahulu untuk buku “${book?.title || ''}”.`}>
      {done ? (
        <div className="py-2 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" className="h-7 w-7" /></span>
          <p className="mt-4 text-[15px] font-bold text-navy">Pengajuan terkirim!</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-muted">Pustakawan menerima notifikasi pengajuan Anda. Buku akan disiapkan dan Anda dihubungi lewat kontak yang diisi. Status pengajuan dapat ditanyakan langsung ke perpustakaan.</p>
          <Button variant="outline" size="sm" className="mt-5" onClick={close}>Tutup</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Nama lengkap" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Putu Ayu Wulandari" />
          </Field>
          <Field label="Status peminjam" required>
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="siswa">Siswa</option>
              <option value="guru">Guru / Tenaga Pendidikan</option>
              <option value="umum">Umum (bukan warga sekolah)</option>
            </Select>
          </Field>
          {kind === 'siswa' && (
            <Field label="Kelas" required hint="Contoh: VII-A, VIII-C, IX-B">
              <Input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Contoh: VII-A" />
            </Field>
          )}
          <Field label="Nomor WhatsApp / Email" required hint="Dipakai pustakawan untuk menghubungi Anda saat buku siap.">
            <Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contoh: 0812xxxxxxx" />
          </Field>
          <Field label="Catatan (opsional)">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Contoh: butuh untuk tugas PPKn, ambil hari Kamis" />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={close}>Batal</Button>
            <Button size="sm" onClick={submit} loading={busy}><Icon name="send" className="h-4 w-4" /> Kirim Pengajuan</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
