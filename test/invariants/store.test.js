// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createFileStore } from '../../src/store/file.js';
import { createMemoryStore } from '../../src/store/memory.js';
import { createTableStore } from '../../src/store/table.js';
import { createStore } from '../../src/store/index.js';
import { newLeadId } from '../../src/store/keys.js';
import { loadConfig } from '../../src/config.js';
import {
  azureCliTokenSource,
  bearerAuth,
  cachedTokenProvider,
  managedIdentityTokenSource,
  parseConnectionString,
  sharedKeyAuth,
} from '../../src/store/azure-auth.js';

const DEV_KEY = 'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==';

/** @param {string} type @param {Record<string, string>} [extra] */
const lead = (type, extra = {}) => ({ type, createdAt: new Date().toISOString(), name: 'N', email: 'n@x.io', ...extra });

/* ------------------------------------------------------------ keys */

test('lead ids sort newest first', () => {
  const older = newLeadId(1_700_000_000_000);
  const newer = newLeadId(1_800_000_000_000);
  assert.match(older, /^\d{13}-[0-9a-f]{8}$/);
  assert.ok(newer < older);
});

/* ---------------------------------------------------------- memory */

test('memory store filters and orders', async () => {
  const store = createMemoryStore();
  await store.save(lead('getStarted', { name: 'first' }));
  await new Promise((r) => setTimeout(r, 2));
  await store.save(lead('contact', { name: 'second' }));
  assert.deepEqual((await store.list()).map((l) => l.name), ['second', 'first']);
  assert.deepEqual((await store.list({ type: 'getStarted' })).map((l) => l.name), ['first']);
  assert.equal((await store.list({ limit: 1 })).length, 1);
});

/* ------------------------------------------------------------ file */

test('file store round-trips leads as JSON lines, newest first', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-data-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createFileStore({ dir: path.join(dir, 'nested') });
  assert.deepEqual(await store.list(), []);
  await store.init();
  await store.check();
  const a = await store.save(lead('getStarted', { name: 'a', message: 'multi\nline "quoted"' }));
  await new Promise((r) => setTimeout(r, 2));
  await Promise.all([store.save(lead('contact', { name: 'b' })), store.save(lead('contact', { name: 'c' }))]);
  fs.appendFileSync(store.file, '{not json\n');

  const all = await store.list();
  assert.equal(all.length, 3);
  assert.equal(all[2].id, a.id);
  assert.equal(all[2].message, 'multi\nline "quoted"');
  assert.deepEqual((await store.list({ type: 'contact' })).map((l) => l.type), ['contact', 'contact']);
  assert.equal(fs.readFileSync(store.file, 'utf8').trim().split('\n').length, 4);
});

/* ------------------------------------------------------ fake table */

/**
 * Minimal in-memory imitation of the Table service REST API.
 * @param {{failFirstInsertWith?: number, pageSize?: number, requireAuth?: (req: http.IncomingMessage) => boolean}} [opts]
 */
