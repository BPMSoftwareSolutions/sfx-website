// @ts-check
/**
 * A look at an infographic beside the example it recreates: a region of the reference image, and the same region of the infographic's still drawing
 * scaled to the reference's size, side by side at a zoom, with a measuring grid in the reference's own pixels. Without --id it shows the reference
 * alone, to read its words and measure its boxes; with --sample it prints the reference's colors at points, to take a look's tokens from it.
 * Throwaway images, written to the folder named; a walk, not a check: the owner's eye judges parity.
 *
 *   node designs/infographic-layer/scripts/parity.mjs <reference.png> <out-dir> [--id <infographic>] [--place <x>,<y>,<scale>] [--theme light|dark]
 *                                                     [--zoom <n>] [--grid <px>] [--onion] [<name>=<x>,<y>,<w>,<h> ...]
 *   node designs/infographic-layer/scripts/parity.mjs <reference.png> --sample <name>=<x>,<y> ...
 *
 *   reference   the example, a PNG (its size read from its header)
 *   --id        the infographic drawn beside it, at rest, in the page's faces: its canvas scaled to the reference's width and height
 *   --place     instead, its canvas's corner at the reference's pixel x, y, each canvas unit that many reference pixels (a card drawn on its own,
 *               beside the region of the example it recreates: --place 0.5,104,0.5 puts a card with a 12-unit margin over a card at 6.5, 110)
 *   --zoom      how many screen pixels each reference pixel takes (default 2)
 *   --grid      a line every that many reference pixels, labelled every fifth (default 10; 0 for none)
 *   --onion     the drawing laid over the reference at half its opacity, in place of side by side
 *   regions     each written as <name>.png; none: the whole reference, as whole.png
 *   --sample    each point's color, the mean of the 3 × 3 pixels around it, as #rrggbb
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, DESIGN } from './layer.mjs';
import { start } from './serve.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const flag = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const id = option('--id'), theme = option('--theme'), zoom = Number(option('--zoom') ?? 2), grid = Number(option('--grid') ?? 10), onion = flag('--onion'), sample = flag('--sample');
const place = option('--place')?.split(',').map(Number);
if (place && (place.length !== 3 || place.some((v) => !Number.isFinite(v)))) { console.error('--place is <x>,<y>,<scale>'); process.exit(2); }
const [reference, ...rest] = args;
const out = sample ? undefined : rest.shift(), wanted = rest;
if (!reference || (!sample && !out)) { console.error('usage: parity.mjs <reference.png> <out-dir> [--id <infographic>] [--theme light|dark] [--zoom <n>] [--grid <px>] [--onion] [<name>=<x>,<y>,<w>,<h> ...]\n       parity.mjs <reference.png> --sample <name>=<x>,<y> ...'); process.exit(2); }
const bytes = fs.readFileSync(reference);
if (bytes.toString('ascii', 1, 4) !== 'PNG') { console.error(`${reference}: not a PNG`); process.exit(2); }
const W = bytes.readUInt32BE(16), H = bytes.readUInt32BE(20);
const named = (/** @type {string} */ r, /** @type {number} */ n) => { const [name, v] = r.split('='); const nums = (v ?? '').split(',').map(Number); if (nums.length !== n || nums.some((x) => !Number.isFinite(x))) { console.error(`${r}: expected <name>=${n === 2 ? '<x>,<y>' : '<x>,<y>,<w>,<h>'}`); process.exit(2); } return { name, nums }; };
const browser = await launch();

if (sample) {
  // The reference drawn on a canvas, read back pixel by pixel.
  const points = wanted.map((r) => named(r, 2));
  const page = await browser.page({ width: 200, height: 200 });
  await page.goto('about:blank');
  const found = await page.evaluate(`(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${bytes.toString('base64')}'; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return ${JSON.stringify(points)}.map(({ name, nums: [x, y] }) => {
      const d = g.getImageData(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3).data, s = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; }
      return name + ' ' + x + ',' + y + ' #' + s.map((v) => Math.round(v / (d.length / 4)).toString(16).padStart(2, '0')).join('');
    });
  })()`);
  console.log(found.join('\n'));
  await browser.close();
  process.exit(0);
}

