// @ts-check
/**
 * Workbench › Designs walked as a person walks it, in headless Chrome (docs/workbench.md#designs; docs/sdlc.md: a change is seen working before
 * it is handed back). The app starts from this working tree as the local proof does (scripts/proof/env.mjs) on a free loopback port, so it
 * serves this checkout's designs folder. It is signed in with a live SideFX session handed to it on stdin (the owner's `sfx login` session),
 * sealed into the site's session cookie in memory, never written, logged, shown or ended. Each step is screenshotted:
 *
 *   1. the list: a tile for every design of the designs folder, Designs lit on the rail;
 *   2. a search: only the designs it names;
 *   3. a design of files, served from the repository's files and framed;
 *   4. another of its pages, from its tab;
 *   5. a design with its own server, started and framed, with Open in its own tab;
 *   6. a design with nothing to serve;
 *   7. the list at phone width.
 *
 * When the app stops, the design server it started stops with it: the walk checks its port no longer answers. Every script and console
 * error a page raises is printed (a frame the page's policy refused is one), and the app's warnings and errors. It exits 1 unless every step
 * held.
 *
 *   node scripts/proof/cli-session.mjs | node --experimental-websocket scripts/design/walk-designs.mjs [--out <dir>] [--files <name>] [--server <name>]
 *   node --experimental-websocket scripts/design/walk-designs.mjs --break-glass [--out <dir>]
 *
 *   --out          where the screenshots and the app's log go; default: a new folder in the system's temporary folder
 *   --files        the design of files to open (default marks); --server, the design with its own server (default run-analysis)
 *   --break-glass  signed in through break-glass instead, with an admin password made here for this one instance, in memory, never
 *                  written or shown: for when no SideFX session is at hand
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

/** Whether anything answers at an origin, after a few seconds' grace for a server that is stopping. @param {string} origin */
async function answers(origin) {
  const { hostname, port } = new URL(origin);
  for (let i = 0; i < 20; i++) {
    const up = await new Promise((resolve) => { const s = net.connect({ host: hostname, port: Number(port) }); s.once('connect', () => { s.destroy(); resolve(true); }); s.once('error', () => resolve(false)); });
    if (!up) return false;
    await pause(250);
  }
  return true;
}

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
  /** Until the page says so (a page that refreshes itself included), or the policy's longest start. @param {string} expression */
  const until = async (expression) => {
    for (let waited = 0; waited < policy.start.giveUpMs; waited += 250) {
      try { if (await evaluate(expression)) return true; } catch { /* the page is loading again */ }
      await pause(250);
    }
    return false;
  };
  // A design is served from another site (the loopback host), so its frame runs as a target of its own: each is attached as it starts,
  // paused until the walk watches it, so every script error it raises from its first line is printed.
  await browser.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, sessionId);
  /** Open a design's page; the frame it shows, watched from its start: where it is and how much it drew, or null. @param {string} address */
  const openFramed = async (address) => {
    const waitMs = policy.start.giveUpMs + 30_000;
    const attached = browser.next('Target.attachedToTarget', sessionId, waitMs).catch(() => null);
    const loaded = browser.next('Page.loadEventFired', sessionId, waitMs).catch(() => null);
    await browser.send('Page.navigate', { url: `${origin}${address}` }, sessionId);
    const frame = (await attached)?.sessionId;
    if (!frame) { await loaded; return null; }
    for (const domain of ['Runtime', 'Log']) await browser.send(`${domain}.enable`, {}, frame);
    await browser.send('Runtime.runIfWaitingForDebugger', {}, frame);
    await loaded;
    /** @type {{url: string, drawn: number} | null} */
    let seen = null;
    for (let i = 0; i < 80 && !seen?.drawn; i++) {
      try { seen = (await browser.send('Runtime.evaluate', { expression: `({ url: location.href, drawn: document.readyState === 'complete' ? document.body.innerText.trim().length : 0 })`, returnByValue: true }, frame)).result.value; } catch { /* not yet */ }
      if (!seen?.drawn) await pause(250);
    }
    return seen;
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

  // 1. The list: a tile for every design of the designs folder.
  const folders = fs.readdirSync(path.join(ROOT, policy.folder), { withFileTypes: true }).filter((e) => e.isDirectory() && DESIGN_NAME.test(e.name)).map((e) => e.name);
  await open(paths.designs());
  const list = await evaluate(`({ h1: document.querySelector('.wb-des h1')?.textContent, names: [...document.querySelectorAll('[data-wb-des-name]')].map((a) => a.dataset.wbDesName), count: document.querySelector('.wb-des-count')?.textContent, lit: document.querySelector('.wb-rail a[href="${paths.designs()}"]')?.getAttribute('aria-current') })`);
  say('1 list', list.h1 === words.title && list.names.length === folders.length && folders.every((n) => list.names.includes(n)) && Boolean(list.lit),
    `${list.count}; Designs lit on the rail: ${Boolean(list.lit)}`, await screenshot('list'));

  // 2. A search.
  const term = chosen.server.split('-')[0];
  await open(paths.withQuery(paths.designs(), { q: term }));
  const searched = await evaluate(`[...document.querySelectorAll('.wb-des-tile')].map((t) => t.textContent.replace(/\\s+/g, ' ').trim())`);
  say('2 search', searched.length > 0 && searched.length < folders.length && searched.every((/** @type {string} */ t) => t.toLowerCase().includes(term)),
    `"${term}": ${searched.length} of ${folders.length}`, await screenshot('search'));

  // 3. A design of files, framed.
  const filesAt = await openFramed(paths.design(chosen.files));
  const filesSrc = await evaluate(frameSrc);
  say('3 files', Boolean(filesAt?.drawn) && filesAt?.url === filesSrc, `${chosen.files}: framed ${filesAt?.url}, which drew ${filesAt?.drawn ?? 0} characters`, await screenshot(`files-${chosen.files}`));

  // 4. Another of its pages, from its tab.
  const tab = await evaluate(`[...document.querySelectorAll('.wb-des-tab')].find((t) => !t.hasAttribute('aria-current'))?.getAttribute('href') ?? null`);
  const tabAt = tab ? await openFramed(tab) : null;
  const current = await evaluate(`document.querySelector('.wb-des-tab[aria-current]')?.textContent ?? null`);
  say('4 tab', !tab || (Boolean(tabAt?.drawn) && Boolean(current) && Boolean(tabAt?.url.split('#')[0].endsWith(current))), tab ? `${current}: framed ${tabAt?.url}, which drew ${tabAt?.drawn ?? 0} characters` : 'one page only', tab ? await screenshot(`tab-${chosen.files}`) : undefined);

  // 5. A design with its own server: started, then framed.
  const startedAt = Date.now();
  const shownAt = await openFramed(paths.design(chosen.server));
  const serving = await until(`Boolean(document.querySelector('.wb-des-frame'))`);
  const serverAt = shownAt?.url ?? null;
  const own = await evaluate(`(() => { const a = [...document.querySelectorAll('.wb-des-bar a')].find((x) => x.target === '_blank'); return a ? { href: a.getAttribute('href'), rel: a.rel } : null; })()`);
  const why = serving ? '' : await evaluate(`document.querySelector('.wb-des-note')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`);
  say('5 server', serving && Boolean(shownAt?.drawn) && own?.href === serverAt && /noopener/.test(own?.rel ?? ''),
    serving ? `${chosen.server}: framed ${serverAt}, which drew ${shownAt?.drawn ?? 0} characters, ${((Date.now() - startedAt) / 1000).toFixed(1)} s after it was opened; Open in its own tab: ${own?.href}` : `${chosen.server}: ${why}`, await screenshot(`server-${chosen.server}`));

  // 6. A design with nothing to serve, when there is one.
  const empty = folders.find((n) => fs.readdirSync(path.join(ROOT, policy.folder, n)).every((f) => !policy.pages.extensions.includes(path.extname(f)) && f !== policy.readme && !fs.statSync(path.join(ROOT, policy.folder, n, f)).isDirectory()));
  if (empty) {
    await open(paths.design(empty));
    const text = await evaluate(`document.querySelector('.wb-des')?.textContent.replace(/\\s+/g, ' ').trim()`);
    say('6 nothing', text.includes(words.design.nothing), `${empty}: ${text}`, await screenshot(`nothing-${empty}`));
  } else say('6 nothing', true, 'every design has a page');

  // 7. The list at phone width.
  await size(390, 844, true);
  await open(paths.designs());
  const phone = await evaluate(`({ columns: getComputedStyle(document.querySelector('.wb-des-grid')).gridTemplateColumns.split(' ').length, scroll: document.documentElement.scrollWidth <= innerWidth })`);
  say('7 phone', phone.scroll, `${phone.columns} across, no sideways scroll: ${phone.scroll}`, await screenshot('phone'));

  // When the app stops, its design server stops with it.
  await app.stop();
  if (serverAt) {
    const still = await answers(new URL(serverAt).origin);
    say('8 stopped', !still, `${chosen.server}'s server at ${new URL(serverAt).origin} ${still ? 'still answers' : 'stopped with the app'}`);
  }
}

const args = process.argv.slice(2);
const flag = (/** @type {string} */ name, /** @type {string} */ fallback) => { const at = args.indexOf(name); return at >= 0 ? String(args[at + 1]) : fallback; };
const out = path.resolve(flag('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'designs-walk-'))));
fs.mkdirSync(out, { recursive: true });
try {
  await walk(out, args.includes('--break-glass'), { files: flag('--files', 'marks'), server: flag('--server', 'run-analysis') });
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
