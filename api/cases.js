// Service-desk actions: complaint replies, guestbook moderation, mading moderation,
// PPID request responses. All require services_queue.manage.
import supabase from './db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { setCors, clean, randomCode, writeAudit, fail } from './_lib/http.js';

const COMPLAINT_STATUS = ['received', 'in_progress', 'waiting_info', 'resolved', 'closed'];
const WORK_STATUS = ['pending', 'approved', 'revision', 'rejected', 'published', 'archived'];
const INFO_STATUS = ['received', 'in_progress', 'waiting_info', 'resolved', 'rejected'];

export default async function handler(req, res) {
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
