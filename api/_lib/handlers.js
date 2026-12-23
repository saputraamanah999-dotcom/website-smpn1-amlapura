// Handler yang digabung untuk menghemat kuota fungsi serverless Vercel Hobby.
// Dipanggil melalui api/core.js (op=me|notifications|cases|reviews|search|sitemap).
// Isi logika identik dengan file terpisah sebelumnya — perilaku tidak berubah.
import { createHmac } from 'node:crypto';
import supabase from './db-client.js';
import { getAuth, can, ALL_ROLES } from './auth.js';
import { setCors, clean, randomCode, writeAudit, fail, rateLimit, getIp } from './http.js';
import { computeReviewStats } from './review-stats.js';

/* ================= me ================= */
export const me = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const ctx = await getAuth(req);
    if (!ctx) return res.status(200).json({ user: null });
    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'login') await writeAudit(supabase, ctx, 'auth.login', 'auth', ctx.user.id, { email: ctx.user.email });
      if (action === 'logout') await writeAudit(supabase, ctx, 'auth.logout', 'auth', ctx.user.id, { email: ctx.user.email });
      return res.status(200).json({ ok: true });
    }
    const { count } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', ctx.user.id)
      .eq('is_read', false);
    return res.status(200).json({
      user: ctx.user,
      profile: ctx.profile,
      roles: ctx.roles,
      permissions: ctx.permissions,
      isStaff: ctx.isStaff,
      active: ctx.active,
      unread: count || 0,
    });
  } catch (err) {
    console.error('me API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}

/* ================= notifications ================= */
export const notifications = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!ctx.active) return fail(res, 403, 'Akun Anda dinonaktifkan.');

    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', ctx.user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return res.status(200).json({ data: data || [], unread: (data || []).filter((n) => !n.is_read).length });
    }

    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'read') {
        if (req.body.id) await supabase.from('notifications').update({ is_read: true }).eq('id', req.body.id).eq('user_id', ctx.user.id);
        return res.status(200).json({ ok: true });
      }
      if (action === 'read-all') {
        await supabase.from('notifications').update({ is_read: true }).eq('user_id', ctx.user.id).eq('is_read', false);
        return res.status(200).json({ ok: true });
      }
      if (action === 'broadcast') {
        if (!can(ctx, ['users.manage', 'settings.manage'])) return fail(res, 403, 'Akses ditolak.');
        const title = clean(req.body.title, 160);
        const message = clean(req.body.message, 1000);
        const link = clean(req.body.link, 200) || null;
        const target = req.body.target_role === 'all' ? 'all' : clean(req.body.target_role, 40);
        if (!title || !message) return fail(res, 400, 'Judul dan pesan wajib diisi.');
        if (target !== 'all' && !ALL_ROLES.includes(target)) return fail(res, 400, 'Target role tidak valid.');
        let userIds = [];
        if (target === 'all') {
          const { data } = await supabase.from('profiles').select('id').eq('is_active', true).limit(1000);
          userIds = (data || []).map((u) => u.id);
        } else {
          const { data } = await supabase.from('user_roles').select('user_id').eq('role', target).limit(1000);
          userIds = [...new Set((data || []).map((u) => u.user_id))];
        }
        if (!userIds.length) return fail(res, 400, 'Tidak ada pengguna pada target tersebut.');
        const rows = userIds.map((uid) => ({ user_id: uid, title, message, type: 'info', link }));
        const { error } = await supabase.from('notifications').insert(rows);
        if (error) throw error;
        await writeAudit(supabase, ctx, 'notification.broadcast', 'notifications', null, { target, recipients: rows.length, title });
        return res.status(201).json({ ok: true, recipients: rows.length });
      }
      return fail(res, 400, 'Aksi tidak dikenal.');
    }
    return fail(res, 405, 'Metode tidak diizinkan.');
  } catch (err) {
    console.error('notifications API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}

/* ================= cases ================= */
const COMPLAINT_STATUS = ['received', 'in_progress', 'waiting_info', 'resolved', 'closed'];
const WORK_STATUS = ['pending', 'approved', 'revision', 'rejected', 'published', 'archived'];
const INFO_STATUS = ['received', 'in_progress', 'waiting_info', 'resolved', 'rejected'];

export const cases = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
  try {
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!can(ctx, 'services_queue.manage')) return fail(res, 403, 'Akses ditolak.');
    const b = req.body || {};
    const action = b.action;

    if (action === 'complaint:reply') {
      const id = parseInt(b.complaint_id, 10);
      const message = clean(b.message, 3000);
      const status = COMPLAINT_STATUS.includes(b.status) ? b.status : null;
      if (!Number.isFinite(id)) return fail(res, 400, 'Pengaduan tidak valid.');
      if (!message) return fail(res, 400, 'Isi balasan wajib diisi.');
      const { data: c } = await supabase.from('complaints').select('id,status').eq('id', id).maybeSingle();
      if (!c) return fail(res, 404, 'Pengaduan tidak ditemukan.');
      await supabase.from('complaint_messages').insert({ complaint_id: id, sender: 'petugas', message });
      const patch = { updated_at: new Date().toISOString(), assigned_to: ctx.user.email };
      if (status) patch.status = status;
      else if (c.status === 'received') patch.status = 'in_progress';
      await supabase.from('complaints').update(patch).eq('id', id);
      await writeAudit(supabase, ctx, 'complaint.reply', 'complaints', id, { status: patch.status });
      return res.status(200).json({ ok: true, status: patch.status });
    }

    if (action === 'guestbook:moderate') {
      const id = parseInt(b.id, 10);
      const status = b.status;
      if (!['approved', 'rejected', 'pending'].includes(status)) return fail(res, 400, 'Status tidak valid.');
      const { error } = await supabase.from('guestbook_entries').update({ status }).eq('id', id);
      if (error) throw error;
      await writeAudit(supabase, ctx, 'guestbook.moderate', 'guestbook_entries', id, { status });
      return res.status(200).json({ ok: true });
    }

    if (action === 'work:moderate') {
      const id = parseInt(b.id, 10);
      const status = b.status;
      if (!WORK_STATUS.includes(status)) return fail(res, 400, 'Status tidak valid.');
      const { data: work } = await supabase.from('student_works').select('*').eq('id', id).maybeSingle();
      if (!work) return fail(res, 404, 'Karya tidak ditemukan.');
      const patch = { status, moderator_notes: clean(b.moderator_notes || '', 1000) };
      if (b.is_featured !== undefined) patch.is_featured = b.is_featured === true;
      if (status === 'published') {
        if (!work.published_at) patch.published_at = new Date().toISOString();
        if (!work.file_url && work.file_path) {
          const { data: blob, error: dlErr } = await supabase.storage.from('private-attachments').download(work.file_path);
          if (!dlErr && blob) {
            const buffer = Buffer.from(await blob.arrayBuffer());
            const ext = (work.file_path.split('.').pop() || 'bin').toLowerCase();
            const newPath = `mading/${Date.now()}-${randomCode('', 8).toLowerCase()}.${ext}`;
            const { error: upErr } = await supabase.storage.from('public-news-media').upload(newPath, buffer, { contentType: blob.type || 'application/octet-stream', upsert: false });
            if (!upErr) {
              const { data: pub } = supabase.storage.from('public-news-media').getPublicUrl(newPath);
              patch.file_url = pub.publicUrl;
            }
          }
        }
      }
      const { data, error } = await supabase.from('student_works').update(patch).eq('id', id).select('*').single();
      if (error) throw error;
      await supabase.from('moderation_logs').insert({ work_id: id, action: status, notes: patch.moderator_notes || null, moderator_id: ctx.user.id, moderator_email: ctx.user.email });
      await writeAudit(supabase, ctx, 'work.moderate', 'student_works', id, { status });
      return res.status(200).json({ ok: true, data });
    }

    if (action === 'info-request:respond') {
      const id = parseInt(b.id, 10);
      const status = INFO_STATUS.includes(b.status) ? b.status : null;
      if (!status) return fail(res, 400, 'Status tidak valid.');
      const response = clean(b.response || '', 4000);
      if (status === 'resolved' && !response) return fail(res, 400, 'Tanggapan wajib diisi untuk menyelesaikan permohonan.');
      const { error } = await supabase.from('information_requests').update({ status, response: response || null, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
      await writeAudit(supabase, ctx, 'info_request.respond', 'information_requests', id, { status });
      return res.status(200).json({ ok: true });
    }

    return fail(res, 400, 'Aksi tidak dikenal.');
  } catch (err) {
    console.error('cases API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}

/* ================= reviews ================= */
const PUBLIC = 'id,name,rating,body,reply,replied_at,created_at,is_verified';

export const reviews = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const b = req.body || {};
    if (req.method === 'GET') {
      // Ringkasan real-time: total, rata-rata, sebaran 1–5 bintang, persentasi
      // ulasan positif (4–5), dan jumlah yang sudah diberi centang biru admin.
      if (req.query.stats === '1') {
        const { data, error } = await supabase
          .from('reviews')
          .select('id,rating,is_verified,created_at,name,body,reply,replied_at')
          .order('created_at', { ascending: false })
          .limit(5000);
        if (error) throw error;
        const rows = data || [];
        return res.status(200).json({
          stats: computeReviewStats(rows),
          recent: rows.slice(0, 6),
        });
      }
      const { data, error } = await supabase.from('reviews').select(PUBLIC).order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      return res.status(200).json({ data });
    }
    const ip = getIp(req);
    if (!rateLimit(`review:${ip}`, 10)) return fail(res, 429, 'Terlalu sering. Coba lagi sebentar.');
    if (req.method === 'POST') {
      const row = { name: clean(b.name, 60), rating: Number(b.rating), body: clean(b.body, 800) };
      if (!row.name || row.name.length < 2 || !row.body || row.body.length < 5 || ![1, 2, 3, 4, 5].includes(row.rating))
        return fail(res, 400, 'Isi nama, bintang, dan ulasan (minimal 5 huruf).');
      if (b.token) {
        const { data, error } = await supabase.from('reviews').update(row).eq('edit_token', b.token).select('edit_token');
        if (error) throw error;
        if (data.length) return res.status(200).json({ token: b.token });
      }
      const ip_hash = createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(ip).digest('hex');
      const { data, error } = await supabase.from('reviews').insert({ ...row, ip_hash }).select('edit_token').single();
      if (error?.code === '23505') return fail(res, 409, 'Sudah ada ulasan dari jaringan ini. Ulasan hanya bisa diedit dari perangkat yang menulisnya.');
      if (error) throw error;
      return res.status(201).json({ token: data.edit_token });
    }
    const ctx = await getAuth(req);
    if (!can(ctx, 'settings.manage')) return fail(res, 403, 'Akses ditolak.');
    const id = Number(b.id);
    if (!Number.isFinite(id)) return fail(res, 400, 'ID ulasan tidak valid.');
    let q;
    if (req.method === 'PUT') {
      const patch = {};
      let changed = false;
      if ('reply' in b) {
        const reply = clean(b.reply, 800) || null;
        patch.reply = reply;
        patch.replied_at = reply ? new Date().toISOString() : null;
        changed = true;
      }
      // Centang biru: hanya admin berizin settings.manage yang bisa mengubah.
      if ('is_verified' in b) {
        patch.is_verified = b.is_verified === true || b.is_verified === 'true' || b.is_verified === 1;
        changed = true;
      }
      if (!changed) return fail(res, 400, 'Tidak ada perubahan yang dikirim.');
      q = supabase.from('reviews').update(patch).eq('id', id);
    } else if (req.method === 'DELETE') q = supabase.from('reviews').delete().eq('id', id);
    else return fail(res, 405, 'Metode tidak didukung.');
    const { error } = await q;
    if (error) throw error;
    await writeAudit(supabase, ctx, req.method, 'reviews', id, { is_verified: b.is_verified });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('reviews API:', err);
    return fail(res, 500, 'Terjadi kesalahan pada server.');
  }
}

/* ================= search ================= */
export const search = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'Metode tidak diizinkan.');
  const started = Date.now();
  try {
    const q = clean(req.query.q || '', 60);
    if (q.length < 2) return res.status(200).json({ q, groups: [], total: 0, took_ms: 0 });
    const s = q.replace(/[,()%_*]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return res.status(200).json({ q, groups: [], total: 0, took_ms: 0 });
    const like = `%${s}%`;
    const titleLike = `title.ilike.${like}`;

    // Tiap sumber dijalankan terpisah; satu tabel yang gagal tidak mematikan
    // seluruh pencarian. Semua hanya membaca baris yang sudah terbit.
    const jobs = [
      ['pages', supabase.from('pages').select('id,title,slug,subtitle,body,updated_at').eq('is_published', true).or(`${titleLike},subtitle.ilike.${like},body.ilike.${like}`).limit(6)],
      ['news', supabase.from('news').select('id,title,slug,excerpt,cover_url,published_at').eq('status', 'published').or(`${titleLike},excerpt.ilike.${like},tags.ilike.${like}`).order('published_at', { ascending: false }).limit(6)],
      ['announcements', supabase.from('announcements').select('id,title,body,category,created_at').eq('status', 'published').or(`${titleLike},body.ilike.${like}`).limit(4)],
      ['agendas', supabase.from('agendas').select('id,title,slug,start_at,end_at,location').eq('is_published', true).or(`${titleLike},location.ilike.${like}`).limit(4)],
      ['documents', supabase.from('documents').select('id,title,description,file_url,category').eq('is_published', true).or(`${titleLike},description.ilike.${like}`).limit(4)],
      ['books', supabase.from('books').select('id,title,author,summary,cover_url').eq('is_published', true).or(`${titleLike},author.ilike.${like},summary.ilike.${like}`).limit(5)],
      ['services', supabase.from('services').select('id,name,slug,description').eq('is_published', true).or(`name.ilike.${like},description.ilike.${like}`).limit(4)],
      ['works', supabase.from('student_works').select('id,title,slug,description,author_name').eq('status', 'published').or(`${titleLike},description.ilike.${like},author_name.ilike.${like}`).limit(4)],
      ['galleries', supabase.from('galleries').select('id,title,slug,description,cover_url').eq('is_published', true).or(`${titleLike},description.ilike.${like}`).limit(4)],
      ['videos', supabase.from('videos').select('id,title,description,url,thumbnail_url,platform').eq('is_published', true).or(`${titleLike},description.ilike.${like}`).limit(4)],
      ['teachers', supabase.from('teachers').select('id,full_name,position,subject').eq('is_published', true).or(`full_name.ilike.${like},position.ilike.${like},subject.ilike.${like}`).limit(4)],
      ['faqs', supabase.from('faqs').select('id,question,answer').eq('is_published', true).or(`question.ilike.${like},answer.ilike.${like}`).limit(3)],
      ['menus', supabase.from('navigation_menus').select('id,label,url,parent_id').eq('is_visible', true).or(`label.ilike.${like},url.ilike.${like}`).limit(8)],
    ];
    const settled = await Promise.allSettled(jobs.map(([, p]) => p));
    const rows = {};
    settled.forEach((r, i) => {
      const key = jobs[i][0];
      rows[key] = r.status === 'fulfilled' && !r.value.error ? (r.value.data || []) : [];
    });

    const strip = (h) => (h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    const groups = [
      { type: 'Halaman', items: (rows.pages || []).map((r) => ({ title: r.title, excerpt: r.subtitle || strip(r.body), url: `/halaman/${r.slug}`, meta: 'Halaman' })) },
      { type: 'Berita', items: (rows.news || []).map((r) => ({ title: r.title, excerpt: r.excerpt || '', url: `/berita/${r.slug}`, meta: (r.published_at || '').slice(0, 10) })) },
      { type: 'Pengumuman', items: (rows.announcements || []).map((r) => ({ title: r.title, excerpt: strip(r.body), url: '/informasi/pengumuman', meta: r.category || 'Pengumuman' })) },
      { type: 'Agenda', items: (rows.agendas || []).map((r) => ({ title: r.title, excerpt: r.location || '', url: '/akademik#agenda', meta: (r.start_at || '').slice(0, 10) })) },
      { type: 'Dokumen', items: (rows.documents || []).map((r) => ({ title: r.title, excerpt: r.description || '', url: '/informasi/download', meta: r.category || 'Dokumen' })) },
      { type: 'Perpustakaan', items: (rows.books || []).map((r) => ({ title: r.title, excerpt: r.author || '', url: `/perpustakaan/${r.id}`, meta: 'Katalog buku' })) },
      { type: 'Layanan', items: (rows.services || []).map((r) => ({ title: r.name, excerpt: strip(r.description), url: '/informasi/layanan', meta: 'Layanan' })) },
      { type: 'Mading', items: (rows.works || []).map((r) => ({ title: r.title, excerpt: r.description || '', url: `/mading/karya/${r.slug}`, meta: r.author_name || 'Karya siswa' })) },
      { type: 'Galeri', items: (rows.galleries || []).map((r) => ({ title: r.title, excerpt: r.description || '', url: `/galeri/${r.slug}`, meta: 'Album' })) },
      { type: 'Video', items: (rows.videos || []).map((r) => ({ title: r.title, excerpt: r.description || '', url: '/galeri#video', meta: r.platform || 'Video' })) },
      { type: 'Guru & Tendik', items: (rows.teachers || []).map((r) => ({ title: r.full_name, excerpt: [r.position, r.subject].filter(Boolean).join(' · '), url: '/warga-sekolah', meta: 'Warga sekolah' })) },
      { type: 'FAQ', items: (rows.faqs || []).map((r) => ({ title: r.question, excerpt: strip(r.answer), url: '/informasi/faq', meta: 'FAQ' })) },
      { type: 'Menu', items: (rows.menus || []).map((r) => ({ title: r.label, excerpt: r.url, url: r.url, meta: r.parent_id ? 'Submenu' : 'Navigasi' })) },
    ].filter((g) => g.items.length);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    return res.status(200).json({ q, groups, total, took_ms: Date.now() - started });
  } catch (err) {
    console.error('search API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}

/* ================= sitemap ================= */
const STATIC = ['/', '/profil', '/akademik', '/warga-sekolah', '/berita', '/galeri', '/informasi', '/informasi/pengumuman', '/informasi/pengaduan', '/informasi/layanan', '/informasi/faq', '/informasi/buku-tamu', '/informasi/ppid', '/informasi/download', '/informasi/tautan', '/informasi/live', '/kalender', '/alumni', '/barang-hilang', '/ulasan', '/spmb', '/perpustakaan', '/mading', '/mading/kirim', '/cari', '/kontak', '/kebijakan-privasi'];

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const sitemap = async function handler(req, res) {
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
