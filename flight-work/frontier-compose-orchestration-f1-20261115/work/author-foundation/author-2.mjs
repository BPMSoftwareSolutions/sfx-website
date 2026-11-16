// Flight frontier-compose-orchestration-f1-20261115, authoring the foundation, part 2: the rule changes of compose-view
// v9, query/workbench v7, the copy contracts (content/workbench v10, content/workbench-operations v3,
// content/workbench-compose v5) and their files, composition-promotion-case v2, the new inputs (compose-derive,
// compose-derive-apply, compose-segment-remove v1), observed/compose-orchestration v1, and their registrations
// (manifest, boundaries). Structured edits; the one copy file that does not round-trip through JSON.stringify
// (src/content/workbench-operations.json) is edited by exact text. Run once from the repository root.
import fs from 'node:fs';

const B = 'https://www.sidefx.io/contracts/';
const OD = `${B}workbench/compose/orchestration-defs/v1.json#/$defs/`;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
const replaceOnce = (text, from, to, label) => {
  const at = text.indexOf(from);
  if (at < 0 || text.indexOf(from, at + 1) >= 0) throw new Error(`${label}: the anchor is not unique`);
  return text.slice(0, at) + to + text.slice(at + from.length);
};
const NOTICES = ['composition-derived', 'not-derivable', 'card-called', 'segment-removed'];

// ---------------------------------------------------------------- workbench/compose-view v9
{
  const f = 'contracts/workbench/compose-view.schema.json';
  const s = read(f);
  const summary = s.$defs.summary.properties;
  summary.scenario = { $ref: `${OD}scenarioSummary`, $comment: 'v9: the scenario the candidate carries, as the frame names it.' };
  summary.derivation = { $ref: `${OD}derivationRef`, $comment: 'v9: a derivation proposed and not yet applied; its import read is import.' };
  const composer = s.$defs.composer;
  const selection = composer.properties.selection;
  selection.properties.inspect.enum.push('operation');
  selection.properties.op = { $ref: `${OD}operationKey`, $comment: 'v9: with inspect operation, the operation of the scenario the inspector shows (?inspect=operation&op=).' };
  selection.dependentRequired = { ...selection.dependentRequired, op: ['inspect'] };
  selection.$comment = `${selection.$comment} v9: or one operation of the scenario (inspect operation, with op).`;
  composer.properties.scenario = { $ref: `${OD}scenarioView`, $comment: "v9: the candidate's scenario, ready to draw on the canvas and in the outline (?outline=1 lists its operations); absent without one." };
  composer.properties.operation = { $ref: `${OD}operationView`, $comment: 'v9: the operation the inspector shows (inspect operation, op).' };
  composer.properties.compare = { $ref: `${OD}comparison`, $comment: "v9: the claims beside another run's calls (?compare=<runId>), with that run's read state." };
  const review = s.$defs.review;
  review.properties.scenario = { $ref: `${OD}scenarioView`, $comment: 'v9: the scenario as it would be proposed: every operation, every claim (the review of the source form, with the claims).' };
  write(f, s);
}

// ---------------------------------------------------------------- query/workbench v7
{
  const f = 'contracts/query/workbench.schema.json';
  const s = read(f);
  const p = s.properties;
  p.notice.enum.push(...NOTICES);
  p.notice.$comment = `${p.notice.$comment} v7 (docs/compose-orchestration-plan.md 7.3): a derivation applied (composition-derived), a call that cannot be derived from (not-derivable), a card a claim names kept (card-called), the segment removed (segment-removed).`;
  p.tab.anyOf = p.tab.anyOf.map((x) => (x.$ref === `${B}workbench/operations-defs/v1.json#/$defs/runTab` ? { $ref: `${B}workbench/operations/runs/v2.json#/$defs/tab` } : x));
  p.tab.$comment = `${p.tab.$comment} v7: a run page's tabs are workbench/operations/runs v2 tab (with orchestration).`;
  p.inspect.enum.push('operation');
  p.inspect.$comment = `${p.inspect.$comment} v7: or one operation of the scenario (with op).`;
  p.op = { $ref: `${OD}operationKey`, $comment: 'v7 (docs/compose-orchestration-plan.md 7.4): with inspect=operation, the scenario operation the inspector shows.' };
  p.compare = { $ref: `${B}workbench/defs/v2.json#/$defs/runId`, $comment: "v7: the run whose calls the composition's claims are compared with (read with the viewer's own session)." };
  p.open = { $ref: `${OD}executionKey`, $comment: "v7: on a run page's Orchestration tab, the deepest open card (root, or a call's cursor): it and its ancestors are open." };
  p.steps = { $ref: `${OD}executionKey`, $comment: 'v7: on the Orchestration tab, the card whose steps are shown (it is open too).' };
  p.derive = { $ref: `${OD}cursorField`, $comment: 'v7: on the Orchestration tab, the call the derive sheet starts from.' };
  write(f, s);
}

