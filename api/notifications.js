import supabase from './db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { setCors, clean, writeAudit, fail } from './_lib/http.js';
import { ALL_ROLES } from './_lib/auth.js';

export default async function handler(req, res) {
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
