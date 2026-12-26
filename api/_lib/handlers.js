// Handler yang digabung untuk menghemat kuota fungsi serverless Vercel Hobby.
// Dipanggil melalui api/core.js (op=me|notifications|cases|reviews|search|sitemap).
// Isi logika identik dengan file terpisah sebelumnya — perilaku tidak berubah.
import { createHmac } from 'node:crypto';
import supabase from './db-client.js';
import { getAuth, can, ALL_ROLES } from './auth.js';
import { setCors, clean, randomCode, writeAudit, fail, rateLimit, getIp, parseUA } from './http.js';
import { guard, markFailure } from './guard.js';
import { computeReviewStats } from './review-stats.js';
import { pushPublicKey, sendPushToStaff, sendPushToUsers } from './push.js';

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
        // Dorong juga ke browser (web push) — kencang, tanpa menunggu halaman buka.
        try { await sendPushToUsers(userIds, { title, body: message, url: link || '/portal' }); } catch { /* abaikan */ }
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

/* ================= news_like ================= */
/**
 * Suka berita: tambah 1 ke news.likes secara atomik. Tanpa login — guard
 * rate-limit per IP di core sudah membatasi penyalahgunaan; UI membatasi
 * 1 suka per berita per perangkat (localStorage). Mencoba RPC atomik dulu;
 * bila fungsi SQL belum ada (migrasi v9 belum dijalankan), pakai baca+tulis.
 */
export const news_like = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return fail(res, 405, 'Metode tidak didukung.');
  try {
    const b = req.body || {};
    const id = Number(b.id);
    if (!Number.isFinite(id) || id < 1) return fail(res, 400, 'ID berita tidak valid.');
    const ip = getIp(req);
    if (!rateLimit(`newslike:${ip}`, 20)) return fail(res, 429, 'Terlalu sering. Coba lagi sebentar.');

    // 1) Jalur atomik lewat fungsi SQL (dibuat di migrasi_v9.sql)
    try {
      const { data, error } = await supabase.rpc('news_like', { p_id: id });
      if (!error && data !== null && data !== undefined) {
        const likes = typeof data === 'number' ? data : Number(data?.likes ?? 0);
        return res.status(200).json({ ok: true, likes });
      }
    } catch { /* fallback di bawah */ }

    // 2) Fallback: baca lalu tulis (non-atomik, cukup untuk skala sekolah)
    const { data: cur, error: curErr } = await supabase.from('news').select('id,likes').eq('id', id).eq('status', 'published').maybeSingle();
    if (curErr || !cur) return fail(res, 404, 'Berita tidak ditemukan.');
    const likes = (cur.likes || 0) + 1;
    const { error } = await supabase.from('news').update({ likes }).eq('id', id);
    if (error) throw error;
    return res.status(200).json({ ok: true, likes });
  } catch (err) {
    console.error('news_like API:', err);
    return fail(res, 500, 'Terjadi kesalahan pada server.');
  }
};

