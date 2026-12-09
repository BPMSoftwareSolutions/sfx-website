// @ts-check
/**
 * The designs host (src/server/workbench/design-host.js; policy/designs), on a folder of its own holding a designs folder: it lists every
 * design by name with what its README and pages say, serves a design of files from the repository's files and nothing outside the policy's
 * roots, starts a design's own server on a free port and reuses it until a design's script changes, reports a server that ended with what
 * it printed, and stops every server it started. Behavior no schema can express; every policy value is read from the policy.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createDesignHost } from '../../src/server/workbench/design-host.js';
import { designsPolicy as P } from '../../src/policy/designs.js';

const SERVER = `import http from 'node:http';
const port = Number(process.argv[process.argv.indexOf(${JSON.stringify(P.server.portFlag)}) + 1]);
http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(req.url); }).listen(port, ${JSON.stringify(P.host)});
`;
const BROKEN = `console.error('it broke on purpose'); process.exit(3);\n`;
const fixture = {
  plain: { readme: '# Plain design\n\nA design of *files*, with [a link](x.html).\n\nMore.\n', files: { [P.pages.first]: '<title>Plain</title>', 'sub/page.html': '<title>Sub</title>', '.secret': 'hidden' } },
  served: { files: { [P.server.entry]: SERVER } },
  broken: { files: { [P.server.entry]: BROKEN } },
  empty: { files: {} },
};

/** A folder holding a designs folder, a file beside it that nothing may serve, and a folder whose name isn't a design's. */
function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-designs-'));
  fs.writeFileSync(path.join(root, 'secret.txt'), 'outside');
  fs.mkdirSync(path.join(root, P.folder, 'Not_A_Design'), { recursive: true });
  for (const [name, d] of Object.entries(fixture)) {
    const folder = path.join(root, P.folder, name);
    fs.mkdirSync(folder, { recursive: true });
    if ('readme' in d) fs.writeFileSync(path.join(folder, P.readme), d.readme);
    for (const [file, text] of Object.entries(d.files)) {
      fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
      fs.writeFileSync(path.join(folder, file), text);
    }
  }
  return root;
}

/** A raw request, so a path is sent as written. @param {string} origin @param {string} pathname @param {string} [method] */
const ask = (origin, pathname, method = 'GET') => new Promise((resolve, reject) => {
  const u = new URL(origin);
  const req = http.request({ host: u.hostname, port: u.port, path: pathname, method }, (res) => {
    let body = '';
    res.on('data', (c) => { body += c; });
    res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], location: res.headers.location, body }));
  });
  req.on('error', reject);
  req.end();
});
/** Whether anything answers at an origin, waiting a little for a server that is stopping. @param {string} origin */
async function stillAnswers(origin) {
  const { hostname, port } = new URL(origin);
  for (let i = 0; i < 40; i++) {
    const up = await new Promise((resolve) => { const s = net.connect({ host: hostname, port: Number(port) }); s.once('connect', () => { s.destroy(); resolve(true); }); s.once('error', () => resolve(false)); });
    if (!up) return false;
    await new Promise((resolve) => setTimeout(resolve, P.start.probeMs));
  }
  return true;
}

