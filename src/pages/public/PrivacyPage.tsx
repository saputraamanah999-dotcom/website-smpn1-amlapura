/* eslint-disable @typescript-eslint/no-explicit-any */
import Seo from '../../components/Seo';
import { PageHero } from '../../components/ui';
import { LinkButton } from '../../components/ui';

/**
 * Kebijakan Privasi resmi situs SMP Negeri 1 Amlapura.
 * Disusun mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi
 * (UU PDP) dan praktik terbaik situs sekolah negeri di Indonesia.
 */
export default function PrivacyPage() {
  const lastUpdated = '26 Desember 2026';
  const sections: { title: string; body: string[]; list?: string[] }[] = [
    {
      title: '1. Pendahuluan',
      body: [
        'SMP Negeri 1 Amlapura ("sekolah") menghargai privasi setiap pengunjung situs ini, baik peserta didik, orang tua/wali, calon peserta didik, alumni, maupun masyarakat umum. Kebijakan ini menjelaskan data apa yang kami kumpulkan melalui smpn1amlapura.my.id, untuk apa data itu digunakan, bagaimana kami melindunginya, serta hak yang Anda miliki atas data Anda.',
        'Dengan menggunakan situs ini dan mengirimkan data melalui formulir apa pun di dalamnya, Anda dianggap telah membaca dan menyetujui kebijakan ini. Kebijakan ini disusun mengacu pada Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).',
      ],
    },
    {
      title: '2. Data yang Kami Kumpulkan',
      body: ['Situs ini hanya mengumpulkan data yang Anda isi sendiri pada formulir, ditambah data teknis baku yang dicatat server. Kami tidak membeli data dari pihak ketiga.'],
      list: [
        'Formulir SPMB/PPDB: nama lengkap, NISN, jenis kelamin, tempat dan tanggal lahir, sekolah asal, nama dan telepon orang tua/wali, alamat, jalur pendaftaran, serta berkas pendukung yang Anda unggah (akta, kartu keluarga, ijazah/skl, KTP wali, pas foto).',
        'Formulir kontak, pengaduan, dan buku tamu: nama, kontak (telepon/email), organisasi, dan isi pesan. Pengaduan dapat dikirim secara anonim bila Anda memilih mode anonim.',
        'Peminjaman perpustakaan: nama, status (siswa/guru/umum), kelas atau kontak, dan judul buku yang diajukan.',
        'Permohonan layanan dan surat: nama, kontak, jenis layanan/surat, dan keperluan.',
        'Ulasan dan komentar berita: nama, kelas/peran (khusus komentar), rating, dan isi ulasan. Komentar tampil setelah dimoderasi.',
        'Data teknis: alamat IP yang di-hash (tidak dapat dibalik menjadi IP asli), jenis peramban, halaman yang dilihat, dan waktu kunjungan — semata untuk statistik situs dan perlindungan dari penyalahgunaan (rate limit).',
      ],
    },
    {
      title: '3. Cara Kami Menggunakan Data',
      body: ['Data yang terkumpul digunakan terbatas untuk tujuan berikut:'],
      list: [
        'Memproses pendaftaran SPMB/PPDB: verifikasi berkas, menetapkan status seleksi, dan mengumumkan hasil kepada pendaftar.',
        'Menindaklanjuti pengaduan, pesan kontak, permohonan informasi (PPID), permohonan surat, dan peminjaman perpustakaan.',
        'Menampilkan ulasan dan komentar yang telah disetujui pada halaman publik.',
        'Menyusun statistik agregat situs (misalnya jumlah pengunjung) tanpa mengidentifikasi individu.',
        'Mengirim pemberitahuan internal kepada petugas sekolah mengenai kiriman baru yang perlu ditindak.',
      ],
    },
    {
      title: '4. Dasar Pemrosesan dan Pihak Ketiga',
      body: [
        'Kami memproses data pribadi berdasarkan persetujuan Anda (kotak persetujuan pada setiap formulir) dan kepentingan layanan pendidikan umum. Kami TIDAK menjual atau menyewakan data Anda kepada siapa pun.',
        'Situs ini berjalan di atas layanan infrastruktur pihak ketiga: Vercel (hosting aplikasi) dan Supabase (penyimpanan basis data). Kedua penyedia hanya memproses data sebatas yang diperlukan untuk menjalankan situs dan terikat ketentuan keamanan masing-masing. Berkas pendaftar SPMB bersifat privat: tautan berkas hanya dapat dibuka petugas dengan tautan sementara berbatas waktu.',
      ],
    },
    {
      title: '5. Cookie dan Penyimpanan Lokal',
      body: [
        'Situs ini tidak memasang cookie iklan atau pelacak pihak ketiga. Sebagian kecil data disimpan di penyimpanan lokal (localStorage) peramban Anda untuk kenyamanan: draf formulir SPMB agar tidak hilang, nomor pendaftaran Anda untuk pelacakan, preferensi tema gelap/terang dan ukuran huruf, serta penanda "sudah menyukai" konten. Data ini tersimpan hanya di perangkat Anda dan dapat dihapus kapan saja melalui pengaturan peramban.',
      ],
    },
    {
      title: '6. Penyimpanan, Keamanan, dan Retensi',
      body: [
        'Data tersimpan pada basis data Supabase yang diakses aplikasi melalui antarmuka API berkunci dan hanya dapat dibaca oleh petugas berizin sesuai peran masing-masing. Kata sandi akun internal disimpan dalam bentuk hash dan tidak pernah tampil dalam bentuk aslinya.',
        'Data pendaftaran SPMB dipertahankan selama proses seleksi dan pelaporan resmi berlangsung; setelah itu pihak sekolah dapat mengarsipkan atau menghapusnya sesuai kebijakan administrasi sekolah. Kiriman pengaduan dan permohonan disimpan selama masih diperlukan untuk penyelesaian dan dokumentasi.',
      ],
    },
    {
      title: '7. Hak Anda',
      body: ['Sesuai UU PDP, Anda berhak untuk:'],
      list: [
        'Mengakses dan memperoleh salinan data pribadi Anda yang kami simpan.',
        'Meminta koreksi data yang tidak akurat atau tidak lengkap.',
        'Meminta penghapusan data pribadi Anda (misalnya ulasan, pesan buku tamu, atau komentar berita) kecuali diwajibkan disimpan oleh ketentuan administrasi sekolah.',
        'Menarik persetujuan pemrosesan data yang sebelumnya Anda berikan.',
        'Mengajukan keberatan atas pemrosesan yang menurut Anda tidak sesuai.',
      ],
    },
    {
      title: '8. Data Anak',
      body: [
        'Sebagian pengguna situs ini adalah pelajar di bawah umur. Untuk setiap pemrosesan data calon peserta didik, data diisi bersama atau atas sepengetahuan orang tua/wali. Sekolah membatasi pengumpulan data anak seminimal mungkin dan hanya untuk kepentingan layanan pendidikan.',
      ],
    },
    {
      title: '9. Perubahan Kebijakan',
      body: [
        'Kebijakan ini dapat diperbarui sewaktu-waktu mengikuti perkembangan layanan atau peraturan. Tanggal pembaruan terakhir tercantum di bagian atas halaman ini. Perubahan penting akan diberitahukan melalui halaman beranda atau pengumuman situs.',
      ],
    },
    {
      title: '10. Hubungi Kami',
      body: [
        'Permintaan akses, koreksi, penghapusan data, atau pertanyaan tentang kebijakan ini dapat disampaikan melalui halaman Kontak situs ini, atau langsung ke kantor SMP Negeri 1 Amlapura, Kabupaten Karangasem, Bali pada jam layanan. Petugas kami akan menindaklanjuti dalam waktu wajar.',
      ],
    },
  ];

  return (
    <>
      <Seo
        title="Kebijakan Privasi — SMP Negeri 1 Amlapura"
        description="Kebijakan privasi situs resmi SMP Negeri 1 Amlapura: data yang dikumpulkan, penggunaan, keamanan, retensi, dan hak Anda sesuai UU PDP No. 27 Tahun 2022."
      />
      <PageHero
        title="Kebijakan Privasi"
        subtitle={`Terakhir diperbarui: ${lastUpdated}. Berlaku untuk seluruh halaman dan formulir di smpn1amlapura.my.id.`}
        crumbs={[{ label: 'Beranda', to: '/' }, { label: 'Kebijakan Privasi' }]}
      />
      <section className="container-school py-10 sm:py-14">
        <article className="prose-school mx-auto max-w-3xl">
          {sections.map((s) => (
            <div key={s.title} className="mt-8 first:mt-0">
              <h2>{s.title}</h2>
              {s.body.map((p, i) => <p key={i}>{p}</p>)}
              {s.list && (
                <ul>
                  {s.list.map((li, i) => <li key={i}>{li}</li>)}
                </ul>
              )}
            </div>
          ))}
        </article>
        <div className="mx-auto mt-10 flex max-w-3xl flex-wrap gap-3 rounded-3xl border border-line bg-tint p-6 sm:items-center sm:justify-between">
          <p className="text-[14.5px] font-semibold text-navy">Ada pertanyaan tentang data Anda?</p>
          <LinkButton to="/kontak" variant="primary" size="sm">Hubungi Sekolah</LinkButton>
        </div>
      </section>
    </>
  );
}