/* ================= admin_notifs — notifikasi kiriman publik utk staf ================= */
// GET  : daftar + jumlah belum dicek (staff saja, realtime di sisi UI via polling 15 dtk)
// POST : { action:'check', id }  atau  { action:'check-all' }  → tandai sudah dicek
export const admin_notifs = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!ctx.isStaff) return fail(res, 403, 'Akses ditolak.');

    if (req.method === 'GET') {
      const { data, error, count } = await supabase
        .from('admin_notifications')
        .select('*', { count: 'exact' })
        .eq('is_checked', false)
        .order('created_at', { ascending: false })
        .limit(40);
      if (error) {
        // Tabel belum ada (migrasi v11 belum dijalankan): balikan kosong, bukan error.
        return res.status(200).json({ data: [], unread: 0, available: false });
      }
      return res.status(200).json({ data: data || [], unread: count || 0, available: true });
    }

    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'check' && req.body?.id) {
        const { error } = await supabase.from('admin_notifications').update({ is_checked: true, checked_at: new Date().toISOString() }).eq('id', req.body.id);
        if (error) return fail(res, 500, error.message);
        return res.status(200).json({ ok: true });
      }
      if (action === 'check-all') {
        const { error } = await supabase.from('admin_notifications').update({ is_checked: true, checked_at: new Date().toISOString() }).eq('is_checked', false);
        if (error) return fail(res, 500, error.message);
        return res.status(200).json({ ok: true });
      }
      // Tandai SEMUA notifikasi dengan tautan fitur tertentu sudah dicek.
      // Dipanggil otomatis saat admin membuka halaman fiturnya, sehingga badge
      // "1" di samping menu hilang setelah halaman itu dibuka.
      if (action === 'check-link') {
        const link = clean(req.body.link, 200);
        if (!link) return fail(res, 400, 'Link wajib disertakan.');
        const { error } = await supabase
          .from('admin_notifications')
          .update({ is_checked: true, checked_at: new Date().toISOString() })
          .eq('is_checked', false)
          .ilike('link', `${link}%`);
        if (error) return fail(res, 500, error.message);
        return res.status(200).json({ ok: true });
      }
      return fail(res, 400, 'Aksi tidak dikenal.');
    }
    return fail(res, 405, 'Metode tidak diizinkan.');
  } catch (err) {
    console.error('admin_notifs API:', err);
    return fail(res, 500, 'Terjadi kesalahan pada server.');
  }
};

