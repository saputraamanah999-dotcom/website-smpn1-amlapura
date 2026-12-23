# Arsitektur

## Gambaran

```
Browser (React SPA)  ──fetch /api/*──▶  Vercel Serverless Functions  ──▶  Supabase PostgreSQL (RLS)
        │                                        │
        └── Supabase Auth (JWT) ─────────────────┴──▶ Supabase Storage (public + private buckets)
```

- **Identitas kanonis:** Supabase Auth. Setiap request API membaca `Authorization: Bearer <access_token>`, memverifikasi via `supabase.auth.getUser(token)`, lalu memuat profil + role + izin dari database. Tidak ada keputusan otorisasi di client.
- **Firebase Auth tidak dipakai.** Sesuai spesifikasi, Firebase hanya boleh dipakai bila verifikasi token & pemetaan identitas benar; Supabase Auth sudah memenuhi itu tanpa duplikasi identitas. Status: `Disabled` (lihat `module_status`).
- **Service role key** hanya ada di environment serverless; tidak pernah dikirim ke browser.

## Struktur folder

```
api/
  db-client.js, db-wake.js        (pre-created, tidak diubah)
  _lib/http.js                    CORS, rate limit, sanitasi HTML, slug, audit, kode acak, UA parser
  _lib/auth.js                    getAuth(), can(), hasRole(), STAFF_ROLES
  _lib/permissions.js             katalog izin + matriks default role
  _lib/resources.js               whitelist resource + tipe kolom untuk CRUD admin generik
  me.js, content.js, admin.js, users.js, analytics.js, notifications.js,
  public-forms.js, upload.js, search.js, portal.js, cases.js, sitemap.js
src/
  components/                     ui.tsx (design system), PublicLayout, AdminLayout, PortalLayout,
                                  AnnouncementCenter (popup/banner/ticker/alert/kartu), ResourceManager,
                                  RichTextEditor (toolbar CMS), Icon, RichText, Seo
  contexts/                       AuthContext, SiteContext
  admin/resourceConfigs.tsx       definisi 40+ resource admin (kolom, field, filter)
  pages/public|admin|portal|auth  halaman
  lib/                            api.ts, supabase.ts, googleAuth.ts, format.ts, hooks.ts, analytics.ts
public/                           logo-placeholder.svg, favicon.svg, images/ (foto stok berlisensi), robots.txt
docs/, tests/
```

## Model data (72 tabel)

- **Identitas & keamanan:** `profiles`, `user_roles`, `role_permissions`, `audit_logs`
- **Sekolah:** `site_settings`, `pages`, `content_revisions`, `facilities`, `programs`, `achievements`, `partners`
- **CMS:** `news_categories`, `news`, `announcements`, `banners` (popup/banner/ticker/alert/kartu), `hero_slides`, `videos`, `posters`, `agendas`, `faqs`, `services`, `navigation_menus`, `documents`, `links`, `livestreams`, `public_information`
- **Media:** `media_files`, `galleries`, `gallery_items`
- **Mading:** `work_categories`, `student_works`, `moderation_logs`
- **Layanan:** `complaints`, `complaint_messages`, `guestbook_entries`, `information_requests`, `contact_messages`, `ppdb_registrations`, `ppdb_documents`, `letter_requests`, `satisfaction_surveys`
- **Perpustakaan:** `book_categories`, `books`, `loans`, `reservations`
- **Akademik:** `academic_years`, `classes`, `subjects`, `schedules`, `students`, `guardian_students`, `attendance`, `teaching_journals`, `learning_materials`, `assignments`, `submissions`, `grades`, `permission_requests`, `student_points`, `portal_messages` (portal siswa/orang tua **disembunyikan** sejak 3.0.0; data tetap)
- **OSIS:** `osis_candidates`, `osis_officials` (penetapan ketua oleh admin, tanpa voting)
- **Perpustakaan digital:** `book_digital`
- **Operasional:** `incoming_letters`, `outgoing_letters`, `meetings`, `assets`, `facility_bookings`
- **Sistem:** `notifications`, `analytics_events`, `analytics_daily`, `module_status`

