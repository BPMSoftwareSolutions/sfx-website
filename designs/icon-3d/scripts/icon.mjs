// @ts-check
/**
 * An icon, read by reference where it is kept, as the shapes it is drawn with (designs/icon-3d): each shape stroked or filled, its width and color,
 * and its outline flattened into polylines on the icon's own grid (SVG units, y down). Nothing of an icon is copied: a reference names it, and this
 * reads it from the data that draws it in 2D, so its 3D object follows the same source.
 *
 *   glyph:<look>/<name>   a glyph of an infographic look's catalog (designs/infographic-layer/data/looks, the look's icons.glyphs token): a 24-unit
 *                         line glyph whose shapes are paths, circles, ellipses and rounded rects, stroked at the look's icon stroke unless their paint
 *                         fills them (dot, fill, solid); a cut is a stroke the look draws in its cut color, and stands as a groove
 *   art:<asset>           an artwork of the infographic layer whose recipe is a PhotoCraft vector drawing (data/artwork.json, data/recipes/<id>.json):
 *                         its shape.create paths, rounded rects and ellipses, each with its own stroke and fill
 *
 *   import { iconOf, svgOf, flatten } from './icon.mjs';
 *   iconOf(ref, step)  { ref, id, name, grid, shapes: [{ name, fill, width, color, cut, lines: [{ points, closed }] }], source }
 *   svgOf(icon, color) the icon as an SVG, as its source draws it (the review page's 2D)
 *   flatten(d, step)   an SVG path's subpaths as polylines, curves and arcs cut to pieces no longer than step
 *
 *   node designs/icon-3d/scripts/icon.mjs <ref> ...   print each icon's shapes and how many points each outline has
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadLayer, lookOf } from '../../infographic-layer/scripts/layer.mjs';
import { tokenAt } from '../../infographic-layer/scripts/draw.mjs';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '../..');

/** @type {any} */
let IG;
/** The infographic layer, loaded once. */
export const infographics = () => (IG ??= loadLayer());

/** A reference's id: what names its recipe and its object (letters, digits and hyphens). @param {string} ref */
export const idOf = (ref) => ref.replace(/^glyph:/, 'g-').replace(/^art:/, 'a-').replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '');

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// SVG path data flattened: every command of SVG 1.1, absolute and relative, curves and arcs cut to pieces no longer than step.

/** @param {string} d */
function tokens(d) {
  /** @type {(string|number)[]} */
  const out = [];
  let i = 0;
  const num = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
  while (i < d.length) {
    const c = d[i];
    if (/[\s,]/.test(c)) { i++; continue; }
    if (/[MmLlHhVvCcSsQqTtAaZz]/.test(c)) { out.push(c); i++; continue; }
    const m = num.exec(d.slice(i));
    if (!m) throw new Error(`path data: cannot read "${d.slice(i, i + 12)}"`);
    out.push(Number(m[0]));
    i += m[0].length;
  }
  return out;
}

/** Points along a cubic. @param {number[]} p0 @param {number[]} p1 @param {number[]} p2 @param {number[]} p3 @param {number} step */
function cubic(p0, p1, p2, p3, step) {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  const n = Math.max(2, Math.ceil(len / step));
  const out = [];
  for (let k = 1; k <= n; k++) {
    const t = k / n, u = 1 - t;
    out.push([0, 1].map((j) => u * u * u * p0[j] + 3 * u * u * t * p1[j] + 3 * u * t * t * p2[j] + t * t * t * p3[j]));
  }
  return out;
}

