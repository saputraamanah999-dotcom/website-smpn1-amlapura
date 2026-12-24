import { useState } from 'react';
import Icon from '../../components/Icon';
import { Avatar, Badge, Button, Card, Checkbox, EmptyState, ErrorState, Field, Input, Modal, Pagination, Select, Skeleton, useToast } from '../../components/ui';
import { useFetch, useDebounced } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { get, post, qs } from '../../lib/api';
import { downloadCsv, fmtDate } from '../../lib/format';

const ROLE_OPTIONS = [
  { value: 'super_admin', label: 'Super Admin' }, { value: 'admin', label: 'Administrator Website' }, { value: 'kepala_sekolah', label: 'Kepala Sekolah' },
  { value: 'wakasek', label: 'Wakil Kepala Sekolah' }, { value: 'operator', label: 'Operator' }, { value: 'editor', label: 'Editor / Redaksi' },
  { value: 'guru', label: 'Guru' }, { value: 'tendik', label: 'Tenaga Kependidikan' }, { value: 'pustakawan', label: 'Pustakawan' },
  { value: 'ppid', label: 'Petugas PPID' }, { value: 'siswa', label: 'Siswa' }, { value: 'orang_tua', label: 'Orang Tua / Wali' },
];
const roleLabel = (r: string) => ROLE_OPTIONS.find((o) => o.value === r)?.label || r;