/* ================= comments — komentar berita publik + moderasi ================= */
// GET  ?news_id=123            → daftar komentar tampil (approved saja utk publik)
// GET  ?mode=admin             → seluruh komentar utk staf (terbaru dulu)
// POST { news_id, name, message } → komentar baru (masuk status pending → moderasi admin)
// POST { action:'moderate', id, status }  → staf menyetujui/menolak/menghapus
export const comments = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const ip = getIp(req);
  try {
    const ctx = await getAuth(req);

    if (req.method === 'GET') {
      const adminMode = req.query.mode === 'admin';
      if (adminMode) {
        if (!ctx?.isStaff) return fail(res, 403, 'Akses ditolak.');
        const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
        const limit = Math.min(50, Math.max(5, parseInt(req.query.limit || '20', 10) || 20));
        const { data, error, count } = await supabase
          .from('news_comments')
          .select('*, news(title, slug)', { count: 'exact' })
          .order('created_at', { ascending: false })
          .range((page - 1) * limit, page * limit - 1);
        if (error) {
          if (String(error.message).includes('does not exist')) return res.status(200).json({ data: [], count: 0, pages: 1, available: false });
          throw error;
        }
        return res.status(200).json({ data: data || [], count: count || 0, page, pages: Math.max(1, Math.ceil((count || 0) / limit)), available: true });
      }
      const newsId = parseInt(req.query.news_id, 10);
      if (!Number.isFinite(newsId)) return fail(res, 400, 'ID berita tidak valid.');
      const { data, error } = await supabase
        .from('news_comments')
        .select('id,news_id,name,class_name,role,message,likes,created_at,admin_reply')
        .eq('news_id', newsId)
        .eq('status', 'approved')
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) {
        if (String(error.message).includes('does not exist')) return res.status(200).json({ data: [], available: false });
        throw error;
      }
      return res.status(200).json({ data: data || [], available: true });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const action = b.action;
      if (action === 'moderate') {
        if (!ctx?.isStaff) return fail(res, 403, 'Akses ditolak.');
        const id = parseInt(b.id, 10);
        const status = b.status; // approved | rejected | deleted
        if (!['approved', 'rejected', 'deleted'].includes(status)) return fail(res, 400, 'Status moderasi tidak valid.');
        const { error } = await supabase.from('news_comments').update({ status, moderated_by: ctx.user.email }).eq('id', id);
        if (error) throw error;
        await writeAudit(supabase, ctx, 'comment.moderate', 'news_comments', id, { status });
        return res.status(200).json({ ok: true });
      }
      if (action === 'reply') {
        if (!ctx?.isStaff) return fail(res, 403, 'Akses ditolak.');
        const id = parseInt(b.id, 10);
        const reply = clean(b.reply, 1000);
        if (!reply) return fail(res, 400, 'Balasan wajib diisi.');
        const { error } = await supabase.from('news_comments').update({ admin_reply: reply, replied_by: ctx.user.email }).eq('id', id);
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }
      if (action === 'like') {
        const id = parseInt(b.id, 10);
        if (!Number.isFinite(id)) return fail(res, 400, 'ID komentar tidak valid.');
        if (!rateLimit(`cmtlike:${ip}`, 20)) return fail(res, 429, 'Terlalu sering. Coba lagi sebentar.');
        const { data: c } = await supabase.from('news_comments').select('likes').eq('id', id).eq('status', 'approved').maybeSingle();
        if (!c) return fail(res, 404, 'Komentar tidak ditemukan.');
        const { error } = await supabase.from('news_comments').update({ likes: (c.likes || 0) + 1 }).eq('id', id);
        if (error) throw error;
        return res.status(200).json({ ok: true, likes: (c.likes || 0) + 1 });
      }
      // Kirim komentar baru (publik) — masuk moderasi dulu, bukan langsung tampil.
      const newsId = parseInt(b.news_id, 10);
      const name = clean(b.name, 60);
      const className = clean(b.class_name, 40);
      const role = ['siswa', 'orang_tua', 'umum'].includes(b.role) ? b.role : 'umum';
      const message = clean(b.message, 1200);
      if (!Number.isFinite(newsId)) return fail(res, 400, 'ID berita tidak valid.');
      if (!name || name.length < 2) return fail(res, 400, 'Nama minimal 2 karakter.');
      if (!message || message.length < 3) return fail(res, 400, 'Komentar minimal 3 karakter.');
      if (!rateLimit(`cmt:${ip}`, 6, 600000)) return fail(res, 429, 'Terlalu sering mengirim komentar. Coba lagi dalam beberapa menit.');
      const { data: n } = await supabase.from('news').select('id').eq('id', newsId).or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${new Date().toISOString()})`).maybeSingle();
      if (!n) return fail(res, 404, 'Berita tidak ditemukan.');
      // Saring kasar: blokir URL & kata yang jelas spam di level aplikasi.
      if (/<a\s|https?:\/\/|www\.|wa\.me|bit\.ly/i.test(message)) return fail(res, 400, 'Tautan tidak diperbolehkan di dalam komentar.');
      const { error } = await supabase.from('news_comments').insert({
        news_id: newsId, name, class_name: className || null, role, message, status: 'pending', ip: ip,
      });
      if (error) {
        if (String(error.message).includes('does not exist')) return fail(res, 503, 'Fitur komentar belum aktif. Jalankan migrasi v11 di Supabase.');
        throw error;
      }
      await notifyAdminsSafe('comment', `Komentar berita baru dari ${name}`, message.slice(0, 120), `/admin/cms/comments`);
      return res.status(201).json({ ok: true, moderation: 'pending' });
    }

    return fail(res, 405, 'Metode tidak diizinkan.');
  } catch (err) {
    console.error('comments API:', err);
    return fail(res, 500, 'Terjadi kesalahan pada server.');
  }
};

/** Versi toleran utk modul lain di file ini: gagal = diabaikan.
 *  Setiap kiriman publik baru juga didorong ke browser staf (web push). */
async function notifyAdminsSafe(kind, title, detail, link) {
  try {
    await supabase.from('admin_notifications').insert({ kind: clean(kind, 40), title: clean(title, 200), detail: clean(detail, 500), link: clean(link, 200), is_checked: false });
    void sendPushToStaff({ title: clean(title, 120), body: clean(detail, 200), url: clean(link, 200) || '/admin' });
  } catch (e) {
    console.error('notifyAdminsSafe failed (abaikan):', e?.message);
  }
}

/* ================= push — Web Push (VAPID) browser =================
// GET  : kunci publik VAPID untuk langganan browser (tanpa login).
// POST : { action:'subscribe', endpoint, keys:{p256dh,auth} } → simpan
//        langganan; { action:'unsubscribe', endpoint } → hapus.
*/
export const push = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const key = await pushPublicKey();
      if (!key) return res.status(200).json({ available: false });
      return res.status(200).json({ available: true, key });
    }
    if (req.method === 'POST') {
      const action = req.body?.action;
      const endpoint = clean(req.body?.endpoint, 500);
      if (!/^https:\/\//.test(endpoint || '')) return fail(res, 400, 'Endpoint langganan tidak valid.');
      if (action === 'subscribe') {
        const keys = req.body?.keys || {};
        const p256dh = clean(keys.p256dh, 200);
        const auth = clean(keys.auth, 100);
        if (!p256dh || !auth) return fail(res, 400, 'Kunci langganan tidak lengkap.');
        const ctx = await getAuth(req);
        const isStaff = !!ctx?.isStaff;
        // Hapus langganan lama dengan endpoint yang sama lalu simpan yang baru.
        await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
        const { error } = await supabase.from('push_subscriptions').insert({
          endpoint, p256dh, auth, user_id: ctx?.user?.id || null, is_staff: isStaff,
        });
        if (error) {
          if (String(error.message).includes('does not exist')) return res.status(200).json({ ok: false, available: false });
          throw error;
        }
        return res.status(201).json({ ok: true });
      }
      if (action === 'unsubscribe') {
        await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
        return res.status(200).json({ ok: true });
      }
      return fail(res, 400, 'Aksi tidak dikenal.');
    }
    return fail(res, 405, 'Metode tidak diizinkan.');
  } catch (err) {
    console.error('push API:', err);
    return fail(res, 500, 'Terjadi kesalahan pada server.');
  }
};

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
// Syarat SEO #25.5: halaman /cari, /mading/kirim, admin, login, dan draft TIDAK masuk sitemap.
const STATIC = ['/', '/profil', '/akademik', '/warga-sekolah', '/berita', '/galeri', '/informasi', '/informasi/pengumuman', '/informasi/pengaduan', '/informasi/layanan', '/informasi/faq', '/informasi/buku-tamu', '/informasi/ppid', '/informasi/download', '/informasi/tautan', '/informasi/live', '/kalender', '/alumni', '/barang-hilang', '/ulasan', '/spmb', '/perpustakaan', '/mading', '/kontak', '/kebijakan-privasi'];

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const sitemap = async function handler(req, res) {
  setCors(res);
  const renderXml = (urls) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(String(u.lastmod).slice(0, 10))}</lastmod>` : ''}<priority>${u.prio}</priority></url>`).join('\n')}\n</urlset>`;
  try {
    // Syarat SEO: loc selalu HTTPS tanpa www — normalisasi host apa pun yang diteruskan.
    const rawHost = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const host = String(rawHost).split(',')[0].trim().toLowerCase().replace(/^www\./, '');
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
    const xml = renderXml(urls);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=600');
    return res.status(200).send(xml);
  } catch (err) {
    console.error('sitemap error', err);
    // Syarat SEO #25.8: bila sumber data gagal, kirim XML VALID berisi halaman statis publik.
    const fallbackBase = 'https://smpn1amlapura.my.id';
    const staticUrls = STATIC.map((p) => ({ loc: fallbackBase + p, lastmod: null, prio: p === '/' ? '1.0' : '0.7' }));
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(200).send(renderXml(staticUrls));
  }
}

