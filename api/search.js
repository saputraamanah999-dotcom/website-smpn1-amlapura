// Global public search across published content.
import supabase from './db-client.js';
import { setCors, clean, fail } from './_lib/http.js';

const nowIso = () => new Date().toISOString();

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'Metode tidak diizinkan.');
  try {
    const q = clean(req.query.q || '', 60);
    if (q.length < 2) return res.status(200).json({ q, groups: [], total: 0 });
    const s = q.replace(/[,()%]/g, ' ').trim();
    const like = `%${s}%`;
    const newsOr = `status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso()})`;
    const [pages, news, announcements, agendas, documents, books, services, works] = await Promise.all([
      supabase.from('pages').select('id,title,slug,subtitle').eq('is_published', true).or(`title.ilike.${like},subtitle.ilike.${like}`).limit(5),
      supabase.from('news').select('id,title,slug,excerpt,published_at').or(newsOr).or(`title.ilike.${like},excerpt.ilike.${like}`).order('published_at', { ascending: false }).limit(6),
      supabase.from('announcements').select('id,title,body,category,created_at').eq('status', 'published').or(`title.ilike.${like},body.ilike.${like}`).limit(4),
      supabase.from('agendas').select('id,title,slug,start_at,location').eq('is_published', true).or(`title.ilike.${like},location.ilike.${like}`).limit(4),
      supabase.from('documents').select('id,title,description,file_url,category').eq('is_published', true).or(`title.ilike.${like},description.ilike.${like}`).limit(4),
      supabase.from('books').select('id,title,author,summary').eq('is_published', true).or(`title.ilike.${like},author.ilike.${like}`).limit(5),
      supabase.from('services').select('id,name,slug,description').eq('is_published', true).or(`name.ilike.${like},description.ilike.${like}`).limit(4),
      supabase.from('student_works').select('id,title,slug,description,author_name').eq('status', 'published').or(`title.ilike.${like},description.ilike.${like},author_name.ilike.${like}`).limit(4),
    ]);
    const strip = (h) => (h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    const groups = [
      { type: 'Berita', items: (news.data || []).map((r) => ({ title: r.title, excerpt: r.excerpt || '', url: `/berita/${r.slug}`, meta: (r.published_at || '').slice(0, 10) })) },
      { type: 'Halaman', items: (pages.data || []).map((r) => ({ title: r.title, excerpt: r.subtitle || '', url: `/halaman/${r.slug}`, meta: 'Halaman' })) },
      { type: 'Pengumuman', items: (announcements.data || []).map((r) => ({ title: r.title, excerpt: strip(r.body), url: '/informasi/pengumuman', meta: r.category || 'Pengumuman' })) },
      { type: 'Agenda', items: (agendas.data || []).map((r) => ({ title: r.title, excerpt: r.location || '', url: '/akademik#agenda', meta: (r.start_at || '').slice(0, 10) })) },
      { type: 'Dokumen', items: (documents.data || []).map((r) => ({ title: r.title, excerpt: r.description || '', url: '/informasi/download', meta: r.category || 'Dokumen' })) },
      { type: 'Perpustakaan', items: (books.data || []).map((r) => ({ title: r.title, excerpt: r.author || '', url: `/perpustakaan/${r.id}`, meta: 'Katalog buku' })) },
      { type: 'Layanan', items: (services.data || []).map((r) => ({ title: r.name, excerpt: strip(r.description), url: '/informasi/layanan', meta: 'Layanan' })) },
      { type: 'Mading', items: (works.data || []).map((r) => ({ title: r.title, excerpt: r.description || '', url: `/mading/karya/${r.slug}`, meta: r.author_name || 'Karya siswa' })) },
    ].filter((g) => g.items.length);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    return res.status(200).json({ q, groups, total });
  } catch (err) {
    console.error('search API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
