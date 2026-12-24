// Pindahan dari api/users.js (penggabungan fungsi serverless Vercel Hobby).
// Dipanggil dari api/admin.js lewat resource=__users, dan tetap memakai aturan
// izin + audit yang sama persis.
import supabase from './db-client.js';
import { getAuth, can, ALL_ROLES } from './auth.js';
import { PERMISSIONS, PERMISSION_KEYS, ROLE_LABELS } from './permissions.js';
import { setCors, clean, writeAudit, fail, rateLimit } from './http.js';

function tempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 10; i += 1) s += chars[Math.floor(Math.random() * chars.length)];
  return `Aml-${s}!`;
}

async function listUsers(search, page, limit) {
  let q = supabase.from('profiles').select('*', { count: 'exact' });
  if (search) {
    const s = search.replace(/[,()%]/g, ' ').trim();
    if (s) q = q.or(`email.ilike.%${s}%,full_name.ilike.%${s}%`);
  }
  q = q.order('created_at', { ascending: false }).range((page - 1) * limit, page * limit - 1);
  const { data, error, count } = await q;
  if (error) throw error;
  const ids = (data || []).map((u) => u.id);
  let rolesByUser = {};
  if (ids.length) {
    const { data: rr } = await supabase.from('user_roles').select('user_id,role').in('user_id', ids);
    for (const r of rr || []) {
      rolesByUser[r.user_id] = [...(rolesByUser[r.user_id] || []), r.role];
    }
  }
  return {
    data: (data || []).map((u) => ({ ...u, roles: rolesByUser[u.id] || [] })),
    count: count || 0,
    page,
    limit,
    pages: Math.max(1, Math.ceil((count || 0) / limit)),
  };
}

