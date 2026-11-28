// @ts-check
/**
 * A traced look at part of an image supplied to the design, for drawing a cut-out's polygons (a recipe's crop.cut add and subtract,
 * contracts/recipe.draft.schema.json): the region scaled up under a grid of the image's own pixels, labelled every <step>, and, given a recipe, its
 * crop (white), Object Selection's rectangle (blue) or the traced outline it starts from (yellow), the polygons it adds (green) and subtracts (red),
 * all placed in image pixels. So a polygon is
 * read off the grid and seen against the picture before PhotoCraft cuts it. Chrome draws it, headless, into a throwaway file, never the design's;
 * nothing it draws is kept.
 *
 *   node designs/infographic-layer/scripts/trace.mjs <image> <x> <y> <w> <h> <out.png> [--scale <n>] [--step <px>] [--recipe <recipe.json>]
 *   node designs/infographic-layer/scripts/trace.mjs --recipe <recipe.json> <out.png> [--scale <n>] [--step <px>] [--pad <px>]
 *
 * <image> is a path in the design, as crop.from names it, or on disk; the second form looks at the recipe's own crop, padded (default 12 px).
 * --scale defaults to 3 and --step to 10. CHROME names Chrome (default: macOS's).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN } from './layer.mjs';

const args = process.argv.slice(2);
/** @param {string} name */
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const scale = Number(option('--scale') ?? 3), step = Number(option('--step') ?? 10), pad = Number(option('--pad') ?? 12);
const recipePath = option('--recipe');
const recipe = recipePath ? JSON.parse(fs.readFileSync(recipePath, 'utf8')) : null;
/** @type {string} */ let image; /** @type {number[]} */ let box; /** @type {string} */ let out;
if (args.length === 6) { image = args[0]; box = args.slice(1, 5).map(Number); out = args[5]; }
else if (args.length === 1 && recipe?.crop) {
  const [x, y] = recipe.crop.at, { width, height } = recipe.document;
  image = recipe.crop.from; box = [x - pad, y - pad, width + 2 * pad, height + 2 * pad]; out = args[0];
} else { console.error('usage: trace.mjs <image> <x> <y> <w> <h> <out.png> [--scale n] [--step px] [--recipe r.json] | --recipe r.json <out.png> [--pad px]'); process.exit(2); }
if (!(scale > 0 && step > 0) || box.some((v) => !Number.isFinite(v))) { console.error('the region, --scale and --step are numbers'); process.exit(2); }
const file = fs.existsSync(path.join(DESIGN, image)) ? path.join(DESIGN, image) : path.resolve(image);
const png = fs.readFileSync(file);
if (png.toString('ascii', 1, 4) !== 'PNG') { console.error(`${image}: not a PNG`); process.exit(2); }
const [W, H] = [png.readUInt32BE(16), png.readUInt32BE(20)];

const [bx, by, bw, bh] = box, margin = 34;
const PW = Math.round(bw * scale) + margin, PH = Math.round(bh * scale) + margin;
/** image pixels to page pixels */
const px = (/** @type {number} */ x) => (margin + (x - bx) * scale).toFixed(1), py = (/** @type {number} */ y) => (margin + (y - by) * scale).toFixed(1);
const parts = [];
parts.push(`<image href="${pathToFileURL(file).href}" x="${px(0)}" y="${py(0)}" width="${W * scale}" height="${H * scale}" style="image-rendering:pixelated"/>`);
for (let x = Math.ceil(bx / step) * step; x <= bx + bw; x += step) {
  const major = x % (step * 5) === 0;
  parts.push(`<line x1="${px(x)}" y1="${margin}" x2="${px(x)}" y2="${PH}" stroke="${major ? '#fff' : '#0ff'}" stroke-opacity="${major ? 0.55 : 0.28}" stroke-width="1"/>`);
  parts.push(`<text x="${px(x)}" y="${margin - 8}" font-size="${major ? 12 : 9}" text-anchor="middle" transform="rotate(-50 ${px(x)} ${margin - 8})">${x}</text>`);
}
for (let y = Math.ceil(by / step) * step; y <= by + bh; y += step) {
  const major = y % (step * 5) === 0;
  parts.push(`<line x1="${margin}" y1="${py(y)}" x2="${PW}" y2="${py(y)}" stroke="${major ? '#fff' : '#0ff'}" stroke-opacity="${major ? 0.55 : 0.28}" stroke-width="1"/>`);
  parts.push(`<text x="${margin - 3}" y="${Number(py(y)) + 4}" font-size="${major ? 12 : 9}" text-anchor="end">${y}</text>`);
}
if (recipe?.crop) {
  const [ox, oy] = recipe.crop.at, cut = recipe.crop.cut ?? {};
  const poly = (/** @type {number[][]} */ p) => p.map(([x, y]) => `${px(x + ox)},${py(y + oy)}`).join(' ');
  parts.push(`<rect x="${px(ox)}" y="${py(oy)}" width="${recipe.document.width * scale}" height="${recipe.document.height * scale}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 4"/>`);
  if (cut.object) { const [x, y, w, h] = cut.object; parts.push(`<rect x="${px(x + ox)}" y="${py(y + oy)}" width="${w * scale}" height="${h * scale}" fill="none" stroke="#39f" stroke-width="2"/>`); }
  for (const p of cut.lasso ? [cut.lasso] : []) parts.push(`<polygon points="${poly(p)}" fill="#ff0" fill-opacity="0.12" stroke="#ff0" stroke-width="2"/>`);
  for (const p of cut.add ?? []) parts.push(`<polygon points="${poly(p)}" fill="#0f0" fill-opacity="0.16" stroke="#0f0" stroke-width="2"/>`);
  for (const p of cut.subtract ?? []) parts.push(`<polygon points="${poly(p)}" fill="#f00" fill-opacity="0.22" stroke="#f33" stroke-width="2"/>`);
  for (const p of recipe.crop.outline ? [recipe.crop.outline] : []) parts.push(`<polygon points="${poly(p)}" fill="none" stroke="#0f0" stroke-width="2"/>`);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}" font-family="Menlo, monospace" fill="#ddd">
<defs><clipPath id="c"><rect x="${margin}" y="${margin}" width="${PW - margin}" height="${PH - margin}"/></clipPath></defs>
<rect width="${PW}" height="${PH}" fill="#111"/><g clip-path="url(#c)">${parts.filter((p) => !p.startsWith('<text')).join('')}</g>${parts.filter((p) => p.startsWith('<text')).join('')}</svg>`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-'));
const page = path.join(dir, 'trace.html');
fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#111}</style>${svg}`);
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${path.join(dir, 'profile')}`,
  `--window-size=${PW},${PH}`, `--screenshot=${path.resolve(out)}`, pathToFileURL(page).href], { stdio: 'ignore' });
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${out}: ${image} [${box.join(', ')}] at ×${scale}, grid every ${step} px${recipe ? `, ${recipe.id}'s cut` : ''}`);
