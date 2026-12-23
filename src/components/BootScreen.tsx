import { useEffect, useState } from 'react';
import { useSite } from '../contexts/SiteContext';
import { useAuth } from '../contexts/AuthContext';
import { cn } from './ui';

/**
 * Layar pemuatan awal yang benar-benar terlihat.
 *
 * Sebelumnya spinner di index.html hilang begitu React mount, sehingga di
 * koneksi cepat pengunjung hanya melihat kilatan putih. Layar ini:
 *  - menunggu data situs + sesi + font (maksimal 6 detik),
 *  - tampil minimal 1,1 detik agar tidak berkedip,
 *  - memudar halus 0,65 detik sebelum konten tampil.
 */
export default function BootScreen() {
  const { loading: siteLoading, settings } = useSite();
  const { loading: authLoading } = useAuth();
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>('show');

  useEffect(() => {
    const min = setTimeout(() => setMinElapsed(true), 1100);
    const max = setTimeout(() => setMaxElapsed(true), 6000);
    return () => {
      clearTimeout(min);
      clearTimeout(max);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => { if (alive) setFontsReady(true); }).catch(() => { if (alive) setFontsReady(true); });
    } else {
      const t = setTimeout(() => { if (alive) setFontsReady(true); }, 0);
      return () => { clearTimeout(t); };
    }
    return () => { alive = false; };
  }, []);

  const ready = minElapsed && fontsReady && (!siteLoading || maxElapsed) && (!authLoading || maxElapsed);

  useEffect(() => {
    if (!ready || phase !== 'show') return;
    const fade = setTimeout(() => setPhase('fade'), 0);
    const done = setTimeout(() => setPhase('done'), 700);
    return () => { clearTimeout(fade); clearTimeout(done); };
  }, [ready, phase]);

  if (phase === 'done') return null;

  const name = (settings.school_name || '').trim() || 'SMP Negeri 1 Amlapura';
  const logo = (settings.logo_url || '').trim() || '/icon-192.png';

  return (
    <div
      className={cn('boot-screen', phase === 'fade' && 'boot-screen--fade')}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`Memuat ${name}`}
    >
      <div className="boot-glow" aria-hidden="true" />
      <div className="boot-mark" aria-hidden="true">
        <span className="boot-ring" />
        <img src={logo} alt="" className="boot-logo" />
      </div>
      <p className="boot-name">{name}</p>
      <p className="boot-tagline">Portal resmi · Gratha Jnana</p>
      <div className="boot-bar" aria-hidden="true"><span /></div>
      <p className="boot-hint">Menyiapkan informasi sekolah…</p>
    </div>
  );
}
