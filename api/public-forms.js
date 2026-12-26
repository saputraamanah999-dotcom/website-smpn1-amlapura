// Public form submissions (no account required) + secure status tracking.
// POST { form: 'complaint'|'guestbook'|'mading'|'contact'|'ppdb'|'info-request', ... }
// GET  ?type=complaint|ppdb|info&code=...  (ppdb also requires birth_date)
import supabase from './_lib/db-client.js';
import { setCors, clean, sanitizeHtml, getIp, rateLimit, randomCode, slugify, fail } from './_lib/http.js';
import { guard } from './_lib/guard.js';
import { sendPushToStaff } from './_lib/push.js';

const YEAR = new Date().getFullYear();

/**
 * Notifikasi khusus staf/admin: setiap kiriman publik baru masuk ke tabel
 * admin_notifications sehingga badge jumlah pesan baru tampil di panel admin
 * dan admin tahu ada pendaftar/pengadu/penulis yang perlu ditindak.
 * DIBUAT BAIK-BESAR: kegagalan notifikasi TIDAK boleh membuat form gagal.
 */
async function notifyAdmins(kind, title, detail, link) {
  try {
    await supabase.from('admin_notifications').insert({
      kind: clean(kind, 40),
      title: clean(title, 200),
      detail: clean(detail, 500),
      link: clean(link, 200),
      is_checked: false,
    });
    // Dorong juga ke browser staf yang mengizinkan notifikasi (web push).
    void sendPushToStaff({ title: clean(title, 120), body: clean(detail, 200), url: clean(link, 200) || '/admin' });
  } catch (e) {
    // Tabel belum ada (migrasi v11 belum dijalankan) atau DB sibuk —
    // jangan gagalkan kiriman pengguna karena notifikasi.
    console.error('notifyAdmins failed (abaikan):', e?.message);
  }
}

