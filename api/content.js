// Public, read-only content API. Only published rows are ever returned.
// GET /api/content?resource=home|pages|news|...  (see switch below)
import supabase from './_lib/db-client.js';
import { setCors, clean, fail } from './_lib/http.js';
import { guard } from './_lib/guard.js';

const nowIso = () => new Date().toISOString();
const PUBLISHED_NEWS = () => `status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso()})`;
const SAFE_SETTING_PREFIX = 'x_';

function num(v, def, max = 24) {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n) || n < 1) return def;
  return Math.min(max, n);
}

async function settingsMap() {
  const { data } = await supabase.from('site_settings').select('key,value');
  const out = {};
  for (const r of data || []) if (!r.key.startsWith(SAFE_SETTING_PREFIX)) out[r.key] = r.value;
  return out;
}

async function paged(table, { select = '*', page = 1, limit = 12, order = 'created_at', asc = false, search = '', searchCols = [], filters = [], count = true, orExpr = null } = {}) {
  let q = supabase.from(table).select(select, count ? { count: 'exact' } : {});
  if (orExpr) q = q.or(orExpr);
  for (const [col, val] of filters) q = Array.isArray(val) ? q.in(col, val) : q.eq(col, val);
  if (search && searchCols.length) {
    const s = search.replace(/[,()%]/g, ' ').trim();
    if (s) q = q.or(searchCols.map((c) => `${c}.ilike.%${s}%`).join(','));
  }
  q = q.order(order, { ascending: asc, nullsFirst: false });
  q = q.range((page - 1) * limit, page * limit - 1);
  const { data, error, count: total } = await q;
  if (error) throw error;
  return { data: data || [], count: total || 0, page, limit, pages: Math.max(1, Math.ceil((total || 0) / limit)) };
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const g = await guard(req, 'content');
  if (g) return res.status(g.status).json({ error: g.message });
  try {
    const resource = req.query.resource || req.body?.resource || '';

    if (req.method === 'POST') {
      if (resource === 'document_download' && req.body?.id) {
        // Toleran: id boleh string/angka. Hitung hanya sekali per unduhan.
        const { data: doc } = await supabase.from('documents').select('download_count,is_published').eq('id', req.body.id).maybeSingle();
        if (doc?.is_published) {
          await supabase.from('documents').update({ download_count: (doc.download_count || 0) + 1 }).eq('id', req.body.id);
        }
        return res.status(200).json({ ok: true });
      }
      return fail(res, 404, 'Permintaan tidak dikenal.');
    }
    if (req.method !== 'GET') return fail(res, 405, 'Metode tidak diizinkan.');

    const page = num(req.query.page, 1, 10000);
    const limit = num(req.query.limit, 12, 48);
    const search = clean(req.query.search || '', 80);

    switch (resource) {
      case 'home': {
        const [settings, bannerRes, newsRes, featuredRes, agendaRes, galRes, progRes, faqRes, pagesRes, worksRes, booksRes, counts, slidesRes, videosRes, postersRes, facRes, achRes, teachRes, partRes, docRes] = await Promise.all([
          settingsMap(),
          supabase.from('announcements').select('id,title,body,priority,cta_label,cta_url,category').eq('status', 'published').eq('is_banner', true).or(`start_date.is.null,start_date.lte.${nowIso()}`).or(`end_date.is.null,end_date.gte.${nowIso()}`).order('created_at', { ascending: false }).limit(3),
          supabase.from('news').select('id,title,slug,excerpt,cover_url,published_at,reading_time,is_placeholder,views,likes,news_categories(name,slug,color)').or(PUBLISHED_NEWS()).order('published_at', { ascending: false }).limit(8),
          supabase.from('news').select('id,title,slug,excerpt,cover_url,published_at,news_categories(name,slug)').or(PUBLISHED_NEWS()).eq('is_featured', true).order('published_at', { ascending: false }).limit(6),
          supabase.from('agendas').select('id,title,slug,start_at,end_at,location,category').eq('is_published', true).gte('start_at', new Date(Date.now() - 86400000).toISOString()).order('start_at', { ascending: true }).limit(4),
          supabase.from('galleries').select('id,title,slug,cover_url,category,event_date,description').eq('is_published', true).order('sort_order', { ascending: true }).limit(10),
          supabase.from('programs').select('id,title,slug,category,description,image_url,coach,schedule').eq('is_published', true).order('sort_order', { ascending: true }).limit(12),
          supabase.from('faqs').select('id,question,answer,category').eq('is_published', true).order('sort_order', { ascending: true }).limit(5),
          supabase.from('pages').select('id,title,slug,subtitle,body,is_placeholder').eq('is_published', true).in('slug', ['profil-sekolah', 'visi-misi', 'sambutan-kepala-sekolah']),
          supabase.from('student_works').select('id,title,slug,description,file_url,category_id,author_name,author_class,published_at,is_featured,work_categories(name)').eq('status', 'published').order('published_at', { ascending: false }).limit(8),
          supabase.from('books').select('id,title,author,cover_url,available_copies,total_copies,book_categories(name)').eq('is_published', true).order('created_at', { ascending: false }).limit(8),
          Promise.all([
            supabase.from('news').select('id', { count: 'exact', head: true }).or(PUBLISHED_NEWS()),
            supabase.from('galleries').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('books').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('documents').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('agendas').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('student_works').select('id', { count: 'exact', head: true }).eq('status', 'published'),
            supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('facilities').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('achievements').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('partners').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('videos').select('id', { count: 'exact', head: true }).eq('is_published', true),
            supabase.from('posters').select('id', { count: 'exact', head: true }).eq('is_published', true),
          ]),
          supabase.from('hero_slides').select('id,title,subtitle,image_url,alt_text,cta_label,cta_url').eq('is_published', true).order('sort_order', { ascending: true }).limit(6),
          supabase.from('videos').select('id,title,description,url,platform,thumbnail_url,category,duration').eq('is_published', true).order('sort_order', { ascending: true }).limit(8),
          supabase.from('posters').select('id,title,category,description,image_url').eq('is_published', true).order('sort_order', { ascending: true }).limit(6),
          supabase.from('facilities').select('id,name,description,category,image_url,capacity,condition').eq('is_published', true).order('sort_order', { ascending: true }).limit(10),
          supabase.from('achievements').select('id,title,level,category,date,result,participants,image_url').eq('is_published', true).order('date', { ascending: false }).limit(10),
          supabase.from('teachers').select('id,full_name,position,subject,category,photo_url').eq('is_published', true).order('sort_order', { ascending: true }).limit(10),
          supabase.from('partners').select('id,name,type,description,logo_url,website_url').eq('is_published', true).order('sort_order', { ascending: true }).limit(10),
          supabase.from('documents').select('id,title,description,category,file_url,file_size,file_type').eq('is_published', true).order('created_at', { ascending: false }).limit(8),
        ]);
        const { data: activeAnnouncements } = await supabase.from('announcements').select('id,title,body,category,priority,cta_label,cta_url,created_at').eq('status', 'published').or(`start_date.is.null,start_date.lte.${nowIso()}`).or(`end_date.is.null,end_date.gte.${nowIso()}`).order('created_at', { ascending: false }).limit(4);
        return res.status(200).json({
          settings,
          banners: bannerRes.data || [],
          announcements: activeAnnouncements || [],
          news: newsRes.data || [],
          featured: featuredRes.data || [],
          agendas: agendaRes.data || [],
          galleries: galRes.data || [],
          programs: progRes.data || [],
          faqs: faqRes.data || [],
          pages: pagesRes.data || [],
          works: worksRes.data || [],
          books: booksRes.data || [],
          slides: slidesRes.data || [],
          videos: videosRes.data || [],
          posters: postersRes.data || [],
          facilities: facRes.data || [],
          achievements: achRes.data || [],
          teachers: teachRes.data || [],
          partners: partRes.data || [],
          documents: docRes.data || [],
          stats: {
            news: counts[0].count || 0,
            galleries: counts[1].count || 0,
            books: counts[2].count || 0,
            documents: counts[3].count || 0,
            agendas: counts[4].count || 0,
            works: counts[5].count || 0,
            teachers: counts[6].count || 0,
            facilities: counts[7].count || 0,
            achievements: counts[8].count || 0,
            partners: counts[9].count || 0,
            videos: counts[10].count || 0,
            posters: counts[11].count || 0,
          },
        });
      }

      case 'pages': {
        if (req.query.slug) {
          const { data, error } = await supabase.from('pages').select('*').eq('slug', req.query.slug).eq('is_published', true).maybeSingle();
          if (error) throw error;
          if (!data) return fail(res, 404, 'Halaman tidak ditemukan.');
          const { data: siblings } = await supabase.from('pages').select('id,title,slug,sort_order').eq('is_published', true).order('sort_order', { ascending: true });
          return res.status(200).json({ data, siblings: siblings || [] });
        }
        const { data, error } = await supabase.from('pages').select('id,title,slug,subtitle,cover_url,is_placeholder,sort_order,updated_at').eq('is_published', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'news': {
        if (req.query.slug) {
          const { data, error } = await supabase.from('news').select('*, news_categories(name,slug,color)').eq('slug', req.query.slug).or(PUBLISHED_NEWS()).maybeSingle();
          if (error) throw error;
          if (!data) return fail(res, 404, 'Berita tidak ditemukan.');
          await supabase.from('news').update({ views: (data.views || 0) + 1 }).eq('id', data.id);
          let relatedQ = supabase.from('news').select('id,title,slug,excerpt,cover_url,published_at,news_categories(name,slug)').or(PUBLISHED_NEWS()).neq('id', data.id).order('published_at', { ascending: false }).limit(3);
          if (data.category_id) relatedQ = relatedQ.eq('category_id', data.category_id);
          const [related, popular] = await Promise.all([
            relatedQ,
            supabase.from('news').select('id,title,slug,views,published_at').or(PUBLISHED_NEWS()).order('views', { ascending: false }).limit(5),
          ]);
          return res.status(200).json({ data, related: related.data || [], popular: popular.data || [] });
        }
        const filters = [];
        if (req.query.category) {
          const { data: cat } = await supabase.from('news_categories').select('id').eq('slug', req.query.category).maybeSingle();
          if (!cat) return res.status(200).json({ data: [], count: 0, page, limit, pages: 1 });
          filters.push(['category_id', cat.id]);
        }
        if (req.query.featured === '1') filters.push(['is_featured', true]);
        const out = await paged('news', { select: 'id,title,slug,excerpt,cover_url,published_at,reading_time,is_placeholder,views,likes,is_featured,news_categories(name,slug,color)', page, limit, order: req.query.sort === 'views' ? 'views' : 'published_at', search, searchCols: ['title', 'excerpt', 'tags'], filters, orExpr: PUBLISHED_NEWS() });
        return res.status(200).json(out);
      }

      case 'news_categories': {
        const { data, error } = await supabase.from('news_categories').select('*').order('name', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'announcements': {
        const filters = [['status', 'published']];
        if (req.query.category) filters.push(['category', req.query.category]);
        if (req.query.all === '1') {
          const out = await paged('announcements', { select: 'id,title,body,category,priority,cta_label,cta_url,created_at,is_banner', page, limit, order: 'created_at', search, searchCols: ['title'], filters });
          return res.status(200).json(out);
        }
        let q = supabase.from('announcements').select('id,title,body,category,priority,cta_label,cta_url,start_date,end_at,is_banner,created_at').eq('status', 'published');
        if (req.query.category) q = q.eq('category', req.query.category);
        const { data, error } = await q.or(`start_date.is.null,start_date.lte.${nowIso()}`).or(`end_date.is.null,end_date.gte.${nowIso()}`).order('created_at', { ascending: false }).limit(12);
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'agendas': {
        const filters = [['is_published', true]];
        let q = supabase.from('agendas').select('*', { count: 'exact' }).eq('is_published', true);
        if (req.query.upcoming === '1') q = q.gte('start_at', new Date(Date.now() - 86400000).toISOString());
        if (req.query.category) q = q.eq('category', req.query.category);
        if (req.query.past === '1') q = q.lt('start_at', nowIso());
        q = q.order('start_at', { ascending: req.query.past === '1' ? false : true }).range((page - 1) * limit, page * limit - 1);
        const { data, error, count } = await q;
        if (error) throw error;
        return res.status(200).json({ data: data || [], count: count || 0, page, limit, pages: Math.max(1, Math.ceil((count || 0) / limit)) });
      }

      case 'faqs': {
        const { data, error } = await supabase.from('faqs').select('id,question,answer,category,sort_order').eq('is_published', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'services': {
        const { data, error } = await supabase.from('services').select('*').eq('is_published', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'links': {
        const { data, error } = await supabase.from('links').select('*').eq('is_published', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'documents': {
        const out = await paged('documents', { page, limit, order: 'created_at', search, searchCols: ['title', 'description'], filters: [['is_published', true]] });
        return res.status(200).json(out);
      }

      case 'livestreams': {
        const { data, error } = await supabase.from('livestreams').select('*').eq('is_published', true).order('scheduled_at', { ascending: false });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'public_information': {
        const out = await paged('public_information', { page, limit, order: 'created_at', search, searchCols: ['title', 'description'], filters: [['is_published', true]] });
        return res.status(200).json(out);
      }

      case 'navigation_menus': {
        const { data, error } = await supabase.from('navigation_menus').select('*').eq('is_visible', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'teachers': {
        const filters = [['is_published', true]];
        if (req.query.category) filters.push(['category', req.query.category]);
        const out = await paged('teachers', { select: 'id,full_name,position,subject,category,bio,education,email,photo_url,sort_order', page, limit, order: 'sort_order', asc: true, search, searchCols: ['full_name', 'position', 'subject'], filters });
        return res.status(200).json(out);
      }

      case 'facilities': {
        const { data, error } = await supabase.from('facilities').select('*').eq('is_published', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'programs': {
        const filters = [['is_published', true]];
        if (req.query.category) filters.push(['category', req.query.category]);
        const { data, error } = await supabase.from('programs').select('*').order('sort_order', { ascending: true }).eq('is_published', true);
        if (error) throw error;
        return res.status(200).json({ data: (data || []).filter((p) => !req.query.category || p.category === req.query.category) });
      }

      case 'achievements': {
        const out = await paged('achievements', { page, limit, order: 'date', search, searchCols: ['title', 'participants'], filters: [['is_published', true]] });
        return res.status(200).json(out);
      }

      case 'partners': {
        const { data, error } = await supabase.from('partners').select('*').eq('is_published', true).order('sort_order', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'galleries': {
        if (req.query.slug) {
          const { data, error } = await supabase.from('galleries').select('*').eq('slug', req.query.slug).eq('is_published', true).maybeSingle();
          if (error) throw error;
          if (!data) return fail(res, 404, 'Album tidak ditemukan.');
          const { data: items } = await supabase.from('gallery_items').select('*').eq('gallery_id', data.id).order('sort_order', { ascending: true });
          return res.status(200).json({ data, items: items || [] });
        }
        const out = await paged('galleries', { page, limit, order: 'sort_order', asc: true, search, searchCols: ['title', 'category'], filters: [['is_published', true]] });
        // Jumlah foto nyata + 3 foto pertama untuk kartu bertumpuk di halaman galeri.
        const ids = out.data.map((g) => g.id);
        if (ids.length) {
          const { data: rows, error: itemsErr } = await supabase.from('gallery_items').select('gallery_id,media_url').in('gallery_id', ids).order('sort_order', { ascending: true });
          if (itemsErr) throw itemsErr;
          const per = new Map();
          const counts = new Map();
          for (const r of rows || []) {
            const arr = per.get(r.gallery_id) || [];
            if (arr.length < 3) arr.push(r.media_url);
            per.set(r.gallery_id, arr);
            counts.set(r.gallery_id, (counts.get(r.gallery_id) || 0) + 1);
          }
          for (const g of out.data) {
            g.photo_urls = per.get(g.id) || [];
            g.photo_count = counts.get(g.id) || 0;
          }
        }
        return res.status(200).json(out);
      }

      case 'alumni': {
        // Profil alumni (tabel baru, migrasi v5). Tanpa data = array kosong.
        const out = await paged('alumni', { page, limit, order: 'graduation_year', asc: false, search, searchCols: ['name', 'education_after', 'occupation'], filters: [['is_published', true]] });
        return res.status(200).json(out);
      }

      case 'found_items': {
        // Barang hilang / ditemukan (tabel baru, migrasi v5).
        const out = await paged('found_items', { page, limit, order: 'updated_at', asc: false, search, searchCols: ['title', 'location'], filters: [['is_published', true]] });
        return res.status(200).json(out);
      }

      case 'books': {
        if (req.query.id) {
          const { data, error } = await supabase.from('books').select('*, book_categories(name,slug)').eq('id', req.query.id).eq('is_published', true).maybeSingle();
          if (error) throw error;
          if (!data) return fail(res, 404, 'Buku tidak ditemukan.');
          let rec = supabase.from('books').select('id,title,author,cover_url,available_copies').eq('is_published', true).neq('id', data.id).limit(4);
          if (data.category_id) rec = rec.eq('category_id', data.category_id);
          const [relatedRes, digitalRes] = await Promise.all([
            rec,
            supabase.from('book_digital').select('id,label,file_url').eq('book_id', data.id).eq('is_public', true).order('created_at', { ascending: true }).limit(5),
          ]);
          return res.status(200).json({ data, related: relatedRes.data || [], digital: digitalRes.data || [] });
        }
        const filters = [['is_published', true]];
        if (req.query.category) {
          const { data: cat } = await supabase.from('book_categories').select('id').eq('slug', req.query.category).maybeSingle();
          if (!cat) return res.status(200).json({ data: [], count: 0, page, limit, pages: 1 });
          filters.push(['category_id', cat.id]);
        }
        if (req.query.digital === '1') {
          const { data: dig } = await supabase.from('book_digital').select('book_id').limit(2000);
          const ids = [...new Set((dig || []).map((d) => d.book_id).filter(Number.isFinite))];
          filters.push(['id', ids.length ? ids : [0]]);
        }
        const out = await paged('books', { select: 'id,title,author,publisher,year,isbn,cover_url,language,summary,shelf,inventory_code,total_copies,available_copies,book_categories(name,slug)', page, limit, order: 'title', asc: true, search, searchCols: ['title', 'author', 'isbn'], filters });
        if (req.query.available === '1') out.data = out.data.filter((b) => (b.available_copies || 0) > 0);
        return res.status(200).json(out);
      }

      case 'book_categories': {
        const { data, error } = await supabase.from('book_categories').select('*').order('name', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'work_categories': {
        const { data, error } = await supabase.from('work_categories').select('*').order('name', { ascending: true });
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'student_works': {
        if (req.query.slug) {
          const { data, error } = await supabase.from('student_works').select('id,title,slug,description,content,file_url,author_name,author_class,is_featured,published_at,views,category_id,work_categories(name,slug)').eq('slug', req.query.slug).eq('status', 'published').maybeSingle();
          if (error) throw error;
          if (!data) return fail(res, 404, 'Karya tidak ditemukan.');
          await supabase.from('student_works').update({ views: (data.views || 0) + 1 }).eq('id', data.id);
          const { data: related } = await supabase.from('student_works').select('id,title,slug,author_name,file_url,work_categories(name)').eq('status', 'published').neq('id', data.id).order('published_at', { ascending: false }).limit(3);
          return res.status(200).json({ data, related: related || [] });
        }
        const filters = [['status', 'published']];
        if (req.query.category) {
          const { data: cat } = await supabase.from('work_categories').select('id').eq('slug', req.query.category).maybeSingle();
          if (!cat) return res.status(200).json({ data: [], count: 0, page, limit, pages: 1 });
          filters.push(['category_id', cat.id]);
        }
        const out = await paged('student_works', { select: 'id,title,slug,description,file_url,author_name,author_class,is_featured,published_at,views,work_categories(name,slug)', page, limit, order: 'published_at', search, searchCols: ['title', 'author_name', 'description'], filters });
        return res.status(200).json(out);
      }

      case 'osis': {
        const [candRes, offRes] = await Promise.all([
          supabase.from('osis_candidates').select('id,name,class_name,serial_no,photo_url,vision,mission,sort_order').eq('is_published', true).eq('is_active', true).order('serial_no', { ascending: true }).limit(12),
          supabase.from('osis_officials').select('id,position,name,class_name,photo_url,period,sort_order').eq('is_published', true).order('sort_order', { ascending: true }).limit(40),
        ]);
        const officials = offRes.data || [];
        const chair = officials.find((o) => /ketua osis/i.test(o.position || '') && !/wakil/i.test(o.position || '')) || null;
        return res.status(200).json({ data: { elected: !!chair, chair, officials, candidates: candRes.data || [] } });
      }

      case 'hero_slides': {
        const { data, error } = await supabase.from('hero_slides').select('id,title,subtitle,image_url,alt_text,cta_label,cta_url,sort_order').eq('is_published', true).order('sort_order', { ascending: true }).limit(8);
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'videos': {
        const out = await paged('videos', { select: 'id,title,description,url,platform,thumbnail_url,category,duration,sort_order', page, limit: 12, order: 'sort_order', asc: true, search, searchCols: ['title', 'category'], filters: [['is_published', true]] });
        return res.status(200).json(out);
      }

      case 'posters': {
        const { data, error } = await supabase.from('posters').select('id,title,category,description,image_url,sort_order').eq('is_published', true).order('sort_order', { ascending: true }).limit(12);
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'banners': {
        const { data, error } = await supabase.from('banners').select('id,title,body,display_type,category,priority,image_url,alt_text,cta_label,cta_url,color,device_target,page_target,frequency,target_audience,start_date,end_date,created_at,updated_at').eq('status', 'published').eq('is_active', true).or(`start_date.is.null,start_date.lte.${nowIso()}`).or(`end_date.is.null,end_date.gte.${nowIso()}`).order('priority', { ascending: true }).order('created_at', { ascending: false }).limit(20);
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }

      case 'guestbook': {
        const out = await paged('guestbook_entries', { select: 'id,name,organization,purpose,message,created_at', page, limit, order: 'created_at', filters: [['status', 'approved']] });
        return res.status(200).json(out);
      }

      case 'library_stats': {
        const [booksRes, loansRes, resRes, studentsRes] = await Promise.all([
          supabase.from('books').select('total_copies,available_copies').eq('is_published', true).limit(1000),
          supabase.from('loans').select('id', { count: 'exact', head: true }).eq('status', 'borrowed'),
          supabase.from('reservations').select('id', { count: 'exact', head: true }).in('status', ['pending', 'ready']),
          supabase.from('students').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        ]);
        const rows = booksRes.data || [];
        return res.status(200).json({
          data: {
            titles: rows.length,
            copies: rows.reduce((n, r) => n + (r.total_copies || 0), 0),
            available: rows.reduce((n, r) => n + (r.available_copies || 0), 0),
            active_loans: loansRes.count || 0,
            reservations: resRes.count || 0,
            members: studentsRes.count || 0,
          },
        });
      }

      case 'site_settings': {
        return res.status(200).json({ data: await settingsMap() });
      }

      default:
        return fail(res, 400, 'Resource tidak dikenal.');
    }
  } catch (err) {
    console.error('content API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
