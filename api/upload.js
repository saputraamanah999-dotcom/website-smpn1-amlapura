// Supabase Storage gateway: validated uploads, private signed URLs, media deletion.
// POST { fileName, fileBase64, contentType, folder, scope: 'public'|'form'|'private' }
// GET  ?sign=<path>  -> temporary signed URL (staff only)
// DELETE ?id=<media_files.id> -> usage-checked delete (media.manage)
import sharp from 'sharp';
import supabase from './_lib/db-client.js';
import { getAuth, can } from './_lib/auth.js';
import { setCors, clean, getIp, rateLimit, randomCode, slugify, writeAudit, fail } from './_lib/http.js';
import { guard } from './_lib/guard.js';

const MIME_EXT = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
  'application/pdf': ['pdf'], 'application/msword': ['doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.ms-excel': ['xls'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'text/plain': ['txt'], 'video/mp4': ['mp4'],
};
const MAX_BYTES = 3 * 1024 * 1024; // Vercel serverless request body limit is 4.5MB (base64 inflates ~33%)
const PUBLIC_BUCKETS = ['public-school-assets', 'public-news-media', 'public-documents'];
const PRIVATE_BUCKET = 'private-attachments';

function magicOk(buffer, mime) {
  const hex = buffer.subarray(0, 12).toString('hex');
  if (mime === 'application/pdf') return buffer.subarray(0, 4).toString() === '%PDF';
  if (mime === 'image/png') return hex.startsWith('89504e47');
  if (mime === 'image/jpeg') return hex.startsWith('ffd8ff');
  if (mime === 'image/gif') return hex.startsWith('47494638');
  if (mime === 'image/webp') return hex.startsWith('52494646') && buffer.subarray(8, 12).toString() === 'WEBP';
  return true; // office/text/svg formats: rely on extension + MIME allowlist
}

const USAGE_CHECKS = [
  ['news', 'cover_url'], ['pages', 'cover_url'], ['galleries', 'cover_url'], ['gallery_items', 'media_url'],
  ['documents', 'file_url'], ['teachers', 'photo_url'], ['programs', 'image_url'], ['facilities', 'image_url'],
  ['achievements', 'image_url'], ['partners', 'logo_url'], ['agendas', 'poster_url'], ['livestreams', 'poster_url'],
  ['student_works', 'file_url'], ['public_information', 'file_url'], ['site_settings', 'value'],
];

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const g = await guard(req, 'upload');
  if (g) return res.status(g.status).json({ error: g.message });
  try {
    if (req.method === 'GET') {
      const ctx = await getAuth(req);
      if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
      if (!can(ctx, ['media.manage', 'services_queue.manage', 'admissions.manage', 'operations.manage', 'settings.manage', 'profile.manage'])) {
        return fail(res, 403, 'Akses ditolak.');
      }
      const path = clean(req.query.sign || '', 300);
      if (!path || path.includes('..')) return fail(res, 400, 'Path tidak valid.');
      const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(path, 120);
      if (error) return fail(res, 404, 'Berkas privat tidak ditemukan.');
      return res.status(200).json({ url: data.signedUrl, expires_in: 120 });
    }

    if (req.method === 'DELETE') {
      const ctx = await getAuth(req);
      if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
      if (!can(ctx, 'media.manage')) return fail(res, 403, 'Akses ditolak.');
      const id = req.query.id || req.body?.id;
      if (!id) return fail(res, 400, 'ID media wajib disertakan.');
      const { data: media } = await supabase.from('media_files').select('*').eq('id', id).maybeSingle();
      if (!media) return fail(res, 404, 'Media tidak ditemukan.');
      const used = [];
      if (media.url) {
        for (const [table, col] of USAGE_CHECKS) {
          const { data } = await supabase.from(table).select('id').eq(col, media.url).limit(1);
          if (data?.length) used.push(`${table}.${col}`);
        }
      }
      if (used.length) {
        return fail(res, 409, `Berkas masih digunakan pada: ${used.join(', ')}. Ganti referensinya terlebih dahulu sebelum menghapus.`);
      }
      const bucket = media.path?.startsWith('private/') ? PRIVATE_BUCKET : (PUBLIC_BUCKETS.find((b) => media.url?.includes(`/${b}/`)) || 'public-school-assets');
      const objectPath = media.path?.replace(/^private\//, '');
      if (objectPath) await supabase.storage.from(bucket).remove([objectPath]);
      await supabase.from('media_files').delete().eq('id', id);
      await writeAudit(supabase, ctx, 'media.delete', 'media_files', id, { file_name: media.file_name });
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
    const ip = getIp(req);
    const b = req.body || {};
    const scope = ['public', 'form', 'private'].includes(b.scope) ? b.scope : 'public';
    let ctx = null;
    if (scope === 'public' || scope === 'private') {
      ctx = await getAuth(req);
      if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
      const allowed = can(ctx, ['media.manage', 'news.manage', 'pages.manage', 'galleries.manage', 'profile.manage', 'documents.manage', 'services_queue.manage', 'operations.manage', 'settings.manage', 'academics.manage', 'library.manage']);
      if (!allowed) return fail(res, 403, 'Anda tidak memiliki izin mengunggah berkas.');
    } else {
      if (!rateLimit(`upload:${ip}`, 6, 600000)) return fail(res, 429, 'Terlalu banyak unggahan. Coba lagi beberapa menit lagi.');
    }

    const fileName = clean(b.fileName || 'berkas', 160);
    const contentType = String(b.contentType || '').toLowerCase().split(';')[0].trim();
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const allowedExts = MIME_EXT[contentType];
    if (!allowedExts || !allowedExts.includes(ext)) {
      return fail(res, 400, 'Tipe berkas tidak diizinkan. Gunakan gambar JPG, PDF, dokumen Office, atau TXT.');
    }
    if (ext === 'svg' && scope === 'form') return fail(res, 400, 'Berkas SVG tidak diizinkan untuk formulir publik.');
    if (typeof b.fileBase64 !== 'string' || !b.fileBase64) return fail(res, 400, 'Berkas tidak terbaca.');
    let buffer;
    try { buffer = Buffer.from(b.fileBase64, 'base64'); } catch { return fail(res, 400, 'Berkas tidak valid.'); }
    if (!buffer.length) return fail(res, 400, 'Berkas kosong.');
    if (buffer.length > MAX_BYTES) return fail(res, 413, 'Ukuran berkas melebihi batas 3 MB.');
    if (!magicOk(buffer, contentType)) return fail(res, 400, 'Isi berkas tidak sesuai dengan tipe yang dinyatakan.');

    if (contentType === 'image/jpeg') {
      // Gambar dibuat ulang: data sisipan, EXIF, dan lokasi GPS terbuang.
      try {
        buffer = await sharp(buffer, { limitInputPixels: 40_000_000 }).rotate()
          .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      } catch { return fail(res, 400, 'Gambar JPG rusak atau tidak valid.'); }
    }
    if (contentType === 'image/png') {
      // PNG dibuat ulang juga: chunk tidak dikenal (tempat menyelipkan kode) dibuang sharp.
      try {
        buffer = await sharp(buffer, { limitInputPixels: 40_000_000 })
          .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
      } catch { return fail(res, 400, 'Gambar PNG rusak atau tidak valid.'); }
    }
    if (contentType === 'image/webp') {
      try {
        buffer = await sharp(buffer, { limitInputPixels: 40_000_000 })
          .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
      } catch { return fail(res, 400, 'Gambar WebP rusak atau tidak valid.'); }
    }
    if (scope === 'form' && !['image/jpeg', 'application/pdf'].includes(contentType)) return fail(res, 400, 'Formulir hanya menerima JPG atau PDF.');

    const folder = slugify(clean(b.folder || 'umum', 60));
    let bucket;
    let path;
    if (scope === 'public') {
      bucket = folder.startsWith('dokumen') ? 'public-documents' : folder.startsWith('berita') ? 'public-news-media' : 'public-school-assets';
      path = `${folder}/${Date.now()}-${randomCode('', 8).toLowerCase()}.${ext}`;
    } else {
      bucket = PRIVATE_BUCKET;
      path = `forms/${Date.now()}-${randomCode('', 10).toLowerCase()}.${ext}`;
    }
    const { error: upErr } = await supabase.storage.from(bucket).upload(path, buffer, { contentType, upsert: false });
    if (upErr) throw upErr;
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
    const url = scope === 'public' ? pub.publicUrl : null;

    if (scope === 'public' && ctx) {
      await supabase.from('media_files').insert({
        file_name: fileName, url, path, mime_type: contentType, size_bytes: buffer.length, folder,
        alt_text: clean(b.altText || '', 200), category: clean(b.category || folder, 60), uploaded_by: ctx.user.email,
      });
    }
    return res.status(201).json({ ok: true, url, path, name: fileName, size: buffer.length, scope });
  } catch (err) {
    console.error('upload API error:', err);
    return res.status(500).json({ error: err.message || 'Gagal memproses berkas.' });
  }
}
