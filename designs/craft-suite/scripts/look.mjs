// @ts-check
/**
 * A look at the craft suite's review page as a person sees it: the page, served by a server of the look's own on a free port of this machine
 * (scripts/serve.mjs, closed when the look ends), opened in Chrome at a width and a theme, scrolled to each place named, and a screenshot of each
 * written to the folder named (throwaway images, never the design's). Beside each it prints what the page shows: its title, its pieces, and how many
 * of its images, videos and sounds loaded, naming any that did not. A walk, not a check: the owner's eye judges the page. Exit 1 when an image,
 * video or sound fails to load or the page throws.
 *
 *   CHROME=<chrome> node designs/craft-suite/scripts/look.mjs <out-dir> [--width 1440] [--height 900] [--theme dark|light] [--at top,featured,apps,app-filmcraft,...]
 *
 *   --at   the places to look at, each a section or element id of the page (top: the page's head); default top,featured,chain,apps,next
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './suite.mjs';
import { start } from './serve.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ f, /** @type {string} */ d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const width = Number(option('--width', '1440')), height = Number(option('--height', '900')), theme = option('--theme', 'dark');
const places = option('--at', 'top,featured,chain,apps,next').split(',').filter(Boolean);
const [out] = args;
if (!out) { console.error('usage: look.mjs <out-dir> [--width 1440] [--height 900] [--theme dark|light] [--at top,featured,...]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const server = /** @type {any} */ (await start(0));
const browser = await launch();
const page = await browser.page({ width, height });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** What the page shows: its title, its pieces, and every image, video and sound that has loaded or has not. */
const STATE = `(() => {
  const imgs = [...document.images], vids = [...document.querySelectorAll('video')], auds = [...document.querySelectorAll('audio')];
  const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src'));
  const pending = imgs.filter((i) => !i.complete).length;
  const badMedia = [...vids, ...auds].filter((m) => m.error).map((m) => m.getAttribute('src'));
  return JSON.stringify({ title: document.title, theme: document.documentElement.getAttribute('data-theme'), pieces: document.querySelectorAll('.cs-piece').length,
    apps: document.querySelectorAll('.cs-app').length, notMade: document.querySelectorAll('.cs-not-made, .cs-out-missing').length,
    images: imgs.length, broken, pending, videos: vids.length, sounds: auds.length, badMedia, overflowX: document.documentElement.scrollWidth > innerWidth });
})()`;
let failed = false;
try {
  await page.goto(`${server.url}?theme=${encodeURIComponent(theme)}`);
  // A person scrolling sees every lazy image load; the look loads them all at once, so the count is the whole page's and the page has settled
  // before a place is scrolled to.
  await page.evaluate(`document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; })`);
  await page.until(`[...document.images].every((i) => i.complete) || null`, 90000).catch(() => null);
  await page.evaluate(`Promise.all([...document.querySelectorAll('video, audio')].map((m) => new Promise((r) => { if (m.readyState >= 1 || m.error) return r(); m.addEventListener('loadedmetadata', r, { once: true }); m.addEventListener('error', r, { once: true }); m.load(); setTimeout(r, 8000); })))`);
  const state = JSON.parse(await page.evaluate(STATE));
  console.log(`${server.url} at ${width}x${height}, ${theme}\n  ${JSON.stringify(state)}`);
  if (state.broken.length || state.badMedia.length || page.errors.length) failed = true;
  if (page.errors.length) console.log(`  the page threw: ${page.errors.join(' | ')}`);
  for (const place of places) {
    await page.evaluate(place === 'top' ? 'scrollTo(0, 0)' : `(document.getElementById(${JSON.stringify(place)}) || document.body).scrollIntoView({ block: 'start' })`);
    await sleep(1500);
    const file = path.join(out, `${place}-${theme}-${width}.png`);
    await page.screenshot(file);
    console.log(`  ${file}`);
  }
} finally {
  await page.close();
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
