// Build step 6c: the call case keeps two graphs, the run's own and the derived call's: the Orchestration tab's steps
// are drawn and measured for both; the other twelve are listed as left out (CE2: a case keeps what its checks read).
//   node flight-work/frontier-composition-correction-20261116/work/build/15-case-graphs.mjs
import fs from 'node:fs';

const f = 'test/fixtures/composition-promotion-cases/derive-call-msft-report-94573e62.json';
const c = JSON.parse(fs.readFileSync(f, 'utf8'));
const GRAPH = 'execution-graph-captured.v1';
const inv = c.events.filter((e) => e.kind === 'nested-capability-invocation.v1');
const nested = new Set(inv.map((e) => e.payload.rootExecutionId));
const rootExec = inv.find((e) => !nested.has(e.payload.parentRootExecutionId)).payload.parentRootExecutionId;
const derived = inv.find((e) => e.cursor === c.derive.call).payload.rootExecutionId;
const keep = new Set([rootExec, derived]);
const before = c.events.filter((e) => e.kind === GRAPH).length;
const left = c.events.filter((e) => e.kind === GRAPH && !keep.has(e.payload.rootExecutionId)).map((e) => e.cursor);
c.events = c.events.filter((e) => e.kind !== GRAPH || keep.has(e.payload.rootExecutionId));
c.run.abridged.graphsLeftOut = [...new Set([...(c.run.abridged.graphsLeftOut ?? []), ...left])].sort((a, b) => a - b);
const was = "Its graphs are kept, reduced, because the Orchestration tab's steps are drawn from them; the graphs listed as left out were not kept when the case was first read.";
if (!c.expect.provenance.includes(was)) throw new Error('provenance');
c.expect.provenance = c.expect.provenance.replace(was, "Two graphs are kept, reduced: the run's own and the derived call's, so the Orchestration tab's steps are drawn and measured for both; every other graph is listed as left out.");
const text = `${JSON.stringify(c, null, 2)}\n`;
fs.writeFileSync(f, text);
console.log('graphs', before, '->', c.events.filter((e) => e.kind === GRAPH).length, 'bytes', Buffer.byteLength(text));