async function fakeTableServer(t, opts = {}) {
  /** @type {{method: string, url: string, headers: http.IncomingHttpHeaders, body: string}[]} */
  const requests = [];
  /** @type {Map<string, Record<string, string>[]>} */
  const tables = new Map();
  let insertFailures = opts.failFirstInsertWith ? 1 : 0;
  const pageSize = opts.pageSize ?? 1000;

  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      requests.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body });
      const url = new URL(req.url ?? '/', 'http://x');
      const json = (/** @type {number} */ status, /** @type {unknown} */ data, /** @type {Record<string,string>} */ headers = {}) => {
        res.writeHead(status, { 'Content-Type': 'application/json;odata=nometadata', ...headers });
        res.end(data === undefined ? '' : JSON.stringify(data));
      };
      if (opts.requireAuth && !opts.requireAuth(req)) return json(403, { 'odata.error': { code: 'AuthorizationFailure', message: { value: 'denied' } } });

      const parts = url.pathname.split('/').filter(Boolean); // [account, resource]
      const resource = decodeURIComponent(parts[parts.length - 1] ?? '');
      if (req.method === 'POST' && resource === 'Tables') {
        const name = JSON.parse(body).TableName;
        if (tables.has(name)) return json(409, { 'odata.error': { code: 'TableAlreadyExists', message: { value: 'exists' } } });
        tables.set(name, []);
        return json(204, undefined);
      }
      if (req.method === 'POST') {
        if (insertFailures > 0) {
          insertFailures--;
          // Simulate "row written but response lost": store it, then fail.
          (tables.get(resource) ?? []).push(JSON.parse(body));
          return json(/** @type {number} */ (opts.failFirstInsertWith), { 'odata.error': { code: 'ServerBusy', message: { value: 'busy' } } });
        }
        const rows = tables.get(resource);
        if (!rows) return json(404, { 'odata.error': { code: 'TableNotFound', message: { value: 'nope' } } });
        const entity = JSON.parse(body);
        if (rows.some((r) => r.PartitionKey === entity.PartitionKey && r.RowKey === entity.RowKey)) {
          return json(409, { 'odata.error': { code: 'EntityAlreadyExists', message: { value: 'dup' } } });
        }
        rows.push(entity);
        return json(204, undefined);
      }
      if (req.method === 'GET') {
        const table = resource.replace(/\(\)$/, '');
        const rows = tables.get(table) ?? [];
        const filter = url.searchParams.get('$filter') ?? '';
        const pk = /PartitionKey eq '([^']*)'/.exec(filter)?.[1];
        const top = Number(url.searchParams.get('$top') ?? 1000);
        let matched = rows.filter((r) => !pk || r.PartitionKey === pk).sort((a, b) => (a.PartitionKey + a.RowKey < b.PartitionKey + b.RowKey ? -1 : 1));
        const nextRk = url.searchParams.get('NextRowKey');
        if (nextRk) matched = matched.filter((r) => r.RowKey >= nextRk);
        const size = Math.min(top, pageSize);
        const page = matched.slice(0, size);
        const rest = matched.slice(size);
        const headers = rest.length ? { 'x-ms-continuation-NextPartitionKey': rest[0].PartitionKey, 'x-ms-continuation-NextRowKey': rest[0].RowKey } : {};
        return json(200, { value: page.map((r) => ({ ...r, Timestamp: '2026-01-01T00:00:00Z' })) }, headers);
      }
      json(400, {});
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', () => r(undefined)));
  t.after(() => new Promise((r) => server.close(() => r(undefined))));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return { requests, tables, endpoint: `http://127.0.0.1:${port}/devstoreaccount1` };
}