// ---------------------------------------------------------------- content/workbench v10 and its file
{
  const f = 'contracts/content/workbench.schema.json';
  const s = read(f);
  s.properties.notices.required.push(...NOTICES);
  write(f, s);
  const c = 'src/content/workbench.json';
  const copy = read(c);
  Object.assign(copy.notices, {
    'composition-derived': 'Derived: the composition carries the run’s operations in order, each call claimed as what the run called.',
    'not-derivable': 'Nothing was derived: that call can’t be, because the run kept no graph of its capability or one operation called two capabilities.',
    'card-called': 'That card stays: a claimed call names it. Remove the segment first.',
    'segment-removed': 'The segment is removed. Its cards stay on the canvas.',
  });
  write(c, copy);
}

// ---------------------------------------------------------------- content/workbench-operations v3 and its file
const operationsWords = {
  label: 'The run’s orchestration',
  lede: 'What this run called, drawn from its kept evidence: each capability, the operation that called it, its kind and its order. A replay: nothing here runs again.',
  source: 'Drawn from the run’s kept evidence: each call’s capability and the operation that made it, and their order, as the run’s events answered them.',
  counts: '{calls} calls to {capabilities} capabilities, {depth} deep',
  countsOne: '1 call to 1 capability',
  noCalls: 'This run called no other capability.',
  started: 'Times count from the run’s first kept event, {time}.',
  offset: '+{seconds}s',
  open: 'Open',
  fold: 'Fold',
  showSteps: 'Show steps',
  hideSteps: 'Hide steps',
  inside: '{count} calls inside',
  insideOne: '1 call inside',
  steps: '{count} steps between these calls',
  stepsOne: '1 step between these calls',
  step: 'Step',
  stepNote: 'An operation done through the capability’s own port.',
  operation: 'Operation {position} of {total}',
  noGraph: 'No graph kept: its calls are drawn, its steps can’t be.',
  returned: 'Returned {variant}',
  kinds: 'Kinds of call',
  kindsNote: 'A call’s kind comes from the port of the operation that made it, in the estate’s words. A port no kind maps is shown as the run named it.',
  outline: 'Outline',
  canvas: 'Canvas',
  truncated: 'Only the first {count} calls are drawn.',
  partial: 'The run has not ended: this is what it kept so far.',
  none: 'Nothing is kept for this run yet.',
  unavailable: 'The run’s evidence couldn’t be read just now, so nothing of it is drawn.',
  needsIdentity: 'Sign in with SideFX to read this run’s evidence.',
  disabled: 'SideFX sign-in is off, so this run’s evidence can’t be read.',
  derive: {
    action: 'Derive a composition',
    title: 'Derive a composition',
    from: 'Start from',
    fromCall: 'What {operation} called',
    fromNote: 'Its operations become the composition’s, in order. OV3 can select the promoted capability next time.',
    another: 'Another capability in this run: open its card and derive from it.',
    carries: 'What the composition carries',
    operations: '{count} operations, in order',
    steps: '{count} steps, copied with its declaration',
    calls: '{count} calls, each claimed as what this run called',
    titleLabel: 'Title',
    note: 'Deriving proposes the read of its declaration in the composition’s conversation; nothing is read or run until you approve it. This run’s calls become the composition’s claims.',
    submit: 'Derive',
    cancel: 'Cancel',
    refusals: {
      'not-found': 'This run has no such call.',
      'no-graph': 'This run kept no graph of that capability, so its operations can’t be derived.',
      'calls-differ': 'One of its operations called two capabilities in this run, so no single claim says what it called.',
    },
  },
};
{
  const f = 'contracts/content/workbench-operations.schema.json';
  const s = read(f);
  const runs = s.properties.runs;
  runs.properties.tabs.required.push('orchestration');
  runs.properties.tabs.propertyNames = { $ref: `${B}workbench/operations/runs/v2.json#/$defs/tab` };
  const text = { $ref: '#/$defs/text' };
  const words = (keys) => ({ type: 'object', additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map((k) => [k, text])) });
  const top = Object.keys(operationsWords).filter((k) => k !== 'derive');
  const derive = words(Object.keys(operationsWords.derive).filter((k) => k !== 'refusals'));
  derive.required.push('refusals');
  derive.properties.refusals = {
    type: 'object',
    required: Object.keys(operationsWords.derive.refusals),
    propertyNames: { $ref: `${OD}deriveSheet/properties/refusal` },
    additionalProperties: text,
    $comment: 'Exactly one entry per refusal the derive sheet names (compose/orchestration-defs deriveSheet refusal).',
  };
  const orchestration = words(top);
  orchestration.required.push('derive');
  orchestration.properties.derive = derive;
  orchestration.$comment = "v3 (docs/compose-orchestration-plan.md 7.4): the Orchestration tab's words: the frame only; every capability, operation, port and kind word arrives as data (the run's evidence, policy/workbench compose.callKinds).";
  runs.properties.orchestration = orchestration;
  runs.required.push('orchestration');
  write(f, s);
  const c = 'src/content/workbench-operations.json';
  let t = fs.readFileSync(c, 'utf8');
  t = replaceOnce(t, '      "timing": "Timing",\n      "data": "Data"\n    },\n    "tabsLabel": "The run",', '      "timing": "Timing",\n      "data": "Data",\n      "orchestration": "Orchestration"\n    },\n    "tabsLabel": "The run",', 'runs.tabs');
  const block = JSON.stringify({ orchestration: operationsWords }, null, 2).split('\n').slice(1, -1).map((l) => `  ${l}`).join('\n');
  t = replaceOnce(t, '      "notKept": "Not kept: an account is kept only once the capture and the trace are complete."\n    }\n  },\n  "person": {', `      "notKept": "Not kept: an account is kept only once the capture and the trace are complete."\n    },\n${block}\n  },\n  "person": {`, 'runs.data');
  JSON.parse(t);
  fs.writeFileSync(c, t);
}

