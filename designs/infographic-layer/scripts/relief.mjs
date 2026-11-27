// @ts-check
/**
 * An infographic in relief (designs/infographic-layer, DRAFT): its Spatial view made from its own Flat drawing, so the two views cannot disagree. Every
 * part the renderer draws stands on a page facing the viewer where the Flat drawing has it, drawn by the renderer itself (its words, glyphs, paints,
 * textures, artwork and effects, in its look): each thing's parts in each layer are cut into pieces, a piece for each run of parts of one kind that one
 * joint of its type's rig carries (or none: its fixed parts), each drawn alone by the renderer (drawSvg) and cut out by the scene layer's runtime to its
 * own outline. A piece stands as deep as its kind makes it (data/layer.json spatial.stands.relief: a shape a slab, artwork a sheet, words and lines
 * ink, a glow a film) and rests on the pieces painted before it that it covers, so what the Flat drawing paints over stands in front of what it
 * covers. The key light casts the shadows marked by the drawing unless the look keeps those shadows painted on paper. Each piece moves as its
 * 2D joint moves it, on the same keys and the
 * same easing: a slide along the page, a turn about the page's normal at its pivot, a growth about its pivot, a light (how much it shows); a thing a
 * tween shows fades as it does; a link's dots ride its own route. The scene is built when it is asked for and never written; its pieces are drawn when
 * asked for, from the same data (scripts/serve.mjs reliefs/).
 *
 *   import { standsInRelief, reliefScene, drawingOf } from './relief.mjs';
 *   standsInRelief(L, X)                    the relief settings X stands by, or undefined
 *   reliefScene(L, X, time, base, S)        the scene X stands as in relief: base the scene the app's projection stands (its time, choices and chapters);
 *                                           each thing's type is made here and put in S.catalog, and what the objects contract finds in them is its made
 *   drawingOf(L, X)                         { pieces: { [key]: { svg, box, px } } }: every piece's SVG, its box on the canvas and its size in pixels
 *
 *   node designs/infographic-layer/scripts/relief.mjs <infographic> ... [--theme light|dark] [--stand relief] [--brief]
 *       print each piece (its thing, layer, joint, kind, box and depth; --brief: only how many, how many pixels and how deep) and what the scene
 *       layer's checks find; --stand stands it as that stand says whatever its data says (as a page's ?stand does)
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { drawSvg, drawn, dimOf, wordsOn } from './draw.mjs';
import { textWidth } from '../../../src/lib/learning-diagram.js';
import { timeOf } from './layer.mjs';
import { holdType } from '../../scene-layer/scripts/layer.mjs';

const BASE = '/designs/infographic-layer/';
const r4 = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4 + 0;
const clip = (/** @type {string} */ s, /** @type {number} */ n) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

/** The relief settings an infographic stands by (its spatial.stand, when that stand is a relief), or undefined. @param {any} L @param {any} X */
export function standsInRelief(L, X) {
  const stand = X.ig.spatial?.stand ? L.layer.spatial.stands?.[X.ig.spatial.stand] : undefined;
  return stand?.relief ? stand : undefined;
}

