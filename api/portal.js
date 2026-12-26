// Role-aware school portal API (siswa, orang tua/wali, guru, tendik/staff).
// Every read is scoped to the caller's own identity; every write re-checks
// ownership/assignment server-side (never trusts client state).
import supabase from './_lib/db-client.js';
import { getAuth, can, hasRole } from './_lib/auth.js';
import { setCors, clean, sanitizeHtml, writeAudit, isSafeUrl, fail } from './_lib/http.js';
import { guard } from './_lib/guard.js';
import { sendPushToUsers } from './_lib/push.js';

const ok = (data) => Promise.resolve({ data });
const ATT_STATUS = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'];
const STAFF_VIEW = ['tendik', 'operator', 'admin', 'super_admin', 'pustakawan', 'ppid', 'kepala_sekolah', 'wakasek'];

async function studentBundle(student) {
  const cid = student.class_id;
  const [cls, schedules, assignments, submissions, attendance, grades, materials, loans, reservations, permissions, points, messages] = await Promise.all([
    cid ? supabase.from('classes').select('id,name,grade,homeroom_teacher_name').eq('id', cid).maybeSingle() : ok(null),
    cid ? supabase.from('schedules').select('*, subjects(name,code)').eq('class_id', cid).order('start_time') : ok([]),
    cid ? supabase.from('assignments').select('*, subjects(name)').eq('class_id', cid).eq('is_published', true).order('due_at', { ascending: false }).limit(30) : ok([]),
    supabase.from('submissions').select('*').eq('student_id', student.id),
    supabase.from('attendance').select('*').eq('student_id', student.id).order('date', { ascending: false }).limit(60),
    supabase.from('grades').select('*, subjects(name)').eq('student_id', student.id).order('created_at', { ascending: false }),
    cid ? supabase.from('learning_materials').select('*, subjects(name)').eq('class_id', cid).order('created_at', { ascending: false }).limit(20) : ok([]),
    student.user_id ? supabase.from('loans').select('*, books(title,author)').eq('borrower_id', student.user_id).order('created_at', { ascending: false }).limit(10) : ok([]),
    student.user_id ? supabase.from('reservations').select('*, books(title,author)').eq('borrower_id', student.user_id).order('created_at', { ascending: false }).limit(10) : ok([]),
    supabase.from('permission_requests').select('*').eq('student_id', student.id).order('created_at', { ascending: false }).limit(30),
    supabase.from('student_points').select('*').eq('student_id', student.id).order('date', { ascending: false }).limit(50),
    supabase.from('portal_messages').select('*').eq('student_id', student.id).order('created_at', { ascending: false }).limit(30),
  ]);
  return {
    student: { id: student.id, full_name: student.full_name, nis: student.nis || null, class_id: student.class_id || null },
    class: cls.data || null,
    schedules: schedules.data || [],
    assignments: assignments.data || [],
    submissions: submissions.data || [],
    attendance: attendance.data || [],
    grades: grades.data || [],
    materials: materials.data || [],
    loans: loans.data || [],
    reservations: reservations.data || [],
    permissions: permissions.data || [],
    points: points.data || [],
    messages: messages.data || [],
  };
}

async function guruClassAllowed(ctx, classId) {
  if (can(ctx, 'academics.manage')) return true;
  if (!hasRole(ctx, 'guru')) return false;
  const [c, s] = await Promise.all([
    supabase.from('classes').select('id').eq('id', classId).eq('homeroom_teacher_id', ctx.user.id).limit(1),
    supabase.from('schedules').select('id').eq('class_id', classId).eq('teacher_id', ctx.user.id).limit(1),
  ]);
  return (c.data?.length || 0) > 0 || (s.data?.length || 0) > 0;
}

