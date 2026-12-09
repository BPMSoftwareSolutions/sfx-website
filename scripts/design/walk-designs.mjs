// @ts-check
/**
 * Workbench › Designs walked as a person walks it, in headless Chrome (docs/workbench.md#designs; docs/sdlc.md: a change is seen working before
 * it is handed back). The designs it opens are published first into the local proof's store (scripts/designs/publish.mjs), and the app
 * starts from this working tree as the local proof does (scripts/proof/env.mjs) on a free loopback port, so it serves them as the live app
 * serves what is published there. It is signed in with a live SideFX session handed to it on stdin (the owner's `sfx login` session), sealed
 * into the site's session cookie in memory, never written, logged, shown or ended. Each step is screenshotted:
 *
 *   1. the list: a tile for every published design, Designs lit on the rail;
 *   2. a search: only the designs it names;
 *   3. a design published from its files, framed from this app;
 *   4. another of its pages, from its tab;
 *   5. a design captured from its own server, framed from this app, with Open in its own tab;
 *   6. that page opened in its own tab, under its own response class;
 *   7. a design with nothing to serve;
 *   8. the list at phone width;
 *   9. a design's address asked for without a session: refused, as every workbench page is.
 *
 * Every script and console error a page or its frame raises is printed (an address a design names that this app doesn't serve is one), and
 * the app's warnings and errors. It exits 1 unless every step held.
 *
 *   node scripts/proof/cli-session.mjs | node --experimental-websocket scripts/design/walk-designs.mjs [--out <dir>] [--files <name>] [--server <name>]
 *   node --experimental-websocket scripts/design/walk-designs.mjs --break-glass [--out <dir>]
 *
 *   --out          where the screenshots and the app's log go; default: a new folder in the system's temporary folder
 *   --files        the design of files to open (default marks); --server, the design with its own server (default api-catalogue-maintenance)
 *   --break-glass  signed in through break-glass instead, with an admin password made here for this one instance, in memory, never
 *                  written or shown: for when no SideFX session is at hand
 */
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { validate as validateSession } from '../../src/generated/validators/identity-session.js';
import { loadData } from '../../src/lib/data.js';
import { createSealer } from '../../src/lib/seal.js';
import { DESIGN_NAME, workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { ROOT, proofEnv } from '../proof/env.mjs';
import { devtools, launchChrome } from '../learning/chrome.mjs';

/** What the walk stops when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
const pause = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** @type {any} */
const words = loadData('content/workbench-designs.json');
/** @type {any} */
const policy = loadData('policy/designs.json');
/** @type {any} */
const sessionPolicy = /** @type {any} */ (loadData('policy/sfx-api.json')).session;
/** @type {any} */
const http = loadData('policy/http.json');
const paths = workbenchPaths(endpoints.adminWorkbench);
/** The break-glass user this one instance is started with (--break-glass). */
const GLASS_USER = 'walk';
const found = { /** @type {string[]} */ errors: [], /** @type {string[]} */ consoleErrors: [], log: '', /** @type {string[]} */ failed: [] };

/** The session on stdin, as the site seals one at sign-in (contracts/identity/session.schema.json). Nothing of it is printed. */
async function sessionIn() {
  if (process.stdin.isTTY) throw new Error('Pipe a live SideFX session to stdin: node scripts/proof/cli-session.mjs | ...');
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  /** @type {any} */
  let given;
  try { given = JSON.parse(raw); } catch { throw new Error('The session on stdin is not JSON.'); }
  const now = Date.now(), ends = Date.parse(given?.expiresAt);
  if (!(ends > now)) throw new Error('The session on stdin has no expiry ahead: sign in again.');
  const payload = {
    v: 1, kind: 'identity', token: given.token, sessionId: given.sessionId, principalId: given.principalId,
    expiresAt: new Date(Math.min(ends, now + sessionPolicy.maxAgeSeconds * 1000)).toISOString(), verifiedAt: new Date(now).toISOString(),
  };
  if (!validateSession(payload)) throw new Error('The session on stdin is not a SideFX identity session (contracts/identity/session.schema.json).');
  return payload;
}

/** @returns {Promise<string>} a free loopback port */
const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.on('error', reject);
  probe.listen(0, '127.0.0.1', () => { const { port } = /** @type {import('node:net').AddressInfo} */ (probe.address()); probe.close(() => resolve(String(port))); });
});

