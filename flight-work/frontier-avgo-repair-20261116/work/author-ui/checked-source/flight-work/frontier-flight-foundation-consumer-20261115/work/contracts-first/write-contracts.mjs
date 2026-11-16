// Step 3 (contracts-first): the flight foundation contracts (contracts/flight/*, contracts/observed/flight-foundation),
// written from one place so their shared definitions agree. Re-runnable: it writes the same bytes each time.
import fs from 'node:fs';

const root = new URL('../../../../', import.meta.url);
const ID = (p) => `https://www.sidefx.io/contracts/${p}`;
const F = ID('flight/foundation/v2.json');
const ref = (d) => ({ $ref: `${F}#/$defs/${d}` });
const write = (rel, schema) => fs.writeFileSync(new URL(rel, root), `${JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema }, null, 2)}\n`);

const ROUTES = ['recover', 'retry', 'fallback', 'waitWhen', 'alternate', 'skip'];
const REFUSALS = ['MISSION_INVALID', 'STEP_DUPLICATE', 'DEPENDENCY_CYCLE', 'BINDING_FORWARD', 'BINDING_UNKNOWN_OUTPUT', 'STEP_ACTION_UNPINNED', 'STEP_INPUT_UNTYPED', 'STEP_INPUT_INVALID', 'STEP_ACCEPTANCE_MISSING', 'EXECUTOR_UNSUPPORTED', 'ROUTE_NOT_PERMITTED', 'ENVELOPE_OVERRIDE', 'CLASS_STAGE_MISSING'];
const foundation = {
  id: 'sidefx-flight-foundation',
  version: 2,
  open: [
    { id: 'read-plan', capability: 'read-flight-plan' },
    { id: 'verify-digest', rule: 'SHA-256 of UTF-8 objective + NUL + stepsJson equals the retained plan digest' },
    { id: 'approve', capability: 'approve-flight-plan' },
    { id: 'begin-recording', capability: 'begin-flight-recording' },
  ],
  stepObligations: ['typed-input', 'pinned-action', 'validated-before-effect', 'explicit-acceptance', 'retained-runs'],
  transitions: { run: 'after every dependency passed', pass: 'the step meets its acceptance', stop: 'otherwise: the flight stops and the step keeps its actual state (failed, refused or uncertain)', forbidden: ROUTES },
  close: [
    { id: 'retain-local-work', capabilities: ['register-run-evidence', 'append-run-trace-chunks', 'complete-run-evidence'] },
    { id: 'attach-runs', capability: 'attach-run-to-recording' },
    { id: 'complete-recording', capability: 'complete-flight-recording' },
    { id: 'read-back-recording', capability: 'read-flight-recording' },
  ],
  executors: { estate: 'fly-flight-plan flies a plan whose steps are all estate steps', frontier: 'a plan with any frontier step is flown by its Frontier executor under the same foundation' },
  frontierInvocation: 'node <script> <the step input as one canonical JSON argument>, run from cwd with the script at its pinned digest; the complete input is held to the pinned input contract before the run, and the standard output, one JSON document, to the pinned output contract; that output is what the acceptance reads',
  serialization: 'canonical-json: object keys sorted by UTF-16 code units (JavaScript Array.prototype.sort), arrays in order, strings and numbers as JSON.stringify writes them (no escaped solidus), no whitespace; digests are SHA-256 of the canonical UTF-8 bytes, never of bytes as received',
  projection: {
    header: 'estate-flight-plan.v1', promise: 'flight-promise.v1', flightType: 'execution', namespace: 'sidefx:capabilities', bindingMode: 'typed-json-v1', comparison: 'typed-json-v1',
    recordDigest: 'SHA-256 of UTF-8 objective + NUL + stepsJson, lowercase hex',
    promiseRetention: {
      requestContract: 'declared-change.v1', changeKind: 'content-artifact-change', payloadContract: 'content-artifact-change.v1', artifactKindPrefix: 'flight-promise:',
      verification: { verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: 'content-artifact-change', includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } },
    },
  },
  unavailable: { code: 'EVALUATION_UNAVAILABLE', meaning: 'a schema judge could not finish (time, depth or error): the answer is unavailable, with no plan and no refusal, and makes no claim about the mission' },
  classes: {
    general: { requiredSteps: [] },
    authoring: { grammar: ID('workbench/flight/grammar/v2.json'), requiredSteps: ['entry', 'candidate', 'validate', 'prove', 'admit', 'publish', 'discover', 'return'] },
  },
  refusals: REFUSALS,
};

