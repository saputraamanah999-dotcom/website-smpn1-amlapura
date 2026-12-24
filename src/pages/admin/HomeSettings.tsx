/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Notice, SectionHeading, Skeleton, Textarea, Toggle, UploadButton, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { put } from '../../lib/api';

const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero (Slider Foto)', quicklinks: 'Menu Layanan Cepat', principal: 'Sambutan Kepala Sekolah', featured: 'Sorotan Berita',
  news: 'Berita Terbaru', banner_images: 'Banner Gambar', spmb_card: 'Kartu SPMB / PPDB', programs: 'Program Unggulan', extracurricular: 'Ekstrakurikuler',
  achievements: 'Prestasi', facilities: 'Fasilitas', gallery: 'Galeri Foto', videos: 'Galeri Video', library: 'Perpustakaan',
  mading: 'Mading Digital', agenda: 'Agenda Terdekat', downloads: 'Download Center', posters: 'Poster Kampanye Sekolah',
  teachers: 'Guru & Tenaga Kependidikan', partners: 'Mitra & Kerja Sama', faq: 'Pertanyaan Umum (FAQ)', contact: 'Lokasi & Kontak',
  reviews: 'Ulasan Warga Sekolah', profile: 'Profil Sekolah (opsional)', stats: 'Sekolah dalam Angka (opsional)',
};
const DEFAULT_SECTIONS: Section[] = [
  'hero', 'quicklinks', 'principal', 'featured', 'news', 'banner_images', 'spmb_card', 'why_choose', 'programs', 'school_day', 'osis',
  'extracurricular', 'achievements', 'facilities', 'gallery', 'videos', 'library', 'mading', 'agenda', 'downloads', 'posters',
  'partners', 'faq', 'reviews', 'contact',
].map((key) => ({ key, enabled: true, title: '', limit: key === 'reviews' ? 3 : 8 }));
const ICONS = ['clipboard-list', 'calendar', 'library', 'megaphone', 'download', 'message-square-warning', 'file-text', 'database', 'book-open', 'users', 'image', 'link', 'info', 'phone', 'mail', 'search', 'graduation-cap', 'trophy'];
const HERO_PRESETS = [
  { label: 'Navy klasik', a: '#0A2038', b: '#1A4A78' },
  { label: 'Laut Karangasem', a: '#06283D', b: '#13678A' },
  { label: 'Hijau sekolah', a: '#0B3B34', b: '#12655A' },
  { label: 'Indigo malam', a: '#1E1B4B', b: '#4338CA' },
  { label: 'Maroon muse', a: '#3D0C22', b: '#7A1F43' },
];

type Section = { key: string; enabled: boolean; title: string; limit: number };
type QuickLink = { label: string; desc: string; icon: string; url: string; external?: boolean };

