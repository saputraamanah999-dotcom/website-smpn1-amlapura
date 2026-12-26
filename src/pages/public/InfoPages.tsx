/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import BrandIcon from '../../components/BrandIcon';
import RichText from '../../components/RichText';
import { Accordion, Badge, Button, Card, EmptyState, ErrorState, Field, Input, LinkButton, Modal, Notice, PageHero, Pagination, SectionHeading, Select, Skeleton, Textarea, cn, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { fmtDate, statusLabel, statusTone } from '../../lib/format';
import { get, post } from '../../lib/api';
import { track } from '../../lib/analytics';

const INFO_CARDS = [
  { to: '/informasi/pengumuman', icon: 'megaphone', title: 'Pengumuman', desc: 'Pengumuman resmi sekolah: akademik, kegiatan, ujian, layanan, dan keadaan darurat.' },
  { to: '/informasi/pengaduan', icon: 'message-square-warning', title: 'Pengaduan', desc: 'Sampaikan pengaduan atau saran dan pantau status penanganannya dengan nomor tiket.' },
  { to: '/informasi/layanan', icon: 'concierge-bell', title: 'Pelayanan', desc: 'Katalog layanan sekolah: persyaratan, alur, waktu, dan kontak petugas.' },
  { to: '/informasi/faq', icon: 'help-circle', title: 'FAQ', desc: 'Pertanyaan yang sering diajukan seputar layanan dan website sekolah.' },
  { to: '/informasi/buku-tamu', icon: 'book-user', title: 'Buku Tamu', desc: 'Tinggalkan pesan dan kesan untuk sekolah. Pesan tampil setelah moderasi.' },
  { to: '/informasi/ppid', icon: 'file-search', title: 'PPID', desc: 'Informasi publik dan permohonan informasi sesuai ketentuan PPID.' },
  { to: '/informasi/download', icon: 'download', title: 'Download Center', desc: 'Dokumen, formulir, dan berkas publik yang dapat diunduh.' },
  { to: '/informasi/tautan', icon: 'link', title: 'Tautan Penting', desc: 'Tautan resmi ke layanan pemerintah dan program nasional.' },
  { to: '/informasi/live', icon: 'radio', title: 'Live Streaming', desc: 'Jadwal dan arsip siaran langsung kegiatan sekolah.' },
  { to: '/spmb', icon: 'clipboard-list', title: 'SPMB / PPDB', desc: 'Informasi penerimaan murid baru, formulir pendaftaran, dan pelacakan status.' },
  { to: '/kalender', icon: 'calendar-days', title: 'Kalender Akademik', desc: 'Agenda kegiatan sekolah per bulan dalam tampilan kalender.' },
  { to: '/barang-hilang', icon: 'package-open', title: 'Barang Hilang', desc: 'Papan informasi barang hilang dan ditemukan di lingkungan sekolah.' },
  { to: '/alumni', icon: 'user-round', title: 'Alumni', desc: 'Profil alumni dan kelanjutan pendidikan lulusan sekolah.' },
];

export function InfoHub() {
  return (
    <>
      <Seo title="Informasi & Layanan — SMP Negeri 1 Amlapura" description="Pusat informasi dan layanan publik SMP Negeri 1 Amlapura: pengumuman, pengaduan, PPID, layanan, FAQ, buku tamu, download, dan SPMB." />
      <PageHero title="Informasi & Layanan" subtitle="Pusat layanan informasi publik sekolah. Semua layanan di bawah ini dapat digunakan langsung." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi' }]} image="/images/library.jpg" />
      <section className="container-school py-12 sm:py-16">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {INFO_CARDS.map((c) => (
            <Link key={c.to} to={c.to} className="group rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-academic/30 hover:shadow-[var(--shadow-lift)]">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-softblue text-academic transition-colors group-hover:bg-navy group-hover:text-gold"><Icon name={c.icon} className="h-5 w-5" /></span>
              <h2 className="mt-4 text-[17px] font-bold text-navy">{c.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{c.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic">Buka layanan <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

export function Announcements() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [params] = useSearchParams();
  const category = params.get('kategori') || '';
  const categoryLabel = category === 'kelulusan' ? 'Kelulusan' : category === 'spmb' ? 'SPMB / PPDB' : category;
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=announcements&all=1&limit=8&page=${page}&search=${encodeURIComponent(debounced)}&category=${encodeURIComponent(category)}`, [page, debounced, category]);

  return (
    <>
      <Seo title="Pengumuman — SMP Negeri 1 Amlapura" description="Arsip pengumuman resmi SMP Negeri 1 Amlapura." />
      <PageHero title="Pengumuman" subtitle="Arsip pengumuman resmi sekolah. Pengumuman terbaru juga tampil pada banner dan portal warga sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Pengumuman' }]} />
      <section className="container-school py-10 sm:py-14">
        {category && (
          <div className="mx-auto mb-4 flex max-w-xl flex-wrap items-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 text-[13px] text-slate-600">
            <Badge tone="blue">Kategori: {categoryLabel}</Badge>
            <Link to="/informasi/pengumuman" className="ml-auto font-semibold text-academic hover:underline">Semua pengumuman</Link>
          </div>
        )}
        <div className="relative mx-auto mb-8 max-w-xl">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari pengumuman…" className="pl-10" aria-label="Cari pengumuman" />
        </div>
        {loading ? (
          <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (data?.data || []).length === 0 ? (
          <EmptyState icon="megaphone" title="Belum ada pengumuman" description={debounced ? 'Tidak ada pengumuman yang cocok dengan pencarian Anda.' : 'Pengumuman resmi sekolah akan tampil di sini.'} />
        ) : (
          <>
            <div className="space-y-4">
              {(data?.data || []).map((a: any) => (
                <Card key={a.id} className="p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.priority === 'urgent' && <Badge tone="red">Penting</Badge>}
                    {a.priority === 'high' && <Badge tone="amber">Prioritas</Badge>}
                    <Badge tone="blue">{a.category || 'umum'}</Badge>
                    {a.is_banner && <Badge tone="gold">Banner aktif</Badge>}
                    <span className="text-xs text-muted">{fmtDate(a.created_at)}</span>
                  </div>
                  <h2 className="mt-3 text-xl font-bold leading-snug text-navy">{a.title}</h2>
                  <RichText html={a.body} className="prose-sm mt-2" />
                  {a.cta_url && <LinkButton to={a.cta_url} size="sm" variant="soft" className="mt-4">{a.cta_label || 'Selengkapnya'} <Icon name="arrow-right" className="h-4 w-4" /></LinkButton>}
                </Card>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Total {data?.count || 0} pengumuman</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}
      </section>
    </>
  );
}

function LetterRequestPanel() {
  const toast = useToast();
  const [form, setForm] = useState({ applicant_name: '', contact: '', letter_type: 'Surat Keterangan Aktif Siswa', purpose: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const LETTER_TYPES = ['Surat Keterangan Aktif Siswa', 'Surat Keterangan Lulus', 'Surat Keterangan Pindah', 'Surat Pengantar', 'Legalisir Dokumen', 'Lainnya'];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.applicant_name.trim()) errs.applicant_name = 'Nama wajib diisi.';
    if (!form.contact.trim()) errs.contact = 'Kontak wajib diisi.';
    if (form.purpose.trim().length < 5) errs.purpose = 'Keperluan minimal 5 karakter.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await post<any>('/api/public-forms', { form: 'letter-request', ...form });
      setCode(res.request_code);
      setTrackCode(res.request_code);
      track('form_submit', { meta: { form: 'letter-request' } });
      toast.success('Pengajuan surat terkirim.');
      setForm((f) => ({ ...f, purpose: '' }));
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pengajuan surat.');
    } finally {
      setBusy(false);
    }
  };

  const doTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trackCode.trim().length < 4) return;
    setTracking(true);
    setTrackError(null);
    setTrackResult(null);
    try {
      const res = await get<any>(`/api/public-forms?type=letter&code=${encodeURIComponent(trackCode.trim().toUpperCase())}`);
      setTrackResult(res.data);
    } catch (err: any) {
      setTrackError(err?.message || 'Kode pengajuan tidak ditemukan.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_380px]">
      <Card className="p-6 sm:p-8">
        <SectionHeading eyebrow="Surat Online" title="Pengajuan Surat & Keterangan" description="Ajukan permohonan surat secara online. Anda akan menerima kode pengajuan untuk memantau status dan mengunduh hasil bila sudah siap." />
        {code && (
          <Notice tone="gold" className="mb-4">
            <p className="font-semibold">Kode pengajuan surat Anda:</p>
            <p className="mt-1 font-mono text-lg font-bold tracking-wider text-navy">{code}</p>
            <p className="mt-1">Simpan kode ini untuk melacak status pengajuan.</p>
          </Notice>
        )}
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Nama pemohon" required error={errors.applicant_name}><Input value={form.applicant_name} onChange={(e) => setForm((f) => ({ ...f, applicant_name: e.target.value }))} placeholder="Nama lengkap" /></Field>
          <Field label="Kontak (email / WhatsApp)" required error={errors.contact}><Input value={form.contact} onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))} placeholder="email@contoh.com atau 08xx" /></Field>
          <Field label="Jenis surat" required className="sm:col-span-2">
            <Select value={form.letter_type} onChange={(e) => setForm((f) => ({ ...f, letter_type: e.target.value }))}>{LETTER_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}</Select>
          </Field>
          <Field label="Keperluan" required error={errors.purpose} className="sm:col-span-2"><Textarea rows={3} value={form.purpose} onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))} placeholder="Jelaskan keperluan surat" /></Field>
          <div className="sm:col-span-2"><Button type="submit" loading={busy}><Icon name="send" className="h-4 w-4" /> Kirim Pengajuan Surat</Button></div>
        </form>
      </Card>
      <Card className="p-6">
        <h3 className="text-[15px] font-bold text-navy">Lacak Pengajuan Surat</h3>
        <form onSubmit={doTrack} className="mt-3 flex gap-2">
          <Input value={trackCode} onChange={(e) => setTrackCode(e.target.value.toUpperCase())} placeholder="SRT-XXXX-2026-XXXX" aria-label="Kode pengajuan surat" />
          <Button type="submit" variant="outline" loading={tracking}>Lacak</Button>
        </form>
        {trackError && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{trackError}</p>}
        {trackResult && (
          <div className="mt-4 space-y-2 rounded-2xl border border-line bg-mist/60 p-4 text-sm">
            <div className="flex items-center justify-between"><span className="text-xs text-muted">Status</span><Badge tone={statusTone(trackResult.status)} dot>{statusLabel(trackResult.status)}</Badge></div>
            <p className="font-semibold text-navy">{trackResult.letter_type}</p>
            <p className="text-xs text-muted">Diajukan {fmtDate(trackResult.created_at, true)}</p>
            {trackResult.notes && <div className="rounded-xl bg-white p-3 text-[13px] leading-relaxed text-slate-700"><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Catatan petugas</p>{trackResult.notes}</div>}
            {trackResult.result_url && <a href={trackResult.result_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline"><Icon name="download" className="h-4 w-4" /> Unduh surat</a>}
          </div>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted">Persyaratan, waktu penyelesaian, dan biaya resmi mengikuti kebijakan sekolah yang sedang dikonfirmasi.</p>
      </Card>
    </div>
  );
}

export function Services() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch<any>('/api/content?resource=services');
  /* --- Pengajuan layanan yang BERFUNGSI: formulir nyata tersimpan di server,
         menghasilkan kode pelacakan, dan memunculkan notifikasi untuk admin. --- */
  const [applyService, setApplyService] = useState<any>(null);
  const [applyForm, setApplyForm] = useState({ applicant_name: '', contact: '', purpose: '', consent: false });
  const [applyErrors, setApplyErrors] = useState<Record<string, string>>({});
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyCode, setApplyCode] = useState<string | null>(null);

  const openApply = (s: any) => {
    setApplyService(s);
    setApplyCode(null);
    setApplyErrors({});
    setApplyForm({ applicant_name: '', contact: '', purpose: '', consent: false });
  };

  const submitApply = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (applyForm.applicant_name.trim().length < 2) errs.applicant_name = 'Nama minimal 2 karakter.';
    if (applyForm.contact.trim().length < 6) errs.contact = 'Nomor WhatsApp atau email wajib diisi agar petugas dapat menghubungi Anda.';
    if (applyForm.purpose.trim().length < 5) errs.purpose = 'Uraian keperluan minimal 5 karakter.';
    if (!applyForm.consent) errs.consent = 'Persetujuan pemrosesan data diperlukan.';
    setApplyErrors(errs);
    if (Object.keys(errs).length) return;
    setApplyBusy(true);
    try {
      const res = await post<any>('/api/public-forms', {
        form: 'letter-request',
        applicant_name: applyForm.applicant_name,
        contact: applyForm.contact,
        letter_type: `Layanan: ${applyService?.name || 'Umum'}`,
        purpose: applyForm.purpose,
      });
      setApplyCode(res.request_code);
      track('form_submit', { meta: { form: 'service-request' } });
      toast.success('Permohonan terkirim ke petugas sekolah.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim permohonan. Coba lagi.');
    } finally {
      setApplyBusy(false);
    }
  };

  return (
    <>
      <Seo title="Pelayanan — SMP Negeri 1 Amlapura" description="Katalog layanan sekolah: persyaratan, alur, waktu, biaya, dan kontak petugas. Ajukan permohonan langsung dari halaman ini." />
      <PageHero title="Katalog Pelayanan" subtitle="Layanan administrasi dan informasi untuk peserta didik, orang tua, dan masyarakat — lengkap dengan pengajuan online dan kode pelacakan." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Pelayanan' }]} />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (data?.data || []).length === 0 ? (
          <EmptyState icon="concierge-bell" title="Belum ada layanan" description="Katalog layanan akan tampil setelah diisi admin sekolah." />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {(data?.data || []).map((s: any) => (
              <Card key={s.id} className="p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name={s.icon || 'concierge-bell'} className="h-5 w-5" /></span>
                  <div>
                    <h2 className="text-[18px] font-bold leading-snug text-navy">{s.name}</h2>
                    <RichText html={s.description} className="prose-sm mt-1" />
                  </div>
                </div>
                <dl className="mt-5 space-y-2.5 text-sm">
                  {[
                    { icon: 'list', label: 'Persyaratan', value: s.requirements },
                    { icon: 'arrow-right', label: 'Alur', value: s.flow },
                    { icon: 'clock', label: 'Waktu', value: s.duration },
                    { icon: 'tag', label: 'Biaya', value: s.cost },
                    { icon: 'phone', label: 'Kontak', value: s.contact },
                  ].filter((x) => x.value).map((x) => (
                    <div key={x.label} className="flex gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                      <Icon name={x.icon} className="mt-0.5 h-4 w-4 shrink-0 text-academic" />
                      <div><dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{x.label}</dt><dd className="mt-0.5 leading-relaxed text-slate-700">{x.value}</dd></div>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" onClick={() => openApply(s)}><Icon name="send" className="h-4 w-4" /> Ajukan Permohonan Online</Button>
                  <LinkButton to="/informasi/faq" size="sm" variant="outline">Lihat FAQ</LinkButton>
                </div>
              </Card>
            ))}
          </div>
        )}
        <LetterRequestPanel />
      </section>

      {/* Modal pengajuan layanan — pengajuan NYATA: tersimpan, diberi kode
          pelacakan, dan memunculkan notifikasi ke petugas/admin. */}
      <Modal open={!!applyService} onClose={() => setApplyService(null)} title={`Ajukan: ${applyService?.name || ''}`} description="Isi data berikut. Permohonan masuk langsung ke petugas sekolah dan dapat dilacak dengan kode."
        footer={null}>
        {applyCode ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"><Icon name="check" className="h-7 w-7" /></span>
            <p className="text-[15px] font-bold text-navy">Permohonan berhasil dikirim!</p>
            <div className="rounded-2xl border border-line bg-tint px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Kode pelacakan</p>
              <p className="mt-1 break-all font-mono text-xl font-bold tracking-wider text-navy">{applyCode}</p>
            </div>
            <p className="text-[13px] leading-relaxed text-muted">Simpan kode ini. Pantau status melalui kolom <b>Lacak Pengajuan Surat/Layanan</b> di bagian bawah halaman ini.</p>
            <Button className="w-full" onClick={() => setApplyService(null)}>Selesai</Button>
          </div>
        ) : (
          <form onSubmit={submitApply} className="space-y-4">
            <Field label="Nama lengkap" required error={applyErrors.applicant_name}>
              <Input value={applyForm.applicant_name} onChange={(e) => setApplyForm((f) => ({ ...f, applicant_name: e.target.value }))} placeholder="Contoh: I Made Surya" maxLength={120} />
            </Field>
            <Field label="Kontak (WhatsApp / email)" required error={applyErrors.contact}>
              <Input value={applyForm.contact} onChange={(e) => setApplyForm((f) => ({ ...f, contact: e.target.value }))} placeholder="Contoh: 0812-3456-7890 atau nama@email.com" maxLength={120} />
            </Field>
            <Field label="Uraian keperluan" required error={applyErrors.purpose} hint="Jelaskan singkat apa yang dimohonkan dan kondisi Anda.">
              <Textarea rows={3} value={applyForm.purpose} onChange={(e) => setApplyForm((f) => ({ ...f, purpose: e.target.value }))} placeholder="Contoh: Saya orang tua siswa kelas 8B memohon surat keterangan aktif untuk keperluan administrasi. Terima kasih." maxLength={600} />
            </Field>
            <label className={cn('flex items-start gap-3 rounded-2xl border p-3.5', applyErrors.consent ? 'border-danger/50 bg-danger/5' : 'border-line bg-mist/40')}>
              <input type="checkbox" checked={applyForm.consent} onChange={(e) => setApplyForm((f) => ({ ...f, consent: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[#3BA7E0]" aria-label="Persetujuan pemrosesan data" />
              <span className="text-[12.5px] leading-relaxed text-muted">Saya setuju data di atas diproses petugas sekolah untuk menindak permohonan ini, sesuai <Link className="font-semibold text-academic underline" to="/kebijakan-privasi">Kebijakan Privasi</Link>.</span>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setApplyService(null)}>Batal</Button>
              <Button type="submit" loading={applyBusy}><Icon name="send" className="h-4 w-4" /> Kirim Permohonan</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}

export function Faq() {
  const { data, loading, error, reload } = useFetch<any>('/api/content?resource=faqs');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const all: any[] = data?.data || [];
  const cats = useMemo(() => [...new Set(all.map((f) => f.category).filter(Boolean))], [all]);
  const filtered = all.filter((f) => (!cat || f.category === cat) && (!q || `${f.question} ${f.answer}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <Seo title="FAQ — SMP Negeri 1 Amlapura" description="Pertanyaan yang sering diajukan seputar layanan dan website SMP Negeri 1 Amlapura." />
      <PageHero title="Pertanyaan Umum (FAQ)" subtitle="Jawaban atas pertanyaan yang sering diajukan." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'FAQ' }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari pertanyaan…" className="pl-10" aria-label="Cari FAQ" />
            </div>
            <Select value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-52" aria-label="Filter kategori">
              <option value="">Semua kategori</option>
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : filtered.length === 0 ? (
            <EmptyState icon="help-circle" title="Tidak ada FAQ yang cocok" description="Coba kata kunci lain atau kirim pertanyaan Anda melalui halaman Kontak." action={<LinkButton to="/kontak" size="sm">Kirim Pertanyaan</LinkButton>} />
          ) : (
            <Accordion items={filtered.map((f) => ({ id: f.id, q: f.question, a: f.answer }))} />
          )}
          <Card className="mt-8 flex flex-col items-start justify-between gap-4 bg-gradient-to-br from-navy to-royal p-6 text-white sm:flex-row sm:items-center">
            <div>
              <p className="font-bold">Belum menemukan jawaban?</p>
              <p className="mt-1 text-sm text-white/70">Tim layanan sekolah siap membantu melalui kanal resmi.</p>
            </div>
            <LinkButton to="/kontak" variant="gold" size="sm">Hubungi Kami</LinkButton>
          </Card>
        </div>
      </section>
    </>
  );
}

export function Links() {
  const { data, loading, error, reload } = useFetch<any>('/api/content?resource=links');
  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    (data?.data || []).forEach((l: any) => { (map[l.category || 'Umum'] ||= []).push(l); });
    return map;
  }, [data]);

  return (
    <>
      <Seo title="Tautan Penting — SMP Negeri 1 Amlapura" description="Tautan resmi ke layanan pemerintah dan program nasional." />
      <PageHero title="Tautan Penting" subtitle="Tautan terverifikasi ke layanan pemerintah, program nasional, dan sumber belajar resmi." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Tautan Penting' }]} />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : Object.keys(grouped).length === 0 ? (
          <EmptyState icon="link" title="Belum ada tautan" description="Tautan penting akan tampil setelah ditambahkan admin." />
        ) : (
          Object.entries(grouped).map(([category, list]) => (
            <div key={category} className="mb-10">
              <h2 className="mb-4 flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-academic"><span className="h-px w-5 bg-gold" /> {category}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((l) => (
                  <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-4 rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-academic/30">
                    {/* Logo merek asli berwarna bila tautan mengarah ke platform
                        sosial (YouTube, TikTok, Instagram, dsb.); ikon biasa untuk
                        tautan pemerintah/umum. */}
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-softblue transition-colors group-hover:bg-white">
                      <BrandIcon name={l.icon} url={l.url} className="h-5 w-5 text-academic" colored />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-bold leading-snug text-navy group-hover:text-academic">{l.label}</span>
                      <span className="mt-1 block truncate text-xs text-muted">{l.url}</span>
                      {l.checked_at && <span className="mt-1 block text-[11px] text-muted">Diperiksa: {fmtDate(l.checked_at)}</span>}
                    </span>
                    <Icon name="external-link" className="ml-auto h-4 w-4 shrink-0 text-slate-300 group-hover:text-academic" />
                  </a>
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}

export function Live() {
  const { data, loading, error, reload } = useFetch<any>('/api/content?resource=livestreams');
  const items: any[] = data?.data || [];
  return (
    <>
      <Seo title="Live Streaming — SMP Negeri 1 Amlapura" description="Jadwal dan arsip siaran langsung kegiatan SMP Negeri 1 Amlapura." />
      <PageHero title="Live Streaming" subtitle="Siaran langsung kegiatan sekolah melalui platform resmi." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Live Streaming' }]} />
      <section className="container-school py-10 sm:py-14">
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : items.length === 0 ? (
          <EmptyState icon="radio" title="Belum ada jadwal siaran langsung" description="Jadwal live streaming akan tampil setelah sekolah menetapkan platform resmi dan URL siaran. Kami tidak menampilkan status 'live' tanpa URL yang benar-benar aktif." />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {items.map((s) => (
              <Card key={s.id} className="overflow-hidden">
                {s.status === 'live' && s.embed_url && /^https:\/\//.test(s.embed_url) ? (
                  <div className="aspect-video w-full bg-navy">
                    <iframe src={s.embed_url} title={s.title} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
                  </div>
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center bg-gradient-to-br from-navy to-royal text-white/70">{s.poster_url ? <img src={s.poster_url} alt={s.title} className="h-full w-full object-cover opacity-70" /> : <Icon name="radio" className="h-12 w-12" />}</div>
                )}
                <div className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(s.status)} dot>{statusLabel(s.status)}</Badge>
                    <Badge tone="blue">{s.platform || 'Platform'}</Badge>
                    {s.scheduled_at && <span className="text-xs text-muted">{fmtDate(s.scheduled_at, true)}</span>}
                  </div>
                  <h2 className="mt-2.5 text-[17px] font-bold text-navy">{s.title}</h2>
                  <RichText html={s.description} className="prose-sm mt-1" />
                  {s.embed_url && s.status !== 'live' && <a href={s.embed_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline">Buka tautan siaran <Icon name="external-link" className="h-4 w-4" /></a>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function Downloads() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const { data, loading, error, reload } = useFetch<any>(`/api/content?resource=documents&limit=10&page=${page}&search=${encodeURIComponent(debounced)}`, [page, debounced]);
  const [busyId, setBusyId] = useState<number | null>(null);

  const download = async (d: any) => {
    setBusyId(d.id);
    try {
      await post('/api/content', { resource: 'document_download', id: d.id });
      track('file_download', { meta: { id: d.id, title: d.title } });
      window.open(d.file_url, '_blank', 'noopener');
      toast.success('Unduhan dimulai.');
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengunduh dokumen.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Seo title="Download Center — SMP Negeri 1 Amlapura" description="Dokumen, formulir, dan berkas publik SMP Negeri 1 Amlapura." />
      <PageHero title="Download Center" subtitle="Dokumen, formulir, dan berkas publik sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Download' }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="relative mx-auto mb-8 max-w-xl">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari dokumen…" className="pl-10" aria-label="Cari dokumen" />
        </div>
        {loading ? (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (data?.data || []).length === 0 ? (
          <EmptyState icon="download" title="Belum ada dokumen" description={debounced ? 'Tidak ada dokumen yang cocok dengan pencarian Anda.' : 'Dokumen dan formulir resmi akan tampil setelah diunggah admin sekolah.'} />
        ) : (
          <>
            <div className="space-y-3">
              {(data?.data || []).map((d: any) => (
                <Card key={d.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name="file-text" className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{d.category || 'Dokumen'}</Badge>
                      {d.file_type && <Badge tone="slate">{d.file_type}</Badge>}
                      {d.version && <Badge tone="gold">v{d.version}</Badge>}
                    </div>
                    <h2 className="mt-1.5 text-[16px] font-bold leading-snug text-navy">{d.title}</h2>
                    {d.description && <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{d.description}</p>}
                    <p className="mt-1 text-xs text-muted">{fmtDate(d.created_at)}{d.file_size ? ` · ${d.file_size}` : ''} · {d.download_count || 0} kali diunduh</p>
                  </div>
                  <Button size="sm" onClick={() => download(d)} loading={busyId === d.id} className="shrink-0"><Icon name="download" className="h-4 w-4" /> Unduh</Button>
                </Card>
              ))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="mt-6 text-xs text-muted">Total {data?.count || 0} dokumen</p>
              <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
            </div>
          </>
        )}
      </section>
    </>
  );
}

export function Ppid() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const list = useFetch<any>(`/api/content?resource=public_information&limit=8&page=${page}`, [page]);
  const [form, setForm] = useState({ applicant_name: '', contact: '', information_needed: '', purpose: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.applicant_name.trim()) errs.applicant_name = 'Nama wajib diisi.';
    if (!form.contact.trim()) errs.contact = 'Kontak wajib diisi.';
    if (form.information_needed.trim().length < 10) errs.information_needed = 'Uraian informasi minimal 10 karakter.';
    if (form.purpose.trim().length < 5) errs.purpose = 'Tujuan penggunaan minimal 5 karakter.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      const res = await post<any>('/api/public-forms', { form: 'info-request', ...form });
      setCode(res.request_code);
      track('form_submit', { meta: { form: 'info-request' } });
      setForm({ applicant_name: '', contact: '', information_needed: '', purpose: '' });
      toast.success('Permohonan informasi terkirim.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim permohonan.');
    } finally {
      setSending(false);
    }
  };

  const doTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trackCode.trim().length < 4) return;
    setTracking(true);
    setTrackError(null);
    setTrackResult(null);
    try {
      const res = await get<any>(`/api/public-forms?type=info&code=${encodeURIComponent(trackCode.trim())}`);
      setTrackResult(res.data);
    } catch (err: any) {
      setTrackError(err?.message || 'Permohonan tidak ditemukan.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <>
      <Seo title="PPID — Keterbukaan Informasi Publik — SMP Negeri 1 Amlapura" description="Informasi publik dan permohonan informasi PPID SMP Negeri 1 Amlapura." />
      <PageHero title="PPID — Keterbukaan Informasi Publik" subtitle="Daftar informasi publik dan layanan permohonan informasi sekolah." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'PPID' }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <SectionHeading eyebrow="Daftar Informasi" title="Informasi Publik" description="Informasi berkala, serta-merta, dan setiap saat yang dipublikasikan sekolah." />
            {list.loading ? (
              <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
            ) : list.error ? (
              <ErrorState message={list.error} onRetry={list.reload} />
            ) : (list.data?.data || []).length === 0 ? (
              <EmptyState icon="file-search" title="Belum ada informasi publik" description="Daftar informasi publik akan dimuat setelah dokumen resmi PPID sekolah tersedia." />
            ) : (
              <>
                <div className="space-y-3">
                  {(list.data?.data || []).map((p: any) => (
                    <Card key={p.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name="file-search" className="h-5 w-5" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><Badge tone="blue">{p.category || 'informasi'}</Badge>{p.year && <Badge tone="slate">{p.year}</Badge>}</div>
                        <h3 className="mt-1.5 text-[15.5px] font-bold text-navy">{p.title}</h3>
                        {p.description && <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{p.description}</p>}
                      </div>
                      {p.file_url && <a href={p.file_url} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold text-navy hover:bg-softblue"><Icon name="download" className="h-4 w-4" /> Unduh</a>}
                    </Card>
                  ))}
                </div>
                <Pagination page={page} pages={list.data?.pages || 1} onChange={setPage} />
              </>
            )}
          </div>

          <aside className="space-y-5">
            <Card className="p-6">
              <h2 className="text-lg font-bold text-navy">Formulir Permohonan Informasi</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">Permohonan akan ditindaklanjuti petugas PPID. Simpan kode permohonan untuk pelacakan.</p>
              {code && (
                <Notice tone="gold" className="mt-4">
                  <p className="font-semibold">Kode permohonan Anda:</p>
                  <p className="mt-1 font-mono text-base font-bold tracking-wider text-navy">{code}</p>
                  <p className="mt-1">Simpan kode ini untuk melacak status permohonan.</p>
                </Notice>
              )}
              <form onSubmit={submit} className="mt-4 space-y-3.5" noValidate>
                <Field label="Nama pemohon" required error={errors.applicant_name}>
                  <Input value={form.applicant_name} onChange={(e) => setForm((f) => ({ ...f, applicant_name: e.target.value }))} placeholder="Nama lengkap" />
                </Field>
                <Field label="Kontak (email / WhatsApp)" required error={errors.contact}>
                  <Input value={form.contact} onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))} placeholder="email@contoh.com atau 08xx" />
                </Field>
                <Field label="Informasi yang dibutuhkan" required error={errors.information_needed}>
                  <Textarea rows={3} value={form.information_needed} onChange={(e) => setForm((f) => ({ ...f, information_needed: e.target.value }))} placeholder="Jelaskan informasi yang Anda butuhkan" />
                </Field>
                <Field label="Tujuan penggunaan informasi" required error={errors.purpose}>
                  <Textarea rows={2} value={form.purpose} onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))} placeholder="Contoh: penelitian, tugas sekolah" />
                </Field>
                <Button type="submit" loading={sending} className="w-full"><Icon name="send" className="h-4 w-4" /> Kirim Permohonan</Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-bold text-navy">Lacak Permohonan</h2>
              <form onSubmit={doTrack} className="mt-3 flex gap-2">
                <Input value={trackCode} onChange={(e) => setTrackCode(e.target.value.toUpperCase())} placeholder="PPID-XXXX-XXXX" aria-label="Kode permohonan" />
                <Button type="submit" variant="outline" loading={tracking}>Lacak</Button>
              </form>
              {trackError && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{trackError}</p>}
              {trackResult && (
                <div className="mt-4 space-y-2 rounded-2xl border border-line bg-mist/60 p-4 text-sm">
                  <div className="flex items-center justify-between"><span className="text-xs text-muted">Status</span><Badge tone={statusTone(trackResult.status)} dot>{statusLabel(trackResult.status)}</Badge></div>
                  <p className="text-xs text-muted">Dikirim {fmtDate(trackResult.created_at, true)}</p>
                  {trackResult.response && <div className="rounded-xl bg-white p-3 text-[13px] leading-relaxed text-slate-700"><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Tanggapan petugas</p>{trackResult.response}</div>}
                </div>
              )}
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}
