import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { Button } from './ui';

const STEPS = [
  { target: 'nav', title: 'Menu navigasi', desc: 'Semua modul Admin Control Center ada di sini: konten, layanan, akademik, perpustakaan, operasional, dan sistem.' },
  { target: 'search', title: 'Pencarian menu', desc: 'Gunakan tombol ini (atau Ctrl + K) untuk melompat cepat ke menu yang Anda butuhkan.' },
  { target: 'bell', title: 'Notifikasi', desc: 'Pemberitahuan tugas, antrean moderasi, dan siaran admin muncul di lonceng ini.' },
  { target: 'help', title: 'Tombol bantuan', desc: 'Tombol “?” membuka Panduan bergambar kapan pun Anda membutuhkannya.' },
  { target: 'account', title: 'Akun Anda', desc: 'Lihat peran, buka portal, atau keluar dari akun di menu ini.' },
];

export const TOUR_KEY = 'smpn1_admin_tour_v1';

/** Lightweight new-user tour: highlights real UI targets with a ring + a short explanation card. */
export default function AdminTour() {
  const navigate = useNavigate();
  const [step, setStep] = useState(-1);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  const start = useCallback(() => setStep(0), []);

  useEffect(() => {
    try {
      if (!localStorage.getItem(TOUR_KEY)) {
        const t = setTimeout(() => setStep(0), 900);
        return () => clearTimeout(t);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const handler = () => setStep(0);
    window.addEventListener('smpn1:tour', handler);
    return () => window.removeEventListener('smpn1:tour', handler);
  }, []);

  useEffect(() => {
    if (step < 0 || step >= STEPS.length) return;
    const compute = () => {
      const key = STEPS[step].target;
      let el = document.querySelector(`[data-tour="${key}"]`) as HTMLElement | null;
      if (el && el.getBoundingClientRect().width === 0) el = document.querySelector('[data-tour="menu"]') as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 });
    };
    compute();
    window.addEventListener('resize', compute);
    window.addEventListener('scroll', compute, true);
    return () => {
      window.removeEventListener('resize', compute);
      window.removeEventListener('scroll', compute, true);
    };
  }, [step]);

  const finish = () => {
    setStep(-1);
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  if (step < 0 || step >= STEPS.length) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[94]" role="dialog" aria-modal="true" aria-label="Tur pengguna baru">
      {rect && <div className="tour-ring" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />}
      <div className="absolute inset-x-3 bottom-4 mx-auto max-w-md rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-glass)] sm:inset-x-auto sm:right-6 sm:bottom-6">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold text-academic">Tur Pengguna Baru · {step + 1}/{STEPS.length}</p>
          <button type="button" onClick={finish} aria-label="Tutup tur" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-softblue"><Icon name="x" className="h-4 w-4" /></button>
        </div>
        <h3 className="mt-1 font-display text-xl font-bold text-navy">{s.title}</h3>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{s.desc}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" onClick={finish} className="min-h-11 rounded-xl px-3 text-[13.5px] font-semibold text-slate-500 hover:bg-mist">Lewati tur</button>
          <div className="flex gap-2">
            {step > 0 && <Button variant="outline" size="sm" onClick={() => setStep((v) => v - 1)}>Kembali</Button>}
            <Button size="sm" onClick={() => { if (last) { finish(); navigate('/admin/panduan'); } else setStep((v) => v + 1); }}>
              {last ? 'Buka Panduan' : 'Berikutnya'} <Icon name="arrow-right" className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