function parse<T>(raw: string | undefined, fallback: T): T {
  try {
    return (JSON.parse(raw || '') ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export default function HomeSettings() {
  const { can } = useAuth();
  const toast = useToast();
  const allowed = can('settings.manage');
  const { data, loading, error, reload } = useFetch<any>(allowed ? '/api/admin?resource=site_settings&limit=100&sort=id&order=asc' : null);
  const rows: any[] = data?.data || [];
  const byKey = useMemo(() => Object.fromEntries(rows.map((r) => [r.key, r])), [rows]);

  const [sections, setSections] = useState<Section[]>([]);
  const [links, setLinks] = useState<QuickLink[]>([]);
  const [banner, setBanner] = useState<Record<string, string>>({});
  const [cta, setCta] = useState<Record<string, string>>({});
  const [hero, setHero] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!rows.length) return;
    const t = setTimeout(() => {
      const parsedSections = parse<Section[]>(byKey.home_sections?.value, []);
      const baseSections = parsedSections.length ? parsedSections : DEFAULT_SECTIONS;
      const withReviews = baseSections.some((s) => s.key === 'reviews')
        ? baseSections
        : [...baseSections, { key: 'reviews', enabled: true, title: 'Ulasan Warga Sekolah', limit: 3 }];
      setSections(withReviews);
      setLinks(parse<QuickLink[]>(byKey.quick_links?.value, []));
      const b: Record<string, string> = {};
      ['spmb_banner_enabled', 'spmb_banner_title', 'spmb_banner_subtitle', 'spmb_banner_year', 'spmb_banner_image', 'spmb_banner_cta_label', 'spmb_banner_cta_url'].forEach((k) => { b[k] = byKey[k]?.value ?? ''; });
      setBanner(b);
      const c: Record<string, string> = {};
      ['cta_blok_aktif', 'cta_blok_judul', 'cta_blok_deskripsi', 'cta_blok_foto', 'cta_blok_label'].forEach((k) => { c[k] = byKey[k]?.value ?? ''; });
      setCta(c);
      const h: Record<string, string> = {};
      ['hero_bg_image', 'hero_bg_opacity', 'hero_ornamen_opacity', 'hero_warna_1', 'hero_warna_2'].forEach((k) => { h[k] = byKey[k]?.value ?? ''; });
      setHero(h);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Pengaturan beranda memerlukan izin settings.manage (Administrator Website / Super Admin)." />
      </Card>
    );
  }

  const saveSetting = async (key: string, value: string, label: string) => {
    const row = byKey[key];
    if (!row) return toast.error(`Pengaturan ${key} tidak ditemukan.`);
    setSaving(key);
    try {
      await put('/api/admin', { resource: 'site_settings', id: row.id, value });
      toast.success(`${label} disimpan.`);
      reload();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(null);
    }
  };

  const updateSection = (key: string, patch: Partial<Section>) => setSections((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const updateLink = (i: number, patch: Partial<QuickLink>) => setLinks((list) => list.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-academic">CMS Beranda</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy sm:text-3xl">Beranda: Section, Layanan Cepat &amp; Banner SPMB</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">Atur bagian mana yang tampil di beranda, judulnya, jumlah kartu, menu layanan cepat, dan banner penerimaan murid baru. Bagian yang datanya kosong otomatis disembunyikan dari publik. Perubahan langsung tampil setelah disimpan.</p>
      </div>

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          {/* Latar hero: foto ATAU warna (pilihan admin) + opasitas foto/pola */}
          <Card className="p-6">
            <SectionHeading
              eyebrow="Tampilan"
              title="Latar Hero Beranda"
              description="Ganti logo/watermark di belakang hero dengan foto, lalu atur seberapa terlihat. Opasitas 0 = tidak terlihat, 100 = penuh. Perubahan langsung tampil di beranda."
            />
            {!byKey.hero_bg_image && (
              <Notice tone="warning" className="mb-4">
                Pengaturan latar hero belum ada di database. Jalankan <code className="rounded bg-white px-1">supabase/migrasi_v6.sql</code> di SQL Editor, lalu muat ulang halaman ini.
              </Notice>
            )}
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-4">
                <Field label="Foto latar hero (opsional)" hint="Kosong = watermark logo sekolah. Unggah foto 16:9 untuk hasil terbaik.">
                  <div className="flex gap-2">
                    <Input value={hero.hero_bg_image || ''} onChange={(e) => setHero((h) => ({ ...h, hero_bg_image: e.target.value }))} placeholder="https://… atau unggah foto" />
                    <UploadButton folder="hero" aspect={16 / 9} onUploaded={(url) => setHero((h) => ({ ...h, hero_bg_image: url }))} label="Unggah" />
                  </div>
                  {hero.hero_bg_image && (
                    <div className="mt-2 flex items-center gap-2">
                      <img src={hero.hero_bg_image} alt="Pratinjau latar hero" className="h-16 w-28 rounded-xl border border-line object-cover" />
                      <Button variant="outline" size="sm" onClick={() => setHero((h) => ({ ...h, hero_bg_image: '' }))}>Hapus foto</Button>
                    </div>
                  )}
                </Field>
                <Field label={`Opasitas foto/logo: ${hero.hero_bg_opacity || 0}%`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Number(hero.hero_bg_opacity || 0)}
                    onChange={(e) => setHero((h) => ({ ...h, hero_bg_opacity: e.target.value }))}
                    aria-label="Opasitas latar hero"
                    className="w-full accent-[#1F6FB2]"
                  />
                  <div className="mt-1 flex justify-between text-[10.5px] text-muted"><span>0 (tidak terlihat)</span><span>100 (penuh)</span></div>
                </Field>
                <Field label={`Opasitas pola halus: ${hero.hero_ornamen_opacity || 0}%`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Number(hero.hero_ornamen_opacity || 0)}
                    onChange={(e) => setHero((h) => ({ ...h, hero_ornamen_opacity: e.target.value }))}
                    aria-label="Opasitas pola halus"
                    className="w-full accent-[#1F6FB2]"
                  />
                  <div className="mt-1 flex justify-between text-[10.5px] text-muted"><span>0 (polos)</span><span>100 (penuh)</span></div>
                </Field>
                <Field label="Warna dasar hero" hint="Terlihat di belakang foto/pola dan menjadi latar utama saat foto belum diunggah. Klik kotak warna untuk memilih, atau pakai preset.">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <input type="color" value={hero.hero_warna_1 || '#0A2038'} onChange={(e) => setHero((h) => ({ ...h, hero_warna_1: e.target.value }))} aria-label="Warna utama hero" className="h-11 w-14 cursor-pointer rounded-xl border border-line bg-white p-1" />
                      Utama
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <input type="color" value={hero.hero_warna_2 || '#1A4A78'} onChange={(e) => setHero((h) => ({ ...h, hero_warna_2: e.target.value }))} aria-label="Warna kedua hero" className="h-11 w-14 cursor-pointer rounded-xl border border-line bg-white p-1" />
                      Kedua
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {HERO_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setHero((h) => ({ ...h, hero_warna_1: p.a, hero_warna_2: p.b }))}
                          title={`Preset: ${p.label}`}
                          aria-label={`Preset warna ${p.label}`}
                          className="h-8 w-12 rounded-lg border border-line bg-white p-0.5"
                        >
                          <span className="block h-full w-full rounded-md" style={{ background: `linear-gradient(118deg, ${p.a}, ${p.b})` }} />
                        </button>
                      ))}
                    </div>
                  </div>
                </Field>
                <Button
                  loading={saving === 'hero'}
                  onClick={async () => {
                    if (!byKey.hero_bg_image || !byKey.hero_bg_opacity || !byKey.hero_ornamen_opacity || !byKey.hero_warna_1 || !byKey.hero_warna_2) {
                      toast.error('Pengaturan latar hero belum lengkap di database. Jalankan supabase/migrasi_v8.sql terlebih dahulu.');
                      return;
                    }
                    setSaving('hero');
                    try {
                      for (const k of ['hero_bg_image', 'hero_bg_opacity', 'hero_ornamen_opacity', 'hero_warna_1', 'hero_warna_2']) {
                        const row = byKey[k];
                        if (!row) continue;
                        const v = hero[k] ?? '';
                        if ((row.value ?? '') !== v) await put('/api/admin', { resource: 'site_settings', id: row.id, value: v });
                      }
                      toast.success('Latar hero disimpan.');
                      reload();
                    } catch (e: any) {
                      toast.error(e?.message || 'Gagal menyimpan latar hero.');
                    } finally {
                      setSaving(null);
                    }
                  }}
                >
                  <Icon name="save" className="h-4 w-4" /> Simpan Latar Hero
                </Button>
              </div>
              <div className="relative min-h-[250px] overflow-hidden rounded-3xl border border-line" style={{ background: `linear-gradient(118deg, ${hero.hero_warna_1 || '#0A2038'}, ${hero.hero_warna_2 || '#1A4A78'})` }}>
                {hero.hero_bg_image ? (
                  <img src={hero.hero_bg_image} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: Number(hero.hero_bg_opacity || 0) / 100 }} />
                ) : (
                  <img src="/logo-watermark.png" alt="" className="absolute inset-0 m-auto h-full w-full object-contain p-6" style={{ opacity: Number(hero.hero_bg_opacity || 0) / 100 }} />
                )}
                <div className="hero-pattern absolute inset-0" style={{ opacity: Number(hero.hero_ornamen_opacity || 0) / 100 }} />
                <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(10,32,56,0.94)_0%,rgba(18,53,91,0.78)_46%,rgba(26,74,120,0.34)_100%)]" />
                <div className="relative p-6">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-gold">Pratinjau</p>
                  <p className="mt-2 font-display text-xl font-bold text-white">Selamat Datang di SMP Negeri 1 Amlapura</p>
                  <p className="mt-1 text-[12px] text-white/70">Latar mengikuti opasitas yang Anda atur.</p>
                </div>
              </div>
            </div>
          </Card>

          {/* SPMB banner */}
          <Card className="p-6">
            <SectionHeading eyebrow="Banner" title="Banner Penerimaan Murid Baru" description="Tampil di tengah beranda. Nonaktifkan untuk menyembunyikan tanpa menghapus." />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-2xl border border-line bg-mist/50 px-4 py-3 sm:col-span-2">
                <div><p className="text-[13.5px] font-semibold text-navy">Tampilkan banner SPMB di beranda</p><p className="text-xs text-muted">Banner tetap tampil meski SPMB belum dibuka, dengan informasi “menunggu data”.</p></div>
                <Toggle checked={banner.spmb_banner_enabled === 'true'} onChange={(v) => setBanner((b) => ({ ...b, spmb_banner_enabled: v ? 'true' : 'false' }))} label="Tampilkan banner SPMB" />
              </div>
              <Field label="Judul banner"><Input value={banner.spmb_banner_title || ''} onChange={(e) => setBanner((b) => ({ ...b, spmb_banner_title: e.target.value }))} /></Field>
              <Field label="Tahun ajaran"><Input value={banner.spmb_banner_year || ''} onChange={(e) => setBanner((b) => ({ ...b, spmb_banner_year: e.target.value }))} placeholder="2026/2027" /></Field>
              <Field label="Deskripsi" className="sm:col-span-2"><Textarea rows={2} value={banner.spmb_banner_subtitle || ''} onChange={(e) => setBanner((b) => ({ ...b, spmb_banner_subtitle: e.target.value }))} /></Field>
              <Field label="Gambar banner (opsional)" className="sm:col-span-2">
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input value={banner.spmb_banner_image || ''} onChange={(e) => setBanner((b) => ({ ...b, spmb_banner_image: e.target.value }))} placeholder="https://… atau unggah foto" />
                    <UploadButton folder="banner" aspect={16 / 9} onUploaded={(url) => setBanner((b) => ({ ...b, spmb_banner_image: url }))} label="Unggah" />
                  </div>
                  {banner.spmb_banner_image && <img src={banner.spmb_banner_image} alt="Pratinjau banner SPMB" className="h-24 w-full rounded-xl border border-line object-cover" />}
                </div>
              </Field>
              <Field label="Label tombol"><Input value={banner.spmb_banner_cta_label || ''} onChange={(e) => setBanner((b) => ({ ...b, spmb_banner_cta_label: e.target.value }))} /></Field>
              <Field label="URL tombol"><Input value={banner.spmb_banner_cta_url || ''} onChange={(e) => setBanner((b) => ({ ...b, spmb_banner_cta_url: e.target.value }))} placeholder="/spmb" /></Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                loading={saving === 'spmb_banner'}
                onClick={async () => {
                  setSaving('spmb_banner');
                  try {
                    for (const [k, v] of Object.entries(banner)) {
                      const row = byKey[k];
                      if (row && (row.value ?? '') !== v) await put('/api/admin', { resource: 'site_settings', id: row.id, value: v });
                    }
                    toast.success('Banner SPMB disimpan.');
                    reload();
                  } catch (e: any) {
                    toast.error(e?.message || 'Gagal menyimpan banner SPMB.');
                  } finally {
                    setSaving(null);
                  }
                }}
              >
                <Icon name="save" className="h-4 w-4" /> Simpan Banner SPMB
              </Button>
            </div>
          </Card>

          {/* Blok ajakan "Bingung memilih sekolah?" */}
          <Card className="p-6">
            <SectionHeading eyebrow="Ajakan" title="Blok “Bingung Memilih Sekolah?”" description="Blok ajakan pendaftaran di beranda (mengikuti referensi desain). Judul, deskripsi, foto, dan label tombol dapat diubah; foto siswa wajib berizin." />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-2xl border border-line bg-mist/50 px-4 py-3 sm:col-span-2">
                <div><p className="text-[13.5px] font-semibold text-navy">Tampilkan blok ajakan di beranda</p><p className="text-xs text-muted">Tombol utama mengarah ke halaman SPMB.</p></div>
                <Toggle checked={cta.cta_blok_aktif !== 'tidak'} onChange={(v) => setCta((b) => ({ ...b, cta_blok_aktif: v ? 'ya' : 'tidak' }))} label="Tampilkan blok ajakan" />
              </div>
              <Field label="Judul"><Input value={cta.cta_blok_judul || ''} onChange={(e) => setCta((b) => ({ ...b, cta_blok_judul: e.target.value }))} placeholder="Bingung Memilih Sekolah?" /></Field>
              <Field label="Label tombol"><Input value={cta.cta_blok_label || ''} onChange={(e) => setCta((b) => ({ ...b, cta_blok_label: e.target.value }))} placeholder="Daftar Sekarang" /></Field>
              <Field label="Deskripsi" className="sm:col-span-2"><Textarea rows={2} value={cta.cta_blok_deskripsi || ''} onChange={(e) => setCta((b) => ({ ...b, cta_blok_deskripsi: e.target.value }))} /></Field>
              <Field label="Foto siswa (opsional, wajib berizin)" className="sm:col-span-2">
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input value={cta.cta_blok_foto || ''} onChange={(e) => setCta((b) => ({ ...b, cta_blok_foto: e.target.value }))} placeholder="https://… atau unggah foto" />
                    <UploadButton folder="banner" aspect={4 / 3} onUploaded={(url) => setCta((b) => ({ ...b, cta_blok_foto: url }))} label="Unggah" />
                  </div>
                  {cta.cta_blok_foto && <img src={cta.cta_blok_foto} alt="Pratinjau foto blok ajakan" className="h-24 w-full rounded-xl border border-line object-cover" />}
                </div>
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                loading={saving === 'cta_blok'}
                onClick={async () => {
                  setSaving('cta_blok');
                  try {
                    for (const [k, v] of Object.entries(cta)) {
                      const row = byKey[k];
                      if (row && (row.value ?? '') !== v) await put('/api/admin', { resource: 'site_settings', id: row.id, value: v });
                    }
                    toast.success('Blok ajakan disimpan.');
                    reload();
                  } catch (e: any) {
                    toast.error(e?.message || 'Gagal menyimpan blok ajakan.');
                  } finally {
                    setSaving(null);
                  }
                }}
              >
                <Icon name="save" className="h-4 w-4" /> Simpan Blok Ajakan
              </Button>
            </div>
          </Card>

          {/* Sections */}
          <Card className="p-6">
            <SectionHeading eyebrow="Urutan & Visibilitas" title="Section Beranda" description="Aktifkan/nonaktifkan tiap bagian, ubah judul, dan batasi jumlah kartu. Urutan section mengikuti susunan beranda." />
            <div className="space-y-2.5">
              {sections.map((s) => (
                <div key={s.key} className={cn('grid gap-3 rounded-2xl border p-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_96px_auto] sm:items-center', s.enabled ? 'border-line bg-white' : 'border-line bg-mist/60')}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Toggle checked={!!s.enabled} onChange={(v) => updateSection(s.key, { enabled: v })} label={`Tampilkan ${SECTION_LABELS[s.key] || s.key}`} />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-navy">{SECTION_LABELS[s.key] || s.key}</p>
                      <code className="text-[10.5px] text-muted">{s.key}</code>
                    </div>
                  </div>
                  <Input value={s.title || ''} onChange={(e) => updateSection(s.key, { title: e.target.value })} placeholder="Judul section (opsional)" aria-label={`Judul section ${s.key}`} disabled={!s.enabled} />
                  <Input type="number" min={0} value={s.limit ?? 0} onChange={(e) => updateSection(s.key, { limit: Number(e.target.value) || 0 })} aria-label={`Jumlah kartu ${s.key}`} disabled={!s.enabled} />
                  <Badge tone={s.enabled ? 'green' : 'slate'} dot>{s.enabled ? 'Tampil' : 'Sembunyi'}</Badge>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">Kolom tengah = judul section, kolom kanan = jumlah kartu (0 = default).</p>
              <Button loading={saving === 'home_sections'} onClick={() => saveSetting('home_sections', JSON.stringify(sections), 'Section beranda')}><Icon name="save" className="h-4 w-4" /> Simpan Section Beranda</Button>
            </div>
          </Card>

          {/* Quick links */}
          <Card className="p-6">
            <SectionHeading eyebrow="Layanan Cepat" title="Menu Layanan Cepat" description="Hingga 8 tombol layanan cepat di bawah hero (SPMB, Kalender, Perpustakaan, Pengumuman, Download, Pengaduan, Rapor, Dapodik, dst.)." />
            <div className="space-y-3">
              {links.map((l, i) => (
                <div key={i} className="grid gap-2.5 rounded-2xl border border-line bg-mist/40 p-3 sm:grid-cols-[1fr_1.2fr_150px_1.2fr_auto_auto] sm:items-center">
                  <Input value={l.label} onChange={(e) => updateLink(i, { label: e.target.value })} placeholder="Label" aria-label={`Label tautan ${i + 1}`} />
                  <Input value={l.desc} onChange={(e) => updateLink(i, { desc: e.target.value })} placeholder="Keterangan singkat" aria-label={`Keterangan tautan ${i + 1}`} />
                  <select value={l.icon} onChange={(e) => updateLink(i, { icon: e.target.value })} aria-label={`Ikon tautan ${i + 1}`} className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink">
                    {ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
                  </select>
                  <Input value={l.url} onChange={(e) => updateLink(i, { url: e.target.value, external: /^https?:\/\//.test(e.target.value) })} placeholder="/spmb atau https://…" aria-label={`URL tautan ${i + 1}`} />
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600"><input type="checkbox" checked={!!l.external} onChange={(e) => updateLink(i, { external: e.target.checked })} className="h-4 w-4 accent-[#24558A]" /> Eksternal</label>
                  <button type="button" onClick={() => setLinks((list) => list.filter((_, j) => j !== i))} aria-label={`Hapus tautan ${i + 1}`} className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-danger"><Icon name="trash" className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <Button variant="outline" size="sm" onClick={() => setLinks((list) => (list.length >= 8 ? list : [...list, { label: 'Layanan Baru', desc: '', icon: 'layers', url: '/' }]))} disabled={links.length >= 8}><Icon name="plus" className="h-4 w-4" /> Tambah Tautan ({links.length}/8)</Button>
              <Button loading={saving === 'quick_links'} onClick={() => saveSetting('quick_links', JSON.stringify(links.slice(0, 8)), 'Menu layanan cepat')}><Icon name="save" className="h-4 w-4" /> Simpan Layanan Cepat</Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
