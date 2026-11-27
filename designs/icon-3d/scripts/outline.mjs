// @ts-check
/**
 * An icon's shapes as the outlines a solid is extruded from (designs/icon-3d): each stroke as the region its pen covers (every point within half the
 * stroke's width of its line, so its caps and joins are round, as the icon's strokes are drawn), each filled shape as its inside, and the panel, the
 * region the icon's strokes enclose (what a flood from outside the icon never reaches), drawn back from the strokes' outer edge so its rim stands
 * inside them. Each is measured as a field on a grid (its distance outside the shape, negative inside), traced at its edge by marching squares, so an
 * outline is exact to a small share of a grid cell, and kept as closed loops: an outer loop and the holes in it, each loop cut at its sharp corners into
 * the smooth runs a spline can follow. Pure: it reads nothing and writes nothing.
 *
 *   import { outlinesOf, boundsOf } from './outline.mjs';
 *   boundsOf(icon)    [x0, y0, x1, y1]: the icon's ink, its pen included
 *   outlinesOf(icon, { cells, tolerance, corner, panel })
 *     -> { bounds: [x0, y0, x1, y1], shapes: [{ pieces: [{ loops: [{ points, runs, area }] }] }], panel: { pieces } }, on the icon's own grid
 *        (y down); a piece is an outer loop (loops[0]) and the holes in it; runs are the loop's points cut at its corners, each run from one
 *        corner to the next (a loop with no corner is one run, closed)
 */

/** Distance from p to segment ab. @param {number} px @param {number} py @param {number[]} a @param {number[]} b */
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((px - a[0]) * dx + (py - a[1]) * dy) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}

/**
 * A field on a grid: f[j * nx + i] at the point (x0 + i * h, y0 + j * h). @typedef {{ x0: number, y0: number, h: number, nx: number, ny: number, f: Float64Array }} Field
 */
/** @param {number[]} bounds @param {number} h */
function grid(bounds, h) {
  const x0 = bounds[0] - 3 * h, y0 = bounds[1] - 3 * h;
  const nx = Math.ceil((bounds[2] - bounds[0]) / h) + 7, ny = Math.ceil((bounds[3] - bounds[1]) / h) + 7;
  return { x0, y0, h, nx, ny, f: new Float64Array(nx * ny).fill(1e9) };
}

/** The pen of a stroke: distance to its lines less half its width, near the band; far away, a large number. @param {Field} F @param {any} shape */
function strokeField(F, shape) {
  const r = shape.width / 2, reach = r + 3 * F.h;
  for (const l of shape.lines) {
    const P = l.points, n = l.closed ? P.length : P.length - 1;
    for (let k = 0; k < n; k++) {
      const a = P[k], b = P[(k + 1) % P.length];
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach - F.x0) / F.h)), i1 = Math.min(F.nx - 1, Math.ceil((Math.max(a[0], b[0]) + reach - F.x0) / F.h));
      const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach - F.y0) / F.h)), j1 = Math.min(F.ny - 1, Math.ceil((Math.max(a[1], b[1]) + reach - F.y0) / F.h));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const v = segDist(F.x0 + i * F.h, F.y0 + j * F.h, a, b) - r, at = j * F.nx + i;
        if (v < F.f[at]) F.f[at] = v;
      }
    }
  }
}

