/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { cn } from './ui';

/**
 * DOCK ORBIT MOBILE (gaya iOS AssistiveTouch):
 *  - Bola mengambang yang BISA DIGESER ke mana pun (posisi tersimpan);
 *  - Saat halaman digulir ke bawah, bola menyusut samar (tidak mengganggu);
 *    menggulir ke atas → kembali jelas;
 *  - Ditekan sekali → menu mengorbit mengelilingi bola (Home, Berita,
 *    Mading, Login/Portal, Menu lengkap);
 *  - Ditekan lagi / tap di luar → menutup.
 * Menggantikan deretan tombol bawah yang memakan ruang layar ponsel.
 */
export default function MobileOrbitDock({ user, portalTarget, onOpenMenu }: { user: any; portalTarget: string; onOpenMenu: () => void }) {
  const [open, setOpen] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const bubble = useRef<HTMLDivElement>(null);
  const dragState = useRef({ startX: 0, startY: 0, origX: 0, origY: 0, moved: false, active: false, startedInMenu: false });
  const location = useLocation();

  // Tutup orbit saat pindah halaman.
  useEffect(() => { setOpen(false); }, [location.pathname]);

  // Bola menyamir saat pengguna menggulir ke bawah, jelas saat ke atas.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setDimmed(y > last + 6 && y > 140);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Posisi awal: kanan-bawah di atas zona aman; restore posisi tersimpan.
  useEffect(() => {
    try {
      const saved = localStorage.getItem('smpn1_dock_pos');
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p?.x === 'number' && typeof p?.y === 'number') setPos(p);
      }
    } catch { /* abaikan */ }
  }, []);

  const clamp = (x: number, y: number) => {
    const w = 56, m = 10;
    const maxX = window.innerWidth - w - m;
    const maxY = window.innerHeight - w - m;
    return { x: Math.min(Math.max(m, x), Math.max(m, maxX)), y: Math.min(Math.max(m, y), Math.max(m, maxY)) };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const el = bubble.current;
    if (!el) return;
    const t = e.target as HTMLElement;
    // Menekan item menu (Home/Berita/Mading/Portal/Menu) harus menjadi klik
    // biasa. Sebelumnya setPointerCapture pada nav menangkap semua pointer
    // events sehingga klik item TIDAK PERNAH terjadi — inilah sebab menu
    // tools terasa "tidak berfungsi". Jika tekanan mulai di dalam menu,
    // jangan ikutkan logika drag sama sekali.
    if (open && t.closest('[data-dock-menu]')) {
      dragState.current.startedInMenu = true;
      return;
    }
    dragState.current.startedInMenu = false;
    const rect = el.getBoundingClientRect();
    const start = pos || { x: rect.left, y: rect.top };
    dragState.current = { startX: e.clientX, startY: e.clientY, origX: start.x, origY: start.y, moved: false, active: true, startedInMenu: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    el.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const st = dragState.current;
    if (!st.active) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) < 8) return;
    st.moved = true;
    setDragging(true);
    setOpen(false);
    setPos(clamp(st.origX + dx, st.origY + dy));
  };

  const onPointerUp = () => {
    const st = dragState.current;
    st.active = false;
    if (st.moved) {
      setDragging(false);
      setPos((p) => {
        if (p) { try { localStorage.setItem('smpn1_dock_pos', JSON.stringify(p)); } catch { /* abaikan */ } }
        return p;
      });
    } else if (!st.startedInMenu) {
      // Tekan-tahan tanpa geser pada bola utama → buka/tutup orbit.
      // Tekanan yang dimulai di dalam menu dibiarkan sebagai klik biasa.
      setDragging(false);
      setOpen((v) => !v);
    } else {
      setDragging(false);
    }
  };

  // Tap di luar menutup orbit.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent | TouchEvent) => {
      if (bubble.current && !bubble.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc, { passive: true });
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('touchstart', onDoc); };
  }, [open]);

  const items = [
    { to: '/', label: 'Home', icon: 'home', end: true },
    { to: '/berita', label: 'Berita', icon: 'newspaper' },
    { to: '/mading', label: 'Mading', icon: 'pen-tool' },
    user ? { to: portalTarget, label: 'Portal', icon: 'user' } : { to: '/login', label: 'Login', icon: 'lock' },
  ];

  return (
    <nav
      ref={bubble}
      aria-label="Menu mengambang"
      className="fixed z-[60] touch-none select-none md:hidden"
      style={pos ? { left: pos.x, top: pos.y } : { left: 14, bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* Menu orbit */}
      <div
        data-dock-menu
        className={cn(
          'absolute bottom-12 left-1/2 -translate-x-1/2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          open ? 'pointer-events-auto scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'
        )}
        style={{ transformOrigin: '50% 100%' }}
      >
        <div className="flex flex-col items-center gap-2 rounded-[1.6rem] border border-white/70 bg-white/90 p-2 shadow-[var(--shadow-glass)] backdrop-blur-xl">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={(it as any).end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex h-10 w-10 flex-col items-center justify-center gap-0 rounded-xl text-[9px] font-bold transition-colors',
                  isActive ? 'bg-navy text-white' : 'bg-white text-slate-500 hover:bg-softblue hover:text-navy'
                )
              }
              title={it.label}
            >
              <Icon name={it.icon} className="h-[17px] w-[17px]" />
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => { setOpen(false); onOpenMenu(); }}
            className="flex h-10 w-10 flex-col items-center justify-center rounded-xl bg-gold text-navy transition-transform hover:scale-105"
            title="Menu lengkap"
          >
            <Icon name="menu" className="h-[17px] w-[17px]" />
          </button>
        </div>
      </div>

      {/* Bola utama */}
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? 'Tutup menu mengambang' : 'Buka menu mengambang'}
        className={cn(
          'flex h-14 w-14 items-center justify-center rounded-full border border-white/60 bg-navy text-white shadow-[0_10px_28px_-10px_rgba(10,32,56,0.55)] backdrop-blur-xl transition-all duration-300',
          open && 'rotate-90 scale-95 border-gold bg-royal',
          dragging && 'scale-110 shadow-[0_18px_40px_-12px_rgba(10,32,56,0.7)]',
          !open && dimmed && 'scale-75 opacity-30 hover:opacity-90'
        )}
      >
        <Icon name={open ? 'x' : 'layers'} className="h-6 w-6" />
      </button>
    </nav>
  );
}
