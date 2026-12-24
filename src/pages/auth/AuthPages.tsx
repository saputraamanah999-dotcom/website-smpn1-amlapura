/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Seo from '../../components/Seo';
import Icon from '../../components/Icon';
import SiteLogo from '../../components/SiteLogo';
import { useSite } from '../../contexts/SiteContext';
import { Button, Field, Input, Notice, useToast } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import supabase from '../../lib/supabase';
import { get, post } from '../../lib/api';

const DEMO_ACCOUNTS = [
  { role: 'Super Admin', email: 'superadmin@demo.amlapura.sch.id', password: 'Admin123!' },
  { role: 'Editor / Redaksi', email: 'editor@demo.amlapura.sch.id', password: 'Editor123!' },
  { role: 'Guru', email: 'guru@demo.amlapura.sch.id', password: 'Guru123!' },
  { role: 'Siswa', email: 'siswa@demo.amlapura.sch.id', password: 'Siswa123!' },
  { role: 'Orang Tua / Wali', email: 'wali@demo.amlapura.sch.id', password: 'Wali123!' },
];

function AuthShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  const { settings } = useSite();
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(700px_360px_at_85%_0%,rgba(200,169,91,0.22),transparent_60%),linear-gradient(150deg,#0A1D36_0%,#102B50_50%,#153B68_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 opacity-[0.12]" aria-hidden="true" style={{ backgroundImage: 'repeating-linear-gradient(135deg, #fff 0 2px, transparent 2px 18px)' }} />
        <div className="relative flex items-center gap-3">
          <SiteLogo className="h-14 w-14 rounded-2xl bg-white/10 p-1" />
          <div>
            <p className="text-base font-extrabold tracking-tight">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-gold">{settings.motto || 'Portal Resmi Sekolah'}</p>
          </div>
        </div>
        <div className="relative max-w-lg">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">Platform Digital Sekolah</p>
          <h2 className="mt-3 text-balance text-4xl font-bold leading-[1.1]">Satu pintu untuk informasi, layanan, dan pembelajaran.</h2>
          <ul className="mt-7 space-y-3 text-sm text-white/80">
            {['Portal siswa, orang tua/wali, guru, dan tendik dengan akses berbasis peran.', 'Admin Control Center untuk mengelola seluruh konten dan layanan.', 'Keamanan default-deny, audit log, dan perlindungan data siswa.'].map((x) => (
              <li key={x} className="flex items-start gap-3"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold"><Icon name="check" className="h-3.5 w-3.5" /></span>{x}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© 2026 SMP Negeri 1 Amlapura — Situs resmi sekolah. Seluruh hak cipta dilindungi.</p>
      </aside>

      <main className="flex min-w-0 items-center justify-center bg-mist px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <SiteLogo className="h-12 w-12" />
            <div>
              <p className="text-[15px] font-extrabold leading-tight text-navy">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-academic">{settings.motto || 'Portal Resmi Sekolah'}</p>
            </div>
          </div>
          <div className="rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-glass)] sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-navy">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          <p className="mt-5 text-center text-xs text-muted">
            <Link to="/" className="font-semibold text-academic hover:underline">← Kembali ke situs publik</Link>
            <span className="mx-2 text-line">|</span>
            <Link to="/halaman/kebijakan-privasi" className="hover:underline">Kebijakan Privasi</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function mapAuthError(msg?: string) {
  const m = (msg || '').toLowerCase();
  if (m.includes('invalid login')) return 'Email atau kata sandi salah. Periksa kembali lalu coba lagi.';
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Hubungi admin sekolah.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.';
  if (m.includes('banned') || m.includes('disabled')) return 'Akun Anda dinonaktifkan. Hubungi admin sekolah.';
  return msg || 'Gagal masuk. Silakan coba lagi.';
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as any)?.from as string | undefined;

  useEffect(() => {
    if (!loading && user) navigate(from || '/portal', { replace: true });
  }, [user, loading, from, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError('Email atau identitas sekolah wajib diisi.');
    if (!password) return setError('Kata sandi wajib diisi.');
    setBusy(true);
    try {
      // Login lewat API sekolah (bukan langsung ke Supabase) supaya aturan
      // keamanan berlaku: 5 kali sandi salah = akun terkunci sampai besok,
      // dan admin dapat mereset kunci dari panel Pengguna.
      const r: any = await post('/api/core?op=login', { email: email.trim().toLowerCase(), password }, { auth: false });
      if (!r?.session) throw new Error('Sesi tidak diterima dari server.');
      await supabase.auth.setSession({
        access_token: r.session.access_token,
        refresh_token: r.session.refresh_token,
      });
      if (remember) {
        localStorage.removeItem('smpn1_no_persist');
      } else {
        localStorage.setItem('smpn1_no_persist', '1');
        sessionStorage.setItem('smpn1_session_alive', '1');
      }
      let target = from;
      if (!target) {
        try {
          const m = await get<any>('/api/me');
          // Admin-type roles land in the Admin Control Center; guru/tendik/pustakawan/ppid
          // land in the portal where their daily work happens (they can still open /admin).
          const adminRoles = ['super_admin', 'admin', 'kepala_sekolah', 'wakasek', 'operator', 'editor'];
          target = (m?.roles || []).some((r2: string) => adminRoles.includes(r2)) ? '/admin' : '/portal';
        } catch {
          target = '/portal';
        }
      }
      navigate(target, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Terjadi kendala saat masuk. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Seo title="Masuk Portal — SMP Negeri 1 Amlapura" description="Masuk ke portal warga sekolah dan Admin Control Center SMP Negeri 1 Amlapura." noindex />
      <AuthShell title="Masuk ke Portal" subtitle="Gunakan akun yang diberikan admin sekolah. Registrasi mandiri tidak tersedia untuk akun warga sekolah.">
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        )}
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Email atau identitas sekolah" required>
            <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@sekolah.sch.id" aria-label="Email" />
          </Field>
          <Field label="Kata sandi" required>
            <div className="relative">
              <Input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="pr-11" aria-label="Kata sandi" />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-softblue hover:text-navy">
                <Icon name={show ? 'eye-off' : 'eye'} className="h-4 w-4" />
              </button>
            </div>
          </Field>
          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-slate-600">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-line accent-[#24558A]" />
              Tetap masuk di perangkat ini
            </label>
            <Link to="/lupa-password" className="text-[13px] font-semibold text-academic hover:underline">Lupa kata sandi?</Link>
          </div>
          <Button type="submit" size="lg" loading={busy} className="w-full"><Icon name="lock" className="h-4 w-4" /> Masuk</Button>
        </form>

        <p className="mt-4 text-center text-[11.5px] leading-relaxed text-muted">Masuk hanya dengan akun yang dibuat admin sekolah. Login Google tidak tersedia.</p>

        <details className="mt-6 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-[13px] text-[#6b5318]">
          <summary className="cursor-pointer font-semibold">Akun demo untuk pengujian (hapus sebelum produksi)</summary>
          <ul className="mt-3 space-y-2">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email} className="flex flex-col gap-1 rounded-xl bg-white/70 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0"><span className="font-semibold text-navy">{a.role}</span><span className="block break-all text-[11.5px] text-slate-600 sm:inline sm:break-normal sm:pl-2">{a.email}</span></span>
                <button type="button" onClick={() => { setEmail(a.email); setPassword(a.password); }} className="self-start rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-semibold text-academic hover:bg-softblue sm:self-auto">Isi otomatis</button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] leading-relaxed">Kata sandi demo: Admin123! · Editor123! · Guru123! · Siswa123! · Wali123!</p>
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11.5px] leading-relaxed text-amber-900">
            Akun demo hanya aktif setelah <code className="rounded bg-white px-1">supabase/akun_admin.sql</code> dijalankan di SQL Editor Supabase.
            Jika muncul “Email atau kata sandi salah”, akun belum dibuat — jalankan file tersebut lalu muat ulang halaman.
          </p>
        </details>
      </AuthShell>
    </>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Masukkan alamat email yang valid.');
    setBusy(true);
    try {
      await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` });
      setSent(true);
    } catch {
      setSent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Seo title="Lupa Kata Sandi — SMP Negeri 1 Amlapura" noindex />
      <AuthShell title="Lupa Kata Sandi" subtitle="Masukkan email akun Anda. Kami akan mengirim tautan untuk mengatur ulang kata sandi.">
        {sent ? (
          <Notice tone="info">
            Jika email tersebut terdaftar, tautan pengaturan ulang kata sandi telah dikirim. Periksa kotak masuk Anda. Demi keamanan, kami tidak mengonfirmasi apakah suatu email terdaftar.
          </Notice>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}
            <Field label="Email" required>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@sekolah.sch.id" autoComplete="email" />
            </Field>
            <Button type="submit" size="lg" loading={busy} className="w-full"><Icon name="send" className="h-4 w-4" /> Kirim Tautan Reset</Button>
          </form>
        )}
        <p className="mt-5 text-center text-[13px] text-muted">
          Ingat kata sandi? <Link to="/login" className="font-semibold text-academic hover:underline">Kembali ke halaman masuk</Link>
        </p>
        <Notice tone="gold" className="mt-5">Pengiriman email reset memerlukan penyedia email (SMTP) yang dikonfigurasi pada proyek Supabase. Status integrasi: menunggu konfigurasi.</Notice>
      </AuthShell>
    </>
  );
}

export function ResetPassword() {
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Kata sandi minimal 8 karakter.');
    if (password !== confirm) return setError('Konfirmasi kata sandi tidak cocok.');
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) {
        setError(err.message);
        return;
      }
      toast.success('Kata sandi berhasil diperbarui. Silakan masuk.');
      navigate('/login', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Gagal memperbarui kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Seo title="Atur Ulang Kata Sandi — SMP Negeri 1 Amlapura" noindex />
      <AuthShell title="Atur Ulang Kata Sandi" subtitle="Buat kata sandi baru yang kuat dan mudah Anda ingat.">
        {ready === false ? (
          <Notice tone="warning">Tautan reset tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru melalui halaman lupa kata sandi.</Notice>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}
            <Field label="Kata sandi baru" required hint="Minimal 8 karakter.">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </Field>
            <Field label="Ulangi kata sandi baru" required>
              <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </Field>
            <Button type="submit" size="lg" loading={busy} className="w-full"><Icon name="key" className="h-4 w-4" /> Simpan Kata Sandi</Button>
          </form>
        )}
        <p className="mt-5 text-center text-[13px] text-muted"><Link to="/login" className="font-semibold text-academic hover:underline">Kembali ke halaman masuk</Link></p>
      </AuthShell>
    </>
  );
}