/** A filled shape: inside by the even-odd rule, its distance to its edge near the edge, its sign from inside. @param {Field} F @param {any} shape */
function fillField(F, shape) {
  const edges = shape.lines.flatMap((/** @type {any} */ l) => l.points.map((/** @type {number[]} */ a, /** @type {number} */ k) => [a, l.points[(k + 1) % l.points.length]]));
  const inside = new Uint8Array(F.nx * F.ny);
  for (let j = 0; j < F.ny; j++) {
    const y = F.y0 + j * F.h, xs = [];
    for (const [a, b] of edges) if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let i = Math.max(0, Math.ceil((xs[k] - F.x0) / F.h)); i < F.nx && F.x0 + i * F.h <= xs[k + 1]; i++) inside[j * F.nx + i] = 1;
    }
  }
  const near = new Float64Array(F.nx * F.ny).fill(1e9), reach = 3 * F.h;
  for (const [a, b] of edges) {
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach - F.x0) / F.h)), i1 = Math.min(F.nx - 1, Math.ceil((Math.max(a[0], b[0]) + reach - F.x0) / F.h));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach - F.y0) / F.h)), j1 = Math.min(F.ny - 1, Math.ceil((Math.max(a[1], b[1]) + reach - F.y0) / F.h));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = segDist(F.x0 + i * F.h, F.y0 + j * F.h, a, b), at = j * F.nx + i; if (v < near[at]) near[at] = v; }
  }
  for (let at = 0; at < F.f.length; at++) { const v = inside[at] ? -Math.min(near[at], 1e9) : near[at]; if (v < F.f[at]) F.f[at] = v; }
}

/**
 * The loops where a field crosses zero, by marching squares, each point placed along its cell's edge where the field's two values say. @param {Field} F
 * @returns {number[][][]}
 */
function contours(F) {
  const { nx, ny, f, x0, y0, h } = F;
  /** @type {Map<string, number[]>} */
  const at = new Map();
  /** @type {Map<string, string[]>} */
  const next = new Map();
  const pt = (/** @type {string} */ key) => {
    if (at.has(key)) return;
    const [kind, i, j] = key.split(':'), I = Number(i), J = Number(j);
    const a = f[J * nx + I], b = kind === 'h' ? f[J * nx + I + 1] : f[(J + 1) * nx + I], t = a / (a - b);
    at.set(key, kind === 'h' ? [x0 + (I + t) * h, y0 + J * h] : [x0 + I * h, y0 + (J + t) * h]);
  };
  const link = (/** @type {string} */ p, /** @type {string} */ q) => { pt(p); pt(q); next.set(p, [...(next.get(p) ?? []), q]); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = f[j * nx + i] < 0, b = f[j * nx + i + 1] < 0, c = f[(j + 1) * nx + i + 1] < 0, d = f[(j + 1) * nx + i] < 0;
    const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (code === 0 || code === 15) continue;
    const T = `h:${i}:${j}`, R = `v:${i + 1}:${j}`, B = `h:${i}:${j + 1}`, L = `v:${i}:${j}`;
    // Each crossing runs with the inside on its left as it is walked (x right, y down), so every loop is walked one way round.
    const centre = (f[j * nx + i] + f[j * nx + i + 1] + f[(j + 1) * nx + i + 1] + f[(j + 1) * nx + i]) / 4 < 0;
    /** @type {Record<number, string[][]>} */
    const cases = {
      1: [[T, L]], 2: [[R, T]], 3: [[R, L]], 4: [[B, R]], 6: [[B, T]], 7: [[B, L]], 8: [[L, B]], 9: [[T, B]], 11: [[R, B]], 12: [[L, R]], 13: [[T, R]], 14: [[L, T]],
      5: centre ? [[B, L], [T, R]] : [[T, L], [B, R]], 10: centre ? [[R, T], [L, B]] : [[L, T], [R, B]],
    };
    for (const [p, q] of cases[code]) link(p, q);
  }
  /** @type {number[][][]} */
  const loops = [];
  const used = new Set();
  for (const start of next.keys()) {
    if (used.has(start)) continue;
    const loop = [];
    let k = start;
    while (k && !used.has(k)) { used.add(k); loop.push(/** @type {number[]} */ (at.get(k))); k = (next.get(k) ?? []).find((q) => !used.has(q)) ?? ''; }
    if (loop.length > 3) loops.push(loop);
  }
  return loops;
}

