// @ts-check
/**
 * A glyph of an infographic look, as an SVG a Craft app can read (SolidCraft's sketch.insert_svg, VectorCraft's import): each of its shapes as the
 * look draws it, on its 24-unit square, a stroke where the look strokes it and a fill where it fills it. The glyph is read where the look keeps it
 * (designs/infographic-layer/data/looks/<look>.json, its icons' glyphs), so a recipe that engraves the app's own icon takes it from the same source
 * the slides draw it from. It writes nothing but the SVG on standard output, or, with --into, the recipe's files member that holds it.
 *
 *   node designs/craft-suite/scripts/glyph.mjs <glyph> [--look <id>] [--stroke <width>]
 *   node designs/craft-suite/scripts/glyph.mjs <glyph> ... --into <recipe.json> [--dir <folder>]   each glyph as <folder>/<glyph>.svg in the recipe's files
 *
 *   --look    the look that keeps the glyph (default poster-icons)
 *   --stroke  the stroke width the SVG draws with, on the 24-unit square (default 1.5, the app's icons')
 *   --into    a recipe file whose files member takes each glyph's SVG (written back with its other members as they were)
 *   --dir     the folder of the recipe's files the glyphs go in (default icons)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './suite.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ f, /** @type {string} */ d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const look = option('--look', 'poster-icons'), stroke = Number(option('--stroke', '1.5')), into = option('--into', ''), dir = option('--dir', 'icons');
const names = args.filter((a) => !a.startsWith('--'));
if (!names.length || !(stroke > 0)) { console.error('usage: glyph.mjs <glyph> ... [--look <id>] [--stroke <width>] [--into <recipe.json> [--dir <folder>]]'); process.exit(2); }

const file = path.join(ROOT, 'designs/infographic-layer/data/looks', `${look}.json`);
if (!fs.existsSync(file)) { console.error(`no look ${look} (${path.relative(ROOT, file)})`); process.exit(2); }
/** Every glyph the look's tokens set, the later set over the earlier. */
const glyphs = Object.assign({}, ...JSON.parse(fs.readFileSync(file, 'utf8')).tokens.map((/** @type {any} */ t) => t.set?.icons?.glyphs ?? {}));

/** One glyph's SVG: its shapes, stroked or filled as the look paints them. @param {string} name */
function svgOf(name) {
  const g = glyphs[name];
  if (!g) { console.error(`${look} keeps no glyph ${name}`); process.exit(2); }
  const paint = (/** @type {any} */ s) => (s.paint === 'fill' ? 'fill="#000" stroke="none"' : `fill="none" stroke="#000" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"`);
  const shapes = g.shapes.map((/** @type {any} */ s) => {
    if (s.path) return `  <path d="${s.path}" ${paint(s)}/>`;
    if (s.circle) return `  <circle cx="${s.circle[0]}" cy="${s.circle[1]}" r="${s.circle[2]}" ${paint(s)}/>`;
    console.error(`${name}: a shape this tool does not write (${Object.keys(s).join(', ')})`); process.exit(2);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">\n${shapes.join('\n')}\n</svg>\n`;
}

if (!into) { for (const n of names) process.stdout.write(svgOf(n)); process.exit(0); }
const recipe = JSON.parse(fs.readFileSync(into, 'utf8'));
recipe.files = { ...(recipe.files ?? {}), ...Object.fromEntries(names.map((n) => [`${dir}/${n}.svg`, svgOf(n)])) };
fs.writeFileSync(into, `${JSON.stringify(recipe, null, 1)}\n`);
console.log(`${path.relative(process.cwd(), into)}: ${names.map((n) => `${dir}/${n}.svg`).join(', ')}`);
