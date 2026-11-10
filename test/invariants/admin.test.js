// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/server-harness.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { toCsv, csvCell } from '../../src/lib/csv.js';
import { parseBasicAuth, checkCredentials } from '../../src/lib/basic-auth.js';
import { fakeCtx } from '../helpers/ctx.js';

/** @param {string} user @param {string} pass */
const basic = (user, pass) => ({ Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });

async function seededStore() {
  const store = createMemoryStore();
  await store.save({ type: 'getStarted', createdAt: '2026-11-01T10:00:00.000Z', name: 'Ada', email: 'ada@example.com', company: 'AE', role: 'Engineering', teamSize: '11–50', useCase: 'Triage', updates: 'yes' });
  await new Promise((r) => setTimeout(r, 2));
  await store.save({ type: 'contact', createdAt: '2026-11-02T10:00:00.000Z', name: '=HYPERLINK("http://evil")', email: 'x@example.com', company: 'Co, "Ltd"', topic: 'sales', message: 'line1\nline2' });
  return store;
}

test('admin is disabled (404) unless ADMIN_PASSWORD is set', async (t) => {
  const app = await startApp(t);
  assert.equal((await app.request({ path: '/admin' })).status, 404);
  assert.equal((await app.request({ path: '/admin/leads.csv' })).status, 404);
});

test('admin requires Basic credentials', async (t) => {
  const app = await startApp(t, { env: { ADMIN_PASSWORD: 'correct horse' } });
  const anon = await app.request({ path: '/admin' });
  assert.equal(anon.status, 401);
  assert.equal(anon.headers['www-authenticate'], 'Basic realm="SideFX admin", charset="UTF-8"');
  assert.equal(anon.headers['cache-control'], 'no-store');
  assert.equal(anon.headers['x-robots-tag'], 'noindex, nofollow');
  assert.equal((await app.request({ path: '/admin', headers: basic('admin', 'wrong') })).status, 401);
  assert.equal((await app.request({ path: '/admin', headers: basic('root', 'correct horse') })).status, 401);
  assert.equal((await app.request({ path: '/admin', headers: { Authorization: 'Bearer abc' } })).status, 401);
  assert.equal((await app.request({ path: '/admin', method: 'POST', headers: basic('admin', 'correct horse') })).status, 405);
});

test('admin lists leads newest first with counts and type filter', async (t) => {
  const store = await seededStore();
  const app = await startApp(t, { store, env: { ADMIN_PASSWORD: 'pw', ADMIN_USER: 'ops' } });
  const res = await app.request({ path: '/admin', headers: basic('ops', 'pw') });
  assert.equal(res.status, 200);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow');
  const { key, ctx } = app.views.last();
  assert.equal(key, 'admin');
  assert.equal(ctx.page?.noindex, true);
  assert.deepEqual(ctx.data.counts, { all: 2, getStarted: 1, contact: 1 });
  assert.equal(ctx.data.type, 'all');
  assert.deepEqual(ctx.data.leads.map((/** @type {any} */ l) => l.type), ['contact', 'getStarted']);

  await app.request({ path: '/admin?type=getStarted', headers: basic('ops', 'pw') });
  assert.equal(app.views.last().ctx.data.type, 'getStarted');
  assert.deepEqual(app.views.last().ctx.data.leads.map((/** @type {any} */ l) => l.name), ['Ada']);

  await app.request({ path: '/admin?type=bogus', headers: basic('ops', 'pw') });
  assert.equal(app.views.last().ctx.data.type, 'all');
});

test('admin shows a storage error instead of crashing', async (t) => {
  const broken = { kind: 'broken', init: async () => {}, save: async () => ({ id: 'x' }), check: async () => {}, list: async () => { throw new Error('nope'); } };
  const app = await startApp(t, { store: broken, env: { ADMIN_PASSWORD: 'pw' } });
  const res = await app.request({ path: '/admin', headers: basic('admin', 'pw') });
  assert.equal(res.status, 503);
  assert.match(app.views.last().ctx.data.error, /could not be loaded/);
});

