// Finds where a teaching diagram's cards can stand so that its drawing passes the lint, moving as few cards as it can.
//
//   node scripts/learning/place-cards.mjs src/content/workbench-learning-diagrams/<id>.json [--write]
//
// Use it after giving a diagram a card, an edge or a flow that forks or joins: the cards, groups, edges and flows are the diagram's
// own, and only where the cards stand changes. The app's layout (src/lib/learning-diagram.js) draws each group as one row's band, at
// most four cards a row, and an edge joins neighbours in a row or crosses into the next row. Every placement those rules allow is
// tried: each group in a row, alone or beside others, its cards in any order (a group of four: as declared or reversed), each row
// starting at any of the first columns, a column's gap or none between groups. Each is laid out by the app's own layout, as the app
// draws it and with its forks and joins routed as scripts/learning/fork-join.mjs routes them (routeForksAndJoins); the first whose
// lint is clean, nearest the cards' current places, is the answer. It prints the cards that move, and with --write writes the diagram
// in the house's compact style (scripts/learning/check-module.mjs formatCompact). It prints "no placement" when none passes: then the
// diagram asks for more than its grid holds (fewer cards, shorter labels, or a note moved). Reads and writes that one file only.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintDiagram } from '../../src/lib/learning-diagram.js';
import { formatCompact } from './check-module.mjs';
import { plain, routeForksAndJoins } from './fork-join.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (/** @type {string} */ p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const withoutSchema = (/** @type {any} */ d) => (({ $schema: _s, ...rest }) => rest)(d);
const kit = { theme: withoutSchema(json('src/policy/learning-diagram-theme.json')), metrics: withoutSchema(json('src/policy/learning-diagram-metrics.json')) };
const PER_ROW = 4;
const LIMIT = 100000;

const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!file) { console.error('usage: place-cards.mjs <diagram.json> [--write]'); process.exit(2); }
const spec = JSON.parse(readFileSync(file, 'utf8'));
const now = new Map(spec.nodes.map((/** @type {any} */ n) => [n.id, n.at ?? [0, 0]]));

/** Every order of a list. @template T @param {T[]} xs @returns {T[][]} */
const orders = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest])));
/** Every way to split groups into ordered rows, each row's groups in every order. @param {any[]} gs @returns {any[][][]} */
const rowings = (gs) => {
  if (!gs.length) return [[]];
  const [first, ...rest] = gs;
  return rowings(rest).flatMap((rows) => [
    [[first], ...rows],
    ...rows.map((_, i) => rows.map((r, j) => (i === j ? [first, ...r] : r))),
    ...rows.map((_, i) => [...rows.slice(0, i + 1), [first], ...rows.slice(i + 1)]),
  ]).flatMap((rows) => [rows.map((r) => r)]).filter((rows) => rows.every((r) => r.reduce((n, g) => n + g.nodes.length, 0) <= PER_ROW));
};
/** Each group's card orders. @param {any} g */
const cardOrders = (g) => (g.nodes.length <= 3 ? orders(g.nodes) : [g.nodes, [...g.nodes].reverse()]);

const edges = spec.edges.map((/** @type {any} */ e) => [e.from, e.to]);
/** Whether every edge joins neighbours in a row or crosses into the next row. @param {Map<string, number[]>} at */
const drawable = (at) => edges.every(([a, b]) => {
  const [ra, ca] = /** @type {number[]} */ (at.get(a));
  const [rb, cb] = /** @type {number[]} */ (at.get(b));
  return ra === rb ? Math.abs(ca - cb) === 1 : Math.abs(ra - rb) === 1;
});
/** How far the cards move from where they stand. @param {Map<string, number[]>} at */
const cost = (at) => [...at].reduce((n, [id, [r, c]]) => n + Math.abs(r - now.get(id)[0]) + Math.abs(c - now.get(id)[1]), 0);

