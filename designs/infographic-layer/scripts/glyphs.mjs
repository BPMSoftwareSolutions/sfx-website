// @ts-check
/**
 * The poster's glyphs whose shapes are computed (a scalloped badge, a dashed ring, a fan's blades, a graph's lines trimmed to its nodes, dot grids),
 * and the site's and the app's own icons read where they are kept (src/views/icons.js as site-<name>, src/views/workbench/icons.js's sprite as
 * app-<name>), written into the poster-icons look (data/looks/poster-icons.json icons.glyphs), each in a 24-unit box, outline only, its ink the shapes' extent.
 * Change a number here and run it again; the look keeps every other glyph as it is. --sheet draws every glyph of the look on a contact sheet in
 * Chrome, large and at the size a card draws it (throwaway images, written to the folder named).
 *
 *   node designs/infographic-layer/scripts/glyphs.mjs                      write the computed glyphs into the look
 *   node designs/infographic-layer/scripts/glyphs.mjs --sheet <dir> [stroke]  the contact sheet, at that stroke width (default 2.2)
 *   node designs/infographic-layer/scripts/glyphs.mjs --sheet <dir> [stroke] --from <drafts.json> [--with a,b,...]
 *        a contact sheet of glyphs not yet in the look ({ "<name>": { "shapes": [...] } }, the look's own shapes), with the look's glyphs named
 *        after --with beside them for comparison: a glyph is drawn and looked at before it joins the look
 *   node designs/infographic-layer/scripts/glyphs.mjs --add <drawn.json>
 *        adds drawn glyphs to the look (the same file's form), each one's ink measured from its shapes, after it has been looked at on a sheet; a
 *        name the look already has is refused, so a drawn glyph never replaces another
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './layer.mjs';

const F = path.join(DESIGN, 'data/looks/poster-icons.json');
const args = process.argv.slice(2);

if (args[0] === '--sheet') {
  const opt = (/** @type {string} */ f) => { const i = args.indexOf(f); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
  const from = opt('--from'), withNames = (opt('--with') ?? '').split(',').filter(Boolean);
  const out = args[1], sw = Number(args[2] ?? 2.2);
  if (!out) { console.error('usage: glyphs.mjs --sheet <dir> [stroke] [--from <drafts.json> [--with a,b,...]]'); process.exit(2); }
  const { launch } = await import(pathToFileURL(path.join(ROOT, 'designs/sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs')).href);
  /** @type {Record<string, { shapes: any[] }>} */
  const look = JSON.parse(fs.readFileSync(F, 'utf8')).tokens[0].set.icons.glyphs;
  /** @type {Record<string, { shapes: any[] }>} */
  const D = from ? { ...Object.fromEntries(withNames.map((n) => [n, look[n]]).filter(([, g]) => g)), ...JSON.parse(fs.readFileSync(from, 'utf8')) } : look;
  const fillOf = (/** @type {any} */ s) => (s.paint === 'fill' ? ' fill="#1a3a8f"' : '');
  const shape = (/** @type {any} */ s) => s.path ? `<path d="${s.path}"${fillOf(s)}/>` : s.circle ? `<circle cx="${s.circle[0]}" cy="${s.circle[1]}" r="${s.circle[2]}"${fillOf(s)}/>` : s.ellipse ? `<ellipse cx="${s.ellipse[0]}" cy="${s.ellipse[1]}" rx="${s.ellipse[2]}" ry="${s.ellipse[3]}"${fillOf(s)}/>` : `<rect x="${s.rect[0]}" y="${s.rect[1]}" width="${s.rect[2]}" height="${s.rect[3]}" rx="${s.rect[4] ?? 0}"${fillOf(s)}/>`;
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

// A gear's outline: n trapezoid teeth between the root radius ri and the tip radius ro, centred at (cx, cy); the hub hole is a circle of its own.
const gear = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ ro, /** @type {number} */ ri, /** @type {number} */ n, /** @type {number} */ hole) => {
  const pt = 360 / n, pts = [];
  for (let k = 0; k < n; k++) { const a = k * pt - 90; pts.push(P(cx, cy, ri, a - pt * 0.3), P(cx, cy, ro, a - pt * 0.17), P(cx, cy, ro, a + pt * 0.17), P(cx, cy, ri, a + pt * 0.3)); }
  return [{ path: `M${pts.map(f).join('L')}z` }, ...(hole ? [{ circle: [cx, cy, hole] }] : [])];
};
// A closed outline from (u, v) points on an axis: u runs along it, v across it, the axis turned `deg` degrees about (12, 12).
const axisPath = (/** @type {number[][]} */ uv, /** @type {number} */ deg) => {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  return { path: `M${uv.map(([u, v]) => f([12 + u * c - v * s, 12 + u * s + v * c])).join('L')}z` };
};
// An open outline from (u, v) points, on the same axis as axisPath.
const axisLine = (/** @type {number[][]} */ uv, /** @type {number} */ deg) => ({ path: axisPath(uv, deg).path.replace(/z$/, '') });
G.tools = { ink: [2.2, 21.8], shapes: [
  // hammer: handle bottom-left, head top-right
  axisLine([[-10, 0], [3, 0]], -45), axisPath([[3, -3.8], [8.4, -3.8], [8.4, 3.8], [3, 3.8]], -45),
  // wrench: handle bottom-right, open jaw top-left
  axisLine([[-10, 0], [5, 0]], 225), axisLine([[5, -4.2], [9.6, -4.2], [10, -1.6], [7, -1.6], [7, 1.6], [10, 1.6], [9.6, 4.2], [5, 4.2]], 225)] };
