// @ts-check
/**
 * A look at the GCP latency workbench design as a person sees it: the design's server (on a free port, closed when the look ends), Chrome (the
 * repository's own pipe driver, headless, closed when the look ends) and a screenshot of each page and state, written to the folder named (throwaway
 * images, never the design's). Hover and clicks use the browser's own mouse, never events fired at an element. Prints each file with what the page
 * shows then, and anything the page threw. A walk, not a check: the owner's eye judges it. Exit 1 when a page threw.
 *
 *   node designs/gcp-latency/scripts/look.mjs <out-dir> [--only review,observed,fixture,change,plan,probes,probe-error,probe-fixture,control,control-none,control-phone,verify,phone] [--theme dark|light|both] [--width 1440] [--height 900]
 *
 *   CHROME    the Chrome executable (default: Google Chrome in /Applications on a Mac)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './engine.mjs';
import { start } from './serve.mjs';

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!process.env.CHROME && fs.existsSync(MAC)) process.env.CHROME = MAC;
const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const only = option('--only')?.split(','), theme = option('--theme'), width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900);
const out = args[0];
if (!out) { console.error('usage: node designs/gcp-latency/scripts/look.mjs <out-dir> [--only review,observed,fixture,change,plan,probes,probe-error,probe-fixture,control,control-none,control-phone,verify,phone] [--theme dark|light|both] [--width 1440] [--height 900]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const DRAWN = `!!document.querySelector('.gl-tabs') || !!document.querySelector('.gl-review')`;
/** Where an element is, for the mouse. */
const centre = (/** @type {string} */ sel) => `(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r ? JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 }) : ''; })()`;
/** @typedef {{ evaluate: (s: string) => Promise<any>, until: (s: string, ms?: number) => Promise<any>, sleep: (ms: number) => Promise<void>, goto: (u: string) => Promise<void>, mouse: (k: string, x: number, y: number) => Promise<void> }} Page */
/** Move the mouse onto an element, and click it if asked. @param {Page} page @param {string} sel @param {boolean} [press] */
async function point(page, sel, press = false) {
  await page.evaluate(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: 'center' })`);
  await page.sleep(150);
  const at = await page.evaluate(centre(sel));
  if (!at) throw new Error(`nothing at ${sel}`);
  const { x, y } = JSON.parse(at);
  await page.mouse('mouseMoved', x, y);
  if (press) { await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y); }
  await page.sleep(press ? 500 : 250);
}

/** @type {{ name: string, themes: string[], address: string, w?: number, take: (page: Page, shot: (suffix?: string) => Promise<void>) => Promise<void> }[]} */
const LOOKS = [
  { name: 'review', themes: ['dark', 'light'], address: '', async take(page, shot) { await shot(); await point(page, '.gl-product-levers li'); await shot('tip'); } },
  { name: 'observed', themes: ['dark', 'light'], address: 'prototype.html#case=compute-api-404&tab=path', async take(page, shot) {
    await shot();
    await point(page, '#hop-ingress-probe'); await shot('hover');
    await point(page, '#hop-ingress-probe', true); await page.until(`!!document.getElementById('hop-detail')`); await page.sleep(700); await shot('hop');
    await point(page, '#gl-tabbtn-findings', true); await page.until(`!!document.querySelector('.gl-finding')`); await page.sleep(300); await shot('findings');
    await point(page, '.gl-finding .gl-plot'); await shot('readout');
  } },
  { name: 'fixture', themes: ['dark'], address: 'prototype.html#case=settlement-closing-hour&tab=path', async take(page, shot) {
    await shot();
    await point(page, '.gl-wf-seg.has-cause'); await shot('segment');
    await point(page, '#hop-dispatch', true); await page.until(`!!document.getElementById('hop-detail')`); await page.sleep(700); await shot('hop');
  } },
  { name: 'change', themes: ['dark', 'light'], address: 'prototype.html#case=settlement-closing-hour&tab=change', async take(page, shot) {
    await shot();
    await point(page, '.gl-change-bar .gl-btn-primary', true); await page.until(`!!document.querySelector('.gl-effect-head')`); await page.sleep(400); await shot('proposal');
    await page.evaluate(`document.querySelector('.gl-diff')?.scrollIntoView({ block: 'start' })`); await page.sleep(200); await shot('code');
  } },
  { name: 'plan', themes: ['dark'], address: 'prototype.html#case=settlement-closing-hour&tab=change&run-min=7&run-cpu=2&run-boost=1&gke-max=16&gke-target=60&gke-cpu=1&profile-ttl=3600', async take(page, shot) {
    await point(page, '[data-act="plan"][data-to="1"]', true); await page.until(`!!document.querySelector('.gl-plan-answer')`); await shot('planned');
    await point(page, '[data-act="plan"][data-to="2"]', true); await point(page, '[data-act="plan"][data-to="3"]', true); await shot('applied');
    await page.evaluate(`location.hash = location.hash.replace('run-min=7', 'run-min=14')`); await page.sleep(800); await page.until(`!!document.querySelector('.gl-effect-head')`);
    await page.evaluate(`document.querySelector('.gl-moves')?.scrollIntoView({ block: 'center' })`); await shot('too-many');
  } },
  { name: 'probes', themes: ['dark', 'light'], address: 'prototype.html#case=compute-api-404&tab=probes&probe=probe-404', async take(page, shot) {
    await page.until(`!!document.querySelector('.gl-pe-ok')`, 20000); await shot();
    await point(page, '[data-act="probe-run"]', true); await page.until(`!!document.querySelector('.gl-pe-result .gl-chart')`, 20000); await page.sleep(300);
    await page.evaluate(`document.querySelector('.gl-pe-result').scrollIntoView({ block: 'start' })`); await page.sleep(200); await shot('ran');
    await page.evaluate(`document.getElementById('gl-pe-out').scrollIntoView({ block: 'start' })`); await page.sleep(200); await shot('compiled');
  } },
  { name: 'probe-error', themes: ['dark'], address: `prototype.html#case=compute-api-404&tab=probes&src=${encodeURIComponent('probe test "A probe with mistakes"\nfrom metric serviceruntime.googleapis.com/api/request_count on consumed_api\nwhere servce = "compute.googleapis.com"\nwindow last 1d\nalign p50 every 1h\nreduce sum by')}`, async take(page, shot) {
    await page.until(`!!document.querySelector('.gl-pe-err')`, 20000); await shot();
    await point(page, '#gl-pe-text'); await page.sleep(100);
  } },
  { name: 'probe-fixture', themes: ['dark'], address: 'prototype.html#case=settlement-closing-hour&tab=probes&probe=p99', async take(page, shot) {
    await page.until(`!!document.querySelector('.gl-pe-ok')`, 20000);
    await point(page, '[data-act="probe-run"]', true); await page.until(`!!document.querySelector('.gl-pe-result .gl-chart')`, 20000); await page.sleep(300);
    await page.evaluate(`document.querySelector('.gl-pe-result').scrollIntoView({ block: 'start' })`); await page.sleep(200); await shot('ran');
    await page.evaluate(`document.querySelector('#gl-pe-out .gl-diff')?.scrollIntoView({ block: 'center' })`); await page.sleep(200); await shot('alert');
    await point(page, '.gl-probe-item[href*="health"]', true); await page.until(`location.hash.includes('health') && !!document.querySelector('.gl-pe-ok')`, 20000);
    await point(page, '[data-act="probe-run"]', true); await page.until(`!!document.querySelector('.gl-state-build')`, 20000); await page.sleep(200); await shot('request');
  } },
  { name: 'control', themes: ['dark', 'light'], address: 'prototype.html#case=settlement-closing-hour&tab=control', async take(page, shot) {
    await page.until(`!!document.querySelector('.gl-round')`, 20000); await shot();
    await point(page, '.gl-round-waiting .gl-btn-primary', true); await page.until(`document.querySelectorAll('.gl-round').length === 2`, 20000); await page.sleep(300);
    await page.evaluate(`document.getElementById('round-2').scrollIntoView({ block: 'center' })`); await page.sleep(200); await shot('approved');
    await point(page, '#round-1 .gl-round-plan summary', true); await shot('plan');
    await point(page, '.gl-seg-links a[href*="within-limits"]', true); await page.until(`location.hash.includes('within-limits') && !!document.querySelector('.gl-round-waiting')`, 20000); await page.sleep(300);
    await page.evaluate(`document.querySelector('.gl-round-waiting').scrollIntoView({ block: 'center' })`); await page.sleep(200); await shot('budget');
    await point(page, '.gl-round-waiting .gl-btn-primary', true); await page.until(`!!document.querySelector('.gl-round-holds')`, 20000); await page.sleep(300); await shot('holds');
    await point(page, '[data-chart="controller"] .gl-plot'); await shot('chart');
    await page.evaluate(`document.querySelector('.gl-ctl-moves').scrollIntoView({ block: 'center' })`); await page.sleep(200); await point(page, '.gl-ctl-move .gl-lever-label'); await shot('moves');
  } },
  { name: 'control-none', themes: ['dark'], address: 'prototype.html#case=compute-api-404&tab=control', async take(page, shot) { await shot(); } },
  { name: 'control-phone', themes: ['dark'], w: 390, address: 'prototype.html#case=settlement-closing-hour&tab=control&mode=within-limits&approved=1', async take(page, shot) { await page.until(`!!document.querySelector('.gl-round-holds')`, 20000); await shot(); await page.evaluate(`document.getElementById('round-4').scrollIntoView({ block: 'start' })`); await page.sleep(200); await shot('round'); } },
  { name: 'verify', themes: ['dark'], address: 'prototype.html#case=compute-api-404&tab=verify', async take(page, shot) { await shot(); } },
  { name: 'phone', themes: ['dark'], w: 390, address: 'prototype.html#case=settlement-closing-hour&tab=path', async take(page, shot) { await shot(); } },
];

