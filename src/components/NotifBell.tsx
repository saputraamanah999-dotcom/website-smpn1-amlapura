/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * LONCENG NOTIFIKASI (dipakai di beranda publik & panel admin).
 *
 * Kencang & realtime:
 *  - Supabase Realtime (websocket) pada tabel `notifications` (kabar personal)
 *    dan `admin_notifications` (kiriman publik utk staf) → pesan masuk dalam
 *    < 1 detik, bukan lagi polling 15 detik.
 *  - Polling ringan tetap ada sebagai cadangan (6–8 dtk, hanya saat tab tampak).
 *
 * Push browser:
 *  - Tombol "Aktifkan notifikasi" meminta izin browser (popup) lalu
 *    berlangganan Web Push (VAPID). Setelah itu pesan tetap muncul walau tab
 *    ditutup — dikirim service worker (public/sw.js).
 *  - Saat tab terbuka, pesan baru juga muncul sebagai notifikasi OS.
 *
 * Klik item kiriman publik → langsung dibawa ke halaman fiturnya di admin
 * (mis. Pengaduan, SPMB, Sirkulasi) dan item ditandai sudah dicek.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { subscribeTable } from '../lib/realtime';
import { get, post } from '../lib/api';
import { timeAgo } from '../lib/format';
import Icon from './Icon';
import { cn, useToast } from './ui';

type PushState = 'unsupported' | 'denied' | 'default' | 'granted';

const PROMPT_KEY = 'smpn1_push_prompt_at';

