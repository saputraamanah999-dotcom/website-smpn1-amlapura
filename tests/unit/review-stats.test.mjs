import test from 'node:test';
import assert from 'node:assert/strict';
import { computeReviewStats } from '../../api/_lib/review-stats.js';

test('computeReviewStats: kosong menghasilkan angka nol tanpa NaN', () => {
  const s = computeReviewStats([]);
  assert.equal(s.total, 0);
  assert.equal(s.average, 0);
  assert.equal(s.positivePercent, 0);
  assert.deepEqual(s.counts, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  assert.deepEqual(s.distribution.map((d) => d.rating), [5, 4, 3, 2, 1]);
});

test('computeReviewStats: menghitung rata-rata, sebaran, dan persentase positif', () => {
  const s = computeReviewStats([
    { rating: 5, is_verified: true },
    { rating: 5 },
    { rating: 4 },
    { rating: 3 },
    { rating: 1, is_verified: true },
  ]);
  assert.equal(s.total, 5);
  assert.equal(s.average, 3.6);
  assert.equal(s.counts[5], 2);
  assert.equal(s.counts[4], 1);
  assert.equal(s.counts[3], 1);
  assert.equal(s.counts[1], 1);
  assert.equal(s.positive, 3);
  assert.equal(s.positivePercent, 60);
  assert.equal(s.verified, 2);
  assert.equal(s.distribution.find((d) => d.rating === 5).percent, 40);
});

test('computeReviewStats: rating di luar 1–5 diabaikan', () => {
  const s = computeReviewStats([{ rating: 0 }, { rating: 9 }, { rating: '4' }]);
  assert.equal(s.total, 1);
  assert.equal(s.counts[4], 1);
});