/* ------------------------------------------------------------------ 2D affine transforms, as the SVG writes them: [a, b, c, d, e, f] */
/** @typedef {number[]} Affine */
const I2 = [1, 0, 0, 1, 0, 0];
const times = (/** @type {Affine} */ A, /** @type {Affine} */ B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const move2 = (/** @type {number} */ x, /** @type {number} */ y) => [1, 0, 0, 1, x, y];
const about = (/** @type {Affine} */ M, /** @type {number[]} */ p) => times(times(move2(p[0], p[1]), M), move2(-p[0], -p[1]));
const apply = (/** @type {Affine} */ M, /** @type {number[]} */ p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

/* ------------------------------------------------------------------ pieces */
/** @typedef {{ key: string, of: 'thing' | 'link', id: string, layer: string, joint: string, kind: string, parts: any[], foot: number[], box: number[], px: number[], svg: string, z: number, depth: number }} Piece */

/** A part that paints nothing: no stroke and no fill, and not words, artwork or a glyph. @param {any} p */
const paintsNothing = (p) => p.stroke === 'none' && (p.fill === undefined || p.fill === 'none') && !(p.text || p.image || p.glyph || p.row);
/** A part's kind, for how deep it stands: a glow (a part its effect blurs to light), artwork, ink (words, glyphs, lines, routes, and a shape only
 * stroked: a line round it) or a shape. @param {any} p @param {any} R */
const kindOf = (p, R) => (p.filter && R.glows.includes(p.filter) ? 'glow' : p.image ? 'image'
  : p.text || p.glyph || p.line || p.row || p.grid || p.route || ((p.rect || p.circle || p.ellipse || p.path) && (p.fill === undefined || p.fill === 'none')) ? 'ink' : 'shape');

/**
 * How far an effect spreads past its part, in canvas units: its blurs three deviations out, its offsets and its dilations.
 * @param {any} X @param {string | undefined} name @param {any} vars
 */
function spreadOf(X, name, vars) {
  const E = name ? X.effects[name] : null;
  if (!E) return 0;
  const d = (/** @type {any} */ v) => Math.abs(dimOf(v, { w: 0, h: 0, tokens: X.look.tokens, vars }));
  return E.steps.reduce((/** @type {number} */ s, /** @type {any} */ x) => s + (x.blur !== undefined ? 3 * d(x.blur) : 0) + (x.offset ? Math.max(d(x.offset[0]), d(x.offset[1])) : 0) + (x.dilate !== undefined ? d(x.dilate) : 0), 0);
}

/**
 * The points an arc of a path passes (SVG's own reading of an arc: its centre from its ends, radii and flags), from one end to the other.
 * @param {number} x1 @param {number} y1 @param {number} rx @param {number} ry @param {number} turn degrees @param {number} large @param {number} sweep @param {number} x2 @param {number} y2
 */
function arcPoints(x1, y1, rx, ry, turn, large, sweep, x2, y2) {
  if (!rx || !ry) return [[x2, y2]];
  const f = (turn * Math.PI) / 180, cf = Math.cos(f), sf = Math.sin(f), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const xp = cf * dx + sf * dy, yp = -sf * dx + cf * dy, k = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (k > 1) { rx *= Math.sqrt(k); ry *= Math.sqrt(k); }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp, den = rx * rx * yp * yp + ry * ry * xp * xp;
  const c = (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, den ? num / den : 0)), cxp = (c * rx * yp) / ry, cyp = (-c * ry * xp) / rx;
  const cx = cf * cxp - sf * cyp + (x1 + x2) / 2, cy = sf * cxp + cf * cyp + (y1 + y2) / 2;
  const angle = (/** @type {number} */ ux, /** @type {number} */ uy, /** @type {number} */ vx, /** @type {number} */ vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = angle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = angle((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
  return Array.from({ length: 17 }, (_, i) => { const t = t1 + (dt * i) / 16; return [cx + rx * cf * Math.cos(t) - ry * sf * Math.sin(t), cy + rx * sf * Math.cos(t) + ry * cf * Math.sin(t)]; });
}

/**
 * The box a path's outline spans in its own units: every point its commands reach, a curve's control points with them (a little more than the curve,
 * never less), and the points an arc passes. @param {string} d @returns {number[] | null}
 */
function pathSpan(d) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  /** @type {number[]} */ const xs = [];
  /** @type {number[]} */ const ys = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const num = () => Number(tokens[i++]), put = (/** @type {number} */ px, /** @type {number} */ py) => { xs.push(px); ys.push(py); };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd !== cmd.toUpperCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') { x = sx; y = sy; continue; }
    if (i >= tokens.length || /[A-Za-z]/.test(tokens[i])) continue;
    if (C === 'M' || C === 'L' || C === 'T') { x = num() + ox; y = num() + oy; put(x, y); if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; } }
    else if (C === 'H') { x = num() + ox; put(x, y); }
    else if (C === 'V') { y = num() + oy; put(x, y); }
    else if (C === 'C' || C === 'S' || C === 'Q') { const n = C === 'C' ? 3 : 2; for (let k = 0; k < n; k++) { const px = num() + ox, py = num() + oy; put(px, py); if (k === n - 1) { x = px; y = py; } } }
    else if (C === 'A') {
      const rx = Math.abs(num()), ry = Math.abs(num()), turn = num(), large = num(), sweep = num(), nx = num() + ox, ny = num() + oy;
      for (const [px, py] of arcPoints(x, y, rx, ry, turn, large, sweep, nx, ny)) put(px, py);
      x = nx; y = ny;
    } else i++;
  }
  return xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null;
}

/**
 * Where a part stands and where it paints on the canvas, as boxes [x0, y0, x1, y1]: its geometry as the renderer places it (scripts/draw.mjs) and its
 * stroke (where it stands, which what is painted over it rests on); and that widened by what its effect spreads (where its image reaches; an effect
 * drawn by the key light has already been removed). A rectangle only stroked stands on its four edges, each as wide as its
 * stroke and its corners' round. Words a print track sets on a face (printed: by thing and face) reach as far as the widest of them, as the Flat
 * drawing sets them in place of its own. @param {any} X @param {any} p @param {any} t a thing or a link @param {any} type
 * @param {Map<string, string[]>} [printed] @returns {{ stands: number[][], paints: number[][] }}
 */
function footOf(X, p, t, type, printed = new Map()) {
  const T = X.look.tokens, vars = { ...(type.defaults ?? {}), ...(t.vars ?? {}), ...(t.means ? { means: t.means } : {}) };
  const b = t.route ? [0, 0, 0, 0] : p.in ? t.boxes?.[p.in] ?? t.box : t.box, B = { x: b[0], y: b[1], w: b[2], h: b[3] };
  const d = (/** @type {any} */ v) => dimOf(v, { w: B.w, h: B.h, tokens: T, vars });
  const at = (/** @type {any} */ v) => (typeof v === 'string' ? /** @type {number[]} */ (t.points?.[v.slice(1)]) : [B.x + d(v[0]), B.y + d(v[1])]);
  const span = (/** @type {number[][]} */ pts) => [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
  const stroke = p.width !== undefined ? d(p.width) / 2 : p.stroke && p.stroke !== 'none' ? 1 : 0, spread = spreadOf(X, p.filter, vars);
  const both = (/** @type {number[][]} */ boxes) => ({ stands: boxes.map((b) => [b[0] - stroke, b[1] - stroke, b[2] + stroke, b[3] + stroke]), paints: boxes.map((b) => [b[0] - stroke - spread, b[1] - stroke - spread, b[2] + stroke + spread, b[3] + stroke + spread]) });
  /** @type {number[]} */
  let f;
  if (p.rect || p.image) {
    const g = (p.rect ?? p.image).grow ? (p.rect ?? p.image).grow.map(d) : [0, 0, 0, 0];
    f = [B.x - g[0], B.y - g[1], B.x + B.w + g[2], B.y + B.h + g[3]];
    // Only stroked: its four edges.
    if (p.rect && (p.fill === undefined || p.fill === 'none')) {
      const w = Math.max(1, p.rect.r !== undefined ? d(p.rect.r) : 0) + spread;
      if (f[2] - f[0] > 4 * w && f[3] - f[1] > 4 * w) return both([[f[0], f[1], f[2], f[1] + w], [f[0], f[3] - w, f[2], f[3]], [f[0], f[1] + w, f[0] + w, f[3] - w], [f[2] - w, f[1] + w, f[2], f[3] - w]]);
    }
  }
  else if (p.circle) { const [x, y] = at(p.circle.at), r = d(p.circle.r); f = [x - r, y - r, x + r, y + r]; }
  else if (p.ellipse) { const [x, y] = at(p.ellipse.at), rx = d(p.ellipse.r[0]), ry = d(p.ellipse.r[1]); f = [x - rx, y - ry, x + rx, y + ry]; }
  else if (p.line) f = span([at(p.line.from), at(p.line.to)]);
  else if (p.path) {
    const [x, y, w, h] = p.path.box.map(d), k = [w / p.path.units, h / p.path.units], own = pathSpan(p.path.d);
    f = own ? [B.x + x + own[0] * k[0], B.y + y + own[1] * k[1], B.x + x + own[2] * k[0], B.y + y + own[3] * k[1]] : [B.x + x, B.y + y, B.x + x + w, B.y + y + h];
  }
  else if (p.glyph) { const [x, y] = at(p.glyph.at), s = d(p.glyph.size); f = [x, y, x + s, y + s]; }
  else if (p.text) {
    const W = p.text, words = wordsOn(t, W.face) ?? [], [x, y] = at(W.at), size = d(W.size), weight = d(W.weight), M = X.look.metrics;
    const lines = W.lineHeight !== undefined ? words : [W.separator ? words.join(` ${W.separator} `) : words.join(' ')], lh = W.lineHeight !== undefined ? d(W.lineHeight) : 0;
    const wide = Math.max(0, ...[...lines, ...(printed.get(`${t.id}|${W.face}`) ?? [])].map((l) => textWidth(M, W.upper ? l.toUpperCase() : l, size, weight) + (W.tracking !== undefined ? d(W.tracking) * l.length : 0) + (W.gap !== undefined ? d(W.gap) * 2 * words.length : 0)));
    const x0 = W.anchor === 'middle' ? x - wide / 2 : W.anchor === 'end' ? x - wide : x, first = y - ((lines.length - 1) * lh) / 2;
    f = [x0, first - size, x0 + wide, first + (lines.length - 1) * lh + size * 0.3];
  }
  else if (p.row) {
    // The box it lays its glyph and words in, as wide either side of its middle as the widest words printed there need.
    const Wd = p.row.words, more = (printed.get(`${t.id}|${Wd.face}`) ?? []).map((l) => textWidth(X.look.metrics, l, d(Wd.size), d(Wd.weight)) + (p.row.glyph ? d(p.row.glyph.size) + d(p.row.gap ?? 0) : 0));
    const half = Math.max(B.w / 2, ...more);
    f = [B.x + B.w / 2 - half, B.y, B.x + B.w / 2 + half, B.y + B.h];
  }
  else if (p.route) f = span(t.route);
  else if (p.head) { const tip = t.route[t.route.length - 1], hl = d(p.head.length); f = [tip[0] - hl, tip[1] - hl, tip[0] + hl, tip[1] + hl]; }
  else f = [B.x, B.y, B.x + B.w, B.y + B.h];
  return both([f]);
}

const area = (/** @type {number[]} */ r) => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
const hull = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
/** Whether two boxes overlap (by more than touching). @param {number[]} a @param {number[]} b */
const meets = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5;
/** Whether two feet (lists of boxes) overlap anywhere. @param {number[][]} A @param {number[][]} B */
const overlaps = (A, B) => A.some((a) => B.some((b) => meets(a, b)));
/** Boxes drawn together where one image of both wastes little (their hull is not half again what they cover), else apart. @param {number[][]} boxes */
function clustersOf(boxes) {
  const out = boxes.map((b) => b.slice());
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < out.length && !merged; i++) for (let j = i + 1; j < out.length && !merged; j++) {
      const h = hull(out[i], out[j]);
      if (area(h) <= 1.5 * (area(out[i]) + area(out[j]))) { out[i] = h; out.splice(j, 1); merged = true; }
    }
  }
  return out;
}

