// OSIS chair election (NO online voting). An authorised admin simply appoints
// one of the published candidates as Chair; the public OSIS page then shows the
// official profile instead of the candidate posters. Candidate data is kept.
import supabase from './_lib/db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { setCors, clean, writeAudit, fail } from './_lib/http.js';

export default async function handler(req, res) {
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
}
