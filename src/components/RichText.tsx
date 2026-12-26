import { cn } from './ui';

/** Client-side defence-in-depth sanitiser. Server already sanitises on write. */
export function sanitizeClient(html: string) {
  return String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|math)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|form|svg|math)\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'\s>]*/gi, '$1="#"');
}

/* ---------------------------------------------------------------------------
   ADAPTASI WARNA TEMA GELAP untuk konten yang ditulis admin (halaman/berita).
   Konten sering memakai warna inline gelap (mis. color:#12355B) yang terbaca
   di tema terang tetapi "hilang" di kartu gelap saat mode gelap — persis
   laporan "teks jadi agak gelap juga soalnya gak keliatan". Karena CSS tidak
   bisa mendeteksi nilai warna inline, warna dipetakan di sini:
   - teks inline GELAP (luminansi < 0.52)   → diganti terang #D9E7F5
   - latar inline TERANG (luminansi > 0.55) → diganti gelap #14293F
   Gradien dibiarkan apa adanya agar desain admin tidak rusak.
--------------------------------------------------------------------------- */
function parseColor(raw: string): [number, number, number] | null {
  const s = raw.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{6})$/);
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
  m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16)];
  m = s.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

function luminance(rgb: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

export function adaptDarkContent(html: string): string {
  if (typeof document === 'undefined' || !document.documentElement.classList.contains('dark')) return html;
  const src = String(html);
  return src.replace(/(color|background(?:-color)?)\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))/gi, (full: string, prop: string, val: string, offset: number, str: string) => {
    const rgb = parseColor(val);
    if (!rgb) return full;
    // Jangan sentuh warna di dalam gradien (desain admin tetap utuh).
    const before = str.slice(Math.max(0, offset - 80), offset);
    if (/gradient\([^)]*$/.test(before)) return full;
    const lum = luminance(rgb);
    if (prop === 'color' && lum < 0.52) return 'color:#D9E7F5';
    if (prop !== 'color' && lum > 0.55) return `${prop}:#14293F`;
    return full;
  });
}

export default function RichText({ html, className }: { html?: string | null; className?: string }) {
  return <div className={cn('prose-school', className)} dangerouslySetInnerHTML={{ __html: adaptDarkContent(sanitizeClient(html || '')) }} />;
}
