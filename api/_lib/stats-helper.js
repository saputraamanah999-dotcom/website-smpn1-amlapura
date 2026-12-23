// Helper murni untuk statistik footer (dapat diuji unit tanpa Supabase).
export function summarizeDaily(rows) {
  let pv = 0;
  let uv = 0;
  for (const r of rows) {
    pv += r.page_views || 0;
    uv += r.unique_visitors || 0;
  }
  return { page_views: pv, visitors: uv };
}
