// Plan timing basis (planning stage): build the record-flight-plan request of the current revision from the review document's
// marked body, the measured basis and the first flight's budget. Prints {objective, stepsJson, planDigest, briefDigest}
// as one JSON document; nothing is sent. planDigest = SHA-256(objective NUL stepsJson), as the estate retains it.
//   node build-revision.mjs <basis.json> <cycle.json> <budget.json> <revision-2-steps.json> <planningEvidence.json> <retainedSourceReads.json>
import crypto from 'node:crypto';
import fs from 'node:fs';

const [basisPath, cyclePath, budgetPath, rev2Path, planningPath, sourceReadsPath] = process.argv.slice(2);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const basis = read(basisPath), cycle = read(cyclePath), budget = read(budgetPath), rev2 = read(rev2Path)[0], planning = read(planningPath), sourceReads = read(sourceReadsPath);
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

const FLIGHT = 'frontier-estate-authoring-alignment-20261115';
const DOC = `flight-work/${FLIGHT}/flight-plan-review.md`;
const body = /<!-- estate-plan-body:start -->\r?\n([\s\S]*?)\r?\n<!-- estate-plan-body:end -->/.exec(fs.readFileSync(DOC, 'utf8'))[1].replace(/\r\n/g, '\n').trim();
const section = (stepId) => {
  const m = new RegExp(`(### Step \\d+ — ${stepId}\\n[\\s\\S]*?)(?=\\n### |\\n## )`).exec(body);
  if (!m) throw new Error(`no instructions for ${stepId}`);
  return m[1].trim();
};

const SLO_MS = 600000;
const steps = budget.steps;
const last = steps[steps.length - 1];
const stepSchema = (s) => ({
  type: 'object', additionalProperties: false,
  required: ['stepId', 'targetMs', 'elapsedMs', 'state', 'targetMet', 'evidenceRunIds'],
  properties: {
    stepId: { const: s.stepId }, targetMs: { const: s.targetMs }, elapsedMs: { type: 'number', minimum: 0 },
    state: { enum: ['completed', 'failed', 'not-started', 'running', 'uncertain'] }, targetMet: { type: 'boolean' },
    evidenceRunIds: { type: 'array', items: { type: 'string', minLength: 1 } },
  },
  allOf: [{ if: { required: ['targetMet'], properties: { targetMet: { const: true } } }, then: { properties: { state: { const: 'completed' }, elapsedMs: { maximum: s.targetMs }, evidenceRunIds: { minItems: 1 } } } }],
});
const observationSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'First flight timing observation', type: 'object', additionalProperties: false,
  required: ['flightId', 'planRevision', 'planDigest', 'startedAt', 'landedAt', 'elapsedMs', 'completionSatisfied', 'flightSloMet', 'steps', 'evidenceRunIds'],
  properties: {
    flightId: { const: FLIGHT }, planRevision: { type: 'integer', minimum: 1 }, planDigest: { type: 'string', pattern: '^[0-9a-f]{64}$' },
    startedAt: { type: 'string', format: 'date-time' }, landedAt: { type: 'string', format: 'date-time' }, elapsedMs: { type: 'number', minimum: 0 },
    completionSatisfied: { type: 'boolean' }, flightSloMet: { type: 'boolean' },
    steps: { type: 'array', minItems: steps.length, maxItems: steps.length, items: false, prefixItems: steps.map(stepSchema) },
    evidenceRunIds: { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } },
    stillRunningRunIds: { type: 'array', items: { type: 'string', minLength: 1 } },
  },
  allOf: [
    { if: { required: ['flightSloMet'], properties: { flightSloMet: { const: true } } }, then: { properties: { completionSatisfied: { const: true }, elapsedMs: { exclusiveMaximum: SLO_MS } } } },
    { if: { required: ['completionSatisfied'], properties: { completionSatisfied: { const: true } } }, then: { properties: { steps: { items: { properties: { state: { const: 'completed' }, evidenceRunIds: { minItems: 1 } } } } } } },
  ],
};