// ---------------------------------------------------------------- content/workbench-compose v5 and its file
const composeWords = {
  title: 'Operations',
  label: 'The composition’s operations',
  derivedFrom: 'Derived from run {run}',
  derivedCall: 'What {operation} called',
  read: 'Read {time} by {who}',
  you: 'you',
  openRun: 'Its orchestration',
  segment: 'Copied from {capability} r{revision}',
  segmentCounts: '{operations} operations: {steps} steps, {calls} calls',
  position: 'Operation {position} of {total}',
  step: 'Step',
  call: 'Call',
  stepNote: 'A step is its source’s own work, carried with its segment. The workbench never writes one.',
  claimed: 'Claimed',
  claimNote: 'What the run called from this operation. The step before it names the capability; the promoted capability’s own run verifies the claim.',
  shownBy: 'Shown by run {run}, call {call}',
  port: 'Port',
  kind: 'Kind',
  calls: 'Calls',
  inside: '{count} calls inside · read-only',
  atRunTime: 'At run time a call reaches its capability’s current revision.',
  removeSegment: 'Remove the segment',
  removeSegmentNote: 'A segment’s operations share their state in order, so they go as one. Its cards stay on the canvas.',
  counts: '{claims} of {calls} calls claimed',
  reviewCheck: 'Every call claimed from a run',
  reviewCheckCounts: '{claims} of {calls}; verified by the promoted capability’s run',
  derivation: {
    pending: 'Deriving from run {run}: approve the declaration read in this composition’s conversation, then apply it.',
    apply: 'Apply the derivation',
    waiting: 'The declaration read hasn’t finished yet.',
  },
  compare: {
    title: 'Claims beside run {run}',
    action: 'Compare with a run',
    field: 'Run id',
    submit: 'Compare',
    execution: 'Its run of {capability}',
    states: { equal: 'Equal', differs: 'Differs', missing: 'Not called' },
    calledInstead: 'Called {capability}',
    unclaimed: 'Calls no claim names',
    counts: '{equal} equal, {differs} differ, {missing} not called',
    none: 'That run executed neither this composition’s capability nor its promotion.',
    unavailable: 'That run’s evidence couldn’t be read just now, so nothing is compared.',
    needsIdentity: 'Sign in with SideFX to read that run.',
    disabled: 'SideFX sign-in is off, so that run can’t be read.',
  },
};
{
  const f = 'contracts/content/workbench-compose.schema.json';
  const s = read(f);
  const text = { $ref: '#/$defs/text' };
  const words = (keys) => ({ type: 'object', additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map((k) => [k, text])) });
  const scenario = words(Object.keys(composeWords).filter((k) => k !== 'derivation' && k !== 'compare'));
  scenario.required.push('derivation', 'compare');
  scenario.properties.derivation = words(Object.keys(composeWords.derivation));
  const compare = words(Object.keys(composeWords.compare).filter((k) => k !== 'states'));
  compare.required.push('states');
  compare.properties.states = {
    type: 'object',
    required: Object.keys(composeWords.compare.states),
    propertyNames: { $ref: `${OD}comparison/properties/claims/items/properties/state` },
    additionalProperties: text,
    $comment: 'Exactly one entry per state a compared claim takes (compose/orchestration-defs comparison).',
  };
  scenario.properties.compare = compare;
  scenario.$comment = "v5 (docs/compose-orchestration-plan.md 7.4): the scenario's words: the frame only; every capability, operation, port and kind word arrives as data (the candidate, policy/workbench compose.callKinds).";
  s.properties.scenario = scenario;
  s.required.push('scenario');
  write(f, s);
  const c = 'src/content/workbench-compose.json';
  const copy = read(c);
  copy.scenario = composeWords;
  write(c, copy);
}

