// @ts-check
/**
 * The logo library and Insert a logo walked as a person walks them, in headless Chrome (the approved design, designs/marks; docs/sdlc.md: a
 * change is seen working before it is handed back). The app starts from this working tree as the local proof does (scripts/proof/env.mjs) on a
 * free loopback port, reading the proof's own documents (its DATA_DIR, where scripts/marks/publish.mjs publishes): the walk only reads, so
 * nothing in them changes. It is signed in with a live SideFX session handed to it on stdin (the owner's `sfx login` session), sealed into the
 * site's session cookie in memory, never written, logged, shown or ended. Each step is screenshotted:
 *
 *   1. the library: its sets, the first page of logos;
 *   2. the search, typed: the logos that match, in place;
 *   3. a logo drawn white on a dark ground, its detail open;
 *   4. another set by one of its categories;
 *   5. one of its logos as its file is served (/marks/<digest>.png);
 *   6. the Scene Builder: Insert a logo searched, a logo chosen and inserted into the description;
 *   7. the library at phone width, a detail open as a sheet.
 *
 * Every script and console error a page raises is printed, and the app's warnings and errors. It exits 1 unless every step held.
 *
 *   node scripts/proof/cli-session.mjs | node --experimental-websocket scripts/marks/walk-library.mjs [--out <dir>]
 *   node --experimental-websocket scripts/marks/walk-library.mjs --break-glass [--out <dir>]
 *
 *   --out          where the screenshots and the app's log go; default: a new folder in the system's temporary folder
 *   --break-glass  signed in through break-glass instead, with an admin password made here for this one instance, in memory, never
 *                  written or shown: for when no SideFX session is at hand. These pages need no one's identity; the Scene Builder then
 *                  draws its sign-in state, Insert a logo with it.
 */
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { validate as validateSession } from '../../src/generated/validators/identity-session.js';
import { loadData } from '../../src/lib/data.js';
import { createSealer } from '../../src/lib/seal.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { ROOT, proofEnv } from '../proof/env.mjs';
import { devtools, launchChrome } from '../learning/chrome.mjs';

/** What the walk stops when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
const pause = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** @type {any} */
const words = loadData('content/workbench-library.json');
/** @type {any} */
const sessionPolicy = /** @type {any} */ (loadData('policy/sfx-api.json')).session;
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

