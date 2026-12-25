// Unit test sitemap (Prioritas 6 — SEO, Master Prompt bagian 25):
//  - respons 200 dengan Content-Type application/xml; charset=utf-8
//  - XML VALID tetap dikirim walau sumber data (Supabase) tidak tersedia (#25.8)
//  - loc memakai HTTPS tanpa www (#25.4)
import test from 'node:test';
import assert from 'node:assert/strict';

// Klien supabase aman tanpa env, tetapi createClient butuh URL — arahkan ke port
// yang pasti tertutup agar query langsung gagal (mengaktifkan jalur fallback).
process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://127.0.0.1:9';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-key';

const { sitemap } = await import('../../api/_lib/handlers.js');

function mockRes() {
  const res = {
    headers: {},
    statusCode: 0,
    body: '',
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
    status(c) { this.statusCode = c; return this; },
    send(x) { this.body = x; return this; },
  };
  return res;
}

test('sitemap: 200 + content-type XML, XML valid walau DB gagal, tanpa www', async () => {
  const res = mockRes();
  const req = { method: 'GET', headers: { 'x-forwarded-host': 'www.smpn1amlapura.my.id' }, query: {} };
  await sitemap(req, res);
  assert.equal(res.statusCode, 200, 'status harus 200');
  assert.equal(res.headers['content-type'], 'application/xml; charset=utf-8');
  assert.match(res.body, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.ok(res.body.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  // Fallback tetap berisi halaman statis publik
  assert.ok(res.body.includes('<loc>https://smpn1amlapura.my.id/</loc>'));
  assert.ok(res.body.includes('<loc>https://smpn1amlapura.my.id/berita</loc>'));
  // Tanpa www pada loc, tanpa URL admin/privat
  const locsEarly = [...res.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locsEarly.every((l) => !l.includes('//www.')), 'loc tidak boleh memakai www');
  assert.ok(!res.body.includes('/admin'), 'sitemap tidak boleh memuat /admin');
  assert.ok(!res.body.includes('/login'), 'sitemap tidak boleh memuat /login');
  assert.ok(!res.body.includes('/cari'), 'sitemap tidak boleh memuat /cari');
  assert.ok(!res.body.includes('/mading/kirim'), 'sitemap tidak boleh memuat /mading/kirim');
  // URL tidak duplikat
  const locs = [...res.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length, 'loc tidak boleh duplikat');
});
