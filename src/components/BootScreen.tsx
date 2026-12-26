import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useSite } from '../contexts/SiteContext';
import { useAuth } from '../contexts/AuthContext';
import SchoolKid from './SchoolKid';
import { cn } from './ui';

/**
 * Layar pemuatan awal yang terasa dan indah: CEPAT (min 2,6 detik) dengan
 * ANIMASI PERSENTASE 0–100 dan progres bar yang mengikuti, lalu memudar halus.
 *
 * Alur:
 *  - Persentase naik halus (eased) menuju 99 selama ~2,2 detik pertama;
 *  - saat data situs + sesi + font siap DAN minimal 2,6 detik berlalu,
 *    lompat ke 100 lalu fade 0,65 detik sebelum konten tampil;
 *  - pengaman: tidak akan pernah lebih dari 6 detik.
 */
export default function BootScreen() {
  const { loading: siteLoading, settings } = useSite();
  const { loading: authLoading } = useAuth();
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>('show');
  const [percent, setPercent] = useState(0);
  const [kidIn, setKidIn] = useState(false);
  const reduceMotion = useReducedMotion();

  // Karakter sapa kecil: muncul lebih awal (1,3 detik) agar sempat terlihat
  // pada durasi boot yang kini lebih cepat, lalu ikut memudar.
  useEffect(() => {
    const t = setTimeout(() => setKidIn(true), 1300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const min = setTimeout(() => setMinElapsed(true), 2600);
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

  // Persentase halus: target 99 dalam 2,2 detik (ease-out), berhenti di 99
  // sampai semua data siap, lalu langsung 100 saat selesai.
  useEffect(() => {
    const started = performance.now();
    const dur = 2200;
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
  const logo = (settings.logo_url || '').trim() || '/logo-sekolah.png';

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
      <AnimatePresence>
        {kidIn && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.92 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="boot-kid mt-3 flex items-end gap-3"
          >
            <SchoolKid mode="greet" className="w-20 shrink-0" />
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, x: -8 }}
              animate={reduceMotion ? undefined : { opacity: 1, x: 0 }}
              transition={{ delay: 0.28, duration: 0.4 }}
              className="mb-5 rounded-2xl rounded-bl-md border border-line bg-white/95 px-3 py-2 text-[11.5px] font-semibold leading-snug text-navy shadow-[0_10px_28px_-18px_rgba(18,53,91,0.35)]"
            >
              Selamat datang di website kami!
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="boot-pct" aria-hidden="true">{shownPercent}%</p>
      <div className="boot-bar" aria-hidden="true">
        <span style={{ width: `${shownPercent}%` }} />
      </div>
      <p className="boot-hint">{shownPercent < 100 ? 'Menyiapkan informasi sekolah…' : 'Hampir siap…'}</p>
    </div>
  );
}
