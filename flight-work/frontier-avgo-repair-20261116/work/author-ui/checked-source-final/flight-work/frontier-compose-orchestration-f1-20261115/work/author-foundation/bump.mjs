// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation: the cascade the version gate requires
// (scripts/contracts/compat.mjs), applied mechanically: every contract whose rule changes, or whose $ref names one that
// does, moves to its next version, and every reference to it follows (contracts, the manifest, the boundary registry,
// the content store's collection registry). Each moved contract's $comment says why. Run once from the repository root.
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://www.sidefx.io/contracts/';
const F = 'flight frontier-compose-orchestration-f1-20261115, docs/compose-orchestration-plan.md 7.1';
/** path -> [from, to, why] */
const bumps = {
  'workbench/composition': [4, 5, 'the candidate is compose/orchestration-defs v1 candidate (it may carry a scenario); derivation, a derivation proposed and not yet applied; every stored v4 document is valid (additive)'],
  'workbench/composition-revision': [2, 3, 'the candidate is compose/orchestration-defs v1 candidate (its scenario kept with each revision); intent remove-segment'],
  'workbench/compose/edits': [4, 5, 'its references at their next versions (workbench/composition-revision v3); nothing else changed'],
  'workbench/compose/simulate': [4, 5, 'its references at their next versions (compose/edits v5); nothing else changed'],
  'workbench/compose-view': [8, 9, 'the scenario: a composition\'s summary names its scenario and a pending derivation; the composer draws the scenario, an operation inspected (inspect=operation, op) and the claims beside another run (compare); the review draws the scenario (compose/orchestration-defs v1); every other definition at its next version'],
  'page-context': [20, 21, 'its references at their next versions (workbench/view v10, compose-view v9, operations-view v5, author-view v6); nothing else changed'],
  'external/sfx-api/event': [1, 2, 'the nested invocation\'s invokingCellId and scenarioId typed; the members of execution-graph-captured.v1 derive reads (cells, edges) and run.admitted\'s capability subject and namespace typed'],
  'policy/workbench': [11, 12, 'compose.callKinds and compose.tree'],
  'workbench/operations/runs': [1, 2, 'a run page\'s tab (tab: operations-defs runTab or orchestration) and its orchestration (compose/orchestration-defs v1 orchestration)'],
  'query/workbench': [6, 7, 'tab orchestration; open, steps and derive (the Orchestration tab); inspect operation and op, and compare (the composer); the derivation notices; filter at workbench/operations/runs v2'],
  'workbench/view': [9, 10, 'its references at their next versions (query/workbench v7, workbench/operations/runs v2, workbench/views-page v9); nothing else changed'],
  'workbench/views-page': [8, 9, 'its references at their next versions (workbench/view v10); nothing else changed'],
  'workbench/operations-view': [4, 5, 'its references at their next versions (workbench/operations/runs v2, workbench/view v10); nothing else changed'],
  'workbench/author-view': [5, 6, 'its references at their next versions (workbench/view v10); nothing else changed'],
  'workbench/compose/ask': [6, 7, 'its references at their next versions (workbench/view v10); nothing else changed'],
  'workbench/compose/catalog': [4, 5, 'its references at their next versions (query/workbench v7); nothing else changed'],
  'workbench/input/compose-place': [3, 4, 'its references at their next versions (query/workbench v7); nothing else changed'],
  'content/workbench': [9, 10, 'a message for each notice query/workbench v7 adds; its references at their next versions (query/workbench v7, workbench/view v10)'],
  'content/workbench-operations': [2, 3, 'the Orchestration tab\'s words (runs.tabs.orchestration, runs.orchestration); its references at workbench/operations/runs v2'],
  'content/workbench-compose': [4, 5, 'the scenario\'s words (scenario)'],
  'workbench/composition-promotion-case': [1, 2, 'a case is the clone case of v1 or a derivation case (the plan\'s section 9)'],
};
const map = Object.fromEntries(Object.entries(bumps).map(([p, [a, b]]) => [`${BASE}${p}/v${a}.json`, `${BASE}${p}/v${b}.json`]));

const files = [];
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) { if (!/contracts[\/](generated|editor)$/.test(f)) walk(f); } else if (f.endsWith('.json')) files.push(f); } };
walk('contracts');
files.push(path.join('src', 'store', 'content', 'documents.js'));
let touched = 0;
for (const f of files) {
  const before = fs.readFileSync(f, 'utf8');
  let after = before;
  for (const [from, to] of Object.entries(map)) after = after.split(`${from}"`).join(`${to}"`).split(`${from}#`).join(`${to}#`).split(`${from}'`).join(`${to}'`);
  if (after === before) continue;
  touched++;
  fs.writeFileSync(f, after);
}
// Each moved contract's $comment says why it moved.
let commented = 0;
for (const f of files.filter((x) => x.endsWith('.schema.json'))) {
  const text = fs.readFileSync(f, 'utf8');
  const schema = JSON.parse(text);
  const id = typeof schema.$id === 'string' ? schema.$id : '';
  const entry = Object.entries(bumps).find(([p, [, b]]) => id === `${BASE}${p}/v${b}.json`);
  if (!entry) continue;
  const [, [, b, why]] = entry;
  const note = `v${b} (${F}): ${why}.`;
  if (String(schema.$comment ?? '').includes(note)) continue;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    out[k] = v;
    if (k === 'description' && !('$comment' in schema)) out.$comment = note;
  }
  if ('$comment' in schema) out.$comment = `${schema.$comment} ${note}`;
  fs.writeFileSync(f, `${JSON.stringify(out, null, 2)}\n`);
  commented++;
}
console.log(JSON.stringify({ touched, commented, bumps: Object.keys(bumps).length }));