// ---------------------------------------------------------------- workbench/composition-promotion-case v2
{
  const f = 'contracts/workbench/composition-promotion-case.schema.json';
  const s = read(f);
  const clone = { type: s.type, additionalProperties: s.additionalProperties, required: s.required, properties: s.properties, $comment: 'The clone case, as v1 states it.' };
  const derivation = {
    type: 'object',
    additionalProperties: false,
    required: ['caseId', 'role', 'run', 'events', 'derive', 'expect'],
    $comment: "A derivation case (docs/compose-orchestration-plan.md 9): a run's retained events as answered (abridged to what deriving and drawing read: the admission, every nested invocation, every return, the graphs kept, the exit; the graphs left out are named), the call derived from and the clone case whose pinned source is that call's capability's declaration, and what the derivation must carry, stated with its provenance. Measured by observed/compose-orchestration.",
    properties: {
      caseId: s.properties.caseId,
      role: s.properties.role,
      run: {
        type: 'object',
        additionalProperties: false,
        required: ['runId', 'objective', 'readAt', 'abridged'],
        properties: {
          runId: { $ref: `${B}workbench/defs/v2.json#/$defs/runId` },
          objective: { type: 'string', minLength: 1, maxLength: 2000 },
          readAt: { $ref: `${B}workbench/defs/v2.json#/$defs/timestamp`, $comment: 'When its retained events were read (readRunEvents).' },
          abridged: {
            type: 'object',
            additionalProperties: false,
            required: ['kinds', 'graphsLeftOut', 'events'],
            properties: {
              kinds: { type: 'array', minItems: 1, maxItems: 20, uniqueItems: true, items: { type: 'string', pattern: '^[A-Za-z][A-Za-z0-9_.:-]{0,63}$' }, $comment: 'The kinds of event kept, every one of each but the graphs left out.' },
              graphsLeftOut: { type: 'array', maxItems: 2000, uniqueItems: true, items: { $ref: `${OD}cursor` }, $comment: 'The graph captures left out, by cursor (their capabilities draw without steps).' },
              events: { type: 'integer', minimum: 1, $comment: 'How many events the run kept in all.' },
            },
          },
        },
      },
      events: { type: 'array', minItems: 1, maxItems: 2000, items: { $ref: `${B}external/sfx-api/event/v2.json` } },
      derive: {
        type: 'object',
        additionalProperties: false,
        required: ['call', 'sourceCase'],
        properties: {
          call: { $ref: `${OD}cursor` },
          sourceCase: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', $comment: "The clone case of this directory whose pinned source is the declaration the derivation's import read answers." },
        },
      },
      expect: {
        type: 'object',
        additionalProperties: false,
        required: ['capabilityId', 'operations', 'calls', 'provenance'],
        $comment: 'What the derivation must carry, stated independently of the implementation: the capability the call reached, its operations by local name in order, and each call by local name with the capability the run called.',
        properties: {
          capabilityId: { $ref: `${B}workbench/compose-defs/v1.json#/$defs/capabilityId` },
          operations: { type: 'array', minItems: 1, maxItems: 400, items: { $ref: `${OD}local` } },
          calls: {
            type: 'array',
            maxItems: 400,
            items: { type: 'object', additionalProperties: false, required: ['local', 'capabilityId'], properties: { local: { $ref: `${OD}local` }, capabilityId: { $ref: `${B}workbench/compose-defs/v1.json#/$defs/capabilityId` } } },
          },
          provenance: { type: 'string', minLength: 1, maxLength: 2000 },
        },
      },
    },
  };
  const out = { $schema: s.$schema, $id: s.$id, title: s.title, description: `${s.description} v2: or a derivation case: a run's events, the call derived from and what the derivation must carry.`, $comment: s.$comment, oneOf: [clone, derivation] };
  write(f, out);
}