/** A run's parts cut where the joint that carries them or their kind changes, as the renderer wraps a joint's run (its partsIn). @param {any[]} parts @param {any} R */
function runsOf(parts, R) {
  /** @type {{ joint: string, kind: string, parts: any[] }[]} */
  const out = [];
  for (const p of parts) {
    const joint = p.joint ?? '', kind = kindOf(p, R), last = out[out.length - 1];
    if (last && last.joint === joint && last.kind === kind) last.parts.push(p); else out.push({ joint, kind, parts: [p] });
  }
  return out;
}

/**
 * The SVG of one piece alone, as the renderer draws it: its thing (or link) with only the piece's parts, off its joint (the Spatial view moves it), its
 * visible effects included, framed to its box at its size in pixels. @param {any} X @param {any} piece
 */
function svgOf(X, piece) {
  const own = piece.of === 'thing' ? X.things.find((/** @type {any} */ t) => t.id === piece.id) : X.links.find((/** @type {any} */ l) => l.id === piece.id);
  const type = X.types[own.object];
  const parts = piece.parts.map(({ joint, ...p }) => p);
  // Its type with only the piece's parts, under its own id (the renderer reads a link's round from the layer's types by it).
  const alone = { ...type, parts, rig: { joints: [], actions: {} } };
  const Y = { ...X, things: piece.of === 'thing' ? [own] : [], links: piece.of === 'link' ? [{ ...own, drawn: false }] : [], layers: [piece.layer], types: { ...X.types, [own.object]: alone }, pool: 0 };
  const svg = drawSvg(Y, { prefix: `rf-${piece.key}` });
  return svg.replace(/^<svg ([^>]*?)viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `<svg $1viewBox="${piece.box.join(' ')}" width="${piece.px[0]}" height="${piece.px[1]}"`);
}