Relasi utama: `news.category_id → news_categories`, `gallery_items.gallery_id → galleries`, `books.category_id → book_categories`, `student_works.category_id → work_categories`, `loans.book_id → books`, `reservations.book_id → books`, `schedules.class_id → classes`, `schedules.subject_id → subjects`, `students.class_id → classes`, `guardian_students.student_id → students`, `attendance.student_id → students`, `submissions.assignment_id → assignments`, `grades.student_id → students`, `complaint_messages.complaint_id → complaints`, `moderation_logs.work_id → student_works`.

## Otorisasi

1. `getAuth(req)` → `{user, profile, roles, permissions, active, isStaff}`.
2. `can(ctx, perm)` → `false` bila tidak terautentikasi/nonaktif; `true` bila `permissions` berisi `*` (super_admin) atau izin eksplisit.
3. Setiap resource admin mendeklarasikan `perm` (dan opsional `publishPerm`, `approvePerm`). Resource yang tidak terdaftar di whitelist → 404.
4. Kolom yang boleh ditulis dibatasi `RESOURCES[resource].cols`; kolom lain diabaikan.

### Matriks role → izin (default, tersimpan di `role_permissions`)

| Role | Izin utama |
|---|---|
| Super Admin | Semua (`*`) |
| Administrator Website | CMS, menu, media, tema, analytics, layanan, SPMB, settings (bukan users/roles/audit) |
| Kepala Sekolah | dashboard, analytics, `news.approve`, `pages.publish`, audit |
| Wakasek | dashboard, analytics, akademik, berita, agenda, profil |
| Operator | SPMB, layanan, perpustakaan, operasional, akademik, profil, media, dokumen |
| Editor/Redaksi | berita, halaman, galeri, media, dokumen, tautan, FAQ, layanan, antrean layanan |
| Guru | dashboard, portal |
| Tendik | dashboard, portal, operasional |
| Pustakawan | dashboard, portal, perpustakaan |
| Petugas PPID | dashboard, portal, antrean layanan |
| Siswa / Orang Tua | portal |

## RLS

- Tabel konten publik: policy `SELECT` hanya untuk baris terbit (`is_published = true`, `status = 'published'`, dst.).
- Tabel milik pengguna: `profiles` (`auth.uid() = id`), `notifications`, `students` (siswa sendiri / wali terverifikasi), `guardian_students`, `attendance`, `submissions`, `grades`, `loans`, `reservations`.
- Tabel sensitif (pengaduan, PPDB, audit, analytics, akademik master, users) **tanpa policy** → default deny untuk anon/authenticated; hanya service role (API server) yang mengakses setelah cek izin.

## Alur publikasi berita

`draft → review → approved → published | scheduled → archived`
- `news.manage` untuk membuat/mengubah; `news.approve` untuk status `approved`; `news.publish` untuk `published`.
- Konten yang sudah terbit tidak dapat diubah oleh role tanpa `news.publish` kecuali diturunkan ke `review`/`draft`.
- Setiap perubahan menyimpan snapshot ke `content_revisions` (rollback manual via data snapshot).

## Announcement Center

`banners` menyimpan konfigurasi tampilan pengumuman: `display_type` (`banner|popup|ticker|alert|card`), `color`, `device_target` (`all|mobile|tablet|desktop`), `page_target` (`all`, `/`, atau prefix path), `frequency` (`session|day|always`), `target_audience` (`public` atau role portal), `start_date`/`end_date`, `status`, `is_active`.
`AnnouncementCenter` (di dalam `PublicLayout`) memfilter berdasarkan perangkat (matchMedia), halaman (pathname), dan audiens; menyimpan dismiss permanen di `localStorage` dan frekuensi di `sessionStorage`/`localStorage`. Hanya satu popup yang tampil pada satu waktu, dengan jeda 900 ms, dan dapat ditutup via tombol, backdrop, atau Escape. Event `banner_view`/`banner_click` dikirim ke analytics.

## Tema Gratha Jnana v3 (3.0.0)

