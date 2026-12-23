import { useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Card, EmptyState, Input, SectionHeading, cn } from '../../components/ui';
import { TOUR_KEY } from '../../components/AdminTour';

type Step = { n: number; title: string; text: string[]; image?: string; to?: string };
type Section = { key: string; title: string; icon: string; steps: Step[] };

const SECTIONS: Section[] = [
  {
    key: 'mulai', title: 'Mulai & navigasi', icon: 'dashboard',
    steps: [
      { n: 1, title: 'Buka Admin Control Center', text: ['Masuk dengan akun yang dibuat admin sekolah (tanpa login Google).', 'Setelah masuk, Anda langsung berada di Dashboard yang merangkum trafik, konten, dan antrean pekerjaan.'], image: '/guide/dashboard.jpg', to: '/admin' },
      { n: 2, title: 'Gunakan sidebar dan pencarian menu', text: ['Pilih modul di sidebar kiri. Di ponsel, sidebar dibuka lewat tombol garis tiga.', 'Tekan tombol pencarian (atau Ctrl + K) untuk melompat cepat ke menu.'], image: '/guide/dashboard.jpg' },
      { n: 3, title: 'Tombol “?” dan tur pengguna baru', text: ['Tombol “?” di kanan bawah membuka halaman Panduan ini dari halaman mana pun.', 'Tur pengguna baru muncul otomatis saat pertama kali masuk; Anda dapat mengulanginya dengan tombol di bawah.'], image: '/guide/tour.jpg' },
    ],
  },
  {
    key: 'beranda', title: 'Mengatur beranda', icon: 'home',
    steps: [
      { n: 1, title: 'Buka Konten → Beranda (Section & Banner)', text: ['Aktifkan atau nonaktifkan tiap bagian beranda dengan sakelar “Tampil/Sembunyi”.', 'Ubah judul bagian dan jumlah kartu, lalu tekan “Simpan Section Beranda”. Perubahan langsung tampil di situs.'], image: '/guide/home-settings.jpg', to: '/admin/cms/home' },
      { n: 2, title: 'Atur menu Layanan Cepat', text: ['Delapan tombol layanan cepat (SPMB, Kalender, Perpustakaan, dst.) dapat diubah label, ikon, dan tautannya.', 'Tautan eksternal (mis. Dapodik) ditandai centang “Eksternal”.'], image: '/guide/home-settings.jpg' },
      { n: 3, title: 'Atur banner SPMB', text: ['Isi judul, deskripsi, tahun ajaran, gambar, dan tombol.', 'Gambar banner tampil utuh selebar layar di atas kartu SPMB — tidak lagi menjadi latar di belakang teks.'], image: '/guide/home-settings.jpg' },
      { n: 4, title: 'Kelola Slider Beranda', text: ['Tambah, ubah, urutkan, dan terbitkan slide hero (judul, subjudul, foto 16:9, tombol).', 'Tanpa foto, slide memakai latar biru dengan ornamen candi bentar.'], image: '/guide/hero-slides.jpg', to: '/admin/cms/hero-slides' },
    ],
  },
  {
    key: 'konten', title: 'Berita, pengumuman, banner & popup', icon: 'newspaper',
    steps: [
      { n: 1, title: 'Tulis berita', text: ['Buka Konten → Berita, tekan “Tambah”.', 'Gunakan toolbar editor untuk judul bagian, tebal, daftar, tautan, tabel, dan gambar.', 'Alur status: Draf → Menunggu Review → Disetujui → Terbit/Terjadwal → Arsip.'], image: '/guide/news.jpg', to: '/admin/cms/news' },
      { n: 2, title: 'Buat popup, banner atas, ticker, alert, atau kartu', text: ['Buka Konten → Banner & Popup.', 'Pilih jenis tampilan, isi judul dan isi, atur target perangkat, target halaman, frekuensi, dan jadwal tayang.', 'Gunakan tombol “Pratinjau” untuk melihat tampilan ponsel 375 px dan desktop.'], image: '/guide/banners.jpg', to: '/admin/cms/banners' },
      { n: 3, title: 'Banner gambar lebar', text: ['Pada Banner & Popup, pilih jenis “Banner Gambar Lebar” dan unggah gambar.', 'Banner tampil utuh selebar layar di beranda (bukan latar di belakang teks) dan bisa lebih dari satu.'], image: '/guide/banners.jpg', to: '/admin/cms/banners' },
    ],
  },
  {
    key: 'osis', title: 'OSIS (tanpa voting)', icon: 'flag',
    steps: [
      { n: 1, title: 'Tambahkan calon Ketua OSIS', text: ['Buka Konten → Calon Ketua OSIS. Isi nama, kelas, nomor urut, foto, visi, dan misi.', 'Aktifkan “Terbitkan” agar kartu poster calon tampil di beranda dan halaman /osis.'], image: '/guide/osis.jpg', to: '/admin/cms/osis-candidates' },
      { n: 2, title: 'Tetapkan sebagai Ketua OSIS', text: ['Buka menu OSIS, tekan “Tetapkan sebagai Ketua OSIS” pada calon terpilih.', 'Tampilan calon otomatis diganti profil resmi Ketua OSIS. Data calon tetap tersimpan dan dapat diubah.', 'Tekan “Batalkan penetapan” untuk kembali menampilkan kartu calon.'], image: '/guide/osis.jpg', to: '/admin/osis' },
      { n: 3, title: 'Lengkapi wakil dan pengurus', text: ['Buka Konten → Pengurus OSIS untuk menambah wakil ketua, sekretaris, bendahara, dan pengurus lain.'], image: '/guide/osis.jpg', to: '/admin/cms/osis-officials' },
    ],
  },
  {
    key: 'spmb', title: 'SPMB / PPDB', icon: 'clipboard-list',
    steps: [
      { n: 1, title: 'Buka pendaftaran', text: ['Buka Pengaturan → SPMB/PPDB lalu ubah “SPMB/PPDB dibuka” menjadi aktif setelah jadwal resmi ditetapkan.', 'Isi jadwal, persyaratan, kuota, batas akhir (untuk hitung mundur), brosur, dan WhatsApp panitia di Pengaturan.'], image: '/guide/ppdb.jpg', to: '/admin/settings' },
      { n: 2, title: 'Verifikasi pendaftar', text: ['Buka Layanan → SPMB / PPDB. Klik “Buka” pada pendaftar untuk melihat data dan berkas.', 'Berkas hanya dapat dibuka petugas melalui tautan sementara (signed URL 120 detik).', 'Ubah status: review, perlu perbaikan, diterima, ditolak, atau cadangan. Tulis catatan untuk pendaftar.'], image: '/guide/ppdb.jpg', to: '/admin/admissions' },
      { n: 3, title: 'Ekspor data', text: ['Tekan “Ekspor Excel/CSV” untuk mengunduh data pendaftar sesuai filter. Simpan berkas di tempat aman.'], image: '/guide/ppdb.jpg', to: '/admin/admissions' },
    ],
  },
  {
    key: 'lain', title: 'Pengguna, backup & keamanan', icon: 'shield-check',
    steps: [
      { n: 1, title: 'Kelola akun dan peran', text: ['Buka Sistem → Pengguna untuk membuat akun (email + kata sandi), mengatur peran, menonaktifkan, dan mereset kata sandi.', 'Peran dan izin diatur di Sistem → Role & Permission (default-deny).'], image: '/guide/users.jpg', to: '/admin/users' },
      { n: 2, title: 'Backup & ekspor', text: ['Buka Sistem → Backup untuk melihat jumlah data dan mengunduh CSV tiap modul.', 'Backup database & storage mengikuti paket Supabase sekolah — lihat docs/BACKUP_RESTORE.md.'], image: '/guide/backup.jpg', to: '/admin/backup' },
      { n: 3, title: 'Riwayat aktivitas', text: ['Semua tindakan penting (buat, ubah, hapus, terbitkan, impor, login) tercatat di Sistem → Audit Log.'], image: '/guide/backup.jpg', to: '/admin/audit' },
    ],
  },
];

