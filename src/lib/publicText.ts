/**
 * Public copy helper: hides internal placeholder markers ("Menunggu data …")
 * so they never appear on public pages. Real values pass through unchanged.
 */
export function publicText(v?: string | null): string {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/menunggu data/i.test(s)) return '';
  return s;
}
