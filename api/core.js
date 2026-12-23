// Dispatcher tunggal untuk endpoint yang digabung (hemat kuota fungsi Vercel Hobby).
// Rewrites di vercel.json memetakan path lama ke sini dengan parameter op:
//   /api/me             -> /api/core?op=me
//   /api/notifications  -> /api/core?op=notifications
//   /api/cases          -> /api/core?op=cases
//   /api/reviews        -> /api/core?op=reviews
//   /api/search         -> /api/core?op=search
//   /api/sitemap        -> /api/core?op=sitemap
// Perilaku tiap endpoint tidak berubah (logika pindah utuh ke _lib/handlers.js).
import { me, notifications, cases, reviews, search, sitemap } from './_lib/handlers.js';

const OPS = { me, notifications, cases, reviews, search, sitemap };

export default async function handler(req, res) {
  const op = String(req.query.op || '');
  const fn = OPS[op];
  if (!fn) return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  return fn(req, res);
}
