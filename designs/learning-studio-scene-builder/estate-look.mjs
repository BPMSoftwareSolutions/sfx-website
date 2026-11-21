// @ts-check
// Usage: node --experimental-websocket designs/learning-studio-scene-builder/estate-look.mjs <scene-id> [--out <dir>] [--frames <n>]
//
// A composed estate scene (estate/<scene-id>.html, from compose.mjs) as Chrome draws it, WebGL on the CPU (scripts/learning/chrome.mjs): each
// of its states still (no motion, every light on: the end of its flow), and for each state that plays a flow, <n> frames while it plays
// (default 4, two seconds apart). Prints each PNG with the view's own account of what it shows, then every script and console error; exits 1
// on a script error. On Node 22 and later --experimental-websocket is not needed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { devtools, launchChrome } from '../../scripts/learning/chrome.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag, /** @type {string} */ fallback) => { const at = args.indexOf(flag); return at < 0 ? fallback : String(args[at + 1]); };
const id = args.find((a, i) => !a.startsWith('--') && !['--out', '--frames'].includes(args[i - 1]));
if (!id) { console.error('Usage: node --experimental-websocket designs/learning-studio-scene-builder/estate-look.mjs <scene-id> [--out <dir>] [--frames <n>]'); process.exit(2); }
const out = path.resolve(option('--out', '') || fs.mkdtempSync(path.join(os.tmpdir(), `estate-look-${id}-`)));
const frames = Number(option('--frames', '4'));
const data = fs.readFileSync(path.join(here, 'estate', `estate-data-${id}.js`), 'utf8');
const { screen } = JSON.parse(data.slice(data.indexOf('{'), data.lastIndexOf('}') + 1));
fs.mkdirSync(out, { recursive: true });

/** @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
const pause = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
let failed = false;
try {
  const browser = await devtools(await launchChrome(after, { webgl: true }), after);
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  /** @param {string} expression */
  const evaluate = async (expression) => (await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)).result?.value;
  /** Open the page at a state and wait until the view says it is ready. @param {string} query */
  const open = async (query) => {
    const loaded = browser.next('Page.loadEventFired', sessionId, 60_000);
    await browser.send('Page.navigate', { url: `${pathToFileURL(path.join(here, 'estate', `${id}.html`)).href}?${query}` }, sessionId);
    await loaded;
    for (let i = 0; i < 60 && !(await evaluate('!!(window.SFXEstateView && window.SFXEstateView.ready)')); i++) await pause(250);
  };
  /** @param {string} name */
  const shot = async (name) => {
    const { data: png } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
    const file = path.join(out, `${name}.png`);
    fs.writeFileSync(file, Buffer.from(png, 'base64'));
    const view = await evaluate('JSON.stringify(window.SFXEstateView && window.SFXEstateView.state ? window.SFXEstateView.state() : null)');
    const v = view ? JSON.parse(view) : {};
    console.log(`${file}  ${v ? `state ${v.state}, mode ${v.mode}, ${v.objects} objects, ${v.wires} wires, ${v.links} links, lit [${(v.lit ?? []).join(', ')}]` : ''}`);
  };
  for (const state of screen.states) {
    await open(`state=${encodeURIComponent(state.id)}&still=1`);
    await pause(1200);
    await shot(`${state.id}-still`);
    if (!state.set.flow) continue;
    await open(`state=${encodeURIComponent(state.id)}`);
    for (let f = 1; f <= frames; f++) {
      await pause(2000);
      await shot(`${state.id}-play-${f}`);
    }
  }
  for (const e of browser.errors) console.log(`script error: ${e}`);
  for (const e of browser.consoleErrors) console.log(`console error: ${e}`);
  failed = browser.errors.length > 0;
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
process.exit(failed ? 1 : 0);