const server = /** @type {any} */ (await start({ port: 0 }));
const browser = await launch();
let threw = false;
try {
  for (const look of LOOKS.filter((l) => !only || only.includes(l.name))) {
    for (const t of theme && theme !== 'both' ? [theme] : look.themes) {
      const w = look.w ?? width;
      const page = await browser.page({ width: w, height });
      const [file, hash] = look.address.split('#');
      const address = `${server.url}${file}?theme=${t}${hash ? `#${hash}` : ''}`;
      await page.goto(address);
      await page.until(DRAWN, 30000);
      await page.sleep(500);
      /** @param {string} [suffix] */
      const shot = async (suffix) => {
        const name = path.join(out, `${[look.name, suffix, t].filter(Boolean).join('-')}-${w}x${height}.png`);
        await page.screenshot(name);
        const seen = await page.evaluate(`JSON.stringify({ hash: location.hash.slice(0, 60), tab: document.querySelector('.gl-tab.is-on')?.textContent?.trim(), findings: document.querySelectorAll('.gl-finding').length, overflow: document.documentElement.scrollWidth > innerWidth })`);
        console.log(`${name}  ${seen}`);
      };
      await look.take(page, shot);
      if (page.errors.length) { threw = true; console.log(`${look.name} ${t} threw: ${page.errors.join(' | ')}`); }
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(threw ? 'A page threw.' : 'No page threw.');
process.exit(threw ? 1 : 0);