const digest = { type: 'string', pattern: '^sha256:[0-9a-f]{64}$' };
const revision = { type: 'string', pattern: '^[1-9][0-9]*$' };
const jsonPath = structuredClone(JSON.parse(fs.readFileSync(new URL('contracts/workbench/flight/grammar.schema.json', root), 'utf8')).$defs.jsonPath);
write('contracts/flight/foundation.schema.json', {
  $id: F,
  title: 'Flight foundation (the invariant every flight inherits)',
  description: 'The versioned flight foundation: how every flight opens, the obligations every step carries, the closed set of transitions, how every flight closes, the canonical serialization, the projection into the existing estate recording format, the executors and the classes. A plan pins it by id, version and digest; a mission cannot declare or change any of it. docs/architecture.md, Flights: foundation invariant, mission variability.',
  $comment: 'v2 (flight frontier-flight-foundation-consumer-20261115, plan revision 2): Frontier actions pin input and output contracts; the serialization rule states the implemented key order; the projection carries the record digest and the promise retention request; a judge that cannot finish answers unavailable, never a refusal. No fallbacks, defensive branches, recovery routes or retries: transitions.forbidden lists the step members a mission may not declare. A change here is a new foundation version, qualified on the shared case corpus before adoption.',
  $ref: '#/$defs/foundation',
  $defs: {
    foundation: { const: foundation },
    digest,
    revision,
    jsonPath,
    id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]{0,63}$' },
    pin: { type: 'object', additionalProperties: false, required: ['id', 'revision', 'digest'], properties: { id: { type: 'string', minLength: 1, maxLength: 200 }, revision, digest } },
    snapshot: { type: 'object', additionalProperties: false, required: ['id', 'revision', 'digest', 'schemaText'], properties: { id: { type: 'string', minLength: 1, maxLength: 200 }, revision, digest, schemaText: { type: 'string', minLength: 2 } } },
    expectation: { type: 'object', additionalProperties: false, required: ['path', 'equals'], properties: { path: { $ref: '#/$defs/jsonPath' }, equals: true, jsonPath: { $ref: '#/$defs/jsonPath' } } },
    bind: { type: 'object', additionalProperties: false, required: ['fromStep', 'path', 'target', 'valueType'], properties: { fromStep: { $ref: '#/$defs/id' }, path: { $ref: '#/$defs/jsonPath' }, target: { type: 'string', pattern: '^[A-Za-z_][A-Za-z0-9_]*$', maxLength: 400 }, valueType: { enum: ['null', 'boolean', 'number', 'string', 'array', 'object'] }, encoding: { enum: ['json', 'json-text'] } } },
    estateAction: { type: 'object', additionalProperties: false, required: ['capability', 'namespace', 'input', 'output'], properties: { capability: { $ref: '#/$defs/pin' }, namespace: { type: 'string', minLength: 1, maxLength: 200 }, execution: { $ref: '#/$defs/pin' }, input: { $ref: '#/$defs/snapshot' }, output: { $ref: '#/$defs/snapshot' } } },
    frontierAction: { type: 'object', additionalProperties: false, required: ['script', 'scriptDigest', 'cwd', 'input', 'output'], properties: { script: { type: 'string', pattern: '^[A-Za-z0-9_][A-Za-z0-9_./-]{0,399}$' }, scriptDigest: { $ref: '#/$defs/digest' }, cwd: { type: 'string', minLength: 1, maxLength: 400 }, input: { $ref: '#/$defs/snapshot' }, output: { $ref: '#/$defs/snapshot' } } },
    frontierPin: { type: 'object', additionalProperties: false, required: ['script', 'scriptDigest', 'cwd', 'input', 'output'], properties: { script: { type: 'string', pattern: '^[A-Za-z0-9_][A-Za-z0-9_./-]{0,399}$' }, scriptDigest: { $ref: '#/$defs/digest' }, cwd: { type: 'string', minLength: 1, maxLength: 400 }, input: { $ref: '#/$defs/pin' }, output: { $ref: '#/$defs/pin' } } },
    obligationId: { type: 'string', minLength: 1, maxLength: 200 },
    refusal: { enum: REFUSALS },
  },
  examples: [foundation],
});

