import { useEffect, useState } from 'react';
import Icon from './Icon';
import { cn } from './ui';

const SCALES = [
  { key: 'sm', label: 'A−', value: '93.75%', title: 'Perkecil ukuran huruf' },
  { key: 'md', label: 'A', value: '100%', title: 'Ukuran huruf normal' },
  { key: 'lg', label: 'A+', value: '112.5%', title: 'Perbesar ukuran huruf' },
];

/** Footer utilities: text-size control (persisted) and PWA install button (when the browser offers it). */
export default function SiteControls() {
  const [scale, setScale] = useState<string>(() => {
    try {
      return localStorage.getItem('smpn1_font_scale') || 'md';
    } catch {
      return 'md';
    }
  });
  const [installEvent, setInstallEvent] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('smpn1_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [hc, setHc] = useState<boolean>(() => {
    try {
      return localStorage.getItem('smpn1_contrast') === 'high';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('smpn1_theme', dark ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }, [dark]);

  useEffect(() => {
    document.documentElement.classList.toggle('hc', hc);
    try {
      localStorage.setItem('smpn1_contrast', hc ? 'high' : 'normal');
    } catch {
      /* ignore */
    }
  }, [hc]);

  useEffect(() => {
    const found = SCALES.find((s) => s.key === scale) || SCALES[1];
    document.documentElement.style.fontSize = found.value;
    try {
      localStorage.setItem('smpn1_font_scale', found.key);
    } catch {
      /* ignore */
    }
  }, [scale]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    try {
      await installEvent.userChoice;
    } catch {
      /* ignore */
    }
    setInstallEvent(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-xl border border-white/15 p-1" role="group" aria-label="Ukuran huruf">
        <span className="px-1.5 text-[11px] text-white/50">Ukuran huruf</span>
        {SCALES.map((s) => (
          <button key={s.key} type="button" title={s.title} aria-label={s.title} aria-pressed={scale === s.key} onClick={() => setScale(s.key)} className={cn('min-h-9 min-w-9 rounded-lg px-2 text-[12px] font-bold transition-colors', scale === s.key ? 'bg-white text-navy' : 'text-white/70 hover:bg-white/10')}>
            {s.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setDark((d) => !d)}
        aria-pressed={dark}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 px-3 text-[12px] font-semibold text-white/80 transition-colors hover:bg-white/10"
        title={dark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
      >
        <Icon name={dark ? 'sun' : 'moon'} className="h-4 w-4" /> {dark ? 'Mode terang' : 'Mode gelap'}
      </button>
      <button
        type="button"
        onClick={() => setHc((v) => !v)}
        aria-pressed={hc}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 px-3 text-[12px] font-semibold text-white/80 transition-colors hover:bg-white/10"
        title={hc ? 'Matikan kontras tinggi' : 'Perbesar kontras teks untuk keterbacaan'}
      >
        <Icon name="contrast" className="h-4 w-4" /> Kontras tinggi
      </button>
      {installEvent && !installed && (
        <button type="button" onClick={install} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-3 text-[12px] font-semibold text-gold hover:bg-gold/25">
          <Icon name="download" className="h-4 w-4" /> Pasang aplikasi
        </button>
      )}
    </div>
  );
}
