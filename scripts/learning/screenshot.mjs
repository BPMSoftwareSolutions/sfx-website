// @ts-check
/**
 * A Learning Studio page as a browser draws it, for the layout the crawls can't measure (a table's columns, how text
 * wraps, a phone width). It boots this app in-process with the fixture data and a fake identity the way the crawls do
 * (as page-weight.mjs does: a viewer with role workbench, the fake API on loopback, the real views, the public folder),
 * signs in, and screenshots one studio route in headless Chrome at each width asked for, printing each file and whether
 * the page scrolls sideways at that width.
 *
 *   node scripts/learning/screenshot.mjs <path> [--out <dir>] [--width 1440,390] [--height 1600] [--open <selector>] [--eval <expression>]
 *
 *   <path>    a route of the app, e.g. /admin/workbench/p/learning-studio/learning/courses/spring-bootcamp/source/architecture.md
 *             (a #fragment scrolls the page to it)
 *   --out     where the PNGs go, one per width (<route's last segment>-<width>.png); default: the system's temporary folder
 *   --width   comma-separated viewport widths; default 1440,390 (under 600 is drawn as a phone: touch, its viewport meta)
 *   --height  the viewport height; default 1600
 *   --open    open every <details> the CSS selector matches, in page order, before the shot, the first scrolled into view (a
 *             disclosure's script runs as when a person opens it, e.g. a Reveal flow drawing its figure)
 *   --eval    a JavaScript expression evaluated in the page after it settles; its value is printed as JSON
 *
 * Every script error the page raises is printed, and makes the command exit 1. It talks to Chrome over Node's WebSocket, built in
 * from Node 22; on Node 20 run it as node --experimental-websocket scripts/learning/screenshot.mjs ... In Git Bash, set
 * MSYS_NO_PATHCONV=1 first, or the shell rewrites a path that starts with / into a Windows path.
 *
 * The browser is the installed Chrome; CHROME names another executable. Widths are set through the DevTools protocol,
 * because headless Chrome lays a window narrower than 500px out at 500px. The app, a relay that adds the session cookie to
 * the browser's requests and Chrome's DevTools all listen on loopback only; Chrome runs with a throwaway profile; everything
 * started is stopped at the end, and nothing in the repository is written.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { defaultViewLoader } from '../../src/app.js';
import { PUBLIC_DIR } from '../../test/helpers/real-app.js';
import { bootIdentity, signIn } from '../../test/helpers/identity.js';
import { startApp } from '../../test/helpers/server-harness.js';

const CHROME = process.env.CHROME ?? {
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
}[/** @type {string} */ (process.platform)] ?? 'google-chrome';

/** What the run cleans up when it ends, in reverse. @type {(() => unknown)[]} */
const cleanups = [];
const context = { after: (/** @type {() => unknown} */ fn) => { cleanups.push(fn); } };

/** The value after a flag, or a default. @param {string[]} args @param {string} flag @param {string} fallback */
const option = (args, flag, fallback) => {
  const at = args.indexOf(flag);
  return at < 0 ? fallback : String(args[at + 1]);
};

/** Headless Chrome with a throwaway profile, stopped and removed at the end. @returns {Promise<string>} its DevTools address */
function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-chrome-'));
  const child = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', `--user-data-dir=${profile}`, '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  cleanups.push(async () => {
    child.kill();
    await exited;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  });
  return new Promise((resolve, reject) => {
    let said = '';
    child.stderr.on('data', (chunk) => {
      said += chunk;
      const listening = /DevTools listening on (ws:\/\/\S+)/.exec(said);
      if (listening) resolve(listening[1]);
    });
    child.on('error', reject);
    exited.then((code) => reject(new Error(`Chrome exited (${code}) before its DevTools listened`)));
  });
}

