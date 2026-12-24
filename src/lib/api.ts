import supabase from './supabase';
import { prepareImage } from './image';

let cachedToken: string | null = null;
let tokenExpiry = 0;

supabase.auth.onAuthStateChange(() => {
  cachedToken = null;
  tokenExpiry = 0;
});

export async function getToken(): Promise<string | null> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const { data } = await supabase.auth.getSession();
  cachedToken = data.session?.access_token ?? null;
  tokenExpiry = Date.now() + 30_000;
  return cachedToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type ApiOptions = { method?: string; body?: unknown; auth?: boolean };

/**
 * Pemetaan endpoint lama → endpoint gabungan (hemat kuota 12 fungsi Vercel
 * Hobby). Semua panggilan lama di seluruh aplikasi otomatis diarahkan ke
 * function gabungan tanpa mengubah satu pun halaman.
 */
const LEGACY_ENDPOINTS: Array<[string, string]> = [
  ['/api/me', '/api/core?op=me'],
  ['/api/notifications', '/api/core?op=notifications'],
  ['/api/cases', '/api/core?op=cases'],
  ['/api/reviews', '/api/core?op=reviews'],
  ['/api/search', '/api/core?op=search'],
  ['/api/sitemap', '/api/core?op=sitemap'],
  ['/api/stats', '/api/core?op=stats'],
  ['/api/analytics', '/api/core?op=analytics'],
  ['/api/osis', '/api/core?op=osis'],
  ['/api/users', '/api/admin?resource=__users'],
];

function mapLegacyPath(path: string): string {
  for (const [from, to] of LEGACY_ENDPOINTS) {
    if (path === from) return to;
    if (path.startsWith(`${from}?`) || path.startsWith(`${from}&`)) {
      const [toBase, toQuery] = to.split('?');
      const extra = path.slice(from.length + 1);
      return toQuery ? `${toBase}?${toQuery}&${extra}` : `${toBase}?${extra}`;
    }
  }
  return path;
}

export async function api<T = any>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.auth !== false) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(mapLegacyPath(path), {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.', 0);
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new ApiError(data?.error || `Permintaan gagal (${res.status}).`, res.status);
  }
  return data as T;
}

export const get = <T = any>(path: string) => api<T>(path);
export const post = <T = any>(path: string, body: unknown, opts: ApiOptions = {}) => api<T>(path, { ...opts, method: 'POST', body });
export const put = <T = any>(path: string, body: unknown) => api<T>(path, { method: 'PUT', body });
export const del = <T = any>(path: string, body: unknown) => api<T>(path, { method: 'DELETE', body });

export function qs(params: Record<string, unknown>) {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Upload a file via the validated server gateway. Returns a public URL (scope public) or a private path. */
export async function uploadFile(file: File, opts: { folder?: string; scope?: 'public' | 'form' | 'private'; altText?: string; aspect?: number; maxDim?: number } = {}) {
  // Phone photos are centre-cropped (optional aspect) and compressed automatically.
  if (file.type.startsWith('image/')) {
    file = await prepareImage(file, { aspect: opts.aspect, maxDim: opts.maxDim });
  }
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
  return post<{ ok: boolean; url: string | null; path: string; name: string; size: number }>('/api/upload', {
    fileName: file.name,
    fileBase64: base64,
    contentType: file.type,
    folder: opts.folder || 'umum',
    scope: opts.scope || 'public',
    altText: opts.altText,
  });
}
