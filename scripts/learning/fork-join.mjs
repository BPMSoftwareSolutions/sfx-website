// Lays out the forks and joins of a teaching diagram's step flows as routes the app's grid can draw.
//
//   node scripts/learning/fork-join.mjs src/content/workbench-learning-diagrams/<id>.json [--write]
//
// A flow whose `steps` (contracts/content/workbench-learning-diagram.schema.json) send one card's dot to several cards at once is a fork; several
// cards sending theirs to one card at once is a join (AGENTS.md rule 7: the dot splits at a fork, the dots move in sync and rejoin as
// one). The app's grid gives a card one exit per side, so a fork of more than two branches has no route of its own. This tool lays the
// diagram out with the app's own layout (src/lib/learning-diagram.js), then gives each fork and join edge waypoints (`via`): a fork leaves
// its card's bottom at distinct points and drops into each branch's top; a join leaves each branch's bottom and enters the join card's top
// at distinct points. Outer branches take the channel nearest the shared card, so no two routes cross. It prints the lint of the result;
// with --write it writes the waypoints into the file. Run it again whenever the diagram theme's sizes or the route policy change: the lint
// names any route the new geometry breaks. How far apart the points sit and the grid they snap to are the theme's `routes`
// (src/policy/learning-diagram-theme.json). --write writes the diagram in the house's compact style (scripts/learning/check-module.mjs).
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layoutDiagram, lintDiagram } from '../../src/lib/learning-diagram.js';
import { formatCompact } from './check-module.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = async (/** @type {string} */ p) => (({ $schema: _s, ...rest }) => rest)(JSON.parse(await readFile(join(root, p), 'utf8')));
// The theme, as the app's diagram kit holds it: its routes are how far apart a fork's points sit and the grid they snap to.
const diagramKit = { theme: await readJson('src/policy/learning-diagram-theme.json'), metrics: await readJson('src/policy/learning-diagram-metrics.json') };
const ROUTES = diagramKit.theme.routes;

/** The diagram as the app's contract reads it: no design extension members. @param {any} s */
export const plain = (s) => ({ ...s, groups: s.groups.map(({ means: _m, ...g }) => g), edges: s.edges.map(({ means: _m, ...e }) => e), flows: s.flows?.map(({ steps: _s, ...f }) => f) });

/**
 * A diagram with its forks and joins routed: each fork and join edge given its waypoints, and the lint of the result. Throws where two
 * points on one side of a card would be closer than the route policy allows. scripts/learning/place-cards.mjs routes each placement it
 * tries with it.
 * @param {any} spec @returns {{out: any, issues: string[], forks: number, joins: number, routed: number}}
 */
