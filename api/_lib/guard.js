// Website guard: lapisan penjaga permintaan sebelum menyentuh database.
// 1) Sliding-window rate limit per IP (hemat memori, tanpa dependensi).
// 2) Blokir otomatis sementara untuk IP yang menyerang (4xx beruntun).
// 3) Daftar blokir manual yang diisi admin (tabel blocked_ips) — opsional,
//    dibaca jarang dan di-cache supaya tetap cepat.
// Catatan jujur: instance serverless memiliki memori terpisah per region/instance,
// jadi hitungan lokal bersifat best-effort; batas keras tetap ditopang rate limit
// bawaan Supabase dan Aturannya di dashboard Vercel.
import supabase from './db-client.js';
import { getIp } from './http.js';

const hits = new Map(); // ip -> timestamps (ms)
const strikes = new Map(); // ip -> { count, until }
let blockCache = { at: 0, set: new Set() };

const WINDOW_MS = 60_000;
const MAX_PER_MIN = 240; // normal visitor + admin polling stays far below this
const STRIKE_LIMIT = 90; // 4xx responses within one window before temporary block
const BLOCK_MS = 15 * 60_000;

function prune() {
  if (hits.size < 6000) return;
  const now = Date.now();
  for (const [k, arr] of hits) {
    const fresh = arr.filter((t) => now - t < WINDOW_MS);
    if (fresh.length) hits.set(k, fresh);
    else hits.delete(k);
  }
}

async function manualBlockSet() {
  const now = Date.now();
  if (now - blockCache.at < 30_000) return blockCache.set;
  blockCache = { at: now, set: new Set() };
  try {
    const { data } = await supabase
      .from('blocked_ips')
      .select('ip')
      .or(`expires_at.is.null,expires_at.gt.${new Date(now).toISOString()}`)
      .limit(500);
    for (const r of data || []) if (r.ip) blockCache.set.add(r.ip);
  } catch {
    /* tabel belum ada / RLS: lanjut tanpa blokir manual */
  }
  return blockCache.set;
}

/**
 * Dipanggil di awal tiap handler API publik. Mengembalikan null bila boleh
 * lanjut, atau objek error bila harus ditolak.
 */
export async function guard(req, scope = 'global') {
  const ip = getIp(req);
  const now = Date.now();

  // IP yang diblokir manual oleh admin
  const blocked = await manualBlockSet();
  if (blocked.has(ip)) return { status: 403, message: 'Akses dari jaringan Anda diblokir. Hubungi admin sekolah.' };

  // blokir otomatis
  const strike = strikes.get(ip);
  if (strike && strike.until > now) {
    return { status: 429, message: 'Terlalu banyak permintaan tidak valid. Coba lagi nanti.' };
  }

  // sliding window
  const arr = (hits.get(`${scope}:${ip}`) || []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= MAX_PER_MIN) {
    hits.set(`${scope}:${ip}`, arr);
    return { status: 429, message: 'Terlalu banyak permintaan. Perlambat sedikit lalu coba lagi.' };
  }
  arr.push(now);
  hits.set(`${scope}:${ip}`, arr);
  prune();
  return null;
}

/** Catat respons 4xx sebagai "strike" — penyerang yang menebak endpoint cepat terblokir. */
export function markFailure(req, status) {
  if (status < 400 || status >= 500) return;
  const ip = getIp(req);
  const now = Date.now();
  const s = strikes.get(ip) || { count: 0, until: 0, window: now };
  if (now - s.window > WINDOW_MS) {
    s.count = 0;
    s.window = now;
  }
  s.count += 1;
  if (s.count >= STRIKE_LIMIT) {
    s.count = 0;
    s.until = now + BLOCK_MS;
  }
  strikes.set(ip, s);
  if (strikes.size > 4000) {
    for (const [k, v] of strikes) if (v.until < now && v.count === 0 && now - v.window > WINDOW_MS) strikes.delete(k);
  }
}

/** Reset blokir otomatis untuk satu IP (mis. dari Admin). */
export function clearStrikes(ip) {
  if (ip) strikes.delete(ip);
  else strikes.clear();
}