- Font: **Fraunces** (judul) dan **Plus Jakarta Sans** (isi), di-host sendiri lewat `@fontsource` di `src/main.tsx` (tanpa request ke Google).
- Palet: putih `#FFFFFF`, biru laut `#12355B`, biru langit `#3BA7E0`, emas `#E8B923`, merah `#C8362D` (aksen), selingan `#EAF6FD` (`bg-tint`); mode terang bawaan, mode gelap `.dark` dengan latar `#0B1B2E` dan judul `#F2F7FD`.
- Animasi: `[data-reveal]` → `data-in="true"` (IntersectionObserver di `PublicLayout`, atribut data agar tidak terhapus re-render React), `.hero-photo` (Ken Burns), `.timeline` (garis terisi), `CountUp`, `.page-enter`; semuanya nonaktif dengan `prefers-reduced-motion`.
- `publicText()` (`src/lib/publicText.ts`) menyembunyikan penanda internal “Menunggu data …” dari halaman publik.
- Beranda disusun ulang di `src/pages/public/Home.tsx` (hero layar penuh + swipe, layanan cepat, banner gambar lebar + kartu SPMB, mengapa memilih, sehari di sekolah, OSIS, dst.).

## Tema Gratha Jnana (2.0.0)

- Token warna di `src/index.css`: `--color-mist` (putih gading #FAF7F1), `--color-navy` (#12305A), `--color-academic`/`--color-sky` (biru langit), `--color-gold` (#C9A24B), `--color-rose` (merah bunga, aksen), `--color-line` (#E8E0D2).
- `--font-display` memakai serif sistem (Iowan Old Style / Palatino / Georgia) untuk seluruh judul; isi tetap sans-serif sistem.
- `SectionDivider` (SVG candi bentar + teratai) memisahkan bagian beranda; `.hero-ornament` memberi ornamen candi bentar halus pada hero.
- Mode gelap: kelas `.dark` pada `<html>` (tombol di `SiteControls`), override token warna utama di `index.css`. Tidak menggunakan `prefers-color-scheme` otomatis agar pilihan admin/pengunjung tersimpan.
- `Carousel` (scroll-snap, `w-[86%]` di HP ≈ 1,15 kartu, `lg:w-[31.5%]`, `xl:w-[23.5%]`, panah desktop) dipakai untuk semua daftar koleksi di beranda.
- `prepareImage` (`src/lib/image.ts`) memotong tengah ke rasio tertentu dan mengompres ke JPEG (maks. 1600 px, kualitas 0,82) sebelum unggah.

## Identitas visual & aset (1.2.0)

- `SiteLogo` membaca `site_settings.logo_url`; bila kosong memakai `public/logo-placeholder.svg` berlabel. Favicon mengikuti `logo_url` saat diisi. File resmi `logo_smpn1_amlapura_hd.png` belum tersedia di proyek.
- `site_settings.motto` (default "GRATHA JNANA") tampil di header, footer, dan halaman login; hero memakai gradien navy + ornamen SVG candi bentar halus (tanpa foto stok).
- `ContentProtection` aktif bila `site_settings.protect_content = 'true'` (hanya halaman publik; mengecualikan input, tautan, `code`, `.allow-copy`).
- PWA: `public/manifest.webmanifest` + `public/sw.js` (cache hanya aset statis same-origin dan shell `/`; tidak pernah `/api`, `/admin`, `/portal`).

## Header keamanan (vercel.json)

Semua route mendapat `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. CSP mengizinkan `cdn.jsdelivr.net` dan `designarena.ai` untuk instrumentation lingkungan preview; hapus entri tersebut pada deployment mandiri bila tidak dipakai. `X-Frame-Options`/`frame-ancestors` sengaja tidak dipasang agar preview dapat di-embed; tambahkan di produksi sesuai kebijakan hosting.

## Analytics

- Event: `page_view`, `session_start`, `outbound_click`, `file_download`, `search`, `form_submit`, `news_view`, `announcement_view`.
- Identifier: `session_id` acak di `localStorage` (bukan fingerprint, tanpa PII).
- Traffic staf yang login ditandai `is_internal` dan dikecualikan dari statistik.
- Agregat harian di `analytics_daily`; dashboard membaca maksimal 20.000 event per rentang.