const step = {
  type: 'object', additionalProperties: false,
  required: ['stepId', 'purpose', 'dependsOn', 'executor', 'action', 'input', 'acceptance', 'establishes'],
  properties: {
    stepId: ref('id'),
    purpose: { type: 'string', minLength: 1, maxLength: 400 },
    dependsOn: { type: 'array', uniqueItems: true, maxItems: 100, items: ref('id') },
    executor: { enum: ['estate', 'frontier'] },
    action: { oneOf: [ref('estateAction'), ref('frontierAction')] },
    input: { type: 'object' },
    bind: { type: 'array', maxItems: 100, items: ref('bind') },
    acceptance: ref('expectation'),
    establishes: { type: 'array', minItems: 1, uniqueItems: true, items: ref('obligationId') },
  },
};
const missionExample = {
  contractId: 'flight-mission.v2', class: 'general', principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', agentId: 'example-read-flight', promiseId: 'example-read-flight', workClass: 'flight-foundation-proof',
  objective: 'Read one capability declaration and hold its digest.',
  obligations: [{ obligationId: 'declaration-read', statement: 'The declaration is read at its pinned digest.' }],
  steps: [{ stepId: 'read-declaration', purpose: 'Read the declaration.', dependsOn: [], executor: 'estate',
    action: { capability: { id: 'read-declared-capability-document', revision: '1', digest: `sha256:${'0'.repeat(64)}` }, namespace: 'sidefx:capabilities', input: { id: 'read-declared-capability-document-request.v1', revision: '2', digest: `sha256:${'1'.repeat(64)}`, schemaText: '{"type":"object"}' }, output: { id: 'declared-capability-document.v1', revision: '3', digest: `sha256:${'2'.repeat(64)}`, schemaText: '{"type":"object"}' } },
    input: { capabilityId: 'read-widget-state', namespaceId: 'sidefx:capabilities' }, acceptance: { path: '$.documentInstalled', equals: true }, establishes: ['declaration-read'] }],
};
write('contracts/flight/mission.schema.json', {
  $id: ID('flight/mission/v2.json'),
  title: 'Flight mission (flight-mission.v1): the variability of one flight',
  description: 'Everything that makes a flight this flight, and nothing else: its identities, objective, obligations, steps (purpose, dependencies, executor, pinned action, typed input, typed bindings, acceptance and the obligations it establishes), optional inputs, outputs, constraints and the class subject. Open, close, step obligations and transitions are the foundation\'s: a mission naming them is refused (ENVELOPE_OVERRIDE), and a step naming a route (recover, retry, fallback, waitWhen, alternate, skip) is refused (ROUTE_NOT_PERMITTED).',
  $comment: 'v1. Steps run in the order listed; a step depends only on steps listed before it. subject: the class subject\'s pins (the authoring class carries its authoring plan digest, grammar digest, recipe and profile pins), carried into the projection header unchanged.',
  type: 'object', additionalProperties: false,
  required: ['contractId', 'class', 'principalId', 'agentId', 'promiseId', 'workClass', 'objective', 'obligations', 'steps'],
  properties: {
    contractId: { const: 'flight-mission.v2' },
    class: { enum: ['general', 'authoring'] },
    principalId: { type: 'string', pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' },
    agentId: { type: 'string', minLength: 1, maxLength: 255, pattern: '^[A-Za-z0-9][A-Za-z0-9._-]*$' },
    promiseId: { type: 'string', minLength: 1, maxLength: 60, pattern: '^[A-Za-z0-9][A-Za-z0-9._-]*$' },
    workClass: { type: 'string', minLength: 1, maxLength: 100, pattern: '^[a-z0-9][a-z0-9-]*$' },
    objective: { type: 'string', minLength: 1, maxLength: 2000 },
    subject: { type: 'object', maxProperties: 20 },
    inputs: { type: 'object' },
    obligations: { type: 'array', minItems: 1, maxItems: 200, items: { type: 'object', additionalProperties: false, required: ['obligationId', 'statement'], properties: { obligationId: ref('obligationId'), statement: { type: 'string', minLength: 1, maxLength: 400 } } } },
    steps: { type: 'array', minItems: 1, maxItems: 100, items: { $ref: '#/$defs/step' } },
    outputs: { type: 'array', maxItems: 100, items: { type: 'object', additionalProperties: false, required: ['name', 'fromStep', 'path'], properties: { name: ref('id'), fromStep: ref('id'), path: ref('jsonPath'), consumers: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 200 } } } } },
    constraints: { type: 'array', maxItems: 50, items: { type: 'string', minLength: 1, maxLength: 400 } },
  },
  $defs: { step },
  examples: [missionExample],
});

