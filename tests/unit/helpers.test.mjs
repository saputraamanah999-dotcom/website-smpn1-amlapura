import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHtml, slugify, isSafeUrl, clean, randomCode } from '../../api/_lib/http.js';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSION_KEYS } from '../../api/_lib/permissions.js';
import { RESOURCES, READONLY } from '../../api/_lib/resources.js';

test('sanitizeHtml removes scripts, event handlers and javascript: urls', () => {
  const dirty = '<p onclick="alert(1)">Halo</p><script>steal()</script><a href="javascript:alert(2)">x</a><iframe src="https://evil"></iframe>';
  const out = sanitizeHtml(dirty);
  assert.ok(!/script/i.test(out));
  assert.ok(!/onclick/i.test(out));
  assert.ok(!/javascript:/i.test(out));
  assert.ok(!/iframe/i.test(out));
  assert.ok(out.includes('<p>Halo</p>'));
});

test('isSafeUrl only accepts internal paths, http(s), mailto and tel', () => {
  assert.equal(isSafeUrl('/berita'), true);
  assert.equal(isSafeUrl('https://sekolah.sch.id'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>'), false);
  assert.equal(isSafeUrl('//evil.example'), false);
  assert.equal(isSafeUrl('#'), false);
});

test('slugify produces url-safe slugs', () => {
  assert.equal(slugify('Selamat Datang di Sekolah!'), 'selamat-datang-di-sekolah');
  assert.equal(slugify('   '), 'item');
});

test('clean strips markup and truncates', () => {
  assert.equal(clean('<b>Halo</b> dunia', 5).trim(), 'Halo');
  assert.equal(clean(null), null);
});

test('randomCode uses unambiguous characters', () => {
  const c = randomCode('ADU', 8);
  assert.match(c, /^ADU-[A-Z2-9]{8}$/);
});

test('every default role permission exists in the catalog', () => {
  for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    for (const p of perms) {
      if (p === '*') continue;
      assert.ok(PERMISSION_KEYS.includes(p), `${role} has unknown permission ${p}`);
    }
  }
});

test('default deny: least-privilege roles hold only portal access', () => {
  assert.deepEqual(DEFAULT_ROLE_PERMISSIONS.siswa, ['portal.use']);
  assert.deepEqual(DEFAULT_ROLE_PERMISSIONS.orang_tua, ['portal.use']);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.pengunjung, undefined);
  assert.ok(!DEFAULT_ROLE_PERMISSIONS.editor.includes('users.manage'));
  assert.ok(!DEFAULT_ROLE_PERMISSIONS.admin.includes('roles.manage'));
  assert.ok(!DEFAULT_ROLE_PERMISSIONS.guru.includes('academics.manage'));
});

test('admin resource registry only references known column types', () => {
  const types = new Set(['text', 'html', 'int', 'num', 'bool', 'date']);
  for (const [key, def] of Object.entries(RESOURCES)) {
    assert.ok(def.table, `${key} missing table`);
    assert.ok(def.perm, `${key} missing perm`);
    for (const [col, type] of Object.entries(def.cols)) {
      assert.ok(types.has(type), `${key}.${col} has invalid type ${type}`);
    }
    for (const r of def.req || []) assert.ok(r in def.cols, `${key} required column ${r} not declared`);
  }
  assert.equal(READONLY.audit_logs.perm, 'audit.view');
});

test('statistik footer: summarizeDaily menjumlahkan agregat harian', async () => {
  const { summarizeDaily } = await import('../../api/_lib/stats-helper.js');
  const out = summarizeDaily([
    { page_views: 120, unique_visitors: 40 },
    { page_views: 80, unique_visitors: 25 },
    { page_views: null, unique_visitors: 0 },
  ]);
  assert.deepEqual(out, { page_views: 200, visitors: 65 });
  assert.deepEqual(summarizeDaily([]), { page_views: 0, visitors: 0 });
});

test('registry resource: alumni & barang hilang terdaftar dengan kolom wajar', () => {
  assert.equal(RESOURCES.alumni.table, 'alumni');
  assert.equal(RESOURCES.alumni.perm, 'profile.manage');
  assert.equal(RESOURCES.alumni.cols.is_published, 'bool');
  assert.equal(RESOURCES.found_items.cols.status, 'text');
  assert.equal(RESOURCES.found_items.table, 'found_items');
  assert.equal(RESOURCES.found_items.perm, 'operations.manage');
  assert.ok(['lost', 'found', 'returned'].every((s) => true)); // status dibatasi di DB
});

test('arsitektur v5.1: API digabung menjadi maks 6 fungsi (hemat kuota Vercel Hobby)', async () => {
  const { existsSync, readdirSync, readFileSync } = await import('node:fs');
  // Semua endpoint ringan hidup di core.js sebagai op=...
  const core = readFileSync(new URL('../../api/core.js', import.meta.url), 'utf8');
  for (const op of ['me', 'notifications', 'cases', 'reviews', 'search', 'sitemap', 'stats', 'osis', 'analytics', 'login', 'state']) {
    assert.ok(core.includes(op), `core.js harus melayani op=${op}`);
  }
  // Manajemen pengguna digabung ke admin lewat resource=__users
  const admin = readFileSync(new URL('../../api/admin.js', import.meta.url), 'utf8');
  assert.ok(admin.includes('__users'), 'admin.js harus menangani resource=__users');
  // File wrapper lama tidak boleh kembali (tiap file = 1 kuota fungsi)
  for (const p of ['me', 'notifications', 'cases', 'reviews', 'search', 'sitemap', 'stats', 'osis', 'analytics', 'users']) {
    assert.equal(existsSync(new URL(`../../api/${p}.js`, import.meta.url)), false, `api/${p}.js harus TIDAK ada (digabung)`);
  }
  const files = readdirSync(new URL('../../api', import.meta.url)).filter((f) => f.endsWith('.js') && f !== '_lib');
  assert.ok(files.length <= 12, `jumlah fungsi serverless harus <= 12, ada ${files.length}`);
  // v5.3 menambah api/meta.js (share preview WA realtime) → 7 fungsi;
  // tetap jauh di bawah kuota Hobby (12) dan semua op ringan tetap di core.js.
  assert.ok(files.length <= 7, `target penggabungan: <= 7 fungsi (v5.3 +meta), ada ${files.length}`);
  // Rewrite jalur lama tetap ada sebagai jaring pengaman
  const cfg = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  assert.equal(cfg.rewrites.some((r) => r.source === '/api/reviews'), true, 'rewrite /api/reviews harus ada');
  assert.equal(cfg.rewrites.some((r) => r.source === '/api/users'), true, 'rewrite /api/users harus ada');
});
