import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// True bila URL + anon key sudah diisi di environment (build) aplikasi.
export const SUPABASE_CONFIGURED = Boolean(url && anon);

// createClient melempar error bila URL/key kosong — itu membuat seluruh aplikasi
// gagal boot dan pengunjung melihat layar loading tanpa akhir. Karena itu, bila
// konfigurasi belum diisi kita buat klien "placeholder" yang aman: semua panggilan
// Supabase akan gagal dengan error yang tertangkap, tetapi situs tetap tampil.
const supabase: SupabaseClient = createClient(
  url || 'https://missing-config.invalid',
  anon || 'missing-anon-key',
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }
);

export default supabase;