test('table store (shared key): init, insert, paged query and signing', async (t) => {
  /** @param {http.IncomingMessage} req */
  const verifySignature = (req) => {
    const date = String(req.headers['x-ms-date']);
    const pathname = new URL(req.url ?? '/', 'http://x').pathname;
    const expected = crypto.createHmac('sha256', Buffer.from(DEV_KEY, 'base64')).update(`${date}\n/devstoreaccount1${pathname}`, 'utf8').digest('base64');
    return req.headers.authorization === `SharedKeyLite devstoreaccount1:${expected}`;
  };
  const fake = await fakeTableServer(t, { pageSize: 2, requireAuth: verifySignature });
  const store = createTableStore({ endpoint: fake.endpoint, tableName: 'leads', auth: sharedKeyAuth({ account: 'devstoreaccount1', key: DEV_KEY }) });

  await store.init();
  await store.init(); // 409 TableAlreadyExists tolerated
  await store.check();

  const ids = [];
  for (let i = 0; i < 5; i++) {
    ids.push((await store.save(lead(i % 2 ? 'contact' : 'getStarted', { name: `n${i}`, useCase: 'a "quote"\nnewline' }))).id);
    await new Promise((r) => setTimeout(r, 2));
  }

  const insert = fake.requests.find((r) => r.method === 'POST' && r.url.endsWith('/leads'));
  assert.ok(insert);
  assert.equal(insert.headers['x-ms-version'], '2019-02-02');
  assert.equal(insert.headers.accept, 'application/json;odata=nometadata');
  assert.equal(insert.headers.prefer, 'return-no-content');
  assert.equal(insert.headers['content-type'], 'application/json');
  assert.equal(insert.headers.dataserviceversion, '3.0;NetFx');
  assert.match(String(insert.headers['x-ms-date']), /GMT$/);
  const entity = JSON.parse(insert.body);
  assert.equal(entity.PartitionKey, 'getStarted');
  assert.match(entity.RowKey, /^\d{13}-[0-9a-f]{8}$/);
  assert.equal(entity.type, undefined);
  assert.ok(Object.values(entity).every((v) => typeof v === 'string'));

  const all = await store.list();
  assert.deepEqual(all.map((l) => l.name), ['n4', 'n3', 'n2', 'n1', 'n0']);
  assert.equal(all[0].type, 'getStarted');
  assert.equal(all[0].id, ids[4]);
  assert.equal(all[0].useCase, 'a "quote"\nnewline');
  assert.equal(/** @type {any} */ (all[0]).Timestamp, undefined);
  assert.equal(/** @type {any} */ (all[0]).PartitionKey, undefined);

  const queries = fake.requests.filter((r) => r.method === 'GET' && r.url.includes('$filter'));
  assert.ok(queries.some((q) => q.url.includes('NextPartitionKey=') && q.url.includes('NextRowKey=')), 'follows continuation tokens');
  // `$filter` stays literal; the WHATWG URL serializer percent-encodes the quotes (%27), which Azure decodes.
  assert.ok(queries.every((q) => /\$filter=PartitionKey%20eq%20(%27|')/.test(q.url)), 'literal $filter with encoded value');

  assert.deepEqual((await store.list({ type: 'contact' })).map((l) => l.name), ['n3', 'n1']);
  assert.equal((await store.list({ limit: 3 })).length, 3);
});

test('table store retries transient failures and treats a retried 409 as success', async (t) => {
  const fake = await fakeTableServer(t, { failFirstInsertWith: 503 });
  const store = createTableStore({
    endpoint: fake.endpoint,
    tableName: 'leads',
    auth: sharedKeyAuth({ account: 'devstoreaccount1', key: DEV_KEY }),
    retryDelaysMs: [1, 1],
  });
  await store.init();
  const { id } = await store.save(lead('contact'));
  const rows = fake.tables.get('leads') ?? [];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].RowKey, id);
  assert.equal(fake.requests.filter((r) => r.method === 'POST' && r.url.endsWith('/leads')).length, 2);
});

test('table store surfaces permanent errors with the service error code', async (t) => {
  const fake = await fakeTableServer(t);
  const store = createTableStore({ endpoint: fake.endpoint, tableName: 'missing', auth: sharedKeyAuth({ account: 'devstoreaccount1', key: DEV_KEY }), retryDelaysMs: [] });
  await assert.rejects(store.save(lead('contact')), /404 TableNotFound/);
});

test('table store gives up after retries on network errors', async () => {
  let calls = 0;
  const failingFetch = /** @type {typeof fetch} */ (async () => {
    calls++;
    throw new TypeError('fetch failed');
  });
  const store = createTableStore({
    endpoint: 'https://acct.table.core.windows.net',
    tableName: 'leads',
    auth: sharedKeyAuth({ account: 'acct', key: DEV_KEY }),
    fetchImpl: failingFetch,
    retryDelaysMs: [1, 1],
  });
  await assert.rejects(store.check(), /fetch failed/);
  assert.equal(calls, 3);
});

test('table store (bearer): managed identity token is requested once, cached and refreshed after 401', async (t) => {
  /** @type {{url: string, headers: http.IncomingHttpHeaders}[]} */
  const tokenRequests = [];
  let tokenNumber = 0;
  const identity = http.createServer((req, res) => {
    tokenRequests.push({ url: req.url ?? '', headers: req.headers });
    tokenNumber++;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ access_token: `tok-${tokenNumber}`, expires_on: String(Math.floor(Date.now() / 1000) + 3600), token_type: 'Bearer' }));
  });
  await new Promise((r) => identity.listen(0, '127.0.0.1', () => r(undefined)));
  t.after(() => new Promise((r) => identity.close(() => r(undefined))));
  const identityPort = /** @type {import('node:net').AddressInfo} */ (identity.address()).port;

  let rejectNext = 0;
  const fake = await fakeTableServer(t, {
    requireAuth: (req) => {
      if (rejectNext > 0 && req.headers.authorization === 'Bearer tok-1') {
        rejectNext--;
        return false;
      }
      return /^Bearer tok-\d+$/.test(String(req.headers.authorization));
    },
  });

  const config = loadConfig({
    AZURE_STORAGE_TABLE_ENDPOINT: fake.endpoint,
    IDENTITY_ENDPOINT: `http://127.0.0.1:${identityPort}/msi/token`,
    IDENTITY_HEADER: 'secret-header',
    AZURE_CLIENT_ID: '00000000-0000-0000-0000-000000000001',
  });
  const store = createStore(config);
  assert.equal(store.kind, 'azure-table');
  assert.match(store.describe, /managed identity/);
  await store.init();
  await store.save(lead('contact'));
  await store.list();
  assert.equal(tokenRequests.length, 1, 'token cached across requests');
  const tokenUrl = new URL(tokenRequests[0].url, 'http://x');
  assert.equal(tokenUrl.pathname, '/msi/token');
  assert.equal(tokenUrl.searchParams.get('resource'), 'https://storage.azure.com/');
  assert.equal(tokenUrl.searchParams.get('api-version'), '2019-08-01');
  assert.equal(tokenUrl.searchParams.get('client_id'), '00000000-0000-0000-0000-000000000001');
  assert.equal(tokenRequests[0].headers['x-identity-header'], 'secret-header');

  // A 403 isn't a 401, so simulate an expired token with the bearer provider directly.
  let issued = 0;
  const provider = cachedTokenProvider(async () => ({ token: `t${++issued}`, expiresOnMs: Date.now() + 3600_000 }));
  const auth = bearerAuth(provider);
  assert.deepEqual(await auth.headers('GET', new URL('http://x'), ''), { Authorization: 'Bearer t1' });
  auth.invalidate?.();
  assert.deepEqual(await auth.headers('GET', new URL('http://x'), ''), { Authorization: 'Bearer t2' });
  assert.equal(rejectNext, 0);
});

