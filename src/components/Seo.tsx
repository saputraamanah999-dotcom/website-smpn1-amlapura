import { useEffect } from 'react';

type SeoProps = {
  title: string;
  description?: string;
  image?: string;
  type?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  noindex?: boolean;
  keywords?: string;
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * SEO per halaman (SPA): title, description, keywords, Open Graph, Twitter
 * card, canonical, robots, dan JSON-LD. Verifikasi Google Search Console
 * diambil dari Pengaturan Situs (settings.google_site_verification) — admin
 * tinggal menempel kode verifikasi tanpa menyentuh kode.
 */
export default function Seo({ title, description, image, type = 'website', jsonLd, noindex, keywords }: SeoProps) {
  useEffect(() => {
    document.title = title;
    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }
    if (keywords) upsertMeta('name', 'keywords', keywords);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:url', window.location.href);
    upsertMeta('name', 'twitter:title', title);
    if (image) {
      const abs = image.startsWith('http') ? image : `${window.location.origin}${image}`;
      upsertMeta('property', 'og:image', abs);
      upsertMeta('name', 'twitter:image', abs);
    }
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1');
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', window.location.origin + window.location.pathname + (window.location.hash || ''));
    const prev = document.getElementById('page-jsonld');
    if (prev) prev.remove();
    if (jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = 'page-jsonld';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, image, type, noindex, keywords, jsonLd]);
  return null;
}