const measured = basis.basis.filter((b) => b.completed);
const manifests = planning.events.find((e) => e.kind === 'local.command').output.groups;
const mainEvent = planning.events.filter((e) => e.kind === 'local.command')[1];
const sizes = (id, work, comparableEvidence, expectedMs, conservativeMs, fitsOneFlight) => ({ id, work, comparableEvidence, expectedMs, conservativeMs, fitsOneFlight });
const by = new Map(basis.basis.map((b) => [b.cap, b]));
const e = (cap, n = 1) => n * (cycle.cycle.overheadP50Ms + by.get(cap).waitP50Ms), t = (cap, n = 1) => n * (cycle.cycle.overheadP90Ms + by.get(cap).waitP90Ms);
const fixed = {
  expectedMs: steps[0].expectedMs + ['register-run-evidence', 'append-run-trace-chunks', 'complete-run-evidence', 'read-run-evidence', 'complete-flight-recording', 'read-flight-recording'].reduce((a, c) => a + e(c), 0) + e('attach-run-to-recording', 9),
  conservativeMs: steps[0].targetMs + ['register-run-evidence', 'append-run-trace-chunks', 'complete-run-evidence', 'read-run-evidence', 'complete-flight-recording', 'read-flight-recording'].reduce((a, c) => a + t(c), 0) + t('attach-run-to-recording', 9),
};
const unit = ['compile-capability-dsl', 'read-declared-capability-document', 'read-declared-object-source'];
const install = { expectedMs: unit.reduce((a, c) => a + e(c), 0) + e('apply-declared-change', 3) + e('attach-run-to-recording', 6), conservativeMs: unit.reduce((a, c) => a + t(c), 0) + t('apply-declared-change', 3) + t('attach-run-to-recording', 6) };