test('table store refreshes the bearer token once on 401', async () => {
  let issued = 0;
  /** @type {string[]} */
  const seen = [];
  const fetchImpl = /** @type {typeof fetch} */ (async (_url, init) => {
    const auth = String(/** @type {Record<string,string>} */ (init?.headers).Authorization);
    seen.push(auth);
    if (auth === 'Bearer t1') return new Response(JSON.stringify({ 'odata.error': { code: 'InvalidAuthenticationInfo', message: { value: 'expired' } } }), { status: 401 });
    return new Response(JSON.stringify({ value: [] }), { status: 200 });
  });
  const store = createTableStore({
    endpoint: 'https://acct.table.core.windows.net',
    tableName: 'leads',
    auth: bearerAuth(cachedTokenProvider(async () => ({ token: `t${++issued}`, expiresOnMs: Date.now() + 3600_000 }))),
    fetchImpl,
    retryDelaysMs: [1, 1],
  });
  await store.check();
  assert.deepEqual(seen, ['Bearer t1', 'Bearer t2']);
});

test('token cache refreshes before expiry and shares in-flight requests', async () => {
  let now = 1_000_000;
  let calls = 0;
  const provider = cachedTokenProvider(
    async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 5));
      return { token: `t${calls}`, expiresOnMs: now + 10 * 60 * 1000 };
    },
    { now: () => now }
  );
  const [a, b] = await Promise.all([provider.getToken(), provider.getToken()]);
  assert.equal(a, 't1');
  assert.equal(b, 't1');
  assert.equal(calls, 1);
  now += 4 * 60 * 1000;
  assert.equal(await provider.getToken(), 't1');
  now += 2 * 60 * 1000; // inside the 5-minute refresh margin
  assert.equal(await provider.getToken(), 't2');
});

