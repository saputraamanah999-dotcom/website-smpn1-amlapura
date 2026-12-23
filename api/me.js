import supabase from './db-client.js';
import { getAuth } from './_lib/auth.js';
import { setCors, writeAudit } from './_lib/http.js';

export default async function handler(req, res) {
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
