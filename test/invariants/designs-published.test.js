// @ts-check
/**
 * Published designs (Workbench › Designs, docs/workbench.md#designs): what the publish tool captures from a design served on this machine
 * (scripts/designs/capture.mjs), how the store keeps it (src/server/workbench/designs-store.js: each file once by its digest, its manifest,
 * its document), and how the app serves it back (src/server/workbench/designs-admin.js createDesignFiles: behind the workbench's gate, at the
 * address its own server served it at, each address looked up in its own design, then the asking page's, then every other). Behavior no
 * schema can express: the documents and manifests themselves are held to contracts/cms/design and design-manifest by the store, and every
 * policy value is read from the policy.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { createMemoryContentStore } from '../../src/store/content/index.js';
import { createDesignStore, designBinary } from '../../src/server/workbench/designs-store.js';
import { createDesignFiles } from '../../src/server/workbench/designs-admin.js';
import { capture, typeOf } from '../../scripts/designs/capture.mjs';
import { designsPolicy as P } from '../../src/policy/designs.js';
import { endpoints } from '../../src/policy/endpoints.js';

const sha = (/** @type {Buffer} */ b) => createHash('sha256').update(b).digest('hex');
const at = (/** @type {string} */ design, /** @type {string} */ rest) => `${P.folder}/${design}/${rest}`;
const clock = () => Date.parse('2026-12-08T21:00:00.000Z');

/** A design as the tool would publish it: its document, its manifest and its bytes, from the responses it captured. @param {string} id @param {Record<string, [string, string]>} responses address -> [type, body] */
function captured(id, responses) {
  /** @type {Record<string, {sha256: string, type: string, bytes: number}>} */
  const files = {};
  const bytesOf = new Map();
  for (const [address, [type, body]] of Object.entries(responses)) {
    const bytes = Buffer.from(body);
    files[address] = { sha256: sha(bytes), type, bytes: bytes.length };
    bytesOf.set(sha(bytes), bytes);
  }
  return { doc: { id, title: `The ${id} design`, kind: /** @type {const} */ ('files'), pages: [''] }, manifest: { design: id, files }, bytesOf };
}

const alpha = captured('alpha', {
  [at('alpha', '')]: ['text/html; charset=utf-8', '<h1>alpha</h1>'],
  [at('alpha', 'shared.css')]: ['text/css', 'body{}'],
  [at('beta', 'thing.js')]: ['text/javascript', 'alpha served this'],
  [at('zeta', 'z.js')]: ['text/javascript', 'alpha z'],
});
const beta = captured('beta', {
  [at('beta', '')]: ['text/html; charset=utf-8', '<h1>beta</h1>'],
  [at('beta', 'same.css')]: ['text/css', 'body{}'],
  [at('beta', 'thing.js')]: ['text/javascript', 'beta served this'],
  [at('zeta', 'z.js')]: ['text/javascript', 'beta z'],
});

async function published() {
  const content = createMemoryContentStore();
  const designs = createDesignStore({ store: content, folder: P.folder, listSeconds: P.list.seconds, uploads: P.publish.concurrency.uploads, now: clock });
  const first = await designs.publish(alpha.doc, alpha.manifest, alpha.bytesOf, { actor: 'admin', now: clock });
  const second = await designs.publish(beta.doc, beta.manifest, beta.bytesOf, { actor: 'admin', now: clock });
  return { content, designs, first, second };
}

test('each file is kept once by its digest: a file one design holds already is not sent again, and an unchanged design sends and writes nothing', async () => {
  const { designs, first, second } = await published();
  assert.equal(first.written, true);
  assert.equal(first.sent, [...alpha.bytesOf.values()].reduce((n, b) => n + b.length, 0), 'the first design sends every file');
  assert.equal(second.sent, [...beta.bytesOf.values()].filter((b) => !alpha.bytesOf.has(sha(b))).reduce((n, b) => n + b.length, 0), 'the second sends only what the first does not hold');
  const again = await designs.publish(alpha.doc, alpha.manifest, alpha.bytesOf, { actor: 'someone else', now: () => clock() + 60_000 });
  assert.deepEqual([again.written, again.sent], [false, 0], 'published again unchanged: nothing sent, nothing written');
  assert.deepEqual((await designs.current()).map((d) => d.id), ['alpha', 'beta'], 'every design, in name order');
  assert.equal((await designs.get('beta'))?.manifest.files, Object.keys(beta.manifest.files).length);
});

test('an address is served from its own design first, then from the design whose page asked, then from any', async () => {
  const { designs } = await published();
  const body = async (/** @type {string} */ address, /** @type {string | null} */ from) => {
    const file = await designs.find(address, from);
    return file ? String(await designs.bytes(file.sha256)) : null;
  };
  assert.equal(await body(at('beta', 'thing.js'), 'alpha'), 'beta served this', 'its own design, even when another asked');
  assert.equal(await body(at('zeta', 'z.js'), 'beta'), 'beta z', 'no design of its own: the asking design');
  assert.equal(await body(at('zeta', 'z.js'), null), 'alpha z', 'nobody asked: the first that serves it');
  assert.equal(await body(at('alpha', 'nothing.js'), 'alpha'), null);
  assert.equal(designs.designOf(at('beta', 'x/y.js')), 'beta');
});