// ---------------------------------------------------------------- new inputs
const input = (name, title, description, comment, required, properties, example) => {
  const f = `contracts/workbench/input/${name}.schema.json`;
  write(f, {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${B}workbench/input/${name}/v1.json`,
    title,
    description,
    $comment: comment,
    type: 'object',
    additionalProperties: false,
    required: ['_token', 'intent', ...required],
    properties: { _token: { $ref: `${B}workbench/defs/v2.json#/$defs/formToken` }, intent: { const: name }, ...properties },
    examples: [{ _token: 'token', intent: name, ...example }],
  });
};
input(
  'compose-derive',
  'Derive a composition from a run’s call',
  "A new composition derived from one call of a run (the Orchestration tab's derive sheet): the server reads the run's retained events with the person's own session, finds the call by its cursor and the capability it reached, prepares the declared read the policy names (policy/workbench compose.promotion.import) for that capability and proposes it as a turn in the composition's conversation, keeping the derivation pending (workbench/composition derivation, its import beside it). Nothing is read from the estate or run until the person approves that turn (W1); applying it is compose-derive-apply.",
  "v1 (flight frontier-compose-orchestration-f1-20261115; docs/compose-orchestration-plan.md OD11, OD12). A selection only, as compose-import's capability is: the run is read with the person's own bearer, and the call must be one of its nested invocations whose capability's graph it kept (src/lib/composition-derive.js calleesOf); the capability is the run's answer, never the post's.",
  ['title', 'runId', 'call'],
  { title: { $ref: `${B}workbench/compose-defs/v1.json#/$defs/title` }, runId: { $ref: `${B}workbench/defs/v2.json#/$defs/runId` }, call: { $ref: `${OD}cursorField` } },
  { title: 'Financial performance report', runId: '94573e62-be18-41c2-e323-8a39bb79d7a6', call: '150' }
);
input(
  'compose-derive-apply',
  'Apply a derivation',
  "The composition's pending derivation applied: the server reads the finished declaration read's output (held to workbench/compose/imported-declaration) and the run's retained events again with the person's own bearer, resolves the capability the call reached and each capability its operations called into cards from the person's own catalog and details reads (CC3), and makes the candidate's next revision carry the source, those cards and the scenario (src/lib/composition-derive.js; revision intent derive). The pending derivation and import are cleared in the same write.",
  "v1 (flight frontier-compose-orchestration-f1-20261115). No member for the declaration, the run's evidence or a card: what is applied is what the approved read and the run answered, never what the post says. at: the candidate revision the form was rendered at (a form made for another revision changes nothing).",
  ['at'],
  { at: { $ref: `${B}workbench/compose-defs/v1.json#/$defs/revisionField` } },
  { at: '0' }
);
input(
  'compose-segment-remove',
  'Remove the segment',
  "The composition's segment removed (slice 1: its one segment, the source capability's operations, moved and removed as one): the candidate's next revision carries no scenario; the cards its claims named and the imported source stay (src/lib/composition.js removeSegment; revision intent remove-segment).",
  'v1 (flight frontier-compose-orchestration-f1-20261115; docs/compose-orchestration-plan.md 7.3). at: the candidate revision the form was rendered at.',
  ['at'],
  { at: { $ref: `${B}workbench/compose-defs/v1.json#/$defs/revisionField` } },
  { at: '1' }
);