/* ================= stats (pindahan dari api/stats.js) ================= */
import { summarizeDaily } from './stats-helper.js';

export const stats = async function handler(req, res) {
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
};

/* ================= osis (pindahan dari api/osis.js) ================= */
export const osis = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
  try {
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!can(ctx, 'profile.manage')) return fail(res, 403, 'Hanya pengelola profil sekolah yang dapat menetapkan Ketua OSIS.');
    const action = req.body?.action;

    if (action === 'elect') {
      const id = parseInt(req.body?.candidate_id, 10);
      if (!Number.isFinite(id)) return fail(res, 400, 'Calon tidak valid.');
      const { data: cand } = await supabase.from('osis_candidates').select('*').eq('id', id).maybeSingle();
      if (!cand) return fail(res, 404, 'Calon tidak ditemukan.');
      const period = clean(req.body?.period || '', 40) || null;
      const { data: existing } = await supabase.from('osis_officials').select('id').ilike('position', 'Ketua OSIS').limit(1);
      const payload = { position: 'Ketua OSIS', name: cand.name, class_name: cand.class_name, photo_url: cand.photo_url, period, sort_order: 0, is_published: true };
      let saved;
      if (existing?.length) {
        const { data, error } = await supabase.from('osis_officials').update(payload).eq('id', existing[0].id).select('*').single();
        if (error) throw error;
        saved = data;
      } else {
        const { data, error } = await supabase.from('osis_officials').insert(payload).select('*').single();
        if (error) throw error;
        saved = data;
      }
      await writeAudit(supabase, ctx, 'osis.elect', 'osis_candidates', id, { name: cand.name, official_id: saved.id });
      return res.status(200).json({ ok: true, chair: saved });
    }

    if (action === 'unelect') {
      const { data: existing } = await supabase.from('osis_officials').select('id').ilike('position', 'Ketua OSIS').limit(1);
      if (existing?.length) {
        await supabase.from('osis_officials').update({ is_published: false }).eq('id', existing[0].id);
      }
      await writeAudit(supabase, ctx, 'osis.unelect', 'osis_officials', existing?.[0]?.id || null, {});
      return res.status(200).json({ ok: true });
    }

    return fail(res, 400, 'Aksi tidak dikenal.');
  } catch (err) {
    console.error('osis API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
};

/* ================= analytics (pindahan dari api/analytics.js) ================= */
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

export const analytics = async function handler(req, res) {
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
        // Agregat harian (zona WITA) dengan self-healing duplikat baris per tanggal.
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
};

/* ================= login (proxy dengan kunci salah 5x) =================
 * Login melewati API, bukan langsung ke Supabase, supaya:
 *  - 5 kali sandi salah = akun terkunci sampai besok (tabel login_locks),
 *  - admin dapat mereset kunci dari panel Pengguna,
 *  - percobaan per-IP dibatasi.
 */
const MAX_FAILED = 5;

function nextMidnightWita() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const d = new Date(now.toISOString().slice(0, 10) + 'T00:00:00Z');
  return new Date(d.getTime() + 24 * 3600 * 1000 - 8 * 3600 * 1000).toISOString();
}