const header = {
  stepId: 'plan-header', contractId: 'estate-flight-plan.v1', promiseId: 'estate-authoring-alignment-20261115', flightType: 'execution', workClass: 'owner-authorized-build-and-invoke', executionMode: 'frontier',
  currentAuthorization: { stage: 'plan-only', execution: 'The owner asked for the timing and scope defects of revision 2 to be addressed. Execution of the first flight follows separate owner approval of this exact digest.' },
  executor: { role: 'frontier', count: 1, method: 'Read, verify and pin through existing estate read capabilities and local reads; retain evidence through existing run-evidence capabilities; land the actual result.' },
  flight: { ordinal: 1, scope: 'Pin the plan, the consumer reference and the nine target declarations under one recording; land measured timing and the remaining mission.', estateCalls: budget.estateCalls, repairs: 'none' },
  consumerReference: {
    commit: 'c7986f5ba1a439222a1e135b385600140a9c27f9',
    implementationManifest: `sha256:${manifests.foundation.pinned}`, contractManifest: `sha256:${manifests.contracts.pinned}`, corpusManifest: `sha256:${manifests.corpus.pinned}`,
    helpersManifest: `sha256:${manifests.helpers.pinned}`, policyManifest: `sha256:${manifests.policy.pinned}`,
    stateAtPlanning: { measuredAt: mainEvent.startedAt, allFiveReproduceAtPinnedCommit: Object.values(manifests).every((g) => g.atCommitMatches), main: mainEvent.output.commit, policyManifestAtMain: `sha256:${mainEvent.output.groups.policy.atCommit}`, changedSincePinnedCommit: manifests.policy.changedSinceCommit, authoringPolicyMemberIdentical: true },
  },
  targetPins: { status: 'SOURCE_RUN_UNIDENTIFIED', finding: 'Revisions 1 and 2 state nine selected definition digests without the read that produced them. No retained run output of the principal since 2026-11-10 carries the assemble pin other than reads and records of this plan. They are not the procedures definition digests: the nine procedure sources were read on 2026-11-15T03:44-03:46Z and none of the retained definition digests equals its pin.', searchRuns: ['74f57541-6b35-585e-67be-92f8222abd78', '6b0ba812-56b5-08a7-84f8-c930e7ea12cc', 'b15a40a3-3151-002a-f51d-f1c05ab0f901'], retainedSourceReads: sourceReads, action: 'The first flight reads the nine declarations and records where each pinned digest occurs, or pin-not-found.' },
  localWork: { branch: 'main', repository: 'C:/lab/repos/sfx-website', directory: `flight-work/${FLIGHT}/work/<step-id>/`, scope: 'Reading the pinned consumer reference and computing its manifests; consumer product implementation stays fixed.' },
  evidence: { store: 'sfx-identity-database', method: 'Existing run registration, trace, completion, attachment and flight recording capabilities', files: 'Working source and draft declarations only' },
  handoffReadiness: {
    state: 'FIRST_FLIGHT_PLANNED_PENDING_OWNER_APPROVAL',
    mission: 'NOT_SUPPORTED_INSIDE_ONE_600_SECOND_CLOCK',
    unresolved: [
      'Mapping from an estate declaration and its procedure to a consumer authoring document: no existing function, no retained execution.',
      'Which pinned cases apply to which estate component, and how a case becomes each component input: not specified.',
      'Eight of the nine target components have no completed retained run by the principal; project-consumer-execution-embodiment-plan has none.',
      'Authoring one repair: 1,811 s on the only comparable retained execution; up to ten units.',
      'Owner approval of a generated successor revision before its effects.',
      'Shared-contract parity: registered suite duration exists only in working logs; live observation of the nine roles has no retained execution.',
    ],
    executionOutputs: ['Verified plan and reference manifests', 'Nine target declaration states with pinned-digest locations', 'Measured step and flight timing', 'Retained landing with the remaining mission'],
  },
  completion: 'The plan, the consumer reference and the nine target declarations are pinned under one recording; each pinned digest is located or reported as not found; measured timing for every step is retained; the landing is confirmed. This flight repairs nothing.',
  missionCompletion: rev2.completion,
  missionCompletionClaimedByThisFlight: false,
  executionBriefDigest: `sha256:${sha(body)}`,
  executionBriefMarkdown: body,
  supersedes: { planRevision: 3, planDigest: '0b05774e4a853aec51ac766e449bea2d2d7639b280349c058d264958baa94258', reason: 'Revision 3 stated that no retained read of the nine targets preceded revision 1. Nine retained procedure-source reads do; the statement is corrected and the reads are listed. Timing figures and the flight are unchanged.', earlier: { planRevision: 2, planDigest: '5522ab631f8b7765b2cbb3c761709473b485ad135e79e0acdc0118f5b85a1209', reason: 'Revision 2 assigned step allocations without measured evidence and declared the plan ready for handoff. Revision 3 withdrew them, linked every duration to retained identity-database runs, scoped the timed flight to what that evidence supports and stated the remaining mission.' } },
  slo: {
    completionExclusiveMs: SLO_MS,
    scope: 'One flight: one recording, from the start of the first read-flight-plan call to the end of the confirming read-flight-recording.',
    missionSingleClock: 'NOT_SUPPORTED_BY_RETAINED_EVIDENCE',
    timingEvidenceStatus: 'EVIDENCE_LINKED_FIRST_FLIGHT',
    rule: 'Every estate call sequential. Expected = client fixed cost p50 + capability wait p50. Target = client fixed cost p90 + capability wait p90. Local command at its largest retained measurement.',
    expectedMs: budget.expectedMs, plannedWorkMs: budget.targetMs, marginMs: SLO_MS - budget.targetMs, latestLandingStartMs: SLO_MS - last.targetMs,
    clock: 'One monotonic clock per recording; include reads, waits, retries, evidence and landing. Never reset it.',
    deadlineAction: 'Begin retain-and-land no later than latestLandingStartMs with whatever is complete; record still-open calls by run identity; record a step miss or an SLO miss instead of an undisclosed extension.',
    validation: 'Use the existing declared-schema evaluator against measured identity-linked timing facts; retain step target results separately from flight completion.',
    stepTargets: steps.map((s) => ({ stepId: s.stepId, estateCalls: s.estateCalls, expectedMs: s.expectedMs, targetMs: s.targetMs, cumulativeTargetMs: s.cumulativeTargetMs, derivation: s.lines })),
    observationSchema,
  },
  timingBasis: {
    source: 'sfx-identity-database evidence.run joined to evidence.run_completion, read through sql-database-reader',
    principalId: basis.principalId, window: { since: basis.since, measuredAt: basis.measuredAt }, measure: 'waitMs = retained run end minus admission, completed runs only; PERCENTILE_DISC',
    queryRuns: { ...basis.queryRuns, ...cycle.queryRuns, frontierStepWindows: 'd9221255-d762-5a33-a2d1-aa00c50d1733' },
    planningEvidence: { runId: 'local-7f391ada-92dd-4fcd-98cb-956824b9fa17', materialDigest: '04a3f1d59d07cce6bfb9ef449d76a6e2cc687843358edd5fd489ff143eb5b837', namespaceId: 'frontier:local-work', stage: 'plan-only', correction: { runId: 'local-7870ddfd-a5c2-47b5-8705-015007957fc8', materialDigest: '87472c154f602c2f4c82f31e21a6964302299062688cd3ebdf2b55b16ea6381f', corrects: 'cursor 6: retained reads of the nine targets do precede revision 1' } },
    clientFixedCost: { pairs: cycle.cycle.pairs, capabilityId: 'attach-run-to-recording', gapP50Ms: cycle.cycle.gapP50Ms, gapP90Ms: cycle.cycle.gapP90Ms, gapMaxMs: cycle.cycle.gapMaxMs, p50Ms: cycle.cycle.overheadP50Ms, p90Ms: cycle.cycle.overheadP90Ms, maxMs: cycle.cycle.overheadMaxMs },
    concurrency: { budgeted: false, largestRetainedReadGroup: { reads: cycle.bursts[0].reads, wallMs: cycle.bursts[0].wallMs, firstAdmittedAt: cycle.bursts[0].firstAdmittedAt } },
    capabilities: measured.map((b) => ({ capabilityId: b.cap, completed: b.completed, admitted: b.admitted, waitP50Ms: b.waitP50Ms, waitP90Ms: b.waitP90Ms, waitMaxMs: b.waitMaxMs, runIds: { p50: b.exemplars.p50?.runId, p90: b.exemplars.p90?.runId, max: b.exemplars.max?.runId } })),
    noCompletedRetainedRun: basis.basis.filter((b) => !b.completed).map((b) => b.cap),
    localCommands: planning.events.filter((x) => x.kind === 'local.command').map((x) => ({ command: 'reference-manifests.mjs', commit: x.output.commit, startedAt: x.startedAt, endedAt: x.endedAt, elapsedMs: x.elapsedMs, exitCode: x.exitCode })),
    frontierStepComparables: [
      { runId: 'local-f4d4deee-91ee-4260-8a89-2b91dd5d0793', flight: 'frontier-compose-promotion-20261115', stepId: 'pin-inputs-and-reuse', startedAt: '2026-11-15T14:41:30Z', endedAt: '2026-11-15T15:16:39.794Z', elapsedMs: 2109794, acceptance: 'MET' },
      { runId: 'local-a806c8b8-d786-4c41-bdc0-0cd82c6215ce', flight: 'frontier-compose-promotion-20261115', stepId: 'implement-estate-promotion', workload: 'one capability: one 23,878-byte procedure and its declaration, installed and read back', startedAt: '2026-11-15T15:15:12Z', endedAt: '2026-11-15T15:45:23.351Z', elapsedMs: 1811351, acceptance: 'MET' },
      { runId: 'local-1b28804f-f26d-4bcc-8daf-e9b6ebe72210', flight: 'frontier-compose-promotion-20261115', stepId: 'connect-compose-review', startedAt: '2026-11-15T15:52:00Z', endedAt: '2026-11-15T16:13:12.988Z', elapsedMs: 1272988, acceptance: 'MET' },
    ],
  },
  remainingMission: {
    authorization: 'Not authorized and not timed by this revision; each item is flown under a successor revision recorded before execution.',
    fixedCostPerFlight: fixed,
    items: [
      sizes('R1.1', 'Read the nine procedure sources and the two change-family contracts', 'read-declared-object-source, read-harness-authoring-state', e('read-declared-object-source', 9) + e('read-harness-authoring-state', 2) + e('attach-run-to-recording', 11), t('read-declared-object-source', 9) + t('read-harness-authoring-state', 2) + t('attach-run-to-recording', 11), true),
      sizes('R1.2', 'Import the nine declarations as consumer candidates', 'none', null, null, null),
      sizes('R1.3', 'Run the applicable cases through the nine estate components', 'analysis-capability-composition-feature only (per case with its attach); eight components none', e('analysis-capability-composition-feature') + e('attach-run-to-recording'), t('analysis-capability-composition-feature') + t('attach-run-to-recording'), null),
      sizes('R2.1', 'Author one repair unit', 'local-a806c8b8-d786-4c41-bdc0-0cd82c6215ce', 1811351, 1811351, false),
      sizes('R2.5', 'Record, review and approve a successor revision', 'record-flight-plan, review-flight-plan, approve-flight-plan', e('record-flight-plan') + e('review-flight-plan') + e('approve-flight-plan'), t('record-flight-plan') + t('review-flight-plan') + t('approve-flight-plan'), true),
      sizes('R3', 'Install one repaired unit: compile, three applies, two readbacks, six attaches', 'compile-capability-dsl, apply-declared-change; proof run unmeasured for eight components', install.expectedMs, install.conservativeMs, true),
      sizes('R4', 'Shared-contract parity', 'registered suite 342,079 ms and 459,365 ms in the sibling flight working logs only; live observation none', null, null, null),
      sizes('R5', 'Estate authoring and reuse through OV3: two runs with attaches', 'request-capability-from-objective-v3', e('request-capability-from-objective-v3', 2) + e('attach-run-to-recording', 2), t('request-capability-from-objective-v3', 2) + t('attach-run-to-recording', 2), true),
    ],
  },
  evidenceIndex: [
    ...rev2.evidenceIndex,
    { id: 'T1', kind: 'timing-basis', runIds: Object.values(basis.queryRuns) },
    { id: 'T2', kind: 'client-fixed-cost-and-read-groups', runIds: Object.values(cycle.queryRuns) },
    { id: 'T3', kind: 'planning-local-evidence', runIds: ['local-7f391ada-92dd-4fcd-98cb-956824b9fa17', 'local-7870ddfd-a5c2-47b5-8705-015007957fc8'] },
    { id: 'T4', kind: 'frontier-step-windows', runIds: ['d9221255-d762-5a33-a2d1-aa00c50d1733'] },
  ],
  liveCase: { ...rev2.liveCase, appliesTo: 'R5' },
};