/** Points along an SVG arc, from p0 to p1 (SVG 1.1 F.6.5). @param {number[]} p0 @param {number} rx @param {number} ry @param {number} phi @param {number} large @param {number} sweep @param {number[]} p1 @param {number} step */
function arc(p0, rx, ry, phi, large, sweep, p1, step) {
  if (rx === 0 || ry === 0) return [p1];
  rx = Math.abs(rx); ry = Math.abs(ry);
  const f = (phi * Math.PI) / 180, cf = Math.cos(f), sf = Math.sin(f);
  const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2;
  const x1 = cf * dx + sf * dy, y1 = -sf * dx + cf * dy;
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (co * rx * y1) / ry, cy1 = (-co * ry * x1) / rx;
  const cx = cf * cx1 - sf * cy1 + (p0[0] + p1[0]) / 2, cy = sf * cx1 + cf * cy1 + (p0[1] + p1[1]) / 2;
  const ang = (/** @type {number} */ ux, /** @type {number} */ uy, /** @type {number} */ vx, /** @type {number} */ vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const n = Math.max(2, Math.ceil((Math.abs(dt) * Math.max(rx, ry)) / step));
  const out = [];
  for (let k = 1; k <= n; k++) {
    const t = t1 + (dt * k) / n, x = rx * Math.cos(t), y = ry * Math.sin(t);
    out.push(k === n ? [p1[0], p1[1]] : [cf * x - sf * y + cx, sf * x + cf * y + cy]);
  }
  return out;
}

/**
 * An SVG path's subpaths as polylines. @param {string} d @param {number} step
 * @returns {{ points: number[][], closed: boolean }[]}
 */
export function flatten(d, step) {
  const T = tokens(d);
  /** @type {{ points: number[][], closed: boolean }[]} */
  const subs = [];
  /** @type {{ points: number[][], closed: boolean } | null} */
  let cur = null;
  let i = 0, cmd = '', p = [0, 0], start = [0, 0], ctrl = /** @type {number[] | null} */ (null), qctrl = /** @type {number[] | null} */ (null);
  const n = () => { const v = T[i++]; if (typeof v !== 'number') throw new Error(`path data: a number was wanted where ${v} is`); return v; };
  const flag = () => {
    // A flag is one digit, and may be written against the next number ("011"); the tokenizer read it as one number.
    const v = T[i];
    if (typeof v !== 'number') throw new Error('path data: an arc flag was wanted');
    const s = String(v);
    if (s.length > 1 && /^[01]/.test(s)) { T[i] = Number(s.slice(1)); if (s.slice(1) === '') i++; return Number(s[0]); }
    i++;
    return v;
  };
  const to = (/** @type {number[][]} */ pts) => { if (!cur) { cur = { points: [[...p]], closed: false }; subs.push(cur); } cur.points.push(...pts); p = [...pts[pts.length - 1]]; };
  while (i < T.length) {
    if (typeof T[i] === 'string') cmd = /** @type {string} */ (T[i++]);
    else if (!cmd) throw new Error('path data: it does not start with a command');
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), o = rel ? p : [0, 0];
    if (C === 'Z') { if (cur) { cur.closed = true; } p = [...start]; cur = null; ctrl = qctrl = null; continue; }
    if (C === 'M') {
      p = [o[0] + n(), o[1] + n()]; start = [...p];
      cur = { points: [[...p]], closed: false }; subs.push(cur);
      cmd = rel ? 'l' : 'L'; ctrl = qctrl = null; continue;
    }
    if (C === 'L') { to([[o[0] + n(), o[1] + n()]]); ctrl = qctrl = null; continue; }
    if (C === 'H') { to([[(rel ? p[0] : 0) + n(), p[1]]]); ctrl = qctrl = null; continue; }
    if (C === 'V') { to([[p[0], (rel ? p[1] : 0) + n()]]); ctrl = qctrl = null; continue; }
    if (C === 'C' || C === 'S') {
      const c1 = C === 'C' ? [o[0] + n(), o[1] + n()] : ctrl ? [2 * p[0] - ctrl[0], 2 * p[1] - ctrl[1]] : [...p];
      const c2 = [o[0] + n(), o[1] + n()], e = [o[0] + n(), o[1] + n()];
      to(cubic(p, c1, c2, e, step)); ctrl = c2; qctrl = null; continue;
    }
    if (C === 'Q' || C === 'T') {
      const q = C === 'Q' ? [o[0] + n(), o[1] + n()] : qctrl ? [2 * p[0] - qctrl[0], 2 * p[1] - qctrl[1]] : [...p];
      const e = [o[0] + n(), o[1] + n()];
      to(cubic(p, [p[0] + (2 / 3) * (q[0] - p[0]), p[1] + (2 / 3) * (q[1] - p[1])], [e[0] + (2 / 3) * (q[0] - e[0]), e[1] + (2 / 3) * (q[1] - e[1])], e, step));
      qctrl = q; ctrl = null; continue;
    }
    if (C === 'A') {
      const rx = n(), ry = n(), phi = n(), large = flag(), sweep = flag(), e = [o[0] + n(), o[1] + n()];
      to(arc(p, rx, ry, phi, large, sweep, e, step)); ctrl = qctrl = null; continue;
    }
    throw new Error(`path data: no command ${cmd}`);
  }
  // A subpath that ends where it starts is closed, as a stroke draws it.
  for (const s of subs) {
    const a = s.points[0], b = s.points[s.points.length - 1];
    if (!s.closed && s.points.length > 2 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) s.closed = true;
    if (s.closed && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) s.points.pop();
  }
  return subs.filter((s) => s.points.length > 1);
}