test('bytes that do not hash to their digest are not served, and a manifest that breaks its contract stores nothing', async () => {
  const { content, designs } = await published();
  const file = /** @type {{sha256: string}} */ (await designs.find(at('alpha', 'shared.css'), null));
  await content.putBinary(designBinary(file.sha256), Buffer.from('tampered'), 'application/octet-stream');
  assert.equal(await designs.bytes(file.sha256), null);

  const empty = createMemoryContentStore();
  const fresh = createDesignStore({ store: empty, folder: P.folder, listSeconds: P.list.seconds });
  const bad = { design: 'alpha', files: { '../escape': Object.values(alpha.manifest.files)[0] } };
  await assert.rejects(fresh.publish(alpha.doc, bad, alpha.bytesOf, { actor: 'admin', now: clock }));
  assert.equal(await empty.getBinary(designBinary(Object.values(alpha.manifest.files)[0].sha256)), null, 'no bytes left behind');
  assert.deepEqual(await empty.list('designs'), []);
});

/** The app's designs endpoint over a published store, with the gate, method guard and redirects as stubs that answer as the app does. */
async function serving() {
  const { designs } = await published();
  const list = '/admin/workbench/designs';
  const handle = createDesignFiles({
    designs, served: endpoints.designs, list,
    enabled: () => true,
    authenticate: async (req, res) => {
      if (req.headers['x-signed-in'] === 'yes') return true;
      res.writeHead(303, { location: '/admin/sign-in' }).end();
      return false;
    },
    allow: (req, res, methods) => (methods.includes(String(req.method)) ? true : (res.writeHead(405).end(), false)),
    redirect: (res, status, location) => res.writeHead(status, { location }).end(),
    notFound: (req, res) => res.writeHead(404).end(),
    headers: () => ({ 'X-Design-Class': 'designFile' }),
  });
  const server = http.createServer((req, res) => { handle(req, res, new URL(String(req.url), 'http://app.test')); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  /** @param {string} pathname @param {{method?: string, headers?: Record<string, string>}} [opts] */
  const ask = (pathname, opts = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: pathname, method: opts.method ?? 'GET', headers: { 'x-signed-in': 'yes', ...opts.headers } }, (res) => {
      /** @type {Buffer[]} */
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
  return { ask: /** @type {(p: string, o?: {method?: string, headers?: Record<string, string>}) => Promise<{status: number, headers: http.IncomingHttpHeaders, body: string}>} */ (ask), close: () => server.close() };
}

test('the app serves a published design at its own address, behind the gate, with its class, its digest and one range', async (t) => {
  const { ask, close } = await serving();
  t.after(close);
  const home = at('alpha', '');
  const page = await ask(`/${home}`);
  assert.deepEqual([page.status, page.body, page.headers['content-type'], page.headers['x-design-class']], [200, '<h1>alpha</h1>', alpha.manifest.files[home].type, 'designFile']);
  assert.equal(page.headers.etag, `"${alpha.manifest.files[home].sha256}"`);
  assert.equal((await ask(`/${home}`, { headers: { 'if-none-match': String(page.headers.etag) } })).status, 304);
  const head = await ask(`/${home}`, { method: 'HEAD' });
  assert.deepEqual([head.status, head.body, head.headers['content-length']], [200, '', String(Buffer.byteLength('<h1>alpha</h1>'))]);
  const part = await ask(`/${home}`, { headers: { range: 'bytes=1-2' } });
  assert.deepEqual([part.status, part.body, part.headers['content-range']], [206, 'h1', `bytes 1-2/${Buffer.byteLength('<h1>alpha</h1>')}`]);
  assert.equal((await ask(`/${home}`, { headers: { range: 'bytes=999-' } })).status, 416);
  const folder = await ask(`/${P.folder}/alpha`);
  assert.deepEqual([folder.status, folder.headers.location], [301, `/${P.folder}/alpha/`], 'a folder asked for without its slash');
  assert.deepEqual([(await ask(endpoints.designs)).status, (await ask(endpoints.designs)).headers.location], [302, '/admin/workbench/designs']);
  const asked = await ask(`/${at('zeta', 'z.js')}`, { headers: { referer: `http://app.test/${at('beta', '')}` } });
  assert.equal(asked.body, 'beta z', 'the asking page is read from its Referer');
  assert.equal((await ask(`/${P.folder}/alpha/%2e%2e/secret`)).status, 404, 'a dot segment');
  assert.equal((await ask(`/${at('alpha', 'nothing.js')}`)).status, 404);
  assert.equal((await ask(`/${home}`, { method: 'POST' })).status, 405);
  const out = await ask(`/${home}`, { headers: { 'x-signed-in': 'no' } });
  assert.deepEqual([out.status, out.body], [303, ''], 'without a session, the gate answers and the design is not served');
});

test('a content type is kept as its media type and its charset', () => {
  assert.equal(typeOf('Text/HTML; Charset=UTF-8; boundary=x', P.files.other), 'text/html; charset=utf-8');
  assert.equal(typeOf('image/png', P.files.other), 'image/png');
  assert.equal(typeOf(null, P.files.other), P.files.other);
  assert.equal(typeOf('nonsense', P.files.other), P.files.other);
});

// A folder skipped as a policy may skip one (policy/designs publish.skip), whatever the policy skips now.
const SKIP = 'tools';
const skipping = { ...P, publish: { ...P.publish, skip: [SKIP] } };

test('a capture keeps every address the design reaches and every file its folder tracks, and nothing a skipped folder holds', async (t) => {
  const site = /** @type {Record<string, [string, string]>} */ ({
    [`/${at('d', '')}`]: ['text/html; charset=UTF-8', `<link rel="stylesheet" href="style.css"><script type="module" src="app.js"></script><img src="../other/pic.png"><img src="gone.png"><a href="sub">sub</a><link rel="stylesheet" href="/${P.files.roots.find((r) => r !== P.folder)}/site.css"><link rel="stylesheet" href="/elsewhere/no.css">`],
    [`/${at('d', 'style.css')}`]: ['text/css', '@font-face{src:url("fonts/f.woff2")}'],
    [`/${at('d', 'app.js')}`]: ['text/javascript', "import './mod.js'; const d = await fetch('data.json'); const t = `x${1}.json`;"],
    [`/${at('d', 'mod.js')}`]: ['text/javascript', 'export {}'],
    [`/${at('d', 'data.json')}`]: ['application/json', '{"art":"art/one.png"}'],
    [`/${at('d', 'art/one.png')}`]: ['image/png', 'png'],
    [`/${at('d', 'fonts/f.woff2')}`]: ['font/woff2', 'woff'],
    [`/${at('d', 'sub/')}`]: ['text/html', '<p>sub</p>'],
    [`/${at('d', 'extra.txt')}`]: ['text/plain', 'tracked'],
    [`/${at('other', 'pic.png')}`]: ['image/png', 'pic'],
    [`/${P.files.roots.find((r) => r !== P.folder)}/site.css`]: ['text/css', 'a root the files server serves'],
    ['/elsewhere/no.css']: ['text/css', 'no folder the files server serves'],
    [`/${at('d', `${SKIP}/serve.mjs`)}`]: ['text/javascript', 'never asked for'],
  });
  /** @type {string[]} */
  const asked = [];
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(String(req.url), 'http://x').pathname);
    asked.push(pathname);
    if (pathname === `/${at('d', 'sub')}`) return res.writeHead(301, { location: `/${at('d', 'sub/')}` }).end();
    const hit = site[pathname];
    if (!hit) return res.writeHead(404).end('no');
    res.writeHead(200, { 'content-type': hit[0] }).end(hit[1]);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}`;
  const got = await capture({ origin, name: 'd', pages: [''], tracked: [at('d', 'extra.txt'), at('d', 'unserved.json'), at('d', `${SKIP}/serve.mjs`), at('other', 'not-this-design.txt')], policy: skipping,
    readTracked: (file) => (file === at('d', 'unserved.json') ? Buffer.from('{}') : assert.fail(`only a tracked file its server didn't answer is read: ${file}`)) });
  const expected = [...Object.keys(site).map((p) => p.slice(1)).filter((a) => !a.includes(`/${SKIP}/`) && a !== 'elsewhere/no.css'), at('d', 'unserved.json')];
  assert.deepEqual(Object.keys(got.files).sort(), expected.sort());
  assert.equal(got.files[at('d', '')].type, 'text/html; charset=utf-8');
  assert.deepEqual(got.files[at('d', 'unserved.json')], { sha256: sha(Buffer.from('{}')), type: typeOf(P.files.types['.json'], P.files.other), bytes: 2 }, 'a tracked file its server does not answer, as the files server answers it');
  assert.equal(got.files[at('d', 'art/one.png')].sha256, sha(Buffer.from('png')));
  assert.ok(got.bytesOf.has(sha(Buffer.from('<p>sub</p>'))));
  assert.deepEqual(got.missed, [`404 ${at('d', 'gone.png')}`], 'only what no reading of a reference answered');
  assert.ok(!asked.some((p) => p.includes(`/${SKIP}/`)), 'nothing under the skipped folder is asked for');
  assert.ok(!asked.includes(`/${at('other', 'not-this-design.txt')}`), "another design's tracked files are not this design's");
  assert.ok(!asked.includes('/elsewhere/no.css'), 'nothing outside the folders the files server serves');
});