test('CSV export: attachment, BOM, CRLF, quoting and formula guard', async (t) => {
  const store = await seededStore();
  const app = await startApp(t, { store, env: { ADMIN_PASSWORD: 'pw' } });
  const res = await app.request({ path: '/admin/leads.csv', headers: basic('admin', 'pw') });
  assert.equal(res.status, 200);
  assert.equal(res.headers['content-type'], 'text/csv; charset=utf-8');
  assert.match(res.headers['content-disposition'] ?? '', /^attachment; filename="sidefx-leads-all-\d{4}-\d{2}-\d{2}\.csv"$/);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.ok(res.text.startsWith('﻿'), 'UTF-8 BOM so Excel reads the encoding');
  const lines = res.text.slice(1).split('\r\n');
  assert.equal(lines.length, 4); // header + 2 rows + trailing empty
  assert.match(res.text, /"'=HYPERLINK\(""http:\/\/evil""\)"/);
  assert.match(res.text, /"Co, ""Ltd"""/);
  assert.match(res.text, /"line1\nline2"/);

  const filtered = await app.request({ path: '/admin/leads.csv?type=contact', headers: basic('admin', 'pw') });
  assert.equal(filtered.text.slice(1).split('\r\n').length, 3);
});

test('repeated wrong admin passwords are rate limited', async (t) => {
  const app = await startApp(t, { env: { ADMIN_PASSWORD: 'pw' } });
  for (let i = 0; i < 10; i++) {
    assert.equal((await app.request({ path: '/admin', headers: basic('admin', `bad${i}`) })).status, 401);
  }
  const blocked = await app.request({ path: '/admin', headers: basic('admin', 'pw') });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers['retry-after'], '900');
});

test('anonymous challenges do not count as failed attempts', async (t) => {
  const app = await startApp(t, { env: { ADMIN_PASSWORD: 'pw' } });
  for (let i = 0; i < 15; i++) assert.equal((await app.request({ path: '/admin' })).status, 401);
  assert.equal((await app.request({ path: '/admin', headers: basic('admin', 'pw') })).status, 200);
});

test('real admin view escapes lead content', async () => {
  const { default: render } = await import('../../src/views/pages/admin.js');
  const out = String(
    render(
      fakeCtx('/admin', {
        page: { path: '/admin', key: 'admin', title: 'Leads', description: 'x', sitemap: false, noindex: true },
        data: {
          type: 'contact',
          counts: { all: 1, getStarted: 0, contact: 1 },
          limit: 500,
          leads: [{ id: '1', type: 'contact', createdAt: '2026-11-02T10:00:00.000Z', name: '<script>alert(1)</script>', email: 'a"@x.io', company: 'C', topic: 'sales', message: 'hi' }],
        },
      })
    )
  );
  assert.doesNotMatch(out, /<script>alert/);
  assert.match(out, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(out, /href="mailto:a&quot;@x.io"/);
  assert.match(out, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(out, /2026-11-02 10:00 UTC/, 'times shown in UTC');
  assert.match(out, /href="\/admin\/leads.csv\?type=contact"/, 'export follows the active filter');
  assert.doesNotMatch(out, /class="site-nav"/, 'bare layout');

  const empty = String(render(fakeCtx('/admin', { page: { path: '/admin', key: 'admin', title: 'Leads', description: 'x' }, data: { leads: [], counts: {}, type: 'all' } })));
  assert.match(empty, /class="admin-empty"/, 'empty state instead of an empty table');
});

test('csv and basic-auth helpers', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('+1 555'), "'+1 555");
  assert.equal(csvCell('-cmd'), "'-cmd");
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell(' padded '), '" padded "');
  assert.equal(csvCell(null), '');
  assert.equal(toCsv([{ a: 1 }], [{ key: 'a', header: 'A' }]), '﻿A\r\n1\r\n');

  assert.deepEqual(parseBasicAuth(`Basic ${Buffer.from('u:p:with:colons').toString('base64')}`), { user: 'u', password: 'p:with:colons' });
  assert.equal(parseBasicAuth('Basic !!!'), null);
  assert.equal(parseBasicAuth(`Basic ${Buffer.from('nocolon').toString('base64')}`), null);
  assert.equal(parseBasicAuth(undefined), null);
  assert.equal(checkCredentials({ user: 'a', password: 'b' }, 'a', 'b'), true);
  assert.equal(checkCredentials({ user: 'a', password: 'B' }, 'a', 'b'), false);
  assert.equal(checkCredentials(null, 'a', 'b'), false);
});
