import { createHmac } from 'node:crypto';
import supabase from './db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { setCors, clean, fail, rateLimit, getIp, writeAudit } from './_lib/http.js';

const PUBLIC = 'id,name,rating,body,reply,replied_at,created_at';

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const b = req.body || {};
    if (req.method === 'GET') {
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
    let q;
    if (req.method === 'PUT') {
      const reply = clean(b.reply, 800) || null;
      q = supabase.from('reviews').update({ reply, replied_at: reply ? new Date().toISOString() : null }).eq('id', id);
    } else if (req.method === 'DELETE') q = supabase.from('reviews').delete().eq('id', id);
    else return fail(res, 405, 'Metode tidak didukung.');
    const { error } = await q;
    if (error) throw error;
    await writeAudit(supabase, ctx, req.method, 'reviews', id);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('reviews API:', err);
    return fail(res, 500, 'Terjadi kesalahan pada server.');
  }
}
