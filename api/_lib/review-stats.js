// Statistik ulasan dihitung dari baris nyata tabel reviews — bukan angka karangan.
// Dipakai api/_lib/handlers.js dan diuji di tests/unit/review-stats.test.mjs.

export function computeReviewStats(rows = []) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let verified = 0;
  for (const r of rows) {
    const rating = Number(r?.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) continue;
    counts[rating] += 1;
    sum += rating;
    if (r?.is_verified === true) verified += 1;
  }
  const total = counts[1] + counts[2] + counts[3] + counts[4] + counts[5];
  const positive = counts[4] + counts[5];
  return {
    total,
    average: total ? sum / total : 0,
    counts,
    positive,
    positivePercent: total ? (positive / total) * 100 : 0,
    verified,
    distribution: [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: counts[rating],
      percent: total ? (counts[rating] / total) * 100 : 0,
    })),
  };
}
