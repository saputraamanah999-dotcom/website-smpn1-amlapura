import { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/**
 * SchoolKid — karakter SVG anak SMP (ringan, tanpa Three.js).
 *
 * Desain: seragam putih-abu khas SMP Indonesia dengan ikat merah, rambut navy,
 * latar bulatan emas lembut. Animasi memakai framer-motion pada elemen SVG:
 *  - mode "greet": tangan melambai (rotasi origin di bahu) + loncatan kecil halus;
 *  - mode "wave-goodbye": melambai lebih cepat lalu berjalan ke kanan keluar.
 *
 * mood "curious" (untuk halaman 404): mata bulat besar + alis satu terangkat.
 * Ketika pengguna memakai prefers-reduced-motion, semua animasi dimatikan
 * dan karakter tampil statis (tangan tetap terangkat, tanpa loncatan).
 *
 * Catatan teknis: origin rotasi lengan memakai transformOrigin dalam satuan
 * viewBox (transform-box default "view-box"), sehingga bahu berada tepat di
 * (124,109) pada viewBox 200x240.
 */

const C = {
  navy: '#12355B',
  navyDeep: '#0A2038',
  royal: '#1A4A78',
  skin: '#F6C99F',
  skinShade: '#E9B285',
  shirtShade: '#EFF5FA',
  shirtLine: '#D5E2EF',
  tie: '#C8362D',
  tieShade: '#A8261D',
  pants: '#8393A5',
  pantsShade: '#6E7F92',
  shoe: '#16324F',
  sole: '#E8EEF4',
  gold: '#E8B923',
  blush: '#F0A488',
} as const;

type SchoolKidProps = {
  /** greet: menyapa di tempat; wave-goodbye: melambai cepat lalu berjalan keluar. */
  mode?: 'greet' | 'wave-goodbye';
  /** happy: senyum mata melengkung; curious: mata besar sedikit bingung (404). */
  mood?: 'happy' | 'curious';
  /** Melambai lebih cepat (dipakai easter egg halaman 404). */
  fastWave?: boolean;
  className?: string;
};

export default function SchoolKid({ mode = 'greet', mood = 'happy', fastWave = false, className = 'h-40 w-auto' }: SchoolKidProps) {
  const reduce = useReducedMotion() ?? false;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  // Lengan melambai: greet tepat seperti spesifikasi [-8..14] derajat, 1,2 dtk.
  const waveKeyframes = mode === 'greet' ? [-8, 14, -8] : [-12, 20, -12];
  const waveDuration = fastWave ? 0.45 : mode === 'wave-goodbye' ? 0.7 : 1.2;

  const armAnimate = reduce ? undefined : { rotate: waveKeyframes };
  const armTransition = reduce ? undefined : { duration: waveDuration, repeat: Infinity, ease: 'easeInOut' as const };

  // Seluruh karakter: greet = bobbing halus; wave-goodbye = berjalan ke kanan keluar.
  const wrapperAnimate = reduce
    ? undefined
    : mode === 'wave-goodbye'
      ? { x: [0, 40, 120], opacity: [1, 1, 0] }
      : { y: [0, -6, 0] };
  const wrapperTransition = reduce
    ? undefined
    : mode === 'wave-goodbye'
      ? { duration: 1.8, times: [0, 0.45, 1], ease: 'easeInOut' as const }
      : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div className={className} animate={wrapperAnimate} transition={wrapperTransition}>
      <svg viewBox="0 0 200 240" className="h-full w-full" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={`kidAura${uid}`} cx="0.5" cy="0.44" r="0.62">
            <stop offset="0%" stopColor={C.gold} stopOpacity="0.26" />
            <stop offset="68%" stopColor={C.gold} stopOpacity="0.10" />
            <stop offset="100%" stopColor={C.gold} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Latar: bulatan emas lembut + cincin titik tipis + bayangan lantai */}
        <circle cx="100" cy="112" r="88" fill={`url(#kidAura${uid})`} />
        <circle cx="100" cy="112" r="72" fill="none" stroke={C.gold} strokeOpacity="0.32" strokeWidth="2" strokeDasharray="2.5 8" strokeLinecap="round" />
        <ellipse cx="100" cy="215" rx="44" ry="6.5" fill={C.navy} opacity="0.08" />

        {/* Kaki: celana abu-abu + sepatu */}
        <path d="M79 168 L121 168 L123 202 L107 202 L102 186 L98 186 L93 202 L77 202 Z" fill={C.pants} />
        <path d="M110 168 L121 168 L123 202 L110 202 Z" fill={C.pantsShade} opacity="0.55" />
        <rect x="73" y="199" width="21" height="11" rx="4.5" fill={C.shoe} />
        <rect x="106" y="199" width="21" height="11" rx="4.5" fill={C.shoe} />
        <rect x="73" y="206" width="21" height="4" rx="2" fill={C.sole} />
        <rect x="106" y="206" width="21" height="4" rx="2" fill={C.sole} />

        {/* Badan: kemeja putih berseragam */}
        <rect x="93" y="86" width="14" height="18" rx="5" fill={C.skin} />
        <rect x="93" y="86" width="14" height="18" rx="5" fill={C.skinShade} opacity="0.25" />
        <path
          d="M73 108 C73 104 76 101 80 101 L120 101 C124 101 127 104 127 108 L123 163 C122.5 167 119 170 115 170 L85 170 C81 170 77.5 167 77 163 Z"
          fill="#FFFFFF"
          stroke={C.shirtLine}
          strokeWidth="1.5"
        />
        <path d="M127 108 L123 163 C122.5 167 119 170 115 170 L109 170 L113 108 Z" fill={C.shirtShade} opacity="0.9" />

        {/* Lengan kiri (diam) */}
        <path d="M76 110 L66 143" stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" />
        <path d="M76 110 L66 143" stroke={C.shirtLine} strokeWidth="12" strokeLinecap="round" fill="none" opacity="0.35" />
        <circle cx="65.5" cy="148" r="6.5" fill={C.skin} />

        {/* Lengan kanan melambai — origin rotasi di bahu (124,109); key agar perubahan
            kecepatan (fastWave) me-restart animasi dengan mulus. */}
        <motion.g key={`${mode}-${fastWave ? 'fast' : 'normal'}`} animate={armAnimate} transition={armTransition} style={{ transformOrigin: '124px 109px' }}>
          <path d="M124 110 L146 87" stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" />
          <path d="M124 110 L146 87" stroke={C.shirtLine} strokeWidth="12" strokeLinecap="round" fill="none" opacity="0.35" />
          <circle cx="149" cy="82" r="7" fill={C.skin} />
        </motion.g>
        {/* Garis gerak halus di dekat tangan (statik, di luar grup rotasi) */}
        <path d="M160 64 q9 7 9 17" stroke={C.gold} strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.55" />
        <path d="M166 55 q12 9 12 23" stroke={C.gold} strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.3" />

        {/* Kerah kemeja + ikat merah khas SMP */}
        <path d="M85 101 L99 111 L88 119 Z" fill="#FFFFFF" stroke={C.shirtLine} strokeWidth="1.4" />
        <path d="M115 101 L101 111 L112 119 Z" fill="#FFFFFF" stroke={C.shirtLine} strokeWidth="1.4" />
        <rect x="96" y="110" width="8" height="7" rx="2" fill={C.tie} />
        <path d="M96.5 117 L103.5 117 L107 133 L100 143 L93 133 Z" fill={C.tie} />
        <path d="M93 133 L100 143 L107 133 L100 136.5 Z" fill={C.tieShade} opacity="0.6" />

        {/* Kepala */}
        <circle cx="66" cy="66" r="5.5" fill={C.skin} />
        <circle cx="134" cy="66" r="5.5" fill={C.skin} />
        <ellipse cx="100" cy="62" rx="33" ry="31" fill={C.skin} />
        <path d="M100 93 C86 93 78 88 74 79 C82 84 90 86 100 86 C110 86 118 84 126 79 C122 88 114 93 100 93 Z" fill={C.skinShade} opacity="0.35" />

        {/* Rambut navy */}
        <path
          d="M64 68 C60 32 78 20 100 20 C122 20 140 32 136 68 C134 50 122 42 100 42 C78 42 66 50 64 68 Z"
          fill={C.navy}
        />
        <path d="M84 24 C90 21 96 20 102 20 C112 20 122 24 128 32 C118 27 100 26 84 24 Z" fill={C.royal} opacity="0.85" />

        {/* Wajah */}
        {mood === 'happy' ? (
          <>
            <path d="M81 51 q7 -5 14 -1" stroke={C.navyDeep} strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M105 50 q7 -4 14 1" stroke={C.navyDeep} strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M84 63 q6.5 -7.5 13 0" stroke={C.navyDeep} strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M103 63 q6.5 -7.5 13 0" stroke={C.navyDeep} strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M91 78 q9 8.5 18 0" stroke={C.navyDeep} strokeWidth="3" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <path d="M81 45 q7 -5 14 -1" stroke={C.navyDeep} strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M105 51 q7 -4 14 1" stroke={C.navyDeep} strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <circle cx="90.5" cy="64" r="7.5" fill="#FFFFFF" stroke={C.navyDeep} strokeWidth="2" />
            <circle cx="109.5" cy="64" r="7.5" fill="#FFFFFF" stroke={C.navyDeep} strokeWidth="2" />
            <circle cx="89" cy="62" r="3.1" fill={C.navyDeep} />
            <circle cx="108" cy="62" r="3.1" fill={C.navyDeep} />
            <circle cx="90.4" cy="60.6" r="1.1" fill="#FFFFFF" />
            <circle cx="109.4" cy="60.6" r="1.1" fill="#FFFFFF" />
            <ellipse cx="100" cy="81.5" rx="4.4" ry="5.2" fill="#8A4A36" opacity="0.9" />
          </>
        )}
        <path d="M100 70 q1.8 2.5 0 4.5" stroke={C.navyDeep} strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.45" />
        <ellipse cx="79" cy="73" rx="4.5" ry="2.8" fill={C.blush} opacity="0.45" />
        <ellipse cx="121" cy="73" rx="4.5" ry="2.8" fill={C.blush} opacity="0.45" />
      </svg>
    </motion.div>
  );
}