const plannedStep = {
  type: 'object', additionalProperties: false,
  required: ['stepId', 'executor', 'dependsOn', 'action', 'input', 'inputDigest', 'inputState', 'bind', 'acceptance', 'obligationIds'],
  properties: {
    stepId: ref('id'), executor: { enum: ['estate', 'frontier'] }, dependsOn: { type: 'array', items: ref('id') },
    action: { oneOf: [ref('estateAction'), ref('frontierAction')] }, input: { type: 'object' }, inputDigest: ref('digest'),
    inputState: { enum: ['complete', 'awaiting-products'] }, bind: { type: 'array', items: ref('bind') }, acceptance: ref('expectation'),
    obligationIds: { type: 'array', minItems: 1, uniqueItems: true, items: ref('obligationId') },
  },
};
write('contracts/flight/plan.schema.json', {
  $id: ID('flight/plan/v2.json'),
  title: 'Flight plan (flight-plan.v1): a mission composed with the pinned foundation',
  description: 'The deterministic plan src/lib/flight.js composeFlight returns: the foundation pin, the mission as given with its digest, each step as planned (its input digest, whether its input is complete or awaits an earlier product, and the obligations it establishes), the promise obligations, and the canonical digest of all of it. The same mission and foundation give the same plan bytes.',
  type: 'object', additionalProperties: false,
  required: ['contractId', 'foundation', 'missionDigest', 'mission', 'steps', 'obligations', 'digest'],
  properties: {
    contractId: { const: 'flight-plan.v2' },
    foundation: { type: 'object', additionalProperties: false, required: ['id', 'version', 'digest'], properties: { id: { const: 'sidefx-flight-foundation' }, version: { const: 2 }, digest: ref('digest') } },
    missionDigest: ref('digest'),
    mission: { $ref: ID('flight/mission/v2.json') },
    steps: { type: 'array', minItems: 1, items: plannedStep },
    obligations: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['obligationId', 'statement'], properties: { obligationId: ref('obligationId'), statement: { type: 'string', minLength: 1 } } } },
    digest: ref('digest'),
  },
});

