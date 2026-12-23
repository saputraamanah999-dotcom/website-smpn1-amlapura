import { useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, SectionHeading, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { get, qs } from '../../lib/api';
import { downloadCsv } from '../../lib/format';

const MODULES: { resource: string; label: string; perm: string }[] = [
  { resource: 'news', label: 'Berita', perm: 'news.manage' },
  { resource: 'pages', label: 'Halaman', perm: 'pages.manage' },
  { resource: 'announcements', label: 'Pengumuman', perm: 'announcements.manage' },
  { resource: 'agendas', label: 'Agenda', perm: 'agendas.manage' },
  { resource: 'galleries', label: 'Galeri', perm: 'galleries.manage' },
  { resource: 'media_files', label: 'Media', perm: 'media.manage' },
  { resource: 'teachers', label: 'Guru & Tendik', perm: 'profile.manage' },
  { resource: 'books', label: 'Buku', perm: 'library.manage' },
  { resource: 'loans', label: 'Peminjaman', perm: 'library.manage' },
  { resource: 'students', label: 'Data Siswa', perm: 'academics.manage' },
  { resource: 'ppdb_registrations', label: 'Pendaftar SPMB', perm: 'admissions.manage' },
  { resource: 'complaints', label: 'Pengaduan', perm: 'services_queue.manage' },
  { resource: 'audit_logs', label: 'Audit Log', perm: 'audit.view' },
];

export default function BackupAdmin() {
  const { can } = useAuth();
  const toast = useToast();
  const allowed = can('settings.manage');
  const [busy, setBusy] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const allowedModules = MODULES.filter((m) => can(m.perm));
  const counts = useFetch<any>(null);

  // Load row counts for every module the user may read.
  useFetch<any>(null);
  const [map, setMap] = useState<Record<string, number | null>>({});
  if (allowed && Object.keys(map).length === 0 && allowedModules.length) {
    Promise.all(allowedModules.map(async (m) => {
      try {
        const res = await get<any>(`/api/admin${qs({ resource: m.resource, limit: 1 })}`);
        return [m.resource, res.count as number] as const;
      } catch {
        return [m.resource, null] as const;
      }
    })).then((pairs) => setMap(Object.fromEntries(pairs)));
  }

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Halaman Backup memerlukan izin settings.manage." />
      </Card>
    );
  }

  const exportCsv = async (m: { resource: string; label: string }) => {
    setBusy(m.resource);
    try {
      const res = await get<any>(`/api/admin${qs({ resource: m.resource, limit: 100, page: 1 })}`);
      const rows: any[] = res.data || [];
      if (!rows.length) return toast.info('Tidak ada data untuk diekspor.');
      const clean = rows.map((r) => {
        const o: Record<string, unknown> = {};
        Object.entries(r).forEach(([k, v]) => { o[k] = v && typeof v === 'object' ? JSON.stringify(v) : v; });
        return o;
      });
      downloadCsv(`${m.resource}-${new Date().toISOString().slice(0, 10)}.csv`, clean);
      toast.success(`${m.label}: ${rows.length} baris diekspor (maks. 100 baris per berkas).`);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor data.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[13px] font-semibold text-academic">Sistem</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-navy">Backup &amp; Ekspor Data</h1>
        <p className="mt-1 max-w-3xl text-[15px] text-muted">Unduh salinan data tiap modul dalam format CSV (dapat dibuka di Excel). Backup penuh database dan storage mengikuti paket Supabase sekolah — prosedurnya ada di <code className="rounded bg-mist px-1.5 py-0.5 text-[13px]">docs/BACKUP_RESTORE.md</code>.</p>
      </div>

      <Card className="p-6">
        <SectionHeading eyebrow="Langkah" title="Cara Backup &amp; Pemulihan" description="Lakukan backup berkala dan uji pemulihan, jangan hanya mengandalkan jadwal." />
        <ol className="grid gap-3 sm:grid-cols-2">
          {[
            'Buka Supabase Dashboard → Database → Backups untuk mengunduh backup harian (sesuai paket).',
            'Salin bucket storage: public-school-assets, public-news-media, public-documents, private-attachments.',
            'Gunakan tombol Ekspor CSV di bawah untuk salinan cepat data konten dan layanan.',
            'Simpan berkas backup di penyimpanan terenkripsi dengan akses terbatas (bukan di folder publik).',
            'Uji pemulihan di proyek staging: restore database, unggah ulang storage, perbarui environment Vercel, lalu uji login dan halaman utama.',
            'Catat tanggal backup, ukuran, dan hasil uji pemulihan.',
          ].map((t, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-tint px-4 py-3 text-[14.5px] leading-relaxed text-slate-700">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[12px] font-bold text-gold">{i + 1}</span> {t}
            </li>
          ))}
        </ol>
      </Card>

      <Card className="p-6">
        <SectionHeading eyebrow="Ekspor" title="Data per Modul" description="Jumlah baris dihitung langsung dari database. Ekspor dibatasi 100 baris per berkas per klik." action={<Button variant="outline" size="sm" onClick={() => { setMap({}); setTick((t) => t + 1); }}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {allowedModules.map((m) => (
            <div key={m.resource} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-navy">{m.label}</p>
                <p className="text-[13px] text-muted">{map[m.resource] === undefined || map[m.resource] === null ? '—' : `${map[m.resource]} baris`}</p>
              </div>
              <Button size="sm" variant="outline" loading={busy === m.resource} onClick={() => exportCsv(m)}><Icon name="download" className="h-4 w-4" /> CSV</Button>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[13px] text-muted"><Badge tone="gold">Catatan</Badge> Ekspor data siswa, pendaftar SPMB, pengaduan, dan audit hanya untuk petugas berwenang. Jangan bagikan berkas hasil ekspor melalui kanal publik.</p>
      </Card>
    </div>
  );
}