/**
 * WelcomeKid — karakter sapa di sudut bawah-kiri desktop.
 * Muncul 2 detik setelah halaman dibuka, menghilang setelah 6 detik, dan hanya
 * tampil satu kali per sesi (penanda sessionStorage "smpn1_kid_seen").
 * Gelembung ucapan tidak menerima klik (pointer-events-none) agar tidak mengganggu.
 */
export function WelcomeKid() {
  const reduce = useReducedMotion();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('smpn1_kid_seen') === '1') return;
    } catch {
      /* penyimpanan tidak tersedia: tetap tampilkan sekali per kunjungan halaman */
    }
    let hideT = 0;
    const t = window.setTimeout(() => {
      try {
        sessionStorage.setItem('smpn1_kid_seen', '1');
      } catch {
        /* abaikan */
      }
      setShow(true);
      hideT = window.setTimeout(() => setShow(false), 6000);
    }, 2000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(hideT);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-6 left-6 z-30 hidden md:block" aria-hidden="true">
      <AnimatePresence>
        {show && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-end gap-2.5"
          >
            <SchoolKid mode="greet" className="w-28 shrink-0" />
            <div className="mb-7 max-w-[230px] rounded-2xl rounded-bl-md border border-line bg-white/95 px-3.5 py-2.5 shadow-[var(--shadow-card)] backdrop-blur-sm">
              <p className="text-[12px] font-bold text-navy">Selamat datang!</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-slate-600">Terima kasih sudah berkunjung.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
