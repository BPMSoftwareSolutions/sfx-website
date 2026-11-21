// @ts-check
// Usage: node --experimental-websocket designs/learning-studio-scene-builder/shots.mjs [--out <dir>] [example-id ...]
//
// The prototype as a browser draws it, for a look at each example's scene: every example (or the ones named) in Flat and then in Spatial
// (WebGL drawn on the CPU), opened from the files on disk in headless Chrome (scripts/learning/chrome.mjs). Prints each PNG, then every script
// and console error the page raised; exits 1 on a script error. On Node 22 and later --experimental-websocket is not needed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { devtools, launchChrome } from '../../scripts/learning/chrome.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = path.resolve(at >= 0 ? String(args[at + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'scene-builder-shots-')));
const named = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
const fixtures = fs.readFileSync(path.join(here, 'fixtures.js'), 'utf8');
const ids = [...fixtures.matchAll(/"id":"([a-z0-9-]+)","prompt"/g)].map((m) => m[1]).filter((id) => !named.length || named.includes(id));
fs.mkdirSync(out, { recursive: true });

/** @type {(() => unknown)[]} */
const cleanups = [];
const after = (/** @type {() => unknown} */ fn) => { cleanups.push(fn); };
let failed = false;
try {
  const browser = await devtools(await launchChrome(after, { webgl: true }), after);
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  for (const domain of ['Page', 'Runtime', 'Log']) await browser.send(`${domain}.enable`, {}, sessionId);
  await browser.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1200, deviceScaleFactor: 1, mobile: false }, sessionId);
  /** @param {string} expression */
  const evaluate = async (expression) => (await browser.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)).result?.value;
  for (const id of ids) {
    for (const mode of ['flat', 'spatial']) {
      const loaded = browser.next('Page.loadEventFired', sessionId, 60_000);
      await browser.send('Page.navigate', { url: `${pathToFileURL(path.join(here, 'prototype.html')).href}?example=${id}${mode === 'flat' ? '&mode=flat' : ''}` }, sessionId);
      await loaded;
      // The view asked for, as a person picks it: the Studio's script restores the last one picked, so it is picked again here.
      await evaluate(`(() => { const b = document.querySelector('#scene-mount > div:not([hidden]) [data-sp-mode="${mode}"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); })()`);
      // Drawn as a person sees it: fonts loaded, the Spatial scene built and framed by its camera.
      await evaluate(`document.fonts.ready.then(() => new Promise((done) => setTimeout(done, ${mode === 'spatial' ? 6000 : 1200})))`);
      await evaluate(`document.getElementById('scene-title')?.scrollIntoView({ block: 'start' })`);
      const { data } = await browser.send('Page.captureScreenshot', { format: 'png' }, sessionId);
      const file = path.join(out, `${id}-${mode}.png`);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(file);
    }
  }
  for (const e of browser.errors) console.log(`script error: ${e}`);
  for (const e of browser.consoleErrors) console.log(`console error: ${e}`);
  failed = browser.errors.length > 0;
} finally {
  for (const fn of cleanups.reverse()) await fn();
}
process.exit(failed ? 1 : 0);