export const users = async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!ctx.active) return fail(res, 403, 'Akun Anda dinonaktifkan.');

    if (req.method === 'GET') {
      if (req.query.lookup === '1') {
        if (!can(ctx, ['users.manage', 'academics.manage', 'library.manage', 'roles.manage'])) return fail(res, 403, 'Akses ditolak.');
        const { data, error } = await supabase.from('profiles').select('id,full_name,email,role').eq('is_active', true).order('full_name', { ascending: true }).limit(500);
        if (error) throw error;
        return res.status(200).json({ data: data || [] });
      }
      const wantMatrix = req.query.matrix === '1';
      if (wantMatrix) {
        if (!can(ctx, ['roles.manage', 'users.manage'])) return fail(res, 403, 'Akses ditolak.');
        const { data: rp, error } = await supabase.from('role_permissions').select('role,permission');
        if (error) throw error;
        const matrix = {};
        for (const r of rp || []) matrix[r.role] = [...(matrix[r.role] || []), r.permission];
        return res.status(200).json({ roles: ALL_ROLES, labels: ROLE_LABELS, permissions: PERMISSIONS, matrix });
      }
      if (!can(ctx, 'users.manage')) return fail(res, 403, 'Akses ditolak.');
      const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10) || 20));
      const out = await listUsers(clean(req.query.search || '', 80), page, limit);
      return res.status(200).json(out);
    }

    if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
    if (!rateLimit(`users:${ctx.user.id}`, 60, 60000)) return fail(res, 429, 'Terlalu banyak permintaan. Coba lagi sebentar.');
    const action = req.body?.action;

    if (action === 'create-user') {
      if (!can(ctx, 'users.manage')) return fail(res, 403, 'Akses ditolak.');
      const email = clean(req.body.email, 120)?.toLowerCase();
      const fullName = clean(req.body.full_name, 120);
      const password = String(req.body.password || '');
      const role = clean(req.body.role, 40);
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Email tidak valid.');
      if (!fullName) return fail(res, 400, 'Nama lengkap wajib diisi.');
      if (password.length < 8) return fail(res, 400, 'Kata sandi minimal 8 karakter.');
      if (!ALL_ROLES.includes(role)) return fail(res, 400, 'Role tidak valid.');
      const { data: created, error: ce } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (ce) return fail(res, 400, ce.message || 'Gagal membuat akun.');
      const uid = created.user.id;
      await supabase.from('profiles').upsert({ id: uid, email, full_name: fullName, role, is_active: true });
      await supabase.from('user_roles').insert({ user_id: uid, role });
      await writeAudit(supabase, ctx, 'user.create', 'profiles', uid, { email, role });
      return res.status(201).json({ ok: true, user_id: uid });
    }

    if (action === 'set-roles') {
      if (!can(ctx, 'roles.manage')) return fail(res, 403, 'Akses ditolak.');
      const userId = clean(req.body.user_id, 60);
      const roles = Array.isArray(req.body.roles) ? req.body.roles.filter((r) => ALL_ROLES.includes(r)) : [];
      if (!userId) return fail(res, 400, 'Pengguna wajib dipilih.');
      if (userId === ctx.user.id && ctx.roles.includes('super_admin') && !roles.includes('super_admin')) {
        const { count } = await supabase.from('user_roles').select('user_id', { count: 'exact', head: true }).eq('role', 'super_admin');
        if ((count || 0) <= 1) return fail(res, 400, 'Tidak dapat mencabut Super Admin terakhir.');
      }
      await supabase.from('user_roles').delete().eq('user_id', userId);
      if (roles.length) await supabase.from('user_roles').insert(roles.map((r) => ({ user_id: userId, role: r })));
      await supabase.from('profiles').update({ role: roles[0] || 'pengunjung' }).eq('id', userId);
      await writeAudit(supabase, ctx, 'user.set_roles', 'profiles', userId, { roles });
      return res.status(200).json({ ok: true, roles });
    }

    if (action === 'set-active') {
      if (!can(ctx, 'users.manage')) return fail(res, 403, 'Akses ditolak.');
      const userId = clean(req.body.user_id, 60);
      const isActive = req.body.is_active === true;
      if (!userId) return fail(res, 400, 'Pengguna wajib dipilih.');
      if (userId === ctx.user.id && !isActive) return fail(res, 400, 'Anda tidak dapat menonaktifkan akun sendiri.');
      await supabase.from('profiles').update({ is_active: isActive }).eq('id', userId);
      try {
        await supabase.auth.admin.updateUserById(userId, { ban_duration: isActive ? 'none' : '876000h' });
      } catch (e) {
        console.warn('ban update failed', e?.message);
      }
      await writeAudit(supabase, ctx, isActive ? 'user.activate' : 'user.deactivate', 'profiles', userId, {});
      return res.status(200).json({ ok: true });
    }

    if (action === 'reset-password') {
      if (!can(ctx, 'users.manage')) return fail(res, 403, 'Akses ditolak.');
      const userId = clean(req.body.user_id, 60);
      if (!userId) return fail(res, 400, 'Pengguna wajib dipilih.');
      const pw = tempPassword();
      const { error } = await supabase.auth.admin.updateUserById(userId, { password: pw });
      if (error) return fail(res, 400, error.message);
      await writeAudit(supabase, ctx, 'user.reset_password', 'profiles', userId, {});
      return res.status(200).json({ ok: true, temp_password: pw });
    }

    if (action === 'set-role-permissions') {
      if (!can(ctx, 'roles.manage')) return fail(res, 403, 'Akses ditolak.');
      const role = clean(req.body.role, 40);
      if (!ALL_ROLES.includes(role)) return fail(res, 400, 'Role tidak valid.');
      if (role === 'super_admin') return fail(res, 400, 'Super Admin selalu memiliki seluruh izin dan tidak dapat diubah.');
      const perms = Array.isArray(req.body.permissions) ? req.body.permissions.filter((p) => PERMISSION_KEYS.includes(p)) : [];
      await supabase.from('role_permissions').delete().eq('role', role);
      if (perms.length) await supabase.from('role_permissions').insert(perms.map((p) => ({ role, permission: p })));
      await writeAudit(supabase, ctx, 'role.set_permissions', 'role_permissions', role, { permissions: perms });
      return res.status(200).json({ ok: true, permissions: perms });
    }

    return fail(res, 400, 'Aksi tidak dikenal.');
  } catch (err) {
    console.error('users API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
};