const CONTROL = 'Execute exactly the listed estate calls and local command; record actual start, end, elapsed time and run identities; land the actual result; one flight clock, fixed completion SLO.';
const evidenceIds = { 'pin-plan-and-reference': ['E1', 'E3', 'E4', 'T1', 'T2', 'T3'], 'read-and-compare-targets': ['E2', 'T1', 'T2'], 'retain-and-land': ['E8', 'T1', 'T2'] };
const stepRows = steps.map((s, i) => ({
  stepId: s.stepId, dependsOn: i ? [steps[i - 1].stepId] : [], executor: 'frontier',
  localWorkDirectory: `flight-work/${FLIGHT}/work/${s.stepId}/`,
  slo: { expectedMs: s.expectedMs, targetMs: s.targetMs, cumulativeTargetMs: s.cumulativeTargetMs },
  estateCalls: Object.fromEntries(s.lines.filter((l) => l.capabilityId).map((l) => [l.capabilityId, l.count])),
  instructionsMarkdown: section(s.stepId), control: CONTROL, evidenceIds: evidenceIds[s.stepId],
}));

const objective = 'Mission: use the established consumer authoring foundation as the DR path to author and deterministically plan repairs to the estate authoring capabilities, execute those repairs through existing governed estate mechanisms, prove shared-contract parity and primary estate reuse, and land complete evidence with the consumer product foundation unchanged. This revision plans the first flight of that mission only: pin the plan, the consumer reference and the nine estate target declarations under one recording inside the ten-minute SLO, with every planned duration linked to retained identity-database evidence, and land the measured result and the remaining mission. No repair is made by this flight.';
const stepsJson = JSON.stringify([header, ...stepRows]);
console.log(JSON.stringify({ objective, stepsJson, planDigest: sha(`${objective}\0${stepsJson}`), briefDigest: header.executionBriefDigest, bytes: stepsJson.length, fixedCostPerFlight: fixed, install, remaining: header.remainingMission.items.map((x) => [x.id, x.expectedMs, x.conservativeMs]) }));