async function guruBundle(ctx) {
  const [schedRes, homeroomRes, journalsRes, materialsRes, assignmentsRes, subjectsRes] = await Promise.all([
    supabase.from('schedules').select('*, subjects(name,code), classes(name)').eq('teacher_id', ctx.user.id).order('start_time'),
    supabase.from('classes').select('*').eq('homeroom_teacher_id', ctx.user.id),
    supabase.from('teaching_journals').select('*, classes(name), subjects(name)').eq('teacher_id', ctx.user.id).order('date', { ascending: false }).limit(15),
    supabase.from('learning_materials').select('*, classes(name), subjects(name)').eq('teacher_id', ctx.user.id).order('created_at', { ascending: false }).limit(15),
    supabase.from('assignments').select('*, classes(name), subjects(name)').eq('teacher_id', ctx.user.id).order('created_at', { ascending: false }).limit(25),
    supabase.from('subjects').select('*').order('name', { ascending: true }),
  ]);
  const homeroom = homeroomRes.data || [];
  const schedules = schedRes.data || [];
  const classIds = [...new Set([...homeroom.map((c) => c.id), ...schedules.map((s) => s.class_id)])];
  const [classesRes, studentsRes] = await Promise.all([
    classIds.length ? supabase.from('classes').select('*').in('id', classIds).order('name', { ascending: true }) : ok([]),
    classIds.length ? supabase.from('students').select('id,full_name,nis,class_id,status').in('class_id', classIds).order('full_name', { ascending: true }) : ok([]),
  ]);
  const assignments = assignmentsRes.data || [];
  const ids = assignments.map((a) => a.id);
  const subsRes = ids.length ? await supabase.from('submissions').select('*').in('assignment_id', ids).order('submitted_at', { ascending: false }) : ok([]);
  const studentList = studentsRes.data || [];
  const studentIds = studentList.map((s) => s.id);
  const [attRes, permRes, msgRes, gradeRes] = studentIds.length
    ? await Promise.all([
        supabase.from('attendance').select('student_id,class_id,date,status,note').in('student_id', studentIds).order('date', { ascending: false }).limit(3000),
        supabase.from('permission_requests').select('*').in('student_id', studentIds).order('created_at', { ascending: false }).limit(150),
        supabase.from('portal_messages').select('*').in('student_id', studentIds).order('created_at', { ascending: false }).limit(100),
        supabase.from('grades').select('*, subjects(name)').in('student_id', studentIds).order('created_at', { ascending: false }).limit(3000),
      ])
    : [ok([]), ok([]), ok([]), ok([])];
  return {
    attendance: attRes.data || [],
    permission_requests: permRes.data || [],
    messages: msgRes.data || [],
    grades: gradeRes.data || [],
    schedules,
    homeroom_class_ids: homeroom.map((c) => c.id),
    classes: classesRes.data || [],
    students: studentsRes.data || [],
    subjects: subjectsRes.data || [],
    journals: journalsRes.data || [],
    materials: materialsRes.data || [],
    assignments,
    submissions: subsRes.data || [],
  };
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const g = await guard(req, 'portal');
  if (g) return res.status(g.status).json({ error: g.message });
  try {
    const ctx = await getAuth(req);
    if (!ctx) return fail(res, 401, 'Silakan masuk terlebih dahulu.');
    if (!ctx.active) return fail(res, 403, 'Akun Anda dinonaktifkan.');

    if (req.method === 'GET') {
      const roles = ctx.roles;
      const now = new Date().toISOString();
      const [annRes, agendaRes, notifRes] = await Promise.all([
        supabase.from('announcements').select('id,title,body,category,priority,cta_label,cta_url,target_audience,created_at').eq('status', 'published').or(`start_date.is.null,start_date.lte.${now}`).or(`end_date.is.null,end_date.gte.${now}`).order('created_at', { ascending: false }).limit(10),
        supabase.from('agendas').select('id,title,start_at,location,category').eq('is_published', true).gte('start_at', new Date(Date.now() - 86400000).toISOString()).order('start_at', { ascending: true }).limit(5),
        supabase.from('notifications').select('*').eq('user_id', ctx.user.id).order('created_at', { ascending: false }).limit(12),
      ]);
      const audiences = new Set(['all', 'semua', '', null, ...roles]);
      const payload = {
        profile: { id: ctx.user.id, full_name: ctx.profile.full_name, email: ctx.user.email, role: ctx.profile.role },
        roles,
        permissions: ctx.permissions,
        announcements: (annRes.data || []).filter((a) => audiences.has(a.target_audience || 'all')),
        agendas: agendaRes.data || [],
        notifications: notifRes.data || [],
      };

      const isSiswa = roles.includes('siswa');
      const isOrtu = roles.includes('orang_tua');
      if (isSiswa || isOrtu) {
        let students = [];
        if (isSiswa) {
          const { data } = await supabase.from('students').select('*').eq('user_id', ctx.user.id);
          students = data || [];
        }
        if (isOrtu) {
          const { data: links } = await supabase.from('guardian_students').select('relation, students(*)').eq('guardian_user_id', ctx.user.id).eq('is_verified', true);
          for (const l of links || []) if (l.students) students.push(l.students);
        }
        const seen = new Set();
        students = students.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
        payload.children = students.map((s) => ({ id: s.id, full_name: s.full_name, class_id: s.class_id }));
        const wanted = parseInt(req.query.student_id, 10);
        const selected = students.find((s) => s.id === wanted) || students[0];
        if (selected) payload.student_data = await studentBundle(selected);
      }

      if (roles.includes('guru')) payload.guru = await guruBundle(ctx);

      if (roles.some((r) => STAFF_VIEW.includes(r))) {
        const [li, lo, fb, cp, ln, rv] = await Promise.all([
          supabase.from('incoming_letters').select('id', { count: 'exact', head: true }),
          supabase.from('outgoing_letters').select('id', { count: 'exact', head: true }),
          supabase.from('facility_bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
          supabase.from('complaints').select('id', { count: 'exact', head: true }).in('status', ['received', 'in_progress', 'waiting_info']),
          supabase.from('loans').select('id', { count: 'exact', head: true }).eq('status', 'borrowed'),
          supabase.from('reservations').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        ]);
        payload.ops = { incoming_letters: li.count || 0, outgoing_letters: lo.count || 0, pending_bookings: fb.count || 0, open_complaints: cp.count || 0, active_loans: ln.count || 0, pending_reservations: rv.count || 0 };
      }
      return res.status(200).json(payload);
    }

    if (req.method !== 'POST') return fail(res, 405, 'Metode tidak diizinkan.');
    const b = req.body || {};
    const action = b.action;

    if (action === 'attendance:save') {
      const classId = parseInt(b.class_id, 10);
      const date = clean(b.date, 10);
      const records = Array.isArray(b.records) ? b.records : [];
      if (!Number.isFinite(classId) || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return fail(res, 400, 'Kelas dan tanggal wajib valid.');
      if (!records.length) return fail(res, 400, 'Tidak ada data kehadiran.');
      if (!(await guruClassAllowed(ctx, classId))) return fail(res, 403, 'Anda tidak ditugaskan pada kelas ini.');
      const { data: validStudents } = await supabase.from('students').select('id').eq('class_id', classId);
      const validIds = new Set((validStudents || []).map((s) => s.id));
      const rows = records
        .filter((r) => validIds.has(parseInt(r.student_id, 10)) && ATT_STATUS.includes(r.status))
        .map((r) => ({ student_id: parseInt(r.student_id, 10), class_id: classId, date, status: r.status, note: clean(r.note || '', 200), recorded_by: ctx.user.email }));
      if (!rows.length) return fail(res, 400, 'Data kehadiran tidak valid.');
      await supabase.from('attendance').delete().eq('class_id', classId).eq('date', date);
      const { error } = await supabase.from('attendance').insert(rows);
      if (error) throw error;
      await writeAudit(supabase, ctx, 'attendance.save', 'attendance', `${classId}:${date}`, { count: rows.length });
      return res.status(200).json({ ok: true, saved: rows.length });
    }

    if (action === 'journal:create') {
      const classId = parseInt(b.class_id, 10);
      const subjectId = parseInt(b.subject_id, 10);
      const topic = clean(b.topic, 200);
      const date = clean(b.date, 10);
      if (!Number.isFinite(classId) || !Number.isFinite(subjectId) || !topic) return fail(res, 400, 'Kelas, mapel, dan materi wajib diisi.');
      if (!(await guruClassAllowed(ctx, classId))) return fail(res, 403, 'Anda tidak ditugaskan pada kelas ini.');
      const { data, error } = await supabase.from('teaching_journals').insert({
        teacher_id: ctx.user.id, teacher_name: ctx.profile.full_name, class_id: classId, subject_id: subjectId,
        date: date || new Date().toISOString().slice(0, 10), topic, activity: clean(b.activity || '', 1000), notes: clean(b.notes || '', 1000),
        attachment_url: isSafeUrl(b.attachment_url) ? clean(b.attachment_url, 300) : null,
      }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'journal.create', 'teaching_journals', data.id, { class_id: classId });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'material:create') {
      const classId = parseInt(b.class_id, 10);
      const subjectId = parseInt(b.subject_id, 10);
      const title = clean(b.title, 200);
      if (!title || !Number.isFinite(classId)) return fail(res, 400, 'Judul dan kelas wajib diisi.');
      if (!(await guruClassAllowed(ctx, classId))) return fail(res, 403, 'Anda tidak ditugaskan pada kelas ini.');
      const { data, error } = await supabase.from('learning_materials').insert({
        title, description: clean(b.description || '', 2000), class_id: classId, subject_id: Number.isFinite(subjectId) ? subjectId : null,
        teacher_id: ctx.user.id, teacher_name: ctx.profile.full_name,
        file_url: isSafeUrl(b.file_url) ? clean(b.file_url, 300) : null, link_url: isSafeUrl(b.link_url) ? clean(b.link_url, 300) : null,
        video_url: isSafeUrl(b.video_url) ? clean(b.video_url, 300) : null, visibility: 'class',
      }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'material.create', 'learning_materials', data.id, { class_id: classId });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'assignment:create') {
      const classId = parseInt(b.class_id, 10);
      const subjectId = parseInt(b.subject_id, 10);
      const title = clean(b.title, 200);
      if (!title || !Number.isFinite(classId)) return fail(res, 400, 'Judul dan kelas wajib diisi.');
      if (!(await guruClassAllowed(ctx, classId))) return fail(res, 403, 'Anda tidak ditugaskan pada kelas ini.');
      const { data, error } = await supabase.from('assignments').insert({
        title, description: sanitizeHtml(b.description || '', 20000), class_id: classId, subject_id: Number.isFinite(subjectId) ? subjectId : null,
        teacher_id: ctx.user.id, teacher_name: ctx.profile.full_name, due_at: b.due_at ? new Date(b.due_at).toISOString() : null,
        attachment_url: isSafeUrl(b.attachment_url) ? clean(b.attachment_url, 300) : null, max_score: parseInt(b.max_score, 10) || 100, is_published: true,
      }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'assignment.create', 'assignments', data.id, { class_id: classId });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'assignment:update') {
      const id = parseInt(b.id, 10);
      const { data: a } = await supabase.from('assignments').select('*').eq('id', id).maybeSingle();
      if (!a) return fail(res, 404, 'Tugas tidak ditemukan.');
      if (a.teacher_id !== ctx.user.id && !can(ctx, 'academics.manage')) return fail(res, 403, 'Anda bukan pembuat tugas ini.');
      const patch = {};
      if (b.title !== undefined) patch.title = clean(b.title, 200);
      if (b.description !== undefined) patch.description = sanitizeHtml(b.description, 20000);
      if (b.due_at !== undefined) patch.due_at = b.due_at ? new Date(b.due_at).toISOString() : null;
      if (b.max_score !== undefined) patch.max_score = parseInt(b.max_score, 10) || 100;
      if (b.is_published !== undefined) patch.is_published = b.is_published === true;
      const { data, error } = await supabase.from('assignments').update(patch).eq('id', id).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'assignment.update', 'assignments', id, { fields: Object.keys(patch) });
      return res.status(200).json({ ok: true, data });
    }

    if (action === 'submission:create') {
      if (!hasRole(ctx, 'siswa')) return fail(res, 403, 'Hanya akun siswa yang dapat mengumpulkan tugas.');
      const assignmentId = parseInt(b.assignment_id, 10);
      const { data: student } = await supabase.from('students').select('*').eq('user_id', ctx.user.id).limit(1).maybeSingle();
      if (!student) return fail(res, 403, 'Data siswa untuk akun ini belum ditautkan. Hubungi operator sekolah.');
      const { data: a } = await supabase.from('assignments').select('*').eq('id', assignmentId).eq('is_published', true).maybeSingle();
      if (!a) return fail(res, 404, 'Tugas tidak ditemukan.');
      if (a.class_id !== student.class_id) return fail(res, 403, 'Tugas ini bukan untuk kelas Anda.');
      const content = clean(b.content || '', 4000);
      const fileUrl = isSafeUrl(b.file_url) ? clean(b.file_url, 300) : null;
      if (!content && !fileUrl) return fail(res, 400, 'Isi jawaban atau tautan berkas wajib diisi.');
      const { data: existing } = await supabase.from('submissions').select('id,status').eq('assignment_id', assignmentId).eq('student_id', student.id).maybeSingle();
      if (existing?.status === 'graded') return fail(res, 409, 'Tugas sudah dinilai dan tidak dapat diubah.');
      let out;
      if (existing) {
        out = await supabase.from('submissions').update({ content, file_url: fileUrl, submitted_at: new Date().toISOString(), status: 'submitted' }).eq('id', existing.id).select('*').single();
      } else {
        out = await supabase.from('submissions').insert({ assignment_id: assignmentId, student_id: student.id, student_name: student.full_name, content, file_url: fileUrl, submitted_at: new Date().toISOString(), status: 'submitted' }).select('*').single();
      }
      if (out.error) throw out.error;
      await writeAudit(supabase, ctx, 'submission.create', 'submissions', out.data.id, { assignment_id: assignmentId });
      return res.status(201).json({ ok: true, data: out.data });
    }

    if (action === 'submission:grade') {
      const id = parseInt(b.id, 10);
      const { data: sub } = await supabase.from('submissions').select('*').eq('id', id).maybeSingle();
      if (!sub) return fail(res, 404, 'Pengumpulan tidak ditemukan.');
      const { data: a } = await supabase.from('assignments').select('*').eq('id', sub.assignment_id).maybeSingle();
      if (!a) return fail(res, 404, 'Tugas tidak ditemukan.');
      if (a.teacher_id !== ctx.user.id && !can(ctx, 'academics.manage')) return fail(res, 403, 'Anda bukan pengampu tugas ini.');
      const score = Number(b.score);
      if (!Number.isFinite(score) || score < 0 || score > (a.max_score || 100)) return fail(res, 400, `Nilai harus antara 0 dan ${a.max_score || 100}.`);
      const { data, error } = await supabase.from('submissions').update({ score, feedback: clean(b.feedback || '', 2000), status: 'graded', graded_by: ctx.user.email, graded_at: new Date().toISOString() }).eq('id', id).select('*').single();
      if (error) throw error;
      if (sub.student_id) {
        const { data: st } = await supabase.from('students').select('user_id').eq('id', sub.student_id).maybeSingle();
        if (st?.user_id) {
          await supabase.from('notifications').insert({ user_id: st.user_id, title: 'Tugas telah dinilai', message: `${a.title}: nilai ${score}/${a.max_score || 100}.`, type: 'grade', link: '/portal' });
          void sendPushToUsers([st.user_id], { title: 'Tugas telah dinilai', body: `${a.title}: nilai ${score}/${a.max_score || 100}.`, url: '/portal' });
        }
      }
      await writeAudit(supabase, ctx, 'submission.grade', 'submissions', id, { score });
      return res.status(200).json({ ok: true, data });
    }

    if (action === 'grade:create') {
      const studentId = parseInt(b.student_id, 10);
      const subjectId = parseInt(b.subject_id, 10);
      const score = Number(b.score);
      if (!Number.isFinite(studentId) || !Number.isFinite(subjectId) || !Number.isFinite(score)) return fail(res, 400, 'Siswa, mapel, dan nilai wajib valid.');
      if (score < 0 || score > 100) return fail(res, 400, 'Nilai harus antara 0 dan 100.');
      const { data: st } = await supabase.from('students').select('id,class_id').eq('id', studentId).maybeSingle();
      if (!st) return fail(res, 404, 'Siswa tidak ditemukan.');
      let allowed = can(ctx, 'academics.manage');
      if (!allowed && hasRole(ctx, 'guru')) {
        const [teach, homeroom] = await Promise.all([
          supabase.from('schedules').select('id').eq('teacher_id', ctx.user.id).eq('subject_id', subjectId).limit(1),
          supabase.from('classes').select('id').eq('id', st.class_id).eq('homeroom_teacher_id', ctx.user.id).limit(1),
        ]);
        allowed = (teach.data?.length || 0) > 0 || (homeroom.data?.length || 0) > 0;
      }
      if (!allowed) return fail(res, 403, 'Anda tidak mengampu mapel/kelas ini.');
      const { data, error } = await supabase.from('grades').insert({
        student_id: studentId, subject_id: subjectId, semester: clean(b.semester || '', 40), component: clean(b.component || 'Penilaian', 80),
        score, weight: Number.isFinite(Number(b.weight)) ? Number(b.weight) : 100, note: clean(b.note || '', 300), created_by: ctx.user.email,
      }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'grade.create', 'grades', data.id, { student_id: studentId, subject_id: subjectId, score });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'reservation:create') {
      const bookId = parseInt(b.book_id, 10);
      const { data: book } = await supabase.from('books').select('id,title,is_published').eq('id', bookId).maybeSingle();
      if (!book || !book.is_published) return fail(res, 404, 'Buku tidak ditemukan.');
      const { data: dup } = await supabase.from('reservations').select('id').eq('book_id', bookId).eq('borrower_id', ctx.user.id).in('status', ['pending', 'ready']).limit(1);
      if (dup?.length) return fail(res, 409, 'Anda sudah memiliki reservasi aktif untuk buku ini.');
      const { data, error } = await supabase.from('reservations').insert({ book_id: bookId, borrower_id: ctx.user.id, borrower_name: ctx.profile.full_name, status: 'pending', notes: clean(b.notes || '', 300) }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'reservation.create', 'reservations', data.id, { book_id: bookId });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'loan:create') {
      if (!can(ctx, 'library.manage')) return fail(res, 403, 'Hanya pustakawan yang dapat mencatat peminjaman.');
      const bookId = parseInt(b.book_id, 10);
      const borrowerId = clean(b.borrower_id, 60);
      if (!Number.isFinite(bookId) || !borrowerId) return fail(res, 400, 'Buku dan peminjam wajib dipilih.');
      const [{ data: book }, { data: borrower }] = await Promise.all([
        supabase.from('books').select('*').eq('id', bookId).maybeSingle(),
        supabase.from('profiles').select('id,full_name').eq('id', borrowerId).maybeSingle(),
      ]);
      if (!book) return fail(res, 404, 'Buku tidak ditemukan.');
      if (!borrower) return fail(res, 404, 'Peminjam tidak ditemukan.');
      if ((book.available_copies || 0) < 1) return fail(res, 409, 'Eksemplar tidak tersedia. Tambahkan ke antrean reservasi.');
      const due = b.due_at ? new Date(b.due_at) : new Date(Date.now() + 7 * 86400000);
      const { data, error } = await supabase.from('loans').insert({
        book_id: bookId, borrower_id: borrowerId, borrower_name: borrower.full_name, borrowed_at: new Date().toISOString(), due_at: due.toISOString(), status: 'borrowed', notes: clean(b.notes || '', 300), created_by: ctx.user.email,
      }).select('*').single();
      if (error) throw error;
      await supabase.from('books').update({ available_copies: (book.available_copies || 1) - 1 }).eq('id', bookId);
      await supabase.from('reservations').update({ status: 'fulfilled' }).eq('book_id', bookId).eq('borrower_id', borrowerId).in('status', ['pending', 'ready']);
      await supabase.from('notifications').insert({ user_id: borrowerId, title: 'Peminjaman buku dicatat', message: `${book.title} — jatuh tempo ${due.toISOString().slice(0, 10)}.`, type: 'library', link: '/portal' });
      void sendPushToUsers([borrowerId], { title: 'Peminjaman buku dicatat', body: `${book.title} — jatuh tempo ${due.toISOString().slice(0, 10)}.`, url: '/portal' });
      await writeAudit(supabase, ctx, 'loan.create', 'loans', data.id, { book_id: bookId, borrower_id: borrowerId });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'loan:return') {
      if (!can(ctx, 'library.manage')) return fail(res, 403, 'Hanya pustakawan yang dapat mencatat pengembalian.');
      const id = parseInt(b.id, 10);
      const { data: loan } = await supabase.from('loans').select('*').eq('id', id).maybeSingle();
      if (!loan) return fail(res, 404, 'Peminjaman tidak ditemukan.');
      if (loan.status === 'returned') return fail(res, 409, 'Peminjaman ini sudah dikembalikan.');
      const now = new Date().toISOString();
      await supabase.from('loans').update({ returned_at: now, status: 'returned', notes: clean(b.notes || loan.notes || '', 300) }).eq('id', id);
      const { data: book } = await supabase.from('books').select('id,title,available_copies,total_copies').eq('id', loan.book_id).maybeSingle();
      if (book) {
        const next = Math.min(book.total_copies || 9999, (book.available_copies || 0) + 1);
        await supabase.from('books').update({ available_copies: next }).eq('id', book.id);
        const { data: nextRes } = await supabase.from('reservations').select('*').eq('book_id', book.id).eq('status', 'pending').order('created_at', { ascending: true }).limit(1);
        if (nextRes?.length) {
          await supabase.from('reservations').update({ status: 'ready', notes: 'Buku tersedia — silakan ambil di perpustakaan.' }).eq('id', nextRes[0].id);
          if (nextRes[0].borrower_id) {
            await supabase.from('notifications').insert({ user_id: nextRes[0].borrower_id, title: 'Reservasi buku siap diambil', message: `${book.title} telah tersedia di perpustakaan.`, type: 'library', link: '/portal' });
            void sendPushToUsers([nextRes[0].borrower_id], { title: 'Reservasi buku siap diambil', body: `${book.title} telah tersedia di perpustakaan.`, url: '/portal' });
          }
        }
      }
      await writeAudit(supabase, ctx, 'loan.return', 'loans', id, { book_id: loan.book_id });
      return res.status(200).json({ ok: true });
    }

    if (action === 'permission:create') {
      // Siswa submits for themselves; a verified guardian submits for a linked child.
      const type = ['izin', 'sakit'].includes(b.type) ? b.type : 'izin';
      const start = clean(b.start_date, 10);
      const end = clean(b.end_date, 10) || start;
      const reason = clean(b.reason, 1000);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '')) return fail(res, 400, 'Tanggal mulai wajib diisi.');
      if (reason.length < 5) return fail(res, 400, 'Alasan minimal 5 karakter.');
      let student = null;
      if (hasRole(ctx, 'siswa')) {
        const { data } = await supabase.from('students').select('*').eq('user_id', ctx.user.id).limit(1).maybeSingle();
        student = data;
      } else if (hasRole(ctx, 'orang_tua')) {
        const sid = parseInt(b.student_id, 10);
        const { data: link } = await supabase.from('guardian_students').select('student_id, students(*)').eq('guardian_user_id', ctx.user.id).eq('is_verified', true).eq('student_id', sid).maybeSingle();
        student = link?.students || null;
      }
      if (!student) return fail(res, 403, 'Akun ini tidak terhubung ke data siswa yang dapat mengajukan izin.');
      let attachment = clean(b.attachment_path, 200);
      if (attachment && !attachment.startsWith('forms/')) attachment = null;
      const { data, error } = await supabase.from('permission_requests').insert({
        student_id: student.id, submitted_by: ctx.user.id, submitted_role: hasRole(ctx, 'orang_tua') ? 'orang_tua' : 'siswa', type, start_date: start, end_date: end, reason, attachment_path: attachment, status: 'pending',
      }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'permission.create', 'permission_requests', data.id, { student_id: student.id, type });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'permission:review') {
      const id = parseInt(b.id, 10);
      const status = ['approved', 'rejected'].includes(b.status) ? b.status : null;
      if (!status) return fail(res, 400, 'Status tidak valid.');
      const { data: req } = await supabase.from('permission_requests').select('*').eq('id', id).maybeSingle();
      if (!req) return fail(res, 404, 'Pengajuan izin tidak ditemukan.');
      const { data: st } = await supabase.from('students').select('id,user_id,class_id,full_name').eq('id', req.student_id).maybeSingle();
      if (!st) return fail(res, 404, 'Siswa tidak ditemukan.');
      let allowed = can(ctx, 'academics.manage');
      if (!allowed && hasRole(ctx, 'guru')) {
        const { data: homeroom } = await supabase.from('classes').select('id').eq('id', st.class_id).eq('homeroom_teacher_id', ctx.user.id).limit(1);
        allowed = (homeroom?.length || 0) > 0;
      }
      if (!allowed) return fail(res, 403, 'Hanya wali kelas atau admin akademik yang dapat memutuskan pengajuan izin.');
      const { data, error } = await supabase.from('permission_requests').update({ status, review_note: clean(b.review_note || '', 500), reviewed_by: ctx.profile.full_name, updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
      if (error) throw error;
      const notif = { title: `Pengajuan izin ${status === 'approved' ? 'disetujui' : 'ditolak'}`, message: `${st.full_name}: ${req.type} ${req.start_date}${req.end_date && req.end_date !== req.start_date ? ` s.d. ${req.end_date}` : ''}.${b.review_note ? ` Catatan: ${clean(b.review_note, 200)}` : ''}`, type: 'permission', link: '/portal' };
      if (st.user_id) await supabase.from('notifications').insert({ ...notif, user_id: st.user_id });
      const { data: guardians } = await supabase.from('guardian_students').select('guardian_user_id').eq('student_id', st.id).eq('is_verified', true);
      if (guardians?.length) await supabase.from('notifications').insert(guardians.map((g) => ({ ...notif, user_id: g.guardian_user_id })));
      // Push ke browser siswa & wali terkait (fire & forget, gagal diabaikan).
      try {
        const pushIds = [st.user_id, ...(guardians || []).map((g) => g.guardian_user_id)].filter(Boolean);
        void sendPushToUsers(pushIds, { title: notif.title, body: notif.message, url: '/portal' });
      } catch { /* abaikan */ }
      await writeAudit(supabase, ctx, 'permission.review', 'permission_requests', id, { status });
      return res.status(200).json({ ok: true, data });
    }

    if (action === 'message:create') {
      // Guardian (or student) sends a message to the homeroom teacher of the linked student.
      const sid = parseInt(b.student_id, 10);
      const subject = clean(b.subject, 160);
      const message = clean(b.message, 2000);
      if (!subject || message.length < 5) return fail(res, 400, 'Subjek dan pesan (minimal 5 karakter) wajib diisi.');
      let student = null;
      if (hasRole(ctx, 'orang_tua')) {
        const { data: link } = await supabase.from('guardian_students').select('student_id, students(*)').eq('guardian_user_id', ctx.user.id).eq('is_verified', true).eq('student_id', sid).maybeSingle();
        student = link?.students || null;
      } else if (hasRole(ctx, 'siswa')) {
        const { data } = await supabase.from('students').select('*').eq('user_id', ctx.user.id).eq('id', sid).maybeSingle();
        student = data;
      }
      if (!student) return fail(res, 403, 'Akun ini tidak terhubung ke siswa yang dituju.');
      const { data, error } = await supabase.from('portal_messages').insert({ student_id: student.id, sender_id: ctx.user.id, sender_name: ctx.profile.full_name, sender_role: hasRole(ctx, 'orang_tua') ? 'orang_tua' : 'siswa', subject, message }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'message.create', 'portal_messages', data.id, { student_id: student.id });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'message:read') {
      const id = parseInt(b.id, 10);
      const { data: msg } = await supabase.from('portal_messages').select('*').eq('id', id).maybeSingle();
      if (!msg) return fail(res, 404, 'Pesan tidak ditemukan.');
      const { data: st } = await supabase.from('students').select('class_id').eq('id', msg.student_id).maybeSingle();
      let allowed = can(ctx, 'academics.manage');
      if (!allowed && hasRole(ctx, 'guru') && st?.class_id) {
        const { data: homeroom } = await supabase.from('classes').select('id').eq('id', st.class_id).eq('homeroom_teacher_id', ctx.user.id).limit(1);
        allowed = (homeroom?.length || 0) > 0;
      }
      if (!allowed) return fail(res, 403, 'Hanya wali kelas yang dapat membaca pesan ini.');
      await supabase.from('portal_messages').update({ is_read: true }).eq('id', id);
      return res.status(200).json({ ok: true });
    }

    if (action === 'point:create') {
      const studentId = parseInt(b.student_id, 10);
      const title = clean(b.title, 160);
      const type = ['prestasi', 'pelanggaran'].includes(b.type) ? b.type : 'prestasi';
      const points = Math.abs(parseInt(b.points, 10) || 1);
      if (!Number.isFinite(studentId) || !title) return fail(res, 400, 'Siswa dan judul wajib diisi.');
      const { data: st } = await supabase.from('students').select('id,class_id').eq('id', studentId).maybeSingle();
      if (!st) return fail(res, 404, 'Siswa tidak ditemukan.');
      let allowed = can(ctx, 'academics.manage');
      if (!allowed && hasRole(ctx, 'guru')) {
        const { data: homeroom } = await supabase.from('classes').select('id').eq('id', st.class_id).eq('homeroom_teacher_id', ctx.user.id).limit(1);
        allowed = (homeroom?.length || 0) > 0;
      }
      if (!allowed) return fail(res, 403, 'Hanya wali kelas atau admin akademik yang dapat mencatat poin.');
      const { data, error } = await supabase.from('student_points').insert({ student_id: studentId, type, title, points, date: clean(b.date, 10) || new Date().toISOString().slice(0, 10), note: clean(b.note || '', 500), recorded_by: ctx.profile.full_name }).select('*').single();
      if (error) throw error;
      await writeAudit(supabase, ctx, 'point.create', 'student_points', data.id, { student_id: studentId, type, points });
      return res.status(201).json({ ok: true, data });
    }

    if (action === 'loan:remind') {
      if (!can(ctx, 'library.manage')) return fail(res, 403, 'Hanya pustakawan yang dapat mengirim pengingat.');
      const now = new Date();
      const soon = new Date(now.getTime() + 2 * 86400000).toISOString();
      const { data: loans } = await supabase.from('loans').select('*, books(title)').eq('status', 'borrowed').lte('due_at', soon).limit(200);
      let sent = 0;
      for (const l of loans || []) {
        if (!l.borrower_id) continue;
        const overdue = new Date(l.due_at) < now;
        await supabase.from('notifications').insert({ user_id: l.borrower_id, title: overdue ? 'Buku perpustakaan terlambat dikembalikan' : 'Pengingat jatuh tempo buku', message: `${l.books?.title || 'Buku'}: ${overdue ? 'sudah melewati' : 'akan jatuh tempo pada'} ${new Date(l.due_at).toISOString().slice(0, 10)}. Mohon kembalikan ke perpustakaan.`, type: 'library', link: '/portal' });
        void sendPushToUsers([l.borrower_id], { title: overdue ? 'Buku perpustakaan terlambat dikembalikan' : 'Pengingat jatuh tempo buku', body: `${l.books?.title || 'Buku'} — mohon kembalikan ke perpustakaan.`, url: '/portal' });
        sent++;
      }
      await writeAudit(supabase, ctx, 'loan.remind', 'loans', null, { sent });
      return res.status(200).json({ ok: true, sent });
    }

    return fail(res, 400, 'Aksi tidak dikenal.');
  } catch (err) {
    console.error('portal API error:', err);
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