G['code-window'] = { ink: [1.5, 22.5], shapes: [rect(3.5, 12.4, 17, 8, 1.4), { path: 'M1.5 22.6h21' }, { path: 'M9.8 14.8l-2.1 2 2.1 2M14.2 14.8l2.1 2-2.1 2M13 14.2l-2 5.2' }, ...gear(12, 6, 4.6, 3.5, 6, 1.2)] };
{ // three nodes, two lines trimmed to the nodes' edges: one at the left, two at the right
  const n = [[4.6, 12], [19.4, 4.6], [19.4, 19.4]], r = 2.6, segs = [];
  for (const b of [1, 2]) {
    const dx = n[b][0] - n[0][0], dy = n[b][1] - n[0][1], L = Math.hypot(dx, dy), u = [dx / L, dy / L];
    segs.push(`M${f([n[0][0] + u[0] * r, n[0][1] + u[1] * r])}L${f([n[b][0] - u[0] * r, n[b][1] - u[1] * r])}`);
  }
  G['share-nodes'] = { ink: [2, 22], shapes: [...n.map(([x, y]) => ({ circle: [x, y, r] })), { path: segs.join('') }] };
}
G['bulb-check'] = { ink: [2.2, 21.8], shapes: [{ path: 'M9 16.8c0-2.4-3-3.4-3-6.9a6 6 0 0 1 12 0c0 3.5-3 4.5-3 6.9z' }, { path: 'M9.6 19.8h4.8M10.6 22.4h2.8' }, { path: 'M9.2 10.6l2 2.1 3.8-4.2' },
  { path: 'M12 0.8v1.8M5.4 3.2l1.3 1.3M18.6 3.2l-1.3 1.3M2.2 9.8h1.8M20 9.8h1.8' }] };
G['cog-doc'] = { ink: [1.8, 22], shapes: [{ path: 'M13.6 3h5.2l3.2 3.4V21a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-8.6M18.8 3v3.4H22M11.6 15.6H19M11.6 19H19' }, ...gear(7, 7, 5.4, 4.2, 6, 1.6)] };
G['laptop-cog'] = { ink: [1.5, 22.5], shapes: [rect(3, 10.5, 18, 9.5, 1.4), { path: 'M1.5 22.5h21' }, ...gear(12, 15.25, 3.7, 2.6, 6, 0),
  { path: 'M8 10.5V7M12 10.5V4.6M16 10.5V7' }, { circle: [8, 5.6, 1.2] }, { circle: [12, 3.2, 1.2] }, { circle: [16, 5.6, 1.2] }] };

