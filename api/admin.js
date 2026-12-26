// Generic, permission-gated admin CRUD API.
// GET    /api/admin?resource=news&page=1&limit=20&search=&f_status=draft&sort=created_at&order=desc
// POST   { resource, action: 'create'|'bulk'|'reorder', ... }
// PUT    { resource, id, ...fields }
// DELETE { resource, id }  or { resource, action:'bulk', ids:[...] }
import supabase from './_lib/db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { RESOURCES, READONLY, UPDATED_AT_TABLES } from './_lib/resources.js';
import { users } from './_lib/users.js';
import { guard } from './_lib/guard.js';
import { setCors, clean, sanitizeHtml, slugify, writeAudit, isSafeUrl, fail } from './_lib/http.js';

function coerce(type, value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  switch (type) {
    case 'int': { const n = parseInt(value, 10); return Number.isFinite(n) ? n : null; }
    case 'num': { const n = Number(value); return Number.isFinite(n) ? n : null; }
    case 'bool': return value === true || value === 'true' || value === 1 || value === '1';
    case 'date': { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
    case 'html': return sanitizeHtml(value);
    default: return clean(value, 20000);
  }
}

function pickPayload(def, body) {
  const out = {};
  for (const [col, type] of Object.entries(def.cols)) {
    if (body[col] === undefined) continue;
    let v = coerce(type, body[col]);
    if ((col.endsWith('_url') || col === 'url') && v && !isSafeUrl(v)) v = null;
    out[col] = v;
  }
  return out;
}

// Validasi format & logika per baris (pelengkap constraint DB, Master Prompt bagian 23–24):
// - kolom 'year' → harus 4 angka (tolak huruf)
// - schedules    → start_time/end_time format HH:MM dan jam mulai < jam selesai
function rowValidationError(def, payload) {
  const reTime = /^\d{2}:\d{2}$/;
  const reYear = /^\d{4}$/;
  if ('year' in (def.cols || {}) && payload.year !== undefined && payload.year !== null && payload.year !== '') {
    if (!reYear.test(String(payload.year).trim())) return 'Tahun harus 4 angka (contoh: 2024).';
  }
  if (def.table === 'schedules') {
    const start = payload.start_time ?? null;
    const end = payload.end_time ?? null;
    if (start && !reTime.test(String(start).trim())) return 'Jam mulai harus format HH:MM (contoh 07:30).';
    if (end && !reTime.test(String(end).trim())) return 'Jam selesai harus format HH:MM (contoh 09:00).';
    if (start && end && String(end).trim() <= String(start).trim()) return 'Jam selesai harus lebih lambat daripada jam mulai.';
  }
  return null;
}

async function ensureSlug(def, payload, existingId) {
  if (!def.slugFrom || !('slug' in def.cols)) return;
  const base = slugify(payload.slug || payload[def.slugFrom] || 'item');
  let slug = base;
  let i = 1;
  for (;;) {
    let q = supabase.from(def.table).select('id').eq('slug', slug).limit(1);
    if (existingId) q = q.neq('id', existingId);
    const { data } = await q;
    if (!data || data.length === 0) break;
    slug = `${base}-${++i}`;
    if (i > 50) break;
  }
  payload.slug = slug;
}

function statusError(ctx, def, payload, existing) {
  if (def.statusCol && payload[def.statusCol] !== undefined && payload[def.statusCol] !== null) {
    const st = payload[def.statusCol];
    if (def.statuses && !def.statuses.includes(st)) return `Status tidak dikenal: ${st}`;
    if (st === 'published' && def.publishPerm && !can(ctx, def.publishPerm)) return 'Anda tidak memiliki izin menerbitkan konten ini.';
    if (st === 'approved' && def.approvePerm && !can(ctx, def.approvePerm)) return 'Anda tidak memiliki izin menyetujui konten ini.';
  }
  if (def.publishCol && payload[def.publishCol] === true && def.publishPerm && !can(ctx, def.publishPerm)) {
    return 'Anda tidak memiliki izin menerbitkan konten ini.';
  }
  if (existing) {
    const isPub = def.statusCol ? existing[def.statusCol] === 'published' : def.publishCol ? existing[def.publishCol] === true : false;
    if (isPub && def.publishPerm && !can(ctx, def.publishPerm)) {
      const requested = def.statusCol ? payload[def.statusCol] : payload[def.publishCol];
      const stepping = def.statusCol ? ['review', 'draft', 'archived'].includes(requested) : requested === false;
      if (!stepping) return 'Konten ini sudah terbit. Ajukan perubahan dengan status review atau minta pengguna berizin terbit.';
    }
  }
  return null;
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const g = await guard(req, 'admin');
  if (g) return res.status(g.status).json({ error: g.message });
  try {
    // Penggabungan fungsi: manajemen pengguna/role kini lewat resource=__users.
    if ((req.query.resource || req.body?.resource) === '__users') return users(req, res);
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!ctx.active) return fail(res, 403, 'Akun Anda dinonaktifkan.');

    const resource = req.query.resource || req.body?.resource;
    const def = RESOURCES[resource] || READONLY[resource];
    if (!def) return fail(res, 404, 'Resource tidak dikenal.');
    const isReadonly = !!READONLY[resource] && !RESOURCES[resource];

    if (req.method === 'GET') {
      if (!can(ctx, def.perm)) return fail(res, 403, 'Akses ditolak untuk resource ini.');
      // Ringkasan sumber info SPMB ("Tahu sekolah ini dari mana?") untuk grafik admin.
      if (resource === 'ppdb_registrations' && req.query.op === 'summary') {
        const { data: rows, error: sumErr } = await supabase.from('ppdb_registrations').select('source_info').limit(20000);
        if (sumErr) throw sumErr;
        const counts = new Map();
        for (const r of rows || []) {
          const key = (r.source_info || '').trim().slice(0, 60) || 'Tidak diisi';
          counts.set(key, (counts.get(key) || 0) + 1);
        }
        const sources = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
        return res.status(200).json({ data: sources, total: (rows || []).length });
      }
      if (req.query.id) {
        const sel = def.embed ? `*, ${def.embed}` : '*';
        const { data, error } = await supabase.from(def.table).select(sel).eq('id', req.query.id).maybeSingle();
        if (error) throw error;
        if (!data) return fail(res, 404, 'Data tidak ditemukan.');
        return res.status(200).json({ data });
      }
      const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10) || 20));
      let q = supabase.from(def.table).select(def.embed ? `*, ${def.embed}` : '*', { count: 'exact' });
      const search = clean(req.query.search || '', 80);
      if (search && def.search?.length) {
        const s = search.replace(/[,()%]/g, ' ').trim();
        if (s) q = q.or(def.search.map((c) => `${c}.ilike.%${s}%`).join(','));
      }
      for (const [key, raw] of Object.entries(req.query)) {
        if (!key.startsWith('f_')) continue;
        const col = key.slice(2);
        if (!/^[a-z_]+$/.test(col)) continue;
        if (raw === '' || raw === undefined) continue;
        const type = def.cols?.[col];
        let val = raw;
        if (type === 'bool') val = raw === 'true';
        else if (type === 'int' || type === 'num') val = Number(raw);
        q = q.eq(col, val);
      }
      const sortable = new Set(['id', 'created_at', ...Object.keys(def.cols || {})]);
      const sort = sortable.has(req.query.sort) ? req.query.sort : def.order || 'created_at';
      const asc = req.query.order ? req.query.order === 'asc' : !!def.asc;
      q = q.order(sort, { ascending: asc, nullsFirst: false });
      q = q.range((page - 1) * limit, page * limit - 1);
      const { data, error, count } = await q;
      if (error) throw error;
      return res.status(200).json({ data: data || [], count: count || 0, page, limit, pages: Math.max(1, Math.ceil((count || 0) / limit)) });
    }

    if (isReadonly) return fail(res, 405, 'Resource ini hanya dapat dibaca.');

    const writePerm = def.writePerm || def.perm;
    if (!can(ctx, writePerm)) return fail(res, 403, 'Akses ditolak untuk mengubah resource ini.');

    if (req.method === 'POST') {
      const action = req.body?.action || 'create';

      if (action === 'bulk') {
        const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
        if (!ids.length) return fail(res, 400, 'Tidak ada data yang dipilih.');
        const op = req.body.op;
        if (op === 'delete') {
          const { error } = await supabase.from(def.table).delete().in('id', ids);
          if (error) throw error;
          await writeAudit(supabase, ctx, 'bulk_delete', resource, null, { ids });
          return res.status(200).json({ ok: true, affected: ids.length });
        }
        if (def.publishPerm && !can(ctx, def.publishPerm)) return fail(res, 403, 'Anda tidak memiliki izin untuk aksi massal ini.');
        if (!def.statusCol && !def.publishCol) return fail(res, 400, 'Resource ini tidak mendukung aksi massal terbit.');
        const patch = {};
        if (op === 'publish') {
          if (def.statusCol) { patch[def.statusCol] = 'published'; } else { patch[def.publishCol] = true; }
        } else if (op === 'unpublish') {
          if (def.statusCol) { patch[def.statusCol] = 'draft'; } else { patch[def.publishCol] = false; }
        } else if (op === 'archive') {
          if (def.statusCol) { patch[def.statusCol] = 'archived'; } else { patch[def.publishCol] = false; }
        } else {
          return fail(res, 400, 'Aksi massal tidak dikenal.');
        }
        if (resource === 'news' && op === 'publish') patch.published_at = new Date().toISOString();
        const { error } = await supabase.from(def.table).update(patch).in('id', ids);
        if (error) throw error;
        await writeAudit(supabase, ctx, `bulk_${op}`, resource, null, { ids });
        return res.status(200).json({ ok: true, affected: ids.length });
      }

      if (action === 'import') {
        if (!def.importable) return fail(res, 400, 'Resource ini tidak mendukung impor CSV.');
        const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 500) : [];
        if (!rows.length) return fail(res, 400, 'Tidak ada baris untuk diimpor.');
        const inserted = [];
        const failed = [];
        for (let i = 0; i < rows.length; i++) {
          const payload = pickPayload(def, rows[i] || {});
          const missing = (def.req || []).filter((r) => payload[r] === undefined || payload[r] === null || payload[r] === '');
          if (missing.length) {
            failed.push({ row: i + 2, error: `Kolom wajib kosong: ${missing.join(', ')}` });
            continue;
          }
          const rowErr = rowValidationError(def, payload);
          if (rowErr) {
            failed.push({ row: i + 2, error: rowErr });
            continue;
          }
          if (def.statusCol && !payload[def.statusCol]) payload[def.statusCol] = 'draft';
          if (def.publishCol && payload[def.publishCol] === undefined) payload[def.publishCol] = false;
          const sErr = statusError(ctx, def, payload, null);
          if (sErr) {
            failed.push({ row: i + 2, error: sErr });
            continue;
          }
          if (def.slugFrom) await ensureSlug(def, payload, null);
          if ('sort_order' in def.cols && (payload.sort_order === undefined || payload.sort_order === null)) payload.sort_order = 0;
          const { data, error } = await supabase.from(def.table).insert(payload).select('id').single();
          if (error) failed.push({ row: i + 2, error: error.message });
          else inserted.push(data.id);
        }
        await writeAudit(supabase, ctx, 'import', resource, null, { inserted: inserted.length, failed: failed.length });
        return res.status(200).json({ ok: true, inserted: inserted.length, failed });
      }

      if (action === 'reorder') {
        const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
        if (!('sort_order' in (def.cols || {}))) return fail(res, 400, 'Resource ini tidak mendukung pengurutan.');
        for (let i = 0; i < ids.length; i++) {
          await supabase.from(def.table).update({ sort_order: i + 1 }).eq('id', ids[i]);
        }
        await writeAudit(supabase, ctx, 'reorder', resource, null, { ids });
        return res.status(200).json({ ok: true });
      }

      // create
      const payload = pickPayload(def, req.body || {});
      // Penautan wali–siswa: admin boleh mengisi EMAIL wali, bukan UUID.
      // API menerjemahkan email → id akun profil; pesan error jelas bila
      // akun belum ada (dulu inilah penyebab “error ke database”).
      if (resource === 'guardian_students' && payload.guardian_user_id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(payload.guardian_user_id))) {
        const emailKey = String(payload.guardian_user_id).trim().toLowerCase();
        const { data: prof } = await supabase.from('profiles').select('id,email').ilike('email', emailKey).maybeSingle();
        if (!prof) return fail(res, 400, `Akun wali dengan email “${emailKey}” belum terdaftar. Minta wali mendaftar akun portal terlebih dahulu, atau isi kolom Akun Wali dengan pilihan dari daftar.`);
        payload.guardian_user_id = prof.id;
      }
      for (const r of def.req || []) {
        if (payload[r] === undefined || payload[r] === null || payload[r] === '') {
          return fail(res, 400, `Kolom wajib belum diisi: ${r}`);
        }
      }
      const rowErr = rowValidationError(def, payload);
      if (rowErr) return fail(res, 400, rowErr);
      if (def.statusCol && !payload[def.statusCol]) payload[def.statusCol] = 'draft';
      if (def.publishCol && payload[def.publishCol] === undefined) payload[def.publishCol] = false;
      const sErr = statusError(ctx, def, payload, null);
      if (sErr) return fail(res, 403, sErr);
      if (resource === 'news' && payload.status === 'published' && !payload.published_at) payload.published_at = new Date().toISOString();
      if (['news', 'announcements'].includes(resource)) payload.created_by = ctx.user.email;
      if ('sort_order' in def.cols && (payload.sort_order === undefined || payload.sort_order === null)) payload.sort_order = 0;
      await ensureSlug(def, payload, null);
      const { data, error } = await supabase.from(def.table).insert(payload).select('*').single();
      if (error) throw error;
      if (def.versioned) {
        await supabase.from('content_revisions').insert({ resource, resource_id: data.id, title: data.title || '', body: data.body || '', snapshot: data, edited_by: ctx.user.email });
      }
      await writeAudit(supabase, ctx, 'create', resource, data.id, { title: data.title || data.name || data.label || null });
      return res.status(201).json({ data });
    }

    if (req.method === 'PUT') {
      const id = req.body?.id;
      if (!id) return fail(res, 400, 'ID wajib disertakan.');
      const { data: existing, error: e1 } = await supabase.from(def.table).select('*').eq('id', id).maybeSingle();
      if (e1) throw e1;
      if (!existing) return fail(res, 404, 'Data tidak ditemukan.');
      const payload = pickPayload(def, req.body || {});
      const rowErr = rowValidationError(def, payload);
      if (rowErr) return fail(res, 400, rowErr);
      // Penautan wali–siswa saat ubah data: dukung email juga.
      if (resource === 'guardian_students' && payload.guardian_user_id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(payload.guardian_user_id))) {
        const emailKey = String(payload.guardian_user_id).trim().toLowerCase();
        const { data: prof } = await supabase.from('profiles').select('id,email').ilike('email', emailKey).maybeSingle();
        if (!prof) return fail(res, 400, `Akun wali dengan email “${emailKey}” belum terdaftar.`);
        payload.guardian_user_id = prof.id;
      }
      if (resource === 'site_settings') {
        const lockedKeys = new Set(['school_name', 'watermark']);
        if (existing.key && lockedKeys.has(existing.key) && !ctx.roles.includes('super_admin')) {
          return fail(res, 403, 'Pengaturan ini terkunci. Nama resmi sekolah dan watermark hanya dapat diubah oleh Super Admin melalui konfigurasi server.');
        }
        // Kolom value bertipe NOT NULL: nilai kosong disimpan sebagai string
        // kosong, bukan null (menyembuhkan error "violates not-null constraint"
        // saat admin mengosongkan URL media sosial lalu menyimpan).
        if (payload.value === null || payload.value === undefined) payload.value = '';
        delete payload.is_locked;
      }
      delete payload.slug; // slug immutable after creation unless explicitly provided below
      if (req.body.slug !== undefined && 'slug' in def.cols) payload.slug = slugify(req.body.slug);
      const sErr = statusError(ctx, def, payload, existing);
      if (sErr) return fail(res, 403, sErr);
      if (payload.slug) await ensureSlug(def, payload, id);
      if (resource === 'news' && payload.status === 'published' && !existing.published_at && !payload.published_at) {
        payload.published_at = new Date().toISOString();
      }
      // Reservasi perpustakaan: setiap kali admin mengubah keputusan, catat
      // waktu keputusan (decided_at, kolom migrasi v11).
      if (resource === 'reservations' && payload.status && payload.status !== existing.status) {
        payload.decided_at = new Date().toISOString();
      }
      if (def.versioned && (payload.title !== undefined || payload.body !== undefined)) {
        await supabase.from('content_revisions').insert({ resource, resource_id: id, title: existing.title || '', body: existing.body || '', snapshot: existing, edited_by: ctx.user.email });
      }
      if (UPDATED_AT_TABLES.has(def.table)) payload.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from(def.table).update(payload).eq('id', id).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'update', resource, id, { fields: Object.keys(payload), title: data.title || data.name || data.label || null });
      return res.status(200).json({ data });
    }

    if (req.method === 'DELETE') {
      let ids = [];
      if (Array.isArray(req.body?.ids)) ids = req.body.ids;
      else if (req.body?.id) ids = [req.body.id];
      else if (req.query.id) ids = [req.query.id];
      if (!ids.length) return fail(res, 400, 'ID wajib disertakan.');
      if (resource === 'navigation_menus') {
        const { data: kids } = await supabase.from('navigation_menus').select('id').in('parent_id', ids);
        if (kids?.length) return fail(res, 409, 'Menu memiliki submenu. Hapus atau pindahkan submenu terlebih dahulu.');
      }
      const { error } = await supabase.from(def.table).delete().in('id', ids);
      if (error) throw error;
      await writeAudit(supabase, ctx, 'delete', resource, ids.join(','), { ids });
      return res.status(200).json({ ok: true });
    }

    return fail(res, 405, 'Metode tidak diizinkan.');
  } catch (err) {
    console.error('admin API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
