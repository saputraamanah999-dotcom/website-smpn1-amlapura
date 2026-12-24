import { useEffect, useState } from 'react';
import { useSite } from '../contexts/SiteContext';
import { useAuth } from '../contexts/AuthContext';
import { cn } from './ui';

/**
 * Layar pemuatan awal yang terasa dan indah: ~5 detik dengan ANIMASI
 * PERSENTASE 0–100 dan progres bar yang mengikuti, lalu memudar halus.
 *
 * Alur:
 *  - Persentase naik halus (eased) menuju 99 selama ~4,2 detik pertama;
 *  - saat data situs + sesi + font siap DAN minimal 5 detik berlalu,
 *    lompat ke 100 lalu fade 0,65 detik sebelum konten tampil;
 *  - pengaman: tidak akan pernah lebih dari 9 detik.
 */
export default function BootScreen() {
  const { loading: siteLoading, settings } = useSite();
  const { loading: authLoading } = useAuth();
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>('show');
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const min = setTimeout(() => setMinElapsed(true), 5000);
    const max = setTimeout(() => setMaxElapsed(true), 9000);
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

  // Persentase halus: target 99 dalam 4,2 detik (ease-out), berhenti di 99
  // sampai semua data siap, lalu langsung 100 saat selesai.
  useEffect(() => {
    const started = performance.now();
    const dur = 4200;
    const id = setInterval(() => {
      const t = Math.min(1, (performance.now() - started) / dur);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const v = Math.round(eased * 99);
      setPercent((p) => (v > p ? v : p));
    }, 60);
    return () => clearInterval(id);
  }, []);

  const ready = minElapsed && fontsReady && (!siteLoading || maxElapsed) && (!authLoading || maxElapsed);

  useEffect(() => {
    if (!ready || phase !== 'show') return;
    const fade = setTimeout(() => setPhase('fade'), 450);
    const done = setTimeout(() => setPhase('done'), 1150);
    return () => { clearTimeout(fade); clearTimeout(done); };
  }, [ready, phase]);
  const shownPercent = ready ? 100 : percent;

  if (phase === 'done') return null;

  const name = (settings.school_name || '').trim() || 'SMP Negeri 1 Amlapura';
  const logo = (settings.logo_url || '').trim() || '/logo-sekolah.svg';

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
      <p className="boot-pct" aria-hidden="true">{shownPercent}%</p>
      <div className="boot-bar" aria-hidden="true">
        <span style={{ width: `${shownPercent}%` }} />
      </div>
      <p className="boot-hint">{shownPercent < 100 ? 'Menyiapkan informasi sekolah…' : 'Hampir siap…'}</p>
    </div>
  );
}
