// ============================================================
// META PREVIEW — judul, deskripsi, dan foto REALTIME saat tautan
// dibagikan ke WhatsApp/Telegram/Facebook/X/Slack/Discord.
// Middleware (middleware.js) mengirim crawler media sosial ke sini,
// sehingga berita yang dibagikan menampilkan judul beritanya sendiri,
// potongan isinya, dan foto unggahannya — bukan kartu generik situs.
// Crawler Google/Bing TIDAK dialihkan (SPA asli tetap di-crawl JS).
// ============================================================
import supabase from './_lib/db-client.js';
import { setCors, fail } from './_lib/http.js';
import { guard } from './_lib/guard.js';

const SITE = 'SMP Negeri 1 Amlapura';
const BASE = 'https://smpn1amlapura.my.id';
const DEFAULT_IMG = `${BASE}/og-banner.png`;
const DEFAULT_DESC =
  'Website resmi SMP Negeri 1 Amlapura (SMPN 1 Amlapura), Karangasem, Bali: profil sekolah, SPMB/PPDB, berita & prestasi, ekstrakurikuler, perpustakaan, layanan publik, dan portal warga sekolah.';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function html({ title, description, image, url, type = 'website', jsonLd = null, bodyHtml = '' }) {
  const img = image || DEFAULT_IMG;
  const ld = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : '';
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="${esc(type)}">
<meta property="og:site_name" content="${esc(SITE)}">
<meta property="og:locale" content="id_ID">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
${ld}
<style>
  body{font-family:-apple-system,'Segoe UI',Roboto,sans-serif;margin:0;background:#0b2036;color:#eef4fb;display:grid;place-items:center;min-height:100vh}
  .card{max-width:520px;margin:24px;padding:28px;border-radius:20px;background:#12355b;border:1px solid #e8b92355}
  .t{font-size:21px;font-weight:800;line-height:1.35;margin:0 0 10px}
  .d{font-size:14.5px;line-height:1.7;opacity:.82;margin:0 0 18px}
  img{width:100%;border-radius:14px}
  a{color:#e8b923;font-weight:700;text-decoration:none}
  .lbl{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#e8b923;margin:0 0 12px}
</style>
<script>setTimeout(function(){location.replace(${JSON.stringify(url)})},900);</script>
</head>
<body>
<div class="card">
  <p class="lbl">SMP Negeri 1 Amlapura · Gratha Jnana</p>
  <h1 class="t">${esc(title)}</h1>
  <p class="d">${esc(description)}</p>
  ${img !== DEFAULT_IMG ? `<img src="${esc(img)}" alt="">` : ''}
  <p style="margin-top:18px"><a href="${esc(url)}">Buka halaman →</a></p>
</div>
${bodyHtml}
</body>
</html>`;
}

function send(res, htmlText) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
  return res.status(200).send(htmlText);
}

export default async function handler(req, res) {
  setCors(res);
  const g = await guard(req, 'meta');
  if (g) return res.status(g.status).json({ error: g.message });
  if (req.method !== 'GET') return fail(res, 405, 'Metode tidak diizinkan.');

  try {
    const path = String(req.query.path || '/').slice(0, 300);
    const clean = path.split('?')[0].replace(/\/+$/, '') || '/';
    const fullUrl = `${BASE}${path}`;

    // ---------- Detail berita: /berita/:slug ----------
    let m = clean.match(/^\/berita\/([a-z0-9-]{3,120})$/i);
    if (m) {
      const { data: n } = await supabase
        .from('news')
        .select('title,excerpt,body,cover_url,published_at,updated_at,author_name,tags,news_categories(name)')
        .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${new Date().toISOString()})`)
        .eq('slug', m[1])
        .maybeSingle();
      if (n) {
        const desc = n.excerpt || String(n.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 165) || DEFAULT_DESC;
        return send(res, html({
          title: `${n.title} — ${SITE}`,
          description: desc,
          image: n.cover_url || undefined,
          url: fullUrl,
          type: 'article',
          bodyHtml: n.published_at ? `<p style="text-align:center;opacity:.5;font-size:12px">Diterbitkan ${esc(n.published_at.slice(0, 10))}${n.author_name ? ` · ${esc(n.author_name)}` : ''}</p>` : '',
          jsonLd: {
            '@context': 'https://schema.org', '@type': 'NewsArticle', headline: n.title, description: desc,
            image: n.cover_url || undefined, datePublished: n.published_at || undefined,
            author: { '@type': 'Person', name: n.author_name || 'Redaksi Sekolah' },
            publisher: { '@type': 'Organization', name: SITE, logo: { '@type': 'ImageObject', url: `${BASE}/icon-512.png` } },
            mainEntityOfPage: fullUrl,
          },
        }));
      }
    }

    // ---------- Detail galeri: /galeri/:slug ----------
    m = clean.match(/^\/galeri\/([a-z0-9-]{3,120})$/i);
    if (m) {
      const { data: g } = await supabase
        .from('galleries')
        .select('title,description,cover_url,event_date')
        .eq('slug', m[1]).eq('is_published', true)
        .maybeSingle();
      if (g) {
        return send(res, html({
          title: `${g.title} — Galeri ${SITE}`,
          description: (g.description || `Galeri dokumentasi kegiatan ${SITE}.`).slice(0, 190),
          image: g.cover_url || undefined,
          url: fullUrl,
        }));
      }
    }

    // ---------- Detail karya mading: /mading/karya/:slug ----------
    m = clean.match(/^\/mading\/karya\/([a-z0-9-]{3,120})$/i);
    if (m) {
      const { data: w } = await supabase
        .from('student_works')
        .select('title,description,file_url,author_name,author_class,published_at,work_categories(name)')
        .eq('slug', m[1]).eq('status', 'published')
        .maybeSingle();
      if (w) {
        return send(res, html({
          title: `${w.title} — Mading Digital ${SITE}`,
          description: (w.description || `Karya siswa ${w.author_name || ''} (${w.author_class || ''}) di mading digital ${SITE}.`).slice(0, 190),
          image: w.file_url || undefined,
          url: fullUrl,
        }));
      }
    }

    // ---------- Halaman CMS: /halaman/:slug ----------
    m = clean.match(/^\/halaman\/([a-z0-9-]{3,120})$/i);
    if (m) {
      const { data: p } = await supabase
        .from('pages')
        .select('title,subtitle,body,cover_url')
        .eq('slug', m[1]).eq('is_published', true)
        .maybeSingle();
      if (p) {
        return send(res, html({
          title: `${p.title} — ${SITE}`,
          description: (p.subtitle || String(p.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 165)) || DEFAULT_DESC,
          image: p.cover_url || undefined,
          url: fullUrl,
        }));
      }
    }

    // ---------- Buku perpustakaan: /perpustakaan/:id ----------
    m = clean.match(/^\/perpustakaan\/(\d+)$/);
    if (m) {
      const { data: bk } = await supabase
        .from('books')
        .select('title,author,description,cover_url')
        .eq('id', m[1]).eq('is_published', true)
        .maybeSingle();
      if (bk) {
        return send(res, html({
          title: `${bk.title}${bk.author ? ` — ${bk.author}` : ''} — Perpustakaan ${SITE}`,
          description: (bk.description || `Katalog perpustakaan ${SITE}.`).slice(0, 190),
          image: bk.cover_url || undefined,
          url: fullUrl,
        }));
      }
    }

    // ---------- Halaman statis yang terkenal (SPMB & lainnya) ----------
    const STATIC_PAGES = {
      '/spmb': {
        title: `SPMB / PPDB Online — ${SITE}`,
        description: 'Pendaftaran Siswa Baru (SPMB/PPDB) SMP Negeri 1 Amlapura: syarat, jadwal, alur pendaftaran online, dan pengumuman hasil seleksi. Daftarkan putra-putri Anda sekarang.',
      },
      '/perpustakaan': { title: `Perpustakaan Digital — ${SITE}`, description: 'Katalog buku perpustakaan SMP Negeri 1 Amlapura: cari buku, lihat ketersediaan, dan ajukan peminjaman secara online.' },
      '/mading': { title: `Mading Digital — ${SITE}`, description: 'Mading digital karya siswa SMP Negeri 1 Amlapura: tulisan, puisi, seni, dan karya kreatif terbaik siswa.' },
      '/berita': { title: `Berita & Artikel — ${SITE}`, description: 'Kabar terbaru, dokumentasi kegiatan, prestasi, dan informasi resmi SMP Negeri 1 Amlapura.' },
      '/galeri': { title: `Galeri Kegiatan — ${SITE}`, description: 'Dokumentasi foto kegiatan belajar-mengajar, ekstrakurikuler, dan acara SMP Negeri 1 Amlapura.' },
      '/osis': { title: `OSIS — ${SITE}`, description: 'Organisasi Siswa Intra Sekolah (OSIS) SMP Negeri 1 Amlapura: profil, program kerja, dan kegiatan siswa.' },
      '/informasi/pengaduan': { title: `Pengaduan — ${SITE}`, description: 'Sampaikan pengaduan atau aspirasi Anda secara terbuka maupun anonim kepada SMP Negeri 1 Amlapura.' },
      '/kontak': { title: `Kontak — ${SITE}`, description: 'Hubungi SMP Negeri 1 Amlapura: alamat, telepon, email, dan formulir pesan resmi.' },
    };
    if (STATIC_PAGES[clean]) {
      const s = STATIC_PAGES[clean];
      return send(res, html({ ...s, url: fullUrl }));
    }

    // ---------- Default: kartu situs umum ----------
    return send(res, html({
      title: `${SITE} — Portal Resmi Sekolah`,
      description: DEFAULT_DESC,
      url: fullUrl,
      jsonLd: {
        '@context': 'https://schema.org', '@type': 'MiddleSchool', name: SITE, url: `${BASE}/`,
        address: { '@type': 'PostalAddress', addressLocality: 'Amlapura', addressRegion: 'Bali', addressCountry: 'ID' },
      },
    }));
  } catch (err) {
    console.error('meta API error:', err?.message);
    // Jangan pernah error untuk crawler: kirim kartu default.
    return send(res, html({ title: `${SITE} — Portal Resmi Sekolah`, description: DEFAULT_DESC, url: BASE }));
  }
}
