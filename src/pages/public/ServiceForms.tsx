import SchoolMap from '../../components/SchoolMap';
import SocialLinks from '../../components/SocialLinks';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import { Accordion, Badge, Button, Card, Checkbox, EmptyState, ErrorState, Field, Input, LinkButton, Notice, PageHero, Pagination, SectionHeading, Select, Skeleton, Textarea, UploadButton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useSite } from '../../contexts/SiteContext';
import { fmtDate, statusLabel, statusTone } from '../../lib/format';
import { get, post } from '../../lib/api';
import { track } from '../../lib/analytics';
import StarRatingInput from '../../components/StarRatingInput';

const COMPLAINT_CATEGORIES = ['Akademik', 'Kesiswaan', 'Sarana & Prasarana', 'Pelayanan Administrasi', 'Keamanan & Kenyamanan', 'Lainnya'];

export function Complaints() {
  const toast = useToast();
  const [form, setForm] = useState({ category: COMPLAINT_CATEGORIES[0], title: '', description: '', reporter_name: '', reporter_contact: '', is_anonymous: false, consent: false });
  const [attachment, setAttachment] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const [survey, setSurvey] = useState({ service_type: 'Pengaduan', rating: '5', comment: '' });
  const [surveyBusy, setSurveyBusy] = useState(false);
  const [surveyDone, setSurveyDone] = useState(false);

  const submitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSurveyBusy(true);
    try {
      await post('/api/public-forms', { form: 'survey', service_type: survey.service_type, ticket_code: trackCode || null, rating: Number(survey.rating), comment: survey.comment });
      setSurveyDone(true);
      setSurvey((sv) => ({ ...sv, comment: '' }));
      toast.success('Terima kasih atas penilaian Anda.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim survei.');
    } finally {
      setSurveyBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.title.trim().length < 5) errs.title = 'Judul minimal 5 karakter.';
    if (form.description.trim().length < 20) errs.description = 'Uraian minimal 20 karakter.';
    if (!form.is_anonymous && !form.reporter_name.trim()) errs.reporter_name = 'Nama wajib diisi, atau pilih mode anonim.';
    if (!form.is_anonymous && !form.reporter_contact.trim()) errs.reporter_contact = 'Kontak wajib diisi, atau pilih mode anonim.';
    if (!form.consent) errs.consent = 'Anda harus menyetujui pernyataan privasi.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      const res = await post<any>('/api/public-forms', { form: 'complaint', ...form, attachment_path: attachment });
      setTicket(res.ticket_code);
      setTrackCode(res.ticket_code);
      track('form_submit', { meta: { form: 'complaint' } });
      toast.success('Pengaduan berhasil dikirim.');
      setForm({ category: COMPLAINT_CATEGORIES[0], title: '', description: '', reporter_name: '', reporter_contact: '', is_anonymous: false, consent: false });
      setAttachment(null);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pengaduan.');
    } finally {
      setSending(false);
    }
  };

  const doTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trackCode.trim().length < 5) return;
    setTracking(true);
    setTrackError(null);
    setTrackResult(null);
    try {
      const res = await get<any>(`/api/public-forms?type=complaint&code=${encodeURIComponent(trackCode.trim().toUpperCase())}`);
      setTrackResult(res.data);
    } catch (err: any) {
      setTrackError(err?.message || 'Tiket tidak ditemukan.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <>
      <Seo title="Pengaduan & Saran — SMP Negeri 1 Amlapura" description="Sampaikan pengaduan atau saran kepada SMP Negeri 1 Amlapura dan pantau status penanganannya." />
      <PageHero title="Pengaduan & Saran" subtitle="Sampaikan pengaduan, saran, atau laporan Anda. Setiap pengaduan memperoleh nomor tiket unik dan tidak dipublikasikan." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Pengaduan' }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <Card className="p-6 sm:p-8">
            <SectionHeading eyebrow="Formulir" title="Kirim Pengaduan" description="Isi data berikut dengan jelas. Pengaduan Anda hanya dapat dibaca oleh petugas berwenang." />
            {ticket && (
              <Notice tone="gold" className="mb-5">
                <p className="font-semibold">Pengaduan terkirim. Nomor tiket Anda:</p>
                <p className="mt-1 font-mono text-lg font-bold tracking-wider text-navy">{ticket}</p>
                <p className="mt-1">Simpan nomor ini untuk melacak status penanganan pada panel Pelacakan Tiket.</p>
              </Notice>
            )}
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Kategori" required>
                <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                  {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Judul pengaduan" required error={errors.title}>
                <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Ringkasan singkat pengaduan" maxLength={160} />
              </Field>
              <Field label="Uraian" required error={errors.description} hint={`${form.description.length}/4000 karakter`}>
                <Textarea rows={5} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Jelaskan apa, di mana, kapan, dan siapa yang terlibat bila relevan." maxLength={4000} />
              </Field>
              <div className="rounded-2xl border border-line bg-mist/50 p-4">
                <Checkbox checked={form.is_anonymous} onChange={(v) => setForm((f) => ({ ...f, is_anonymous: v }))} label={<span><span className="font-semibold text-navy">Kirim sebagai anonim</span><span className="block text-xs text-muted">Identitas tidak diminta. Anda tetap menerima nomor tiket untuk pelacakan.</span></span>} />
              </div>
              {!form.is_anonymous && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama pelapor" required error={errors.reporter_name}>
                    <Input value={form.reporter_name} onChange={(e) => setForm((f) => ({ ...f, reporter_name: e.target.value }))} placeholder="Nama lengkap" />
                  </Field>
                  <Field label="Kontak (email / WhatsApp)" required error={errors.reporter_contact}>
                    <Input value={form.reporter_contact} onChange={(e) => setForm((f) => ({ ...f, reporter_contact: e.target.value }))} placeholder="email@contoh.com atau 08xx" />
                  </Field>
                </div>
              )}
              <Field label="Lampiran (opsional)" hint="Gambar atau PDF maksimal 3 MB. Berkas disimpan di penyimpanan privat.">
                <div className="flex flex-wrap items-center gap-3">
                  <UploadButton folder="pengaduan" scope="form" accept="image/*,application/pdf" label="Unggah Lampiran" onUploaded={(path) => setAttachment(path)} />
                  {attachment && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"><Icon name="check" className="h-3.5 w-3.5" /> Lampiran siap dikirim</span>}
                </div>
              </Field>
              <div>
                <Checkbox checked={form.consent} onChange={(v) => setForm((f) => ({ ...f, consent: v }))} label={<span>Data yang saya kirimkan benar dan boleh diproses sekolah untuk menindaklanjuti pengaduan ini sesuai <a href="/halaman/kebijakan-privasi" className="font-semibold text-academic underline">Kebijakan Privasi</a>.</span>} />
                {errors.consent && <p className="mt-1 text-xs font-medium text-danger">{errors.consent}</p>}
              </div>
              <Button type="submit" size="lg" loading={sending}><Icon name="send" className="h-4 w-4" /> Kirim Pengaduan</Button>
            </form>
          </Card>

          <aside className="space-y-5">
            <Card className="p-6">
              <h2 className="text-lg font-bold text-navy">Lacak Tiket</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">Masukkan nomor tiket untuk melihat status dan balasan petugas.</p>
              <form onSubmit={doTrack} className="mt-3 flex gap-2">
                <Input value={trackCode} onChange={(e) => setTrackCode(e.target.value.toUpperCase())} placeholder="ADU-XXXX-2026-XXXX" aria-label="Nomor tiket" />
                <Button type="submit" variant="outline" loading={tracking}>Lacak</Button>
              </form>
              {trackError && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{trackError}</p>}
              {trackResult && (
                <div className="mt-4 rounded-2xl border border-line bg-mist/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs font-semibold text-navy">{trackResult.ticket_code}</p>
                    <Badge tone={statusTone(trackResult.status)} dot>{statusLabel(trackResult.status)}</Badge>
                  </div>
                  <p className="mt-2 text-[14.5px] font-bold text-navy">{trackResult.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{trackResult.category} · dikirim {fmtDate(trackResult.created_at, true)}</p>
                  <ol className="mt-4 space-y-3 border-l-2 border-line pl-4">
                    {(trackResult.messages || []).map((m: any, i: number) => (
                      <li key={i} className="relative">
                        <span className={cn('absolute -left-[22px] top-1 h-3 w-3 rounded-full border-2 border-white', m.sender === 'petugas' ? 'bg-academic' : 'bg-gold')} />
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{m.sender === 'petugas' ? 'Petugas sekolah' : 'Pelapor'} · {fmtDate(m.created_at, true)}</p>
                        <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-700">{m.message}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </Card>
            <Card className="p-6">
              <h2 className="text-[15px] font-bold text-navy">Survei Kepuasan Layanan</h2>
              <p className="mt-1 text-[13px] text-muted">Bantu kami meningkatkan layanan. Penilaian bersifat anonim.</p>
              {surveyDone && <Notice tone="gold" className="mt-3">Terima kasih! Penilaian Anda sudah tercatat.</Notice>}
              <form onSubmit={submitSurvey} className="mt-3 space-y-3">
                <Field label="Layanan yang dinilai">
                  <Select value={survey.service_type} onChange={(e) => setSurvey((sv) => ({ ...sv, service_type: e.target.value }))}>
                    {['Pengaduan', 'Layanan administrasi', 'SPMB/PPDB', 'Perpustakaan', 'Website'].map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </Field>
                <Field label="Penilaian (tinggal pencet bintang)">
                  <StarRatingInput
                    value={(Number(survey.rating) || 5) as 1 | 2 | 3 | 4 | 5}
                    onChange={(r) => setSurvey((sv) => ({ ...sv, rating: String(r) }))}
                    size={36}
                    disabled={surveyBusy}
                  />
                </Field>
                <Field label="Komentar (opsional)"><Textarea rows={2} value={survey.comment} onChange={(e) => setSurvey((sv) => ({ ...sv, comment: e.target.value }))} maxLength={1000} /></Field>
                <Button type="submit" variant="outline" loading={surveyBusy} className="w-full">Kirim Penilaian</Button>
              </form>
            </Card>
            <Card className="p-6">
              <h2 className="text-[15px] font-bold text-navy">Alur Penanganan</h2>
              <ol className="mt-3 space-y-3 text-[13px] text-slate-600">
                {['Diterima — tiket dibuat otomatis', 'Diproses — petugas menelaah laporan', 'Menunggu Informasi — bila perlu klarifikasi', 'Selesai — tanggapan disampaikan', 'Ditutup — arsip'].map((s, i) => (
                  <li key={s} className="flex items-start gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-softblue text-[11px] font-bold text-academic">{i + 1}</span>{s}</li>
                ))}
              </ol>
              <p className="mt-4 text-xs leading-relaxed text-muted">Pengaduan tidak dipublikasikan otomatis. Catatan internal petugas tidak pernah ditampilkan kepada pelapor.</p>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}

export function Guestbook() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const list = useFetch<any>(`/api/content?resource=guestbook&limit=8&page=${page}`, [page]);
  const [form, setForm] = useState({ name: '', organization: '', purpose: '', message: '', consent: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Nama wajib diisi.';
    if (form.message.trim().length < 5) errs.message = 'Pesan minimal 5 karakter.';
    if (!form.consent) errs.consent = 'Persetujuan publikasi diperlukan.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      await post('/api/public-forms', { form: 'guestbook', ...form });
      track('form_submit', { meta: { form: 'guestbook' } });
      setSent(true);
      setForm({ name: '', organization: '', purpose: '', message: '', consent: false });
      toast.success('Pesan terkirim dan menunggu moderasi.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Seo title="Buku Tamu — SMP Negeri 1 Amlapura" description="Tinggalkan pesan dan kesan untuk SMP Negeri 1 Amlapura." />
      <PageHero title="Buku Tamu" subtitle="Tinggalkan pesan, kesan, atau masukan untuk sekolah. Pesan tampil setelah dimoderasi." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'Buku Tamu' }]} />
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-navy">Isi Buku Tamu</h2>
            {sent && <Notice tone="gold" className="mt-4">Terima kasih! Pesan Anda telah terkirim dan akan tampil setelah dimoderasi petugas.</Notice>}
            <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
              <Field label="Nama" required error={errors.name}>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nama Anda" maxLength={100} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Instansi (opsional)">
                  <Input value={form.organization} onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))} placeholder="Asal instansi/sekolah" maxLength={120} />
                </Field>
                <Field label="Tujuan (opsional)">
                  <Input value={form.purpose} onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))} placeholder="Kunjungan, studi banding, dll." maxLength={120} />
                </Field>
              </div>
              <Field label="Pesan" required error={errors.message}>
                <Textarea rows={4} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} placeholder="Tulis pesan dan kesan Anda" maxLength={1000} />
              </Field>
              <div>
                <Checkbox checked={form.consent} onChange={(v) => setForm((f) => ({ ...f, consent: v }))} label="Saya setuju nama dan pesan saya ditampilkan secara publik di buku tamu." />
                {errors.consent && <p className="mt-1 text-xs font-medium text-danger">{errors.consent}</p>}
              </div>
              <Button type="submit" loading={sending} className="w-full"><Icon name="send" className="h-4 w-4" /> Kirim Pesan</Button>
            </form>
          </Card>

          <div>
            <SectionHeading eyebrow="Pesan Publik" title="Pesan Pengunjung" description="Hanya pesan yang telah disetujui moderator yang ditampilkan." />
            {list.loading ? (
              <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
            ) : list.error ? (
              <ErrorState message={list.error} onRetry={list.reload} />
            ) : (list.data?.data || []).length === 0 ? (
              <EmptyState icon="book-user" title="Belum ada pesan" description="Jadilah yang pertama menuliskan pesan di buku tamu sekolah." />
            ) : (
              <>
                <div className="space-y-3">
                  {(list.data?.data || []).map((g: any) => (
                    <Card key={g.id} className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-[13px] font-bold text-academic">{String(g.name || '?').slice(0, 1).toUpperCase()}</span>
                        <div>
                          <p className="text-[14.5px] font-bold leading-tight text-navy">{g.name}</p>
                          <p className="text-[11.5px] text-muted">{g.organization || 'Pengunjung'}{g.purpose ? ` · ${g.purpose}` : ''} · {fmtDate(g.created_at)}</p>
                        </div>
                      </div>
                      <p className="mt-3 whitespace-pre-line text-[14px] leading-relaxed text-slate-700">{g.message}</p>
                    </Card>
                  ))}
                </div>
                <Pagination page={page} pages={list.data?.pages || 1} onChange={setPage} />
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function SpmbCountdown({ target }: { target: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const end = new Date(target).getTime();
  if (!Number.isFinite(end) || end <= now) return null;
  const diff = end - now;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const cells = [{ v: days, l: 'hari' }, { v: hours, l: 'jam' }, { v: mins, l: 'menit' }, { v: secs, l: 'detik' }];
  return (
    <div className="mt-5 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3 py-2.5 backdrop-blur" role="timer" aria-label="Hitung mundur penutupan pendaftaran">
      <span className="text-[12px] font-semibold text-gold">Pendaftaran ditutup dalam</span>
      {cells.map((c) => (
        <span key={c.l} className="flex min-w-[52px] flex-col items-center rounded-xl bg-white/10 px-2.5 py-1.5">
          <span className="font-display text-xl font-bold leading-none text-white">{String(c.v).padStart(2, '0')}</span>
          <span className="text-[10.5px] text-white/65">{c.l}</span>
        </span>
      ))}
    </div>
  );
}

export function Ppdb() {
  const toast = useToast();
  const { settings } = useSite();
  const open = settings.ppdb_open === 'true';
  const [form, setForm] = useState({ full_name: '', nisn: '', gender: 'L', birth_place: '', birth_date: '', school_origin: '', parent_name: '', parent_phone: '', address: '', pathway: 'Reguler', consent: false, source_info: '', source_other: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [regNo, setRegNo] = useState<string | null>(null);
  const [trackForm, setTrackForm] = useState({ code: '', birth_date: '' });
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const [docs, setDocs] = useState<{ doc_type: string; file_path: string; file_name: string }[]>([]);
  const [docType, setDocType] = useState('Akta Kelahiran');
  const [extraDocType, setExtraDocType] = useState('Kartu Keluarga');
  const [extraBusy, setExtraBusy] = useState(false);
  const [lastBirth, setLastBirth] = useState('');
  const [savedDraft, setSavedDraft] = useState<any>(null);
  const announcements = useFetch<any>('/api/content?resource=announcements&all=1&limit=30');
  const faqsRes = useFetch<any>('/api/content?resource=faqs');
  const postersRes = useFetch<any>('/api/content?resource=posters&limit=12');
  const spmbPosters: any[] = (postersRes.data?.data || []).filter((p: any) => (p.category || '').toLowerCase() === 'spmb' && p.image_url);
  const spmbNews: any[] = (announcements.data?.data || []).filter((a: any) => ['spmb', 'kelulusan'].includes(a.category));
  const spmbFaqs: any[] = (faqsRes.data?.data || []).filter((f: any) => f.category === 'spmb');
  const parseList = (raw: string | undefined): any[] => { try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const advantages = parseList(settings.spmb_advantages).filter((x) => x && x.title);
  const schedule = parseList(settings.spmb_schedule).filter((x) => x && x.stage);
  const requirements = parseList(settings.spmb_requirements).filter((x) => typeof x === 'string' && x.trim());
  const quota = parseList(settings.spmb_quota).filter((x) => x && x.pathway);
  const waNumber = (settings.spmb_whatsapp || settings.whatsapp || '').replace(/\D/g, '');
  const closeDate = (settings.spmb_close_date || '').trim();
  const brochure = (settings.spmb_brochure_url || '').trim();
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const DOC_TYPES = ['Akta Kelahiran', 'Kartu Keluarga', 'Ijazah / Surat Keterangan Lulus', 'KTP Orang Tua/Wali', 'Pas Foto', 'Dokumen Lainnya'];
  // Berkas wajib ditetapkan sekolah lewat Admin → Pengaturan → SPMB (ppdb_required_docs,
  // dipisah koma). Kosong = tidak ada berkas yang diwajibkan (menunggu kebijakan resmi).
  const requiredDocs = String(settings.ppdb_required_docs || '').split(',').map((s) => s.trim()).filter((s) => s && DOC_TYPES.includes(s));

  const attachDoc = async (path: string, meta: { name: string; path: string }) => {
    if (docs.length >= 8) return toast.error('Maksimal 8 berkas pendukung.');
    setDocs((d) => [...d, { doc_type: docType, file_path: meta.path || path, file_name: meta.name }]);
    toast.success(`${docType} siap dilampirkan.`);
  };

  const uploadExtraDoc = async (path: string, meta: { name: string; path: string }) => {
    if (!regNo || !lastBirth) return toast.error('Nomor pendaftaran belum tersedia.');
    setExtraBusy(true);
    try {
      const res = await post<any>('/api/public-forms', { form: 'ppdb-document', registration_no: regNo, birth_date: lastBirth, doc_type: extraDocType, file_path: meta.path || path, file_name: meta.name });
      toast.success(`Berkas terunggah. Total berkas: ${res.documents}.`);
      if (trackForm.code) {
        const t = await get<any>(`/api/public-forms?type=ppdb&code=${encodeURIComponent(trackForm.code)}&birth_date=${encodeURIComponent(trackForm.birth_date)}`).catch(() => null);
        if (t?.data) setTrackResult(t.data);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengunggah berkas.');
    } finally {
      setExtraBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.full_name.trim()) errs.full_name = 'Nama lengkap wajib diisi.';
    if (!/^[0-9]{10}$/.test(form.nisn)) errs.nisn = 'NISN harus 10 digit angka.';
    if (!form.birth_place.trim()) errs.birth_place = 'Tempat lahir wajib diisi.';
    if (!form.birth_date) errs.birth_date = 'Tanggal lahir wajib diisi.';
    if (!form.school_origin.trim()) errs.school_origin = 'Sekolah asal wajib diisi.';
    if (!form.parent_name.trim()) errs.parent_name = 'Nama orang tua/wali wajib diisi.';
    if (!/^[0-9+\-\s()]{8,20}$/.test(form.parent_phone)) errs.parent_phone = 'Nomor telepon wali tidak valid.';
    if (!form.address.trim()) errs.address = 'Alamat wajib diisi.';
    if (!form.consent) errs.consent = 'Persetujuan pemrosesan data diperlukan.';
    // Gate berkas wajib: kirim tidak diizinkan bila jenis berkas wajib belum lengkap.
    const missingDocs = requiredDocs.filter((t) => !docs.some((d) => d.doc_type === t));
    if (missingDocs.length) errs.documents = `Berkas wajib belum diunggah: ${missingDocs.join(', ')}.`;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      // Jawaban "Tahu sekolah ini dari mana?" — Lainnya digabung dengan isian bebas.
      const sourceInfo = form.source_info === 'Lainnya' && form.source_other.trim()
        ? `Lainnya: ${form.source_other.trim().slice(0, 100)}`
        : form.source_info;
      const res = await post<any>('/api/public-forms', { form: 'ppdb', ...form, source_info: sourceInfo, documents: docs });
      setRegNo(res.registration_no);
      setLastBirth(form.birth_date);
      setTrackForm({ code: res.registration_no, birth_date: form.birth_date });
      track('form_submit', { meta: { form: 'ppdb' } });
      try { localStorage.removeItem('smpn1_spmb_draft'); } catch { /* abaikan */ }
      setSavedDraft(null);
      toast.success('Pendaftaran berhasil dikirim.');
      setDocs([]);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pendaftaran.');
    } finally {
      setSending(false);
    }
  };

  const doTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackForm.code.trim() || !trackForm.birth_date) return;
    setTracking(true);
    setTrackError(null);
    setTrackResult(null);
    try {
      const res = await get<any>(`/api/public-forms?type=ppdb&code=${encodeURIComponent(trackForm.code.trim().toUpperCase())}&birth_date=${encodeURIComponent(trackForm.birth_date)}`);
      setTrackResult(res.data);
    } catch (err: any) {
      setTrackError(err?.message || 'Data pendaftaran tidak ditemukan.');
    } finally {
      setTracking(false);
    }
  };

  // Draf tersimpan otomatis di peramban pengunjung (tidak dikirim ke server).
  useEffect(() => {
    const empty = !form.full_name && !form.nisn && !form.birth_place && !form.school_origin && !form.address;
    if (empty || regNo) return;
    try { localStorage.setItem('smpn1_spmb_draft', JSON.stringify(form)); } catch { /* penyimpanan diblokir */ }
  }, [form, regNo]);

  // Pulihkan draf yang tersimpan saat halaman dibuka lagi.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('smpn1_spmb_draft');
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && typeof d === 'object' && (d.full_name || d.nisn || d.address)) setSavedDraft(d);
    } catch { /* data rusak: abaikan */ }
  }, []);

  const steps = [
    { icon: 'clipboard-list', title: 'Isi Formulir', desc: 'Lengkapi data calon peserta didik dan orang tua/wali.' },
    { icon: 'file-search', title: 'Verifikasi Dokumen', desc: 'Panitia memeriksa kelengkapan dan keabsahan data.' },
    { icon: 'bell', title: 'Pengumuman', desc: 'Hasil seleksi diumumkan melalui kanal resmi sekolah.' },
    { icon: 'check', title: 'Daftar Ulang', desc: 'Calon peserta didik yang diterima melakukan daftar ulang.' },
  ];

  return (
    <>
      <Seo title="SPMB / PPDB — SMP Negeri 1 Amlapura" description="Informasi penerimaan murid baru SMP Negeri 1 Amlapura: jadwal, jalur, syarat, prosedur, dan formulir pendaftaran." />
      <PageHero title="SPMB / PPDB" subtitle={`Penerimaan Murid Baru Tahun Ajaran ${settings.ppdb_year || '—'} — daftar tanpa login, unggah berkas, cetak bukti, dan lacak status pendaftaran.`} crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Informasi', to: '/informasi' }, { label: 'SPMB / PPDB' }]}>
        {closeDate && <SpmbCountdown target={closeDate} />}
        <div className="mt-5 flex flex-wrap gap-2">
          {waNumber && <LinkButton to={`https://wa.me/${waNumber}?text=${encodeURIComponent('Halo panitia SPMB SMP Negeri 1 Amlapura, saya ingin bertanya tentang pendaftaran.')}`} external variant="gold" size="sm"><Icon name="phone" className="h-4 w-4" /> WhatsApp Panitia</LinkButton>}
          {brochure && <LinkButton to={brochure} external variant="white" size="sm"><Icon name="download" className="h-4 w-4" /> Unduh Brosur</LinkButton>}
          <a href={`https://wa.me/?text=${encodeURIComponent(`Informasi SPMB SMP Negeri 1 Amlapura: ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/25 px-4 text-[13px] font-semibold text-white hover:bg-white/10"><Icon name="share" className="h-4 w-4" /> Bagikan</a>
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(shareUrl); toast.success('Tautan halaman SPMB disalin.'); } catch { toast.error('Gagal menyalin tautan.'); } }} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/25 px-4 text-[13px] font-semibold text-white hover:bg-white/10"><Icon name="copy" className="h-4 w-4" /> Salin tautan</button>
        </div>
      </PageHero>

      <section className="container-school py-10 sm:py-14">
        {/* Banner foto SPMB: diunggah admin melalui Admin → Galeri → Poster Kampanye (kategori "spmb"),
            lengkap dengan urutan (sort_order) dan aktif/nonaktif (terbit). */}
        {spmbPosters.length > 0 && (
          <div className="no-scrollbar -mx-4 mb-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Banner penerimaan murid baru">
            {spmbPosters.map((p: any) => (
              <figure key={p.id} className="w-[82%] shrink-0 snap-center sm:w-[46%] lg:w-[31.5%]">
                <img src={p.image_url} alt={p.title} className="aspect-[3/4] w-full rounded-[1.5rem] object-cover shadow-[var(--shadow-card)]" loading="lazy" />
                <figcaption className="mt-2 text-center text-[13px] font-semibold text-navy">{p.title}</figcaption>
              </figure>
            ))}
          </div>
        )}

        {!open && (
          <Notice tone="warning" className="mb-6">
            <strong>Pendaftaran belum dibuka.</strong> Sekolah belum mengaktifkan periode SPMB/PPDB. Formulir di bawah ditampilkan dalam keadaan nonaktif sampai jadwal, jalur, kuota, dan kebijakan resmi ditetapkan (admin dapat mengaktifkannya melalui Pengaturan → SPMB/PPDB).
          </Notice>
        )}

        {savedDraft && (
          <Notice tone="info" className="mb-6">
            <strong>Draf pendaftaran ditemukan.</strong> Draf tersimpan otomatis di peramban ini.
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="primary" onClick={() => { setForm((f) => ({ ...f, ...savedDraft, consent: false })); setSavedDraft(null); toast.info('Draf dipulihkan. Periksa kembali isian Anda.'); }}><Icon name="file-text" className="h-4 w-4" /> Lanjutkan Draf</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => { try { localStorage.removeItem('smpn1_spmb_draft'); } catch { /* abaikan */ } setSavedDraft(null); }}><Icon name="trash" className="h-4 w-4" /> Hapus Draf</Button>
            </div>
          </Notice>
        )}

        {advantages.length > 0 && (
          <div className="mb-10">
            <SectionHeading eyebrow="Keunggulan" title="Mengapa Memilih SMP Negeri 1 Amlapura?" description="Keunggulan sekolah bagi calon peserta didik dan orang tua. Konten bertanda Contoh menunggu konfirmasi sekolah." />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {advantages.slice(0, 4).map((a: any, i: number) => (
                <Card key={i} className="p-5">
                  <span className="font-display text-3xl font-black leading-none text-gold">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-3 text-[16px] font-bold leading-snug text-navy">{a.title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{a.desc}</p>
                </Card>
              ))}
            </div>
          </div>
        )}

        <div className="mb-10 grid gap-5 lg:grid-cols-3">
          {schedule.length > 0 && (
            <Card className="p-6">
              <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy"><Icon name="calendar" className="h-4 w-4 text-academic" /> Jadwal Pendaftaran</h2>
              <ul className="mt-4 space-y-2.5">
                {schedule.map((x: any, i: number) => (
                  <li key={i} className="flex items-start justify-between gap-3 rounded-2xl bg-tint px-4 py-3">
                    <span className="text-[14.5px] font-semibold text-navy">{x.stage}</span>
                    <span className="shrink-0 text-right text-[13px] text-slate-600">{x.date}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy"><Icon name="layers" className="h-4 w-4 text-academic" /> Jalur Pendaftaran</h2>
            <ul className="mt-4 space-y-2.5">
              {['Reguler', 'Afirmasi', 'Prestasi', 'Mutasi'].map((p) => {
                const q = quota.find((x: any) => String(x.pathway).toLowerCase() === p.toLowerCase());
                return (
                  <li key={p} className="flex items-center justify-between gap-3 rounded-2xl bg-tint px-4 py-3">
                    <span className="text-[14.5px] font-semibold text-navy">{p}</span>
                    {q?.quota ? <span className="text-[13px] font-semibold text-academic">{q.quota} kursi</span> : <span className="text-[12.5px] text-muted">Kuota diumumkan sekolah</span>}
                  </li>
                );
              })}
            </ul>
          </Card>
          {requirements.length > 0 && (
            <Card className="p-6">
              <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy"><Icon name="list" className="h-4 w-4 text-academic" /> Persyaratan</h2>
              <ul className="mt-4 space-y-2.5">
                {requirements.map((r: string, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-[14.5px] leading-relaxed text-slate-700"><Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-academic" /> {r}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <SectionHeading eyebrow="Alur" title="Langkah Pendaftaran" description="Empat langkah dari mengisi formulir sampai daftar ulang." />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <Card key={s.title} className="p-5">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name={s.icon} className="h-5 w-5" /></span>
                <span className="text-3xl font-bold text-line">{i + 1}</span>
              </div>
              <h3 className="mt-3 text-[15.5px] font-bold text-navy">{s.title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.desc}</p>
            </Card>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="p-6 sm:p-8">
            <SectionHeading eyebrow="Formulir" title="Pendaftaran Calon Peserta Didik" description="Data minimum yang diperlukan untuk pendaftaran. Data pendaftar bersifat rahasia dan hanya diakses panitia." />
            {regNo && (
              <Notice tone="gold" className="mb-5">
                <p className="font-semibold">Pendaftaran terkirim. Nomor pendaftaran Anda:</p>
                <p className="mt-1 font-mono text-lg font-bold tracking-wider text-navy">{regNo}</p>
                <p className="mt-1">Simpan nomor ini beserta tanggal lahir untuk melacak status seleksi.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="primary" onClick={() => window.print()}><Icon name="file-text" className="h-4 w-4" /> Cetak Bukti Pendaftaran</Button>
                </div>
                <div className="mt-4 rounded-2xl border border-line bg-white p-3">
                  <p className="text-[12.5px] font-semibold text-navy">Unggah berkas tambahan</p>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <Select value={extraDocType} onChange={(e) => setExtraDocType(e.target.value)} className="sm:w-56" aria-label="Jenis berkas tambahan">
                      {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
                    </Select>
                    <UploadButton folder="ppdb" scope="form" accept="image/*,application/pdf" label={extraBusy ? 'Mengunggah…' : 'Unggah'} onUploaded={(url, meta) => void uploadExtraDoc(url, meta)} />
                  </div>
                </div>
              </Notice>
            )}
            <form onSubmit={submit} className="space-y-4" noValidate>
              <fieldset disabled={!open || sending} className={cn('space-y-4', !open && 'opacity-60')}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama lengkap calon peserta didik" required error={errors.full_name}>
                    <Input value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} placeholder="Sesuai akta kelahiran" />
                  </Field>
                  <Field label="NISN (10 digit)" required error={errors.nisn}>
                    <Input value={form.nisn} onChange={(e) => setForm((f) => ({ ...f, nisn: e.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="0000000000" inputMode="numeric" />
                  </Field>
                  <Field label="Jenis kelamin" required>
                    <Select value={form.gender} onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}>
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </Select>
                  </Field>
                  <Field label="Jalur pendaftaran">
                    <Select value={form.pathway} onChange={(e) => setForm((f) => ({ ...f, pathway: e.target.value }))}>
                      {['Reguler', 'Afirmasi', 'Prestasi', 'Mutasi', 'Lainnya'].map((p) => <option key={p} value={p}>{p}</option>)}
                    </Select>
                  </Field>
                  <Field label="Tempat lahir" required error={errors.birth_place}>
                    <Input value={form.birth_place} onChange={(e) => setForm((f) => ({ ...f, birth_place: e.target.value }))} placeholder="Kota/kabupaten" />
                  </Field>
                  <Field label="Tanggal lahir" required error={errors.birth_date}>
                    <Input type="date" value={form.birth_date} onChange={(e) => setForm((f) => ({ ...f, birth_date: e.target.value }))} />
                  </Field>
                  <Field label="Sekolah asal (SD/MI)" required error={errors.school_origin}>
                    <Input value={form.school_origin} onChange={(e) => setForm((f) => ({ ...f, school_origin: e.target.value }))} placeholder="Nama sekolah asal" />
                  </Field>
                  <Field label="Nama orang tua/wali" required error={errors.parent_name}>
                    <Input value={form.parent_name} onChange={(e) => setForm((f) => ({ ...f, parent_name: e.target.value }))} placeholder="Nama lengkap" />
                  </Field>
                  <Field label="Nomor telepon wali" required error={errors.parent_phone}>
                    <Input value={form.parent_phone} onChange={(e) => setForm((f) => ({ ...f, parent_phone: e.target.value }))} placeholder="08xxxxxxxxxx" inputMode="tel" />
                  </Field>
                  <Field label="Alamat lengkap" required error={errors.address} className="sm:col-span-2">
                    <Textarea rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="Alamat domisili calon peserta didik" />
                  </Field>
                </div>
                {/* Pertanyaan sumber informasi — data masuk ke grafik sumber di panel admin */}
                <div className="grid gap-4 rounded-2xl border border-line bg-mist/50 p-4 sm:grid-cols-2">
                  <Field label="Tahu sekolah ini dari mana?" hint="Jawaban membantu sekolah mengetahui kanal informasi terbaik.">
                    <Select value={form.source_info} onChange={(e) => setForm((f) => ({ ...f, source_info: e.target.value }))}>
                      <option value="">Pilih sumber informasi (opsional)</option>
                      {['Website sekolah', 'TikTok', 'Instagram', 'Facebook', 'YouTube', 'Teman/keluarga', 'SD asal', 'Lainnya'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </Field>
                  {form.source_info === 'Lainnya' && (
                    <Field label="Tuliskan sumber lainnya">
                      <Input value={form.source_other} onChange={(e) => setForm((f) => ({ ...f, source_other: e.target.value }))} maxLength={100} placeholder="Contoh: spanduk, radio, brosur" />
                    </Field>
                  )}
                </div>
                <div className={cn('rounded-2xl border p-4', errors.documents ? 'border-danger/50 bg-red-50/50' : 'border-line bg-mist/50')}>
                  <p className="text-[13px] font-bold text-navy">Berkas pendukung{requiredDocs.length ? ' — berkas wajib diunggah sebelum mengirim' : ' (opsional, maks. 8 berkas)'}</p>
                  {requiredDocs.length > 0 && (
                    <p className="mt-1 text-xs font-medium text-navy">Wajib: {requiredDocs.join(', ')}.</p>
                  )}
                  <p className="mt-0.5 text-xs text-muted">Gambar/PDF maks. 3 MB per berkas. Berkas disimpan di penyimpanan privat dan hanya dapat dibuka panitia melalui tautan sementara.</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Select value={docType} onChange={(e) => setDocType(e.target.value)} className="sm:w-64" aria-label="Jenis berkas">
                      {DOC_TYPES.map((d) => <option key={d} value={d}>{d}{requiredDocs.includes(d) ? ' (wajib)' : ''}</option>)}
                    </Select>
                    <UploadButton folder="ppdb" scope="form" accept="image/*,application/pdf" label="Unggah Berkas" onUploaded={(url, meta) => void attachDoc(url, meta)} />
                  </div>
                  {docs.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {docs.map((d, i) => (
                        <li key={i} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-[12.5px]">
                          <span className="min-w-0 truncate"><span className="font-semibold text-navy">{d.doc_type}</span> — {d.file_name}</span>
                          <button type="button" onClick={() => setDocs((x) => x.filter((_, j) => j !== i))} className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-danger" aria-label={`Hapus ${d.file_name}`}><Icon name="x" className="h-4 w-4" /></button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {errors.documents && <p className="mt-2 text-xs font-medium text-danger">{errors.documents}</p>}
                </div>
                <div>
                  <Checkbox checked={form.consent} onChange={(v) => setForm((f) => ({ ...f, consent: v }))} label="Saya menyatakan data yang diisi benar dan menyetujui pemrosesan data untuk keperluan seleksi sesuai Kebijakan Privasi sekolah." />
                  {errors.consent && <p className="mt-1 text-xs font-medium text-danger">{errors.consent}</p>}
                </div>
                <Button type="submit" size="lg" loading={sending} disabled={!open}><Icon name="send" className="h-4 w-4" /> Kirim Pendaftaran</Button>
              </fieldset>
            </form>
          </Card>

          <aside className="space-y-5">
            <Card className="p-6">
              <h2 className="text-lg font-bold text-navy">Lacak Status Pendaftaran</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">Masukkan nomor pendaftaran dan tanggal lahir untuk verifikasi.</p>
              <form onSubmit={doTrack} className="mt-3 space-y-3">
                <Field label="Nomor pendaftaran">
                  <Input value={trackForm.code} onChange={(e) => setTrackForm((t) => ({ ...t, code: e.target.value.toUpperCase() }))} placeholder="SPMB-XXXX-2026-XXXX" />
                </Field>
                <Field label="Tanggal lahir">
                  <Input type="date" value={trackForm.birth_date} onChange={(e) => setTrackForm((t) => ({ ...t, birth_date: e.target.value }))} />
                </Field>
                <Button type="submit" variant="outline" loading={tracking} className="w-full">Lacak Pendaftaran</Button>
              </form>
              {trackError && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{trackError}</p>}
              {trackResult && (
                <div className="mt-4 space-y-2 rounded-2xl border border-line bg-mist/60 p-4 text-sm">
                  <div className="flex items-center justify-between"><span className="text-xs text-muted">Status</span><Badge tone={statusTone(trackResult.status)} dot>{statusLabel(trackResult.status)}</Badge></div>
                  <p className="font-semibold text-navy">{trackResult.full_name}</p>
                  <p className="text-xs text-muted">Jalur: {trackResult.pathway || '—'} · Diperbarui {fmtDate(trackResult.updated_at, true)}</p>
                  {trackResult.notes && <div className="rounded-xl bg-white p-3 text-[13px] leading-relaxed text-slate-700"><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Catatan panitia</p>{trackResult.notes}</div>}
                  <div className="rounded-xl bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Berkas terunggah ({(trackResult.documents || []).length})</p>
                    {(trackResult.documents || []).length === 0 ? <p className="mt-1 text-[12.5px] text-muted">Belum ada berkas.</p> : (
                      <ul className="mt-1 space-y-1 text-[12.5px] text-slate-700">{trackResult.documents.map((d: any, i: number) => <li key={i}>• {d.doc_type} — {d.file_name}</li>)}</ul>
                    )}
                  </div>
                </div>
              )}
            </Card>
            <Card className="p-6">
              <h2 className="text-[15px] font-bold text-navy">Informasi &amp; Kontak Panitia</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-slate-600">Jadwal, jalur, kuota, dan persyaratan resmi diumumkan sekolah melalui halaman ini serta pengumuman resmi. Simpan nomor pendaftaran Anda untuk melacak status seleksi.</p>
              <ul className="mt-3 space-y-2 text-[14px] text-slate-600">
                <li className="flex items-start gap-2"><Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-academic" /> Pendaftaran tanpa login</li>
                <li className="flex items-start gap-2"><Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-academic" /> Berkas hanya dapat dibuka petugas</li>
                <li className="flex items-start gap-2"><Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-academic" /> Cetak bukti pendaftaran</li>
              </ul>
              <div className="mt-4 flex flex-col gap-2">
                <LinkButton to="/informasi/pengumuman" variant="soft" size="sm">Pengumuman SPMB</LinkButton>
                {waNumber ? <LinkButton to={`https://wa.me/${waNumber}`} external variant="outline" size="sm">WhatsApp Panitia</LinkButton> : <LinkButton to="/kontak?subject=Informasi%20SPMB" variant="outline" size="sm">Tanya Panitia SPMB</LinkButton>}
              </div>
            </Card>
          </aside>
        </div>

        {spmbFaqs.length > 0 && (
          <div className="mt-12">
            <SectionHeading eyebrow="FAQ" title="Pertanyaan Seputar SPMB" description="Jawaban atas pertanyaan yang sering diajukan calon peserta didik dan orang tua." />
            <div className="max-w-3xl"><Accordion items={spmbFaqs.map((f: any) => ({ id: f.id, q: f.question, a: f.answer }))} /></div>
          </div>
        )}

        {spmbNews.length > 0 && (
          <div className="mt-10">
            <SectionHeading eyebrow="Pengumuman" title="Pengumuman SPMB & Kelulusan" description="Pengumuman resmi panitia SPMB dan kelulusan. Pengumuman kelulusan hanya memuat informasi yang diizinkan untuk dipublikasikan." />
            <div className="grid gap-4 md:grid-cols-2">
              {spmbNews.map((a: any) => (
                <Card key={a.id} className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="blue">{a.category}</Badge>
                    {a.priority !== 'normal' && <Badge tone={a.priority === 'urgent' ? 'red' : 'amber'}>{a.priority === 'urgent' ? 'Penting' : 'Prioritas'}</Badge>}
                    <span className="text-xs text-muted">{fmtDate(a.created_at)}</span>
                  </div>
                  <h3 className="mt-2 text-[16px] font-bold text-navy">{a.title}</h3>
                  <p className="mt-1 line-clamp-3 text-[13.5px] leading-relaxed text-slate-600">{String(a.body || '').replace(/<[^>]*>/g, ' ').slice(0, 220)}</p>
                </Card>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Printable registration proof (only visible when printing) */}
      <div id="print-area" className="hidden print:block">
        <div style={{ fontFamily: 'Arial, sans-serif', color: '#111', padding: '24px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>BUKTI PENDAFTARAN SPMB / PPDB</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px' }}>SMP NEGERI 1 AMLAPURA — Tahun Ajaran {settings.ppdb_year || '—'}</p>
          <hr style={{ margin: '14px 0', border: 0, borderTop: '1px solid #999' }} />
          <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
            <tbody>
              {[
                ['Nomor pendaftaran', regNo || '—'],
                ['Nama lengkap', form.full_name || '—'],
                ['NISN', form.nisn || '—'],
                ['Tempat, tanggal lahir', `${form.birth_place || '—'}, ${form.birth_date || '—'}`],
                ['Sekolah asal', form.school_origin || '—'],
                ['Jalur', form.pathway || '—'],
                ['Nama orang tua/wali', form.parent_name || '—'],
                ['Status', 'Terkirim — menunggu verifikasi panitia'],
                ['Dicetak', fmtDate(new Date().toISOString(), true)],
              ].map(([k, v]) => (
                <tr key={k}><td style={{ padding: '6px 0', width: '200px', color: '#444' }}>{k}</td><td style={{ padding: '6px 0', fontWeight: 600 }}>: {v}</td></tr>
              ))}
            </tbody>
          </table>
          <p style={{ marginTop: '18px', fontSize: '11.5px', color: '#555' }}>Simpan bukti ini beserta nomor pendaftaran dan tanggal lahir untuk melacak status seleksi. Bukti ini bukan bukti penerimaan peserta didik.</p>
        </div>
      </div>
    </>
  );
}

export function Contact() {
  const toast = useToast();
  const { settings } = useSite();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', subject: params.get('subject') || '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const s = params.get('subject');
    if (s) setForm((f) => ({ ...f, subject: s }));
  }, [params]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Nama wajib diisi.';
    if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) errs.email = 'Format email tidak valid.';
    if (!form.subject.trim()) errs.subject = 'Subjek wajib diisi.';
    if (form.message.trim().length < 10) errs.message = 'Pesan minimal 10 karakter.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSending(true);
    try {
      await post('/api/public-forms', { form: 'contact', ...form });
      track('form_submit', { meta: { form: 'contact' } });
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
      toast.success('Pesan berhasil dikirim.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const contacts = [
    { icon: 'map-pin', label: 'Alamat', value: settings.address || 'Menunggu konfirmasi sekolah' },
    { icon: 'phone', label: 'Telepon', value: settings.phone || 'Menunggu konfirmasi sekolah' },
    { icon: 'mail', label: 'Email', value: settings.email || 'Menunggu konfirmasi sekolah' },
    { icon: 'clock', label: 'Jam layanan', value: settings.office_hours || 'Menunggu konfirmasi sekolah' },
  ];

  return (
    <>
      <Seo title="Kontak — SMP Negeri 1 Amlapura" description="Hubungi SMP Negeri 1 Amlapura melalui formulir kontak resmi." />
      <PageHero title="Hubungi Kami" subtitle="Kirim pertanyaan, permohonan, atau masukan kepada sekolah melalui formulir resmi." crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Kontak' }]} />
      <div className="container-school space-y-3 pt-10"><SocialLinks className="flex" /><SchoolMap /></div>
      <section className="container-school py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <Card className="p-6 sm:p-8">
            <h2 className="text-xl font-bold text-navy">Formulir Kontak</h2>
            <p className="mt-1 text-sm text-muted">Pesan Anda akan diterima petugas layanan sekolah.</p>
            {sent && <Notice tone="gold" className="mt-4">Pesan Anda telah terkirim. Terima kasih telah menghubungi sekolah.</Notice>}
            <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama" required error={errors.name}>
                  <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nama lengkap" />
                </Field>
                <Field label="Email (opsional)" error={errors.email}>
                  <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="email@contoh.com" />
                </Field>
              </div>
              <Field label="Subjek" required error={errors.subject}>
                <Input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Contoh: Permohonan surat keterangan" />
              </Field>
              <Field label="Pesan" required error={errors.message}>
                <Textarea rows={6} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} placeholder="Tulis pesan Anda" maxLength={3000} />
              </Field>
              <Button type="submit" size="lg" loading={sending}><Icon name="send" className="h-4 w-4" /> Kirim Pesan</Button>
            </form>
          </Card>

          <aside className="space-y-5">
            <Card className="p-6">
              <h2 className="text-lg font-bold text-navy">Informasi Kontak</h2>
              <ul className="mt-4 space-y-3">
                {contacts.map((c) => (
                  <li key={c.label} className="flex gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={c.icon} className="h-4 w-4" /></span>
                    <div><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{c.label}</p><p className="mt-0.5 text-[13.5px] font-medium leading-snug text-navy">{c.value}</p></div>
                  </li>
                ))}
              </ul>
              {settings.whatsapp && (
                <LinkButton to={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`} external variant="primary" size="sm" className="mt-4 w-full"><Icon name="phone" className="h-4 w-4" /> Chat WhatsApp Resmi</LinkButton>
              )}
            </Card>
            <Card className="overflow-hidden">
              <div className="flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-navy to-royal text-center text-white/70">
                {settings.map_embed_url ? (
                  <iframe src={settings.map_embed_url} title="Peta lokasi sekolah" className="h-full w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                ) : (
                  <div className="px-6">
                    <Icon name="map-pin" className="mx-auto h-9 w-9 text-gold" />
                    <p className="mt-3 text-sm font-semibold text-white">Peta lokasi belum tersedia</p>
                    <p className="mt-1 text-xs text-white/60">Koordinat dan URL peta resmi menunggu konfirmasi sekolah.</p>
                  </div>
                )}
              </div>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-bold text-navy">Butuh respons resmi?</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">Gunakan layanan pengaduan atau permohonan informasi PPID agar memperoleh nomor tiket/kode pelacakan.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <LinkButton to="/informasi/pengaduan" size="sm" variant="soft">Pengaduan</LinkButton>
                <LinkButton to="/informasi/ppid" size="sm" variant="outline">PPID</LinkButton>
              </div>
            </Card>
          </aside>
        </div>
      </section>
    </>
  );
}
