import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import RichText from '../../components/RichText';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, LinkButton, Modal, Notice, SectionHeading, Select, Skeleton, Tabs, Textarea, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { post } from '../../lib/api';
import { downloadCsv } from '../../lib/format';
import { fmtDate, fmtDateShort, statusLabel, statusTone } from '../../lib/format';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const todayStr = () => new Date().toISOString().slice(0, 10);
const ATT = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'];

/* ------------------------------- Student view ------------------------------- */
function StudentPanel({ sd, readOnly, isGuardian, onChanged }: { sd: any; readOnly: boolean; isGuardian?: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [tab, setTab] = useState('ringkasan');
  const [submitFor, setSubmitFor] = useState<any | null>(null);
  const [answer, setAnswer] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [permForm, setPermForm] = useState({ type: 'izin', start_date: todayStr(), end_date: todayStr(), reason: '' });
  const [msgForm, setMsgForm] = useState({ subject: '', message: '' });
  const [sendingPerm, setSendingPerm] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const permissions: any[] = sd.permissions || [];
  const points: any[] = sd.points || [];
  const messages: any[] = sd.messages || [];
  const pendingPerms = permissions.filter((x) => x.status === 'pending').length;
  const totalPrestasi = points.filter((x) => x.type === 'prestasi').reduce((n, x) => n + (x.points || 0), 0);
  const totalPelanggaran = points.filter((x) => x.type === 'pelanggaran').reduce((n, x) => n + (x.points || 0), 0);

  const submitPermission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (permForm.reason.trim().length < 5) return toast.error('Alasan minimal 5 karakter.');
    if (permForm.end_date < permForm.start_date) return toast.error('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    setSendingPerm(true);
    try {
      await post('/api/portal', { action: 'permission:create', student_id: sd.student?.id, ...permForm });
      toast.success('Pengajuan izin terkirim dan menunggu keputusan wali kelas.');
      setPermForm({ type: 'izin', start_date: todayStr(), end_date: todayStr(), reason: '' });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pengajuan izin.');
    } finally {
      setSendingPerm(false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgForm.subject.trim() || msgForm.message.trim().length < 5) return toast.error('Subjek dan pesan (minimal 5 karakter) wajib diisi.');
    setSendingMsg(true);
    try {
      await post('/api/portal', { action: 'message:create', student_id: sd.student?.id, ...msgForm });
      toast.success('Pesan terkirim ke wali kelas.');
      setMsgForm({ subject: '', message: '' });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pesan.');
    } finally {
      setSendingMsg(false);
    }
  };

  const subsByAssignment = useMemo(() => {
    const m: Record<number, any> = {};
    (sd.submissions || []).forEach((s: any) => { m[s.assignment_id] = s; });
    return m;
  }, [sd.submissions]);
  const attCounts = useMemo(() => {
    const c: Record<string, number> = {};
    (sd.attendance || []).forEach((a: any) => { c[a.status] = (c[a.status] || 0) + 1; });
    return c;
  }, [sd.attendance]);
  const today = DAYS[new Date().getDay()];
  const todaySchedule = (sd.schedules || []).filter((s: any) => s.day === today);
  const pending = (sd.assignments || []).filter((a: any) => !subsByAssignment[a.id] || subsByAssignment[a.id].status === 'submitted');

  const openSubmit = (a: any) => {
    setSubmitFor(a);
    const ex = subsByAssignment[a.id];
    setAnswer(ex?.content || '');
    setLink(ex?.file_url || '');
  };

  const submit = async () => {
    if (!submitFor) return;
    if (!answer.trim() && !link.trim()) return toast.error('Isi jawaban atau tautan berkas.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'submission:create', assignment_id: submitFor.id, content: answer, file_url: link || null });
      toast.success('Tugas berhasil dikumpulkan.');
      setSubmitFor(null);
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengumpulkan tugas.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name="graduation-cap" className="h-5 w-5" /></span>
            <div>
              <p className="text-[15px] font-bold text-navy">{sd.student?.full_name}</p>
              <p className="text-xs text-muted">{sd.class?.name || 'Kelas belum ditentukan'} · NIS {sd.student?.nis || '—'}{sd.class?.homeroom_teacher_name ? ` · Wali kelas: ${sd.class.homeroom_teacher_name}` : ''}</p>
            </div>
          </div>
          {readOnly && <Badge tone="gold">Mode wali — hanya melihat</Badge>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Hadir', value: attCounts.hadir || 0, tone: 'text-emerald-700' },
            { label: 'Izin/Sakit', value: (attCounts.izin || 0) + (attCounts.sakit || 0), tone: 'text-amber-700' },
            { label: 'Alpa', value: attCounts.alpa || 0, tone: 'text-red-700' },
            { label: 'Tugas belum selesai', value: pending.length, tone: 'text-academic' },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-mist/70 px-4 py-3">
              <p className={cn('text-2xl font-bold', s.tone)}>{s.value}</p>
              <p className="text-[11.5px] font-medium text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </Card>

      <Tabs tabs={[{ key: 'ringkasan', label: 'Ringkasan' }, { key: 'jadwal', label: 'Jadwal' }, { key: 'tugas', label: 'Tugas', count: pending.length }, { key: 'absensi', label: 'Absensi' }, { key: 'nilai', label: 'Nilai' }, { key: 'materi', label: 'Materi' }, { key: 'izin', label: 'Izin', count: pendingPerms }, { key: 'poin', label: 'Poin' }, { key: 'pesan', label: 'Pesan' }, { key: 'pustaka', label: 'Perpustakaan' }]} active={tab} onChange={setTab} />

      {tab === 'ringkasan' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Jadwal Hari {today}</h3>
            {todaySchedule.length === 0 ? <p className="mt-3 text-sm text-muted">Tidak ada jadwal pelajaran hari ini.</p> : (
              <ul className="mt-3 space-y-2.5">
                {todaySchedule.map((s: any) => (
                  <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                    <span className="w-24 shrink-0 text-[12.5px] font-bold text-academic">{s.start_time}–{s.end_time}</span>
                    <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-navy">{s.subjects?.name}</p><p className="text-[11.5px] text-muted">{s.teacher_name || 'Guru'} · {s.room || 'Ruang'}</p></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Tugas Terbaru</h3>
            {pending.length === 0 ? <p className="mt-3 text-sm text-muted">Semua tugas sudah dikumpulkan atau dinilai.</p> : (
              <ul className="mt-3 space-y-2.5">
                {pending.slice(0, 4).map((a: any) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                    <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-navy">{a.title}</p><p className="text-[11.5px] text-muted">{a.subjects?.name} · tenggat {fmtDate(a.due_at, true)}</p></div>
                    {!readOnly && <Button size="sm" variant="soft" onClick={() => openSubmit(a)}>{subsByAssignment[a.id] ? 'Ubah' : 'Kumpulkan'}</Button>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'jadwal' && (
        <Card className="overflow-hidden p-0">
          {(sd.schedules || []).length === 0 ? <EmptyState className="m-4" icon="calendar" title="Jadwal belum tersedia" description="Jadwal pelajaran kelas Anda belum diatur admin." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead><tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted"><th className="px-4 py-3">Hari</th><th className="px-4 py-3">Jam</th><th className="px-4 py-3">Mata pelajaran</th><th className="px-4 py-3">Guru</th><th className="px-4 py-3">Ruang</th></tr></thead>
                <tbody>
                  {sd.schedules.map((s: any) => (
                    <tr key={s.id} className="border-b border-line/70 last:border-0"><td className="px-4 py-3 font-semibold text-navy">{s.day}</td><td className="px-4 py-3 text-slate-600">{s.start_time}–{s.end_time}</td><td className="px-4 py-3 text-slate-700">{s.subjects?.name}</td><td className="px-4 py-3 text-slate-600">{s.teacher_name || '—'}</td><td className="px-4 py-3 text-slate-600">{s.room || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'tugas' && (
        <div className="space-y-4">
          {(sd.assignments || []).length === 0 ? <EmptyState icon="list" title="Belum ada tugas" description="Tugas dari guru akan tampil di sini." /> : sd.assignments.map((a: any) => {
            const sub = subsByAssignment[a.id];
            return (
              <Card key={a.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{a.subjects?.name || 'Mapel'}</Badge>
                      <Badge tone={sub ? statusTone(sub.status) : 'amber'} dot>{sub ? statusLabel(sub.status) : 'Belum dikumpulkan'}</Badge>
                      <span className="text-xs text-muted">Tenggat {fmtDate(a.due_at, true)}</span>
                    </div>
                    <h3 className="mt-2 text-[16px] font-bold text-navy">{a.title}</h3>
                    <RichText html={a.description} className="prose-sm mt-1" />
                    {a.attachment_url && <a href={a.attachment_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-academic hover:underline"><Icon name="file-text" className="h-4 w-4" /> Lampiran tugas</a>}
                  </div>
                  {!readOnly && sub?.status !== 'graded' && <Button size="sm" onClick={() => openSubmit(a)} className="shrink-0"><Icon name="upload" className="h-4 w-4" /> {sub ? 'Ubah Jawaban' : 'Kumpulkan'}</Button>}
                </div>
                {sub && (
                  <div className="mt-4 rounded-2xl bg-mist/60 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Jawaban Anda · {fmtDate(sub.submitted_at, true)}</p>
                    <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">{sub.content || '—'}</p>
                    {sub.file_url && <a href={sub.file_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[13px] font-semibold text-academic hover:underline">Buka tautan jawaban</a>}
                    {sub.status === 'graded' && (
                      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                        <span className="rounded-xl bg-navy px-3 py-1.5 text-sm font-bold text-white">Nilai {sub.score}/{a.max_score || 100}</span>
                        {sub.feedback && <span className="text-[13px] text-slate-600">Umpan balik: {sub.feedback}</span>}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'absensi' && (
        <Card className="overflow-hidden p-0">
          {(sd.attendance || []).length === 0 ? <EmptyState className="m-4" icon="calendar" title="Belum ada data absensi" description="Absensi akan tampil setelah guru mengisi kehadiran." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead><tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted"><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Catatan</th></tr></thead>
                <tbody>
                  {sd.attendance.map((a: any) => (
                    <tr key={a.id} className="border-b border-line/70 last:border-0"><td className="px-4 py-3 text-slate-700">{fmtDate(a.date)}</td><td className="px-4 py-3"><Badge tone={statusTone(a.status)} dot>{statusLabel(a.status)}</Badge></td><td className="px-4 py-3 text-slate-600">{a.note || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'nilai' && (
        <Card className="overflow-hidden p-0">
          {(sd.grades || []).length === 0 ? <EmptyState className="m-4" icon="medal" title="Belum ada nilai dirilis" description="Nilai yang diinput guru akan tampil di sini. Rapor digital belum aktif (menunggu kebijakan sekolah)." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead><tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted"><th className="px-4 py-3">Mata pelajaran</th><th className="px-4 py-3">Komponen</th><th className="px-4 py-3">Semester</th><th className="px-4 py-3">Nilai</th><th className="px-4 py-3">Catatan</th></tr></thead>
                <tbody>
                  {sd.grades.map((g: any) => (
                    <tr key={g.id} className="border-b border-line/70 last:border-0"><td className="px-4 py-3 font-semibold text-navy">{g.subjects?.name || '—'}</td><td className="px-4 py-3 text-slate-600">{g.component}</td><td className="px-4 py-3 text-slate-600">{g.semester || '—'}</td><td className="px-4 py-3"><span className="rounded-lg bg-softblue px-2.5 py-1 text-sm font-bold text-navy">{Number(g.score)}</span></td><td className="px-4 py-3 text-xs text-muted">{g.note || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'materi' && (
        <div className="space-y-3">
          {(sd.materials || []).length === 0 ? <EmptyState icon="book-open" title="Belum ada materi" description="Materi pembelajaran dari guru akan tampil di sini." /> : sd.materials.map((m: any) => (
            <Card key={m.id} className="p-5">
              <div className="flex flex-wrap items-center gap-2"><Badge tone="blue">{m.subjects?.name || 'Mapel'}</Badge><span className="text-xs text-muted">{fmtDate(m.created_at)}</span></div>
              <h3 className="mt-2 text-[15.5px] font-bold text-navy">{m.title}</h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{m.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {m.file_url && <a href={m.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-[12.5px] font-semibold text-navy hover:bg-softblue"><Icon name="file-text" className="h-4 w-4" /> Berkas</a>}
                {m.link_url && <a href={m.link_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-[12.5px] font-semibold text-navy hover:bg-softblue"><Icon name="link" className="h-4 w-4" /> Tautan</a>}
                {m.video_url && <a href={m.video_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-[12.5px] font-semibold text-navy hover:bg-softblue"><Icon name="video" className="h-4 w-4" /> Video</a>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'pustaka' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Peminjaman Buku</h3>
            {(sd.loans || []).length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada peminjaman atas akun Anda.</p> : (
              <ul className="mt-3 space-y-2.5">
                {sd.loans.map((l: any) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                    <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-navy">{l.books?.title}</p><p className="text-[11.5px] text-muted">Jatuh tempo {fmtDateShort(l.due_at)}</p></div>
                    <Badge tone={statusTone(l.status)} dot>{statusLabel(l.status)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Reservasi Buku</h3>
            {(sd.reservations || []).length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada reservasi. Buka katalog perpustakaan untuk mengajukan reservasi.</p> : (
              <ul className="mt-3 space-y-2.5">
                {sd.reservations.map((r: any) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                    <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-navy">{r.books?.title}</p><p className="text-[11.5px] text-muted">{r.notes || fmtDate(r.created_at)}</p></div>
                    <Badge tone={statusTone(r.status)} dot>{statusLabel(r.status)}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <LinkButton to="/perpustakaan" variant="soft" size="sm" className="mt-4">Buka Katalog Perpustakaan</LinkButton>
          </Card>
        </div>
      )}

      {tab === 'izin' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          {(!readOnly || isGuardian) && (
            <Card className="p-6">
              <h3 className="text-[15px] font-bold text-navy">Ajukan Izin / Sakit</h3>
              <p className="mt-1 text-[13px] text-muted">Pengajuan dikirim ke wali kelas untuk diputuskan.</p>
              <form onSubmit={submitPermission} className="mt-4 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Jenis"><Select value={permForm.type} onChange={(e) => setPermForm((f) => ({ ...f, type: e.target.value }))}><option value="izin">Izin</option><option value="sakit">Sakit</option></Select></Field>
                  <Field label="Mulai"><Input type="date" value={permForm.start_date} onChange={(e) => setPermForm((f) => ({ ...f, start_date: e.target.value }))} /></Field>
                  <Field label="Selesai"><Input type="date" value={permForm.end_date} onChange={(e) => setPermForm((f) => ({ ...f, end_date: e.target.value }))} /></Field>
                </div>
                <Field label="Alasan" required><Textarea rows={3} value={permForm.reason} onChange={(e) => setPermForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Contoh: mengikuti lomba di tingkat kabupaten" /></Field>
                <Button type="submit" loading={sendingPerm}><Icon name="send" className="h-4 w-4" /> Kirim Pengajuan</Button>
              </form>
            </Card>
          )}
          <Card className={readOnly ? 'p-6 lg:col-span-2' : 'p-6'}>
            <h3 className="text-[15px] font-bold text-navy">Riwayat Pengajuan Izin</h3>
            {permissions.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada pengajuan izin.</p> : (
              <ul className="mt-3 space-y-2.5">
                {permissions.map((x) => (
                  <li key={x.id} className="rounded-2xl bg-mist/60 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={x.type === 'sakit' ? 'amber' : 'blue'}>{x.type}</Badge>
                      <Badge tone={statusTone(x.status)} dot>{statusLabel(x.status)}</Badge>
                      <span className="text-[11.5px] text-muted">{fmtDate(x.start_date)}{x.end_date && x.end_date !== x.start_date ? ` – ${fmtDate(x.end_date)}` : ''}</span>
                    </div>
                    <p className="mt-1.5 text-[13.5px] text-slate-700">{x.reason}</p>
                    {x.review_note && <p className="mt-1 text-[12.5px] text-slate-600">Catatan wali kelas: {x.review_note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'poin' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <Card className="p-4"><p className="text-[12.5px] text-muted">Total poin prestasi</p><p className="mt-1 text-2xl font-bold text-emerald-700">{totalPrestasi}</p></Card>
            <Card className="p-4"><p className="text-[12.5px] text-muted">Total poin pelanggaran</p><p className="mt-1 text-2xl font-bold text-red-700">{totalPelanggaran}</p></Card>
          </div>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Catatan Poin</h3>
            {points.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada catatan poin prestasi atau pelanggaran.</p> : (
              <ul className="mt-3 space-y-2.5">
                {points.map((x) => (
                  <li key={x.id} className="flex flex-col gap-1 rounded-2xl bg-mist/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0"><p className="text-[14px] font-semibold text-navy">{x.title}</p><p className="text-[11.5px] text-muted">{fmtDate(x.date)}{x.note ? ` · ${x.note}` : ''}{x.recorded_by ? ` · dicatat ${x.recorded_by}` : ''}</p></div>
                    <Badge tone={x.type === 'prestasi' ? 'green' : 'red'}>{x.type === 'prestasi' ? '+' : '−'}{x.points} poin</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'pesan' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Kirim Pesan ke Wali Kelas</h3>
            <p className="mt-1 text-[13px] text-muted">Pesan hanya dapat dibaca oleh wali kelas {sd.class?.name || 'kelas'}.</p>
            <form onSubmit={sendMessage} className="mt-4 space-y-3.5">
              <Field label="Subjek" required><Input value={msgForm.subject} onChange={(e) => setMsgForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Contoh: Konfirmasi tugas" maxLength={160} /></Field>
              <Field label="Pesan" required><Textarea rows={4} value={msgForm.message} onChange={(e) => setMsgForm((f) => ({ ...f, message: e.target.value }))} placeholder="Tulis pesan untuk wali kelas…" maxLength={2000} /></Field>
              <Button type="submit" loading={sendingMsg}><Icon name="send" className="h-4 w-4" /> Kirim Pesan</Button>
            </form>
          </Card>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Pesan Terkirim</h3>
            {messages.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada pesan.</p> : (
              <ul className="mt-3 space-y-2.5">
                {messages.map((m) => (
                  <li key={m.id} className="rounded-2xl bg-mist/60 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2"><Badge tone="blue">{m.sender_role === 'orang_tua' ? 'Orang tua/wali' : 'Siswa'}</Badge><span className="text-[11.5px] text-muted">{fmtDate(m.created_at, true)}</span>{m.is_read && <Badge tone="green">Dibaca</Badge>}</div>
                    <p className="mt-1.5 text-[14px] font-semibold text-navy">{m.subject}</p>
                    <p className="mt-0.5 whitespace-pre-line text-[13.5px] text-slate-700">{m.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Modal open={!!submitFor} onClose={() => setSubmitFor(null)} title="Kumpulkan Tugas" description={submitFor?.title} size="md" footer={<><Button variant="outline" onClick={() => setSubmitFor(null)} disabled={busy}>Batal</Button><Button onClick={submit} loading={busy}><Icon name="send" className="h-4 w-4" /> Kumpulkan</Button></>}>
        <div className="space-y-4">
          <Field label="Jawaban / ringkasan pekerjaan" hint="Tulis jawaban Anda di sini.">
            <Textarea rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Tulis jawaban atau ringkasan pekerjaan…" />
          </Field>
          <Field label="Tautan berkas (opsional)" hint="Tempel tautan Google Drive/OneDrive atau URL https:// lain.">
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
          </Field>
          <p className="text-xs text-muted">Tugas yang sudah dinilai tidak dapat diubah. Anda dapat memperbarui jawaban selama belum dinilai.</p>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------------- Guru view -------------------------------- */
function GuruPanel({ g, onChanged }: { g: any; onChanged: () => void }) {
  const toast = useToast();
  const [tab, setTab] = useState('jadwal');
  const [busy, setBusy] = useState(false);
  const classes: any[] = g.classes || [];
  const subjects: any[] = g.subjects || [];
  const students: any[] = g.students || [];

  // Attendance
  const [attClass, setAttClass] = useState('');
  const [attDate, setAttDate] = useState(todayStr());
  const [att, setAtt] = useState<Record<number, { status: string; note: string }>>({});
  useEffect(() => {
    if (!attClass && classes.length) setAttClass(String(classes[0].id));
  }, [classes, attClass]);
  const classStudents = students.filter((s) => String(s.class_id) === String(attClass));
  useEffect(() => {
    const init: Record<number, { status: string; note: string }> = {};
    classStudents.forEach((s) => { init[s.id] = att[s.id] || { status: 'hadir', note: '' }; });
    setAtt(init);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attClass, students.length]);

  const saveAttendance = async () => {
    if (!attClass) return toast.error('Pilih kelas.');
    if (!classStudents.length) return toast.error('Tidak ada siswa pada kelas ini.');
    setBusy(true);
    try {
      const records = classStudents.map((s) => ({ student_id: s.id, status: att[s.id]?.status || 'hadir', note: att[s.id]?.note || '' }));
      const res = await post<any>('/api/portal', { action: 'attendance:save', class_id: Number(attClass), date: attDate, records });
      toast.success(`Absensi tersimpan untuk ${res.saved} siswa.`);
      onChanged();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan absensi.');
    } finally {
      setBusy(false);
    }
  };

  // Journal
  const [jr, setJr] = useState({ class_id: '', subject_id: '', date: todayStr(), topic: '', activity: '', notes: '' });
  const saveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jr.class_id || !jr.subject_id || !jr.topic.trim()) return toast.error('Kelas, mapel, dan materi wajib diisi.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'journal:create', ...jr });
      toast.success('Jurnal mengajar tersimpan.');
      setJr({ class_id: jr.class_id, subject_id: jr.subject_id, date: todayStr(), topic: '', activity: '', notes: '' });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan jurnal.');
    } finally {
      setBusy(false);
    }
  };

  // Material
  const [mt, setMt] = useState({ title: '', class_id: '', subject_id: '', description: '', link_url: '', video_url: '' });
  const saveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mt.title.trim() || !mt.class_id) return toast.error('Judul dan kelas wajib diisi.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'material:create', ...mt });
      toast.success('Materi pembelajaran tersimpan.');
      setMt({ title: '', class_id: mt.class_id, subject_id: mt.subject_id, description: '', link_url: '', video_url: '' });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan materi.');
    } finally {
      setBusy(false);
    }
  };

  // Assignment
  const [as, setAs] = useState({ title: '', class_id: '', subject_id: '', due_at: '', max_score: '100', description: '' });
  const saveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!as.title.trim() || !as.class_id) return toast.error('Judul dan kelas wajib diisi.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'assignment:create', ...as, due_at: as.due_at ? new Date(as.due_at).toISOString() : null, max_score: Number(as.max_score) || 100 });
      toast.success('Tugas dibuat dan langsung tampil di portal siswa.');
      setAs({ title: '', class_id: as.class_id, subject_id: as.subject_id, due_at: '', max_score: '100', description: '' });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membuat tugas.');
    } finally {
      setBusy(false);
    }
  };

  // Grading
  const [grades, setGrades] = useState<Record<number, { score: string; feedback: string }>>({});
  const gradeSubmission = async (sub: any) => {
    const gval = grades[sub.id];
    if (!gval || gval.score === '') return toast.error('Masukkan nilai terlebih dahulu.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'submission:grade', id: sub.id, score: Number(gval.score), feedback: gval.feedback || '' });
      toast.success('Nilai tersimpan dan siswa menerima notifikasi.');
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan nilai.');
    } finally {
      setBusy(false);
    }
  };

  // Grade input
  const [gr, setGr] = useState({ student_id: '', subject_id: '', semester: '', component: 'Sumatif Harian', score: '', weight: '100', note: '' });
  const saveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gr.student_id || !gr.subject_id || gr.score === '') return toast.error('Siswa, mapel, dan nilai wajib diisi.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'grade:create', ...gr, score: Number(gr.score), weight: Number(gr.weight) || 100 });
      toast.success('Nilai siswa tersimpan.');
      setGr({ ...gr, score: '', note: '' });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan nilai.');
    } finally {
      setBusy(false);
    }
  };

  const classOptions = classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>);
  const subjectOptions = subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>);

  // Permission requests & guardian messages (homeroom classes)
  const permList: any[] = g.permission_requests || [];
  const pendingPerms = permList.filter((x) => x.status === 'pending');
  const msgList: any[] = g.messages || [];
  const unreadMsgs = msgList.filter((m) => !m.is_read).length;
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [busyPerm, setBusyPerm] = useState<number | null>(null);

  const reviewPermission = async (id: number, status: 'approved' | 'rejected') => {
    setBusyPerm(id);
    try {
      await post('/api/portal', { action: 'permission:review', id, status, review_note: reviewNotes[id] || '' });
      toast.success(status === 'approved' ? 'Pengajuan izin disetujui.' : 'Pengajuan izin ditolak.');
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memproses pengajuan izin.');
    } finally {
      setBusyPerm(null);
    }
  };

  const markMessageRead = async (id: number) => {
    try {
      await post('/api/portal', { action: 'message:read', id });
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menandai pesan.');
    }
  };

  // Downloadable recaps (attendance & grades of the classes this teacher is assigned to)
  const attRows: any[] = g.attendance || [];
  const gradeRows: any[] = g.grades || [];
  const studentName = (id: number) => students.find((s) => s.id === id)?.full_name || `#${id}`;
  const attendanceRecap = students.map((st) => {
    const rows = attRows.filter((a) => a.student_id === st.id);
    const count = (status: string) => rows.filter((a) => a.status === status).length;
    return { Nama: st.full_name, NIS: st.nis || '', Kelas: classes.find((c) => c.id === st.class_id)?.name || '', Hadir: count('hadir'), Izin: count('izin'), Sakit: count('sakit'), Alpa: count('alpa'), Terlambat: count('terlambat'), 'Total catatan': rows.length };
  });
  const gradeRecap = gradeRows.map((gr2) => ({ Nama: studentName(gr2.student_id), Mapel: gr2.subjects?.name || '', Semester: gr2.semester || '', Komponen: gr2.component || '', Nilai: gr2.score, Bobot: gr2.weight, Catatan: gr2.note || '' }));

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-navy">Ruang Mengajar Guru</h2>
            <p className="mt-1 text-sm text-muted">{classes.length} kelas yang Anda ampu · {g.schedules?.length || 0} jadwal mengajar · {g.assignments?.length || 0} tugas dibuat</p>
          </div>
          <Badge tone="blue">{g.homeroom_class_ids?.length ? `${g.homeroom_class_ids.length} kelas wali` : 'Guru mapel'}</Badge>
        </div>
        {classes.length === 0 && (
          <Notice tone="gold" className="mt-4">Anda belum ditugaskan pada kelas mana pun. Admin akademik perlu menetapkan Anda sebagai wali kelas atau guru pengampu pada jadwal pelajaran.</Notice>
        )}
      </Card>

      <Tabs tabs={[{ key: 'jadwal', label: 'Jadwal Mengajar' }, { key: 'absensi', label: 'Absensi' }, { key: 'jurnal', label: 'Jurnal' }, { key: 'materi', label: 'Materi' }, { key: 'tugas', label: 'Tugas & Nilai' }, { key: 'nilai', label: 'Input Nilai' }, { key: 'rekap', label: 'Rekap' }]} active={tab} onChange={setTab} />

      {tab === 'jadwal' && (
        <Card className="overflow-hidden p-0">
          {(g.schedules || []).length === 0 ? <EmptyState className="m-4" icon="calendar" title="Belum ada jadwal mengajar" description="Jadwal yang ditetapkan admin akademik akan tampil di sini." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead><tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted"><th className="px-4 py-3">Hari</th><th className="px-4 py-3">Jam</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Mapel</th><th className="px-4 py-3">Ruang</th></tr></thead>
                <tbody>
                  {g.schedules.map((s: any) => (
                    <tr key={s.id} className="border-b border-line/70 last:border-0"><td className="px-4 py-3 font-semibold text-navy">{s.day}</td><td className="px-4 py-3 text-slate-600">{s.start_time}–{s.end_time}</td><td className="px-4 py-3 text-slate-700">{s.classes?.name}</td><td className="px-4 py-3 text-slate-700">{s.subjects?.name}</td><td className="px-4 py-3 text-slate-600">{s.room || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'absensi' && (
        <Card className="p-6">
          <SectionHeading eyebrow="Kehadiran" title="Isi Absensi Siswa" description="Pilih kelas dan tanggal, tandai kehadiran setiap siswa, lalu simpan. Menyimpan ulang pada tanggal yang sama akan mengganti data sebelumnya (tercatat di audit log)." />
          <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto]">
            <Field label="Kelas"><Select value={attClass} onChange={(e) => setAttClass(e.target.value)}><option value="">— Pilih kelas —</option>{classOptions}</Select></Field>
            <Field label="Tanggal"><Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} /></Field>
            <div className="flex items-end"><Button onClick={saveAttendance} loading={busy} className="w-full"><Icon name="save" className="h-4 w-4" /> Simpan Absensi</Button></div>
          </div>
          {classStudents.length === 0 ? <p className="mt-4 rounded-2xl bg-mist px-4 py-5 text-sm text-muted">Pilih kelas untuk melihat daftar siswa.</p> : (
            <div className="mt-4 space-y-2">
              {classStudents.map((s) => (
                <div key={s.id} className="grid gap-2 rounded-2xl border border-line p-3 sm:grid-cols-[1fr_160px_1fr] sm:items-center">
                  <p className="text-[14px] font-semibold text-navy">{s.full_name} <span className="text-xs font-normal text-muted">· {s.nis || '—'}</span></p>
                  <Select value={att[s.id]?.status || 'hadir'} onChange={(e) => setAtt((a) => ({ ...a, [s.id]: { status: e.target.value, note: a[s.id]?.note || '' } }))} aria-label={`Status kehadiran ${s.full_name}`}>
                    {ATT.map((x) => <option key={x} value={x}>{statusLabel(x)}</option>)}
                  </Select>
                  <Input value={att[s.id]?.note || ''} onChange={(e) => setAtt((a) => ({ ...a, [s.id]: { status: a[s.id]?.status || 'hadir', note: e.target.value } }))} placeholder="Catatan (opsional)" aria-label={`Catatan ${s.full_name}`} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'jurnal' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Tulis Jurnal Mengajar</h3>
            <form onSubmit={saveJournal} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kelas" required><Select value={jr.class_id} onChange={(e) => setJr((f) => ({ ...f, class_id: e.target.value }))}><option value="">— Pilih —</option>{classOptions}</Select></Field>
                <Field label="Mapel" required><Select value={jr.subject_id} onChange={(e) => setJr((f) => ({ ...f, subject_id: e.target.value }))}><option value="">— Pilih —</option>{subjectOptions}</Select></Field>
                <Field label="Tanggal"><Input type="date" value={jr.date} onChange={(e) => setJr((f) => ({ ...f, date: e.target.value }))} /></Field>
                <Field label="Materi/topik" required><Input value={jr.topic} onChange={(e) => setJr((f) => ({ ...f, topic: e.target.value }))} placeholder="Topik pembelajaran" /></Field>
              </div>
              <Field label="Aktivitas pembelajaran"><Textarea rows={2} value={jr.activity} onChange={(e) => setJr((f) => ({ ...f, activity: e.target.value }))} /></Field>
              <Field label="Catatan"><Textarea rows={2} value={jr.notes} onChange={(e) => setJr((f) => ({ ...f, notes: e.target.value }))} /></Field>
              <Button type="submit" loading={busy}><Icon name="save" className="h-4 w-4" /> Simpan Jurnal</Button>
            </form>
          </Card>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Jurnal Terbaru</h3>
            {(g.journals || []).length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada jurnal.</p> : (
              <ul className="mt-3 space-y-2.5">
                {g.journals.map((j: any) => (
                  <li key={j.id} className="rounded-2xl bg-mist/60 px-4 py-3">
                    <p className="text-[11.5px] text-muted">{fmtDate(j.date)} · {j.classes?.name} · {j.subjects?.name}</p>
                    <p className="mt-0.5 text-[14px] font-semibold text-navy">{j.topic}</p>
                    {j.activity && <p className="mt-0.5 text-[13px] text-slate-600">{j.activity}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'materi' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Unggah Materi Pembelajaran</h3>
            <form onSubmit={saveMaterial} className="mt-4 space-y-3.5">
              <Field label="Judul materi" required><Input value={mt.title} onChange={(e) => setMt((f) => ({ ...f, title: e.target.value }))} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kelas" required><Select value={mt.class_id} onChange={(e) => setMt((f) => ({ ...f, class_id: e.target.value }))}><option value="">— Pilih —</option>{classOptions}</Select></Field>
                <Field label="Mapel"><Select value={mt.subject_id} onChange={(e) => setMt((f) => ({ ...f, subject_id: e.target.value }))}><option value="">— Pilih —</option>{subjectOptions}</Select></Field>
              </div>
              <Field label="Deskripsi"><Textarea rows={2} value={mt.description} onChange={(e) => setMt((f) => ({ ...f, description: e.target.value }))} /></Field>
              <Field label="Tautan materi (https://…)"><Input value={mt.link_url} onChange={(e) => setMt((f) => ({ ...f, link_url: e.target.value }))} placeholder="https://…" /></Field>
              <Field label="Tautan video (https://…)"><Input value={mt.video_url} onChange={(e) => setMt((f) => ({ ...f, video_url: e.target.value }))} placeholder="https://…" /></Field>
              <Button type="submit" loading={busy}><Icon name="upload" className="h-4 w-4" /> Simpan Materi</Button>
            </form>
          </Card>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Materi yang Anda Unggah</h3>
            {(g.materials || []).length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada materi.</p> : (
              <ul className="mt-3 space-y-2.5">
                {g.materials.map((m: any) => (
                  <li key={m.id} className="rounded-2xl bg-mist/60 px-4 py-3">
                    <p className="text-[11.5px] text-muted">{m.classes?.name} · {m.subjects?.name || 'Umum'} · {fmtDate(m.created_at)}</p>
                    <p className="mt-0.5 text-[14px] font-semibold text-navy">{m.title}</p>
                    {m.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-slate-600">{m.description}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'tugas' && (
        <div className="space-y-5">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Buat Tugas Baru</h3>
            <form onSubmit={saveAssignment} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Judul tugas" required className="sm:col-span-2"><Input value={as.title} onChange={(e) => setAs((f) => ({ ...f, title: e.target.value }))} /></Field>
                <Field label="Kelas" required><Select value={as.class_id} onChange={(e) => setAs((f) => ({ ...f, class_id: e.target.value }))}><option value="">— Pilih —</option>{classOptions}</Select></Field>
                <Field label="Mapel"><Select value={as.subject_id} onChange={(e) => setAs((f) => ({ ...f, subject_id: e.target.value }))}><option value="">— Pilih —</option>{subjectOptions}</Select></Field>
                <Field label="Tenggat"><Input type="datetime-local" value={as.due_at} onChange={(e) => setAs((f) => ({ ...f, due_at: e.target.value }))} /></Field>
                <Field label="Nilai maksimal"><Input type="number" value={as.max_score} onChange={(e) => setAs((f) => ({ ...f, max_score: e.target.value }))} /></Field>
              </div>
              <Field label="Instruksi (HTML dasar diizinkan)"><Textarea rows={3} value={as.description} onChange={(e) => setAs((f) => ({ ...f, description: e.target.value }))} placeholder="<p>Kerjakan…</p>" /></Field>
              <Button type="submit" loading={busy}><Icon name="plus" className="h-4 w-4" /> Buat Tugas</Button>
            </form>
          </Card>

          {(g.assignments || []).length === 0 ? <EmptyState icon="list" title="Belum ada tugas dibuat" description="Tugas yang Anda buat akan tampil di sini beserta pengumpulan siswa untuk dinilai." /> : g.assignments.map((a: any) => {
            const subs = (g.submissions || []).filter((s: any) => s.assignment_id === a.id);
            return (
              <Card key={a.id} className="p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="blue">{a.classes?.name}</Badge>
                  <Badge tone="slate">{a.subjects?.name || 'Umum'}</Badge>
                  <span className="text-xs text-muted">Tenggat {fmtDate(a.due_at, true)} · maks {a.max_score}</span>
                </div>
                <h3 className="mt-2 text-[16px] font-bold text-navy">{a.title}</h3>
                <p className="mt-1 text-[13px] text-muted">{subs.length} pengumpulan · {subs.filter((s: any) => s.status === 'graded').length} dinilai</p>
                {subs.length === 0 ? <p className="mt-3 rounded-2xl bg-mist px-4 py-4 text-sm text-muted">Belum ada siswa yang mengumpulkan.</p> : (
                  <div className="mt-4 space-y-3">
                    {subs.map((s: any) => (
                      <div key={s.id} className="rounded-2xl border border-line p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[14px] font-bold text-navy">{s.student_name}</p>
                          <Badge tone={statusTone(s.status)} dot>{statusLabel(s.status)}</Badge>
                        </div>
                        <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">{s.content || '—'}</p>
                        {s.file_url && <a href={s.file_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[13px] font-semibold text-academic hover:underline">Buka tautan jawaban</a>}
                        <p className="mt-1 text-[11.5px] text-muted">Dikumpulkan {fmtDate(s.submitted_at, true)}</p>
                        {s.status === 'graded' ? (
                          <p className="mt-2 text-[13px] text-slate-600"><strong className="text-navy">Nilai {Number(s.score)}/{a.max_score}</strong>{s.feedback ? ` — ${s.feedback}` : ''}</p>
                        ) : (
                          <div className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr_auto]">
                            <Input type="number" min={0} max={a.max_score} placeholder={`0–${a.max_score}`} value={grades[s.id]?.score ?? ''} onChange={(e) => setGrades((gr2) => ({ ...gr2, [s.id]: { score: e.target.value, feedback: gr2[s.id]?.feedback || '' } }))} aria-label={`Nilai ${s.student_name}`} />
                            <Input placeholder="Umpan balik (opsional)" value={grades[s.id]?.feedback ?? ''} onChange={(e) => setGrades((gr2) => ({ ...gr2, [s.id]: { score: gr2[s.id]?.score || '', feedback: e.target.value } }))} aria-label={`Umpan balik ${s.student_name}`} />
                            <Button size="sm" onClick={() => gradeSubmission(s)} loading={busy}><Icon name="save" className="h-4 w-4" /> Nilai</Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'nilai' && (
        <Card className="p-6">
          <SectionHeading eyebrow="Penilaian" title="Input Nilai Siswa" description="Nilai tersimpan per komponen. Siswa dan wali terverifikasi dapat melihat nilai yang telah diinput. Rapor digital belum aktif." />
          <form onSubmit={saveGrade} className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Siswa" required>
              <Select value={gr.student_id} onChange={(e) => setGr((f) => ({ ...f, student_id: e.target.value }))}>
                <option value="">— Pilih siswa —</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({classes.find((c) => c.id === s.class_id)?.name || '—'})</option>)}
              </Select>
            </Field>
            <Field label="Mata pelajaran" required><Select value={gr.subject_id} onChange={(e) => setGr((f) => ({ ...f, subject_id: e.target.value }))}><option value="">— Pilih —</option>{subjectOptions}</Select></Field>
            <Field label="Semester"><Input value={gr.semester} onChange={(e) => setGr((f) => ({ ...f, semester: e.target.value }))} placeholder="Ganjil 2026/2027" /></Field>
            <Field label="Komponen penilaian"><Input value={gr.component} onChange={(e) => setGr((f) => ({ ...f, component: e.target.value }))} /></Field>
            <Field label="Nilai (0–100)" required><Input type="number" min={0} max={100} value={gr.score} onChange={(e) => setGr((f) => ({ ...f, score: e.target.value }))} /></Field>
            <Field label="Bobot"><Input type="number" value={gr.weight} onChange={(e) => setGr((f) => ({ ...f, weight: e.target.value }))} /></Field>
            <Field label="Catatan" className="sm:col-span-2"><Input value={gr.note} onChange={(e) => setGr((f) => ({ ...f, note: e.target.value }))} /></Field>
            <div className="flex items-end"><Button type="submit" loading={busy} className="w-full"><Icon name="save" className="h-4 w-4" /> Simpan Nilai</Button></div>
          </form>
        </Card>
      )}

      {tab === 'izin' && (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Pengajuan Izin Siswa {pendingPerms.length > 0 && <Badge tone="amber">{pendingPerms.length} menunggu</Badge>}</h3>
            <p className="mt-1 text-[13px] text-muted">Hanya wali kelas yang dapat memutuskan pengajuan izin kelasnya.</p>
            {permList.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada pengajuan izin dari siswa kelas Anda.</p> : (
              <ul className="mt-4 space-y-3">
                {permList.map((x) => (
                  <li key={x.id} className="rounded-2xl border border-line p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={x.type === 'sakit' ? 'amber' : 'blue'}>{x.type}</Badge>
                      <Badge tone={statusTone(x.status)} dot>{statusLabel(x.status)}</Badge>
                      <span className="text-[12px] text-muted">{fmtDate(x.start_date)}{x.end_date && x.end_date !== x.start_date ? ` – ${fmtDate(x.end_date)}` : ''}</span>
                      <span className="text-[12px] text-muted">· {x.submitted_role === 'orang_tua' ? 'orang tua/wali' : 'siswa'}</span>
                    </div>
                    <p className="mt-1.5 text-[14px] font-semibold text-navy">{studentName(x.student_id)}</p>
                    <p className="mt-0.5 text-[13.5px] text-slate-700">{x.reason}</p>
                    {x.status === 'pending' ? (
                      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                        <Input value={reviewNotes[x.id] || ''} onChange={(e) => setReviewNotes((n) => ({ ...n, [x.id]: e.target.value }))} placeholder="Catatan (opsional)" aria-label={`Catatan untuk ${studentName(x.student_id)}`} />
                        <Button size="sm" onClick={() => reviewPermission(x.id, 'approved')} loading={busyPerm === x.id}><Icon name="check" className="h-4 w-4" /> Setujui</Button>
                        <Button size="sm" variant="outline" onClick={() => reviewPermission(x.id, 'rejected')} disabled={busyPerm === x.id}>Tolak</Button>
                      </div>
                    ) : (
                      <p className="mt-2 text-[12.5px] text-slate-600">Diputuskan oleh {x.reviewed_by || 'wali kelas'}{x.review_note ? ` — ${x.review_note}` : ''}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-6">
            <h3 className="text-[15px] font-bold text-navy">Pesan dari Wali / Siswa {unreadMsgs > 0 && <Badge tone="amber">{unreadMsgs} baru</Badge>}</h3>
            {msgList.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada pesan dari wali atau siswa kelas Anda.</p> : (
              <ul className="mt-4 space-y-3">
                {msgList.map((m) => (
                  <li key={m.id} className={cn('rounded-2xl border p-4', m.is_read ? 'border-line bg-white' : 'border-academic/20 bg-softblue/50')}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{m.sender_role === 'orang_tua' ? 'Orang tua/wali' : 'Siswa'}</Badge>
                      <span className="text-[12px] text-muted">{m.sender_name} · {studentName(m.student_id)} · {fmtDate(m.created_at, true)}</span>
                    </div>
                    <p className="mt-1.5 text-[14px] font-semibold text-navy">{m.subject}</p>
                    <p className="mt-0.5 whitespace-pre-line text-[13.5px] text-slate-700">{m.message}</p>
                    {!m.is_read && <Button size="sm" variant="soft" className="mt-2" onClick={() => markMessageRead(m.id)}>Tandai dibaca</Button>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'rekap' && (
        <div className="space-y-5">
          <Card className="p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h3 className="text-[15px] font-bold text-navy">Rekap Absensi Kelas yang Anda Ampu</h3><p className="mt-1 text-[13px] text-muted">{students.length} siswa · {attRows.length} catatan kehadiran tersimpan.</p></div>
              <Button size="sm" variant="outline" onClick={() => downloadCsv(`rekap-absensi-${todayStr()}.csv`, attendanceRecap)} disabled={!students.length}><Icon name="download" className="h-4 w-4" /> Unduh CSV</Button>
            </div>
            {students.length === 0 ? <p className="mt-4 text-sm text-muted">Belum ada siswa pada kelas yang Anda ampu.</p> : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead><tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted"><th className="px-3 py-2.5">Siswa</th><th className="px-3 py-2.5">Kelas</th><th className="px-3 py-2.5">Hadir</th><th className="px-3 py-2.5">Izin</th><th className="px-3 py-2.5">Sakit</th><th className="px-3 py-2.5">Alpa</th><th className="px-3 py-2.5">Terlambat</th></tr></thead>
                  <tbody>
                    {attendanceRecap.map((r) => (
                      <tr key={r.Nama} className="border-b border-line/70 last:border-0"><td className="px-3 py-2.5 font-semibold text-navy">{r.Nama}</td><td className="px-3 py-2.5 text-slate-600">{r.Kelas || '—'}</td><td className="px-3 py-2.5">{r.Hadir}</td><td className="px-3 py-2.5">{r.Izin}</td><td className="px-3 py-2.5">{r.Sakit}</td><td className="px-3 py-2.5">{r.Alpa}</td><td className="px-3 py-2.5">{r.Terlambat}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card className="p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h3 className="text-[15px] font-bold text-navy">Rekap Nilai</h3><p className="mt-1 text-[13px] text-muted">{gradeRows.length} catatan nilai untuk siswa kelas Anda.</p></div>
              <Button size="sm" variant="outline" onClick={() => downloadCsv(`rekap-nilai-${todayStr()}.csv`, gradeRecap)} disabled={!gradeRows.length}><Icon name="download" className="h-4 w-4" /> Unduh CSV</Button>
            </div>
            {gradeRows.length === 0 ? <p className="mt-4 text-sm text-muted">Belum ada nilai yang tercatat.</p> : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead><tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted"><th className="px-3 py-2.5">Siswa</th><th className="px-3 py-2.5">Mapel</th><th className="px-3 py-2.5">Semester</th><th className="px-3 py-2.5">Komponen</th><th className="px-3 py-2.5">Nilai</th></tr></thead>
                  <tbody>
                    {gradeRecap.slice(0, 50).map((r, i) => (
                      <tr key={i} className="border-b border-line/70 last:border-0"><td className="px-3 py-2.5 font-semibold text-navy">{r.Nama}</td><td className="px-3 py-2.5 text-slate-600">{r.Mapel}</td><td className="px-3 py-2.5 text-slate-600">{r.Semester || '—'}</td><td className="px-3 py-2.5 text-slate-600">{r.Komponen}</td><td className="px-3 py-2.5 font-bold text-navy">{Number(r.Nilai)}</td></tr>
                    ))}
                  </tbody>
                </table>
                {gradeRecap.length > 50 && <p className="mt-2 text-xs text-muted">Menampilkan 50 dari {gradeRecap.length} catatan. Unduh CSV untuk data lengkap.</p>}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

/* --------------------------------- Main page -------------------------------- */
export default function PortalHome() {
  const { me, can, refreshMe } = useAuth();
  const [studentId, setStudentId] = useState('');
  const q = `/api/portal${studentId ? `?student_id=${studentId}` : ''}`;
  const { data, loading, error, reload } = useFetch<any>(q, [studentId]);
  const toast = useToast();

  const roles: string[] = me?.roles || [];
  const hasPortalRole = roles.some((r) => ['guru', 'tendik', 'pustakawan', 'ppid'].includes(r));
  const isStudentOnly = roles.length > 0 && roles.every((r) => ['siswa', 'orang_tua'].includes(r));

  const markRead = async (id: number) => {
    try {
      await post('/api/notifications', { action: 'read', id });
      reload();
      void refreshMe();
    } catch {
      toast.error('Gagal menandai notifikasi.');
    }
  };

  if (isStudentOnly) {
    return (
      <div className="space-y-5">
        <Seo title="Portal — SMP Negeri 1 Amlapura" noindex />
        <Card className="p-6 sm:p-8">
          <EmptyState
            icon="info"
            title="Portal siswa dan orang tua tidak diaktifkan"
            description="Website sekolah ini tidak menyediakan akun siswa, portal siswa, maupun voting. Informasi sekolah, pengumuman, agenda, dan layanan dapat diakses melalui halaman publik. Akun Anda tetap tersimpan, tetapi tidak menampilkan data apa pun di sini."
            action={<LinkButton to="/" size="sm" variant="primary">Kembali ke beranda</LinkButton>}
          />
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-24 rounded-3xl" />
        <div className="grid gap-5 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-3xl" />)}</div>
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    );
  }
  if (error || !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const children: any[] = data.children || [];
  const selectedChild = children.find((c) => String(c.id) === String(studentId)) || children[0];
  const announcements: any[] = data.announcements || [];
  const agendas: any[] = data.agendas || [];
  const notifications: any[] = data.notifications || [];
  const isOrtuOnly = roles.includes('orang_tua') && !roles.includes('siswa');

  return (
    <div className="space-y-6">
      <Seo title="Portal Warga Sekolah — SMP Negeri 1 Amlapura" noindex />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-academic">Portal Warga Sekolah</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy sm:text-3xl">Halo, {data.profile?.full_name?.split(' ')[0] || 'Pengguna'}</h1>
          <p className="mt-1 text-sm text-muted">Data yang tampil di portal ini hanya data milik Anda atau anak yang terhubung dan terverifikasi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('dashboard.view') && <LinkButton to="/admin" variant="primary" size="sm"><Icon name="dashboard" className="h-4 w-4" /> Buka Admin Control Center</LinkButton>}
          <Button variant="outline" size="sm" onClick={reload}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
        </div>
      </div>

      {!hasPortalRole && (
        <Card className="p-6">
          <EmptyState icon="user" title="Akun Anda belum memiliki role portal" description="Akun tanpa role (mis. hasil login Google pertama kali) tidak memiliki akses apa pun secara default. Hubungi admin sekolah untuk penugasan role." action={<LinkButton to="/kontak" size="sm" variant="outline">Hubungi Sekolah</LinkButton>} />
        </Card>
      )}

      {/* Common info row */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name="megaphone" className="h-4 w-4 text-academic" /> Pengumuman</h2>
          {announcements.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada pengumuman untuk Anda.</p> : (
            <ul className="mt-3 space-y-3">
              {announcements.slice(0, 4).map((a) => (
                <li key={a.id} className="rounded-2xl bg-mist/60 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">{a.priority !== 'normal' && <Badge tone={a.priority === 'urgent' ? 'red' : 'amber'}>{a.priority === 'urgent' ? 'Penting' : 'Prioritas'}</Badge>}<span className="text-[11px] text-muted">{fmtDate(a.created_at)}</span></div>
                  <p className="mt-1 text-[13.5px] font-bold leading-snug text-navy">{a.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-slate-600">{String(a.body || '').replace(/<[^>]*>/g, ' ').slice(0, 140)}</p>
                  {a.cta_url && <Link to={a.cta_url} className="mt-1 inline-block text-[12.5px] font-semibold text-academic hover:underline">{a.cta_label || 'Selengkapnya'}</Link>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name="calendar" className="h-4 w-4 text-academic" /> Agenda Terdekat</h2>
          {agendas.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada agenda terjadwal.</p> : (
            <ul className="mt-3 space-y-2.5">
              {agendas.map((a) => (
                <li key={a.id} className="flex gap-3 rounded-2xl bg-mist/60 px-4 py-3">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-navy text-white"><span className="text-sm font-bold leading-none">{new Date(a.start_at).getDate()}</span><span className="text-[9px] font-bold uppercase text-gold">{new Date(a.start_at).toLocaleDateString('id-ID', { month: 'short' })}</span></div>
                  <div className="min-w-0"><p className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-navy">{a.title}</p><p className="text-[11.5px] text-muted">{fmtDate(a.start_at, true)} · {a.location || 'Lokasi menyusul'}</p></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Icon name="bell" className="h-4 w-4 text-academic" /> Notifikasi</h2>
          {notifications.length === 0 ? <p className="mt-3 text-sm text-muted">Belum ada notifikasi.</p> : (
            <ul className="mt-3 space-y-2.5">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id} className={cn('rounded-2xl border px-4 py-3', n.is_read ? 'border-line bg-white' : 'border-academic/20 bg-softblue/50')}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13.5px] font-bold leading-snug text-navy">{n.title}</p>
                    {!n.is_read && <button type="button" onClick={() => markRead(n.id)} className="shrink-0 text-[11px] font-semibold text-academic hover:underline">Tandai dibaca</button>}
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-muted">{fmtDate(n.created_at, true)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {data.guru && <GuruPanel g={data.guru} onChanged={reload} />}

      {data.ops && (
        <Card className="p-6">
          <SectionHeading eyebrow="Operasional" title="Ringkasan Tugas Administrasi" description="Angka di bawah dihitung langsung dari database sesuai modul yang dapat Anda akses." />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Surat masuk', value: data.ops.incoming_letters, icon: 'inbox' },
              { label: 'Surat keluar', value: data.ops.outgoing_letters, icon: 'send' },
              { label: 'Peminjaman fasilitas menunggu', value: data.ops.pending_bookings, icon: 'calendar' },
              { label: 'Pengaduan terbuka', value: data.ops.open_complaints, icon: 'message-square-warning' },
              { label: 'Peminjaman buku aktif', value: data.ops.active_loans, icon: 'library' },
              { label: 'Reservasi menunggu', value: data.ops.pending_reservations, icon: 'book-user' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-mist/40 p-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={s.icon} className="h-4 w-4" /></span>
                <p className="mt-2.5 text-2xl font-bold text-navy">{s.value}</p>
                <p className="text-[11.5px] leading-snug text-muted">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {can('operations.manage') && <LinkButton to="/admin/operations/letters-in" size="sm" variant="soft">Kelola Surat &amp; Operasional</LinkButton>}
            {can('services_queue.manage') && <LinkButton to="/admin/services/complaints" size="sm" variant="outline">Pengaduan</LinkButton>}
            {can('library.manage') && <LinkButton to="/admin/library/circulation" size="sm" variant="outline">Sirkulasi Perpustakaan</LinkButton>}
            {can('admissions.manage') && <LinkButton to="/admin/admissions" size="sm" variant="outline">SPMB / PPDB</LinkButton>}
          </div>
        </Card>
      )}

      {!data.student_data && !data.guru && !data.ops && hasPortalRole && (
        <Card className="p-6">
          <EmptyState icon="info" title="Belum ada data untuk ditampilkan" description="Role Anda belum terhubung ke data siswa, kelas, atau modul operasional. Operator sekolah dapat menautkan akun Anda melalui menu akademik." />
        </Card>
      )}
    </div>
  );
}
