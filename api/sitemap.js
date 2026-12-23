// Dynamic sitemap.xml for public content (admin/portal routes excluded).
import supabase from './db-client.js';
import { setCors } from './_lib/http.js';

const STATIC = ['/', '/profil', '/akademik', '/warga-sekolah', '/berita', '/galeri', '/informasi', '/informasi/pengumuman', '/informasi/pengaduan', '/informasi/layanan', '/informasi/faq', '/informasi/buku-tamu', '/informasi/ppid', '/informasi/download', '/informasi/tautan', '/informasi/live', '/spmb', '/perpustakaan', '/mading', '/mading/kirim', '/cari', '/kontak', '/kebijakan-privasi'];

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default async function handler(req, res) {
  setCors(res);
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const base = `https://${host}`;
    const [news, pages, galleries, works] = await Promise.all([
      supabase.from('news').select('slug,published_at').eq('status', 'published').order('published_at', { ascending: false }).limit(500),
      supabase.from('pages').select('slug,updated_at').eq('is_published', true).limit(200),
      supabase.from('galleries').select('slug,created_at').eq('is_published', true).limit(200),
      supabase.from('student_works').select('slug,published_at').eq('status', 'published').limit(300),
    ]);
    const urls = [
      ...STATIC.map((p) => ({ loc: base + p, lastmod: null, prio: p === '/' ? '1.0' : '0.7' })),
      ...(news.data || []).map((n) => ({ loc: `${base}/berita/${n.slug}`, lastmod: n.published_at, prio: '0.8' })),
      ...(pages.data || []).map((p) => ({ loc: `${base}/halaman/${p.slug}`, lastmod: p.updated_at, prio: '0.6' })),
      ...(galleries.data || []).map((g) => ({ loc: `${base}/galeri/${g.slug}`, lastmod: g.created_at, prio: '0.5' })),
      ...(works.data || []).map((w) => ({ loc: `${base}/mading/karya/${w.slug}`, lastmod: w.published_at, prio: '0.5' })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(String(u.lastmod).slice(0, 10))}</lastmod>` : ''}<priority>${u.prio}</priority></url>`).join('\n')}\n</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=600');
    return res.status(200).send(xml);
  } catch (err) {
    console.error('sitemap error', err);
    return res.status(500).send('<error>sitemap unavailable</error>');
  }
}