/** This working tree as the proof starts it, on its own port. @param {string} out @param {string} [password] */
async function startApp(out, password) {
  const env = { ...proofEnv({ port: await freePort() }), ...(password ? { ADMIN_USER: GLASS_USER, ADMIN_PASSWORD: password } : {}) };
  found.log = path.join(out, 'app.log');
  const fd = fs.openSync(found.log, 'w');
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  const stop = async () => { if (child.exitCode === null) child.kill(); await exited; };
  after(async () => { await stop(); fs.closeSync(fd); });
  const origin = `http://localhost:${env.PORT}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`The app exited (${child.exitCode}); its log: ${found.log}`);
    try { if ((await fetch(`${origin}${endpoints.health}`)).ok) return { origin, sessionKey: /** @type {string} */ (env.SESSION_KEY), stop }; } catch { /* not yet */ }
    await pause(500);
  }
  throw new Error(`The app did not answer at ${origin}; its log: ${found.log}`);
}

/** @param {string} out @param {boolean} glass @param {{files: string, server: string}} chosen */
async function walk(out, glass, chosen) {
  // The designs it opens, published into the proof's store as the publish tool publishes them; one with nothing to serve too, when one is.
  const folders = fs.readdirSync(path.join(ROOT, policy.folder), { withFileTypes: true }).filter((e) => e.isDirectory() && DESIGN_NAME.test(e.name)).map((e) => e.name);
  const empty = folders.find((n) => fs.readdirSync(path.join(ROOT, policy.folder, n)).every((f) => !policy.pages.extensions.includes(path.extname(f)) && f !== policy.readme && !fs.statSync(path.join(ROOT, policy.folder, n, f)).isDirectory()));
  const publishing = [chosen.files, chosen.server, ...(empty ? [empty] : [])];
  console.log(`publish    ${publishing.join(', ')}`);
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/designs/publish.mjs'), ...publishing], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] });

  const password = glass ? crypto.randomBytes(24).toString('base64url') : undefined;
  const session = glass ? null : await sessionIn();
  const app = await startApp(out, password);
  const { origin, sessionKey } = app;
  const browser = await devtools(await launchChrome(after, {}), after);
  found.errors = browser.errors;
  found.consoleErrors = browser.consoleErrors;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await browser.send(`${domain}.enable`, {}, sessionId);
  const size = (/** @type {number} */ width, /** @type {number} */ height, mobile = false) => browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }, sessionId);
  await size(1440, 1000);
  if (session) {
    const { cookie } = sessionPolicy;
    const set = await browser.send('Network.setCookie', {
      name: cookie.name, value: createSealer({ keys: [sessionKey] }).seal(session), url: `${origin}/`,
      path: cookie.path, secure: cookie.secure, httpOnly: cookie.httpOnly, sameSite: cookie.sameSite,
    }, sessionId);
    if (!set.success) throw new Error('Chrome refused the session cookie.');
  }

  /** @param {string} expression @returns {Promise<any>} */
  const evaluate = async (expression) => {
    const answer = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
    return answer.result.value;
  };
  /** @param {string} address */
  const open = async (address) => {
    const loaded = browser.next('Page.loadEventFired', sessionId, 120_000);
    await browser.send('Page.navigate', { url: `${origin}${address}` }, sessionId);
    await loaded;
  };
  /** Until an expression holds, or a minute. @param {string} expression */
  const until = async (expression) => {
    for (let waited = 0; waited < 60_000; waited += 250) {
      try { if (await evaluate(expression)) return true; } catch { /* the page is loading again */ }
      await pause(250);
    }
    return false;
  };
  /** Open a design's page; the frame it shows, from this app's own origin: where it is and how much it drew. @param {string} address */
  const openFramed = async (address) => {
    await open(address);
    const inFrame = `document.querySelector('.wb-des-frame')?.contentDocument`;
    await until(`${inFrame}?.readyState === 'complete' && ${inFrame}.body?.innerText.trim().length > 0`);
    return /** @type {{url: string, drawn: number} | null} */ (await evaluate(`(() => { const d = ${inFrame}; return d ? { url: d.location.pathname + d.location.search, drawn: d.body?.innerText.trim().length ?? 0 } : null; })()`));
  };
  let shots = 0;
  const screenshot = async (/** @type {string} */ name) => {
    await pause(600);
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${String(++shots)}-${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  };
  /** @param {string} step @param {boolean} held @param {string} what @param {string} [file] */
  const say = (step, held, what, file) => {
    if (!held) found.failed.push(`${step}: ${what}`);
    console.log(`${step.padEnd(11)}${held ? '' : 'NOT HELD: '}${what}${file ? `\n${''.padEnd(11)}${file}` : ''}`);
  };
  const frameSrc = `document.querySelector('.wb-des-frame')?.getAttribute('src') ?? null`;

  // Break-glass: its challenge answered once, as a browser answers it; the session it issues is the one the walk goes on with.
  if (password) {
    await browser.send('Network.setExtraHTTPHeaders', { headers: { Authorization: `Basic ${Buffer.from(`${GLASS_USER}:${password}`).toString('base64')}` } }, sessionId);
    await open(`${endpoints.adminBreakGlass}?${new URLSearchParams({ return: paths.designs() })}`);
    await browser.send('Network.setExtraHTTPHeaders', { headers: {} }, sessionId);
  }

  // 1. The list: a tile for every published design.
  await open(paths.designs());
  const list = await evaluate(`({ h1: document.querySelector('.wb-des h1')?.textContent, names: [...document.querySelectorAll('[data-wb-des-name]')].map((a) => a.dataset.wbDesName), count: document.querySelector('.wb-des-count')?.textContent, lit: document.querySelector('.wb-rail a[href="${paths.designs()}"]')?.getAttribute('aria-current') })`);
  say('1 list', list.h1 === words.title && publishing.every((n) => list.names.includes(n)) && Boolean(list.lit),
    `${list.count}: ${list.names.join(', ')}; Designs lit on the rail: ${Boolean(list.lit)}`, await screenshot('list'));

  // 2. A search.
  const term = chosen.server.split('-')[0];
  await open(paths.withQuery(paths.designs(), { q: term }));
  const searched = await evaluate(`[...document.querySelectorAll('.wb-des-tile')].map((t) => t.textContent.replace(/\\s+/g, ' ').trim())`);
  say('2 search', searched.length > 0 && searched.length <= list.names.length && searched.every((/** @type {string} */ t) => t.toLowerCase().includes(term)),
    `"${term}": ${searched.length} of ${list.names.length}`, await screenshot('search'));

  // 3. A design published from its files, framed.
  const filesAt = await openFramed(paths.design(chosen.files));
  const filesSrc = await evaluate(frameSrc);
  say('3 files', Boolean(filesAt?.drawn) && filesAt?.url === filesSrc && String(filesSrc).startsWith(`${endpoints.designs}/${chosen.files}/`),
    `${chosen.files}: framed ${filesSrc}, which drew ${filesAt?.drawn ?? 0} characters`, await screenshot(`files-${chosen.files}`));

  // 4. Another of its pages, from its tab.
  const tab = await evaluate(`[...document.querySelectorAll('.wb-des-tab')].find((t) => !t.hasAttribute('aria-current'))?.getAttribute('href') ?? null`);
  const tabAt = tab ? await openFramed(tab) : null;
  const current = await evaluate(`document.querySelector('.wb-des-tab[aria-current]')?.textContent ?? null`);
  say('4 tab', !tab || (Boolean(tabAt?.drawn) && Boolean(current) && Boolean(tabAt?.url.split('#')[0].endsWith(current))), tab ? `${current}: framed ${tabAt?.url}, which drew ${tabAt?.drawn ?? 0} characters` : 'one page only', tab ? await screenshot(`tab-${chosen.files}`) : undefined);

  // 5. A design captured from its own server, framed.
  const shownAt = await openFramed(paths.design(chosen.server));
  const serverSrc = await evaluate(frameSrc);
  const own = await evaluate(`(() => { const a = [...document.querySelectorAll('.wb-des-bar a')].find((x) => x.target === '_blank'); return a ? { href: a.getAttribute('href'), rel: a.rel } : null; })()`);
  say('5 server', Boolean(shownAt?.drawn) && own?.href === serverSrc && /noopener/.test(own?.rel ?? ''),
    `${chosen.server}: framed ${serverSrc}, which drew ${shownAt?.drawn ?? 0} characters; Open in its own tab: ${own?.href}`, await screenshot(`server-${chosen.server}`));

  // 6. That page in its own tab: this app serves it under the design's own response class (policy/http designFile).
  const headers = await evaluate(`fetch(${JSON.stringify(serverSrc)}).then((r) => ({ status: r.status, csp: r.headers.get('content-security-policy'), frame: r.headers.get('x-frame-options'), type: r.headers.get('content-type') }))`);
  await open(String(serverSrc));
  await until(`document.body?.innerText.trim().length > 0`);
  const alone = await evaluate(`({ drawn: document.body?.innerText.trim().length ?? 0, title: document.title })`);
  say('6 own tab', headers.status === 200 && /frame-ancestors 'self'/.test(headers.csp ?? '') && headers.frame === http.responseClasses.designFile.frameOptions && alone.drawn > 0,
    `${serverSrc}: ${headers.status} ${headers.type}, X-Frame-Options ${headers.frame}; "${alone.title}" drew ${alone.drawn} characters`, await screenshot(`own-tab-${chosen.server}`));

  // 7. A design with nothing to serve, when there is one.
  if (empty) {
    await open(paths.design(empty));
    const text = await evaluate(`document.querySelector('.wb-des')?.textContent.replace(/\\s+/g, ' ').trim()`);
    say('7 nothing', text.includes(words.design.nothing), `${empty}: ${text}`, await screenshot(`nothing-${empty}`));
  } else say('7 nothing', true, 'every design has a page');

  // 8. The list at phone width.
  await size(390, 844, true);
  await open(paths.designs());
  const phone = await evaluate(`({ columns: getComputedStyle(document.querySelector('.wb-des-grid')).gridTemplateColumns.split(' ').length, scroll: document.documentElement.scrollWidth <= innerWidth })`);
  say('8 phone', phone.scroll, `${phone.columns} across, no sideways scroll: ${phone.scroll}`, await screenshot('phone'));

  // 9. A design's address without a session: the workbench's gate answers, not the design.
  const bare = await fetch(`${origin}${serverSrc}`, { redirect: 'manual' });
  await bare.arrayBuffer();
  say('9 gate', bare.status !== 200, `${serverSrc} without a session: ${bare.status}${bare.headers.get('location') ? ` to ${bare.headers.get('location')}` : ''}`);
}

const args = process.argv.slice(2);
const flag = (/** @type {string} */ name, /** @type {string} */ fallback) => { const at = args.indexOf(name); return at >= 0 ? String(args[at + 1]) : fallback; };
const out = path.resolve(flag('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'designs-walk-'))));
fs.mkdirSync(out, { recursive: true });
try {
  await walk(out, args.includes('--break-glass'), { files: flag('--files', 'marks'), server: flag('--server', 'api-catalogue-maintenance') });
} catch (e) {
  found.failed.push(String(/** @type {Error} */ (e).message));
  console.log(`stopped:   ${/** @type {Error} */ (e).message}`);
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
for (const e of found.errors) console.log(`script error: ${e}`);
for (const e of found.consoleErrors) console.log(`console error: ${e}`);
if (found.log && fs.existsSync(found.log)) {
  for (const line of fs.readFileSync(found.log, 'utf8').split('\n').filter((l) => l && !/"level":"(info|debug)"/.test(l)).slice(0, 40)) console.log(`app: ${line}`);
  console.log(`app log:   ${found.log}`);
}
process.exit(found.failed.length || found.errors.length ? 1 : 0);
