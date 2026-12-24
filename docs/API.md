# API (Vercel Serverless Functions)

Semua endpoint mengembalikan JSON (kecuali sitemap XML) dan mendukung CORS. Autentikasi: `Authorization: Bearer <supabase_access_token>`.

| Method & Path | Auth | Fungsi |
|---|---|---|

> **v5.1 — API digabung menjadi 6 fungsi serverless** (kuota Vercel Hobby ≤ 12 aman). Jalur lama (`/api/me`, `/api/users`, dst.) tetap melayani lewat pemetaan otomatis di `src/lib/api.ts` dan rewrite `vercel.json`; tabel di bawah memakai **format baru**:
>
> - `GET/POST /api/core?op=me|notifications|cases|reviews|search|sitemap|stats|osis|analytics|login|state`
> - `POST /api/core?op=login` → `{email, password}` dengan **kunci otomatis 5x salah sampai besok**; `{action:'unlock', email}` (admin) mereset kunci.
> - `GET /api/core?op=state` → sidik-jari perubahan untuk real-time (tanpa PII).
> - `/api/admin?resource=__users` → manajemen pengguna/role (sebelumnya `/api/users`).
> - `api/content.js`, `api/portal.js`, `api/public-forms.js`, `api/upload.js` tetap berdiri sendiri.
| `GET /api/me` | opsional | Profil, role, izin, jumlah notifikasi belum dibaca |
| `POST /api/me` | ya | `{action:'login'|'logout'}` → audit |
| `GET /api/content?resource=…` | publik | `home`, `pages`, `news`, `news_categories`, `announcements`, `banners`, `hero_slides`, `videos`, `posters`, `library_stats`, `osis`, `agendas`, `faqs`, `services`, `links`, `documents`, `livestreams`, `public_information`, `navigation_menus`, `teachers`, `facilities`, `programs`, `achievements`, `partners`, `galleries`, `books`, `book_categories`, `work_categories`, `student_works`, `guestbook`, `site_settings` |
| `POST /api/content` | publik | `{resource:'document_download', id}` → tambah penghitung unduhan |
| `GET /api/admin?resource=…` | izin resource | List (`page`, `limit`, `search`, `f_<kolom>`, `sort`, `order`) atau `&id=` untuk satu baris |
| `POST /api/admin` | izin resource | `{resource, ...fields}` create · `{resource, action:'bulk', op:'publish'|'unpublish'|'archive'|'delete', ids}` · `{resource, action:'reorder', ids}` · `{resource, action:'import', rows:[…]}` (CSV, resource bertanda `importable`) |
| `PUT /api/admin` | izin resource | `{resource, id, ...fields}` |
| `DELETE /api/admin` | izin resource | `{resource, id}` atau `{resource, ids}` |
| `GET /api/users` | users.manage / roles.manage | List pengguna (`page`, `search`) · `?matrix=1` matriks izin · `?lookup=1` daftar akun ringkas |
| `POST /api/users` | users.manage / roles.manage | `create-user`, `set-roles`, `set-active`, `reset-password`, `set-role-permissions` |
| `POST /api/analytics` | publik | Ingest event (`event_type`: page_view, session_start, outbound_click, file_download, search, form_submit, news_view, announcement_view, portal_view, cta_click, banner_view, banner_click; `path`, `session_id`, `screen_class`, UTM, `search_term`, `meta`) |
| `GET /api/analytics?range=7|30|90` | analytics.view | Agregat saat ini & periode sebelumnya (termasuk `cta_clicks`, `banner_interactions`), harian, berita populer |
| `GET/POST /api/notifications` | ya | List · `read`, `read-all`, `broadcast` (users.manage/settings.manage) |
| `POST /api/public-forms` | publik | `form: complaint|guestbook|mading|contact|ppdb|ppdb-document|letter-request|survey|info-request` (`ppdb` & `ppdb-document` hanya saat `ppdb_open=true`) |
| `GET /api/public-forms?type=complaint|ppdb|letter|info&code=…` | publik | Pelacakan tiket / pendaftaran (butuh `birth_date`, menyertakan daftar berkas) / pengajuan surat / permohonan informasi |
| `POST /api/upload` | publik (`scope:'form'`) / izin unggah | `{fileName, fileBase64, contentType, folder, scope}` |
| `GET /api/upload?sign=<path>` | staf | Signed URL 120 detik untuk berkas privat |
| `DELETE /api/upload?id=` | media.manage | Hapus berkas (ditolak 409 bila masih dipakai) |
| `GET /api/search?q=` | publik | Pencarian global terkelompok |
| `GET /api/portal` | ya | Data portal sesuai role (`?student_id=` untuk wali) |
| `POST /api/portal` | ya | `attendance:save`, `journal:create`, `material:create`, `assignment:create`, `assignment:update`, `submission:create`, `submission:grade`, `grade:create`, `reservation:create`, `loan:create`, `loan:return`, `loan:remind` (pustakawan), `permission:create` (siswa/wali), `permission:review` (wali kelas/admin), `message:create` (siswa/wali), `message:read` (wali kelas), `point:create` (wali kelas/admin) |
| `POST /api/cases` | services_queue.manage | `complaint:reply`, `guestbook:moderate`, `work:moderate`, `info-request:respond` |
| `GET /api/sitemap` | publik | `sitemap.xml` dinamis |
| `POST /api/osis` | profile.manage | `{action:'elect', candidate_id, period?}` menetapkan Ketua OSIS (profil resmi menggantikan kartu calon; data calon tetap) · `{action:'unelect'}` membatalkan penetapan |

Kode status: 200/201 sukses · 400 validasi · 401 belum masuk · 403 izin ditolak · 404 tidak ditemukan · 409 konflik (mis. media masih dipakai) · 413 berkas terlalu besar · 429 rate limit · 500 kesalahan server.
