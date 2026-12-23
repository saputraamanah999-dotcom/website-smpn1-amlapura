import { Link, Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSite } from '../contexts/SiteContext';
import Icon from './Icon';
import SiteLogo from './SiteLogo';
import { Avatar, Badge, Button } from './ui';

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin', admin: 'Administrator', kepala_sekolah: 'Kepala Sekolah', wakasek: 'Wakil Kepala Sekolah', operator: 'Operator',
  editor: 'Editor', guru: 'Guru', tendik: 'Tendik', pustakawan: 'Pustakawan', ppid: 'Petugas PPID', siswa: 'Siswa', orang_tua: 'Orang Tua / Wali',
};

export default function PortalLayout() {
  const { me, signOut, can } = useAuth();
  const { settings } = useSite();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-mist">
      <header className="sticky top-0 z-30 border-b border-line/80 glass">
        <div className="container-school flex h-16 items-center gap-3">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <SiteLogo className="h-9 w-9" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13.5px] font-extrabold text-navy">{settings.school_name || 'SMP NEGERI 1 AMLAPURA'}</span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-academic">Portal Warga Sekolah</span>
            </span>
          </Link>
          <nav className="ml-auto hidden items-center gap-1 sm:flex">
            <Link to="/portal" className="rounded-xl px-3 py-2 text-[13px] font-semibold text-navy hover:bg-softblue">Dashboard</Link>
            {can('dashboard.view') && <Link to="/admin" className="rounded-xl px-3 py-2 text-[13px] font-semibold text-navy hover:bg-softblue">Admin</Link>}
            <Link to="/" className="rounded-xl px-3 py-2 text-[13px] font-semibold text-navy hover:bg-softblue">Situs</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:ml-2">
            {me && (
              <div className="hidden items-center gap-2 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-3 sm:flex">
                <Avatar name={me.profile?.full_name} src={me.profile?.avatar_url} size="sm" className="h-8 w-8 rounded-lg" />
                <div className="leading-tight">
                  <p className="max-w-[140px] truncate text-[12.5px] font-semibold text-navy">{me.profile?.full_name}</p>
                  <p className="text-[10.5px] text-muted">{me.roles.map((r) => ROLE_LABEL[r] || r).join(', ') || 'Pengunjung'}</p>
                </div>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <Icon name="log-out" className="h-4 w-4" /> <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="container-school py-6 sm:py-8">
        {me && me.roles.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-muted">
            <Badge tone="navy">{me.roles.map((r) => ROLE_LABEL[r] || r).join(' · ')}</Badge>
            <span>Masuk sebagai {me.user?.email}</span>
          </div>
        )}
        <Suspense fallback={<div className="flex items-center justify-center gap-2 rounded-3xl border border-line bg-white py-20 text-sm text-muted"><Icon name="loader" className="h-5 w-5 animate-spin text-academic" /> Memuat portal…</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