const expect = { type: 'object', additionalProperties: false, required: ['path', 'equals', 'comparison'], properties: { path: ref('jsonPath'), equals: true, jsonPath: ref('jsonPath'), comparison: { const: 'typed-json-v1' } } };
const bindOut = { type: 'array', items: ref('bind') };
write('contracts/flight/executor-plan.schema.json', {
  $id: ID('flight/executor-plan/v2.json'),
  title: 'Flight projection into the existing estate recording format',
  description: 'The parsed stepsJson a composed plan is recorded with: the estate-flight-plan.v1 header carrying the foundation pin, the plan and mission digests, the class, every estate step\'s full pins and the class subject; then one entry per step. Estate steps use the existing typed executor vocabulary (bindingMode typed-json-v1, exact pins, typed binds, typed-json-v1 expectations) and carry no recover or waitWhen; Frontier steps carry their pinned local action. Not a new Host API operation or estate answer contract.',
  type: 'array', minItems: 2, maxItems: 101,
  contains: { $ref: '#/$defs/header' }, minContains: 1, maxContains: 1,
  $defs: { header: {
    type: 'object', additionalProperties: false, required: ['stepId', 'contractId', 'promiseId', 'flightType', 'workClass', 'unknowns', 'foundation'],
    properties: {
      stepId: { const: 'plan-header' }, contractId: { const: 'estate-flight-plan.v1' }, promiseId: { type: 'string', minLength: 1, maxLength: 60 }, flightType: { const: 'execution' }, workClass: { type: 'string', minLength: 1 }, unknowns: { const: [] },
      foundation: { type: 'object', additionalProperties: false, required: ['id', 'version', 'digest', 'planDigest', 'missionDigest', 'class', 'bindings'], properties: {
        id: { const: 'sidefx-flight-foundation' }, version: { const: 2 }, digest: ref('digest'), planDigest: ref('digest'), missionDigest: ref('digest'), class: { enum: ['general', 'authoring'] },
        bindings: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['stepId', 'capability', 'input', 'output'], properties: { stepId: ref('id'), capability: ref('pin'), execution: ref('pin'), input: ref('pin'), output: ref('pin') } } },
        subject: { type: 'object' },
      } },
    },
  } },
  items: { oneOf: [
    { $ref: '#/$defs/header' },
    { type: 'object', additionalProperties: false, required: ['stepId', 'capabilityId', 'input', 'bindingMode', 'pins', 'bind', 'obligationIds', 'expect'], properties: { stepId: ref('id'), capabilityId: { type: 'string', minLength: 1 }, input: { type: 'object' }, bindingMode: { const: 'typed-json-v1' }, pins: { type: 'object', additionalProperties: false, required: ['capabilityRevision', 'inputContractRevision', 'outputContractRevision'], properties: { capabilityRevision: ref('revision'), inputContractRevision: ref('revision'), outputContractRevision: ref('revision') } }, bind: bindOut, obligationIds: { type: 'array', minItems: 1, uniqueItems: true, items: ref('obligationId') }, expect } },
    { type: 'object', additionalProperties: false, required: ['stepId', 'executor', 'action', 'input', 'bind', 'obligationIds', 'expect'], properties: { stepId: ref('id'), executor: { const: 'frontier' }, action: ref('frontierPin'), input: { type: 'object' }, bind: bindOut, obligationIds: { type: 'array', minItems: 1, uniqueItems: true, items: ref('obligationId') }, expect } },
  ] },
});

