// @ts-check
/**
 * Records a face's metrics from Chrome, for a look that names it: each character's advance at 1000 px in each weight, and the height of its capitals
 * (contracts/metrics.draft.schema.json). The renderer lays out text with them and the checks measure every line with them, so they are recorded from
 * the same file the pages load (fonts/), in the browser the pages are drawn in.
 *
 *   node designs/infographic-layer/scripts/metrics.mjs <font.woff2> <family> <out.json> [--weights 400,500,600,700,800,900]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './layer.mjs';

const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
const args = process.argv.slice(2);
const at = args.indexOf('--weights'), weights = at >= 0 ? args.splice(at, 2)[1].split(',').map(Number) : [400, 500, 600, 700, 800, 900];
const [font, family, out] = args;
if (!font || !family || !out) { console.error('usage: metrics.mjs <font.woff2> <family> <out.json> [--weights 400,500,...]'); process.exit(2); }
// Printable ASCII, then the punctuation and signs the layer's words use.
const chars = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ...'·–—‘’“”…×→←↔•©®™°±²³µ÷é'];
const data = fs.readFileSync(font).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${data}) format('woff2');font-weight:100 900}</style><body>`;
const file = path.join(path.dirname(path.resolve(out)), `.metrics-${process.pid}.html`);
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, html);
const browser = await launch();
try {
  const page = await browser.page({ width: 400, height: 200 });
  await page.goto(pathToFileURL(file).href);
  const recorded = await page.evaluate(`(async () => {
    const weights = ${JSON.stringify(weights)}, chars = ${JSON.stringify(chars)}, family = ${JSON.stringify(family)};
    for (const w of weights) await document.fonts.load(w + ' 1000px "' + family + '"');
    const ctx = document.createElement('canvas').getContext('2d'), faces = {}, capHeight = {};
    for (const w of weights) {
      ctx.font = w + ' 1000px "' + family + '"';
      if (!document.fonts.check(ctx.font)) throw new Error(family + ' ' + w + ' did not load');
      faces[w] = Object.fromEntries(chars.map((c) => [c, Math.round(ctx.measureText(c).width)]));
      capHeight[w] = Math.round(ctx.measureText('H').actualBoundingBoxAscent);
    }
    return { faces, capHeight };
  })()`);
  const doc = {
    $schema: '../../contracts/metrics.draft.schema.json',
    $comment: `Advance widths of ${family} at 1000 px, recorded from Chrome by scripts/metrics.mjs from ${path.relative(ROOT, path.resolve(font)).replaceAll('\\', '/')}. Keys: weight, i for italic.`,
    family, unitsPerEm: 1000, faces: recorded.faces, capHeight: recorded.capHeight,
  };
  fs.writeFileSync(out, `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`${out}: ${weights.length} weights, ${chars.length} characters each; capitals ${JSON.stringify(recorded.capHeight)}`);
} finally {
  await browser.close();
  fs.rmSync(file, { force: true });
}