export default function UsersAdmin() {
  const { can, me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 350);
  const [tick, setTick] = useState(0);
  const { data, loading, error, reload } = useFetch<any>(can('users.manage') ? `/api/users${qs({ page, search: debounced })}` : null, [page, debounced, tick]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ full_name: '', email: '', password: '', role: 'guru' });
  const [createError, setCreateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [rolesUser, setRolesUser] = useState<any | null>(null);
  const [rolesSel, setRolesSel] = useState<string[]>([]);
  const [tempPw, setTempPw] = useState<{ email: string; password: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!can('users.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Manajemen pengguna memerlukan izin users.manage (Super Admin)." />
      </Card>
    );
  }

  const users: any[] = data?.data || [];
  const canRoles = can('roles.manage');

  const createUser = async () => {
    setCreateError(null);
    if (!createForm.full_name.trim()) return setCreateError('Nama lengkap wajib diisi.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(createForm.email)) return setCreateError('Email tidak valid.');
    if (createForm.password.length < 8) return setCreateError('Kata sandi minimal 8 karakter.');
    setSaving(true);
    try {
      await post('/api/users', { action: 'create-user', ...createForm });
      toast.success('Akun berhasil dibuat.');
      setCreateOpen(false);
      setCreateForm({ full_name: '', email: '', password: '', role: 'guru' });
      setTick((t) => t + 1);
    } catch (e: any) {
      setCreateError(e?.message || 'Gagal membuat akun.');
    } finally {
      setSaving(false);
    }
  };

  const openRoles = (u: any) => {
    setRolesUser(u);
    setRolesSel(u.roles || []);
  };

  const saveRoles = async () => {
    if (!rolesUser) return;
    setSaving(true);
    try {
      await post('/api/users', { action: 'set-roles', user_id: rolesUser.id, roles: rolesSel });
      toast.success('Role pengguna diperbarui.');
      setRolesUser(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memperbarui role.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: any) => {
    setBusyId(u.id);
    try {
      await post('/api/users', { action: 'set-active', user_id: u.id, is_active: !u.is_active });
      toast.success(u.is_active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengubah status akun.');
    } finally {
      setBusyId(null);
    }
  };

  const resetPassword = async (u: any) => {
    if (!window.confirm(`Buat kata sandi sementara baru untuk ${u.email}? Kata sandi lama tidak berlaku lagi.`)) return;
    setBusyId(u.id);
    try {
      const res = await post<any>('/api/users', { action: 'reset-password', user_id: u.id });
      setTempPw({ email: u.email, password: res.temp_password });
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mereset kata sandi.');
    } finally {
      setBusyId(null);
    }
  };

  const unlockLogin = async (u: any) => {
    setBusyId(u.id);
    try {
      await post('/api/core?op=login', { action: 'unlock', email: u.email });
      toast.success(`Kunci login untuk ${u.email} direset. Pengguna bisa mencoba masuk lagi.`);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mereset kunci login.');
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    downloadCsv(`pengguna-${new Date().toISOString().slice(0, 10)}.csv`, users.map((u) => ({ nama: u.full_name, email: u.email, role: (u.roles || []).join(', '), aktif: u.is_active ? 'ya' : 'tidak', dibuat: fmtDate(u.created_at) })));
    toast.success('CSV pengguna diunduh.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Pengguna</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Akun dibuat oleh admin (tanpa registrasi mandiri). Role dan izin bersifat default-deny dan setiap perubahan tercatat di audit log.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}><Icon name="download" className="h-4 w-4" /> Export CSV</Button>
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
          <Button size="sm" onClick={() => { setCreateError(null); setCreateOpen(true); }}><Icon name="user-plus" className="h-4 w-4" /> Buat Akun</Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama atau email…" className="pl-10" aria-label="Cari pengguna" />
        </div>
      </Card>

      {loading ? (
        <Card className="p-0">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="border-b border-line px-5 py-4 last:border-0"><Skeleton className="h-6 w-full" /></div>)}</Card>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : users.length === 0 ? (
        <EmptyState icon="users" title="Pengguna tidak ditemukan" description="Ubah kata kunci pencarian atau buat akun baru." />
      ) : (
        <>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-mist/70 text-[11.5px] uppercase tracking-wider text-muted">
                    <th className="px-4 py-3 font-semibold">Pengguna</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Dibuat</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-line/70 last:border-0 hover:bg-mist/50">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.full_name} src={u.avatar_url} size="sm" className="h-9 w-9 rounded-xl" />
                          <div className="min-w-0"><p className="truncate text-[13.5px] font-semibold text-navy">{u.full_name}{u.id === me?.user?.id && <span className="ml-1.5 text-[11px] font-medium text-academic">(Anda)</span>}</p><p className="truncate text-xs text-muted">{u.email}</p></div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5"><div className="flex flex-wrap gap-1">{(u.roles || []).length ? u.roles.map((r: string) => <Badge key={r} tone={r === 'super_admin' ? 'gold' : 'blue'}>{roleLabel(r)}</Badge>) : <Badge tone="slate">Tanpa role</Badge>}</div></td>
                      <td className="px-4 py-3.5"><Badge tone={u.is_active ? 'green' : 'red'} dot>{u.is_active ? 'Aktif' : 'Nonaktif'}</Badge></td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted">{fmtDate(u.created_at)}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {canRoles && <button type="button" onClick={() => openRoles(u)} title="Atur role" className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy"><Icon name="key" className="h-4 w-4" /></button>}
                          <button type="button" onClick={() => unlockLogin(u)} disabled={busyId === u.id} title="Reset kunci login (5x salah)" className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy"><Icon name="unlock" className="h-4 w-4" /></button>
                          <button type="button" onClick={() => resetPassword(u)} disabled={busyId === u.id} title="Reset kata sandi" className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy"><Icon name="refresh" className="h-4 w-4" /></button>
                          <button type="button" onClick={() => toggleActive(u)} disabled={busyId === u.id || u.id === me?.user?.id} title={u.is_active ? 'Nonaktifkan' : 'Aktifkan'} className="rounded-lg p-2 text-slate-500 hover:bg-softblue hover:text-navy disabled:opacity-30"><Icon name={u.is_active ? 'eye-off' : 'eye'} className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs text-muted">Total {data?.count || 0} pengguna</p>
            <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
          </div>
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Buat Akun Pengguna" description="Akun langsung aktif. Sampaikan kata sandi kepada pengguna melalui kanal aman." size="md" footer={<><Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>Batal</Button><Button onClick={createUser} loading={saving}>Buat Akun</Button></>}>
        <div className="space-y-4">
          {createError && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{createError}</p>}
          <Field label="Nama lengkap" required><Input value={createForm.full_name} onChange={(e) => setCreateForm((f) => ({ ...f, full_name: e.target.value }))} /></Field>
          <Field label="Email" required><Input type="email" value={createForm.email} onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))} placeholder="nama@sekolah.sch.id" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kata sandi awal" required hint="Minimal 8 karakter."><Input value={createForm.password} onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))} /></Field>
            <Field label="Role" required>
              <Select value={createForm.role} onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value }))}>
                {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            </Field>
          </div>
        </div>
      </Modal>

      <Modal open={!!rolesUser} onClose={() => setRolesUser(null)} title="Atur Role Pengguna" description={rolesUser ? `${rolesUser.full_name} — ${rolesUser.email}` : ''} size="md" footer={<><Button variant="outline" onClick={() => setRolesUser(null)} disabled={saving}>Batal</Button><Button onClick={saveRoles} loading={saving}>Simpan Role</Button></>}>
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLE_OPTIONS.map((r) => (
            <label key={r.value} className="flex items-center gap-2.5 rounded-xl border border-line px-3.5 py-2.5 text-sm hover:bg-mist/60">
              <input type="checkbox" checked={rolesSel.includes(r.value)} onChange={(e) => setRolesSel((s) => (e.target.checked ? [...s, r.value] : s.filter((x) => x !== r.value)))} className="h-4 w-4 accent-[#24558A]" />
              <span className="font-medium text-navy">{r.label}</span>
            </label>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted">Role menentukan izin melalui matriks Role &amp; Permission. Perubahan role langsung berlaku pada permintaan API berikutnya dan tercatat di audit log.</p>
      </Modal>

      <Modal open={!!tempPw} onClose={() => setTempPw(null)} title="Kata Sandi Sementara" size="sm" footer={<Button onClick={() => setTempPw(null)}>Sudah saya salin</Button>}>
        <p className="text-sm text-slate-600">Kata sandi sementara untuk <strong className="text-navy">{tempPw?.email}</strong>. Kata sandi ini hanya ditampilkan sekali dan tidak disimpan di log.</p>
        <p className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 font-mono text-lg font-bold tracking-wider text-navy">{tempPw?.password}</p>
        <p className="mt-3 text-xs text-muted">Minta pengguna segera mengganti kata sandi setelah masuk.</p>
      </Modal>
    </div>
  );
}
