import { useEffect } from 'react';

/**
 * Penghalang penyalinan kasual pada halaman PUBLIK (diaktifkan lewat
 * site_settings.protect_content, default aktif di produksi). Menutup:
 *  - klik kanan / menu konteks (juga long-press Android/iOS yang memunculkan
 *    tombol "Salin teks"),
 *  - seleksi teks & drag gambar,
 *  - salin/potong lewat keyboard dan menu browser.
 * Tidak pernah menghalangi scroll, zoom, tautan, navigasi keyboard, atau
 * pembaca layar. Input, textarea, tautan, tombol, kode, dan elemen berkelas
 * .allow-copy (nomor kontak, alamat e-mail, tautan unduhan) tetap normal.
 */
export default function ContentProtection({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    const exempt = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el || typeof el.closest !== 'function') return false;
      return !!el.closest(
        'input, textarea, select, [contenteditable="true"], .allow-copy, .allow-copy *, a, button, code, pre, iframe',
      );
    };
    const block = (e: Event) => {
      if (!exempt(e.target)) {
        e.preventDefault();
        // Buang seleksi aktif supaya balon "Salin" tidak tertinggal di layar.
        try { (window.getSelection() as Selection | null)?.removeAllRanges(); } catch { /* abaikan */ }
      }
    };
    // Long-press mobile: batalkan seleksi yang mulai terbentuk saat sentuhan
    // panjang (kecuali pada elemen yang dikecualikan).
    let touchTimer: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (exempt(e.target) || (e.target as HTMLElement)?.closest?.('.allow-copy')) return;
      touchTimer = window.setTimeout(() => {
        try { (window.getSelection() as Selection | null)?.removeAllRanges(); } catch { /* abaikan */ }
      }, 380);
    };
    const onTouchEnd = () => {
      if (touchTimer !== null) {
        window.clearTimeout(touchTimer);
        touchTimer = null;
      }
    };
    const events: (keyof DocumentEventMap)[] = ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'];
    events.forEach((ev) => document.addEventListener(ev, block, true));
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchEnd, { passive: true });
    document.documentElement.classList.add('content-protected');
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, block, true));
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      document.documentElement.classList.remove('content-protected');
    };
  }, [enabled]);
  return null;
}
