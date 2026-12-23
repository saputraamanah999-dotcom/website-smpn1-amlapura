// Statistik pengunjung publik untuk footer (tanpa PII, tanpa IP mentah).
// GET /api/stats -> { today: {page_views, visitors}, total: {...}, online }
// Sumber data: agregat harian analytics_daily (dibuat oleh api/analytics.js, zona WITA)
// dan sesi aktif dalam 5 menit terakhir (hanya hash sesi anonim).
import supabase from './_lib/db-client.js';
import { setCors, fail } from './_lib/http.js';

export function summarizeDaily(rows) {
  let pv = 0;
  let uv = 0;
  for (const r of rows) {
    pv += r.page_views || 0;
    uv += r.unique_visitors || 0;
  }
  return { page_views: pv, visitors: uv };
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'Metode tidak diizinkan.');
  try {
    // Batas hari: WITA (Asia/Makassar, UTC+8) mengikuti bucket harian analytics.
    const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const [todayRes, totalRes, onlineRes] = await Promise.all([
      supabase.from('analytics_daily').select('page_views,unique_visitors').eq('date', today),
      supabase.from('analytics_daily').select('page_views,unique_visitors'),
      supabase.from('analytics_events').select('session_id,created_at').gte('created_at', since).in('event_type', ['page_view', 'session_start']).limit(500),
    ]);
    const firstErr = todayRes.error || totalRes.error || onlineRes.error;
    if (firstErr) throw firstErr;
    const sessions = new Set();
    for (const e of onlineRes.data || []) {
      if (e.session_id) sessions.add(e.session_id);
    }
    return res.status(200).json({
      today: summarizeDaily(todayRes.data || []),
      total: summarizeDaily(totalRes.data || []),
      online: sessions.size,
    });
  } catch (err) {
    console.error('stats API error:', err);
    return res.status(500).json({ error: 'Statistik sementara tidak tersedia.' });
  }
}