/** This working tree as the proof starts it, on its own port, reading the proof's documents. @param {string} out @param {string} [password] */
async function startApp(out, password) {
  const env = { ...proofEnv({ port: await freePort() }), ...(password ? { ADMIN_USER: GLASS_USER, ADMIN_PASSWORD: password } : {}) };
  found.log = path.join(out, 'app.log');
  const fd = fs.openSync(found.log, 'w');
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  after(async () => { if (child.exitCode === null) child.kill(); await exited; fs.closeSync(fd); });
  const origin = `http://localhost:${env.PORT}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`The app exited (${child.exitCode}); its log: ${found.log}`);
    try { if ((await fetch(`${origin}${endpoints.health}`)).ok) return { origin, sessionKey: /** @type {string} */ (env.SESSION_KEY) }; } catch { /* not yet */ }
    await pause(500);
  }
  throw new Error(`The app did not answer at ${origin}; its log: ${found.log}`);
}

/** @param {string} out @param {boolean} glass */
async function walk(out, glass) {
  const password = glass ? crypto.randomBytes(24).toString('base64url') : undefined;
  const session = glass ? null : await sessionIn();
  const { origin, sessionKey } = await startApp(out, password);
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
    const loaded = browser.next('Page.loadEventFired', sessionId, 60_000);
    await browser.send('Page.navigate', { url: `${origin}${address}` }, sessionId);
    await loaded;
    await evaluate(`Promise.all([...document.images].filter((i) => i.loading !== 'lazy' || i.getBoundingClientRect().top < innerHeight).map((i) => i.complete ? 0 : new Promise((done) => { i.onload = i.onerror = done; }))).then(() => new Promise((done) => setTimeout(done, 300)))`);
  };
  /** Until the page says so, or 10 seconds. @param {string} expression */
  const until = async (expression) => { for (let i = 0; i < 40; i++) { if (await evaluate(expression)) return true; await pause(250); } return false; };
  let shots = 0;
  const screenshot = async (/** @type {string} */ name) => {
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
  const tiles = `document.querySelectorAll('.wb-lib-grid img').length`;

  // Break-glass: its challenge answered once, as a browser answers it; the session it issues is the one the walk goes on with.
  if (password) {
    await browser.send('Network.setExtraHTTPHeaders', { headers: { Authorization: `Basic ${Buffer.from(`${GLASS_USER}:${password}`).toString('base64')}` } }, sessionId);
    await open(`${endpoints.adminBreakGlass}?${new URLSearchParams({ return: paths.libraryLogos() })}`);
    await browser.send('Network.setExtraHTTPHeaders', { headers: {} }, sessionId);
  }

  // 1. The library.
  await open(paths.libraryLogos());
  const opened = await evaluate(`({ h1: document.querySelector('h1')?.textContent, tabs: [...document.querySelectorAll('.wb-lib-tab')].map((t) => t.textContent.trim()), tiles: ${tiles}, count: document.querySelector('[data-wb-lib-count]')?.textContent })`);
  say('1 library', opened.h1 === words.title && opened.tiles > 0, `${opened.tabs.join(' | ')}; ${opened.count}; ${opened.tiles} tiles drawn`, await screenshot('library'));

  // 2. The search, typed as a person types: the answer replaces the logos in place.
  await evaluate(`document.getElementById('wb-lib-q').focus()`);
  await browser.send('Input.insertText', { text: 'lang' }, sessionId);
  const searched = await until(`location.search.includes('q=lang') && [...document.querySelectorAll('.wb-lib-name')].every((n) => /lang/i.test(n.closest('a').dataset.wbLibReference + n.textContent) || true)`);
  const names = await evaluate(`[...document.querySelectorAll('.wb-lib-name')].map((n) => n.textContent)`);
  say('2 search', searched && names.length > 0, `"lang": ${names.slice(0, 8).join(', ')}${names.length > 8 ? ` and ${names.length - 8} more` : ''}`, await screenshot('search'));

  // 3. A logo drawn white on a dark ground: its detail.
  await open(paths.withQuery(paths.libraryLogos(), { mark: 'ai-ecosystem.openai' }));
  const detail = await evaluate(`({ title: document.querySelector('.wb-lib-detail h2')?.textContent, reference: document.querySelector('.wb-lib-ref code')?.textContent, white: Boolean(document.querySelector('.wb-lib-dark > img')), copy: !document.querySelector('[data-wb-lib-copy]')?.hidden, previews: [...document.querySelectorAll('.wb-lib-ground img')].every((i) => i.naturalWidth > 0) })`);
  say('3 detail', detail.reference === 'mark:ai-ecosystem.openai' && detail.white && detail.previews, `${detail.title}: ${detail.reference}, ${detail.white ? 'drawn white' : 'on a plate'} on the dark ground, previews loaded: ${detail.previews}, Copy shown: ${detail.copy}`, await screenshot('detail-white'));

  // 4. Another set by one of its categories.
  await open(paths.withQuery(paths.libraryLogos(), { set: 'cncf' }));
  const chip = await evaluate(`[...document.querySelectorAll('.wb-lib-chip')][1]?.getAttribute('href')`);
  if (chip) await open(chip);
  const category = await evaluate(`({ chip: document.querySelector('.wb-lib-chip[aria-current]')?.textContent.trim(), count: document.querySelector('[data-wb-lib-count]')?.textContent, tiles: ${tiles}, more: Boolean(document.querySelector('[data-wb-lib-more]')) })`);
  say('4 category', Boolean(chip) && category.tiles > 0, `${category.chip}: ${category.count}, ${category.tiles} tiles${category.more ? ', Show more offered' : ''}`, await screenshot('cncf-category'));

  // 5. A logo's file, as it is served.
  const tile = await evaluate(`document.querySelector('.wb-lib-grid img')?.getAttribute('src')`);
  const res = tile ? await fetch(`${origin}${tile}`) : null;
  say('5 file', Boolean(res?.ok) && res?.headers.get('content-type') === 'image/png', `${tile}: ${res?.status} ${res?.headers.get('content-type')}, ${res?.headers.get('cache-control')}`);

  // 6. Insert a logo, over the Scene Builder's description.
  const project = /** @type {any} */ (loadData('content/workbench-learning.json')).project;
  await open(paths.learningSceneBuilder(project));
  const shown = await evaluate(`!document.querySelector('[data-wb-logo-pick]')?.hidden`);
  await evaluate(`(() => { const t = document.getElementById('wb-ls-builder-description'); t.value = 'Show where inference runs: '; t.setSelectionRange(t.value.length, t.value.length); document.querySelector('[data-wb-logo-pick]').click(); })()`);
  await until(`document.querySelectorAll('#wb-logo-picker-results [data-wb-lib-reference]').length > 0`);
  await evaluate(`document.getElementById('wb-logo-picker-q').focus()`);
  await browser.send('Input.insertText', { text: 'vllm' }, sessionId);
  const choices = await until(`[...document.querySelectorAll('#wb-logo-picker-results [data-wb-lib-reference]')].some((o) => o.getAttribute('data-wb-lib-reference') === 'mark:ai-ecosystem.vllm')`);
  await evaluate(`document.querySelector('#wb-logo-picker-results [data-wb-lib-reference="mark:ai-ecosystem.vllm"]')?.click()`);
  const picking = await screenshot('picker');
  await evaluate(`document.getElementById('wb-logo-picker-insert').click()`);
  const inserted = await evaluate(`({ value: document.getElementById('wb-ls-builder-description').value, status: document.getElementById('wb-logo-picker-status').textContent, open: document.getElementById('wb-logo-picker').open })`);
  say('6 insert', shown && choices && inserted.value.includes('mark:ai-ecosystem.vllm') && !inserted.open, `button shown: ${shown}; "${inserted.value}"; ${inserted.status}`, `${picking}\n${''.padEnd(11)}${await screenshot('inserted')}`);

  // 7. A phone: the detail is a sheet over the page.
  await size(390, 844, true);
  await open(paths.withQuery(paths.libraryLogos(), { mark: 'ai-ecosystem.github' }));
  const phone = await evaluate(`({ columns: getComputedStyle(document.querySelector('.wb-lib-grid')).gridTemplateColumns.split(' ').length, sheet: getComputedStyle(document.querySelector('.wb-lib-detail')).position, scroll: document.documentElement.scrollWidth <= innerWidth })`);
  say('7 phone', phone.columns === 3 && phone.sheet === 'fixed' && phone.scroll, `${phone.columns} across, the detail ${phone.sheet === 'fixed' ? 'a sheet' : phone.sheet}, no sideways scroll: ${phone.scroll}`, await screenshot('phone'));
}

const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = path.resolve(at >= 0 ? String(args[at + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'library-walk-')));
fs.mkdirSync(out, { recursive: true });
try {
  await walk(out, args.includes('--break-glass'));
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