async function getLock(email) {
  const { data } = await supabase.from('login_locks').select('*').eq('email', email).maybeSingle();
  return data || null;
}

async function recordFailure(email, ip) {
  const lock = await getLock(email);
  const failed = (lock?.failed_count || 0) + 1;
  const lockedUntil = failed >= MAX_FAILED ? nextMidnightWita() : null;
  await supabase.from('login_locks').upsert({
    email,
    failed_count: failed,
    locked_until: lockedUntil,
    last_ip: ip.slice(0, 60),
    last_attempt: new Date().toISOString(),
  }, { onConflict: 'email' });
  return { failed, lockedUntil };
}

export const login = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
  const ip = getIp(req);
  try {
    const b = req.body || {};

    // Reset kunci oleh admin (fitur panel Pengguna)
    if (b.action === 'unlock') {
      const ctx = await getAuth(req);
      if (!can(ctx, ['users.manage', 'settings.manage'])) return fail(res, 403, 'Akses ditolak.');
      const email = clean(b.email, 120)?.toLowerCase();
      if (email) await supabase.from('login_locks').delete().eq('email', email);
      else await supabase.from('login_locks').delete().neq('email', '');
      await writeAudit(supabase, ctx, 'login.unlock', 'login_locks', email || 'all', {});
      return res.status(200).json({ ok: true });
    }

    if (!rateLimit(`login:${ip}`, 15, 60000)) return fail(res, 429, 'Terlalu banyak percobaan dari jaringan ini. Tunggu sebentar.');
    const email = clean(b.email, 120)?.toLowerCase();
    const password = String(b.password || '');
    if (!email || !password) return fail(res, 400, 'Email dan kata sandi wajib diisi.');

    const lock = await getLock(email);
    const now = Date.now();
    if (lock?.locked_until && new Date(lock.locked_until).getTime() > now) {
      markFailure(req, 423);
      return res.status(423).json({
        error: `Akun terkunci karena ${MAX_FAILED} kali salah kata sandi. Coba lagi setelah ${(lock.locked_until || '').slice(0, 10)}, atau minta admin mereset kunci login.`,
        locked_until: lock.locked_until,
      });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.session) {
      const { failed, lockedUntil } = await recordFailure(email, ip);
      markFailure(req, 401);
      const sisa = MAX_FAILED - failed;
      const pesan = lockedUntil
        ? `Akun terkunci karena ${MAX_FAILED} kali salah kata sandi. Coba lagi besok, atau minta admin mereset.`
        : `Email atau kata sandi salah.${sisa <= 2 ? ` Sisa ${sisa} percobaan sebelum akun terkunci sampai besok.` : ''}`;
      return res.status(401).json({ error: pesan, failed, remaining: Math.max(0, sisa), locked_until: lockedUntil });
    }

    await supabase.from('login_locks').delete().eq('email', email);
    await writeAudit(supabase, null, 'auth.login', 'auth', data.user?.id || null, { email });
    return res.status(200).json({
      ok: true,
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_in: data.session.expires_in,
        expires_at: data.session.expires_at,
        token_type: data.session.token_type,
        user: data.user,
      },
    });
  } catch (err) {
    console.error('login API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
};

/* ================= state (deteksi perubahan real-time, ringan) =================
 * Client polling endpoint ini tiap beberapa detik: hanya sidik jari perubahan
 * (jumlah + waktu terakhir), tanpa data sensitif. Bila ada perubahan, client
 * memuat ulang data aslinya.
 */
const STATE_TABLES = [
  ['news', 'status.eq.published', 'created_at'],
  ['announcements', 'status.eq.published', 'created_at'],
  ['agendas', 'is_published.eq.true', 'created_at'],
  ['galleries', 'is_published.eq.true', 'created_at'],
  ['reviews', null, 'created_at'],
  ['site_settings', null, 'updated_at'],
  ['banners', null, 'updated_at'],
];

export const state = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'Metode tidak diizinkan.');
  res.setHeader('Cache-Control', 'no-store');
  try {
    const jobs = STATE_TABLES.map(([table, filter, col]) => {
      let q = supabase.from(table).select(col === 'updated_at' ? 'updated_at,created_at' : 'created_at,id').order(col, { ascending: false, nullsFirst: false }).limit(1);
      if (filter) q = q.or(filter);
      return [table, q];
    });
    const counts = ['news', 'reviews', 'announcements', 'teachers'].map((t) => [t, supabase.from(t).select('id', { count: 'exact', head: true })]);
    const [fingers, cnts] = await Promise.all([
      Promise.allSettled(jobs.map(([, p]) => p)),
      Promise.allSettled(counts.map(([, p]) => p)),
    ]);
    const out = {};
    fingers.forEach((r, i) => {
      const row = r.status === 'fulfilled' && !r.value.error ? (r.value.data || [])[0] : null;
      if (row) out[jobs[i][0]] = row.updated_at || row.created_at || null;
    });
    cnts.forEach((r, i) => {
      const c = r.status === 'fulfilled' && !r.value.error ? r.value.count : null;
      if (c !== null) out[`n_${counts[i][0]}`] = c;
    });
    return res.status(200).json({ t: Date.now(), s: out });
  } catch (err) {
    return res.status(200).json({ t: Date.now(), s: {} });
  }
};
