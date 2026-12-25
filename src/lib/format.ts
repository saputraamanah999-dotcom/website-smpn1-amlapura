const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function fmtDate(value?: string | null, withTime = false) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fmtDateShort(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function fmtDay(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return DAYS[d.getDay()];
}

export function fmtDateTimeLocal(value?: string | null) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function timeAgo(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return '—';
  const diff = Date.now() - d;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return fmtDate(value);
}

export function fmtBytes(n?: number | null) {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function fmtNumber(n?: number | null) {
  return new Intl.NumberFormat('id-ID').format(n || 0);
}

export function stripHtml(html?: string | null, max = 180) {
  const s = String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function initials(name?: string | null) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase();
}

export function readingTime(html?: string | null) {
  const words = stripHtml(html, 100000).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export const STATUS_LABELS: Record<string, string> = {
  draft: 'Draf', review: 'Menunggu Review', approved: 'Disetujui', scheduled: 'Terjadwal', published: 'Terbit', archived: 'Arsip',
  received: 'Diterima', in_progress: 'Diproses', waiting_info: 'Menunggu Informasi', resolved: 'Selesai', closed: 'Ditutup', rejected: 'Ditolak',
  pending: 'Menunggu', revision: 'Perlu Revisi', ready: 'Siap Diambil', fulfilled: 'Terpenuhi', cancelled: 'Dibatalkan',
  borrowed: 'Dipinjam', returned: 'Dikembalikan', overdue: 'Terlambat', new: 'Baru', read: 'Dibaca', replied: 'Dibalas',
  submitted: 'Terkirim', needs_correction: 'Perlu Perbaikan', accepted: 'Diterima', waitlisted: 'Cadangan', graded: 'Dinilai',
  active: 'Aktif', inactive: 'Nonaktif', live: 'Langsung', ended: 'Selesai',
  hadir: 'Hadir', izin: 'Izin', sakit: 'Sakit', alpa: 'Alpa', terlambat: 'Terlambat',
  lost: 'Hilang', found: 'Ditemukan', claimed: 'Sudah diklaim',
};

export function statusLabel(s?: string | null) {
  if (!s) return '—';
  return STATUS_LABELS[s] || s;
}

export function statusTone(s?: string | null): 'green' | 'amber' | 'red' | 'blue' | 'slate' | 'gold' {
  switch (s) {
    case 'published': case 'approved': case 'resolved': case 'accepted': case 'returned': case 'graded': case 'active': case 'ready': case 'fulfilled': case 'live': case 'replied': case 'hadir':
      return 'green';
    case 'review': case 'pending': case 'waiting_info': case 'in_progress': case 'submitted': case 'needs_correction': case 'waitlisted': case 'borrowed': case 'new': case 'scheduled': case 'revision': case 'izin': case 'sakit': case 'terlambat':
      return 'amber';
    case 'rejected': case 'closed': case 'overdue': case 'alpa': case 'inactive':
      return 'red';
    case 'draft': case 'archived': case 'cancelled': case 'ended':
      return 'slate';
    default:
      return 'blue';
  }
}

/** ID video YouTube dari berbagai bentuk tautan (watch, embed, shorts, youtu.be). */
export function youtubeId(url?: string | null): string | null {
  const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** Poster kartu video: thumbnail admin → thumbnail otomatis YouTube → null (gradien). */
export function videoPoster(v?: { thumbnail_url?: string | null; url?: string | null } | null): string | null {
  if (!v) return null;
  if (v.thumbnail_url) return v.thumbnail_url;
  const yt = youtubeId(v.url);
  return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null;
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(';'), ...rows.map((r) => headers.map((h) => esc(r[h])).join(';'))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function buildIcs(events: { title: string; start: string; end?: string | null; location?: string | null; description?: string | null }[], calendarName = 'Agenda Sekolah') {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SMPN 1 Amlapura//Agenda//ID', `X-WR-CALNAME:${calendarName}`];
  for (const e of events) {
    const start = new Date(e.start);
    const end = e.end ? new Date(e.end) : new Date(start.getTime() + 3600000);
    lines.push('BEGIN:VEVENT', `UID:${start.getTime()}-${Math.random().toString(36).slice(2)}@smpn1amlapura`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`, `SUMMARY:${String(e.title).replace(/[\n,;]/g, ' ')}`, `LOCATION:${String(e.location || '').replace(/[\n,;]/g, ' ')}`, `DESCRIPTION:${stripHtml(e.description, 300).replace(/[\n,;]/g, ' ')}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
