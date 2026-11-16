// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation: the derivation case
// (workbench/composition-promotion-case v2) from run 94573e62's retained events as answered (read-events.mjs), abridged
// to what deriving and drawing read: the admission, every nested invocation, every return, the exit, and the graphs
// of the run's own capability, the act's capability and the smaller capabilities; the repeated large graphs (every
// http-exchange, fetch-finance15-module and scrape-web-page execution, and the root's second and third
// apply-declared-change) are left out and named. Each kept event is whole, as answered. The expectation is stated from
// the design's reads (designs/compose-orchestration/js/data.js), independently of the implementation.
// Writes test/fixtures/composition-promotion-cases/derive-msft-report-94573e62.json.
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../../../', import.meta.url);
const here = new URL('.', import.meta.url);
const answer = JSON.parse(fs.readFileSync(new URL('events-94573e62.json', here), 'utf8'));
const READ_AT = fs.statSync(new URL('events-94573e62.json', here)).mtime.toISOString();
const KINDS = ['run.admitted', 'nested-capability-invocation.v1', 'execution-graph-captured.v1', 'execution-outcome-returned.v1', 'run.exited'];
const LEAVE_OUT = new Set(['graph:http-exchange', 'graph:fetch-finance15-module', 'graph:scrape-web-page']);
const graphs = answer.events.filter((e) => e.kind === 'execution-graph-captured.v1');
const rootLevelApply = graphs.filter((e) => e.payload.graphId === 'graph:apply-declared-change' && !e.payload.rootExecutionId.startsWith('nested:nested:'));
const leftOut = graphs.filter((e) => LEAVE_OUT.has(e.payload.graphId) || rootLevelApply.includes(e)).map((e) => e.cursor);
const kept = answer.events.filter((e) => KINDS.includes(e.kind) && !leftOut.includes(e.cursor));

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL('designs/compose-orchestration/js/data.js', root), 'utf8'), sandbox);
const D = sandbox.window.OC_DATA;
const doc = {
  caseId: 'derive-msft-report-94573e62',
  role: 'primary',
  run: {
    runId: answer.runId,
    objective: D.objective,
    readAt: READ_AT,
    abridged: { kinds: KINDS, graphsLeftOut: leftOut, events: answer.events.length },
  },
  derive: { call: 150, sourceCase: 'generate-executive-financial-report' },
  expect: {
    capabilityId: 'generate-executive-financial-report',
    operations: D.reportOps.map((o) => o.op),
    calls: D.reportOps.filter((o) => o.role === 'call').map((o) => ({ local: o.op, capabilityId: D.comp.calls[o.op] })),
    provenance: "docs/compose-orchestration-plan.md section 1 item 3 (the act's 18 operations, its 6 calls claimed); designs/compose-orchestration/js/data.js, read 2026-11-15: reportOps (generate-executive-financial-report's declared operations, in order) and the call tree of run 94573e62 (what each call of OV3's act reached).",
  },
};
// The case as text: its members indented, each kept event on a line of its own, exactly as answered.
const head = JSON.stringify(doc, null, 2).split('\n');
const body = [...head.slice(0, -1)];
body[body.length - 1] += ',';
body.push('  "events": [', kept.map((e) => `    ${JSON.stringify(e)}`).join(',\n'), '  ]', '}');
const out = new URL('test/fixtures/composition-promotion-cases/derive-msft-report-94573e62.json', root);
fs.writeFileSync(out, `${body.join('\n')}\n`);
JSON.parse(fs.readFileSync(out, 'utf8'));
console.log(JSON.stringify({ events: kept.length, of: answer.events.length, graphsKept: graphs.length - leftOut.length, graphsLeftOut: leftOut.length, bytes: fs.statSync(out).size, readAt: READ_AT }));