function validPhone(v) {
  return /^[0-9+\-\s()]{8,20}$/.test(String(v || ''));
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const g = await guard(req, 'forms');
  if (g) return res.status(g.status).json({ error: g.message });
  const ip = getIp(req);
  try {
    if (req.method === 'GET') {
      if (!rateLimit(`track:${ip}`, 30, 60000)) return fail(res, 429, 'Terlalu banyak permintaan. Coba lagi sebentar.');
      const type = req.query.type;
      const code = clean(req.query.code || '', 40)?.toUpperCase();
      if (!code) return fail(res, 400, 'Kode pelacakan wajib diisi.');
      if (type === 'complaint') {
        const { data } = await supabase.from('complaints').select('id,ticket_code,title,category,status,created_at,updated_at').eq('ticket_code', code).maybeSingle();
        if (!data) return fail(res, 404, 'Tiket tidak ditemukan. Periksa kembali kode Anda.');
        const { data: msgs } = await supabase.from('complaint_messages').select('sender,message,created_at').eq('complaint_id', data.id).order('created_at', { ascending: true });
        return res.status(200).json({ data: { ticket_code: data.ticket_code, title: data.title, category: data.category, status: data.status, created_at: data.created_at, updated_at: data.updated_at, messages: msgs || [] } });
      }
      if (type === 'ppdb') {
        const birth = clean(req.query.birth_date || '', 20);
        if (!birth) return fail(res, 400, 'Tanggal lahir wajib diisi untuk verifikasi.');
        const { data } = await supabase.from('ppdb_registrations').select('id,registration_no,full_name,pathway,status,notes,created_at,updated_at,birth_date').eq('registration_no', code).maybeSingle();
        if (!data || data.birth_date !== birth) return fail(res, 404, 'Data pendaftaran tidak ditemukan. Periksa nomor pendaftaran dan tanggal lahir.');
        const { data: docs } = await supabase.from('ppdb_documents').select('doc_type,file_name,created_at').eq('registration_id', data.id).order('created_at', { ascending: true });
        return res.status(200).json({ data: { registration_no: data.registration_no, full_name: data.full_name, pathway: data.pathway, status: data.status, notes: data.notes, created_at: data.created_at, updated_at: data.updated_at, documents: docs || [] } });
      }
      if (type === 'letter') {
        const { data } = await supabase.from('letter_requests').select('request_code,letter_type,status,notes,result_url,created_at,updated_at').eq('request_code', code).maybeSingle();
        if (!data) return fail(res, 404, 'Kode pengajuan surat tidak ditemukan.');
        return res.status(200).json({ data });
      }
      if (type === 'info') {
        const { data } = await supabase.from('information_requests').select('request_code,status,response,created_at,updated_at').eq('request_code', code).maybeSingle();
        if (!data) return fail(res, 404, 'Kode permohonan tidak ditemukan.');
        return res.status(200).json({ data });
      }
      return fail(res, 400, 'Jenis pelacakan tidak dikenal.');
    }

    if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
    if (!rateLimit(`form:${ip}`, 8, 600000)) return fail(res, 429, 'Terlalu banyak kiriman dari perangkat ini. Silakan coba lagi beberapa menit lagi.');
    const b = req.body || {};
    const form = b.form;

    if (form === 'complaint') {
      const title = clean(b.title, 160);
      const description = clean(b.description, 4000);
      const category = clean(b.category, 60) || 'Umum';
      if (!title || title.length < 5) return fail(res, 400, 'Judul pengaduan minimal 5 karakter.');
      if (!description || description.length < 20) return fail(res, 400, 'Uraian pengaduan minimal 20 karakter.');
      if (b.consent !== true) return fail(res, 400, 'Anda harus menyetujui pernyataan privasi.');
      const isAnon = b.is_anonymous === true;
      let reporterName = isAnon ? null : clean(b.reporter_name, 120);
      let reporterContact = isAnon ? null : clean(b.reporter_contact, 120);
      if (!isAnon && (!reporterName || !reporterContact)) return fail(res, 400, 'Nama dan kontak wajib diisi, atau pilih mode anonim.');
      let attachment = clean(b.attachment_path, 200);
      if (attachment && !attachment.startsWith('forms/')) attachment = null;
      const ticket = `${randomCode('ADU', 4)}-${YEAR}-${randomCode('', 4)}`;
      const { data, error } = await supabase.from('complaints').insert({
        ticket_code: ticket, category, title, description, attachment_path: attachment,
        reporter_name: reporterName, reporter_contact: reporterContact, is_anonymous: isAnon, consent: true, status: 'received',
      }).select('id,ticket_code').single();
      if (error) throw error;
      await supabase.from('complaint_messages').insert({ complaint_id: data.id, sender: 'pelapor', message: description });
      await notifyAdmins('complaint', `Pengaduan baru: ${title}`, `${isAnon ? 'Anonim' : reporterName} — tiket ${data.ticket_code} (${category}). Perlu ditindak di bagian Pengaduan.`, `/admin/services/complaints`);
      return res.status(201).json({ ok: true, ticket_code: data.ticket_code });
    }

    if (form === 'guestbook') {
      const name = clean(b.name, 100);
      const message = clean(b.message, 1000);
      if (!name) return fail(res, 400, 'Nama wajib diisi.');
      if (!message || message.length < 5) return fail(res, 400, 'Pesan minimal 5 karakter.');
      if (b.consent !== true) return fail(res, 400, 'Persetujuan publikasi pesan diperlukan.');
      const { error } = await supabase.from('guestbook_entries').insert({
        name, organization: clean(b.organization, 120), purpose: clean(b.purpose, 120), message, consent: true, status: 'pending',
      });
      if (error) throw error;
      await notifyAdmins('guestbook', `Buku tamu baru dari ${name}`, `${clean(b.organization, 120) || '—'} · ${clean(b.purpose, 120) || '—'}. Menunggu moderasi tampil.`, `/admin/services/guestbook`);
      return res.status(201).json({ ok: true });
    }

    if (form === 'mading') {
      const title = clean(b.title, 160);
      const description = clean(b.description, 1200);
      const authorName = clean(b.author_name, 100);
      const authorClass = clean(b.author_class, 40);
      if (!title || title.length < 3) return fail(res, 400, 'Judul karya minimal 3 karakter.');
      if (!description || description.length < 20) return fail(res, 400, 'Deskripsi karya minimal 20 karakter.');
      if (!authorName || !authorClass) return fail(res, 400, 'Nama dan kelas wajib diisi.');
      if (b.allow_publish !== true) return fail(res, 400, 'Izin publikasi karya diperlukan agar dapat dimoderasi.');
      const catId = parseInt(b.category_id, 10);
      if (!Number.isFinite(catId)) return fail(res, 400, 'Kategori karya wajib dipilih.');
      let filePath = clean(b.file_path, 200);
      if (filePath && !filePath.startsWith('forms/')) filePath = null;
      const slug = `${slugify(title)}-${randomCode('', 5).toLowerCase()}`;
      const { error } = await supabase.from('student_works').insert({
        title, slug, category_id: catId, description, content: sanitizeHtml(b.content || '', 20000), file_path: filePath,
        author_name: authorName, author_class: authorClass, allow_publish: true, status: 'pending',
      });
      if (error) throw error;
      await notifyAdmins('mading', `Karya mading baru: ${title}`, `${authorName} (${authorClass}). Menunggu tinjauan admin untuk dipublikasikan.`, `/admin/services/mading`);
      return res.status(201).json({ ok: true });
    }

    if (form === 'contact') {
      const name = clean(b.name, 100);
      const email = clean(b.email, 120);
      const subject = clean(b.subject, 160);
      const message = clean(b.message, 3000);
      if (!name || !subject || !message) return fail(res, 400, 'Nama, subjek, dan pesan wajib diisi.');
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Format email tidak valid.');
      const { error } = await supabase.from('contact_messages').insert({ name, email: email || null, subject, message, status: 'new' });
      if (error) throw error;
      await notifyAdmins('contact', `Pesan kontak baru dari ${name}`, `Subjek: ${subject}. Buka Pesan Kontak untuk membaca dan membalas.`, `/admin/services/contact`);
      return res.status(201).json({ ok: true });
    }

    if (form === 'ppdb' || form === 'ppdb-document') {
      // Online registration is only accepted while the school has opened SPMB (Pengaturan → ppdb_open).
      const { data: setting } = await supabase.from('site_settings').select('value').eq('key', 'ppdb_open').maybeSingle();
      if ((setting?.value || 'false') !== 'true') return fail(res, 403, 'Pendaftaran SPMB/PPDB belum dibuka oleh sekolah.');
    }

    if (form === 'ppdb') {
      const fullName = clean(b.full_name, 120);
      const nisn = clean(b.nisn, 20);
      const birthPlace = clean(b.birth_place, 80);
      const birthDate = clean(b.birth_date, 20);
      const schoolOrigin = clean(b.school_origin, 160);
      const parentName = clean(b.parent_name, 120);
      const parentPhone = clean(b.parent_phone, 25);
      const address = clean(b.address, 400);
      const pathway = clean(b.pathway, 60) || 'Reguler';
      // Pertanyaan "Tahu sekolah ini dari mana?" — disimpan untuk grafik sumber
      // di panel admin. Opsional; jawaban "Lainnya" boleh memuat isian bebas.
      const sourceInfo = clean(b.source_info, 120) || null;
      if (!fullName || !birthPlace || !birthDate || !schoolOrigin || !parentName || !address) return fail(res, 400, 'Lengkapi seluruh data wajib.');
      if (!/^[0-9]{10}$/.test(nisn || '')) return fail(res, 400, 'NISN harus terdiri dari 10 digit angka.');
      if (!validPhone(parentPhone)) return fail(res, 400, 'Nomor telepon wali tidak valid.');
      if (b.consent !== true) return fail(res, 400, 'Persetujuan pemrosesan data diperlukan.');
      const regNo = `${randomCode('SPMB', 4)}-${YEAR}-${randomCode('', 4)}`;
      const baseRow = {
        registration_no: regNo, full_name: fullName, nisn, gender: clean(b.gender, 20), birth_place: birthPlace, birth_date: birthDate,
        school_origin: schoolOrigin, parent_name: parentName, parent_phone: parentPhone, address, pathway, status: 'submitted',
      };
      // Migrasi v5 menambah kolom source_info; sebelum migrasi dijalankan, pendaftaran
      // tetap diterima (kolom dilewati otomatis bila belum ada).
      let reg, error;
      try {
        const ins = await supabase.from('ppdb_registrations').insert({ ...baseRow, source_info: sourceInfo }).select('id,registration_no').single();
        reg = ins.data; error = ins.error;
      } catch (e) {
        reg = null; error = e;
      }
      if (error) {
        const msg = String(error?.message || '');
        if (msg.includes('source_info')) {
          const retry = await supabase.from('ppdb_registrations').insert(baseRow).select('id,registration_no').single();
          reg = retry.data; error = retry.error;
        }
      }
      if (error) throw error;
      const docs = Array.isArray(b.documents) ? b.documents.slice(0, 8) : [];
      const rows = docs
        .filter((d) => d && typeof d.file_path === 'string' && d.file_path.startsWith('forms/'))
        .map((d) => ({ registration_id: reg.id, doc_type: clean(d.doc_type, 60) || 'Dokumen', file_path: d.file_path, file_name: clean(d.file_name, 160) || 'berkas' }));
      // Gate berkas wajib (validasi server, Master Prompt bagian 12): jenis berkas
      // wajib ditetapkan lewat Pengaturan → ppdb_required_docs (dipisah koma).
      // Kosong = tidak ada berkas yang diwajibkan sampai sekolah menetapkannya.
      const { data: reqDocsSetting } = await supabase.from('site_settings').select('value').eq('key', 'ppdb_required_docs').maybeSingle();
      const requiredDocs = String(reqDocsSetting?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (requiredDocs.length) {
        const have = new Set(rows.map((r) => r.doc_type));
        const missing = requiredDocs.filter((t) => !have.has(t));
        if (missing.length) return fail(res, 400, `Berkas wajib belum diunggah: ${missing.join(', ')}.`);
      }
      if (rows.length) await supabase.from('ppdb_documents').insert(rows);
      await notifyAdmins('ppdb', `Pendaftar SPMB baru: ${fullName}`, `${pathway} · NISN ${nisn} · wali ${parentName} (${parentPhone}). No. ${regNo}. Total berkas: ${rows.length}.`, `/admin/admissions`);
      return res.status(201).json({ ok: true, registration_no: regNo, documents: rows.length });
    }

    if (form === 'info-request') {
      const applicantName = clean(b.applicant_name, 120);
      const contact = clean(b.contact, 120);
      const needed = clean(b.information_needed, 1500);
      const purpose = clean(b.purpose, 600);
      if (!applicantName || !contact || !needed || !purpose) return fail(res, 400, 'Lengkapi seluruh data wajib.');
      const code = `${randomCode('PPID', 4)}-${YEAR}-${randomCode('', 4)}`;
      const { error } = await supabase.from('information_requests').insert({
        request_code: code, applicant_name: applicantName, contact, information_needed: needed, purpose, status: 'received',
      });
      if (error) throw error;
      await notifyAdmins('ppid', `Permohonan informasi baru (${code})`, `${applicantName} · ${contact}. Perlu ditindak di bagian Permohonan Informasi (PPID).`, `/admin/services/info-requests`);
      return res.status(201).json({ ok: true, request_code: code });
    }

    if (form === 'ppdb-document') {
      // Attach a document to an existing registration. Identity is proven with
      // registration number + birth date (same pair used for status tracking).
      const regNo = clean(b.registration_no, 40)?.toUpperCase();
      const birth = clean(b.birth_date, 20);
      const filePath = clean(b.file_path, 200);
      if (!regNo || !birth) return fail(res, 400, 'Nomor pendaftaran dan tanggal lahir wajib diisi.');
      if (!filePath || !filePath.startsWith('forms/')) return fail(res, 400, 'Berkas belum diunggah atau path tidak valid.');
      const { data: reg } = await supabase.from('ppdb_registrations').select('id,birth_date').eq('registration_no', regNo).maybeSingle();
      if (!reg || reg.birth_date !== birth) return fail(res, 404, 'Data pendaftaran tidak ditemukan. Periksa nomor pendaftaran dan tanggal lahir.');
      const { count } = await supabase.from('ppdb_documents').select('id', { count: 'exact', head: true }).eq('registration_id', reg.id);
      if ((count || 0) >= 8) return fail(res, 409, 'Batas maksimal 8 berkas per pendaftaran sudah tercapai.');
      const { error } = await supabase.from('ppdb_documents').insert({ registration_id: reg.id, doc_type: clean(b.doc_type, 60) || 'Dokumen', file_path: filePath, file_name: clean(b.file_name, 160) || 'berkas' });
      if (error) throw error;
      return res.status(201).json({ ok: true, documents: (count || 0) + 1 });
    }

    if (form === 'letter-request') {
      const applicantName = clean(b.applicant_name, 120);
      const contact = clean(b.contact, 120);
      const letterType = clean(b.letter_type, 80);
      const purpose = clean(b.purpose, 600);
      if (!applicantName || !contact || !letterType) return fail(res, 400, 'Nama, kontak, dan jenis surat wajib diisi.');
      if (purpose.length < 5) return fail(res, 400, 'Keperluan minimal 5 karakter.');
      const code = `${randomCode('SRT', 4)}-${YEAR}-${randomCode('', 4)}`;
      const { error } = await supabase.from('letter_requests').insert({ request_code: code, applicant_name: applicantName, contact, letter_type: letterType, purpose, status: 'submitted' });
      if (error) throw error;
      await notifyAdmins('letter', `Pengajuan surat baru (${code})`, `${applicantName} · ${contact} · jenis ${letterType}. Perlu ditindak di bagian Layanan Surat.`, `/admin/services/letters`);
      return res.status(201).json({ ok: true, request_code: code });
    }

    if (form === 'library-request') {
      // Peminjaman perpustakaan TANPA akun: peminjam wajib mengisi data diri
      // dulu (nama, status, kelas/kontak). Pustakawan melihat semua data di
      // panel admin lalu menerima/menolak pengajuan.
      const name = clean(b.borrower_name, 100);
      const kind = ['siswa', 'guru', 'umum'].includes(b.borrower_kind) ? b.borrower_kind : 'siswa';
      const className = kind === 'siswa' ? clean(b.borrower_class, 40) : '';
      const contact = clean(b.borrower_contact, 80);
      const bookId = parseInt(b.book_id, 10);
      const bookTitle = clean(b.book_title, 200);
      const notes = clean(b.notes, 300);
      if (!name || name.length < 2) return fail(res, 400, 'Nama peminjam wajib diisi.');
      if (kind === 'siswa' && !className) return fail(res, 400, 'Kelas wajib diisi untuk pelajar.');
      if (!contact || contact.length < 6) return fail(res, 400, 'Nomor WhatsApp atau email wajib diisi agar pustakawan dapat menghubungi Anda.');
      if (!Number.isFinite(bookId) && !bookTitle) return fail(res, 400, 'Pilih buku dari katalog atau tulis judul buku yang ingin dipinjam.');
      const row = {
        borrower_name: name,
        borrower_kind: kind,
        borrower_class: className || null,
        borrower_contact: contact,
        ...(Number.isFinite(bookId) ? { book_id: bookId } : { book_title: bookTitle }),
        status: 'pending',
        notes: notes || null,
      };
      const { error } = await supabase.from('reservations').insert(row);
      if (error) {
        if (String(error.message).includes('borrower_kind') || String(error.message).includes('book_title')) {
          // Kolom belum ada (migrasi v11 belum dijalankan): coba tanpa kolom baru.
          const { error: e2 } = await supabase.from('reservations').insert({ borrower_name: name, status: 'pending', notes: `${kind}${className ? ' ' + className : ''} · kontak ${contact} · ${bookTitle || ('buku #' + bookId)}. ${notes || ''}`.slice(0, 300) });
          if (e2) throw e2;
        } else throw error;
      }
      await notifyAdmins('library', `Pengajuan peminjaman buku dari ${name}`, `${kind}${className ? ` (${className})` : ''} · ${bookTitle || ('buku #' + bookId)} · kontak ${contact}. Perlu keputusan terima/tolak di Sirkulasi Perpustakaan.`, `/admin/library/circulation`);
      return res.status(201).json({ ok: true });
    }

    if (form === 'survey') {
      const rating = parseInt(b.rating, 10);
      const serviceType = clean(b.service_type, 80) || 'Layanan sekolah';
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) return fail(res, 400, 'Penilaian harus antara 1 sampai 5.');
      const { error } = await supabase.from('satisfaction_surveys').insert({ service_type: serviceType, ticket_code: clean(b.ticket_code, 40) || null, rating, comment: clean(b.comment, 1000) });
      if (error) throw error;
      await notifyAdmins('survey', `Ulasan baru: ${rating}/5 ${serviceType}`, clean(b.comment, 1000) || 'Tanpa komentar. Terlihat di bagian Ulasan admin.', `/admin/ulasan`);
      return res.status(201).json({ ok: true });
    }

    return fail(res, 400, 'Formulir tidak dikenal.');
  } catch (err) {
    console.error('public-forms API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
