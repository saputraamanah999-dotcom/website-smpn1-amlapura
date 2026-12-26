// Dispatcher tunggal untuk hemat kuota fungsi serverless Vercel Hobby.
// Semua endpoint ringan berbagi SATU function ini (op=...), sehingga kuota 12
// fungsi Hobby tidak terlampaui dan cold start lebih jarang terjadi.
//   op=me|notifications|cases|reviews|search|sitemap|stats|osis|analytics|login|state
// Client memanggil /api/core?op=... langsung; rewrite vercel.json tetap ada
// sebagai jaring pengaman untuk URL lama.
import {
  me, notifications, cases, reviews, search, sitemap,
  stats, osis, analytics, login, state, news_like,
  admin_notifs, comments, push,
} from './_lib/handlers.js';
import { guard, markFailure } from './_lib/guard.js';

const OPS = { me, notifications, cases, reviews, search, sitemap, stats, osis, analytics, login, state, news_like, admin_notifs, comments, push };

export default async function handler(req, res) {
  // Guard situs: rate limit per IP + blokir serangan + blokir manual admin.
  const g = await guard(req, 'core');
  if (g) {
    markFailure(req, g.status);
    return res.status(g.status).json({ error: g.message });
  }
  const op = String(req.query.op || '');
  const fn = OPS[op];
  if (!fn) {
    markFailure(req, 404);
    return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  }
  return fn(req, res);
}