/** Signed area (positive: counter-clockwise with y down as drawn). @param {number[][]} P */
const areaOf = (P) => P.reduce((s, a, k) => { const b = P[(k + 1) % P.length]; return s + (a[0] * b[1] - b[0] * a[1]) / 2; }, 0);
/** Whether p is inside polygon P. @param {number[]} p @param {number[][]} P */
const inPoly = (p, P) => { let c = false; for (let k = 0, m = P.length - 1; k < P.length; m = k++) { const a = P[k], b = P[m]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

/** Douglas-Peucker on an open run. @param {number[][]} P @param {number} tol @returns {number[][]} */
function simplify(P, tol) {
  if (P.length < 3) return P;
  let worst = 0, at = 0;
  for (let k = 1; k < P.length - 1; k++) { const d = segDist(P[k][0], P[k][1], P[0], P[P.length - 1]); if (d > worst) { worst = d; at = k; } }
  if (worst <= tol) return [P[0], P[P.length - 1]];
  return [...simplify(P.slice(0, at + 1), tol).slice(0, -1), ...simplify(P.slice(at), tol)];
}

/** Points along a run, evenly spaced about every so far apart, its ends kept. @param {number[][]} P @param {number} every @param {boolean} closed */
function resample(P, every, closed) {
  const pts = closed ? [...P, P[0]] : P, out = [pts[0]];
  let since = 0;
  for (let k = 1; k < pts.length; k++) {
    since += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    if (since >= every && k < pts.length - 1) { out.push(pts[k]); since = 0; }
  }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}

/** A run as a spline follows it: two points when it is straight (within tol), else its points evenly spaced, so a spline fitted through them
 * cannot swing out between far points. @param {number[][]} P @param {number} tol @param {number} every @param {boolean} closed */
const runPoints = (P, tol, every, closed) => {
  if (!closed) { const s = simplify(P, tol); if (s.length === 2) return s; }
  return resample(P, every, closed);
};

/** A closed loop simplified, cut where it turns sharply into runs (each from one corner to the next, the corner at both ends). @param {number[][]} P @param {number} tol @param {number} corner degrees */
function runsOf(P, tol, corner, every) {
  // The turn at each point, measured over a short reach either side so the grid's own steps do not read as corners.
  const n = P.length, reach = Math.max(2, Math.round(n / 200)) + 2;
  const turn = P.map((_, k) => {
    const a = P[(k - reach + n) % n], b = P[k], c = P[(k + reach) % n];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    return Math.abs((Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI);
  });
  // A corner is the sharpest point of a stretch that turns by more than corner.
  const corners = [];
  for (let k = 0; k < n; k++) {
    if (turn[k] < corner) continue;
    let best = true;
    for (let d = 1; d <= reach; d++) if (turn[(k + d) % n] > turn[k] || turn[(k - d + n) % n] >= turn[k]) { best = false; break; }
    if (best) corners.push(k);
  }
  if (!corners.length) {
    const pts = runPoints(P, tol, every, true);
    return { points: pts, runs: [{ points: pts, closed: true }] };
  }
  const runs = corners.map((c, k) => {
    const e = corners[(k + 1) % corners.length], pts = [];
    for (let i = c; ; i = (i + 1) % n) { pts.push(P[i]); if (i === e && pts.length > 1) break; }
    return { points: runPoints(pts, tol, every, false), closed: false };
  });
  return { points: runs.flatMap((r) => r.points.slice(0, -1)), runs };
}

/** Loops grouped into pieces: each outer loop with the holes directly in it. @param {number[][][]} loops @param {number} tol @param {number} corner @param {number} least @param {number} every */
function piecesOf(loops, tol, corner, least, every) {
  const kept = loops.filter((P) => Math.abs(areaOf(P)) >= least);
  const depth = kept.map((P, k) => kept.filter((Q, m) => m !== k && Math.abs(areaOf(Q)) > Math.abs(areaOf(P)) && inPoly(P[0], Q)).length);
  const pieces = [];
  for (let k = 0; k < kept.length; k++) {
    if (depth[k] % 2) continue;
    const holes = kept.filter((Q, m) => depth[m] === depth[k] + 1 && inPoly(Q[0], kept[k]));
    pieces.push({ loops: [kept[k], ...holes].map((P) => ({ ...runsOf(P, tol, corner, every), area: Math.abs(areaOf(P)) })) });
  }
  return pieces;
}

/** The icon's ink: the bounds of every shape it draws, its pen's width included, on its own grid. @param {any} icon */
export function boundsOf(icon) {
  const pts = icon.shapes.filter((/** @type {any} */ s) => !s.cut).flatMap((/** @type {any} */ s) => s.lines.flatMap((/** @type {any} */ l) => l.points.map((/** @type {number[]} */ p) => [p, s.width / 2])));
  return [Math.min(...pts.map(([p, r]) => p[0] - r)), Math.min(...pts.map(([p, r]) => p[1] - r)), Math.max(...pts.map(([p, r]) => p[0] + r)), Math.max(...pts.map(([p, r]) => p[1] + r))];
}

/**
 * Every shape's outline and the panel. @param {any} icon from icon.mjs
 * @param {{ cells: number, tolerance: number, corner: number, spacing: number, panel: number | null }} o cells: grid cells across the icon's longest
 *   side; tolerance: how far a run may stray from a straight line and still be drawn as one, on the icon's grid; corner: degrees a loop must turn to
 *   be cut there; spacing: how many cells apart a curved run's points are kept; panel: how far inside
 *   the strokes' outer edge the panel's rim stands, as a share of the stroke width (null: no panel)
 */
export function outlinesOf(icon, o) {
  const drawn = icon.shapes.filter((/** @type {any} */ s) => !s.cut), bounds = boundsOf(icon);
  const h = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]) / o.cells, least = (h * h) * 6;
  const all = grid(bounds, h);
  const shapes = icon.shapes.map((/** @type {any} */ s) => {
    const F = grid(bounds, h);
    (s.fill ? fillField : strokeField)(F, s);
    if (!s.cut) for (let k = 0; k < F.f.length; k++) if (F.f[k] < all.f[k]) all.f[k] = F.f[k];
    return { pieces: piecesOf(contours(F), o.tolerance, o.corner, least, o.spacing * h) };
  });
  let panel = { pieces: /** @type {any[]} */ ([]) };
  const widest = Math.max(0, ...drawn.filter((/** @type {any} */ s) => !s.fill).map((/** @type {any} */ s) => s.width));
  if (o.panel !== null && widest > 0) {
    // What a flood from the grid's border reaches through the space no shape covers is outside; the rest is the icon's body. The panel's field is
    // its distance from the outside (a two-pass distance transform), less how far in its rim stands.
    const { nx, ny } = all, out = new Uint8Array(nx * ny), stack = [0];
    out[0] = 1;
    while (stack.length) {
      const at = /** @type {number} */ (stack.pop()), i = at % nx, j = (at - i) / nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const I = i + di, J = j + dj, q = J * nx + I;
        if (I < 0 || J < 0 || I >= nx || J >= ny || out[q] || all.f[q] < 0) continue;
        out[q] = 1; stack.push(q);
      }
    }
    const D = new Float64Array(nx * ny).map((_, k) => (out[k] ? 0 : 1e9)), s2 = Math.SQRT2;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i) D[k] = Math.min(D[k], D[k - 1] + 1); if (j) D[k] = Math.min(D[k], D[k - nx] + 1); if (i && j) D[k] = Math.min(D[k], D[k - nx - 1] + s2); if (j && i < nx - 1) D[k] = Math.min(D[k], D[k - nx + 1] + s2); }
    for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (i < nx - 1) D[k] = Math.min(D[k], D[k + 1] + 1); if (j < ny - 1) D[k] = Math.min(D[k], D[k + nx] + 1); if (i < nx - 1 && j < ny - 1) D[k] = Math.min(D[k], D[k + nx + 1] + s2); if (j < ny - 1 && i) D[k] = Math.min(D[k], D[k + nx - 1] + s2); }
    const inset = (o.panel * widest) / h, P = { ...all, f: new Float64Array(nx * ny) };
    for (let k = 0; k < D.length; k++) P.f[k] = inset - D[k];
    panel = { pieces: piecesOf(contours(P), o.tolerance * 2, 180, least * 20, o.spacing * h * 2) };
  }
  return { bounds, cell: h, shapes, panel };
}