// The site's own icons (src/views/icons.js), read where the site keeps them, so a slide about SideFX draws SideFX's icons: each one site-<name>,
// its shapes the icon's own circles, rectangles and paths, its ink their horizontal extent. A change to the site's icon is taken by running this again.
/** The x of every point a path passes through (its ends, and a curve's handles). @param {string} d */
const pathXs = (d) => {
  /** @type {number[]} */
  const xs = [];
  let x = 0, y = 0, sx = 0;
  for (const [, c, nums] of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const n = (nums.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number), rel = c === c.toLowerCase(), C = c.toUpperCase();
    if (C === 'Z') { x = sx; continue; }
    const size = /** @type {Record<string, number>} */ ({ M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 })[C];
    for (let i = 0; i + size <= n.length; i += size) {
      const g = n.slice(i, i + size);
      if (C === 'H') x = rel ? x + g[0] : g[0];
      else if (C === 'V') y = rel ? y + g[0] : g[0];
      else if (C === 'A') { x = rel ? x + g[5] : g[5]; y = rel ? y + g[6] : g[6]; }
      else {
        for (let k = 0; k < size - 2; k += 2) xs.push(rel ? x + g[k] : g[k]);
        x = rel ? x + g[size - 2] : g[size - 2]; y = rel ? y + g[size - 1] : g[size - 1];
      }
      if (C === 'M' && i === 0) sx = x;
      xs.push(x);
    }
  }
  return xs;
};
/** An icon's markup as a glyph: its circles, ellipses, rectangles and paths, a shape the icon fills (fill="currentColor") filled, its ink their horizontal extent. @param {string} markup @param {string} name */
const glyphOf = (markup, name) => {
  const attrs = (/** @type {string} */ s) => Object.fromEntries([...s.matchAll(/([a-z-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  /** @type {any[]} */
  const shapes = [], xs = [];
  for (const [, tag, rest] of markup.matchAll(/<(circle|ellipse|rect|path)\b([^>]*)\/>/g)) {
    const a = attrs(rest), filled = a.fill === 'currentColor' ? { paint: 'fill' } : {};
    if (tag === 'ellipse') { const [cx, cy, rx, ry] = [a.cx, a.cy, a.rx, a.ry].map(Number); shapes.push({ ellipse: [cx, cy, rx, ry], ...filled }); xs.push(cx - rx, cx + rx); }
    else if (tag === 'circle') { const [cx, cy, r] = [a.cx, a.cy, a.r].map(Number); shapes.push({ circle: [cx, cy, r], ...filled }); xs.push(cx - r, cx + r); }
    else if (tag === 'rect') { const [x, y, w, h] = [a.x, a.y, a.width, a.height].map(Number); shapes.push({ ...rect(x, y, w, h, Number(a.rx ?? 0)), ...filled }); xs.push(x, x + w); }
    else { shapes.push({ path: a.d, ...filled }); xs.push(...pathXs(a.d)); }
  }
  if (!shapes.length) throw new Error(`the icon ${name} has no circle, rectangle or path`);
  return { ink: [r2(Math.min(...xs)), r2(Math.max(...xs))], shapes };
};
{
  const { icon } = await import(pathToFileURL(path.join(ROOT, 'src/views/icons.js')).href);
  for (const name of ['target', 'doc', 'agent', 'receipt', 'gate', 'check', 'inbox', 'layers', 'route']) G[`site-${name}`] = glyphOf(String(icon(name)), `site ${name}`);
}
// The app's own icons (src/views/workbench/icons.js), read from its sprite where the app keeps them, as app-<name>: the SRE dashboard's KPIs drawn
// with the icons the app draws them with.
{
  const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
  const sprite = String(iconSprite());
  for (const name of ['check-circle', 'hourglass', 'funnel', 'stopwatch', 'gauge', 'trend', 'admission', 'clock', 'reconcile', 'replay', 'database', 'archive', 'eye', 'receipt',
    'ledger', 'handover', 'company', 'signal', 'alert', 'bolt', 'cloud', 'globe', 'shield', 'lock', 'layers', 'cube', 'release', 'brand', 'search', 'siren', 'measure',
    'workload', 'refresh', 'protocol', 'timeline', 'stages', 'checklist', 'verified', 'history', 'digest', 'link', 'loop', 'parallel', 'network', 'cluster', 'key', 'user',
    'calendar', 'person-required', 'restoration', 'recovery', 'inspect']) {
    const m = sprite.match(new RegExp(`<symbol id="i-${name}"[^>]*>([\\s\\S]*?)</symbol>`));
    if (!m) throw new Error(`the app's sprite has no icon ${name}`);
    G[`app-${name}`] = glyphOf(m[1], `app ${name}`);
  }
}

// Two cogs meshing: the machinery of a deployment.
G['deploy-tools'] = { ink: [0, 0], shapes: [...gear(9.2, 9.6, 6.8, 5, 8, 2.3), ...gear(17.4, 17.2, 4.4, 3.2, 6, 1.3)] };

/** A glyph's ink, its shapes' horizontal extent. @param {any[]} shapes */
const inkOf = (shapes) => {
  const xs = shapes.flatMap((s) => s.path ? pathXs(s.path) : s.circle ? [s.circle[0] - s.circle[2], s.circle[0] + s.circle[2]] : s.ellipse ? [s.ellipse[0] - s.ellipse[2], s.ellipse[0] + s.ellipse[2]] : [s.rect[0], s.rect[0] + s.rect[2]]);
  return [r2(Math.min(...xs)), r2(Math.max(...xs))];
};
G['deploy-tools'].ink = inkOf(G['deploy-tools'].shapes);

// The enterprise-bottleneck poster's icons (Enterprise Bottleneck.png): what creates (agents, code, workflows, APIs, data, tools), what governance
// reads (scope, intents) and the signals' marks (rising bars, a workforce). Each is drawn once here; scripts/neon-glyphs.mjs makes its neon prop from it.

/** A path turned by deg about (cx, cy), every command made absolute (H and V become L; an arc keeps its radii and turns its axis). @param {string} d @param {number} deg @param {number} cx @param {number} cy */
const turned = (d, deg, cx, cy) => {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  const t = (/** @type {number} */ x, /** @type {number} */ y) => f([cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
  let x = 0, y = 0, sx = 0, sy = 0, out = '';
  for (const [, cmd, nums] of d.matchAll(/([MmLlHhVvCcQqAaZz])([^MmLlHhVvCcQqAaZz]*)/g)) {
    const n = (nums.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number), rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    if (C === 'Z') { out += 'Z'; x = sx; y = sy; continue; }
    const size = /** @type {Record<string, number>} */ ({ M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7 })[C];
    for (let i = 0; i + size <= n.length; i += size) {
      const g = n.slice(i, i + size);
      if (C === 'H' || C === 'V') { if (C === 'H') x = rel ? x + g[0] : g[0]; else y = rel ? y + g[0] : g[0]; out += `L${t(x, y)}`; continue; }
      if (C === 'A') { x = rel ? x + g[5] : g[5]; y = rel ? y + g[6] : g[6]; out += `A${g[0]} ${g[1]} ${r2(g[2] + deg)} ${g[3]} ${g[4]} ${t(x, y)}`; continue; }
      const pts = [];
      for (let k = 0; k < size; k += 2) pts.push(t(rel ? x + g[k] : g[k], rel ? y + g[k + 1] : g[k + 1]));
      x = rel ? x + g[size - 2] : g[size - 2]; y = rel ? y + g[size - 1] : g[size - 1];
      out += `${C === 'M' && i > 0 ? 'L' : C}${pts.join(' ')}`;
      if (C === 'M' && i === 0) { sx = x; sy = y; }
    }
  }
  return out;
};
G.robot = { ink: [0, 0], shapes: [{ circle: [12, 2.9, 1.3] }, { path: 'M12 4.2v2.3' }, rect(4.5, 6.5, 15, 12, 3.6), { path: 'M2.4 10.6v3.8M21.6 10.6v3.8' }, { path: 'M9.6 15.1q2.4 1.5 4.8 0' },
  { circle: [9, 11.5, 1.25], paint: 'fill' }, { circle: [15, 11.5, 1.25], paint: 'fill' }] };
G.code = { ink: [0, 0], shapes: [{ path: 'M8 6.5 2.5 12 8 17.5' }, { path: 'M16 6.5l5.5 5.5-5.5 5.5' }, { path: 'M13.7 4.5l-3.4 15' }] };
G['workflow-tree'] = { ink: [0, 0], shapes: [rect(9.25, 2.5, 5.5, 5, 1.3), { path: 'M12 7.5v8M4.5 15.5v-4h15v4' }, rect(2, 15.5, 5, 5, 1.3), rect(9.5, 15.5, 5, 5, 1.3), rect(17, 15.5, 5, 5, 1.3)] };
// A plug drawn upright (its prongs up, its cord down), then turned 45 degrees so its prongs reach up and right and its cord trails down and left.
G.plug = { ink: [0, 0], shapes: [{ path: turned('M9.6 2.4v4M14.4 2.4v4', 45, 12, 12) }, { path: turned('M6.8 6.4h10.4v3.4a5.2 5.2 0 0 1-10.4 0z', 45, 12, 12) }, { path: turned('M12 15v6.4', 45, 12, 12) }] };
{ // An open-ended wrench: a round head with its jaw cut toward the upper right, its handle running down and left to a rounded end.
  const C = [15.2, 8.8], R = 5.4, w = 2, b = 0.7, h = 1.8, L = 13.4, q = Math.SQRT1_2;
  const at = (/** @type {number} */ a, /** @type {number} */ k) => [C[0] + q * (a + k), C[1] + q * (k - a)]; // a along the jaw (up-right), k across it (down-right)
  const along = (/** @type {number} */ s, /** @type {number} */ k) => [C[0] + q * (k - s), C[1] + q * (k + s)]; // s along the handle (down-left)
  const sj = Math.sqrt(R * R - w * w), sh = Math.sqrt(R * R - h * h);
  const d = `M${f(along(sh, h))}A${R} ${R} 0 0 0 ${f(at(sj, w))}L${f(at(b, w))}L${f(at(b, -w))}L${f(at(sj, -w))}A${R} ${R} 0 0 0 ${f(along(sh, -h))}`
    + `L${f(along(L, -h))}A${h} ${h} 0 0 0 ${f(along(L, h))}Z`;
  G.wrench = { ink: [0, 0], shapes: [{ path: d }] };
}
G.crosshair = { ink: [0, 0], shapes: [{ circle: [12, 12, 6.8] }, { path: 'M12 2.5v5.2M12 16.3v5.2M2.5 12h5.2M16.3 12h5.2' }] };
G['bars-rise'] = { ink: [0, 0], shapes: [rect(3, 15.5, 2.6, 6, 0.7), rect(8.2, 12.5, 2.6, 9, 0.7), rect(13.4, 14.5, 2.6, 7, 0.7), rect(18.6, 11, 2.6, 10.5, 0.7),
  { path: 'M3 10.5l5-4.2 4 2.8L20.5 2.5' }, { path: 'M16.6 2.5h3.9v3.9' }] };
G.people = { ink: [0, 0], shapes: [{ circle: [12, 6.6, 3.1] }, { path: 'M6.6 21v-2.6a5.4 5.4 0 0 1 10.8 0V21z' },
  { circle: [4.9, 8.9, 2.3] }, { path: 'M5.4 13.3a3.6 3.6 0 0 0-3.9 3.6V20h3.3' }, { circle: [19.1, 8.9, 2.3] }, { path: 'M18.6 13.3a3.6 3.6 0 0 1 3.9 3.6V20h-3.3' }] };
for (const n of ['robot', 'code', 'workflow-tree', 'plug', 'wrench', 'crosshair', 'bars-rise', 'people']) G[n].ink = inkOf(G[n].shapes);

const before = JSON.parse(fs.readFileSync(F, 'utf8')).tokens[0].set.icons.glyphs;
if (args[0] === '--add') {
  /** @type {Record<string, { shapes: any[] }>} */
  const drawn = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  for (const [name, g] of Object.entries(drawn)) {
    if (before[name] || G[name]) throw new Error(`${name}: the look already has a glyph by that name`);
    G[name] = { ink: inkOf(g.shapes), shapes: g.shapes };
  }
}

// Each computed glyph replaces its line in the look, so the rest of the file stays as it is written; a glyph the look has no line for yet is added
// after its last glyph.
const lines = fs.readFileSync(F, 'utf8').split('\n');
for (const [name, g] of Object.entries(G)) {
  let i = lines.findIndex((l) => l.startsWith(`            "${name}":`));
  if (i < 0) {
    const last = lines.reduce((k, l, j) => (/^ {12}"[^"]+": \{/.test(l) ? j : k), -1);
    if (last < 0) throw new Error(`no glyph lines in ${path.relative(ROOT, F)}`);
    if (!lines[last].trimEnd().endsWith(',')) lines[last] = `${lines[last].trimEnd()},`;
    lines.splice(last + 1, 0, `            "${name}": {}`);
    i = last + 1;
  }
  lines[i] = `            "${name}": ${JSON.stringify(g)}${lines[i].trimEnd().endsWith(',') ? ',' : ''}`;
}
fs.writeFileSync(F, lines.join('\n'));
JSON.parse(fs.readFileSync(F, 'utf8'));
console.log(`${Object.keys(G).length} glyphs written to ${path.relative(ROOT, F)}`);
