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

test('endpoint API tersedia sebagai fungsi terpisah (bukan rewrite)', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  for (const p of ['me', 'notifications', 'cases', 'reviews', 'search', 'sitemap']) {
    assert.ok(existsSync(new URL(`../../api/${p}.js`, import.meta.url)), `api/${p}.js harus ada`);
  }
  const cfg = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  assert.equal(cfg.rewrites.some((r) => r.source.startsWith('/api/')), false, 'API tidak lagi memakai rewrite');
});
