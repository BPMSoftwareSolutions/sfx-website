// @ts-check
/**
 * The poster's glyphs whose shapes are computed (a scalloped badge, a dashed ring, a fan's blades, a graph's lines trimmed to its nodes, dot grids),
 * written into the poster-icons look (data/looks/poster-icons.json icons.glyphs), each in a 24-unit box, outline only, its ink the shapes' extent.
 * Change a number here and run it again; the look keeps every other glyph as it is. --sheet draws every glyph of the look on a contact sheet in
 * Chrome, large and at the size a card draws it (throwaway images, written to the folder named).
 *
 *   node designs/infographic-layer/scripts/glyphs.mjs                      write the computed glyphs into the look
 *   node designs/infographic-layer/scripts/glyphs.mjs --sheet <dir> [stroke]  the contact sheet, at that stroke width (default 2.2)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './layer.mjs';

const F = path.join(DESIGN, 'data/looks/poster-icons.json');
const args = process.argv.slice(2);

if (args[0] === '--sheet') {
  const out = args[1], sw = Number(args[2] ?? 2.2);
  if (!out) { console.error('usage: glyphs.mjs --sheet <dir> [stroke]'); process.exit(2); }
  const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
  /** @type {Record<string, { shapes: any[] }>} */
  const D = JSON.parse(fs.readFileSync(F, 'utf8')).tokens[0].set.icons.glyphs;
  const shape = (/** @type {any} */ s) => s.path ? `<path d="${s.path}"/>` : s.circle ? `<circle cx="${s.circle[0]}" cy="${s.circle[1]}" r="${s.circle[2]}"/>` : s.ellipse ? `<ellipse cx="${s.ellipse[0]}" cy="${s.ellipse[1]}" rx="${s.ellipse[2]}" ry="${s.ellipse[3]}"/>` : `<rect x="${s.rect[0]}" y="${s.rect[1]}" width="${s.rect[2]}" height="${s.rect[3]}" rx="${s.rect[4] ?? 0}"/>`;
  const svg = (/** @type {string} */ n, /** @type {number} */ px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="#1a3a8f" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="background:#f4f7fc">${D[n].shapes.map(shape).join('')}</svg>`;
  const html = `<body style="margin:8px;font:12px sans-serif;background:#fff"><style>.c{display:inline-block;margin:4px;width:270px}</style>${Object.keys(D).map((n) => `<div class="c">${svg(n, 260)}${svg(n, 34)}<div>${n}</div></div>`).join('')}</body>`;
  fs.mkdirSync(out, { recursive: true });
  const file = path.resolve(out, `.sheet-${process.pid}.html`);
  fs.writeFileSync(file, html);
  const b = await launch(), p = await b.page({ width: 2900, height: 1300 });
  await p.goto(pathToFileURL(file).href);
  await p.screenshot(path.resolve(out, `glyphs-${sw}.png`));
  await p.close(); await b.close(); fs.rmSync(file);
  console.log(path.resolve(out, `glyphs-${sw}.png`));
  process.exit(0);
}

const r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
const P = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, /** @type {number} */ deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)];
const f = (/** @type {number[]} */ p) => `${r2(p[0])} ${r2(p[1])}`;
const rect = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ r) => ({ rect: [x, y, w, h, r] });
// A dot is a zero-length stroke: a tiny circle stroked wider than itself draws as a ring.
const dot = (/** @type {number} */ x, /** @type {number} */ y) => ({ path: `M${x} ${y}h.01` });
/** @type {Record<string, { ink: number[], shapes: any[] }>} */
const G = {};

G.calendar = { ink: [2, 22], shapes: [rect(2, 4, 20, 18, 2.4), { path: 'M7.5 1.6v5M16.5 1.6v5M2 9.6h20' }, ...[13.2, 16.2, 19.2].flatMap((y) => [7, 12, 17].map((x) => dot(x, y)))] };
G['server-rack'] = { ink: [2, 22], shapes: [2.2, 9.2, 16.2].flatMap((y) => [rect(2, y, 20, 5.6, 1.6), dot(6.2, y + 2.8), dot(9.4, y + 2.8), { path: `M14.5 ${y + 2.8}h3.5` }]) };
G['matrix-grid'] = { ink: [1.5, 22.5], shapes: [{ path: 'M3.8 2H1.5v20h2.3M20.2 2h2.3v20h-2.3' }, ...[3.6, 10.2, 16.8].flatMap((y) => [5, 10.2, 15.4].map((x) => rect(x, y, 3.6, 3.6, 0.7)))] };
{ // three nodes, their lines trimmed to the nodes' edges
  const n = [[12, 4.2], [4.6, 19.4], [19.4, 19.4]], r = 2.6, segs = [];
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
    const dx = n[b][0] - n[a][0], dy = n[b][1] - n[a][1], L = Math.hypot(dx, dy), u = [dx / L, dy / L];
    segs.push(`M${f([n[a][0] + u[0] * r, n[a][1] + u[1] * r])}L${f([n[b][0] - u[0] * r, n[b][1] - u[1] * r])}`);
  }
  G['triangle-graph'] = { ink: [2, 22], shapes: [...n.map(([x, y]) => ({ circle: [x, y, r] })), { path: segs.join('') }] };
}
G['user-circle'] = { ink: [1.4, 22.6], shapes: [{ circle: [12, 12, 10.6] }, { circle: [12, 8.8, 3] }, { path: 'M6.4 18.6c.7-3.2 3-5 5.6-5s4.9 1.8 5.6 5' }] };
const six = (/** @type {number[][]} */ rs) => rs.map(([x, y]) => rect(x, y, 6.2, 6.2, 1.3));
const grid6 = [[1.7, 4.6], [9.1, 4.6], [16.5, 4.6], [1.7, 13.2], [9.1, 13.2], [16.5, 13.2]];
G.systolic = { ink: [1.7, 22.7], shapes: six(grid6) };
G['matrix-ops'] = { ink: [1.7, 22.7], shapes: [...six(grid6), dot(4.8, 7.7), dot(12.2, 7.7), dot(19.6, 16.3), { path: 'M11.6 16.3h1.2' }, { path: 'M4.3 16.3h1' }] };
G['scale-pods'] = { ink: [1.8, 22.2], shapes: [rect(1.8, 1.8, 6.2, 6.2, 1.2), rect(16, 1.8, 6.2, 6.2, 1.2), rect(1.8, 16, 6.2, 6.2, 1.2), rect(16, 16, 6.2, 6.2, 1.2),
  { circle: [12, 12, 1.7] }, { path: 'M10.8 10.8L8.4 8.4M13.2 10.8l2.4-2.4M10.8 13.2L8.4 15.6M13.2 13.2l2.4 2.4' }, dot(4.9, 4.9), dot(19.1, 4.9), dot(4.9, 19.1), dot(19.1, 19.1)] };
{ // a badge of ten outward scallops round a check
  const R = 9.4, N = 10, pts = Array.from({ length: N }, (_, k) => P(12, 12, R, -90 + (k * 360) / N));
  let d = `M${f(pts[0])}`;
  for (let k = 1; k <= N; k++) d += `A3.4 3.4 0 0 1 ${f(pts[k % N])}`;
  G['badge-check'] = { ink: [1.4, 22.6], shapes: [{ path: `${d}z` }, { path: 'M7.6 12.3l3 3.1 5.9-6.2' }] };
}
G.phone = { ink: [5.2, 18.8], shapes: [rect(5.2, 1.4, 13.6, 21.2, 2.6), { path: 'M10.3 4.6h3.4M10.6 19.4h2.8' }] };
G['quant-grid'] = { ink: [2, 22], shapes: [2, 7.3, 12.6, 17.9].flatMap((y) => [2, 9.1, 16.2].map((x) => rect(x, y, 5.8, 4.1, 1))) };
G['bolt-outline'] = { ink: [5, 19], shapes: [{ path: 'M13.6 1.4L5 13.2h6.3l-1.5 9.4L19 10.4h-6.4z' }] };
G.chat = { ink: [1.5, 22.5], shapes: [{ path: 'M3.5 3h17a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H11l-5 4v-4H3.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' }, dot(7.5, 10), dot(12, 10), dot(16.5, 10)] };
{ // a ring of twelve dashes round a bolt
  const R = 10.4, arcs = [];
  for (let k = 0; k < 12; k++) { const a = k * 30 - 90 + 3; arcs.push(`M${f(P(12, 12, R, a))}A${R} ${R} 0 0 1 ${f(P(12, 12, R, a + 17))}`); }
  G['bolt-ring'] = { ink: [1.6, 22.4], shapes: [{ path: arcs.join('') }, { path: 'M13.6 5.2L7.2 13.2h4.5L10.4 18.8 16.8 10.8h-4.5z' }] };
}
G.tokens = { ink: [2, 22], shapes: [rect(2, 2, 7.6, 7.6, 1.4), rect(14.4, 2, 7.6, 7.6, 1.4), rect(2, 14.4, 7.6, 7.6, 1.4), rect(14.4, 14.4, 7.6, 7.6, 1.4), dot(5.8, 5.8), dot(18.2, 5.8), dot(5.8, 18.2), dot(18.2, 18.2), dot(12, 12)] };
G.hub = { ink: [1.8, 22.2], shapes: [{ circle: [12, 12, 2.8] }, { circle: [4, 4, 2.2] }, { circle: [20, 4, 2.2] }, { circle: [4, 20, 2.2] }, { circle: [20, 20, 2.2] }, { path: 'M10 10L5.6 5.6M14 10l4.4-4.4M10 14l-4.4 4.4M14 14l4.4 4.4' }] };
{ // a fan: its rim, its hub and six curved blades
  const bl = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 60, p0 = P(12, 12, 3, a), p1 = P(12, 12, 9.4, a + 42), c1 = P(12, 12, 7.8, a - 6), c2 = P(12, 12, 6.4, a + 40);
    bl.push(`M${f(p0)}Q${f(c1)} ${f(p1)}Q${f(c2)} ${f(p0)}z`);
  }
  G.fan = { ink: [1.4, 22.6], shapes: [{ circle: [12, 12, 10.6] }, { circle: [12, 12, 1.6] }, { path: bl.join('') }] };
}
G.tensor = { ink: [3.3, 20.7], shapes: [{ path: 'M12 2l8.7 5v10L12 22l-8.7-5V7z' }, { path: 'M3.3 7L12 12l8.7-5M12 12v10' }, { path: 'M16.35 4.5L7.65 9.5M7.65 4.5l8.7 5M20.7 12L12 17M16.35 9.5v10M3.3 12L12 17M7.65 9.5v10' }] };
G['server-stack'] = { ink: [2, 22], shapes: [2.2, 9.2, 16.2].flatMap((y) => [rect(2, y, 20, 5.6, 1.6), dot(5.8, y + 2.8), dot(9, y + 2.8), dot(12.2, y + 2.8)]) };
G.target = { ink: [1.6, 21.6], shapes: [{ circle: [11.2, 12.8, 9.6] }, { circle: [11.2, 12.8, 5.4] }, { circle: [11.2, 12.8, 1.2] }, { path: 'M12 12L21.6 2.4M21.6 2.4h-3.6M21.6 2.4v3.6M18.4 5.6l-1.6-1.6' }] };

// Each computed glyph replaces its line in the look, so the rest of the file stays as it is written.
const lines = fs.readFileSync(F, 'utf8').split('\n');
for (const [name, g] of Object.entries(G)) {
  const i = lines.findIndex((l) => l.startsWith(`            "${name}":`));
  if (i < 0) throw new Error(`${name}: no such glyph line in ${path.relative(ROOT, F)}`);
  lines[i] = `            "${name}": ${JSON.stringify(g)}${lines[i].trimEnd().endsWith(',') ? ',' : ''}`;
}
fs.writeFileSync(F, lines.join('\n'));
JSON.parse(fs.readFileSync(F, 'utf8'));
console.log(`${Object.keys(G).length} glyphs written to ${path.relative(ROOT, F)}`);
