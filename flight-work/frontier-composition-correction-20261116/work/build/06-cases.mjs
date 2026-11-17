// Build step 6a: the composition cases, by reference (docs/composition-by-reference.md CE2: a test case keeps only the
// members its check reads). Each derivation case keeps the events the run's calls are read from, each event's payload
// reduced to the members src/lib/run-calls.js and the event contract read; the output member derive reads; and the
// declared contracts the fake estate answers for the capabilities the crawl binds. The two clone cases (a whole
// declaration each) are removed with the clone path.
//   node flight-work/frontier-composition-correction-20261116/work/build/06-cases.mjs
import fs from 'node:fs';

const DIR = 'test/fixtures/composition-promotion-cases';
const read = (n) => JSON.parse(fs.readFileSync(`${DIR}/${n}`, 'utf8'));
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));

/** The payload members each kind is read for (src/lib/run-calls.js; external/sfx-api/event v2). */
const READ = {
  'run.admitted': (p) => ({ capability: pick(p.capability, ['subject', 'namespace']) }),
  'nested-capability-invocation.v1': (p) => pick(p, ['capabilityId', 'namespaceId', 'scenarioId', 'rootExecutionId', 'parentRootExecutionId', 'invokingCellId', 'invokingCellExecutionId']),
  'execution-outcome-returned.v1': (p) => pick(p, ['rootExecutionId', 'disposition', 'outcomeVariant', 'outcomeContractId']),
  'execution-graph-captured.v1': (p) => ({
    ...pick(p, ['rootExecutionId', 'canonicalGraphDigest']),
    cells: p.cells.map((c) => pick(c, ['cellId', 'kind', 'parentCellId', 'authorityId'])),
    edges: p.edges.map((e) => ({ kind: e.kind, from: pick(e.from, ['cellId']), to: pick(e.to, ['cellId']) })),
  }),
  'run.exited': (p) => pick(p, ['state', 'exitCode', 'endedAt']),
};
/** @param {any[]} events @param {{graphs: boolean}} o */
const reduce = (events, o) => events
  .filter((e) => READ[e.kind] && (o.graphs || e.kind !== 'execution-graph-captured.v1'))
  .map((e) => ({ eventId: e.eventId, cursor: e.cursor, at: e.at, kind: e.kind, payload: READ[e.kind](e.payload) }));
const kinds = (events) => [...new Set(events.map((e) => e.kind))];

const report = read('generate-executive-financial-report.json').source.document;
const contractOf = (id) => ({ contractId: id, schema: report.contracts.find((k) => k.id === id).schema });
const REPORT = { capabilityId: 'generate-executive-financial-report', input: contractOf('executive-financial-report-request.v3'), outcome: contractOf('executive-financial-report.v1') };
const object = (members) => ({ type: 'object', additionalProperties: false, required: Object.keys(members), properties: members });
const text = { type: 'string', minLength: 1, maxLength: 200 };

const MEMBERS = 'Each event keeps eventId, cursor, at, kind and the payload members src/lib/run-calls.js reads (an invocation: capabilityId, namespaceId, scenarioId, rootExecutionId, parentRootExecutionId, invokingCellId, invokingCellExecutionId; a return: rootExecutionId, disposition, outcomeVariant, outcomeContractId; a graph: rootExecutionId, canonicalGraphDigest, each cell’s cellId, kind, parentCellId and authorityId, each edge’s kind and its two cell ids; the admission: the capability’s subject and namespace; the exit: state, exitCode, endedAt). Nothing else of the run is kept.';

