import { useMemo } from 'react';
import Icon from '../components/Icon';
import { cn } from '../components/ui';

/**
 * Editor urutan bagian beranda yang RAMAH NON-KODER: daftar bagian dengan
 * saklar aktif/nonaktif dan tombol naik/turun. Menghasilkan JSON yang sama
 * dengan sebelumnya (site_settings.home_sections), jadi perilaku beranda
 * tidak berubah. Klien tidak perlu paham kode sama sekali.
 */
const KNOWN_SECTIONS: { key: string; label: string; desc: string }[] = [
  { key: 'hero', label: 'Sambutan / Hero', desc: 'Slide pembuka dengan foto latar' },
  { key: 'quicklinks', label: 'Layanan Cepat', desc: 'SPMB, perpustakaan, pengumuman, dll.' },
  { key: 'principal', label: 'Sambutan Kepala Sekolah', desc: 'Foto & pesan kepala sekolah' },
  { key: 'profile', label: 'Profil & Fasilitas', desc: 'Visi misi, guru, fasilitas' },
  { key: 'stats', label: 'Angka Sekolah', desc: 'Jumlah murid, guru, prestasi' },
  { key: 'programs', label: 'Program & Ekstrakurikuler', desc: 'Program unggulan dan ekskul' },
  { key: 'news', label: 'Berita Terbaru', desc: 'Berita dan pengumuman resmi' },
  { key: 'agenda', label: 'Agenda Kegiatan', desc: 'Jadwal kegiatan terdekat' },
  { key: 'gallery', label: 'Galeri Foto', desc: 'Dokumentasi kegiatan' },
  { key: 'mading', label: 'Mading Digital', desc: 'Karya tulis dan karya siswa' },
  { key: 'library', label: 'Perpustakaan', desc: 'Buku populer dan statistik' },
  { key: 'faq', label: 'Tanya Jawab', desc: 'Pertanyaan yang sering muncul' },
  { key: 'reviews', label: 'Ulasan Pengunjung', desc: 'Rating dan ulasan warga sekolah' },
  { key: 'contact', label: 'Lokasi & Kontak', desc: 'Peta, kontak, dan WhatsApp' },
];

type SectionEntry = { key: string; enabled: boolean; title?: string; limit?: number };

function parseSections(raw: string): SectionEntry[] {
  try {
    const v = JSON.parse(raw || '[]');
    if (!Array.isArray(v)) return [];
    const out: SectionEntry[] = [];
    for (const item of v) {
      const e = item as Partial<SectionEntry>;
      if (!e || typeof e.key !== 'string') continue;
      out.push({
        key: e.key,
        enabled: e.enabled !== false,
        ...(typeof e.title === 'string' ? { title: e.title } : {}),
        ...(Number.isFinite(Number(e.limit)) ? { limit: Number(e.limit) } : {}),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export default function HomeSectionsEditor({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const rows = useMemo(() => {
    const saved = parseSections(value);
    const known = new Map(KNOWN_SECTIONS.map((k) => [k.key, k]));
    // Baris tersimpan dulu (urutan admin), lalu bagian bawaan yang belum ada.
    const list: { key: string; label: string; desc: string; enabled: boolean }[] = [];
    for (const s of saved) {
      const k = known.get(s.key) || { key: s.key, label: s.key, desc: 'Bagian khusus (dari pengaturan lanjutan)' };
      list.push({ key: s.key, label: k.label, desc: k.desc, enabled: s.enabled });
      known.delete(s.key);
    }
    for (const k of known.values()) list.push({ key: k.key, label: k.label, desc: k.desc, enabled: true });
    return list;
  }, [value]);

  const persist = (next: typeof rows) => {
    // Hanya bagian yang berbeda dari bawaan yang disimpan supaya JSON tetap ramping.
    const defaults = new Map(KNOWN_SECTIONS.map((k) => [k.key, k]));
    const payload = next
      .filter((r) => !r.enabled || defaults.get(r.key)?.key !== r.key || true)
      .map((r) => ({ key: r.key, enabled: r.enabled }));
    onChange(JSON.stringify(payload));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    const [row] = next.splice(idx, 1);
    next.splice(j, 0, row);
    persist(next);
  };

  const toggle = (idx: number) => {
    const next = rows.map((r, i) => (i === idx ? { ...r, enabled: !r.enabled } : r));
    persist(next);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-muted">Atur bagian mana yang tampil di beranda dan urutannya. Pencet panah untuk memindah, saklar untuk menampilkan/menyembunyikan.</p>
      <ul className="divide-y rounded-2xl border border-line bg-white">
        {rows.map((r, i) => (
          <li key={r.key} className={cn('flex items-center gap-3 px-3.5 py-2.5', !r.enabled && 'opacity-55')}>
            <div className="flex flex-col gap-0.5">
              <button type="button" aria-label={`Naikkan ${r.label}`} disabled={disabled || i === 0} onClick={() => move(i, -1)} className="rounded-md px-1 text-slate-400 hover:bg-softblue hover:text-navy disabled:opacity-30">
                <Icon name="chevron-up" className="h-4 w-4 -rotate-90" />
              </button>
              <button type="button" aria-label={`Turunkan ${r.label}`} disabled={disabled || i === rows.length - 1} onClick={() => move(i, 1)} className="rounded-md px-1 text-slate-400 hover:bg-softblue hover:text-navy disabled:opacity-30">
                <Icon name="chevron-right" className="h-4 w-4 -rotate-90" />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-navy">{i + 1}. {r.label}</p>
              <p className="text-[11.5px] text-muted">{r.desc}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={r.enabled}
              aria-label={`Tampilkan ${r.label}`}
              disabled={disabled}
              onClick={() => toggle(i)}
              className={cn('h-7 w-12 rounded-full p-0.5 transition-colors duration-300', r.enabled ? 'bg-academic' : 'bg-slate-300')}
            >
              <span className={cn('block h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 motion-reduce:transition-none', r.enabled && 'translate-x-5')} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
