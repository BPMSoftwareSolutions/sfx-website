// Derived wiring (designs/derived-wiring): every record the screens draw.
//
// Real, read 2026-11-17:
//   - run 321bffd5-2dc3-7ed3-c468-1eaba69bf3b1 (OV3, "Generate the executive financial report for AVGO.", 2026-11-17
//     02:40:22 to 02:41:25 UTC, exit 0), through the SideFX API (readRun, readRunOutput, readRunEvents): its 16 root
//     operations in the order they ran, which of them called a capability and which, every nested call
//     (nested-capability-invocation.v1), and what the evidence keeps of each call's request: inline, by digest only,
//     or not captured;
//   - request-capability-from-objective-v3's declaration (the estate database): each operation's scenario, port,
//     platform and the digest of the port's selected definition;
//   - each capability's revision, definition digest and contracts as the derived draft mcie4vckvq7qu pinned them;
//   - v14 (run 4c7a4a4b) and v15 (run 848abf5d), promoted from the owner's drafts and run with the same objective.
// Samples, labelled as such: the drafts each option derives and their promotions (their operation counts follow from
// the real run).
window.DW_DATA = (() => {
  const caps = {
    'request-capability-from-objective-v3': { rev: '5253189', digest: 'sha256:d8ea216d16c4c884', input: 'objective-pursuit-request.v1', outcome: 'objective-pursuit.v1' },
    'ask-system-one': { rev: '4962895', digest: 'sha256:b78dcad106a425d7', input: 'system-one-request.v1', outcome: 'system-one-answers.v1' },
    'http-exchange': { rev: '4952636', digest: 'sha256:978b486f47d989c0', input: 'http-exchange-request.v1', outcome: 'http-exchange-result.v1' },
    'ask-model': { rev: '4992980', digest: 'sha256:5655ca41bf388d10', input: 'model-ask-request.v1', outcome: 'model-ask-evidence.v1' },
    'generate-executive-financial-report': { rev: '4952561', digest: 'sha256:7d6d02f970216d42', input: 'executive-financial-report-request.v3', outcome: 'executive-financial-report.v1' },
    'analyze-financial-position': { rev: '4952552', digest: 'sha256:0e7b4e9e2b789830', input: 'financial-position-request.v2', outcome: 'financial-analysis-result.v2' },
    'score-financial-performance': { rev: '4952551', digest: 'sha256:380a22c538db85c0', input: 'score-financial-performance-request.v1', outcome: 'fpa-score.v1' },
    'normalize-financial-position': { rev: '4952549', digest: 'sha256:5ed43ebc71d274b0', input: 'normalize-financial-position-request.v1', outcome: 'financial-position-inputs.v1' },
    'fetch-finance15-module': { rev: '4952545', digest: 'sha256:642a82d168cff930', input: 'fetch-finance15-module-request.v1', outcome: 'fetch-finance15-module-result.v1' },
    'read-yahoo-financial-statements': { rev: '4952547', digest: 'sha256:9485372550474100', input: 'read-yahoo-financial-statements-request.v1', outcome: 'financial-statements.v1' },
    'scrape-web-page': { rev: '4952544', digest: 'sha256:74dfbe04e7cc9060', input: 'scrape-web-page-request.v1', outcome: 'web-page.v1' },
    'apply-declared-change': { rev: '4962755', digest: 'sha256:fabc4f932054d040', input: 'declared-change.v1', outcome: 'declared-change-receipt.v1' },
    'download-artifact': { rev: '4942519', digest: 'sha256:5854bff9bc29fc40', input: 'artifact-download-request.v1', outcome: 'artifact-download.v1' },
    'deliver-estate-artifact': { rev: '4902240', digest: 'sha256:23d8e1dd7faffe40', input: 'artifact-delivery-request.v1', outcome: 'artifact-delivery-receipt.v1' },
    'read-dsl-authoring-fingerprint': { rev: '4942361', digest: 'sha256:34ee055f361db0c0', input: 'read-dsl-authoring-fingerprint-request.v1', outcome: 'read-dsl-authoring-fingerprint-result.v1' },
  };

  const ROOT = 'request-capability-from-objective-v3';
  const run = {
    id: '321bffd5-2dc3-7ed3-c468-1eaba69bf3b1', short: '321bffd5', capability: ROOT,
    objective: 'Generate the executive financial report for AVGO.',
    started: '2026-11-17T02:40:22.700Z', ended: '2026-11-17T02:41:25.677Z', exitCode: 0,
    input: { contractId: 'agent-objective-request.v1', payload: { objective: 'Generate the executive financial report for AVGO.' } },
    output: {
      contractId: 'objective-pursuit.v1', status: 'RETURNED', pursuit: 'ANSWERED', fulfillment: 'FULFILLED', turns: 1, callsFailed: 0,
      report: { contractId: 'executive-financial-report.v1', status: 'GENERATED', ticker: 'AVGO', company: 'Broadcom Inc.', fpaScore: 3.8833, fpaGrade: 'C+', validation: 'FINDINGS', retention: 'COMMITTED', delivery: 'DELIVERED', trial: false, artifact: 'AVGO-executive-financial-report-2026-11-17.md' },
    },
  };

  // The run's root operations, in the order they ran (cell-execution testimonies), with the declaration's port for each.
  // kept: what the run's evidence keeps of the request a call received ('inline', 'digest': its bytes only by digest, no
  // read returns them; 'none': not captured). formedBy: the step whose answer the call dispatched.
  const ops = [
    { n: 1, op: 'prepare-catalogue', scenario: 'root', role: 'step', port: `${ROOT}-prepare-catalogue`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:8ff328562b34b41acc9ae3fa9dec22a845149767cee11dd44fa8c94c4cf1bb99', ms: 93,
      does: 'Ranks the catalogue for the objective', answers: '{rankedCapabilities: ["deliver-financial-report"], route: "LOOP"}' },
    { n: 2, op: 'compose', scenario: 'turn', role: 'step', port: `${ROOT}-compose-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:876a86116fa2da8ed28849eedbb7971871ee1a816baa143bd171d1ccb2944e8b',
      does: 'Writes System One’s questions about the objective', forms: 'select', answers: '14,878 bytes, kept by digest' },
    { n: 3, op: 'select', scenario: 'turn', role: 'call', calls: 'ask-system-one', port: `${ROOT}-dispatch-port`, platform: 'generic-capability-invocation.v1', digest: 'sha256:3a898feb4aae4bc681622c26b603725d7ad05122f5657daf03af778c2d2bc5bf',
      formedBy: 'compose', kept: 'digest', bytes: 14878, answers: 'next: C111538V4952561 (generate-executive-financial-report r4952561), confidence 0.86' },
    { n: 4, op: 'prepare-variation', scenario: 'turn', role: 'step', port: `${ROOT}-prepare-variation-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:54bbb4e377cab5c9fe9117cd129e91ac3e99a4badc1a39713905a6643e037428',
      does: 'Prepares the argument variation from System One’s choice', answers: '5,361 bytes, kept by digest' },
    { n: 5, op: 'compose-model', scenario: 'turn', role: 'step', port: `${ROOT}-compose-model-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:3dd561d6dbed36df5f574786d13684e8975258723d8f00fc818a33ea480fb3e0',
      does: 'Writes the governed model request for the tool’s arguments', forms: 'model', answers: '5,505 bytes, kept by digest' },
    { n: 6, op: 'model', scenario: 'turn', role: 'call', calls: 'ask-model', port: `${ROOT}-model-port`, platform: 'generic-capability-invocation.v1', digest: 'sha256:794710972f63eff69535ee2225d093eb14b7316648dccce2b2513c0a8fca2dee',
      formedBy: 'compose-model', kept: 'digest', bytes: 5505, answers: 'structuredValue: {status: READY, arguments: {ticker: "AVGO"}}' },
    { n: 7, op: 'decide', scenario: 'turn', role: 'step', port: `${ROOT}-decide-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:67ac2b0e457459e8482d979f6cdcac0531d2ea819f479a06dd1294263e38d911', ms: 198,
      does: 'Names the tool System One chose and takes its arguments from the model’s answer', forms: 'act',
      answers: '{executionTarget: "generate-executive-financial-report", dispatchRequest: {ticker: "AVGO"}}' },
    { n: 8, op: 'act', scenario: 'turn', role: 'call', calls: 'generate-executive-financial-report', port: `${ROOT}-dispatch-port`, platform: 'generic-capability-invocation.v1', digest: 'sha256:3a898feb4aae4bc681622c26b603725d7ad05122f5657daf03af778c2d2bc5bf',
      formedBy: 'decide', kept: 'inline', request: '{ticker: "AVGO"}', trace: 'ask-model’s answer: result.normalizedResponse.structuredValue.arguments', answers: 'GENERATED: AVGO, Broadcom Inc., FPA 3.8833 C+' },
    { n: 9, op: 'observe', scenario: 'turn', role: 'step', port: `${ROOT}-observe-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:37bf40652d799e8aa98609d77f4b8c5b6f24c5de941e80ab7b01c1973e1e566e', ms: 45,
      does: 'Observes the outcome and writes what to retain', forms: 'retain', answers: 'not captured' },
    { n: 10, op: 'retain', scenario: 'turn', role: 'call', calls: 'apply-declared-change', port: `${ROOT}-dispatch-port`, platform: 'generic-capability-invocation.v1', digest: 'sha256:3a898feb4aae4bc681622c26b603725d7ad05122f5657daf03af778c2d2bc5bf',
      formedBy: 'observe', kept: 'none', answers: 'COMMITTED' },
    { n: 11, op: 'route', scenario: 'turn', role: 'step', port: `${ROOT}-route-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:61c22b16dd7b91fead9e4c086c8a96f7c3869383a02f1e6f8e6e587ab4a2b360', ms: 9,
      does: 'Routes the turn: finish, as the objective is fulfilled', answers: 'not captured' },
    { n: 12, op: 'remember-prepare', scenario: 'finish', role: 'step', port: `${ROOT}-remember-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:d614189b250e97794a9489a2eeda5c65b6147e7576a82d1be8c3225769a448cd', ms: 19,
      does: 'Writes what to remember', forms: 'remember', answers: 'not captured' },
    { n: 13, op: 'remember', scenario: 'finish', role: 'call', calls: 'read-dsl-authoring-fingerprint', port: `${ROOT}-finish-dispatch-port`, platform: 'generic-capability-invocation.v1', digest: 'sha256:7cea1c3621a156c3237f2cc88cd1ac11ebd71125f05f1518cf97996d450b8bcf',
      formedBy: 'remember-prepare', kept: 'none', answers: 'READ' },
    { n: 14, op: 'record-prepare', scenario: 'finish', role: 'step', port: `${ROOT}-record-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:a285a5daeaaf0a9b8f27dcc46000a6efbd7253a8663c59551e76436a0e8f7203', ms: 16,
      does: 'Writes the record of the pursuit', forms: 'record', answers: 'not captured' },
    { n: 15, op: 'record', scenario: 'finish', role: 'call', calls: 'apply-declared-change', port: `${ROOT}-finish-dispatch-port`, platform: 'generic-capability-invocation.v1', digest: 'sha256:7cea1c3621a156c3237f2cc88cd1ac11ebd71125f05f1518cf97996d450b8bcf',
      formedBy: 'record-prepare', kept: 'none', answers: 'COMMITTED' },
    { n: 16, op: 'return', scenario: 'finish', role: 'step', port: `${ROOT}-return-port`, platform: 'sda-embodiment-plan-port.v1', digest: 'sha256:4df83af2df199d3c7a0bfcb8783c3b76fc08725079ca26de9b322cfcd2ed95a9', ms: 33,
      does: 'Writes the pursuit’s answer', answers: 'objective-pursuit.v1: RETURNED, FULFILLED' },
  ];

  // Every nested call: for each top-level call, the calls made inside the capability it called, each with the operation
  // that made it (nested-capability-invocation.v1, by cursor). 29 in all: 1 under select, 1 under model, 27 under act.
  // Inside a call they stay by reference, the called capability's own declaration: never steps of a derived composition.
  const http = (op = 'exchange') => ({ cap: 'http-exchange', op, calls: [] });
  const scrape = (op) => ({ cap: 'scrape-web-page', op, calls: [http()] });
  const nested = {
    select: [http()],
    model: [http()],
    act: [
      { cap: 'analyze-financial-position', op: 'analyze', calls: [
        { cap: 'score-financial-performance', op: 'score', calls: [
          { cap: 'normalize-financial-position', op: 'normalize', calls: [
            { cap: 'fetch-finance15-module', op: 'fetch-financial-data', calls: [http()] },
            { cap: 'fetch-finance15-module', op: 'fetch-statistics', calls: [http()] },
            { cap: 'read-yahoo-financial-statements', op: 'read-statements', calls: [scrape('scrape-balance-sheet'), scrape('scrape-financials'), scrape('scrape-cash-flow')] },
            scrape('scrape-price'),
            scrape('scrape-key-statistics'),
          ] },
        ] },
      ] },
      scrape('scrape'),
      { cap: 'ask-model', op: 'model', calls: [http()] },
      { cap: 'ask-model', op: 'review-model', calls: [http()] },
      { cap: 'apply-declared-change', op: 'retain', calls: [] },
      { cap: 'download-artifact', op: 'deliver', calls: [{ cap: 'deliver-estate-artifact', op: 'deliver', calls: [] }] },
    ],
    retain: [], remember: [], record: [],
  };
  const countIn = (list) => list.reduce((n, c) => n + 1 + countIn(c.calls || []), 0);

  // What the promotions so far answered when run with the same objective.
  const proofs = {
    v14: { capability: 'generate-executive-financial-report-v14', run: '4c7a4a4b', ops: 3, wiring: 'the run’s own capability, alone', same: 14, of: 19,
      differs: ['the pursuit inside took 4 turns, not 1', 'its report is a trial (the model chose another path)'] },
    v15: { capability: 'generate-executive-financial-report-v15', run: '848abf5d', ops: 15, wiring: 'seven cards, each step taking the step before’s answer',
      steps: [
        { calls: 'request-capability-from-objective-v3', answered: 'failed: Lock request time out period exceeded (v14 ran the same pursuit at the same moment)' },
        { calls: 'ask-system-one', answered: 'REFUSED 422: the request was the step before’s answer' },
        { calls: 'ask-model', answered: 'PROVIDER_REQUEST_REJECTED' },
        { calls: 'generate-executive-financial-report', answered: 'REPORT_TICKER_REQUIRED' },
        { calls: 'apply-declared-change', answered: 'DECLARED_CHANGE_ENVELOPE_INVALID' },
        { calls: 'read-dsl-authoring-fingerprint', answered: 'READ' },
        { calls: 'apply-declared-change', answered: 'DECLARED_CHANGE_ENVELOPE_INVALID' },
      ] },
  };

  // The three ways to derive the default wiring. Samples: what each derive would place, and what its promotion would write.
  // A and C hold to composition by reference (docs/composition-by-reference.md, CE1); B departs from it.
  const calls = ops.filter((o) => o.role === 'call');
  const options = {
    a: {
      key: 'a', name: 'Mapped requests', short: 'Each call takes fields traced from the run',
      holds: 'The six calls as cards, in the run’s order; each card’s request is a mapping derived from the run: every field traced to the composition’s input or an earlier answer.',
      steps: calls.map((o) => ({ op: o.op, calls: o.calls, formedBy: o.formedBy, mapping: o.kept === 'inline' ? 'traced' : o.kept === 'digest' ? 'unreadable' : 'not-captured', source: o.trace || null, bytes: o.bytes || null })),
      promotion: { operations: calls.length * 2 + 1, note: 'per card: one operation that names the provider and forms its request from the mapping, one that calls it; then one that returns the last answer' },
    },
    b: {
      key: 'b', name: 'The run’s own steps', short: 'The steps that formed each request come along, by reference',
      holds: 'All sixteen of the run’s root operations, in order: the six calls as cards, and the ten steps that formed their requests (and the answer), each a reference to request-capability-from-objective-v3’s own operation and port.',
      promotion: { operations: ops.length, note: 'one operation per derived operation, each port bound to the root’s port by its identity and digest; the root’s return step writes the answer' },
      departs: 'CE1: the new capability would run request-capability-from-objective-v3’s own steps under another identity',
    },
    c: {
      key: 'c', name: 'The run’s capability, called', short: 'The composition calls what the run called, with your input',
      holds: 'The capability the run called, request-capability-from-objective-v3, wired to the composition’s input; the 14 capabilities it called stay inside it, by reference.',
      promotion: { operations: 3, note: 'one operation that names the run’s capability and passes the composition’s input whole, one that calls it, one that returns its answer: the form v14 was promoted in' },
    },
  };

  return { caps, run, ops, nested, inside: Object.fromEntries(Object.entries(nested).map(([op, list]) => [op, countIn(list)])), proofs, options, root: ROOT, me: { name: 'Sidney Jones' }, drafts: { derived: 'mcie4vckvq7qu', runOnly: 'mnzt87txjelwk' },
    // The panels a person resizes (contract ../circuit-maintenance/contracts/panels.draft.schema.json; the shared splitter reads them).
    panels: [
      { id: 'sidebar', selector: '.wb-side', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 },
      { id: 'inspector', selector: '.oc-insp', edge: 'left', variable: '--dw-insp-w', min: 260, max: 640, size: 344 },
    ],
    words: { split: { handle: 'Drag to resize the {panel}; double click or Enter hides it and brings it back', collapsed: 'hidden' } } };
})();
