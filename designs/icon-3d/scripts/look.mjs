// @ts-check
/**
 * A look at an inventory's scene, or one of its objects, as a person sees it: its page, built by a server of the look's own on a free port of this
 * machine (closed when the look ends), opened in Chrome with WebGL, paused at each moment named, and a screenshot written to the folder named
 * (throwaway images, never the design's), with the clock and anything the page threw printed beside it. A walk, not a check: the owner's eye judges
 * it. Exit 1 when the page throws.
 *
 *   node designs/icon-3d/scripts/look.mjs <inventory>[/<item>] <out-dir> [seconds ... | --live <ms>] [--width <px>] [--height <px>] [--settle <ms>]
 *
 *   seconds  moments to look at, each opened at ?t=<seconds>, paused there; --live opens the page as a person does and looks after that long
 *   CHROME   the browser to drive, where it is not at the default path
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start } from './serve.mjs';
import { ROOT } from './icon.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ f, /** @type {string} */ d) => { const i = args.indexOf(f); return i >= 0 ? args.splice(i, 2)[1] : d; };
const live = option('--live', ''), width = Number(option('--width', '1440')), height = Number(option('--height', '900')), settle = Number(option('--settle', '2500'));
const [what, out, ...moments] = args;
if (!what || !out) { console.error('usage: look.mjs <inventory>[/<item>] <out-dir> [seconds ...] [--live <ms>] [--width <px>] [--height <px>] [--settle <ms>]'); process.exit(2); }
const [inv, item] = what.split('/');
fs.mkdirSync(out, { recursive: true });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const server = await start(0), browser = await launch({ webgl: true });
let threw = false;
try {
  for (const t of live ? ['live'] : moments.length ? moments : ['0']) {
    const page = await browser.page({ width, height, scripts: true });
    const at = item ? `objects/${encodeURIComponent(inv)}/${encodeURIComponent(item)}` : `inventories/${encodeURIComponent(inv)}`;
    await page.goto(`${server.url}${at}${live ? '' : `?t=${t}`}`);
    await page.until('document.querySelector("[data-sl-figure][data-sl-ready]") || document.querySelector("[data-sl-failed]")', 60000).catch(() => null);
    await sleep(live ? Number(live) : settle);
    const file = path.join(out, `${what.replace('/', '-')}-t${t}.png`);
    await page.screenshot(file);
    const said = await page.until(`JSON.stringify({ clock: document.querySelector('[data-sl-clock]')?.textContent ?? null, failed: !!document.querySelector('[data-sl-failed]') })`, 5000).catch(() => '{}');
    console.log(file); console.log(`  ${said}`);
    if (page.errors.length) { threw = true; console.log(`  threw: ${page.errors.join(' | ')}`); }
    await page.close();
  }
} finally {
  await browser.close(); await server.close();
}
process.exit(threw ? 1 : 0);
