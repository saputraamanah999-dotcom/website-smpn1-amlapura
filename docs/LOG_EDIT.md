# Log edit (23 Des 2026). Belum di-build atau diuji.
- Ulasan publik + balasan centang biru: api/reviews.js, src/pages/public/Reviews.tsx, supabase/ulasan.sql, App.tsx, AdminLayout.tsx
- Media sosial + sakelar aktif/nonaktif: SocialLinks.tsx, PublicLayout.tsx, SettingsAdmin.tsx
- Gradasi dan logo di beranda: Home.tsx
- Logo sekolah, favicon, ikon aplikasi, loading: public/*, index.html, SiteLogo.tsx, sw.js, manifest
- Skrip perekam pihak ketiga dihapus dari index.html
- Peta Leaflet + petunjuk arah di Kontak: SchoolMap.tsx, CorePages.tsx
- Unggah gambar hanya JPG, dibuat ulang di server: api/upload.js, src/lib/image.ts, package.json (sharp, leaflet)

## Belum
Pin peta yang digeser di admin, menu Brand, skeleton semua halaman, WAF, rombakan font/UI.

## Tambahan v4
- Panel Brand (ganti logo) dan pin peta yang bisa dipindah: BrandPanel.tsx, SettingsAdmin.tsx
- Warna utama dan favicon mengikuti pengaturan: SiteContext.tsx
- Efek tekan tombol, fokus keyboard, judul seimbang: index.css
- CSP dibersihkan dari domain pihak ketiga: vercel.json
- Pin peta dan menu Brand sudah selesai (menggantikan daftar "Belum" di atas). Semboyan dan nama diubah di kartu identitas.
