// Shared HTTP helpers: CORS, rate limiting, sanitisation, audit logging.
const buckets = new Map();

export function rateLimit(key, max = 10, windowMs = 60000) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    buckets.set(key, arr);
    return false;
  }
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > 4000) buckets.clear();
  return true;
}

export function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export function getIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = Array.isArray(fwd) ? fwd[0] : (fwd || '').split(',')[0].trim();
  return ip || req.socket?.remoteAddress || 'unknown';
}

/** Strip all markup — for plain text columns. */
export function clean(v, max = 5000) {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/<[^>]*>/g, '').replace(/\u0000/g, '').trim();
  return s.slice(0, max);
}

/** Allow a safe subset of markup for rich text columns (stored XSS defence). */
export function sanitizeHtml(input, max = 80000) {
  if (!input) return '';
  let h = String(input).slice(0, max);
  h = h.replace(/<!--[\s\S]*?-->/g, '');
  h = h.replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|svg|math)\b[\s\S]*?<\/\1>/gi, '');
  h = h.replace(/<\/?(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|svg|math)\b[^>]*>/gi, '');
  h = h.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  h = h.replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'\s>]*/gi, '$1="#"');
  h = h.replace(/(href|src)\s*=\s*("|')?\s*data:text\/html[^"'\s>]*/gi, '$1="#"');
  h = h.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, '');
  return h.trim();
}

export function isSafeUrl(url) {
  if (!url) return false;
  const u = String(url).trim();
  if (u.startsWith('/') && !u.startsWith('//')) return true;
  if (u.startsWith('#')) return false;
  return /^https?:\/\//i.test(u) || /^mailto:/i.test(u) || /^tel:/i.test(u);
}

export function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

export function randomCode(prefix = '', len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return prefix ? `${prefix}-${out}` : out;
}

export function parseUA(ua = '') {
  const s = String(ua);
  let device = 'desktop';
  if (/iPad|Tablet/i.test(s)) device = 'tablet';
  else if (/Mobi|Android|iPhone|iPod/i.test(s)) device = 'mobile';
  let browser = 'Lainnya';
  if (/Edg\//.test(s)) browser = 'Edge';
  else if (/OPR\//.test(s)) browser = 'Opera';
  else if (/Chrome\//.test(s) && !/Chromium/.test(s)) browser = 'Chrome';
  else if (/Firefox\//.test(s)) browser = 'Firefox';
  else if (/Safari\//.test(s)) browser = 'Safari';
  let os = 'Lainnya';
  if (/Android/.test(s)) os = 'Android';
  else if (/iPhone|iPad|iPod/.test(s)) os = 'iOS';
  else if (/Windows/.test(s)) os = 'Windows';
  else if (/Mac OS X/.test(s)) os = 'macOS';
  else if (/Linux/.test(s)) os = 'Linux';
  return { device, browser, os };
}

export async function writeAudit(supabase, ctx, action, resource, resourceId, details) {
  try {
    let safe = null;
    if (details && typeof details === 'object') {
      safe = JSON.parse(JSON.stringify(details).slice(0, 4000));
    }
    await supabase.from('audit_logs').insert({
      user_id: ctx?.user?.id || null,
      user_email: ctx?.user?.email || 'system',
      action,
      resource,
      resource_id: resourceId !== undefined && resourceId !== null ? String(resourceId) : null,
      details: safe,
    });
  } catch (e) {
    console.error('audit failed', e?.message);
  }
}

export function fail(res, status, message) {
  return res.status(status).json({ error: message });
}
