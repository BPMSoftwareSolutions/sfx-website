// Working file of this flight: the two whole-run cases restated for composition-promotion-case v5.
//   node flight-work/frontier-derive-producer-20261116/work/edit/cases.mjs
// The retained run's output is the one the inspection flight read (frontier-derive-inspect-20261116, read
// sha256:916f6b87…), reduced here to the members a consumer reads: no principal, conversation or request input is kept.
import fs from 'node:fs';

const dir = 'test/fixtures/composition-promotion-cases/';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
/** Written as it was read: the same indentation, so only the changed members differ. */
const rewrite = (f, change) => {
  const raw = fs.readFileSync(f, 'utf8');
  const doc = JSON.parse(raw);
  const indent = [2, 1, 0].find((n) => `${JSON.stringify(doc, null, n)}\n` === raw || JSON.stringify(doc, null, n) === raw);
  if (indent === undefined) throw new Error(`${f}: not written by JSON.stringify`);
  const next = change(doc);
  fs.writeFileSync(f, `${JSON.stringify(next, null, indent)}${raw.endsWith('\n') ? '\n' : ''}`);
  console.log(f, 'indent', indent, 'bytes', raw.length, '->', fs.statSync(f).size);
};

const answered = read('flight-work/frontier-derive-inspect-20261116/work/inspect/actual-api-answers.json').output.body.output;
const r = answered.invocationResult;
const output = {
  contractId: answered.contractId,
  objective: answered.objective,
  status: answered.status,
  pursuitDisposition: answered.pursuitDisposition,
  disposition: answered.disposition,
  objectiveFulfillment: answered.objectiveFulfillment,
  callsFailed: answered.callsFailed,
  callsDeviated: answered.callsDeviated,
  calls: answered.calls,
  capabilityId: answered.capabilityId,
  invocationDisposition: answered.invocationDisposition,
  childStatus: answered.childStatus,
  invocationResult: { executionTarget: r.executionTarget, disposition: r.disposition, result: { contractId: r.result.contractId, status: r.result.status, ticker: r.result.ticker, companyName: r.result.companyName } },
  turnCount: answered.turnCount,
  turns: answered.turns.map((t) => ({ turn: t.turn, action: t.action, ...(t.detail ? { detail: t.detail } : {}), ...(t.capability ? { capability: t.capability } : {}), ...(t.disposition ? { disposition: t.disposition } : {}), ...(t.status ? { status: t.status } : {}) })),
};
if (output.invocationResult.executionTarget !== 'generate-executive-financial-report') throw new Error('the retained output names another producer');

rewrite(`${dir}derive-whole-run-34193871.json`, (c) => {
  // The root's last call that reached what the output names: stated here, and computed again by the observers.
  const invoked = c.events.filter((e) => e.kind === 'nested-capability-invocation.v1');
  const children = new Set(invoked.map((e) => e.payload.rootExecutionId));
  const rootExecution = c.events.find((e) => e.kind === 'execution-graph-captured.v1' && !children.has(e.payload.rootExecutionId)).payload.rootExecutionId;
  const call = invoked.filter((e) => e.payload.parentRootExecutionId === rootExecution && e.payload.capabilityId === output.invocationResult.executionTarget).sort((a, b) => a.cursor - b.cursor).at(-1).cursor;
  const { provenance, ...expect } = c.expect;
  return {
    ...c,
    run: { ...c.run, output },
    expect: { ...expect, declaration: { capabilityId: output.invocationResult.executionTarget, call }, provenance: `${provenance} Its output (run.output) is the run's own, read as sha256:916f6b87a81a4840410ccd080d7395c2a8c6159a26c899f89a9d7fe18aa5d9ae and reduced to the members a consumer reads; it names generate-executive-financial-report as what produced the outcome, which the root reached at call ${call}.` },
    promotion: { sourceCase: 'generate-executive-financial-report', target: c.promotion.target },
  };
});

rewrite(`${dir}derive-whole-run-repeated-branches.json`, (c) => {
  const { provenance, ...expect } = c.expect;
  return { ...c, expect: { ...expect, declaration: { capabilityId: c.expect.capabilityId }, provenance } };
});