const regions = wanted.length ? wanted.map((r) => { const { name, nums } = named(r, 4); return { name, box: nums }; }) : [{ name: 'whole', box: [0, 0, W, H] }];
fs.mkdirSync(/** @type {string} */ (out), { recursive: true });
const server = await start(0), origin = new URL(server.url).origin;
// The drawing inline, so it draws in the page's faces: the stylesheet's @font-face rules with each face's file read in, since a page opened from a
// file cannot load fonts from the server.
let svg = '', faces = '';
if (id) {
  const res = await fetch(`${server.url}stills/${encodeURIComponent(id)}.svg${theme ? `?theme=${theme}` : ''}`);
  svg = await res.text();
  if (!res.ok) { console.error(`${id}: ${res.status} ${svg}`); await browser.close(); await server.close(); process.exit(1); }
  const css = fs.readFileSync(path.join(DESIGN, 'styles/infographic.css'), 'utf8');
  faces = (css.match(/@font-face\{[^}]*\}/g) ?? []).map((rule) => rule.replace(/url\('([^']+)'\)/, (_, url) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, url)).toString('base64')})`)).join('\n');
}
try {
  for (const { name, box: [x, y, w, h] } of regions) {
    const vw = Math.round(w * zoom), vh = Math.round(h * zoom), gap = 16, label = 22;
    // The grid, in the reference's pixels: a faint line every --grid, a stronger one and its number every fifth.
    const lines = [];
    if (grid > 0) {
      for (let gx = Math.ceil(x / grid) * grid; gx <= x + w; gx += grid) { const major = gx % (grid * 5) === 0; lines.push(`<i class="${major ? 'M' : 'm'}" style="left:${(gx - x) * zoom}px;top:0;width:1px;height:100%"></i>${major ? `<b style="left:${(gx - x) * zoom + 2}px;top:2px">${gx}</b>` : ''}`); }
      for (let gy = Math.ceil(y / grid) * grid; gy <= y + h; gy += grid) { const major = gy % (grid * 5) === 0; lines.push(`<i class="${major ? 'M' : 'm'}" style="top:${(gy - y) * zoom}px;left:0;height:1px;width:100%"></i>${major ? `<b style="top:${(gy - y) * zoom + 2}px;left:2px">${gy}</b>` : ''}`); }
    }
    const placed = `position:absolute;left:${-x * zoom}px;top:${-y * zoom}px;width:${W * zoom}px;height:${H * zoom}px`;
    // The drawing stretched over the whole reference, or (--place) its canvas's corner at a point of it, at a scale.
    const [, , vbW, vbH] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '0 0 1 1').split(/\s+/).map(Number);
    const at = place ? `position:absolute;left:${(place[0] - x) * zoom}px;top:${(place[1] - y) * zoom}px;width:${vbW * place[2] * zoom}px;height:${vbH * place[2] * zoom}px` : placed;
    const drawing = id ? `<div class="d" style="${at}">${svg}</div>` : '';
    const view = (/** @type {string} */ inner, /** @type {string} */ caption) => `<figure><figcaption>${caption}</figcaption><div class="v">${inner}${lines.join('')}</div></figure>`;
    const ref = `<img src="data:image/png;base64,${bytes.toString('base64')}" style="${placed}">`;
    const panes = !id ? [view(ref, `${path.basename(reference)} ${x},${y} ${w}×${h}`)]
      : onion ? [view(`${ref}<div style="position:absolute;inset:0;opacity:.5">${drawing}</div>`, `${id} over the reference, half opacity`)]
        : [view(ref, `reference ${x},${y} ${w}×${h}`), view(drawing, `${id}${theme ? ` (${theme})` : ''}`)];
    const html = `<!doctype html><meta charset="utf-8"><base href="${origin}/"><style>${faces}
body{margin:0;padding:${gap}px;background:#fff;display:flex;gap:${gap}px;font:12px system-ui,sans-serif;color:#333}
figure{margin:0}figcaption{height:${label}px}
.v{position:relative;width:${vw}px;height:${vh}px;overflow:hidden;outline:1px solid #999}
.d>svg{width:100%;height:100%;display:block}
.v i{position:absolute;display:block;pointer-events:none}.v i.m{background:rgba(255,0,128,.18)}.v i.M{background:rgba(255,0,128,.45)}
.v b{position:absolute;font:600 10px system-ui,sans-serif;color:#e0006a;background:rgba(255,255,255,.75);padding:0 2px}
</style><body>${panes.join('')}`;
    const file = path.join(/** @type {string} */ (out), `.${name}-${process.pid}.html`);
    fs.writeFileSync(file, html);
    const page = await browser.page({ width: panes.length * (vw + gap) + gap, height: vh + label + gap * 2 });
    await page.goto(pathToFileURL(file).href);
    await page.evaluate('document.fonts.ready.then(() => Promise.all([...document.images, ...document.querySelectorAll("image")].map((i) => i.decode ? i.decode().catch(() => {}) : null)))');
    await page.sleep(id ? 800 : 100);
    await page.screenshot(path.join(/** @type {string} */ (out), `${name}.png`));
    fs.rmSync(file);
    await page.close();
    console.log(path.join(/** @type {string} */ (out), `${name}.png`));
  }
} finally {
  await browser.close();
  await server.close();
}
