import { useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, Field, Input, SectionHeading, Select, Textarea, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { post } from '../../lib/api';
import { timeAgo } from '../../lib/format';

const ROLES = [
  { value: 'all', label: 'Semua pengguna aktif' },
  { value: 'guru', label: 'Guru' }, { value: 'siswa', label: 'Siswa' }, { value: 'orang_tua', label: 'Orang Tua / Wali' },
  { value: 'tendik', label: 'Tenaga Kependidikan' }, { value: 'pustakawan', label: 'Pustakawan' }, { value: 'editor', label: 'Editor' },
  { value: 'operator', label: 'Operator' }, { value: 'kepala_sekolah', label: 'Kepala Sekolah' }, { value: 'admin', label: 'Administrator' },
];

export default function NotificationsAdmin() {
  const { can, me } = useAuth();
  const toast = useToast();
  const list = useFetch<any>('/api/notifications');
  const [form, setForm] = useState({ title: '', message: '', target_role: 'all', link: '' });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const canBroadcast = can(['users.manage', 'settings.manage']);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.title.trim()) return setError('Judul wajib diisi.');
    if (!form.message.trim()) return setError('Pesan wajib diisi.');
    setSending(true);
    try {
      const res = await post<any>('/api/notifications', { action: 'broadcast', ...form });
      toast.success(`Notifikasi dikirim ke ${res.recipients} pengguna.`);
      setForm({ title: '', message: '', target_role: form.target_role, link: '' });
    } catch (err: any) {
      setError(err?.message || 'Gagal mengirim notifikasi.');
    } finally {
      setSending(false);
    }
  };

  const markAll = async () => {
    try {
      await post('/api/notifications', { action: 'read-all' });
      list.reload();
      toast.success('Semua notifikasi ditandai terbaca.');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memperbarui notifikasi.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Notifikasi</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Notifikasi internal (in-app) untuk warga sekolah. Pengiriman email/push/WhatsApp memerlukan penyedia resmi dan berstatus menunggu konfigurasi.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-6">
          <SectionHeading eyebrow="Inbox" title="Notifikasi Saya" description={me?.user?.email} action={<Button variant="outline" size="sm" onClick={markAll}>Tandai semua terbaca</Button>} />
          {list.loading ? (
            <p className="text-sm text-muted">Memuat…</p>
          ) : (list.data?.data || []).length === 0 ? (
            <EmptyState icon="bell" title="Belum ada notifikasi" description="Notifikasi penilaian, reservasi buku, dan siaran admin akan tampil di sini." />
          ) : (
            <ul className="space-y-2.5">
              {(list.data?.data || []).map((n: any) => (
                <li key={n.id} className={`rounded-2xl border px-4 py-3 ${n.is_read ? 'border-line bg-white' : 'border-academic/20 bg-softblue/60'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13.5px] font-bold text-navy">{n.title}</p>
                    {!n.is_read && <Badge tone="blue">Baru</Badge>}
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-[11px] text-muted">{timeAgo(n.created_at)}{n.link ? ` · ${n.link}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <SectionHeading eyebrow="Siaran" title="Kirim Notifikasi" description="Notifikasi in-app akan muncul pada ikon lonceng pengguna sesuai target role." />
          {!canBroadcast ? (
            <EmptyState icon="lock" title="Akses ditolak" description="Pengiriman siaran memerlukan izin users.manage atau settings.manage." />
          ) : (
            <form onSubmit={send} className="space-y-4" noValidate>
              {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}
              <Field label="Judul" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} maxLength={160} placeholder="Contoh: Rapat orang tua/wali" /></Field>
              <Field label="Pesan" required><Textarea rows={4} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} maxLength={1000} placeholder="Isi notifikasi singkat dan jelas." /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Target penerima">
                  <Select value={form.target_role} onChange={(e) => setForm((f) => ({ ...f, target_role: e.target.value }))}>
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </Select>
                </Field>
                <Field label="Tautan (opsional)"><Input value={form.link} onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))} placeholder="/portal" /></Field>
              </div>
              <Button type="submit" loading={sending}><Icon name="send" className="h-4 w-4" /> Kirim Notifikasi</Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
