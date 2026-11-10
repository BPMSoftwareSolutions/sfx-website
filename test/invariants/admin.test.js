// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startApp } from '../helpers/server-harness.js';
import { startLoggedApp } from '../helpers/logged-app.js';
import { assertContract, contractId } from '../helpers/contracts.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { createFileStore } from '../../src/store/file.js';
import { newLeadId } from '../../src/store/keys.js';
import { toCsv, csvCell } from '../../src/lib/csv.js';
import { readQuery } from '../../src/lib/validate.js';
import { parseBasicAuth, checkCredentials } from '../../src/lib/basic-auth.js';
import { csvColumns } from '../../src/server/admin.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { forms, formIds } from '../../src/content/forms.js';
import { loadContent } from '../../src/content/load.js';
import { fakeCtx } from '../helpers/ctx.js';

const CSV_EXPORT = contractId('observed/csv-export.schema.json');
const ADMIN_QUERY = contractId('query/admin.schema.json');
const PAGE_CONTEXT = contractId('page-context.schema.json');
const adminCopy = loadContent('messages.json').admin;

/** @param {string} user @param {string} pass */
const basic = (user, pass) => ({ Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });

/** @param {import('../../src/store/keys.js').LeadStore} [store] */
async function seededStore(store = createMemoryStore()) {
  await store.save({ type: 'getStarted', createdAt: '2026-11-01T10:00:00.000Z', name: 'Ada', email: 'ada@example.com', company: 'AE', role: 'Engineering', teamSize: '11–50', useCase: 'Triage', updates: 'yes', source: '/get-started', userAgent: 'ua' });
  await new Promise((r) => setTimeout(r, 2));
  await store.save({ type: 'contact', createdAt: '2026-11-02T10:00:00.000Z', name: '=HYPERLINK("http://evil")', email: 'x@example.com', company: 'Co, "Ltd"', topic: 'sales', message: 'line1\nline2', source: '/contact', userAgent: 'ua' });
  return store;
}

/**
 * RFC 4180 reader for the export -> the shape contracts/observed/csv-export.schema.json describes:
 * rows keyed by column KEY (header titles mapped back through the same csvColumns the server uses).
 * @param {string} text
 */
function parseCsvExport(text) {
  const bom = text.startsWith('﻿');
  const body = bom ? text.slice(1) : text;
  /** @type {string[][]} */
  const records = [];
  /** @type {Set<string>} */
  const endings = new Set();
  /** @type {string[]} */
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n' || (c === '\r' && body[i + 1] === '\n')) {
      endings.add(c === '\r' ? '\r\n' : '\n');
      if (c === '\r') i++;
      row.push(cell);
      records.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) records.push([...row, cell]);
  const keyOf = new Map(csvColumns(formIds, forms, adminCopy.csvColumns).map((c) => [c.header, c.key]));
  const [header = [], ...rows] = records;
  return {
    bom,
    lineEnding: [...endings].join(' and '),
    header,
    rows: rows.map((r) => Object.fromEntries(header.map((h, i) => [keyOf.get(h) ?? h, r[i]]))),
  };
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
  // BOM, CRLF, unique headers, system columns and the formula guard are the export contract.
  const csv = parseCsvExport(res.text);
  assertContract(CSV_EXPORT, csv, 'GET /admin/leads.csv');
  assert.deepEqual(csv.rows.map((r) => r.type), ['contact', 'getStarted']);
  const [contact] = csv.rows;
  assert.equal(contact.name, `'=HYPERLINK("http://evil")`, 'formula neutralized, quotes round-trip');
  assert.equal(contact.company, 'Co, "Ltd"');
  assert.equal(contact.message, 'line1\nline2');

  const filtered = parseCsvExport((await app.request({ path: '/admin/leads.csv?type=contact', headers: basic('admin', 'pw') })).text);
  assertContract(CSV_EXPORT, filtered, 'GET /admin/leads.csv?type=contact');
  assert.deepEqual(filtered.rows.map((r) => r.type), ['contact']);
});

test('admin query parameters are read through their contract; anything else is ignored', () => {
  const read = (/** @type {string} */ qs) => readQuery(querySchemas.admin, /** @type {any} */ (queryValidators.admin), new URLSearchParams(qs));
  for (const qs of ['', 'type=all', 'type=contact', 'type=getStarted', 'type=bogus', 'type=', 'type=Contact', 'other=1&type=contact', 'type=contact&type=all']) {
    assertContract(ADMIN_QUERY, read(qs), `admin query "${qs}"`);
  }
  assert.deepEqual(read('type=contact&other=1'), { type: 'contact' });
  assert.deepEqual(read('type=bogus'), {});
});

test('stored records that violate the lead contract are excluded from admin and the export, counted, and logged by id only', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-admin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = await seededStore(createFileStore({ dir }));
  const brokenId = newLeadId(Date.parse('2026-10-01T00:00:00Z'));
  fs.appendFileSync(
    store.file,
    `${JSON.stringify({ id: brokenId, type: 'contact', createdAt: '2026-10-01T00:00:00.000Z', name: 'Eve', email: 'eve-at-nowhere', company: 'E', topic: 'sales', message: 'm', source: '/contact', userAgent: 'ua' })}\n{cut off\n`
  );
  const app = await startLoggedApp(t, { store, env: { ADMIN_PASSWORD: 'pw' } });

  const res = await app.request({ path: '/admin', headers: basic('admin', 'pw') });
  assert.equal(res.status, 200);
  const { ctx } = app.views.last();
  assertContract(PAGE_CONTEXT, ctx, 'admin ctx with unreadable records');
  assert.equal(ctx.data.unreadable, 2);
  assert.deepEqual(ctx.data.counts, { all: 2, getStarted: 1, contact: 1 });

  const csv = parseCsvExport((await app.request({ path: '/admin/leads.csv', headers: basic('admin', 'pw') })).text);
  assertContract(CSV_EXPORT, csv, 'export with unreadable records');
  assert.equal(csv.rows.length, 2);

  const logs = app.assertLogs('admin with unreadable records');
  const excluded = logs.filter((l) => l.msg === 'stored leads excluded: they violate the lead contract');
  assert.equal(excluded.length, 2, 'page and export each report once');
  for (const l of excluded) assert.deepEqual({ count: l.count, ids: l.ids }, { count: 2, ids: [brokenId, '(no id)'] });
  assert.ok(!JSON.stringify(logs).includes('eve-at-nowhere') && !JSON.stringify(logs).includes('Eve'), 'no lead content in the logs');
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
  assert.ok(!empty.includes(adminCopy.view.unreadableNote.split('{count}')[1].trim()), 'no unreadable note when every record is readable');

  const unreadable = String(render(fakeCtx('/admin', { page: { path: '/admin', key: 'admin', title: 'Leads', description: 'x' }, data: { leads: [], counts: {}, type: 'all', unreadable: 3 } })));
  const note = adminCopy.view.unreadableNote.replace('{count}', '3');
  assert.ok(unreadable.includes(note), `unreadable note shown: ${note}`);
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
