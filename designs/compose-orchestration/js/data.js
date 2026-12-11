// Compose orchestrations (designs/compose-orchestration): every record the screens draw.
//
// Real, read 2026-11-15 through the SideFX API and sfx-identity-database:
//   - the call tree, operations, order and times of run 94573e62-be18-41c2-e323-8a39bb79d7a6 (OV3, "Generate a financial
//     performance report for MSFT", 2026-11-12; its call chain and its nested-capability-invocation.v1 events);
//   - every capability's declared calls (read-declared-composition: runs ea90b10e, 2d2d86a6, f40dc3b2, aacb035f, 4c811710,
//     673f98ea, 205d91ba, 442d30f4, 86efbd4f, 7aa7a2d3);
//   - every capability's revision and definition digest (the estate model, run ead0217a), contracts and intent
//     (read-declared-capability-document);
//   - the report capability's 18 operations and their ports (its declaration), each step's configuration digest the
//     canonical SHA-256 of its declared port binding's configuration.
// Samples (what the build will produce): the flight that pursues the objective, its run id and recording, the derived
// composition, the promotion request and its answer. A sample flight's run carries the real run's call tree.
window.OC_DATA = (() => {
  // Every panel and sidebar the screens draw, resized, hidden and brought back by the one splitter the designs share
  // (designs/circuit-maintenance/js/splitter.js; each entry holds its contracts/panels.draft.schema.json).
  const panels = {
    key: 'compose-orchestration:panels',
    words: { handle: 'Drag to resize the {panel}; double click or Enter hides it', collapsed: 'Hidden' },
    list: [
      { id: 'sidebar', selector: '.wb-side', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 },
      { id: 'inspector', selector: '.oc-insp', edge: 'left', variable: '--oc-insp-w', min: 240, max: 680, size: 344 },
    ],
  };
  const caps = {
    'request-capability-from-objective-v3': { rev: '5253189', digest: 'sha256:d8ea216d16c4c884', input: 'objective-pursuit-request.v1', outcome: 'objective-pursuit.v1', intent: 'Pursue the unchanged objective: one System One selection per needed action, bounded generative arguments, direct capability invocation and outcome-driven completion.' },
    'ask-system-one': { rev: '4962895', digest: 'sha256:b78dcad106a425d7', input: 'system-one-request.v1', outcome: 'system-one-answers.v1', intent: 'Ask the System One model typed questions about a state and get typed answers back, with no text generation.' },
    'ask-model': { rev: '4992980', digest: 'sha256:5655ca41bf388d10', input: 'model-ask-request.v1', outcome: 'model-ask-evidence.v1', intent: 'Ask the selected model provider one governed model request through our own providers.' },
    'generate-executive-financial-report': { rev: '4952561', digest: 'sha256:7d6d02f970216d42', input: 'executive-financial-report-request.v3', outcome: 'executive-financial-report.v1', intent: 'Generate a professional executive financial report for one ticker: analyze its financial position from fetched evidence, name the company, have the governed model lane write and review the commentary, validate every calculation, and retain the report as an owned artifact.' },
    'analyze-financial-position': { rev: '4952552', digest: 'sha256:0e7b4e9e2b78983c', input: 'financial-position-request.v2', outcome: 'financial-analysis-result.v2', intent: 'Analyze one ticker’s financial position over fetched evidence: normalize and score it.' },
    'score-financial-performance': { rev: '4952551', digest: 'sha256:380a22c538db85cf', input: 'score-financial-performance-request.v1', outcome: 'fpa-score.v1', intent: 'Score one ticker’s financial performance with the FPA score: normalize its financial position and value it with the reference DCF.' },
    'normalize-financial-position': { rev: '4952549', digest: 'sha256:5ed43ebc71d274b0', input: 'normalize-financial-position-request.v1', outcome: 'financial-position-inputs.v1', intent: 'Gather and normalize one ticker’s financial position into the FPA score inputs.' },
    'fetch-finance15-module': { rev: '4952545', digest: 'sha256:642a82d168cff933', input: 'fetch-finance15-module-request.v1', outcome: 'fetch-finance15-module-result.v1', intent: 'Fetch one fundamentals module of one ticker from yahoo-finance15.' },
    'read-yahoo-financial-statements': { rev: '4952547', digest: 'sha256:948537d255047413', input: 'read-yahoo-financial-statements-request.v1', outcome: 'financial-statements.v1', intent: 'Read a ticker’s balance sheet, income statement and cash flow from Yahoo Finance.' },
    'scrape-web-page': { rev: '4952544', digest: 'sha256:74dfbe04e7cc9061', input: 'scrape-web-page-request.v1', outcome: 'web-page.v1', intent: 'Scrape any https web page through the governed HTTPS exchange.' },
    'http-exchange': { rev: '4952636', digest: 'sha256:978b486f47d989cc', input: null, outcome: null, intent: null },
    'apply-declared-change': { rev: '4962755', digest: 'sha256:fabc4f932054d043', input: 'declared-change.v1', outcome: 'declared-change-receipt.v1', intent: 'Execute one admitted declared change against the selected estate and return the mutation receipt.' },
    'download-artifact': { rev: '4942519', digest: 'sha256:5854bff9bc29fc4e', input: 'artifact-download-request.v1', outcome: 'artifact-download.v1', intent: 'Download one owned artifact from the store.' },
    'deliver-estate-artifact': { rev: '4902240', digest: 'sha256:23d8e1dd7faffe41', input: 'artifact-delivery-request.v1', outcome: 'artifact-delivery-receipt.v1', intent: 'Deliver a retained estate artifact through an authorized output surface.' },
    'read-dsl-authoring-fingerprint': { rev: '4942361', digest: 'sha256:34ee055f361db0ca', input: 'read-dsl-authoring-fingerprint-request.v1', outcome: 'read-dsl-authoring-fingerprint-result.v1', intent: 'Report whether every capability authored through capability-from-dsl still carries the authoring fingerprint.' },
  };

  // The estate's declared kinds of call (read-declared-composition edgeKind), and how this design words them. The words
  // are policy data in the build (compose.callKinds), never literals in code: the kinds are the estate's.
  const kinds = {
    REQUEST_NAMED: { word: 'Named at run time', short: 'run time', tone: 'gold', icon: 'question', note: 'The step before it names the capability to call (at executionTarget). Only a run shows which one.' },
    SCENARIO_CHILD: { word: 'Declared child', short: 'declared', tone: 'green', icon: 'link', note: 'The declaration names the capability it calls.' },
    PORT_MECHANIC: { word: 'Through a port', short: 'port', tone: 'accent', icon: 'plug', note: 'A port’s own mechanic calls it.' },
    RUN_ONLY: { word: 'Shown by the run', short: 'run only', tone: 'orchid', icon: 'replay', note: 'The run called it, but the declared composition read does not list this call.' },
    PINNED: { word: 'Pinned', short: 'pinned', tone: 'green', icon: 'pin', note: 'This composition fixes the capability it calls, at a revision.' },
  };

  // One call: the caller's operation, its declared kind (null: the composition read does not list it), its port, when
  // the run made it, and the capability it called with that capability's own calls.
  const call = (op, kind, via, at, node) => ({ op, kind, via, at, node });
  const node = (id, calls = [], extra = {}) => ({ id, calls, ...extra });
  const G = 'generic-capability-invocation.v1';
  const N = 'sda-node-consumer-runtime.v1';
  const P = 'sda-projected-capability-invocation-port.v2';
  const exchange = (at, via = G) => [call('exchange', 'REQUEST_NAMED', via, at, node('http-exchange'))];
  const scrape = (at, ex) => node('scrape-web-page', exchange(ex, N));

  const tree = node('request-capability-from-objective-v3', [
    call('select', 'REQUEST_NAMED', G, '16:18:29.431', node('ask-system-one', exchange('16:18:30.142'))),
    call('model', 'REQUEST_NAMED', G, '16:18:31.656', node('ask-model', exchange('16:18:32.520'))),
    call('act', 'REQUEST_NAMED', G, '16:18:34.586', node('generate-executive-financial-report', [
      call('analyze', 'REQUEST_NAMED', G, '16:18:35.484', node('analyze-financial-position', [
        call('score', 'REQUEST_NAMED', G, '16:18:36.189', node('score-financial-performance', [
          call('normalize', 'REQUEST_NAMED', N, '16:18:36.655', node('normalize-financial-position', [
            call('fetch-financial-data', 'REQUEST_NAMED', G, '16:18:37.147', node('fetch-finance15-module')),
            call('fetch-statistics', 'REQUEST_NAMED', G, '16:18:37.589', node('fetch-finance15-module')),
            call('read-statements', 'REQUEST_NAMED', G, '16:18:37.650', node('read-yahoo-financial-statements', [
              call('scrape-balance-sheet', 'REQUEST_NAMED', N, '16:18:38.090', scrape('', '16:18:38.638')),
              call('scrape-financials', 'REQUEST_NAMED', N, '16:18:43.400', scrape('', '16:18:43.442')),
              call('scrape-cash-flow', 'REQUEST_NAMED', N, '16:18:48.065', scrape('', '16:18:48.118')),
            ])),
            call('scrape-price', 'REQUEST_NAMED', G, '16:18:53.463', scrape('', '16:18:53.514')),
            call('scrape-key-statistics', 'REQUEST_NAMED', G, '16:18:53.833', scrape('', '16:18:54.001')),
          ])),
        ])),
      ])),
      call('scrape', 'REQUEST_NAMED', G, '16:18:57.634', scrape('', '16:18:57.670')),
      call('model', null, P, '16:18:57.891', node('ask-model', exchange('16:18:57.998'))),
      call('review-model', null, P, '16:19:08.857', node('ask-model', exchange('16:19:09.432'))),
      call('retain', 'REQUEST_NAMED', G, '16:19:20.467', node('apply-declared-change')),
      call('deliver', 'REQUEST_NAMED', G, '16:19:21.926', node('download-artifact', [call('deliver', 'REQUEST_NAMED', G, '16:19:22.514', node('deliver-estate-artifact'))])),
    ], { steps: 12 })),
    call('retain', 'REQUEST_NAMED', G, '16:19:23.310', node('apply-declared-change')),
    call('remember', 'REQUEST_NAMED', G, '16:19:23.914', node('read-dsl-authoring-fingerprint')),
    call('record', 'REQUEST_NAMED', G, '16:19:24.410', node('apply-declared-change')),
  ], {
    // Declared by OV3 but not called in this pursuit: drawn muted, never as a call that happened.
    declaredNotCalled: [
      { op: 'finalize-deterministic', kind: 'SCENARIO_CHILD', callee: 'finalize-objective-result-deterministic' },
      { op: 'prepare-summary', kind: 'SCENARIO_CHILD', callee: 'prepare-objective-result-summary' },
      { op: 'return-result', kind: 'SCENARIO_CHILD', callee: 'finalize-objective-result-summary' },
      { op: 'routed-fly', kind: 'REQUEST_NAMED', callee: null },
    ],
  });

  // The report capability's operations in declared order: a step (its port's own mechanic) or a call. Ports and digests
  // are its declaration's.
  const S = 'sda-embodiment-plan-port.v1';
  const T = 'sda-authority-transformation-port.v1';
  const reportOps = [
    ['prepare', 'step', S, 'sha256:45246d3898da1c92d9fcbcb0cd3833565e3d041c36c21ed909eb741d19f0b14c'],
    ['analyze', 'call', G, 'sha256:fdf7a4e7ba8d74c77425cec6eb407520e6a9060c3f677e2bd546fe6615bd05aa'],
    ['identify', 'step', S, 'sha256:dcb340752f5b82d93fe3b2361f337800a33b06531bdb7b8456e61adc58d1c3a7'],
    ['scrape', 'call', G, 'sha256:fdf7a4e7ba8d74c77425cec6eb407520e6a9060c3f677e2bd546fe6615bd05aa'],
    ['compose', 'step', S, 'sha256:7120937f09bea623f6cd93fe91aaaaa9a2df2a0fb49e6ed6e1180baf7c12772c'],
    ['compose-model', 'step', T, 'sha256:81036b6ebe66a2ed01f2e1f765fab5dad847cfad3f793e3b6d1b2ff63ded4f47'],
    ['model', 'call', P, 'sha256:1acd11fd6f199be5bcde568cd0a34ae00b9633be1273fef16b51fa2900ad4fab'],
    ['review', 'step', S, 'sha256:77711d69ae848813ce65d760655ffc7c5bbc0197fa22df584f1ca4c9a9ea5768'],
    ['review-compose-model', 'step', T, 'sha256:81036b6ebe66a2ed01f2e1f765fab5dad847cfad3f793e3b6d1b2ff63ded4f47'],
    ['review-model', 'call', P, 'sha256:1acd11fd6f199be5bcde568cd0a34ae00b9633be1273fef16b51fa2900ad4fab'],
    ['render', 'step', S, 'sha256:4ae13829c023198273804b0435836a7669d779ff28ee658a3a4b3e180fb05081'],
    ['validate', 'step', S, 'sha256:a000f783820f3dc72fa5051693fe0f26681a1d9ad9164691c144c9c2c9d11c65'],
    ['validate-rules', 'step', S, 'sha256:6b3f5bc44f072a7f2c08ce6c2237ad1e74d79053ee2daa5ad5c62a5d1adebbb1'],
    ['finish', 'step', S, 'sha256:7e8607de6f9fcad19157038315c72f734d212dd2f2bc79d29d78497568ff1d8b'],
    ['retain', 'call', G, 'sha256:fdf7a4e7ba8d74c77425cec6eb407520e6a9060c3f677e2bd546fe6615bd05aa'],
    ['deliver-prepare', 'step', S, 'sha256:32a3ae6b8b82e6d9cb8e681fe8618a290b3edcd6c680d92ee3ec17724196cc2f'],
    ['deliver', 'call', G, 'sha256:fdf7a4e7ba8d74c77425cec6eb407520e6a9060c3f677e2bd546fe6615bd05aa'],
    ['return', 'step', S, 'sha256:aa4cdda82999c6fa6d08077bba48c999d3d79e144f7285114c17687707d15fe6'],
  ].map(([op, role, port, configurationDigest]) => ({ op, role, port, configurationDigest }));

  const runs = {
    // Real: OV3's own run of the objective, made outside any flight.
    adhoc: { runId: '94573e62-be18-41c2-e323-8a39bb79d7a6', admittedAt: '2026-11-12T16:18:25Z', endedAt: '2026-11-12T16:19:25Z', disposition: 'RETURNED', pursuit: 'ANSWERED', turns: 1, calls: 33, flight: null },
    // Sample: the same pursuit as a flight's planned step (the build's first proof), with the real run's call tree.
    flight: { runId: 'a7c3e9d1-5b20-4f6a-9e18-2d4c6b8f0e31', admittedAt: '2026-11-16T14:02:11Z', endedAt: '2026-11-16T14:03:09Z', disposition: 'RETURNED', pursuit: 'ANSWERED', turns: 1, calls: 33,
      flight: { agentId: 'frontier-compose-orchestration-20261116', planRevision: 1, recording: '3e5a7c90-1d24-4b8f-a6c2-90e7d3f15b48', state: 'LANDED' } },
  };

  // Sample: the composition derived from the flight's run, rooted at what OV3's act called.
  const comp = {
    compositionId: 'm4rk7q2v9x1p3',
    title: 'Financial performance report',
    candidate: { revision: 1, digest: 'sha256:9b1f4c7e2a6d8350f1e2c4b6a8d0e3f5c7b9a1d3e5f7092b4d6f8a0c2e4b6d81' },
    layout: { revision: 1 },
    derivedFrom: { runId: runs.flight.runId, flight: runs.flight.flight, operation: 'request-capability-from-objective-v3.act', capabilityId: 'generate-executive-financial-report', revision: '4952561', readAt: '2026-11-16T14:05:40Z' },
    input: 'executive-financial-report-request.v3', outcome: 'executive-financial-report.v1',
    calls: { analyze: 'analyze-financial-position', scrape: 'scrape-web-page', model: 'ask-model', 'review-model': 'ask-model', retain: 'apply-declared-change', deliver: 'download-artifact' },
  };

  const promotion = {
    target: { capabilityId: 'generate-financial-performance-report', name: 'Generate a financial performance report', namespaceId: 'sidefx:capabilities' },
    answer: { status: 'PROMOTED', capabilityId: 'generate-financial-performance-report', revision: '5261408', documentDigest: 'sha256:3c8e1a5f7b9d2046e8c1a3f5b7d9e2046c8a1e3f5b7d9c2046e8a1c3f5b7d9e20', declaredCalls: 6, flightRun: 'e2b8f6a4-9c13-4d7e-b5a0-6f1c8d3e9b27', at: '2026-11-16T14:11:52Z' },
  };

  return { panels, caps, kinds, tree, reportOps, runs, comp, promotion, objective: 'Generate a financial performance report for MSFT', me: { name: 'Sidney Jones' } };
})();