export function routeForksAndJoins(spec) {

  const steps = (spec.flows ?? []).flatMap((f) => f.steps ?? []);
  const byId = new Map(spec.edges.map((/** @type {any} */ e) => [e.id, e]));
  /** Several edges of one step sharing an end: [shared node, edges]. @param {'from' | 'to'} end */
  const fans = (end) => steps.flatMap((step) => {
    const groups = new Map();
    for (const id of step) { const e = byId.get(id); groups.set(e[end], [...(groups.get(e[end]) ?? []), e]); }
    return [...groups].filter(([, es]) => es.length > 1);
  });
  const forks = fans('from');
  const joins = fans('to');
  const routed = new Set([...forks, ...joins].flatMap(([, es]) => es.map((/** @type {any} */ e) => e.id)));

  // The geometry with every routed edge as a waypoint edge, so the channels are the ones the final drawing has.
  const probe = plain({ ...spec, edges: spec.edges.map((/** @type {any} */ e) => (routed.has(e.id) ? { ...e, via: [[0, 0]] } : e)) });
  const L = /** @type {any} */ (layoutDiagram(probe, diagramKit));
  const box = (/** @type {string} */ id) => L.nodes.get(id).box;
  const groupOf = (/** @type {string} */ id) => L.nodes.get(id).group;
  const cx = (/** @type {any} */ b) => b.x + b.w / 2;
  const r1 = (/** @type {number} */ n) => Math.round(n / ROUTES.snap) * ROUTES.snap;

  /**
   * Points along a card's side for edges whose far ends sit at xs: an edge whose far end is over the card goes straight; the others leave
   * near the side they turn toward, outermost first, in the same order as their far ends.
   * @param {any} b @param {number[]} xs
   */
  function ports(b, xs) {
    const lo = b.x + ROUTES.margin;
    const hi = b.x + b.w - ROUTES.margin;
    const order = xs.map((x, i) => ({ x, i })).sort((p, q) => p.x - q.x);
    const left = order.filter((p) => p.x < lo);
    const right = order.filter((p) => p.x > hi).reverse();
    const out = new Array(xs.length);
    left.forEach((p, j) => { out[p.i] = lo + j * ROUTES.gap; });
    right.forEach((p, j) => { out[p.i] = hi - j * ROUTES.gap; });
    for (const p of order) if (out[p.i] === undefined) out[p.i] = p.x;
    const sorted = order.map((p) => out[p.i]);
    for (let k = 1; k < sorted.length; k++) if (sorted[k] - sorted[k - 1] < ROUTES.minGap) throw new Error(`${spec.id}: points on one side of a card are closer than the route policy's minGap (${ROUTES.minGap}); widen the card or move a branch`);
    return out;
  }

  /** Channel levels between two heights, outermost first at `near`. @param {number} near @param {number} far @param {number} n */
  const levels = (near, far, n) => Array.from({ length: n }, (_, k) => near + ((far - near) * (k + 1)) / (n + 1));

  const via = new Map();
  for (const [source, es] of forks) {
    const sb = box(source);
    const xs = es.map((/** @type {any} */ e) => cx(box(e.to)));
    const ps = ports(sb, xs);
    const top = groupOf(source).box.y + groupOf(source).box.h;
    const bottom = Math.min(...es.map((/** @type {any} */ e) => groupOf(e.to).labelBox.y));
    const turning = es.map((/** @type {any} */ e, /** @type {number} */ i) => ({ e, i, d: Math.abs(xs[i] - ps[i]) })).filter((t) => t.d > 0.5);
    // Outermost (farthest turn) nearest the source.
    const ys = levels(top, bottom, turning.length);
    turning.sort((p, q) => q.d - p.d).forEach((t, k) => via.set(t.e.id, [[r1(ps[t.i]), r1(ys[k])], [r1(xs[t.i]), r1(ys[k])]]));
    for (const [i, e] of es.entries()) if (!via.has(e.id)) via.set(e.id, [[r1(xs[i]), r1((top + bottom) / 2)]]);
  }
  for (const [target, es] of joins) {
    const tb = box(target);
    const xs = es.map((/** @type {any} */ e) => cx(box(e.from)));
    const ps = ports(tb, xs);
    const top = Math.max(...es.map((/** @type {any} */ e) => groupOf(e.from).box.y + groupOf(e.from).box.h));
    const bottom = groupOf(target).labelBox.y;
    const turning = es.map((/** @type {any} */ e, /** @type {number} */ i) => ({ e, i, d: Math.abs(xs[i] - ps[i]) })).filter((t) => t.d > 0.5);
    // Outermost nearest the join.
    const ys = levels(bottom, top, turning.length);
    turning.sort((p, q) => q.d - p.d).forEach((t, k) => via.set(t.e.id, [[r1(xs[t.i]), r1(ys[k])], [r1(ps[t.i]), r1(ys[k])]]));
    for (const [i, e] of es.entries()) if (!via.has(e.id)) via.set(e.id, [[r1(xs[i]), r1((top + bottom) / 2)]]);
  }

  const out = { ...spec, edges: spec.edges.map((/** @type {any} */ e) => (via.has(e.id) ? { ...e, via: via.get(e.id) } : e)) };
  return { out, issues: lintDiagram(plain(out), diagramKit), forks: forks.length, joins: joins.length, routed: via.size };
}

// Run as a command; imported (scripts/learning/place-cards.mjs), it routes nothing by itself.
if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === (await import('node:path')).resolve(process.argv[1]).toLowerCase()) {
  const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!file) throw new Error('usage: fork-join.mjs <diagram.json> [--write]');
  const spec = JSON.parse(await readFile(file, 'utf8'));
  const { out, issues, forks, joins, routed } = routeForksAndJoins(spec);
  console.log(`${spec.id}: ${forks} fork(s), ${joins} join(s), ${routed} routed edges; lint: ${issues.length ? '\n  ' + issues.join('\n  ') : 'clean'}`);
  if (process.argv.includes('--write')) {
    if (issues.length) throw new Error('not written: the lint is not clean');
    await writeFile(file, formatCompact(out));
    console.log(`wrote ${file}`);
  }
}