/** A DevTools protocol connection: commands, and the next event of a kind. @param {string} address */
function devtools(address) {
  const socket = new WebSocket(address);
  let last = 0;
  /** @type {Map<number, {resolve: (v: any) => void, reject: (e: Error) => void}>} */
  const pending = new Map();
  /** @type {{method: string, sessionId: string, resolve: (v: any) => void}[]} */
  const waiting = [];
  /** @type {string[]} */
  const errors = [];
  socket.addEventListener('message', (event) => {
    const m = JSON.parse(String(event.data));
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text ?? 'a script error');
    const call = m.id ? pending.get(m.id) : undefined;
    if (call) {
      pending.delete(m.id);
      if (m.error) call.reject(new Error(m.error.message));
      else call.resolve(m.result);
      return;
    }
    const at = waiting.findIndex((w) => w.method === m.method && w.sessionId === m.sessionId);
    if (at >= 0) waiting.splice(at, 1)[0].resolve(m.params);
  });
  const api = {
    errors,
    /** @param {string} method @param {Record<string, unknown>} [params] @param {string} [sessionId] @returns {Promise<any>} */
    send: (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      last += 1;
      pending.set(last, { resolve, reject });
      socket.send(JSON.stringify({ id: last, method, params, ...(sessionId ? { sessionId } : {}) }));
    }),
    /** @param {string} method @param {string} sessionId @returns {Promise<any>} */
    next: (method, sessionId) => new Promise((resolve) => { waiting.push({ method, sessionId, resolve }); }),
  };
  cleanups.push(() => socket.close());
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve(api));
    socket.addEventListener('error', () => reject(new Error(`No DevTools connection at ${address}`)));
  });
}

async function main() {
  const args = process.argv.slice(2);
  const route = args.find((a) => a.startsWith('/'));
  if (!route) throw new Error('Usage: node scripts/learning/screenshot.mjs <path> [--out <dir>] [--width 1440,390] [--height 1600]');
  const out = path.resolve(option(args, '--out', os.tmpdir()));
  const widths = option(args, '--width', '1440,390').split(',').map(Number);
  const height = Number(option(args, '--height', '1600'));
  const opens = option(args, '--open', '');
  const expression = option(args, '--eval', '');

  const { app } = await bootIdentity(/** @type {any} */ (context), startApp, { roles: ['workbench'], boot: { loadView: defaultViewLoader(), publicDir: PUBLIC_DIR } });
  const { cookie } = await signIn(app);

  // The browser carries no session of its own: the relay adds the signed-in viewer's cookie to every request it forwards.
  const relay = http.createServer((req, res) => {
    const upstream = http.request(
      { host: '127.0.0.1', port: app.port, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${app.port}`, cookie } },
      (answer) => { res.writeHead(answer.statusCode ?? 502, answer.headers); answer.pipe(res); },
    );
    upstream.on('error', () => res.destroy());
    req.pipe(upstream);
  });
  await new Promise((resolve) => relay.listen(0, '127.0.0.1', () => resolve(undefined)));
  cleanups.push(() => new Promise((resolve) => { relay.closeAllConnections(); relay.close(() => resolve(undefined)); }));
  const url = `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (relay.address()).port}${route}`;

  const browser = await devtools(await launchChrome());
  const name = decodeURIComponent(route.split('#')[0].split('?')[0].split('/').filter(Boolean).pop() ?? 'page').replace(/[^A-Za-z0-9._-]/g, '_');
  fs.mkdirSync(out, { recursive: true });
  for (const width of widths) {
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
    await browser.send('Page.enable', {}, sessionId);
    await browser.send('Runtime.enable', {}, sessionId);
    await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 }, sessionId);
    const loaded = browser.next('Page.loadEventFired', sessionId);
    await browser.send('Page.navigate', { url }, sessionId);
    await loaded;
    // Drawn as a person sees it: the fonts loaded and the page's entrance animations and transitions finished (looping
    // ones never do, and no wait is longer than three seconds).
    const { result } = await browser.send('Runtime.evaluate', {
      expression: `document.fonts.ready
        .then(() => Promise.race([
          Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))),
          new Promise((done) => setTimeout(done, 3000)),
        ]))
        .then(() => [innerWidth, document.documentElement.scrollWidth])`,
      awaitPromise: true, returnByValue: true,
    }, sessionId);
    const [viewport, page] = result.value;
    if (opens) {
      await browser.send('Runtime.evaluate', { expression: `(() => { const all = [...document.querySelectorAll(${JSON.stringify(opens)})]; all.forEach((d) => { d.open = true; }); if (all[0]) all[0].scrollIntoView({ block: 'start' }); })()`, returnByValue: true }, sessionId);
      await browser.send('Runtime.evaluate', { expression: 'new Promise((done) => setTimeout(done, 1500))', awaitPromise: true }, sessionId);
    }
    if (expression) {
      const answer = await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      console.log(JSON.stringify(answer.exceptionDetails ? { error: answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text } : answer.result.value));
    }
    const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${name}-${width}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    await browser.send('Target.closeTarget', { targetId });
    console.log(`${file}  viewport ${viewport}px, page ${page}px wide${page > viewport ? ': scrolls sideways' : ''}`);
  }
  for (const e of browser.errors) console.log(`script error: ${e}`);
  return browser.errors.length;
}

let failed = 0;
try {
  failed = await main();
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
process.exit(failed ? 1 : 0);
