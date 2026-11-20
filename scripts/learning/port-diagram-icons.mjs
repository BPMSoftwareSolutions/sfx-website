// Moves the teaching diagrams' visual literals out of the renderer's code and into its theme (policy/learning-diagram-theme), so a
// new icon is data under the theme's contract, never a code change. The owner, 2026-11-19, on the icons in src/lib/learning-diagram.js:
// "These should be contractual to leave room for variability without code changes, and to facilitate our standard contract
// testing/governance." Run once, from the repository root, with Node alone, against the revision whose renderer still held them:
//
//   node scripts/learning/port-diagram-icons.mjs [git-ref]        default ref: HEAD (684d301 held them)
//
// It reads ICONS (each glyph's SVG) and INK (each glyph's ink across its 24-unit box) from that revision's renderer, writes each
// glyph into src/policy/learning-diagram-theme.json as icons.glyphs.<name> = { ink, shapes }, a shape being { path }, { circle:
// [cx, cy, r] }, { ellipse: [cx, cy, rx, ry] } or { rect: [x, y, width, height, rx] } with an optional paint (fill, cut, dot,
// solid), the cut's color and width as icons.cut, and the header glyph's three plates (face gradient, side, rim) as header.plates.
// It stops, writing nothing, unless every glyph's shapes give back its SVG exactly.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ref = process.argv[2] ?? 'HEAD';
const source = execFileSync('git', ['show', `${ref}:src/lib/learning-diagram.js`], { cwd: root, encoding: 'utf8' });

/** The object literal that follows `const NAME = ` in the renderer, evaluated: plain data, quoted keys and strings only. @param {string} name */
const literal = (name) => {
  const start = source.indexOf(`const ${name} = {`);
  if (start < 0) throw new Error(`${ref}: the renderer declares no ${name}`);
  const open = source.indexOf('{', start);
  const end = source.indexOf('\n};', open);
  return new Function(`return (${source.slice(open, end + 2)});`)();
};
const ICONS = literal('ICONS');
const INK = literal('INK');

const PAINTS = { 'dg-fill': 'fill', 'dg-cut': 'cut', 'dg-dot': 'dot', 'dg-solid': 'solid' };
const ORDER = { circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], rect: ['x', 'y', 'width', 'height', 'rx'] };

/** A glyph's SVG as declared shapes. @param {string} svg */
const shapesOf = (svg) => {
  const shapes = [];
  let rest = svg;
  const element = /^<(path|circle|ellipse|rect) ([^>]*?)\/>/;
  while (rest.length) {
    const m = element.exec(rest);
    if (!m) throw new Error(`unreadable glyph markup at: ${rest.slice(0, 60)}`);
    const [, tag, body] = /** @type {[string, 'path' | 'circle' | 'ellipse' | 'rect', string]} */ (m);
    const attrs = Object.fromEntries([...body.matchAll(/([a-z]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]));
    /** @type {any} */
    const shape = tag === 'path' ? { path: attrs.d } : { [tag]: ORDER[tag].map((k) => Number(attrs[k])) };
    if (attrs.class) shape.paint = PAINTS[/** @type {keyof PAINTS} */ (attrs.class)];
    shapes.push(shape);
    rest = rest.slice(m[0].length);
  }
  return shapes;
};
/** The shapes back as the SVG the renderer held, with each paint as its class marker. @param {any[]} shapes */
const svgOf = (shapes) => shapes.map((s) => {
  const paint = s.paint ? ` class="${Object.keys(PAINTS).find((k) => PAINTS[/** @type {keyof PAINTS} */ (k)] === s.paint)}"` : '';
  if (s.path !== undefined) return `<path d="${s.path}"${paint}/>`;
  const tag = /** @type {'circle' | 'ellipse' | 'rect'} */ (Object.keys(ORDER).find((k) => s[k]));
  return `<${tag} ${ORDER[tag].map((k, i) => `${k}="${s[tag][i]}"`).join(' ')}${paint}/>`;
}).join('');

/** @type {Record<string, {ink: number[], shapes: any[]}>} */
const glyphs = {};
for (const [name, svg] of Object.entries(ICONS)) {
  const shapes = shapesOf(svg);
  if (svgOf(shapes) !== svg) throw new Error(`the glyph ${name} does not come back exactly: ${svgOf(shapes)} is not ${svg}`);
  if (!INK[name]) throw new Error(`the glyph ${name} has no ink`);
  glyphs[name] = { ink: INK[name], shapes };
}
for (const name of Object.keys(INK)) if (!glyphs[name]) throw new Error(`INK names ${name}, which ICONS does not draw`);

// The cut drawn across a filled shape, and the header glyph's plates: the colors the renderer held as literals.
const cut = /class="dg-cut"', `stroke="(#[0-9a-f]{6})" stroke-width="([0-9.]+)"/.exec(source);
if (!cut) throw new Error(`${ref}: the renderer holds no cut paint`);
const faces = [...source.matchAll(/grad\(`\$\{id\}-plate(\d)`, \['(#[0-9a-f]{6})', '(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\], 1, 1\)/g)];
const edges = [...source.matchAll(/one\([0-9.]+, `\$\{id\}-plate(\d)`, '(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\)/g)];
if (faces.length !== 3 || edges.length !== 3) throw new Error(`${ref}: the renderer's header plates are not the three it held`);
const plates = [1, 2, 3].map((n) => {
  const face = /** @type {RegExpMatchArray} */ (faces.find((f) => f[1] === String(n)));
  const edge = /** @type {RegExpMatchArray} */ (edges.find((e) => e[1] === String(n)));
  return { face: [face[2], face[3], face[4]], side: edge[2], rim: edge[3] };
});

const themeFile = join(root, 'src/policy/learning-diagram-theme.json');
const theme = JSON.parse(readFileSync(themeFile, 'utf8'));
theme.header.plates = plates;
theme.icons = { stroke: theme.icons.stroke, cut: { color: cut[1], width: Number(cut[2]) }, glyphs };
writeFileSync(themeFile, `${JSON.stringify(theme, null, 2)}\n`);
console.log(`ported ${Object.keys(glyphs).length} glyphs, the cut paint and ${plates.length} header plates from ${ref} into src/policy/learning-diagram-theme.json`);
