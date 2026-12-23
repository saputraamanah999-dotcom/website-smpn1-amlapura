import { useEffect } from 'react';

/**
 * Optional deterrent against casual copying on PUBLIC pages only
 * (enabled by site_settings.protect_content). It never blocks scrolling,
 * zoom, links, keyboard navigation or screen readers, and it exempts form
 * fields, links, code blocks and anything marked `.allow-copy` (contact
 * numbers, e-mail addresses, download links).
 */
export default function ContentProtection({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    const exempt = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el || typeof el.closest !== 'function') return false;
      return !!el.closest('input, textarea, select, [contenteditable="true"], .allow-copy, a[href], button, code, pre');
    };
    const block = (e: Event) => {
      if (!exempt(e.target)) e.preventDefault();
    };
    const events: (keyof DocumentEventMap)[] = ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'];
    events.forEach((ev) => document.addEventListener(ev, block, true));
    document.documentElement.classList.add('content-protected');
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, block, true));
      document.documentElement.classList.remove('content-protected');
    };
  }, [enabled]);
  return null;
}