/**
 * The drawing's pieces, in the order it paints them (every layer, each thing's parts in it then each link's), each with where it stands: it rests on the
 * pieces painted before it that it covers, its kind's standoff above the highest, as deep as its kind (canvas units). A piece whose parts paint nothing
 * is not one. @param {any} L @param {any} X @returns {Piece[]}
 */
export function piecesOf(L, X) {
  const R = standsInRelief(L, X), out = /** @type {Piece[]} */ ([]);
  if (!R) return out;
  const paintedShadows = L.looks[X.look.id]?.spatial?.drawingShadow === 0;
  const canvas = [0, 0, X.W, X.H];
  // Every set of words a print track sets on a face, by thing and face: a piece showing that face is drawn wide enough for each.
  /** @type {Map<string, string[]>} */
  const printed = new Map();
  for (const x of timeOf(L, X).scene.tracks) if (x.print !== undefined) printed.set(`${x.print}|${x.face}`, [...(printed.get(`${x.print}|${x.face}`) ?? []), Array.isArray(x.show) ? x.show.join(' ') : String(x.show)]);
  /** @param {'thing' | 'link'} of @param {any} own @param {string} layer @param {any[]} parts */
  const add = (of, own, layer, parts) => {
    const type = X.types[own.object];
    // Where the key light casts the drawing’s shadows, remove their painted copies before measuring and drawing.
    const visible = paintedShadows ? parts : parts.filter(p => !p.casts).map(p => X.effects[p.filter]?.casts ? { ...p, filter: undefined } : p);
    for (const run of runsOf(visible, R)) {
      const feet = run.parts.map((p) => footOf(X, p, own, type, printed)), foot = feet.flatMap((f) => f.stands), paint = feet.flatMap((f) => f.paints);
      // Drawn as one image where one wastes little, else as one for each part of it that stands apart (a ring's edges, a card's corners), each
      // resting on the highest piece painted before it that it covers, its kind's standoff above it; a shape on a piece of its own thing (a detail of
      // its own face: an icon's ring, a gauge's needle) stands as deep as a detail.
      /** @type {Piece[]} */
      const mine = [];
      for (const c of clustersOf(paint)) {
        const where = foot.filter((f) => meets(f, c));
        let base = 0, under = null;
        // A glow is light, not matter: nothing rests on it.
        for (const q of out) if (q.kind !== 'glow' && q.z + q.depth > base && overlaps(q.foot, where)) { base = q.z + q.depth; under = q; }
        const kind = run.kind === 'shape' && under?.of === of && under?.id === own.id ? 'detail' : run.kind, z = r4(base + R.standoff[kind]);
        const lo = [Math.max(canvas[0], Math.floor(c[0] - R.margin)), Math.max(canvas[1], Math.floor(c[1] - R.margin))], hi = [Math.min(canvas[2], Math.ceil(c[2] + R.margin)), Math.min(canvas[3], Math.ceil(c[3] + R.margin))];
        if (hi[0] - lo[0] < 1 || hi[1] - lo[1] < 1) continue;
        const box = [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]], k = Math.min(R.resolution, R.most / Math.max(box[2], box[3]));
        const piece = /** @type {Piece} */ ({ key: `p${out.length + mine.length}`, of, id: own.id, layer, joint: run.joint, kind, parts: run.parts, foot: where, box, px: [Math.max(1, Math.round(box[2] * k)), Math.max(1, Math.round(box[3] * k))], svg: '', z, depth: R.depth[kind] });
        piece.svg = svgOf(X, piece);
        mine.push(piece);
      }
      // Only a run the renderer draws something for stands.
      if (mine.length && /<(rect|circle|ellipse|line|path|image|text|polygon)\b/.test(mine[0].svg.slice(mine[0].svg.indexOf('</defs>')))) out.push(...mine);
    }
  };
  for (const layer of X.layers) {
    for (const t of X.things) {
      const type = X.types[t.object];
      add('thing', t, layer, type.parts.filter((/** @type {any} */ p) => (p.layer ?? type.layer) === layer && drawn(p, t, X.look) && !paintsNothing(p)));
    }
    for (const l of X.links) {
      const type = X.types[l.object];
      add('link', l, layer, type.parts.filter((/** @type {any} */ p) => (p.layer ?? type.layer) === layer && !paintsNothing(p)));
    }
  }
  return out;
}

