// Server-side identity + authorisation. Default deny: a request has no permissions
// unless an explicit grant exists in role_permissions for one of the user's roles.
import supabase from '../db-client.js';

export const STAFF_ROLES = [
  'super_admin', 'admin', 'kepala_sekolah', 'wakasek', 'operator',
  'editor', 'guru', 'tendik', 'pustakawan', 'ppid',
];

export const ALL_ROLES = [...STAFF_ROLES, 'siswa', 'orang_tua'];

export function bearer(req) {
  const h = req.headers?.authorization || req.headers?.Authorization || '';
  return String(h).replace(/^Bearer\s+/i, '').trim();
}

/** Resolve the caller from a Supabase access token. Returns null when unauthenticated. */
export async function getAuth(req) {
  const token = bearer(req);
  if (!token) return null;
  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return null;
    user = data.user;
  } catch (e) {
    console.error('auth.getUser failed', e?.message);
    return null;
  }

  let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!profile) {
    const meta = user.user_metadata || {};
    const fullName = meta.full_name || meta.name || (user.email || '').split('@')[0] || 'Pengguna';
    const { data: created } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        email: user.email || '',
        full_name: fullName,
        avatar_url: meta.avatar_url || null,
        role: 'pengunjung',
        is_active: true,
      })
      .select('*')
      .maybeSingle();
    profile = created || { id: user.id, email: user.email, full_name: fullName, role: 'pengunjung', is_active: true };
  }

  const { data: roleRows } = await supabase.from('user_roles').select('role').eq('user_id', user.id);
  const roles = (roleRows || []).map((r) => r.role);
  const active = profile.is_active !== false;

  let permissions = [];
  if (active && roles.length) {
    if (roles.includes('super_admin')) {
      permissions = ['*'];
    } else {
      const { data: permRows } = await supabase
        .from('role_permissions')
        .select('permission')
        .in('role', roles);
      permissions = [...new Set((permRows || []).map((r) => r.permission))];
    }
  }

  return {
    user: { id: user.id, email: user.email || '' },
    profile,
    roles,
    permissions,
    active,
    isStaff: active && roles.some((r) => STAFF_ROLES.includes(r)),
  };
}

export function can(ctx, perm) {
  if (!ctx || !ctx.active) return false;
  if (!perm) return false;
  if (ctx.permissions.includes('*')) return true;
  const list = Array.isArray(perm) ? perm : [perm];
  return list.some((p) => ctx.permissions.includes(p));
}

export function hasRole(ctx, role) {
  return !!ctx && ctx.active && ctx.roles.includes(role);
}