// Every placement the rules allow, nearest first.
/** @type {{at: Map<string, number[]>, cost: number}[]} */
const candidates = [];
const seen = new Set();
for (const rows of rowings(spec.groups)) {
  // Each row's groups in each order, with each group's cards in each order, a start column and the gaps between groups.
  /** @param {number} r @returns {Map<string, number[]>[]} */
  const rowPlacements = (r) => {
    /** @type {Map<string, number[]>[]} */
    const out = [];
    for (const gs of orders(rows[r])) {
      const cardChoices = gs.map(cardOrders);
      /** @param {number} k @param {string[][]} chosen */
      const pick = (k, chosen) => {
        if (k === gs.length) {
          const width = chosen.reduce((n, c) => n + c.length, 0);
          for (const gaps of Array.from({ length: 2 ** Math.max(0, gs.length - 1) }, (_, m) => m)) {
            const gapCount = gs.length > 1 ? [...Array(gs.length - 1).keys()].filter((i) => gaps & (1 << i)).length : 0;
            for (let start = 0; start + width + gapCount <= PER_ROW + 1; start++) {
              const at = new Map();
              let col = start;
              chosen.forEach((cards, i) => {
                for (const id of cards) at.set(id, [r, col++]);
                if (i < chosen.length - 1 && gaps & (1 << i)) col++;
              });
              out.push(at);
            }
          }
          return;
        }
        for (const c of cardChoices[k]) pick(k + 1, [...chosen, c]);
      };
      pick(0, []);
    }
    return out;
  };
  const perRow = rows.map((_, r) => rowPlacements(r));
  /** @param {number} r @param {Map<string, number[]>} acc */
  const combine = (r, acc) => {
    if (candidates.length > 400000) return;
    if (r === rows.length) {
      if (!drawable(acc)) return;
      const key = [...acc].map(([id, p]) => `${id}${p}`).sort().join();
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push({ at: new Map(acc), cost: cost(acc) });
      return;
    }
    for (const placement of perRow[r]) combine(r + 1, new Map([...acc, ...placement]));
  };
  combine(0, new Map());
}
candidates.sort((a, b) => a.cost - b.cost);

/** The diagram with its cards at these places, its waypoints dropped (they belong to the old places). @param {Map<string, number[]>} at */
const placed = (at) => ({ ...spec, nodes: spec.nodes.map((/** @type {any} */ n) => ({ ...n, at: at.get(n.id) })), edges: spec.edges.map((/** @type {any} */ { via: _v, ...e }) => e) });
let found = null;
let tried = 0;
/** What stops the placements that fail, by how often: the lint's own words, a card's name kept. @type {Map<string, number>} */
const why = new Map();
for (const c of candidates) {
  if (tried++ >= LIMIT) break;
  const draft = placed(c.at);
  // As the app draws it, then with its forks and joins routed.
  const issues = lintDiagram(plain(draft), kit);
  if (issues.length === 0) { found = { spec: draft, c }; break; }
  for (const i of issues) why.set(i, (why.get(i) ?? 0) + 1);
  try {
    const routed = routeForksAndJoins(draft);
    if (routed.issues.length === 0) { found = { spec: routed.out, c }; break; }
  } catch { /* points too close on one side: not this placement */ }
}
if (!found) {
  console.log(`${spec.id}: no placement (${candidates.length} allowed by the rules, ${Math.min(tried, LIMIT)} laid out). What stops them most often:`);
  for (const [issue, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${n}x ${issue}`);
  process.exit(1);
}
const moved = spec.nodes.filter((/** @type {any} */ n) => String(found.c.at.get(n.id)) !== String(n.at ?? [0, 0])).map((/** @type {any} */ n) => `${n.id} ${JSON.stringify(n.at ?? null)} -> ${JSON.stringify(found.c.at.get(n.id))}`);
console.log(`${spec.id}: a clean placement after ${tried} of ${candidates.length}; ${moved.length ? `moves ${moved.join(', ')}` : 'no card moves'}`);
if (process.argv.includes('--write')) {
  writeFileSync(file, formatCompact(found.spec));
  console.log(`wrote ${file}`);
}
