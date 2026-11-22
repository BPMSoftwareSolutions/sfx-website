// @ts-check
/**
 * A look at an infographic as a person sees it: its page, built when asked for by a server of the look's own on a free port of this machine
 * (scripts/serve.mjs, closed when the look ends), opened in Chrome, and a screenshot written to the folder named (throwaway images, never the design's)
 * with what the page shows then printed beside it: the clock, the trace, the step, the caption, how many dots are out, the camera's view, and anything
 * the page threw. A walk, not a check: it shows the page drawing, and the owner's eye judges it. Exit 1 when the page throws.
 *
 *   node designs/infographic-layer/scripts/look.mjs <infographic-id> <out-dir> [seconds ... | --live <ms>] [--trace <id>] [--press <control>,...]
 *                                                    [--every <ms>] [--width <px>] [--height <px>] [--reduced] [--spatial <ms>] [--parity]
 *
 *   seconds    moments of the picked trace's path to look at; each opens the page at ?t=<seconds>, paused there
 *   --live     opens the page as a person does and looks after that many milliseconds of play
 *   --trace    opens on that trace
 *   --press    presses the page's controls in turn by the ids data/layer.json gives them (next, play, zoom-in, fit ...), a screenshot after each,
 *              --every milliseconds apart (default 1200)
 *   --settle   milliseconds a page opened at a moment is left before the screenshot, so the camera's glide ends (default 1300)
 *   --reduced  asks for less motion, as a person's device can
 *   --spatial  opens the infographic's Spatial view (the scene layer's page of it) and looks after that many milliseconds; with --trace, on that
 *              trace (the trace choice made), and with a moment, paused there
 *   --parity   draws the diagram it reads twice at rest, by the studio's renderer and by this layer, each onto a canvas in Chrome, and prints how
 *              many pixels differ (a look at the renderer, once per change to it: docs/testing.md rule 9)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadLayer } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const flag = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const live = option('--live'), trace = option('--trace'), press = option('--press'), every = Number(option('--every') ?? 1200);
const width = Number(option('--width') ?? 1440), height = Number(option('--height') ?? 900), spatial = option('--spatial');
const reduced = flag('--reduced'), parity = flag('--parity'), settle = Number(option('--settle') ?? 1300);
const [id, out, ...moments] = args;
if (!id || !out) { console.error('usage: look.mjs <infographic-id> <out-dir> [seconds ... | --live <ms>] [--trace <id>] [--press ids] [--parity] [--spatial <ms>]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const server = await start(0);
const browser = await launch(spatial ? { webgl: true } : {});
const page = await browser.page({ width, height, reducedMotion: reduced });
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** What the page shows now. */
const STATE = `(() => {
  const f = document.querySelector('[data-ig-figure]'); if (!f) return JSON.stringify({ page: document.title, figure: false });
  const svg = f.querySelector('[data-ig-svg]'), dots = [...svg.querySelectorAll('[data-ig-dot][data-ig-trail="0"]')].filter((d) => d.getAttribute('opacity') !== '0').length;
  const cur = f.querySelector('[data-ig-trace][aria-current]');
  return JSON.stringify({ trace: cur ? cur.textContent : null, step: f.querySelector('[data-ig-step]').textContent, caption: f.querySelector('[data-ig-caption]').hidden ? null : f.querySelector('[data-ig-caption]').textContent,
    dots, view: svg.getAttribute('viewBox'), off: svg.querySelectorAll('.is-off').length, playing: (f.querySelector('[data-ig-time="play"]') || {}).ariaPressed });
})()`;
let failed = false;
const shoot = async (/** @type {string} */ name) => {
  const file = path.join(out, `${name}-${width}.png`);
  await page.screenshot(file);
  const state = await page.evaluate(STATE);
  console.log(`${file}\n  ${state}`);
  if (page.errors.length) { console.log(`  errors: ${page.errors.join(' | ')}`); failed = true; }
};

if (parity) {
  // Both drawings at rest, each onto a canvas the size of its own units, and the pixels that differ by more than a little in any channel counted.
  await page.goto(`${server.url}`);
  const result = await page.evaluate(`(async () => {
    const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
    const [a, b] = await Promise.all([load(${JSON.stringify(`${server.url}today/${id}.svg`)}), load(${JSON.stringify(`${server.url}stills/${id}.svg`)})]);
    const w = a.naturalWidth, h = a.naturalHeight, px = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
    const pa = px(a), pb = px(b); let differ = 0, most = 0;
    for (let i = 0; i < pa.length; i += 4) { const d = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])); if (d > 24) differ += 1; most = Math.max(most, d); }
    return JSON.stringify({ size: [w, h, b.naturalWidth, b.naturalHeight], pixels: w * h, differ, share: differ / (w * h), most });
  })()`);
  console.log(`${id} parity: ${result}`);
  await page.goto(`${server.url}today/${id}.svg`); await page.screenshot(path.join(out, `${id}-today.png`));
  await page.goto(`${server.url}stills/${id}.svg`); await page.screenshot(path.join(out, `${id}-layer.png`));
} else if (spatial) {
  const q = [trace ? `choose=${loadLayer().layer.flow.choice}:${encodeURIComponent(trace)}` : '', moments.length ? `t=${moments[0]}` : ''].filter(Boolean).join('&');
  await page.goto(`${server.url}spatial/${id}${q ? `?${q}` : ''}`);
  await page.until('document.querySelector("[data-sl-figure][data-sl-ready]") || document.querySelector("[data-sl-failed]") || document.querySelector(".ig-found")', 30000).catch(() => null);
  await sleep(Number(spatial));
  const file = path.join(out, `${id}-spatial-${width}.png`);
  await page.screenshot(file);
  console.log(`${file}\n  ${await page.evaluate('JSON.stringify({ title: document.title, refused: !!document.querySelector(".ig-found"), caption: (document.querySelector("[data-sl-caption]") || {}).textContent || null })')}`);
  if (page.errors.length) { console.log(`  errors: ${page.errors.join(' | ')}`); failed = true; }
} else {
  const base = `${server.url}infographics/${encodeURIComponent(id)}`, q = trace ? `trace=${encodeURIComponent(trace)}` : '';
  const shots = live !== undefined ? [null] : moments.length ? moments.map(Number) : [null];
  for (const t of shots) {
    await page.goto(t === null ? `${base}${q ? `?${q}` : ''}` : `${base}?${[q, `t=${t}`].filter(Boolean).join('&')}`);
    await page.until('document.querySelector("[data-ig-figure][data-ig-ready]") || document.querySelector(".ig-found")', 30000).catch(() => null);
    await sleep(t === null ? Number(live ?? 600) : settle);
    await shoot(`${id}${trace ? `-${trace}` : ''}${t === null ? '-live' : `-t${t}`}`);
    for (const [k, control] of (press ? press.split(',') : []).entries()) {
      await page.evaluate(`(document.querySelector('[data-ig-time="${control}"]') || document.querySelector('[data-ig-tool="${control}"]') || { click() {} }).click()`);
      await sleep(every);
      await shoot(`${id}${trace ? `-${trace}` : ''}-press${k + 1}-${control}`);
    }
  }
}
await page.close();
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