// ---------------------------------------------------------------- observed/compose-orchestration v1
{
  const facts = {
    rootFromAdmission: "The run's own capability is the one its admission names.",
    callsInCursorOrder: 'Every nested invocation is one call, in cursor order.',
    parentsFromEvidence: "Each call's parent is the call whose execution its parentRootExecutionId names (none: the run's own).",
    operationsFromInvokingCells: "Each call's operation is its invoking cell's id without the cell prefix.",
    graphOrderIndependent: "Every kept graph's operations, in the order an independent walk of its selection and sequence edges gives.",
    rolesFromInvocations: "An operation is a call exactly when one of its execution's invocations names its cell.",
    declarationAgrees: "The derived capability's operations, in order, are its pinned declaration's (the source case's first scenario).",
    expectationMet: "The derivation carries the case's expected capability, operations in order and calls.",
    derivedInOrder: "The scenario's operations are the derived execution's, in order, keyed o1, o2, ...",
    claimsFromRun: "Each call claims the card holding the capability its first call reached, shown by that call of this run.",
    stepsUnclaimed: 'No step carries a claim.',
    cardsPlaced: 'One card per capability the calls reached, besides the source card; no capability twice.',
    integrityWhole: 'The derived candidate has no Ring 0 integrity problem.',
    digestCoversScenario: "Reordering two operations, or a claim's card, changes the candidate's digest.",
    provenanceOutsideDigest: 'Changing where the scenario was derived from, or which run showed a claim, leaves the digest unchanged.',
    editsCarryScenario: 'Place, bind, unbind, remove, repin, restore and applying a proposal keep the scenario and the source as they were.',
    claimedCardKept: 'A card a claim names is not removed (card-called); an unclaimed one is.',
    segmentRemovable: 'Removing the segment clears the scenario and only it.',
    refusalsNamed: 'Deriving from no call is refused not-found, and from a call whose graph was not kept, no-graph.',
    compareSameRunEqual: 'Every claim is equal beside the run it was derived from, with nothing unclaimed.',
    compareDiffers: 'A run whose call there reached another capability makes that claim, and only it, differ.',
    compareMissing: 'A run that made no call there makes that claim, and only it, missing.',
    layoutContained: "Every placed card lies inside the drawing's extent.",
    layoutDisjoint: 'No two placed cards overlap.',
    linksAnchored: "Every link starts at its calling row on its card's right edge and ends on the called card's head.",
    kindsFromPolicy: "Every kind drawn is the policy's for its port, or the port itself when the policy maps none.",
  };
  write('contracts/observed/compose-orchestration.schema.json', {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${B}observed/compose-orchestration/v1.json`,
    title: 'Independent compose orchestration observations',
    description: "What the shared crawl measures for every derivation case of test/fixtures/composition-promotion-cases (test/helpers/compose-orchestration.js; docs/compose-orchestration-plan.md 7.2, 9): the run's calls and every executed capability's operations read from its own evidence (src/lib/run-calls.js), the composition derived from one call (src/lib/composition-derive.js) and carried by every edit (src/lib/composition.js), its claims beside other runs, and the trees placed (src/lib/orchestration-view.js), each computed again independently from the case's events, its pinned source and its stated expectation. Every fact is required true: a fact the implementation does not meet is red. views holds what the builders made, so each is held to its view contract.",
    $comment: 'v1 (flight frontier-compose-orchestration-f1-20261115): the foundation\'s Ring 0, measured over JSON cases as observed/flight-foundation measures its composer; the end to end facts through rendered forms are observed/composition-promotion\'s (the plan\'s section 9). No test restates a schema rule: the expectations are the case\'s, with their provenance, and the computations the observer\'s own.',
    type: 'object',
    additionalProperties: false,
    required: ['caseId', ...Object.keys(facts), 'views'],
    properties: {
      caseId: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' },
      ...Object.fromEntries(Object.entries(facts).map(([k, why]) => [k, { const: true, $comment: why }])),
      views: {
        type: 'object',
        additionalProperties: false,
        required: ['orchestrations', 'candidate', 'summary', 'scenario', 'operations', 'comparisons'],
        properties: {
          orchestrations: { type: 'array', minItems: 1, items: { $ref: `${OD}orchestration` } },
          candidate: { $ref: `${OD}candidate` },
          summary: { $ref: `${OD}scenarioSummary` },
          scenario: { $ref: `${OD}scenarioView` },
          operations: { type: 'array', minItems: 1, items: { $ref: `${OD}operationView` } },
          comparisons: { type: 'array', minItems: 1, items: { $ref: `${OD}comparison` } },
        },
      },
    },
  });
}

// ---------------------------------------------------------------- manifest and boundaries
{
  const f = 'contracts/manifest.json';
  const m = read(f);
  if (!m.enums.some((e) => e.name === 'workbench-icon-names')) {
    const at = m.enums.findIndex((e) => e.name === 'icon-names');
    m.enums.splice(at + 1, 0, { name: 'workbench-icon-names', from: { module: 'src/views/workbench/icons.js', export: 'iconNames' }, pick: 'self', description: "Icons in the workbench's sprite (src/views/workbench/icons.js); every icon policy/workbench names (compose.callKinds) must be one of these" });
  }
  const promo = m.observed.findIndex((o) => o.schema === `${B}observed/composition-promotion/v1.json`);
  if (!m.observed.some((o) => o.schema === `${B}observed/compose-orchestration/v1.json`)) {
    m.observed.splice(promo + 1, 0, { schema: `${B}observed/compose-orchestration/v1.json`, description: "Every derivation case of test/fixtures/composition-promotion-cases, through the foundation's Ring 0: the run's calls, the derivation, its claims compared and the trees placed, each measured independently (test/helpers/compose-orchestration.js)" });
  }
  const src = m.sources.find((x) => x.dir === 'test/fixtures/composition-promotion-cases');
  src.description = 'Composition promotion cases (pinned sources and targets, and derivation cases: a run\'s events and the call derived from) driven by the Capability Composer crawl and the compose orchestration observation.';
  write(f, m);
}
{
  const f = 'contracts/boundaries.json';
  const b = read(f);
  const withSchema = (id) => b.boundaries.find((x) => x.contracts.some((c) => c.schema === id));
  const inputs = withSchema(`${B}workbench/input/compose-import-apply/v1.json`);
  const after = inputs.contracts.findIndex((c) => c.schema === `${B}workbench/input/compose-promote/v1.json`);
  const added = ['compose-derive', 'compose-derive-apply', 'compose-segment-remove'].filter((n) => !inputs.contracts.some((c) => c.schema === `${B}workbench/input/${n}/v1.json`)).map((n) => ({ schema: `${B}workbench/input/${n}/v1.json`, enforcedBy: ['runtime-validator'] }));
  inputs.contracts.splice(after + 1, 0, ...added);
  const flight = withSchema(`${B}observed/composition-promotion/v1.json`);
  const at = flight.contracts.findIndex((c) => c.schema === `${B}observed/composition-promotion/v1.json`);
  if (!flight.contracts.some((c) => c.schema === `${B}observed/compose-orchestration/v1.json`)) flight.contracts.splice(at + 1, 0, { schema: `${B}observed/compose-orchestration/v1.json`, enforcedBy: ['observed'] });
  write(f, b);
}
console.log('part 2 done');
