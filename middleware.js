// ============================================================
// VERCEL MIDDLEWARE — pemandu preview tautan (link unfurl).
// Crawler WhatsApp (facebookexternalhit), Telegram, Facebook, X,
// Slack, Discord, LinkedIn dialihkan ke /api/meta agar kartu
// WhatsApp menampilkan judul + foto berita yang benar-benar
// dibagikan, bukan kartu generik. Mesin pencari (Googlebot,
// Bingbot) TIDAK disentuh — mereka menjalankan SPA sepenuhnya.
// Pengguna biasa juga TIDAK disentuh (SPA normal).
// ============================================================
const BOT_RE = /(?<!bot)bot|facebookexternalhit|WhatsApp|Telegram|Slackbot|Discordbot|LinkedInBot|embedly|vkShare|SkypeUriPreview|quora link preview/i;
// (?<!bot)bot di atas memblokir *bot (Telegram/WhatsApp) tanpa menyentuh
// "Googlebot"/"Bingbot" (kata 'bot' didahului 'Google'/'Bing' — blokir
// eksplisit di bawah agar aman dua arah).
const ALLOW_ENGINES = /Googlebot|Bingbot|YandexBot|DuckDuckBot|Baiduspider|Sogou|AhrefsBot|SemrushBot/i;
const SKIP_RE = /^\/(api|assets|images)\//;

export const config = {
  matcher: ['/((?!api/|assets/|images/|favicon\\.svg|logo-placeholder\\.svg|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|sw\\.js|google.*\\.html|icon-\\d+\\.png|logo-sekolah\\.(?:png|svg)|logo\\.png|logo-watermark\\.png|og-banner\\.png|vite\\.svg).*)'],
};

export default async function middleware(request) {
  const ua = request.headers.get('user-agent') || '';
  // Mesin pencari: teruskan apa adanya (SPA + JSON-LD sudah lengkap).
  if (ALLOW_ENGINES.test(ua)) return undefined;
  // Bukan crawler sosial: teruskan apa adanya.
  if (!BOT_RE.test(ua)) return undefined;

  const url = new URL(request.url);
  if (SKIP_RE.test(url.pathname)) return undefined;

  try {
    const metaUrl = new URL('/api/meta', request.url);
    metaUrl.searchParams.set('path', url.pathname + (url.search || ''));
    const res = await fetch(metaUrl.toString(), {
      headers: { 'user-agent': ua, accept: 'text/html' },
    });
    if (!res.ok) return undefined; // gagal → SPA biasa (jangan pernah 500 ke crawler)
    const body = await res.text();
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=0, s-maxage=120, stale-while-revalidate=600',
      },
    });
  } catch {
    // Middleware tidak boleh membuat situs mati: lanjutkan normal.
    return undefined;
  }
}