export default function Guide() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string>('mulai');
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return SECTIONS;
    return SECTIONS.map((s) => ({ ...s, steps: s.steps.filter((st) => `${s.title} ${st.title} ${st.text.join(' ')}`.toLowerCase().includes(term)) })).filter((s) => s.steps.length);
  }, [q]);

  const startTour = () => {
    try { localStorage.removeItem(TOUR_KEY); } catch { /* ignore */ }
    window.dispatchEvent(new Event('smpn1:tour'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-academic">Bantuan</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-navy">Panduan Admin Control Center</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-muted">Langkah bernomor berbahasa sederhana, lengkap dengan gambar. Cari topik yang Anda butuhkan atau ulangi tur pengguna baru.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={startTour}><Icon name="play" className="h-4 w-4" /> Mulai tur pengguna baru</Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari panduan… (mis. popup, SPMB, OSIS, backup)" className="pl-10" aria-label="Cari panduan" />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon="help-circle" title="Tidak ada panduan yang cocok" description="Coba kata kunci lain, misalnya “berita”, “banner”, “pengguna”, atau “SPMB”." />
      ) : (
        <div className="space-y-4">
          {filtered.map((sec) => {
            const isOpen = q.trim() ? true : open === sec.key;
            return (
              <Card key={sec.key} className="overflow-hidden">
                <button type="button" onClick={() => setOpen(isOpen && !q.trim() ? '' : sec.key)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-tint/60">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-softblue text-academic"><Icon name={sec.icon} className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[19px] font-bold text-navy">{sec.title}</span>
                    <span className="block text-[13px] text-muted">{sec.steps.length} langkah</span>
                  </span>
                  <Icon name="chevron-down" className={cn('h-5 w-5 shrink-0 text-slate-400 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="space-y-5 border-t border-line px-5 py-5">
                    {sec.steps.map((st) => (
                      <div key={st.n} className="grid gap-4 sm:grid-cols-[1fr_260px] sm:items-start">
                        <div className="flex gap-4">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy font-display text-[15px] font-bold text-gold">{st.n}</span>
                          <div className="min-w-0">
                            <h3 className="text-[17px] font-bold text-navy">{st.title}</h3>
                            <ul className="mt-1.5 space-y-1.5">
                              {st.text.map((line, i) => <li key={i} className="text-[15px] leading-relaxed text-slate-600">{line}</li>)}
                            </ul>
                            {st.to && <a href={st.to} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-[14px] font-semibold text-academic hover:underline">Buka halaman ini <Icon name="arrow-right" className="h-4 w-4" /></a>}
                          </div>
                        </div>
                        {st.image && !broken[st.image] && (
                          <img src={st.image} alt={`Tangkapan layar: ${st.title}`} className="w-full rounded-2xl border border-line shadow-[var(--shadow-card)]" loading="lazy" onError={() => setBroken((b) => ({ ...b, [st.image as string]: true }))} />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