test('managed identity source reports failures without leaking the header', async () => {
  const fetchImpl = /** @type {typeof fetch} */ (async () => new Response('bad request', { status: 400 }));
  const source = managedIdentityTokenSource({ endpoint: 'http://127.0.0.1:1/msi/token', header: 'hdr', fetchImpl });
  await assert.rejects(source(), (err) => err instanceof Error && /400/.test(err.message) && !err.message.includes('hdr'));
});

test('azure cli token source parses new and old CLI output', async () => {
  const modern = azureCliTokenSource({ run: async () => JSON.stringify({ accessToken: 'abc', expires_on: 1_900_000_000 }) });
  assert.deepEqual(await modern(), { token: 'abc', expiresOnMs: 1_900_000_000_000 });
  const legacy = azureCliTokenSource({ run: async () => JSON.stringify({ accessToken: 'def', expiresOn: '2030-01-02 03:04:05.000000' }) });
  const t = await legacy();
  assert.equal(t.token, 'def');
  assert.equal(t.expiresOnMs, Date.parse('2030-01-02T03:04:05.000000'));
});

test('shared key signing includes ?comp and the emulator double account path', async () => {
  const auth = sharedKeyAuth({ account: 'devstoreaccount1', key: DEV_KEY });
  const date = 'Tue, 10 Nov 2026 07:00:00 GMT';
  const url = new URL('http://127.0.0.1:10002/devstoreaccount1/leads()?$filter=x&comp=acl');
  const { Authorization } = await auth.headers('GET', url, date);
  const expected = crypto
    .createHmac('sha256', Buffer.from(DEV_KEY, 'base64'))
    .update(`${date}\n/devstoreaccount1/devstoreaccount1/leads()?comp=acl`, 'utf8')
    .digest('base64');
  assert.equal(Authorization, `SharedKeyLite devstoreaccount1:${expected}`);
});

test('connection strings: Azurite shortcut, explicit endpoint, suffix and SAS rejection', () => {
  assert.deepEqual(parseConnectionString('UseDevelopmentStorage=true'), {
    tableEndpoint: 'http://127.0.0.1:10002/devstoreaccount1',
    account: 'devstoreaccount1',
    key: DEV_KEY,
  });
  assert.equal(
    parseConnectionString('DefaultEndpointsProtocol=https;AccountName=acct;AccountKey=a2V5;EndpointSuffix=core.chinacloudapi.cn').tableEndpoint,
    'https://acct.table.core.chinacloudapi.cn'
  );
  assert.equal(parseConnectionString('AccountName=acct;AccountKey=a2V5==;TableEndpoint=https://custom.example/').tableEndpoint, 'https://custom.example');
  assert.equal(parseConnectionString('AccountName=acct;AccountKey=a2V5==').key, 'a2V5==');
  assert.throws(() => parseConnectionString('TableEndpoint=https://x;SharedAccessSignature=sv=1'), /AccountName and AccountKey/);
});

test('createStore picks file, shared-key table or bearer table from config', () => {
  assert.equal(createStore(loadConfig({ DATA_DIR: os.tmpdir() })).kind, 'file');
  const sk = createStore(loadConfig({ AZURE_STORAGE_CONNECTION_STRING: 'UseDevelopmentStorage=true' }));
  assert.equal(sk.kind, 'azure-table');
  assert.match(sk.describe, /shared key/);
  const cli = createStore(loadConfig({ AZURE_STORAGE_TABLE_ENDPOINT: 'https://acct.table.core.windows.net/' }));
  assert.match(cli.describe, /azure cli/);
});