/** Every piece's SVG, its box on the canvas and its size in pixels, by key: what the scene's drawing parts show. @param {any} L @param {any} X */
export function drawingOf(L, X) {
  // The attribute the renderer marks a face's words with (data/hooks.json), so a print can set its words where they stand.
  return { faces: standsInRelief(L, X)?.faces, pieces: Object.fromEntries(piecesOf(L, X).map((p) => [p.key, { svg: p.svg, box: p.box, px: p.px }])) };
}

/* ------------------------------------------------------------------ the scene */
/**
 * The scene an infographic stands as in relief: its page on the floor, every thing on it as a type made from its pieces, its links' dots on their own
 * routes, and its time as the Flat view plays it. @param {any} L @param {any} X @param {any} time @param {any} base the app's projection's scene
 * @param {any} S the scene layer (its catalog takes the types made here)
 */
export function reliefScene(L, X, time, base, S) {
  const R = /** @type {any} */ (standsInRelief(L, X)), unit = L.layer.spatial.unit, T = X.look.tokens, pieces = piecesOf(L, X);
  // The stand, made to the drawing's shape: the board's page stretched to the drawing, every other body of it (its feet) kept in proportion at the
  // page's width, so the page's foot stands where the feet hold it.
  const B = R.board, kx = X.W / B.size[0], ky = X.H / B.size[1], foot = R.foot * kx, standId = `stand-${X.id}`.slice(0, 63);
  const board = structuredClone(S.catalog[B.object]);
  const fit = (/** @type {any} */ p) => (p.bodies?.includes(B.page)
    ? { ...p, at: [r4(p.at[0] * kx), r4(foot + (p.size[1] * ky) / 2), p.at[2]], size: [r4(p.size[0] * kx), r4(p.size[1] * ky), p.size[2]] }
    : { ...p, at: p.at.map((/** @type {number} */ v) => r4(v * kx)), size: p.size.map((/** @type {number} */ v) => r4(v * kx)) });
  S.catalog[standId] = { ...board, parts: board.parts.map(fit), rig: { ...board.rig, joints: board.rig.joints.map((/** @type {any} */ j) => ({ ...j, at: j.at.map((/** @type {number} */ v) => r4(v * kx)), parts: j.parts.map(fit) })) } };
  S.sourceOf[standId] = `the stand of ${X.id}'s relief (${B.object}, made to its shape)`;
  /** A canvas point as the world has it on the page, at a height above the page in canvas units. @param {number[]} p @param {number} z */
  const onPage = (p, z) => [r4((p[0] - X.W / 2) / unit), r4(foot + (X.H - p[1]) / unit), r4(R.gap + z / unit)];
  // A part off the picked trace dims as it does on the Flat drawing (the app's projection's rule).
  const choice = time.scene.choices[0]?.options.length > 1 ? time.scene.choices[0].id : undefined, only = X.flows.length === 1 ? X.flows[0].id : undefined;
  const offTrace = (/** @type {any} */ t) => (!t.on ? {} : X.together ? (t.on.length ? {} : { dim: X.look.dim }) : choice ? { dim: X.look.dim, trace: { choice, options: t.on } } : only && !t.on.includes(only) ? { dim: X.look.dim } : {});
  // The faces a print track changes, by thing: a piece showing one names it, so the words printed there show on it.
  const printed = new Set(time.scene.tracks.filter((/** @type {any} */ x) => x.print !== undefined).map((/** @type {any} */ x) => `${x.print}|${x.face}`));
  const facesOf = (/** @type {any} */ p) => (p.text ? [p.text.face] : p.row ? [p.row.words.face, ...(p.row.detail ? [p.row.detail.face] : [])] : []);
  /** @type {any[]} */
  const things = [{ id: 'stand-page', object: standId, at: [0, 0, 0] }];
  /** Every thing and link the drawing draws, by its id in the scene. @type {Map<string, string>} */
  const made = new Map();
  const ids = new Set(X.things.map((/** @type {any} */ t) => t.id));
  /**
   * A thing or a link of the drawing stood as a type of its own pieces, moving on its 2D joints. @param {'thing' | 'link'} of @param {any} own
   * @param {Piece[]} mine
   */
  const stand = (of, own, mine) => {
    const type2 = X.types[own.object], vars = { ...(type2.defaults ?? {}), ...(own.vars ?? {}) };
    const hull2 = mine.map((p) => [p.box[0], p.box[1], p.box[0] + p.box[2], p.box[1] + p.box[3]]).reduce(hull);
    const [bx, by, bw, bh] = own.box ?? [hull2[0], hull2[1], hull2[2] - hull2[0], hull2[3] - hull2[1]], cx = bx + bw / 2, cy = by + bh / 2;
    const d = (/** @type {any} */ v) => dimOf(v, { w: bw, h: bh, tokens: T, vars });
    const joints2 = /** @type {any[]} */ (type2.rig?.joints ?? []), J2 = new Map(joints2.map((j) => [j.id, j]));
    const pivot = (/** @type {any} */ j) => (j.at ? [bx + d(j.at[0]), by + d(j.at[1])] : [cx, cy]);
    /** The joint's own move at a value, as the Flat runtime makes it (scripts/play.js transformOf). @param {any} j @param {number} v */
    const ownMove = (j, v) => {
      if (j.type === 'prismatic') { const s = j.axis[0] === '-' ? -1 : 1; return j.axis.slice(-1) === 'x' ? move2(s * v, 0) : move2(0, s * v); }
      if (j.type === 'revolute') { const a = (v * Math.PI) / 180; return about([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0], pivot(j)); }
      if (j.type === 'scale') return about([v, 0, 0, v, 0, 0], pivot(j));
      return I2;
    };
    /** Where a joint and everything above it stand at home. @param {string | undefined} id @returns {Affine} */
    const home = (id) => { const j = id ? J2.get(id) : null; return j ? times(home(j.parent), ownMove(j, j.home)) : I2; };
    const local = (/** @type {number[]} */ p, /** @type {number} */ z) => [r4((p[0] - cx) / unit), r4((cy - p[1]) / unit), r4(z / unit)];
    /** A piece as a part of the type, where its joint's home stands it: the faces whose words it shows that a print track changes, and the route it
     * reveals along when its link is drawn in. @param {Piece} p */
    const partOf = (p) => {
      const H = home(p.joint || undefined), c = apply(H, [p.box[0] + p.box[2] / 2, p.box[1] + p.box[3] / 2]), s = Math.sqrt(Math.abs(H[0] * H[3] - H[1] * H[2])), turn = Math.atan2(H[1], H[0]);
      const words = [...new Set(p.parts.flatMap(facesOf))].filter((f) => printed.has(`${own.id}|${f}`));
      return {
        mesh: 'drawing', drawing: p.key, at: local(c, p.z + p.depth / 2), size: [r4((p.box[2] * s) / unit), r4((p.box[3] * s) / unit), r4(Math.max(p.depth, 0.01) / unit)], ...(Math.abs(turn) > 1e-6 ? { rotate: [0, 0, r4(-turn)] } : {}),
        ...(words.length ? { words } : {}),
        ...(of === 'link' && own.drawn && own.route.length <= 16 ? { reveal: { route: own.route.map((/** @type {number[]} */ q) => [r4(q[0] - p.box[0]), r4(q[1] - p.box[1])]), reach: r4(X.drawWidth / 2) } } : {}),
      };
    };
    // Its joints, each the 2D joint it was (a slide along the page, a turn about its normal, a growth, a light), carrying its pieces: those that carry
    // a piece or a joint that does.
    const carries = new Set(mine.map((p) => p.joint).filter(Boolean));
    for (const j of [...joints2].reverse()) if (carries.has(j.id) && j.parent) carries.add(j.parent);
    const kept = joints2.filter((j) => carries.has(j.id));
    const axis = /** @type {Record<string, string>} */ ({ x: 'x', '-x': '-x', y: '-y', '-y': 'y' });
    const k = (/** @type {any} */ j, /** @type {number} */ v) => (j.type === 'prismatic' ? r4(v / unit) : v);
    const joints = kept.map((j) => ({
      id: j.id, label: clip(j.label, 40), ...(j.parent ? { parent: j.parent } : {}), type: j.type,
      ...(j.type === 'prismatic' ? { axis: axis[j.axis], at: [0, 0, 0] } : j.type === 'light' ? {} : { axis: j.type === 'revolute' ? '-z' : 'z', at: local(apply(home(j.parent), pivot(j)), 0) }),
      min: k(j, j.min), max: k(j, j.max), home: k(j, j.home), parts: mine.filter((p) => p.joint === j.id).map(partOf),
    }));
    const jointIds = new Set(joints.map((j) => j.id));
    /** @type {Record<string, any>} */
    const actions = {};
    for (const [name, a] of Object.entries(type2.rig?.actions ?? {})) {
      const keys = /** @type {any[]} */ (a.keys).map((x) => ({ at: x.at, joints: Object.fromEntries(Object.entries(x.joints).filter(([id]) => jointIds.has(id)).map(([id, v]) => [id, k(J2.get(id), /** @type {number} */ (v))])) })).filter((x) => Object.keys(x.joints).length);
      if (keys.length >= 2) actions[name] = { label: clip(a.label ?? name, 40), seconds: a.seconds, ease: 'smooth', keys };
    }
    const fixed = mine.filter((p) => !p.joint).map(partOf);
    // A thing whose drawing never moves still answers a pick: it lifts toward the viewer and settles (data/layer.json spatial.stands.relief lift).
    if (!actions[S.layer.pick.action]) {
      joints.push({ id: 'lift', label: 'Lifts toward the viewer', type: 'prismatic', axis: 'z', at: [0, 0, 0], min: 0, max: r4(R.lift.depth / unit), home: 0, parts: fixed.splice(0) });
      actions[S.layer.pick.action] = { label: 'It lifts and settles', seconds: R.lift.seconds, ease: 'smooth', keys: [{ at: 0, joints: { lift: 0 } }, { at: 0.4, joints: { lift: r4(R.lift.depth / unit) } }, { at: 1, joints: { lift: 0 } }] };
    }
    // A link stands under its own id unless a thing of the drawing has it.
    const sid = of === 'link' && ids.has(own.id) ? `${own.id}-link` : own.id, words = own.label ?? own.lines?.join(' ') ?? sid, id = `relief-${X.id}-${sid}`.slice(0, 63);
    S.catalog[id] = {
      label: clip(words, 40), meaning: clip(`${own.id} of ${X.id}, its Flat drawing (${own.object}) stood in relief: ${mine.length} pieces, each where the Flat drawing paints it.`, 200),
      labelHeight: r4(bh / 2 / unit + 0.1), parts: fixed, rig: { joints, actions },
    };
    S.sourceOf[id] = `the relief of ${X.id}`;
    made.set(own.id, sid);
    // A pick plays the same action as Flat. Only a drawn thing owns input, never a link's paint.
    const flow = L.layer.flow, input = of === 'thing' && !own.artwork?.backdrop ? type2.rig?.actions : null;
    const click = input?.[flow.click] ? flow.click : flow.pick;
    things.push({ id: sid, object: id, at: onPage([cx, cy], 0), ...(words ? { label: words } : {}), ...offTrace(own),
      ...(input?.[flow.press] && actions[flow.press] ? { onPress: flow.press } : {}),
      ...(input?.[click] && actions[click] ? { onClick: click } : {}),
    });
  };
  for (const t of X.things) { const mine = pieces.filter((p) => p.of === 'thing' && p.id === t.id); if (mine.length) stand('thing', t, mine); }
  for (const l of X.links) { const mine = pieces.filter((p) => p.of === 'link' && p.id === l.id); if (mine.length) stand('link', l, mine); }
  // A link's dots ride its own route, in front of every piece the route passes over; the link's drawing stands as a thing of its own (the scene's
  // arrow never shows).
  const links = X.links.filter((/** @type {any} */ l) => made.has(l.from) && made.has(l.to)).map((/** @type {any} */ l) => {
    const span2 = [Math.min(...l.route.map((/** @type {number[]} */ q) => q[0])), Math.min(...l.route.map((/** @type {number[]} */ q) => q[1])), Math.max(...l.route.map((/** @type {number[]} */ q) => q[0])), Math.max(...l.route.map((/** @type {number[]} */ q) => q[1]))];
    const over = Math.max(0, ...pieces.filter((p) => overlaps(p.foot, [[span2[0] - 2, span2[1] - 2, span2[2] + 2, span2[3] + 2]])).map((p) => p.z + p.depth));
    return { id: l.id, from: made.get(l.from), to: made.get(l.to), show: 'never', route: 'page', points: l.route.map((/** @type {number[]} */ q) => onPage(q, over)) };
  });
  const linkIds = new Set(links.map((/** @type {any} */ l) => l.id)), traceAt = (/** @type {number} */ s) => time.options.find((/** @type {any} */ o) => s >= o.from && s < o.to)?.label ?? X.title;
  const hasAction = (/** @type {string} */ id, /** @type {string} */ action) => Boolean(S.catalog[`relief-${X.id}-${made.get(id)}`.slice(0, 63)]?.rig.actions[action]);
  const printsOn = (/** @type {string} */ id, /** @type {string} */ face) => { const type = S.catalog[`relief-${X.id}-${made.get(id)}`.slice(0, 63)]; return Boolean(type && [...type.parts, ...type.rig.joints.flatMap((/** @type {any} */ j) => j.parts)].some((/** @type {any} */ p) => p.words?.includes(face))); };
  /** @type {any[]} */
  const tracks = [];
  for (const x of time.scene.tracks) {
    const start = r4(Math.max(0, x.start));
    // A thing's or a link's channels (how much shows, how far below its place it stands, how much of it is drawn) move as the Flat tween moves them.
    if (x.fade !== undefined) {
      if (made.has(x.fade) && ['show', 'rise', 'draw'].includes(x.face)) { const w = (/** @type {number} */ v) => (x.face === 'rise' ? r4(v / unit) : v); tracks.push({ tween: made.get(x.fade), channel: x.face, start, seconds: x.seconds, from: w(x.from), to: w(x.to), easing: x.easing }); }
      continue;
    }
    // Words a print track sets on a face show on the piece that shows that face, set where its words stand.
    if (x.print !== undefined) { if (made.has(x.print) && printsOn(x.print, x.face)) tracks.push({ print: made.get(x.print), face: x.face, start, words: Array.isArray(x.show) ? x.show.join(' ') : String(x.show), ...(x.said ? { said: true } : {}) }); continue; }
    if (x.move !== undefined || x.go !== undefined) continue;
    if (x.flow) { const flow = x.flow.filter((/** @type {string} */ id) => linkIds.has(id)); if (flow.length) tracks.push({ flow, start, seconds: x.seconds }); }
    else if (x.say !== undefined) tracks.push({ say: x.say, by: traceAt(x.start), start, seconds: x.seconds });
    else if (x.act !== undefined) { if (made.has(x.act) && hasAction(x.act, x.action)) tracks.push({ act: made.get(x.act), action: x.action, start, repeat: x.repeat }); }
    else if (x.shot !== undefined) { const frame = x.shot.filter((/** @type {string} */ id) => made.has(id)).map((/** @type {string} */ id) => made.get(id)); if (frame.length) tracks.push({ shot: frame, view: 'upright', start, ...(x.seconds ? { seconds: x.seconds } : {}), ...(x.zoom ? { zoom: x.zoom } : {}), ...(x.glide !== undefined ? { glide: x.glide } : {}), ...(x.fixed ? { fixed: true } : {}) }); }
  }
  const theme = X.look.theme ?? 'dark';
  return {
    $schema: base.$schema, id: base.id, title: base.title, about: base.about,
    source: { description: `${X.ig.source.description} Stood in relief from its own Flat drawing (the infographic layer, scripts/relief.mjs).`, ...(X.ig.source.from ? { from: X.ig.source.from } : {}) },
    objects: [...new Set(things.map((t) => t.object))],
    things,
    ...(links.length ? { links } : {}),
    drawing: { src: `${BASE}reliefs/${encodeURIComponent(X.id)}.json?theme=${encodeURIComponent(theme)}&stand=${encodeURIComponent(X.ig.spatial.stand)}` },
    views: [{ id: 'upright', ...R.view }],
    time: base.time,
    tracks,
    ...(base.chapters ? { chapters: base.chapters } : {}),
    ...(base.choices ? { choices: base.choices } : {}),
    // It opens framing the drawing, as the Flat view does.
    camera: { view: 'upright', frame: made.has('canvas') ? [/** @type {string} */ (made.get('canvas'))] : ['stand-page'] },
    labels: 'focus',
    ...(X.together ? { direction: { rules: [] } } : {}),
    flatOnly: [],
    // What the scene layer's objects contract finds in each type made here, as it finds it in a type of its catalog.
    made: things.filter((t) => t.object !== standId).flatMap((t) => holdType(S.catalog[t.object], `the relief of ${X.id} ${t.object}`)),
  };
}