/** An ellipse as a closed polyline. @param {number} cx @param {number} cy @param {number} rx @param {number} ry @param {number} step */
const ellipse = (cx, cy, rx, ry, step) => {
  const n = Math.max(12, Math.ceil((2 * Math.PI * Math.max(rx, ry)) / step));
  return { points: Array.from({ length: n }, (_, k) => [cx + rx * Math.cos((2 * Math.PI * k) / n), cy + ry * Math.sin((2 * Math.PI * k) / n)]), closed: true };
};
/** A rounded rect as a closed polyline. @param {number} x @param {number} y @param {number} w @param {number} h @param {number} r @param {number} step */
const roundedRect = (x, y, w, h, r, step) => {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (r === 0) return { points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], closed: true };
  const k = Math.max(3, Math.ceil((Math.PI * r) / 2 / step)), pts = [];
  for (const [cx, cy, a0] of [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]]) {
    for (let j = 0; j <= k; j++) { const a = ((a0 + (90 * j) / k) * Math.PI) / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  }
  return { points: pts, closed: true };
};

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The icon sources.

/** @param {string} look @param {string} name */
function glyphOf(look, name, share) {
  const L = infographics();
  if (!L.looks[look]) throw new Error(`glyph:${look}/${name}: there is no look ${look}`);
  const resolved = lookOf(L, look), glyphs = tokenAt(resolved.tokens, L.layer.glyphs.catalog), g = glyphs[name];
  if (!g) throw new Error(`glyph:${look}/${name}: the ${look} look keeps no glyph ${name}`);
  const stroke = Number(tokenAt(resolved.tokens, L.layer.glyphs.stroke)), step = share * 24;
  const shapes = g.shapes.map((/** @type {any} */ s, /** @type {number} */ k) => {
    const fill = ['dot', 'fill', 'solid'].includes(s.paint), cut = s.paint === 'cut';
    const lines = s.path ? flatten(s.path, step)
      : s.circle ? [ellipse(s.circle[0], s.circle[1], s.circle[2], s.circle[2], step)]
      : s.ellipse ? [ellipse(s.ellipse[0], s.ellipse[1], s.ellipse[2], s.ellipse[3], step)]
      : s.rect ? [roundedRect(s.rect[0], s.rect[1], s.rect[2], s.rect[3], s.rect[4] ?? 0, step)]
      : null;
    if (!lines) throw new Error(`glyph:${look}/${name}: shape ${k} is none this reads (${Object.keys(s).join(', ')})`);
    return { name: `Shape ${k + 1}`, fill, cut, width: fill ? 0 : stroke, color: null, lines, svg: s };
  });
  return { grid: [24, 24], shapes, source: `designs/infographic-layer/data/looks/${look}.json (${L.layer.glyphs.catalog}.${name})`, look, stroke };
}