const cases = [
  (() => {
    const was = read('derive-whole-run-34193871.json');
    const events = reduce(was.events, { graphs: false });
    return {
      file: 'derive-root-34193871.json',
      doc: {
        caseId: 'derive-root-34193871',
        role: 'primary',
        run: { runId: was.run.runId, objective: was.run.objective, readAt: was.run.readAt, eventsDigest: was.run.eventsDigest, abridged: { kinds: kinds(events), members: MEMBERS, events: was.run.abridged.events } },
        events,
        output: { invocationResult: { executionTarget: 'generate-executive-financial-report' } },
        derive: { call: 'root' },
        expect: {
          capabilityId: 'generate-executive-financial-report',
          provenance: `Run ${was.run.runId}, events answer ${was.run.eventsDigest} (2,561 events), read 2026-11-16. Its output names the capability that produced its outcome at policy/workbench retained.producerPointer: generate-executive-financial-report, which OV3's act reached at cursor 522 (docs/composition-correction-plan.md, section 1). The run's root is OV3's router, request-capability-from-objective-v3: deriving from the whole run binds the producer, never the router. Graphs and edge testimony are not read by deriving and are not kept.`,
        },
        providers: [
          { ...REPORT, provenance: 'Its declared input and outcome contracts as read by read-declared-capability-document runs 10ecf1dc and 2ee96ecc (flight frontier-compose-promotion-20261115): the two schemas only.' },
          { capabilityId: 'download-artifact', input: { contractId: 'artifact-download-request.v1', schema: object({ contractId: text, status: text }) }, outcome: { contractId: 'artifact-download.v1', schema: { type: 'object', required: ['status'], properties: { status: text } } }, provenance: 'Fixture contracts standing in for the declared ones: download-artifact is a capability the report called in this run; its schemas here are not read from the estate.' },
        ],
        target: 'executive-financial-report-composed',
        purpose: 'Generate the executive financial report for a ticker, by calling the capability that already does it.',
      },
    };
  })(),
  (() => {
    const was = read('derive-msft-report-94573e62.json');
    const events = reduce(was.events, { graphs: true });
    return {
      file: 'derive-call-msft-report-94573e62.json',
      doc: {
        caseId: 'derive-call-msft-report-94573e62',
        role: 'primary',
        run: { runId: was.run.runId, objective: was.run.objective, readAt: was.run.readAt, abridged: { kinds: kinds(events), members: MEMBERS, events: was.run.abridged.events, graphsLeftOut: was.run.abridged.graphsLeftOut } },
        events,
        derive: { call: was.derive.call },
        expect: {
          capabilityId: was.expect.capabilityId,
          provenance: `Run ${was.run.runId}: the call at cursor ${was.derive.call} is OV3's act reaching generate-executive-financial-report (docs/compose-orchestration-plan.md section 1 item 3). Its graphs are kept, reduced, because the Orchestration tab's steps are drawn from them; the graphs listed as left out were not kept when the case was first read.`,
        },
        providers: [
          { ...REPORT, provenance: 'As derive-root-34193871 states it.' },
          { capabilityId: 'analyze-financial-position', input: { contractId: 'financial-position-request.v1', schema: object({ ticker: { type: 'string', minLength: 1, maxLength: 24 } }) }, outcome: { contractId: 'financial-position.v1', schema: { type: 'object', required: ['status'], properties: { status: text } } }, provenance: 'Fixture contracts standing in for the declared ones: analyze-financial-position is a capability the report called in this run; its schemas here are not read from the estate.' },
        ],
        target: 'financial-position-after-report',
        purpose: 'Generate the executive financial report, then analyze the financial position it names.',
      },
    };
  })(),
  (() => {
    const was = read('derive-whole-run-repeated-branches.json');
    const events = reduce(was.events, { graphs: true });
    return {
      file: 'derive-root-repeated-branches.json',
      doc: {
        caseId: 'derive-root-repeated-branches',
        role: 'unrelated',
        run: { runId: was.run.runId, objective: was.run.objective, readAt: was.run.readAt, eventsDigest: was.run.eventsDigest, abridged: { kinds: kinds(events), members: MEMBERS, events: was.run.abridged.events } },
        events,
        derive: { call: 'root' },
        expect: {
          capabilityId: 'sample-orchestrator',
          provenance: 'Synthetic event corpus: the same operation calls one capability twice and another once. Its output names no producer, so deriving from the whole run binds the run’s own capability.',
        },
        providers: [
          { capabilityId: 'sample-orchestrator', input: { contractId: 'sample-orchestrator-request.v1', schema: object({ subject: text, depth: { type: 'integer', minimum: 1, maximum: 8 } }) }, outcome: { contractId: 'sample-orchestrator.v1', schema: { type: 'object', required: ['status'], properties: { status: text } } }, provenance: 'Fixture contracts of the synthetic corpus.' },
          { capabilityId: 'sample-worker', input: { contractId: 'sample-worker-request.v1', schema: object({ status: text }) }, outcome: { contractId: 'sample-worker.v1', schema: { type: 'object', required: ['status'], properties: { status: text } } }, provenance: 'Fixture contracts of the synthetic corpus.' },
        ],
        target: 'sample-orchestrator-then-worker',
        purpose: 'Inspect the declared sample, then hand its status to the worker.',
      },
    };
  })(),
];

for (const n of ['derive-whole-run-34193871.json', 'derive-msft-report-94573e62.json', 'derive-whole-run-repeated-branches.json', 'generate-executive-financial-report.json', 'analysis-read-estate-model-identity.json']) fs.rmSync(`${DIR}/${n}`);
for (const c of cases) {
  const text = `${JSON.stringify(c.doc, null, 2)}\n`;
  fs.writeFileSync(`${DIR}/${c.file}`, text);
  console.log(c.file, Buffer.byteLength(text), 'bytes,', c.doc.events.length, 'events');
}