function urlB64ToUint8Array(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const base64 = (b64 + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function swRegistration(): Promise<ServiceWorkerRegistration | null> {
  try {
    if (!('serviceWorker' in navigator)) return null;
    return (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.ready);
  } catch {
    return null;
  }
}

export default function NotifBell({
  variant = 'public',
  className,
  tourId,
  pathname,
  onAdminUpdate,
}: {
  variant?: 'public' | 'admin';
  className?: string;
  tourId?: string;
  pathname?: string;
  onAdminUpdate?: (list: any[]) => void;
}) {
  const { user, me } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [userNotifs, setUserNotifs] = useState<any[]>([]);
  const [adminNotifs, setAdminNotifs] = useState<any[]>([]);
  const [adminAvail, setAdminAvail] = useState<boolean | null>(null);
  const [pushState, setPushState] = useState<PushState>('default');
  const [subscribing, setSubscribing] = useState(false);
  const isStaff = !!me?.isStaff;
  const lastAdminIdRef = useRef(0);
  const lastUserIdRef = useRef(0);
  const adminListRef = useRef<any[]>([]);

  /* ---------- muat data ---------- */
  const loadUserNotifs = useCallback(async () => {
    if (!user) { setUserNotifs([]); return; }
    try {
      const res = await get<any>('/api/notifications');
      setUserNotifs(res.data || []);
    } catch { /* abaikan */ }
  }, [user]);

  const loadAdminNotifs = useCallback(async () => {
    if (!isStaff) return;
    try {
      const res = await get<any>('/api/core?op=admin_notifs');
      if (res && res.available === false) { setAdminAvail(false); return; }
      setAdminAvail(true);
      const list: any[] = Array.isArray(res?.data) ? res.data : [];
      setAdminNotifs(list);
      adminListRef.current = list;
      onAdminUpdate?.(list);
    } catch { /* abaikan */ }
  }, [isStaff, onAdminUpdate]);

  /* ---------- notifikasi OS saat ada pesan baru ---------- */
  const showNative = useCallback(async (title: string, body: string, url?: string) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      const reg = await swRegistration();
      const options = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: `smpn1-${url || ''}`, data: { url: url || '/' } };
      if (reg) await reg.showNotification(title, options as NotificationOptions);
      else new Notification(title, options);
    } catch { /* abaikan */ }
  }, []);

  useEffect(() => {
    if (typeof Notification === 'undefined') { setPushState('unsupported'); return; }
    setPushState(Notification.permission as PushState);
  }, []);

  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    const t = setInterval(() => setPushState(Notification.permission as PushState), 4000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const maxAdmin = Math.max(0, ...adminNotifs.map((n) => Number(n.id) || 0));
    const maxUser = Math.max(0, ...userNotifs.map((n) => Number(n.id) || 0));
    if (lastAdminIdRef.current && maxAdmin > lastAdminIdRef.current) {
      const newest = adminNotifs[0];
      void showNative(newest?.title || 'Pesan baru', newest?.detail || '', newest?.link);
    }
    if (lastUserIdRef.current && maxUser > lastUserIdRef.current) {
      const newest = userNotifs[0];
      void showNative(newest?.title || 'Kabar baru', newest?.message || '', newest?.link);
    }
    lastAdminIdRef.current = Math.max(lastAdminIdRef.current, maxAdmin);
    lastUserIdRef.current = Math.max(lastUserIdRef.current, maxUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminNotifs, userNotifs]);

  /* ---------- REALTIME + polling cadangan ---------- */
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (isStaff && adminAvail !== false) cleanups.push(subscribeTable('admin_notifications', () => void loadAdminNotifs()));
    if (user) cleanups.push(subscribeTable('notifications', () => void loadUserNotifs()));
    return () => cleanups.forEach((c) => c());
  }, [isStaff, adminAvail, user, loadAdminNotifs, loadUserNotifs]);

  useEffect(() => {
    let alive = true;
    const tick = () => {
      if (!alive || document.visibilityState !== 'visible') return;
      void loadAdminNotifs();
      void loadUserNotifs();
    };
    tick();
    const id = setInterval(tick, 7000);
    const onVis = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [loadAdminNotifs, loadUserNotifs]);

  // Admin membuka halaman fitur → tandai kiriman dengan tautan fitur itu
  // sudah dicek, sehingga badge "1" di samping menu hilang setelah dibuka.
  useEffect(() => {
    if (variant !== 'admin' || !pathname?.startsWith('/admin')) return;
    const link = pathname.replace(/\/$/, '');
    if (link === '/admin' || link === '/admin/') return;
    post('/api/core?op=admin_notifs', { action: 'check-link', link })
      .then(() => void loadAdminNotifs())
      .catch(() => { /* abaikan */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, pathname]);

  /* ---------- Web Push: izin + langganan ---------- */
  const subscribePush = useCallback(async (): Promise<boolean> => {
    try {
      const reg = await swRegistration();
      if (!reg) throw new Error('Service worker belum siap. Muat ulang halaman lalu coba lagi.');
      const res = await fetch('/api/core?op=push');
      const j = await res.json();
      if (!j?.available) throw new Error('Server belum siap push. Jalankan migrasi v12 di Supabase.');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(j.key) as BufferSource });
      await post('/api/core?op=push', { action: 'subscribe', endpoint: sub.endpoint, keys: (sub as any).toJSON().keys });
      return true;
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengaktifkan notifikasi.');
      return false;
    }
  }, [toast]);

  const enableNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') { toast.error('Browser ini tidak mendukung notifikasi.'); return; }
    setSubscribing(true);
    try {
      if (Notification.permission === 'default') {
        const p = await Notification.requestPermission();
        setPushState(p as PushState);
        if (p !== 'granted') { toast.info('Izin notifikasi belum diberikan. Bisa diaktifkan lagi lewat pengaturan situs di browser.'); return; }
      } else if (Notification.permission === 'denied') {
        toast.info('Notifikasi diblokir browser. Aktifkan lewat ikon gembok di address bar → Notifikasi.');
        return;
      }
      const okSub = await subscribePush();
      if (okSub) {
        toast.success('Notifikasi browser aktif! Kabar baru akan langsung muncul.');
        try {
          const reg = await swRegistration();
          await reg?.showNotification('Notifikasi aktif', { body: 'Anda akan menerima kabar penting dari sekolah.', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'smpn1-welcome' });
        } catch { /* abaikan */ }
      }
    } finally {
      setSubscribing(false);
    }
  }, [toast, subscribePush]);

  // Popup izinkan notifikasi: sekali per 7 hari, setelah gestur pertama.
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
    let asked = false;
    try { asked = Date.now() - Number(localStorage.getItem(PROMPT_KEY) || 0) < 7 * 864e5; } catch { asked = false; }
    if (asked) return;
    const onFirst = async () => {
      document.removeEventListener('click', onFirst);
      try { localStorage.setItem(PROMPT_KEY, String(Date.now())); } catch { /* abaikan */ }
      const p = await Notification.requestPermission();
      setPushState(p as PushState);
      if (p === 'granted') void subscribePush();
    };
    document.addEventListener('click', onFirst, { once: true });
    return () => document.removeEventListener('click', onFirst);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- aksi ---------- */
  const unreadAdmin = adminNotifs.filter((n) => !n.is_checked).length;
  const unreadUser = userNotifs.filter((n) => !n.is_read).length;
  const total = unreadAdmin + unreadUser;

  const openItem = async (n: any) => {
    setOpen(false);
    if (!n.is_checked) {
      setAdminNotifs((l) => l.map((x) => (x.id === n.id ? { ...x, is_checked: true } : x)));
      try { await post('/api/core?op=admin_notifs', { action: 'check', id: n.id }); } catch { /* abaikan */ }
      void loadAdminNotifs();
    }
    if (n.link) navigate(n.link);
  };

  const readItem = async (n: any) => {
    setOpen(false);
    setUserNotifs((l) => l.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    try { await post('/api/notifications', { action: 'read', id: n.id }); } catch { /* abaikan */ }
    if (n.link) navigate(n.link);
  };

  const markAllAdmin = async () => {
    try {
      await post('/api/core?op=admin_notifs', { action: 'check-all' });
      setAdminNotifs((l) => l.map((x) => ({ ...x, is_checked: true })));
      toast.success('Semua kiriman ditandai sudah dicek.');
    } catch (e: any) { toast.error(e?.message || 'Gagal memperbarui notifikasi.'); }
  };

  const markAllUser = async () => {
    try {
      await post('/api/notifications', { action: 'read-all' });
      setUserNotifs((l) => l.map((x) => ({ ...x, is_read: true })));
      toast.success('Semua kabar ditandai terbaca.');
    } catch (e: any) { toast.error(e?.message || 'Gagal memperbarui notifikasi.'); }
  };

  // Tutup panel saat menekan di luar / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el.closest('[data-notif-bell]')) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pushCard = (
    <div className="border-b border-line/70 bg-softblue/50 px-4 py-3">
      {pushState === 'granted' ? (
        <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-navy">
          <Icon name="bell" className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          Notifikasi browser aktif. Kabar baru langsung muncul, bahkan saat tab ditutup.
        </p>
      ) : (
        <>
          <p className="text-[12.5px] font-bold text-navy">Aktifkan notifikasi browser</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600">
            {pushState === 'unsupported'
              ? 'Browser ini tidak mendukung notifikasi.'
              : pushState === 'denied'
                ? 'Notifikasi diblokir. Aktifkan lewat ikon gembok di address bar.'
                : 'Dapatkan kabar langsung di layar: kiriman baru untuk admin, buku siap diambil, nilai tugas, dan pengumuman.'}
          </p>
          {pushState !== 'unsupported' && pushState !== 'denied' && (
            <button
              type="button"
              onClick={enableNotifications}
              disabled={subscribing}
              className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-navy px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-royal disabled:opacity-60"
            >
              <Icon name="bell" className="h-3.5 w-3.5" /> {subscribing ? 'Mengaktifkan…' : 'Izinkan Notifikasi'}
            </button>
          )}
        </>
      )}
    </div>
  );

  const bellBtn = (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      aria-label="Notifikasi"
      aria-expanded={open}
      data-tour={tourId || undefined}
      className={cn(
        'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-navy transition-colors hover:bg-softblue',
        className
      )}
    >
      <Icon name="bell" className="h-[18px] w-[18px]" />
      {total > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white shadow">
          {total > 99 ? '99+' : total}
        </span>
      )}
    </button>
  );

  return (
    <div className="relative" data-notif-bell>
      {bellBtn}
      {open && (
        <div className={cn(
          'fixed inset-x-2 z-[80] flex max-h-[72vh] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-glass)]',
          variant === 'admin' ? 'top-[72px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]' : 'top-[76px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]'
        )}>
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="text-sm font-bold text-navy">Notifikasi{total > 0 ? ` · ${total} baru` : ''}</p>
            <div className="flex items-center gap-2">
              {isStaff && adminAvail && unreadAdmin > 0 && (
                <button type="button" onClick={markAllAdmin} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-academic hover:bg-softblue hover:underline">Tandai kiriman dicek</button>
              )}
              {user && unreadUser > 0 && (
                <button type="button" onClick={markAllUser} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-academic hover:bg-softblue hover:underline">Tandai terbaca</button>
              )}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {pushCard}

            {isStaff && (
              <div className="border-b border-line/70 bg-white">
                <p className="px-4 pt-3 pb-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-academic">Kiriman publik untuk admin{adminAvail === false ? ' (belum aktif)' : ''}</p>
                {adminAvail === false ? (
                  <p className="px-4 pb-3 text-[12.5px] leading-relaxed text-muted">Tabel notifikasi belum ada. Jalankan migrasi v11 &amp; v12 di Supabase agar lonceng kiriman aktif.</p>
                ) : adminNotifs.length === 0 ? (
                  <p className="px-4 pb-3 text-[12.5px] text-muted">Tidak ada kiriman baru. Semua pengaduan, SPMB, reservasi, komentar, dan pesan sudah ditindak.</p>
                ) : (
                  <ul>
                    {adminNotifs.slice(0, 20).map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => void openItem(n)} className={cn('block w-full border-b border-line/60 px-4 py-3 text-left transition-colors last:border-0 hover:bg-softblue/60', !n.is_checked && 'bg-softblue/40')}>
                          <span className="flex items-start gap-2">
                            {!n.is_checked && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />}
                            <span className="min-w-0 flex-1 break-words text-[13.5px] font-bold leading-snug text-navy">{n.title}</span>
                            <Icon name="arrow-right" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                          </span>
                          {n.detail && <span className="mt-0.5 block break-words pl-3.5 text-[12.5px] leading-relaxed text-slate-600">{n.detail}</span>}
                          <span className="mt-1 block pl-3.5 text-[10.5px] text-muted">{timeAgo(n.created_at)} · klik untuk membuka fitur</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {user ? (
              <div className="bg-white">
                <p className="px-4 pt-3 pb-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-academic">Kabar untuk Anda</p>
                {userNotifs.length === 0 ? (
                  <p className="px-4 pb-3 text-[12.5px] text-muted">Belum ada kabar personal (nilai, peminjaman buku, izin, dsb.).</p>
                ) : (
                  <ul>
                    {userNotifs.slice(0, 20).map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => void readItem(n)} className={cn('block w-full border-b border-line/60 px-4 py-3 text-left transition-colors last:border-0 hover:bg-softblue/60', !n.is_read && 'bg-softblue/40')}>
                          <span className="flex items-start gap-2">
                            {!n.is_read && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />}
                            <span className="min-w-0 flex-1 break-words text-[13.5px] font-bold leading-snug text-navy">{n.title}</span>
                          </span>
                          <span className="mt-0.5 block break-words pl-3.5 text-[12.5px] leading-relaxed text-slate-600">{n.message}</span>
                          <span className="mt-1 block pl-3.5 text-[10.5px] text-muted">{timeAgo(n.created_at)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="px-4 py-3 text-[12px] leading-relaxed text-muted">
                Masuk portal untuk menerima kabar personal (status peminjaman buku, kelas, dsb.).
                Kiriman Anda tetap diproses admin tanpa perlu login.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