/** @param {string} asset */
function artOf(asset, share) {
  const L = infographics(), a = L.artwork[asset];
  if (!a) throw new Error(`art:${asset}: the infographic layer keeps no artwork ${asset}`);
  const file = path.join(ROOT, 'designs/infographic-layer/data/recipes', `${a.recipe}.json`);
  if (!a.recipe || !fs.existsSync(file)) throw new Error(`art:${asset}: it has no recipe a vector can be read from`);
  const r = JSON.parse(fs.readFileSync(file, 'utf8')), step = share * r.document.width;
  const shapes = r.ops.filter((/** @type {any[]} */ o) => o[0] === 'shape.create').map((/** @type {any[]} */ [, s], /** @type {number} */ k) => {
    const lines = s.kind === 'path' ? s.path.subpaths.map((/** @type {any} */ sp) => {
      // A knot is a corner [x, y], or a smooth one {anchor, in, out} whose handles shape the cubic on either side of it.
      const K = sp.knots.map((/** @type {any} */ q) => (Array.isArray(q) ? { anchor: q, in: q, out: q } : q));
      const pts = [[...K[0].anchor]];
      const spans = sp.closed ? K.length : K.length - 1;
      for (let j = 0; j < spans; j++) { const a = K[j], b = K[(j + 1) % K.length]; pts.push(...cubic(a.anchor, a.out, b.in, b.anchor, step)); }
      if (sp.closed) pts.pop();
      return { points: pts, closed: !!sp.closed };
    })
      : s.kind === 'ellipse' ? [ellipse(s.rect[0] + s.rect[2] / 2, s.rect[1] + s.rect[3] / 2, s.rect[2] / 2, s.rect[3] / 2, step)]
      : s.kind === 'roundedRect' ? [roundedRect(s.rect[0], s.rect[1], s.rect[2], s.rect[3], s.radii ?? 0, step)]
      : null;
    if (!lines) throw new Error(`art:${asset}: ${s.name ?? `shape ${k + 1}`} is a ${s.kind}, which this does not read yet`);
    const fill = !!s.fill && !s.stroke;
    return { name: s.name ?? `Shape ${k + 1}`, fill, cut: false, width: s.stroke?.width ?? 0, color: (fill ? s.fill?.color ?? s.fill : s.stroke?.color) ?? null, lines, svg: s };
  });
  return { grid: [r.document.width, r.document.height], shapes, source: `designs/infographic-layer/data/recipes/${a.recipe}.json`, description: a.description };
}

/** An icon by reference, its curves cut to pieces no longer than step (a share of its grid). @param {string} ref @param {number} [step] */
export function iconOf(ref, step = 0.01) {
  const g = /^glyph:([a-z][a-z0-9-]*)\/([a-z0-9][a-z0-9-]*)$/.exec(ref), a = /^art:([a-z][a-z0-9-]*)$/.exec(ref);
  const read = g ? { ...glyphOf(g[1], g[2], step), name: g[2] } : a ? { ...artOf(a[1], step), name: a[1] } : null;
  if (!read) throw new Error(`${ref}: a reference is glyph:<look>/<name> or art:<asset>`);
  return { ref, id: idOf(ref), ...read };
}

/** An icon as an SVG, drawn as its source draws it: stroked in its color (or the one given), filled where it fills. @param {any} icon @param {string} color */
export function svgOf(icon, color) {
  const [w, h] = icon.grid;
  const paths = icon.shapes.map((/** @type {any} */ s) => {
    const c = s.color ?? color, d = s.lines.map((/** @type {any} */ l) => `M${l.points.map((/** @type {number[]} */ q) => q.map((v) => Math.round(v * 100) / 100).join(' ')).join('L')}${l.closed ? 'Z' : ''}`).join('');
    return s.fill ? `<path d="${d}" fill="${c}" fill-rule="evenodd"/>` : `<path d="${d}" fill="none" stroke="${s.cut ? '#ffffff' : c}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${icon.name}">${paths.join('')}</svg>`;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  for (const ref of process.argv.slice(2)) {
    const icon = iconOf(ref);
    console.log(`${ref} (${icon.id}): ${icon.grid.join('x')}, from ${icon.source}`);
    for (const s of icon.shapes) console.log(`  ${s.name.padEnd(28)} ${s.fill ? 'filled ' : s.cut ? 'cut    ' : `stroke ${s.width}`}  ${s.color ?? '(its card’s tone)'}  ${s.lines.map((/** @type {any} */ l) => `${l.points.length}${l.closed ? '○' : '—'}`).join(' ')}`);
  }
}