write('contracts/flight/execution.schema.json', {
  $id: ID('flight/execution/v2.json'),
  title: 'Flight promise and recording request',
  description: 'The exact estate inputs a composed plan is recorded with through the existing estate capabilities: the flight-promise.v1 promise (every obligation with the steps whose expectations establish it), promiseChange (the apply-declared-change request that retains it as flight-promise:<promiseId>, its text the canonical promise, its retention fields the foundation projection data), the record-flight-plan request (principal, agent, objective, stepsJson: canonical JSON of flight/executor-plan v2) and recordDigest (SHA-256 of objective + NUL + stepsJson, the digest the estate retains and the open verifies).',
  type: 'object', additionalProperties: false, required: ['planDigest', 'recordDigest', 'promise', 'promiseChange', 'record'],
  properties: {
    planDigest: ref('digest'),
    recordDigest: { type: 'string', pattern: '^[0-9a-f]{64}$' },
    promiseChange: { type: 'object', additionalProperties: false, required: ['contractId', 'changeKind', 'payload'], properties: {
      contractId: { const: 'declared-change.v1' }, changeKind: { const: 'content-artifact-change' },
      payload: { type: 'object', additionalProperties: false, required: ['contractId', 'artifactKind', 'text', 'verificationCapabilityId', 'preflight', 'route'], properties: {
        contractId: { const: 'content-artifact-change.v1' }, artifactKind: { type: 'string', pattern: '^flight-promise:[A-Za-z0-9][A-Za-z0-9._-]{0,59}$' }, text: { type: 'string', minLength: 2 },
        verificationCapabilityId: { type: 'string', minLength: 1 }, preflight: { type: 'object' }, route: { type: 'object' },
      } },
    } },
    promise: { type: 'object', additionalProperties: false, required: ['contractId', 'promiseId', 'workClass', 'statement', 'obligations'], properties: {
      contractId: { const: 'flight-promise.v1' }, promiseId: { type: 'string', minLength: 1, maxLength: 60 }, workClass: { type: 'string', minLength: 1 }, statement: { type: 'string', minLength: 1 },
      obligations: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['obligationId', 'statement', 'evidence'], properties: { obligationId: ref('obligationId'), statement: { type: 'string', minLength: 1 }, evidence: { type: 'string', minLength: 1 } } } },
    } },
    record: { type: 'object', additionalProperties: false, required: ['principalId', 'agentId', 'objective', 'stepsJson'], properties: { principalId: { type: 'string', pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' }, agentId: { type: 'string', minLength: 1, maxLength: 255 }, objective: { type: 'string', minLength: 1, maxLength: 2000 }, stepsJson: { type: 'string', minLength: 2 } } },
  },
});

write('contracts/flight/case.schema.json', {
  $id: ID('flight/case/v2.json'),
  title: 'Flight foundation case',
  description: 'One mission the shared observation composes (test/fixtures/flight-missions): the mission as given (deliberately invalid for a refusal case) and the expected disposition, with the refusal code for a refusal case. Everything else the observation measures is derived from the mission and the foundation.',
  type: 'object', additionalProperties: false, required: ['caseId', 'description', 'mission', 'expect'],
  properties: {
    caseId: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' },
    description: { type: 'string', minLength: 1, maxLength: 400 },
    mission: { type: 'object' },
    expect: { oneOf: [
      { type: 'object', additionalProperties: false, required: ['disposition'], properties: { disposition: { const: 'composed' } } },
      { type: 'object', additionalProperties: false, required: ['disposition', 'code'], properties: { disposition: { const: 'refused' }, code: ref('refusal') } },
    ] },
  },
});

write('contracts/flight/composition-request.schema.json', {
  $id: ID('flight/composition-request/v1.json'),
  title: 'Flight composition request',
  description: 'What a composer is asked (the DR tool and the estate binding of the release entry point): one mission, as given. The mission is any JSON value, so a mission flight/mission does not accept is answered by the composer with its exact refusal code instead of being rejected before composition.',
  type: 'object', additionalProperties: false, required: ['mission'],
  properties: { mission: { description: 'Any JSON value; the composer refuses what flight/mission v2 does not accept (MISSION_INVALID and the shape refusals).' } },
});

const diagnostic = (code) => ({ type: 'array', minItems: 1, maxItems: 1, items: { type: 'object', additionalProperties: false, required: ['code', 'subject'], properties: { code, subject: { type: 'string', minLength: 1, maxLength: 400 }, problem: { enum: ['time', 'depth', 'error'] } } } });
write('contracts/flight/composition.schema.json', {
  $id: ID('flight/composition/v1.json'),
  title: 'Flight composition answer',
  description: 'The answer of src/lib/flight.js composeFlight and of the release entry point: composed (the plan and its exact estate inputs), refused (exactly one diagnostic: the first refusal code in the foundation check order and its subject; no plan), or unavailable (a schema judge could not finish: no plan, no refusal, no claim about the mission). For a given mission and release every answer that is not unavailable is the same answer.',
  oneOf: [
    { type: 'object', additionalProperties: false, required: ['disposition', 'plan', 'execution'], properties: { disposition: { const: 'composed' }, plan: { $ref: ID('flight/plan/v2.json') }, execution: { $ref: ID('flight/execution/v2.json') } } },
    { type: 'object', additionalProperties: false, required: ['disposition', 'diagnostics'], properties: { disposition: { const: 'refused' }, diagnostics: diagnostic(ref('refusal')) } },
    { type: 'object', additionalProperties: false, required: ['disposition', 'diagnostics'], properties: { disposition: { const: 'unavailable' }, diagnostics: diagnostic({ const: 'EVALUATION_UNAVAILABLE' }) } },
  ],
});

const fileDigest = { type: 'object', additionalProperties: false, required: ['path', 'sha256'], properties: { path: { type: 'string', minLength: 1, maxLength: 400 }, sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' } } };
write('contracts/flight/release.schema.json', {
  $id: ID('flight/release/v1.json'),
  title: 'Flight foundation release document',
  description: 'The identity of one foundation release at one commit (scripts/flight/release.mjs), from the committed bytes: the foundation pin; every flight contract ($id, path, SHA-256 of the committed file); the entry point and every module it loads (path, SHA-256); the case corpus (files and canonical digest); and the composition context the entry point fixes (size bound, evaluation profile and time bound). The estate retains it as flight-foundation-release:<id>:v<version> and declares the same release.',
  type: 'object', additionalProperties: false, required: ['contractId', 'foundation', 'commit', 'contracts', 'entry', 'modules', 'corpus', 'context'],
  properties: {
    contractId: { const: 'flight-foundation-release.v1' },
    foundation: { type: 'object', additionalProperties: false, required: ['id', 'version', 'digest'], properties: { id: { const: 'sidefx-flight-foundation' }, version: { type: 'integer', minimum: 1 }, digest: ref('digest') } },
    commit: { type: 'string', pattern: '^[0-9a-f]{40}$' },
    contracts: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['id', 'path', 'sha256'], properties: { id: { type: 'string', minLength: 1 }, path: { type: 'string', minLength: 1 }, sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' } } } },
    entry: { type: 'object', additionalProperties: false, required: ['module', 'export'], properties: { module: { type: 'string', minLength: 1 }, export: { type: 'string', minLength: 1 } } },
    modules: { type: 'array', minItems: 1, items: fileDigest },
    corpus: { type: 'object', additionalProperties: false, required: ['dir', 'files', 'digest'], properties: { dir: { type: 'string', minLength: 1 }, files: { type: 'array', minItems: 1, items: fileDigest }, digest: ref('digest') } },
    context: { type: 'object', additionalProperties: false, required: ['maxBytes', 'evaluationMs', 'evaluationProfile'], properties: { maxBytes: { type: 'integer', minimum: 1 }, evaluationMs: { type: 'integer', minimum: 1 }, evaluationProfile: { type: 'object', additionalProperties: false, required: ['profileId', 'version', 'digest'], properties: { profileId: { type: 'string', minLength: 1 }, version: { type: 'integer', minimum: 1 }, digest: ref('digest') } } } },
  },
});

const facts = ['expectationMet', 'deterministic', 'inputUnchanged', 'foundationPinned', 'envelopeInvariant', 'variabilityIsolated', 'refusalExact', 'projectionFaithful', 'noRoutes'];
write('contracts/observed/flight-foundation.schema.json', {
  $id: ID('observed/flight-foundation/v1.json'),
  title: 'Independent flight foundation observations',
  description: 'What the shared observation measures for every flight foundation case (test/helpers/flight-foundation.js): the expected disposition; the same bytes and digest for the same mission (also from a re-ordered copy); the mission left unchanged; the foundation pinned at its independently computed digest; the foundation-derived parts identical across missions; a mission edit changing only what derives from it; exact refusal with no plan; a projection faithful to the mission (steps one to one, pins, binds, expectations, promise coverage) that holds to its contracts; and no route (recover, retry, fallback, waitWhen, alternate, skip) in any projection. Every fact is required true.',
  type: 'object', additionalProperties: false, required: ['caseId', ...facts],
  properties: { caseId: { type: 'string', minLength: 1, maxLength: 200 }, ...Object.fromEntries(facts.map((f) => [f, { const: true }])) },
});
console.log('flight contracts written');