// Run as a script: spatial.mjs imports this module, so it is imported once this one has loaded (not awaited at its top, which would wait on itself).
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  Promise.all([import('./layer.mjs'), import('./spatial.mjs'), import('./pages.mjs')]).then(([{ loadLayer, expand }, { spatialView }, { standing }]) => {
    const args = process.argv.slice(2), option = (/** @type {string} */ f) => { const i = args.indexOf(f); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
    const theme = option('--theme'), stand = option('--stand'), brief = args.includes('--brief'), ids = args.filter((a) => a !== '--brief');
    if (!ids.length) { console.error('usage: relief.mjs <infographic> ... [--theme light|dark] [--stand relief] [--brief]'); process.exit(2); }
    const L = loadLayer();
    let bad = 0;
    for (const id of ids) {
      const X = standing(L, expand(L, id, { theme }), stand);
      if (!standsInRelief(L, X)) { console.error(`${id} does not stand in relief (its spatial.stand; --stand relief stands it so)`); bad++; continue; }
      const pieces = piecesOf(L, X);
      if (!brief) for (const p of pieces) console.log(`${p.key.padEnd(5)} ${p.id.padEnd(22)} ${p.layer.padEnd(9)} ${(p.joint || '-').padEnd(10)} ${p.kind.padEnd(6)} box ${p.box.join(',').padEnd(20)} z ${String(p.z).padEnd(6)} deep ${p.depth}`);
      const px = pieces.reduce((a, p) => a + p.px[0] * p.px[1], 0), deep = Math.max(0, ...pieces.map((p) => p.z + p.depth));
      const sp = spatialView(L, X, timeOf(L, X));
      console.log(`${id}: ${pieces.length} pieces, ${(px / 1e6).toFixed(1)} M pixels at most before each is cut to its outline, ${deep.toFixed(1)} canvas units deep; ${sp.found.length ? `${sp.found.length} found:\n  ${sp.found.join('\n  ')}` : 'the scene holds every check of the scene layer'}`);
      if (sp.found.length) bad++;
    }
    process.exit(bad ? 1 : 0);
  });
}
