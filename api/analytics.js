// Privacy-aware visitor analytics.
// POST /api/analytics  -> ingest one event (public, rate limited, no PII)
// GET  /api/analytics?range=30 -> aggregated dashboard (analytics.view)
import supabase from './_lib/db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { setCors, clean, parseUA, getIp, rateLimit, fail } from './_lib/http.js';

const EVENT_TYPES = ['page_view', 'session_start', 'outbound_click', 'file_download', 'search', 'form_submit', 'news_view', 'announcement_view', 'portal_view', 'cta_click', 'banner_view', 'banner_click'];

function top(map, n = 8) {
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, value]) => ({ label, value }));
}

function aggregate(events) {
  const out = {
    page_views: 0, sessions: 0, events: 0, visitors: new Set(), sessionDates: {},
    paths: {}, referrers: {}, devices: {}, browsers: {}, os: {}, screens: {}, utm: {}, searches: {}, cta: {}, banners: {},
  };
  for (const e of events) {
    if (e.is_internal) continue;
    out.events++;
    const sid = e.session_id || null;
    const day = (e.created_at || '').slice(0, 10);
    if (e.event_type === 'page_view') {
      out.page_views++;
      if (sid) out.visitors.add(sid);
      out.paths[e.path || '/'] = (out.paths[e.path || '/'] || 0) + 1;
      if (sid) (out.sessionDates[sid] || (out.sessionDates[sid] = new Set())).add(day);
    }
    if (e.event_type === 'session_start') out.sessions++;
    if (e.referrer) {
      try {
        const host = new URL(e.referrer).hostname.replace(/^www\./, '');
        if (host && !host.includes('localhost')) out.referrers[host] = (out.referrers[host] || 0) + 1;
      } catch { /* ignore malformed referrer */ }
    }
    if (e.device) out.devices[e.device] = (out.devices[e.device] || 0) + 1;
    if (e.browser) out.browsers[e.browser] = (out.browsers[e.browser] || 0) + 1;
    if (e.os) out.os[e.os] = (out.os[e.os] || 0) + 1;
    if (e.screen_class) out.screens[e.screen_class] = (out.screens[e.screen_class] || 0) + 1;
    if (e.utm_source) out.utm[e.utm_source] = (out.utm[e.utm_source] || 0) + 1;
    if (e.event_type === 'search' && e.search_term) out.searches[e.search_term] = (out.searches[e.search_term] || 0) + 1;
    if (e.event_type === 'cta_click') {
      let label = 'CTA';
      try { label = (typeof e.meta === 'string' ? JSON.parse(e.meta) : e.meta)?.label || 'CTA'; } catch { /* ignore */ }
      out.cta[label] = (out.cta[label] || 0) + 1;
    }
    if (e.event_type === 'banner_view' || e.event_type === 'banner_click') {
      let label = 'Banner';
      try { label = (typeof e.meta === 'string' ? JSON.parse(e.meta) : e.meta)?.title || 'Banner'; } catch { /* ignore */ }
      const key = `${e.event_type === 'banner_click' ? 'Klik' : 'Tayang'}: ${label}`;
      out.banners[key] = (out.banners[key] || 0) + 1;
    }
  }
  const returning = Object.values(out.sessionDates).filter((s) => s.size > 1).length;
  return {
    page_views: out.page_views,
    sessions: out.sessions,
    events: out.events,
    unique_visitors: out.visitors.size,
    returning_visitors: returning,
    top_pages: top(out.paths, 10),
    referrers: top(out.referrers, 8),
    devices: top(out.devices, 6),
    browsers: top(out.browsers, 6),
    os: top(out.os, 6),
    screens: top(out.screens, 6),
    utm_sources: top(out.utm, 8),
    searches: top(out.searches, 10),
    cta_clicks: top(out.cta, 8),
    banner_interactions: top(out.banners, 8),
  };
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'POST') {
      const ip = getIp(req);
      if (!rateLimit(`analytics:${ip}`, 180, 60000)) return fail(res, 429, 'Terlalu banyak event.');
      const body = req.body || {};
      const eventType = EVENT_TYPES.includes(body.event_type) ? body.event_type : null;
      if (!eventType) return fail(res, 400, 'event_type tidak valid.');
      const ua = req.headers['user-agent'] || '';
      const { device, browser, os } = parseUA(ua);
      let isInternal = false;
      if (req.headers.authorization) {
        const ctx = await getAuth(req);
        if (ctx?.isStaff) isInternal = true;
      }
      const row = {
        event_type: eventType,
        path: clean(body.path, 240) || '/',
        referrer: clean(body.referrer, 300),
        session_id: clean(body.session_id, 64),
        device,
        browser,
        os,
        screen_class: clean(body.screen_class, 20),
        utm_source: clean(body.utm_source, 80),
        utm_medium: clean(body.utm_medium, 80),
        utm_campaign: clean(body.utm_campaign, 80),
        search_term: clean(body.search_term, 100),
        meta: body.meta && typeof body.meta === 'object' ? body.meta : null,
        is_internal: isInternal,
      };
      const { error } = await supabase.from('analytics_events').insert(row);
      if (error) throw error;

      if (!isInternal && (eventType === 'page_view' || eventType === 'session_start')) {
        // Daily aggregate. The table has no unique(date) constraint, so concurrent
        // events could create duplicate rows (this previously broke the chart).
        // We now fold any duplicates into the first row of the day (self-healing)
        // and the GET handler aggregates by date as well.
        // Daily bucket uses WITA (Asia/Makassar, UTC+8) so the school's day boundary is respected.
        const date = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
        const pv = eventType === 'page_view' ? 1 : 0;
        const ss = eventType === 'session_start' ? 1 : 0;
        const { data: rows } = await supabase.from('analytics_daily').select('*').eq('date', date).order('id', { ascending: true });
        if (rows && rows.length) {
          const base = rows[0];
          const totals = rows.reduce((acc, r) => ({ pv: acc.pv + (r.page_views || 0), ss: acc.ss + (r.sessions || 0), uv: acc.uv + (r.unique_visitors || 0) }), { pv: 0, ss: 0, uv: 0 });
          await supabase.from('analytics_daily').update({
            page_views: totals.pv + pv,
            sessions: totals.ss + ss,
            unique_visitors: totals.uv + ss,
            updated_at: new Date().toISOString(),
          }).eq('id', base.id);
          if (rows.length > 1) {
            await supabase.from('analytics_daily').delete().in('id', rows.slice(1).map((r) => r.id));
          }
        } else {
          await supabase.from('analytics_daily').insert({ date, page_views: pv, sessions: ss, unique_visitors: ss, updated_at: new Date().toISOString() });
        }
      }
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
      if (!can(ctx, 'analytics.view')) return fail(res, 403, 'Akses ditolak.');
      const range = Math.min(365, Math.max(1, parseInt(req.query.range || '30', 10) || 30));
      const now = new Date();
      const since = new Date(now.getTime() - range * 86400000);
      const prevSince = new Date(since.getTime() - range * 86400000);
      const cols = 'event_type,path,referrer,session_id,device,browser,os,screen_class,utm_source,utm_medium,utm_campaign,search_term,meta,is_internal,created_at';
      const [curRes, prevRes, dailyRes, newsRes] = await Promise.all([
        supabase.from('analytics_events').select(cols).gte('created_at', since.toISOString()).order('created_at', { ascending: false }).limit(20000),
        supabase.from('analytics_events').select(cols).gte('created_at', prevSince.toISOString()).lt('created_at', since.toISOString()).limit(20000),
        supabase.from('analytics_daily').select('*').gte('date', since.toISOString().slice(0, 10)).order('date', { ascending: true }),
        supabase.from('news').select('id,title,slug,views').eq('status', 'published').order('views', { ascending: false }).limit(5),
      ]);
      if (curRes.error) throw curRes.error;
      // Aggregate daily rows by date (defensive: tolerates duplicate rows per date).
      const dailyMap = new Map();
      for (const r of dailyRes.data || []) {
        const cur = dailyMap.get(r.date) || { date: r.date, page_views: 0, unique_visitors: 0, sessions: 0 };
        cur.page_views += r.page_views || 0;
        cur.unique_visitors += r.unique_visitors || 0;
        cur.sessions += r.sessions || 0;
        dailyMap.set(r.date, cur);
      }
      const daily = [...dailyMap.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
      return res.status(200).json({
        range,
        current: aggregate(curRes.data || []),
        previous: aggregate(prevRes.data || []),
        daily,
        top_news: newsRes.data || [],
        generated_at: now.toISOString(),
      });
    }

    return fail(res, 405, 'Metode tidak diizinkan.');
  } catch (err) {
    console.error('analytics API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
