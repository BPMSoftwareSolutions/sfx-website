#!/usr/bin/env node
// @ts-check
/**
 * A look at the plan page as a person sees it (designs/gcp-cluster/README.md). Chrome (the repository's own pipe
 * driver, headless, closed when the look ends) opens index.html from disk and writes screenshots of the whole page, top
 * to bottom, at a desktop and a phone width, light and dark, into the folder named: throwaway images, never the
 * design's. It prints each file, the page's height, anything the page threw, any part that runs wider than the window
 * outside a scrolling region, and any link to a part of the page that is not there. A walk, not a check: the owner's
 * eye judges it. Exit 1 when the page threw, a link is broken or a part runs off the side.
 *
 *   node designs/gcp-cluster/scripts/look.mjs <out-dir> [--width 1440,390] [--theme light|dark|both]
 *
 *   CHROME    the Chrome executable (default: Google Chrome in /Applications on a Mac)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!process.env.CHROME && fs.existsSync(MAC)) process.env.CHROME = MAC;
const { launch } = await import(pathToFileURL(path.join(HERE, '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const widths = (option('--width') ?? '1440,390').split(',').map(Number);
const theme = option('--theme') ?? 'both';
const out = args[0];
if (!out) {
  console.error('usage: node designs/gcp-cluster/scripts/look.mjs <out-dir> [--width 1440,390] [--theme light|dark|both]');
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });

const page = pathToFileURL(path.join(HERE, '../index.html')).href;
/** One image is at most this tall, so a long page comes as several. */
const SLICE = 5000;
/** Parts wider than the window that no scrolling region holds, and links to parts that are not there. */
const PROBE = `(() => {
  const w = window.innerWidth;
  const held = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
  const wide = [...document.querySelectorAll('main *')].filter((el) => el.getBoundingClientRect().right > w + 1 && !held(el)).slice(0, 5).map((el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''));
  const broken = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.getElementById(h.slice(1)));
  return JSON.stringify({ height: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth > w, wide, broken: [...new Set(broken)], dark: matchMedia('(prefers-color-scheme: dark)').matches });
})()`;

let failed = false;
for (const t of theme === 'both' ? ['light', 'dark'] : [theme]) {
  const browser = await launch({ args: t === 'dark' ? ['--force-dark-mode', '--blink-settings=preferredColorScheme=0'] : ['--blink-settings=preferredColorScheme=1'] });
  try {
    for (const width of widths) {
      const first = await browser.page({ width, height: 900, reducedMotion: true });
      await first.goto(page);
      const seen = JSON.parse(await first.evaluate(PROBE));
      await first.close();
      if ((t === 'dark') !== seen.dark) console.log(`  (the browser did not take the ${t} scheme: these images are ${seen.dark ? 'dark' : 'light'})`);
      const slices = Math.ceil(seen.height / SLICE);
      const view = await browser.page({ width, height: Math.min(SLICE, seen.height), reducedMotion: true });
      await view.goto(page);
      for (let i = 0; i < slices; i++) {
        await view.evaluate(`window.scrollTo(0, ${i * SLICE})`);
        await view.sleep(120);
        const file = path.join(out, `${t}-${width}-${String(i + 1).padStart(2, '0')}.png`);
        await view.screenshot(file);
        console.log(file);
      }
      const threw = view.errors.slice();
      await view.close();
      console.log(`  ${t}, ${width} px wide: ${seen.height} px tall, ${slices} image${slices === 1 ? '' : 's'}` + (seen.sideways ? '; THE PAGE SCROLLS SIDEWAYS' : '') + (seen.wide.length ? `; wider than the window: ${seen.wide.join(', ')}` : '') + (seen.broken.length ? `; links to nothing: ${seen.broken.join(', ')}` : '') + (threw.length ? `; threw: ${threw.join(' | ')}` : ''));
      if (seen.sideways || seen.wide.length || seen.broken.length || threw.length) failed = true;
    }
  } finally {
    await browser.close();
  }
}
process.exit(failed ? 1 : 0);
