// Lays out the forks and joins of a diagram's step flows as routes the app's grid can draw (design tool, never shipped).
//
//   node designs/sidefx-learning-studio-event-reliability-v06/scripts/fork-join.mjs <diagram.json> [--write]
//
// A flow whose `steps` (contracts/diagram-extensions.draft.schema.json) send one card's dot to several cards at once is a fork; several
// cards sending theirs to one card at once is a join (AGENTS.md rule 7: the dot splits at a fork, the dots move in sync and rejoin as
// one). The app's grid gives a card one exit per side, so a fork of more than two branches has no route of its own. This tool lays the
// diagram out with the app's own layout (src/lib/learning-diagram.js), then gives each fork and join edge waypoints (`via`): a fork leaves
// its card's bottom at distinct points and drops into each branch's top; a join leaves each branch's bottom and enters the join card's top
// at distinct points. Outer branches take the channel nearest the shared card, so no two routes cross. It prints the lint of the result;
// with --write it writes the waypoints into the file. Run it again whenever the diagram theme's sizes or the route policy change: the lint
// names any route the new geometry breaks. How far apart the points sit and the grid they snap to are data/flow-policy.json's `routes`.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { layoutDiagram, lintDiagram } from '../../../src/lib/learning-diagram.js';
import { diagramKit } from '../../../src/policy/learning-diagram.js';

const design = join(dirname(fileURLToPath(import.meta.url)), '..');
// The route policy, held to its contract.
const policy = JSON.parse(await readFile(join(design, 'data/flow-policy.json'), 'utf8'));
const validate = new Ajv({ allErrors: true, strict: true }).compile(JSON.parse(await readFile(join(design, 'contracts/flow-policy.draft.schema.json'), 'utf8')));
if (!validate(policy)) throw new Error('data/flow-policy.json breaks its contract: ' + JSON.stringify(validate.errors));
const ROUTES = policy.routes;

const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!file) throw new Error('usage: fork-join.mjs <diagram.json> [--write]');
const spec = JSON.parse(await readFile(file, 'utf8'));
/** The diagram as the app's contract reads it: no design extension members. @param {any} s */
export const plain = (s) => ({ ...s, groups: s.groups.map(({ means: _m, ...g }) => g), edges: s.edges.map(({ means: _m, ...e }) => e), flows: s.flows?.map(({ steps: _s, ...f }) => f) });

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
const issues = lintDiagram(plain(out), diagramKit);
console.log(`${spec.id}: ${forks.length} fork(s), ${joins.length} join(s), ${via.size} routed edges; lint: ${issues.length ? '\n  ' + issues.join('\n  ') : 'clean'}`);
if (process.argv.includes('--write')) {
  if (issues.length) throw new Error('not written: the lint is not clean');
  await writeFile(file, JSON.stringify(out, null, 2).replace(/\[\n\s+(-?[\d.]+),\n\s+(-?[\d.]+)\n\s+\]/g, '[$1, $2]') + '\n');
  console.log(`wrote ${file}`);
}
