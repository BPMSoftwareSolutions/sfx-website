// Option C, the whole lifecycle (designs/derived-lifecycle): what the screens draw beyond the derived-wiring design's
// records (../../derived-wiring/js/data.js, window.DW_DATA: run 321bffd5, its operations, calls and nested calls).
//
// Real, read 2026-11-17:
//   - the owner's draft marm2w01xdpsj, derived in the app from run 321bffd5 (production code 2dae46d): its title, digest
//     and 15 cards, c1 and the 14 inside it (the production content store, read with the website's own module);
//   - run 321bffd5's tree (the website's run-calls over its 1,919 events): 35 calls to 14 capabilities, 7 deep;
//   - v14's run 4c7a4a4b (generate-executive-financial-report-v14, the same three-operation form option C declares):
//     its 2,593 events, 55 calls to 17 capabilities, 8 deep; its one call, request-capability-from-objective-v3's 18
//     calls over 4 turns; the 18 cards a derive from it would place;
//   - v14's answer against run 321bffd5's, fact by fact (19 facts, 14 the same).
// Samples, labelled as such: v16's version and digests (v16 is not declared yet), and every run of v16.
window.DL_DATA = (() => {
  const draft = {
    id: 'marm2w01xdpsj', title: 'generate-executive-financial-report-v16', revision: 1,
    digest: 'sha256:adb36136b6502ea1513fdce859956411d3a44cc22f017ac166af5b19911669d8',
    cards: [
      ['c1', 'request-capability-from-objective-v3', null],
      ['c2', 'ask-system-one', 'c1'], ['c3', 'http-exchange', 'c1'], ['c4', 'ask-model', 'c1'],
      ['c5', 'generate-executive-financial-report', 'c1'], ['c6', 'analyze-financial-position', 'c1'],
      ['c7', 'score-financial-performance', 'c1'], ['c8', 'normalize-financial-position', 'c1'],
      ['c9', 'fetch-finance15-module', 'c1'], ['c10', 'read-yahoo-financial-statements', 'c1'], ['c11', 'scrape-web-page', 'c1'],
      ['c12', 'apply-declared-change', 'c1'], ['c13', 'download-artifact', 'c1'], ['c14', 'deliver-estate-artifact', 'c1'],
      ['c15', 'read-dsl-authoring-fingerprint', 'c1'],
    ].map(([id, capabilityId, within]) => ({ id, capabilityId, ...(within ? { within } : {}) })),
  };
  const sourceTree = { events: 1919, calls: 35, capabilities: 14, depth: 7 };
  const v14 = {
    capability: 'generate-executive-financial-report-v14', run: '4c7a4a4b', runId: '4c7a4a4b-f666-0d7c-db86-60ce14fca3b7',
    events: 2593, calls: 55, capabilities: 17, depth: 8, derives: 18,
    operations: [
      { n: 1, op: 'operation.1', role: 'step', does: 'names request-capability-from-objective-v3 and passes the input whole' },
      { n: 2, op: 'operation.2', role: 'call', calls: 'request-capability-from-objective-v3' },
      { n: 3, op: 'operation.3', role: 'step', does: 'returns its answer' },
    ],
    // request-capability-from-objective-v3's calls in v14's run, in cursor order: four turns, then remember and record.
    inner: [
      ['select', 'ask-system-one'], ['model', 'ask-model'], ['act', 'read-dsl-authoring-fingerprint'], ['retain', 'apply-declared-change'],
      ['select', 'ask-system-one'], ['model', 'read-dsl-authoring-fingerprint'], ['act', 'read-dsl-authoring-fingerprint'], ['retain', 'apply-declared-change'],
      ['select', 'ask-system-one'], ['model', 'ask-model'], ['act', 'generate-executive-financial-report'], ['retain', 'apply-declared-change'],
      ['select', 'read-dsl-authoring-fingerprint'], ['model', 'read-dsl-authoring-fingerprint'], ['act', 'verify-objective-fulfillment'], ['retain', 'apply-declared-change'],
      ['remember', 'read-dsl-authoring-fingerprint'], ['record', 'apply-declared-change'],
    ].map(([op, cap]) => ({ op, cap })),
  };
  // v14's answer against run 321bffd5's (scratchpad compare: the facts an objective pursuit answers).
  const compare = {
    source: '321bffd5', run: '4c7a4a4b',
    facts: [
      ['contractId', 'objective-pursuit.v1', 'objective-pursuit.v1'],
      ['objective', 'Generate the executive financial report for AVGO.', 'Generate the executive financial report for AVGO.'],
      ['status', 'RETURNED', 'RETURNED'], ['pursuitDisposition', 'ANSWERED', 'ANSWERED'], ['disposition', 'RETURNED', 'RETURNED'],
      ['objectiveFulfillment', 'FULFILLED', 'FULFILLED'], ['verification.status', 'FULFILLED', 'FULFILLED'],
      ['verification.outcomeReceipt.binding.capabilityId', 'generate-executive-financial-report', null],
      ['verification.outcomeReceipt.binding.contractId', 'executive-financial-report.v1', null],
      ['verification.outcomeReceipt.variant', 'GENERATED', null], ['verification.outcomeReceipt.classification', 'success', null],
      ['capabilityId', 'generate-executive-financial-report', 'generate-executive-financial-report'], ['invocationDisposition', 'terminated', 'terminated'],
      ['childStatus', 'GENERATED', 'GENERATED'], ['summaryStatus', 'AVAILABLE', 'AVAILABLE'], ['summaryDisposition', 'ANSWERED', 'ANSWERED'],
      ['callsFailed', 0, 0], ['callsDeviated', 0, 0], ['turnCount', 1, 4],
    ].map(([fact, a, b]) => ({ fact, source: a, run: b, same: JSON.stringify(a) === JSON.stringify(b) })),
  };
  const v16 = { capability: 'generate-executive-financial-report-v16', version: '5274xxx', documentDigest: 'sha256:… (sample)', sample: true };
  // The panels a person resizes (contract ../circuit-maintenance/contracts/panels.draft.schema.json; the shared splitter reads them, and
  // ../derived-wiring/css/derived-wiring.css lays them out from their variables).
  const panels = [
    { id: 'sidebar', selector: '.wb-side', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 },
    { id: 'inspector', selector: '.oc-insp', edge: 'left', variable: '--dw-insp-w', min: 260, max: 640, size: 344 },
  ];
  const words = { split: { handle: 'Drag to resize the {panel}; double click or Enter hides it and brings it back', collapsed: 'hidden' } };
  return { draft, sourceTree, v14, compare, v16, panels, words };
})();
