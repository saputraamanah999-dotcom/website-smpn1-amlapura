/**
 * Real-time tanpa refresh: gabungan Supabase Realtime + polling pintar.
 *
 * - Bila Supabase Realtime aktif (tabel ada di publication supabase_realtime),
 *   perubahan langsung mendorong pembaruan (websocket, < 1 detik).
 * - Bila realtime tidak tersedia, dipakai polling sidik-jari (endpoint
 *   /api/core?op=state): hanya timestamp/jumlah — murah, cepat, aman.
 *
 * Dipakai SiteContext (pengaturan/menu/banner), ulasan, dan panel admin.
 */
import { useEffect, useRef } from 'react';
import supabase from './supabase';

type ChangeHandler = (table: string) => void;

/**
 * Berlangganan perubahan pada satu tabel publik.
 * Mengembalikan fungsi bersih. Aman dipanggil meski realtime belum diaktifkan
 * di dashboard Supabase — langganan gagal diabaikan dan polling jadi cadangan.
 */
export function subscribeTable(table: string, onChange: ChangeHandler) {
  let channel = supabase.channel(`tbl-${table}`);
  channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange(table));
  channel.subscribe((status) => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      try { supabase.removeChannel(channel); } catch { /* abaikan */ }
    }
  });
  return () => {
    try { supabase.removeChannel(channel); } catch { /* abaikan */ }
  };
}

/**
 * Polling sidik-jari untuk SEMUA tabel yang dipantau sekaligus (satu permintaan
 * ringan tiap interval). Memanggil onChange bila ada tabel yang berubah.
 */
export function useFingerprintPolling(tables: string[], onChange: ChangeHandler, intervalMs = 5000) {
  const lastRef = useRef<string>('');
  const cbRef = useRef(onChange);
  useEffect(() => { cbRef.current = onChange; });
  const tablesKey = tables.join(',');

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (!alive || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/core?op=state', { headers: { 'Content-Type': 'application/json' } });
        if (!res.ok) return;
        const json = await res.json();
        const fp = JSON.stringify(json?.s || {});
        if (lastRef.current && fp !== lastRef.current) {
          const prev: Record<string, unknown> = JSON.parse(lastRef.current);
          const next: Record<string, unknown> = json?.s || {};
          for (const t of tablesKey.split(',')) {
            if (prev[t] !== next[t] || prev[`n_${t}`] !== next[`n_${t}`]) cbRef.current(t);
          }
        }
        lastRef.current = fp;
      } catch {
        /* offline: coba lagi pada siklus berikutnya */
      }
    };
    void tick();
    const id = setInterval(tick, intervalMs);
    const onVis = () => { if (document.visibilityState === 'visible') void tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [tablesKey, intervalMs]);
}

/**
 * Kombinasi lengkap untuk satu halaman: realtime per tabel + polling cadangan.
 */
export function useLiveTables(tables: string[], onChange: ChangeHandler, intervalMs = 6000) {
  const tablesKey = tables.join(',');
  useEffect(() => {
    const list = tablesKey.split(',');
    const cleanups = list.map((t) => subscribeTable(t, onChange));
    return () => cleanups.forEach((c) => c());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tablesKey]);

  useFingerprintPolling(tablesKey.split(','), onChange, intervalMs);
}