test('the designs host lists, serves, refuses and stops', async (t) => {
  const root = makeRoot();
  const host = createDesignHost({ root, policy: P });
  t.after(async () => { await host.close(); fs.rmSync(root, { recursive: true, force: true }); });

  await t.test('it lists every design by its folder name, with what its README and pages say', () => {
    assert.equal(host.available(), true);
    const list = host.list();
    assert.deepEqual(list.map((d) => d.name), Object.keys(fixture).sort(), 'every design, in name order, and no folder whose name isn\'t one');
    const plain = /** @type {any} */ (host.find('plain'));
    assert.equal(plain.title, fixture.plain.readme.split('\n')[0].slice(2), 'its title is its README\'s heading');
    assert.equal(plain.about, 'A design of files, with a link.', 'what it\'s about is the paragraph after, as the words it reads as');
    assert.equal(plain.kind, 'files');
    assert.deepEqual(plain.pages, ['', 'sub/page.html'], 'its own page first, then its other pages, never a dotfile');
    assert.equal(/** @type {any} */ (host.find('served')).kind, 'server');
    assert.deepEqual(/** @type {any} */ (host.find('empty')).pages, [], 'a design with nothing has no pages');
    assert.equal(host.find('Not_A_Design'), null);
    assert.equal(host.find('../secret'), null);
    assert.equal(host.status(plain).state, 'idle', 'nothing is served before it is opened');
  });

  await t.test('a design of files is served from the repository\'s files, and nothing outside the policy\'s roots', async () => {
    const served = await host.open(/** @type {any} */ (host.find('plain')));
    assert.equal(served.state, 'serving');
    const origin = /** @type {string} */ (served.origin);
    const page = /** @type {any} */ (await ask(origin, `/${P.folder}/plain/`));
    assert.equal(page.status, 200);
    assert.equal(page.type, P.files.types['.html']);
    assert.equal(page.body, fixture.plain.files[P.pages.first]);
    assert.equal(/** @type {any} */ (await ask(origin, `/${P.folder}/plain`)).location, `/${P.folder}/plain/`, 'a folder is sent to its own address');
    assert.equal(/** @type {any} */ (await ask(origin, `/${P.folder}/plain/sub/page.html`)).status, 200);
    for (const escape of [`/${P.folder}/plain/.secret`, `/${P.folder}/%2e%2e/secret.txt`, `/${P.folder}/..%2fsecret.txt`, `/${P.folder}/..%5csecret.txt`, '/secret.txt', `/${P.folder}%2f..%2fsecret.txt`]) {
      assert.equal(/** @type {any} */ (await ask(origin, escape)).status, 404, `${escape} is refused`);
    }
    assert.equal(/** @type {any} */ (await ask(origin, `/${P.folder}/plain/`, 'POST')).status, 405, 'it only reads');
  });

  await t.test('a design\'s own server is started on a free port, and reused until a design\'s script changes', async () => {
    const design = /** @type {any} */ (host.find('served'));
    const first = await host.open(design);
    assert.equal(first.state, 'serving');
    assert.equal(/** @type {any} */ (await ask(/** @type {string} */ (first.origin), `/${P.folder}/served/`)).body, `/${P.folder}/served/`);
    assert.equal(host.status(design).state, 'serving');
    assert.equal((await host.open(design)).origin, first.origin, 'opened again, the same server');
    const script = path.join(root, P.folder, 'served', P.server.entry);
    const later = new Date(Date.now() + 2000);
    fs.utimesSync(script, later, later);
    const again = await host.open(design);
    assert.equal(again.state, 'serving');
    assert.notEqual(again.origin, first.origin, 'a changed script starts it again');
    assert.equal(await stillAnswers(/** @type {string} */ (first.origin)), false, 'the old one is stopped');
  });

  await t.test('a server that ends is reported with how it ended and what it printed', async () => {
    const served = await host.open(/** @type {any} */ (host.find('broken')));
    assert.equal(served.state, 'failed');
    assert.equal(served.code, Number(/process\.exit\((\d+)\)/.exec(BROKEN)?.[1]));
    assert.ok(served.output?.some((line) => BROKEN.includes(line)), 'what it printed');
  });

  await t.test('closing stops every server it started', async () => {
    const origin = /** @type {string} */ ((await host.open(/** @type {any} */ (host.find('served')))).origin);
    await host.close();
    assert.equal(await stillAnswers(origin), false);
  });
});

test('a checkout without a designs folder has nothing to list', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-no-designs-'));
  try {
    const host = createDesignHost({ root, policy: P });
    assert.equal(host.available(), false);
    assert.deepEqual(host.list(), []);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
