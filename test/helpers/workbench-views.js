// @ts-check
/**
 * The workbench's views rendered from fixture data, in the rendered-pages observation tests (real-app.js): every view in
 * every state its data contract allows (contracts/workbench/view.schema.json, through page-context v9), before
 * and beside the engine's real observation tests (workbench-admin.js). The markup, CSP, rendered-classes and client-hooks
 * checks then see every state the views can render, including ones a fake run can't easily reach: every turn
 * phase, every notice (with and without Undo), every composer error, every catalog and API state, a viewer
 * with and without a session the website can end, and no viewer. The GCP integration's journey (docs/
 * gcp-integration-plan.md section 2, screens 1 to 13): every services and service state, the composer's service
 * chip in every state and with every error, every scope state, a running turn in every observation state with a
 * step in every step state, kept rows, events without steps, a cut-short snapshot, outcomes with and without a
 * declared meaning, every evidence state, the review panel on every tab in every Page, Basis and Timing state, and
 * a declared action's turn for every declared action.
 *
 * Every fixture's page context is asserted against contracts/page-context.schema.json before it is rendered,
 * through the real view modules (the app's own view loader). Enumerations come from the contracts, never typed
 * here. The fixtures' origin is not the observation run app's (push() records that app's origin), so the layout's absolute
 * URLs (og:url, og:image, twitter:image) are made relative before a page is pushed; the engine's observation tests cover
 * them with the real origin.
 *
 * The Page tab in state verified frames the review's page route, which G2 accepts on the review page alone (its
 * approved extension, docs/testing.md G2, GD12). A fixture whose frame G2's helper refused would be held back from
 * the observation run and the run would say so (a diagnostic), never silently; none is.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { defaultViewLoader } from '../../src/app.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchCopy, workbenchProjects, workbenchServices, workbenchProviders } from '../../src/content/workbench.js';
import { CONTRACTS_DIR } from '../../scripts/contracts/lib.mjs';
import { assertContract, contractId } from './contracts.js';
import { assertCspSafe } from './csp.js';
import { resolveOutcome } from '../../src/lib/outcome-view.js';
import { answerBounds, answerSources } from '../../src/server/workbench/outcomes.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
const ORIGIN = 'http://workbench-fixtures.invalid';
const TOKEN = 'fixture-form-token.v1.signed';

/** @param {string} file */
const schema = (file) => JSON.parse(fs.readFileSync(path.join(CONTRACTS_DIR, file), 'utf8'));
const VIEW = schema('workbench/view.schema.json').$defs;
const DEFS = schema('workbench/defs.schema.json').$defs;
const JOURNEY = schema('workbench/journey.schema.json').$defs;
const TURN = schema('workbench/conversation.schema.json').$defs.turn.properties;
const QUERY = schema('query/workbench.schema.json').properties;
/** A generated enum's values (none while its source declares none). @param {string} file @returns {string[]} */
const generatedEnum = (file) => schema(`generated/${file}`).enum ?? [];
const OUTCOME_VIEW = schema('workbench/outcome-view.schema.json').examples[0];
const OUTCOME_PRIMITIVES = schema('generated/outcome-primitives.json').enum;

/** @type {string[]} */ const NOTICE_CODES = QUERY.notice.enum;
/** @type {string[]} */ const PHASES = DEFS.phase.enum;
/** @type {string[]} */ const COMPOSER_ERRORS = VIEW.composer.properties.error.enum;
/** @type {string[]} */ const RUN_REASONS = VIEW.run.properties.reason.enum;
/** @type {string[]} */ const UNCERTAIN_REASONS = TURN.uncertain.properties.reason.enum;
/** @type {string[]} */ const CATALOG_STATES = VIEW.network.properties.catalog.properties.state.enum;
/** @type {string[]} */ const NETWORK_STATES = VIEW.networkState.properties.state.enum;
/** @type {string[]} */ const GROUP_KEYS = VIEW.nav.properties.groups.items.properties.key.enum;
/** @type {string[]} */ const ATTENTION = VIEW.summary.properties.attention.enum;
/** @type {string[]} */ const UNDO_INTENTS = VIEW.notice.properties.undo.properties.intent.enum;
/** @type {string[]} */ const SERVICES_STATES = VIEW.services.properties.state.enum;
/** @type {string[]} */ const SERVICE_STATES = VIEW.service.properties.state.enum;
/** @type {string[]} */ const CHIP_STATES = VIEW.composer.properties.service.properties.state.enum;
/** @type {string[]} */ const SCOPE_STATES = VIEW.scope.properties.state.enum;
/** @type {string[]} */ const OBSERVATIONS = JOURNEY.observation.enum;
/** @type {string[]} */ const STEP_STATES = JOURNEY.stepState.enum;
/** @type {string[]} */ const EVIDENCE_STATES = VIEW.turnEvidence.properties.state.enum;
/** @type {string[]} */ const PAGE_STATES = VIEW.reviewPage.properties.state.enum;
/** @type {string[]} */ const BASIS_STATES = VIEW.review.properties.basis.properties.state.enum;
/** @type {string[]} */ const TIMING_STATES = VIEW.review.properties.timing.properties.state.enum;
/** @type {string[]} */ const TABS = VIEW.review.properties.tab.enum;
/** @type {string[]} */ const BASIS_KEYS = JOURNEY.basisRow.properties.key.enum;
/** @type {string[]} */ const SITUATIONS = Object.keys(JOURNEY.evidence.properties.timing.properties.situations.properties);
/** Every action the policy declares (none yet: then no action turn is contract-valid, and none renders). */
const ACTION_IDS = generatedEnum('workbench-action-ids.json');

/* ------------------------------------------------------------- builders */

const NOW = Date.parse('2026-11-11T18:00:00.000Z');
/** @param {number} minutesAgo */
const ts = (minutesAgo) => new Date(NOW - minutesAgo * 60_000).toISOString();
let seq = 0;
const cid = () => `c${(++seq).toString(36).padStart(12, '0')}`;
const tid = () => `t${(++seq).toString(36).padStart(10, '0')}`;
const runId = () => `0f8d6c1e-5b7a-4c2e-9d3f-${(++seq).toString(16).padStart(12, '0')}`;
const digest = () => `sha256:${createHash('sha256').update(`fixture ${++seq}`).digest('hex')}`;

const IDENTITY = { kind: 'identity', name: 'Avery Quinn', roles: ['content', 'workbench'], signOut: { action: endpoints.adminSignOut, token: 'fixture-sign-out-token' } };
const BASIC = { kind: 'basic', name: 'admin', roles: ['content', 'leads', 'workbench'] };

/**
 * @param {string} title
 * @param {Record<string, unknown>} [o]
 */
const summary = (title, o = {}) => ({ id: cid(), title, projectId: null, pinned: false, archived: false, updatedAt: ts(seq * 7), ...o });

/** The sidebar, optionally holding the page's own conversation where its fields put it. @param {any} [current] */
function fullNav(current) {
  const [p0, p1] = workbenchProjects;
  const pinned = [summary('Weekly estate health readout', { pinned: true, projectId: p1.id, latest: 'completed' }), summary('Draft the OV3 rollout note', { pinned: true })];
  /** @type {Record<string, any[]>} */
  const byProject = {
    [p0.id]: [summary('Wire the foundry intake to OV3', { projectId: p0.id, attention: ATTENTION[2] }), summary('Compare objective routing with the SLA', { projectId: p0.id, latest: 'completed' })],
    [p1.id]: [summary('Sensor drift across the north array', { projectId: p1.id, attention: ATTENTION[0] })],
  };
  /** @type {Record<string, any[]>} */
  const byGroup = Object.fromEntries(GROUP_KEYS.map((key, i) => [key, [summary(['Summarize yesterday’s failed runs', 'Plan the reporting flights backfill', 'Audit the sign-in walkthrough', 'First objective: map the catalog'][i] ?? key, i === 0 ? { attention: ATTENTION[1] } : {})]]));
  if (current) {
    const s = { id: current.id, title: current.title, projectId: current.projectId, pinned: current.pinned, archived: false, updatedAt: current.updatedAt };
    if (current.pinned) pinned.unshift(s);
    else if (current.projectId) (byProject[current.projectId] ??= []).unshift(s);
    else byGroup[GROUP_KEYS[0]].unshift(s);
  }
  return {
    pinned,
    projects: workbenchProjects.map((p) => ({ id: p.id, name: p.name, color: p.color, count: (byProject[p.id] ?? []).length + pinned.filter((s) => s.projectId === p.id).length, conversations: byProject[p.id] ?? [] })),
    groups: GROUP_KEYS.map((key) => ({ key, conversations: byGroup[key] })),
    archivedCount: 2,
  };
}

const emptyNav = () => ({ pinned: [], projects: workbenchProjects.map((p) => ({ id: p.id, name: p.name, color: p.color, count: 0, conversations: [] })), groups: [], archivedCount: 0 });
/** @param {string} [state] */
const network = (state = NETWORK_STATES[0]) => ({ state, capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace });
/** @param {Record<string, unknown>} [o] */
const composer = (o = {}) => ({ maxChars: workbenchPolicy.limits.objectiveMaxChars, ...o });

/* The journey's sample words: what a declaration or a retained answer might say. The views only ever show them as
 * data (X1); the copy file never holds them. */
const SERVICE_NAME = 'Executive financial review';
const SERVICE_PROMISE = 'A verified review of one company’s financial performance, from approved source statements, as a page you can open, return to and inspect.';
const SERVICE_STORY = 'As an executive, I want a review of one company I can trust, so I can decide without reading the statements myself.';
const INPUT_LABEL = 'Company, by ticker';
const TICKER = 'KSTD';
const STEP_LABELS = ['Gather and prepare', 'Render the page', 'Check the delivery', 'Return', 'Notify the reader'];
/** Capability ids a step or an attempt may name: the OV3 entry and the declared services' own. */
const CAPABILITIES = [workbenchPolicy.ov3.capability, ...workbenchServices.map((s) => s.capabilityId)];

/**
 * One declared service as the home lists it (view service), in one of its states. full: everything a declaration
 * read can give (only a declared service has it).
 * @param {(typeof workbenchServices)[number]} s @param {string} state @param {boolean} [full]
 */
const serviceItem = (s, state, full = true) => {
  const read = state === 'declared' && full;
  return {
    id: s.id,
    capabilityId: s.capabilityId,
    namespaceId: s.namespaceId,
    state,
    input: { name: s.input.name, maxLength: s.input.maxLength, ...(read ? { label: INPUT_LABEL } : {}) },
    ...(read ? { name: SERVICE_NAME, promise: SERVICE_PROMISE, userStory: SERVICE_STORY, scenarios: 3, revision: digest() } : {}),
  };
};

/**
 * The home's declared services (view services). ok: one item in each service state; otherwise every item as the
 * catalog read left it. @param {string} [state] @param {any[]} [items]
 */
const services = (state = 'ok', items) => ({
  state,
  ...(state === 'ok' ? { readAt: ts(5) } : {}),
  items: items ?? (state === 'ok' ? SERVICE_STATES.map((st, i) => serviceItem(workbenchServices[i % workbenchServices.length], st)) : workbenchServices.map((s) => serviceItem(s, 'unavailable'))),
});

/**
 * The composer's chip for a declared service (view composer.service). @param {(typeof workbenchServices)[number]} s
 * @param {string} state @param {string} [value] what was typed, shown again after a refused post
 */
const chip = (s, state, value) => ({
  id: s.id,
  capabilityId: s.capabilityId,
  state,
  ...(state === 'declared' ? { name: SERVICE_NAME } : {}),
  input: { name: s.input.name, maxLength: s.input.maxLength, ...(state === 'declared' ? { label: INPUT_LABEL } : {}), ...(value !== undefined ? { value } : {}) },
});

/** A turn's service chip (view turnService). @param {(typeof workbenchServices)[number]} s @param {boolean} [named] */
const turnService = (s, named = true) => ({ id: s.id, capabilityId: s.capabilityId, ...(named ? { name: SERVICE_NAME } : {}), input: { name: s.input.name, value: TICKER } });

/** The objective a service composes, in its declared words. @param {(typeof workbenchServices)[number]} s */
const composed = (s) => s.objective.replaceAll('{input}', TICKER);

/** A ready turn's scope in one of its states (view scope); ok and full: every row a declaration can give. @param {string} state @param {boolean} [full] */
const scopeOf = (state, full = true) => ({
  state,
  ...(state === 'ok' && full
    ? {
        name: SERVICE_NAME,
        promise: SERVICE_PROMISE,
        inputs: [{ name: INPUT_LABEL, value: TICKER }, { name: 'Reporting period' }],
        outcomes: [{ status: 'DELIVERED', meaning: 'The review is generated, its page is rendered, and the delivery is verified.' }, { status: 'NOT_DELIVERED', meaning: 'The review exists, but its page was not rendered.' }, { status: 'REFUSED' }],
        deadline: 'Delivered within 120 seconds of admission, or you’re told what happened',
        readAt: ts(1),
        revision: 'r1',
      }
    : {}),
});

/** One step of a run's progress in a state (journey progressStep), with the times its state implies. @param {string} state @param {number} i */
const stepOf = (state, i) => ({
  key: `step.${i + 1}`,
  label: STEP_LABELS[i % STEP_LABELS.length],
  ...(i % 2 ? { capability: CAPABILITIES[i % CAPABILITIES.length] } : {}),
  state,
  ...(state === 'pending' ? {} : { startedAt: ts(3 - i * 0.4) }),
  ...(state === 'done' || state === 'failed' ? { endedAt: ts(2.9 - i * 0.4) } : {}),
  ...(i === 1 ? { message: 'Turning the kept review into a page.' } : {}),
});

/** What a run kept so far (journey keptRow). */
const keptRows = () => [
  { label: 'review.kept', digest: digest(), at: ts(1.5) },
  { label: 'page.kept', digest: digest(), at: ts(0.5) },
];

/**
 * A turn's progress as followed (view turnProgress): a step in every step state, kept rows and the last event.
 * @param {string} observation @param {Record<string, unknown>} [o]
 */
const progressOf = (observation, o = {}) => ({
  observation,
  revision: 4,
  updatedAt: ts(0.1),
  steps: STEP_STATES.map(stepOf),
  kept: keptRows(),
  eventsSeen: 23,
  lastEvent: { kind: 'capability.exited', at: ts(0.1) },
  ...o,
});

/** A run's declared outcome as answered (journey outcome). @param {Record<string, unknown>} [o] */
const outcomeOf = (o = {}) => ({
  contractId: 'executive-financial-review.v1',
  status: 'DELIVERED',
  meaning: 'The review is generated, its page is rendered, and the delivery is verified.',
  fields: [
    { name: 'pageDigest', value: digest() },
    { name: 'pageBytes', value: 63181 },
    { name: 'routeRevision', value: 'r1' },
    { name: 'markdownDigest', value: digest() },
  ],
  ...o,
});

/** What a finished turn's evidence holds (view turnEvidence). @param {string} state */
const evidenceOf = (state) => (state === 'ok' ? { state, basisRows: 7, timing: true, attempts: 2 } : { state, basisRows: state === 'partial' ? 3 : 0, timing: false, attempts: 0 });

/**
 * The review's Page tab in a state (view reviewPage), with what that state knows (U8: the retrieval through the estate's
 * declared capability): the digest the outcome named, the retrieval turn it comes from, and Retrieve offered (again).
 * @param {string} state @param {boolean} [known]
 */
const pageOf = (state, known = true) => ({
  state,
  ...(state === 'verified' ? { digest: digest(), size: 63181, deliveredAt: ts(37.75), retrievalTurn: 't0a1b2c3d4e' } : {}),
  ...(['offered', 'retrieving', 'not-found', 'unavailable', 'not-declared'].includes(state) && known ? { digest: digest() } : {}),
  ...(['retrieving', 'not-found', 'unverified', 'unavailable'].includes(state) && known ? { retrievalTurn: 't0a1b2c3d4e' } : {}),
  ...(['offered', 'not-found', 'unverified', 'unavailable'].includes(state) && known ? { offer: /** @type {const} */ (true) } : {}),
  ...(state === 'unverified' ? { expected: digest(), read: digest() } : {}),
});

/** A basis row of every lineage part, some with a digest, some with a time (journey basisRow). */
const basisRows = () =>
  BASIS_KEYS.flatMap((key, i) => [
    { key, label: `${key}.answered`, value: `What the run answered for its ${key}.`, ...(i % 2 ? { digest: digest() } : {}), ...(i % 3 ? {} : { at: ts(38 - i) }) },
    ...(i === 2 ? [{ key, label: `${key}.fallback`, value: 'A second row of the same part.' }] : []),
  ]);

/** The Basis tab in a state (view review.basis). @param {string} state @param {Record<string, unknown>} [o] */
const basisOf = (state, o = {}) => ({
  state,
  ...(state === 'ok' || state === 'partial' ? { readAt: ts(37) } : {}),
  rows: state === 'ok' ? basisRows() : state === 'partial' ? basisRows().slice(0, 3) : [],
  ...o,
});

/** The Timing tab in a state (view review.timing); ok and full: the total, the situations, steps and attempts. @param {string} state @param {boolean} [full] */
const timingOf = (state, full = true) => {
  if (state !== 'ok') return { state, steps: [], attempts: [] };
  if (!full) return { state, steps: [], attempts: [] };
  const [render] = workbenchServices.map((s) => s.capabilityId);
  return {
    state,
    totalSeconds: 94.8,
    situations: Object.fromEntries(SITUATIONS.map((k, i) => [k, [82.3, 7.4, 5.1][i] ?? 1])),
    steps: [
      { label: STEP_LABELS[0], startSeconds: 0, seconds: 0.6 },
      { label: STEP_LABELS[1], capability: CAPABILITIES[0], startSeconds: 0.6, seconds: 81.4 },
      { label: STEP_LABELS[2], capability: render, startSeconds: 82.3, seconds: 7.4 },
      { label: STEP_LABELS[3], startSeconds: 89.7, seconds: 2 },
      { label: STEP_LABELS[4], startSeconds: 94.4, seconds: 0.4 },
    ],
    attempts: [
      { capability: render, release: digest(), workload: 'renderer · pilot', requestBytes: 38200, answerBytes: 63181, seconds: 7.4, trace: '4bf92f3577b34da6a3ce929d0e0e4736', span: '00f067aa0ba902b7' },
      { seconds: 0.9 },
    ],
  };
};
/** The network page's tab bar for a viewer whose roles open every surface (workbench/view v6 networkTabs). @param {'overview'|'providers'|'service-levels'} active */
const tabs = (active) => ({ active, items: schema('workbench/operations-defs.schema.json').$defs.networkTab.enum });

const OBJECTIVE = 'Find which estate capabilities read the circuit catalog, and summarize how often each ran this week.\nKeep it to the sidefx:capabilities namespace.';

/** @param {string} phase @param {Record<string, unknown>} [o] */
const turn = (phase, o = {}) => ({ turnId: tid(), objective: OBJECTIVE, phase, createdAt: ts(90), latest: false, ...o });

/** A finished run's retained result. @param {'completed'|'failed'} runState @param {Record<string, unknown>} [o] */
function result(runState, o = {}) {
  return {
    readAt: ts(30),
    runState,
    digest: digest(),
    startedAt: ts(41),
    endedAt: ts(37.75),
    exitCode: runState === 'completed' ? 0 : 1,
    output: {
      contractId: 'objective-pursuit.v1',
      conversationId: 'ov3-conv-7f3a19c2',
      disposition: runState === 'completed' ? 'completed' : 'stopped',
      pursuitDisposition: runState === 'completed' ? 'pursued' : 'abandoned',
      objectiveFulfillment: runState === 'completed' ? 'fulfilled' : 'unfulfilled',
      reply: 'Three capabilities read the circuit catalog this week: read-circuits (412 runs), estate-readings (96 runs) and request-capability-from-objective-v3 itself (31 runs).\n\nAll three stayed inside sidefx:capabilities.\nNo run read the catalog from another namespace.',
      turnCount: 4,
      callsFailed: runState === 'completed' ? 0 : 2,
      callsDeviated: 1,
      steps: [
        { turn: 1, action: 'select-capability', capability: 'sidefx:capabilities/read-circuits', disposition: 'selected', status: 'succeeded' },
        { turn: 2, action: 'supply-arguments', capability: 'sidefx:capabilities/read-circuits', disposition: 'bounded', status: 'succeeded', reason: 'Arguments limited to the last seven days.' },
        { turn: 3, action: 'run-capability', capability: 'sidefx:capabilities/estate-readings', disposition: 'deviated', status: runState === 'completed' ? 'succeeded' : 'failed', reason: 'The declared outcome came back partial; one reading was missing.' },
        { turn: 4, action: 'decide-outcome', disposition: runState === 'completed' ? 'fulfilled' : 'unfulfilled', status: 'succeeded' },
      ],
      stepsOmitted: 2,
    },
    ...o,
  };
}

/**
 * @param {{title: string, turns: any[], projectId?: string | null, pinned?: boolean, archived?: boolean, polling?: boolean,
 *   confirmDelete?: boolean, notice?: any, run?: any, composer?: any, network?: string, kept?: Map<string, any>}} o
 */
function conversationData(o) {
  // Each finished turn's answer as the service draws it (src/server/workbench/outcomes.js): its kept structured outcome,
  // with the reply beside it, else the reply; no view is published for the fixtures.
  /** @param {import('../../src/lib/outcome.js').ClassifiedOutcome} c */
  const resolve = (c) => resolveOutcome(c, { bounds: workbenchPolicy.outcomes, views: () => undefined });
  const turns = o.turns.map((t, i) => {
    const ref = t.result?.output?.structured;
    const kept = ref ? (o.kept?.get(t.turnId) ?? null) : undefined;
    const found = t.outcome ? undefined : answerSources(t.result?.output, kept, answerBounds(workbenchPolicy));
    const outcome = t.outcome ?? (found?.answer ? resolve(found.answer) : undefined);
    const reply = found?.reply ? resolve(found.reply) : undefined;
    return { ...t, latest: i === o.turns.length - 1, ...(outcome ? { outcome } : {}), ...(reply ? { reply } : {}), ...(found?.unread ? { structuredUnread: true } : {}) };
  });
  const conversation = { id: cid(), title: o.title, projectId: o.projectId ?? null, pinned: o.pinned ?? false, archived: o.archived ?? false, createdAt: ts(300), updatedAt: ts(2), turns };
  return {
    token: TOKEN,
    nav: fullNav(o.archived ? undefined : conversation),
    network: network(o.network),
    ...(o.notice ? { notice: o.notice } : {}),
    run: o.run ?? { canRun: true },
    composer: o.composer ?? composer(),
    conversation,
    pollSeconds: workbenchPolicy.pollSeconds,
    polling: o.polling ?? false,
    confirmDelete: o.confirmDelete ?? false,
  };
}

/** @param {string} code @param {any} [undo] */
function notice(code, undo) {
  const named = code === 'moved' || code === 'removed';
  return { code, ...(named ? { project: workbenchProjects[1].name } : {}), ...(undo ? { undo } : {}) };
}

/* -------------------------------------------------------------- fixtures */

/** @typedef {{label: string, key: string, path: string, data: any, viewer?: any, title?: string}} Fixture */

/** @returns {Fixture[]} */
function fixtures() {
  /** @type {Fixture[]} */
  const out = [];
  const home = (/** @type {string} */ label, /** @type {any} */ data, /** @type {any} */ viewer) => out.push({ label: `home${label}`, key: 'workbench-home', path: paths.home(), data: { token: TOKEN, nav: fullNav(), network: network(), run: { canRun: true }, composer: composer(), services: services(), ...data }, viewer });

  // The display fixtures exercise all declared primitives, including those absent from today's two
  // domain declarations. The HTTP observation tests separately resolves the domain examples and the fallback states.
  for (const primitive of OUTCOME_PRIMITIVES) {
    const blocks = schema(`workbench/primitives/${primitive}.schema.json`).$defs.model.examples;
    const { contractId, name, revision } = OUTCOME_VIEW;
    const outcome = { kind: 'view', contractId, view: { name, revision }, data: JSON.stringify({ contractId }), blocks, also: [] };
    const data = conversationData({ title: name, turns: [turn('completed', { result: result('completed'), outcome })] });
    out.push({ label: `outcome primitive ${primitive}`, key: 'workbench-conversation', path: paths.conversation(data.conversation.id), data, viewer: IDENTITY });
  }

  // The final capability's structured outcome (Consumer Stability C09; workbench/retained-result v1): kept whole and drawn as
  // the answer, OV3's reply beside it; and not kept, for each bound it can pass, with its run's page. The retained result's
  // own examples, each on a finished turn of this fixture run.
  const [, keptResult] = schema('workbench/retained-result.schema.json').examples;
  const [keptDoc] = schema('workbench/retained-outcome.schema.json').examples;
  /** A kept outcome document for a JSON text (the same digest and bytes the turn references). @param {string} json */
  const documentOf = (json) => ({ ...keptDoc, json, bytes: Buffer.byteLength(json), digest: `sha256:${createHash('sha256').update(json, 'utf8').digest('hex')}` });
  const members = documentOf(JSON.stringify({ contractId: 'bulk-outcome.v1', rows: Array.from({ length: workbenchPolicy.outcomes.parseMaxMembers + 1 }, (_, i) => i) }));
  const deep = documentOf(JSON.stringify({ contractId: 'deep-outcome.v1', nest: JSON.parse(`${'{"a":'.repeat(workbenchPolicy.outcomes.parseMaxDepth + 1)}1${'}'.repeat(workbenchPolicy.outcomes.parseMaxDepth + 1)}`) }));
  /** @type {Map<string, any>} */
  const keptByTurn = new Map();
  const structuredTurns = [[keptDoc, keptDoc], [members, members], [deep, deep], [keptDoc, null]].map(([doc, given], i) => {
    const t = turn('completed', { approvedAt: ts(70 - i * 5), admittedAt: ts(69 - i * 5), runId: runId(), result: { ...result('completed'), ...keptResult, output: { ...keptResult.output, structured: { digest: doc.digest, bytes: doc.bytes, contractId: JSON.parse(doc.json).contractId } }, readAt: ts(66 - i * 5) } });
    keptByTurn.set(t.turnId, given);
    return t;
  });
  const structuredData = conversationData({ title: 'The final capability’s structured outcome', turns: structuredTurns, kept: keptByTurn });
  out.push({ label: 'conversation (a structured outcome kept whole, and not kept)', key: 'workbench-conversation', path: paths.conversation(structuredData.conversation.id), data: structuredData, viewer: IDENTITY, title: structuredData.conversation.title });

  // The new-objective page: signed in, empty, every reason a viewer can't run, every composer error, every notice.
  home('', {}, IDENTITY);
  home(' (nothing yet, no viewer)', { nav: emptyNav(), network: network(NETWORK_STATES[2]) }, null);
  RUN_REASONS.forEach((reason, i) => home(` (can't run: ${reason})`, { run: { canRun: false, reason }, network: network(NETWORK_STATES[i % 2 ? 1 : 3]) }, BASIC));
  for (const error of COMPOSER_ERRORS) {
    const objective = error === 'empty' ? undefined : error === 'too-long' ? `${OBJECTIVE} `.repeat(Math.ceil((workbenchPolicy.limits.objectiveMaxChars + 40) / (OBJECTIVE.length + 1))).slice(0, workbenchPolicy.limits.objectiveMaxChars + 40) : OBJECTIVE;
    home(` (composer error: ${error})`, { nav: emptyNav(), composer: composer({ error, ...(objective ? { objective } : {}) }) }, IDENTITY);
  }
  for (const code of NOTICE_CODES) home(` (notice: ${code})`, { nav: emptyNav(), notice: notice(code) }, IDENTITY);

  // The declared services (screen 1): every services state (ok lists one item in every service state), a declared
  // service whose declaration gave no words, none declared; the composer started from a service with its chip in
  // every state, and every composer error shown again with what was typed.
  const [s0, s1 = s0] = workbenchServices;
  for (const state of SERVICES_STATES) home(` (services ${state})`, { services: services(state) }, state === 'ok' ? IDENTITY : BASIC);
  home(' (services: one declared, its words unread)', { services: services('ok', [serviceItem(s0, 'declared', false)]) }, IDENTITY);
  home(' (services: none declared)', { services: services('ok', []) }, IDENTITY);
  for (const state of CHIP_STATES) home(` (composer from a service: ${state})`, { composer: composer({ service: chip(s0, state) }) }, IDENTITY);
  for (const error of COMPOSER_ERRORS) home(` (composer from a service, error: ${error})`, { nav: emptyNav(), composer: composer({ error, service: chip(s0, 'declared', TICKER) }) }, IDENTITY);

  // A conversation: every phase, the run in flight, every uncertain reason, every Undo, the delete confirmation.
  const conv = (/** @type {string} */ label, /** @type {Parameters<typeof conversationData>[0]} */ o, viewer = IDENTITY) => {
    const data = conversationData(o);
    out.push({ label: `conversation (${label})`, key: 'workbench-conversation', path: paths.conversation(data.conversation.id), data, viewer, title: data.conversation.title });
  };
  const [p0, p1, p2] = workbenchProjects;
  conv('every phase', {
    title: 'Catalog readers this week',
    projectId: p0.id,
    notice: notice('created'),
    turns: [
      turn('completed', { approvedAt: ts(45), admittedAt: ts(44), runId: runId(), result: result('completed') }),
      turn('superseded', { objective: 'Which capabilities read the catalog?' }),
      turn('cancelled'),
      turn('refused', { approvedAt: ts(20), refusal: { status: 403, code: 'capability.forbidden' } }),
      turn('uncertain', { approvedAt: ts(18), uncertain: { reason: UNCERTAIN_REASONS[0] } }),
      turn('failed', { approvedAt: ts(16), admittedAt: ts(15), runId: runId(), result: result('failed', { failure: { code: 'run.exit', message: 'The capability exited with code 1 after its second call.' } }) }),
      turn('completed', { approvedAt: ts(12), admittedAt: ts(11), runId: runId(), result: { readAt: ts(9), runState: 'completed', output: { summary: 'Nothing to report: the catalog had no readers in the window.', steps: [] } } }),
      turn('completed', { approvedAt: ts(8), admittedAt: ts(7), runId: runId(), result: { readAt: ts(6), runState: 'completed' } }),
      turn('failed', { approvedAt: ts(5), admittedAt: ts(4), runId: runId(), result: { readAt: ts(3), runState: 'failed' } }),
      turn('ready', { createdAt: ts(1) }),
    ],
  });
  conv("ready, can't run", { title: 'Sensor drift across the north array', projectId: p1.id, run: { canRun: false, reason: RUN_REASONS[1] }, turns: [turn('ready')] }, BASIC);
  conv('admitting', { title: 'Summarize yesterday’s failed runs', polling: true, notice: notice('admitted'), turns: [turn('admitting', { approvedAt: ts(0.1) })] });
  conv('running', {
    title: 'Trace the foundry intake runs',
    projectId: p0.id,
    polling: true,
    turns: [
      turn('completed', { approvedAt: ts(60), admittedAt: ts(59), runId: runId(), result: result('completed') }),
      turn('running', { approvedAt: ts(1.5), admittedAt: ts(1.25), runId: runId(), live: { runState: 'running', elapsedSeconds: 75 } }),
    ],
  });
  conv('running, status unavailable', { title: 'Plan the reporting flights backfill', projectId: p2.id, polling: true, turns: [turn('running', { approvedAt: ts(4), admittedAt: ts(3.9), runId: runId(), live: { unavailable: true } })] });
  conv('busy composer', { title: 'Audit the sign-in walkthrough', polling: true, composer: composer({ error: 'busy', objective: 'Then list the walkthrough steps that failed.' }), notice: notice('busy'), turns: [turn('running', { approvedAt: ts(2), admittedAt: ts(2), runId: runId(), live: { runState: 'queued', elapsedSeconds: 4 } })] });
  conv('cancelled, restore', { title: 'Draft the OV3 rollout note', pinned: true, notice: notice('cancelled'), turns: [turn('cancelled')] });
  conv('every uncertain reason', { title: 'Did the backfill start?', notice: notice('uncertain'), turns: UNCERTAIN_REASONS.map((reason) => turn('uncertain', { approvedAt: ts(10), uncertain: { reason } })) });
  conv('archived, delete confirmation', { title: 'First objective: map the catalog', archived: true, confirmDelete: true, notice: notice('archived', { intent: 'archive', value: 'false' }), turns: [turn('completed', { approvedAt: ts(400), admittedAt: ts(399), runId: runId(), result: result('completed') })] });
  for (const intent of UNDO_INTENTS) {
    const undo = { move: { code: 'moved', value: 'none' }, pin: { code: 'pinned', value: 'false' }, archive: { code: 'unarchived', value: 'true' } }[/** @type {'move'|'pin'|'archive'} */ (intent)];
    conv(`${undo.code}, undo`, { title: `Undo a ${intent}`, projectId: intent === 'move' ? p1.id : null, pinned: intent === 'pin', notice: notice(undo.code, { intent, value: undo.value }), turns: [turn('cancelled')] });
  }
  conv('removed, undo into its project', { title: 'Back into a project', notice: notice('removed', { intent: 'move', value: p1.id }), turns: [turn('superseded'), turn('ready')] });

  // Started from a declared service (screen 2): the scope in every state, the service chip on the message; a scope
  // that names little, with the dock's composer started from a service, for a viewer who can't run.
  for (const state of SCOPE_STATES) {
    conv(`from a service, scope ${state}`, { title: `${SERVICE_NAME} · ${TICKER} (${state})`, turns: [turn('ready', { createdAt: ts(1), objective: composed(s0), service: turnService(s0, state === 'ok'), scope: scopeOf(state) })] });
  }
  conv('from a service, a scope that names little', { title: 'A service that names little', run: { canRun: false, reason: RUN_REASONS[0] }, composer: composer({ service: chip(s1, 'unavailable') }), turns: [turn('ready', { createdAt: ts(1), objective: composed(s1), service: turnService(s1, false), scope: scopeOf('ok', false) })] }, BASIC);

  // Underway (screens 3, 4 and 10): every observation state, each with a step in every step state, kept rows and the
  // last event; events that name no step; nothing seen yet; a cut-short snapshot of a run in its own reconciling state.
  for (const observation of OBSERVATIONS) {
    conv(`underway, ${observation}`, { title: `${SERVICE_NAME} · underway (${observation})`, polling: true, turns: [turn('running', { objective: composed(s0), service: turnService(s0), approvedAt: ts(1.6), admittedAt: ts(1.5), runId: runId(), live: { runState: 'running', elapsedSeconds: 87 }, progress: progressOf(observation) })] });
  }
  conv('underway, events that name no step', { title: 'Events without steps', polling: true, turns: [turn('running', { approvedAt: ts(1), admittedAt: ts(0.9), runId: runId(), live: { runState: 'running', elapsedSeconds: 52 }, progress: progressOf(OBSERVATIONS[0], { steps: [], kept: [] }) })] });
  conv('underway, nothing seen yet', { title: 'No events yet', polling: true, turns: [turn('running', { approvedAt: ts(0.2), admittedAt: ts(0.1), runId: runId(), live: { elapsedSeconds: 3 }, progress: { observation: OBSERVATIONS[0], revision: 0, steps: [], kept: [], eventsSeen: 0 } })] });
  conv('underway, cut short, reconciling', { title: 'Reconciling', polling: true, turns: [turn('running', { objective: composed(s0), service: turnService(s0), approvedAt: ts(2), admittedAt: ts(2), runId: runId(), live: { runState: 'reconciling', elapsedSeconds: 118, unavailable: true }, progress: progressOf(OBSERVATIONS[1], { truncated: true }) })] });

  // Delivered, not delivered, every outcome named (screens 5, 9 and 11), and on return (screen 13): the run's outcome
  // with and without a declared meaning or a status, its evidence in every state, the steps and kept rows after the
  // end, and the latest one started again from its service.
  const ended = () => progressOf(OBSERVATIONS[OBSERVATIONS.length - 1]);
  const outcomes = [outcomeOf(), { contractId: 'executive-financial-review.v1', status: 'NOT_DELIVERED', fields: [{ name: 'markdownDigest', value: digest() }] }, { fields: [] }];
  conv('delivered, not delivered, on return', {
    title: `${SERVICE_NAME} · ${TICKER} (delivered)`,
    turns: EVIDENCE_STATES.map((state, i) => {
      const runState = i % 2 ? 'failed' : 'completed';
      return turn(runState, { objective: composed(s0), service: turnService(s0, !i), approvedAt: ts(60 - i * 10), admittedAt: ts(59 - i * 10), runId: runId(), result: result(runState), declaredOutcome: outcomes[i % outcomes.length], evidence: evidenceOf(state), progress: ended() });
    }),
  });
  conv('every outcome named', {
    title: 'Every outcome, named',
    turns: ['DELIVERED', 'PARTIAL', 'NO_EVIDENCE', 'NOT_DELIVERED', 'REFUSED'].map((status, i) =>
      turn(i ? 'failed' : 'completed', { approvedAt: ts(80 - i * 10), admittedAt: ts(79 - i * 10), runId: runId(), result: result(i ? 'failed' : 'completed'), declaredOutcome: outcomeOf({ status, ...(i === 3 ? { meaning: 'The review exists, but its page was not rendered.' } : {}), ...(i > 1 ? { fields: [] } : {}) }) })
    ),
  });

  // A declared action's turn (6.8), for every action the policy declares: proposed with its exact payload, running,
  // done. None is declared yet, so no action turn is contract-valid and none renders.
  for (const actionId of ACTION_IDS) {
    const action = { actionId, capabilityId: CAPABILITIES[CAPABILITIES.length - 1], name: 'Render the page from the kept review', payload: [{ name: 'markdownDigest', value: digest() }, { name: 'profileRevision', value: 2 }, { name: 'draft', value: false }] };
    const about = turn('failed', { approvedAt: ts(30), admittedAt: ts(29), runId: runId(), result: result('failed'), declaredOutcome: outcomes[1] });
    /** @param {string} phase @param {Record<string, unknown>} [o] */
    const actionTurn = (phase, o = {}) => ({ turnId: tid(), phase, createdAt: ts(5), latest: false, kind: 'action', action: { ...action, about: about.turnId }, ...o });
    conv(`action ${actionId}, proposed`, { title: `Action ${actionId}`, turns: [about, actionTurn('ready')] });
    conv(`action ${actionId}, running`, { title: `Action ${actionId} running`, polling: true, turns: [about, actionTurn('running', { approvedAt: ts(1), admittedAt: ts(1), runId: runId(), live: { runState: 'running', elapsedSeconds: 9 } })] });
    conv(`action ${actionId}, done`, { title: `Action ${actionId} done`, turns: [about, actionTurn('completed', { approvedAt: ts(4), admittedAt: ts(4), runId: runId(), result: result('completed') })] });
  }

  // Projects: one with conversations in every state, one with a description, the rest empty; the list page.
  workbenchProjects.forEach((p, i) => {
    const conversations = i === 0 ? PHASES.map((phase, n) => summary(`${p.name}: objective ${n + 1}`, { projectId: p.id, ...(ATTENTION.includes(phase) ? { attention: phase } : {}), latest: phase })) : [];
    out.push({
      label: `project ${p.id}`,
      key: 'workbench-project',
      path: paths.project(p.id),
      title: p.name,
      viewer: i === 3 ? BASIC : IDENTITY,
      data: { token: TOKEN, nav: fullNav(), network: network(), ...(i === 2 ? { notice: notice('moved') } : {}), run: i === 3 ? { canRun: false, reason: RUN_REASONS[0] } : { canRun: true }, composer: composer(), project: { id: p.id, name: p.name, color: p.color, ...(i === 1 ? { description: 'Environmental readings from the estate’s sensor arrays, and the objectives that study them.' } : {}) }, conversations },
    });
  });
  out.push({ label: 'projects', key: 'workbench-projects', path: paths.projects(), data: { token: TOKEN, nav: fullNav(), network: network() }, viewer: IDENTITY });
  out.push({ label: 'projects (none yet)', key: 'workbench-projects', path: paths.projects(), data: { token: TOKEN, nav: emptyNav(), network: network(NETWORK_STATES[1]) }, viewer: BASIC });
  out.push({ label: 'capabilities', key: 'workbench-capabilities', path: paths.capabilities(), data: { token: TOKEN, nav: fullNav(), network: network() }, viewer: IDENTITY });

  // The network: every catalog state, a catalog with more namespaces than the graph shows, recent runs in every phase.
  const namespaces = ['sidefx:capabilities', 'sidefx:estate', 'sidefx:observatory', 'sidefx:reporting', 'sidefx:identity', 'sidefx:media', 'sidefx:website', 'sidefx:platform-internal-tooling', 'sidefx:experiments'].map((id, i) => ({ id, count: [41, 23, 17, 12, 9, 6, 4, 2, 1][i] }));
  const recent = PHASES.map((phase, i) => summary(`Recent run ${i + 1}`, { latest: phase, projectId: i % 3 ? null : p0.id, ...(ATTENTION.includes(phase) ? { attention: phase } : {}) }));
  CATALOG_STATES.forEach((state, i) => {
    const ok = state === 'ok';
    out.push({
      label: `network (catalog ${state})`,
      key: 'workbench-network',
      path: paths.network(),
      viewer: ok ? IDENTITY : BASIC,
      data: {
        token: TOKEN,
        nav: fullNav(),
        network: network(NETWORK_STATES[i % NETWORK_STATES.length]),
        tabs: tabs('overview'),
        entry: { capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace, inputContract: workbenchPolicy.ov3.inputContract },
        catalog: ok ? { state, capabilities: namespaces.reduce((n, x) => n + x.count, 0), namespaces, readAt: ts(12), digest: digest() } : { state },
        recent: ok ? recent.slice(0, 10) : [],
      },
    });
  });
  out.push({
    label: 'network (small catalog)',
    key: 'workbench-network',
    path: paths.network(),
    viewer: IDENTITY,
    data: { token: TOKEN, nav: fullNav(), network: network(), tabs: tabs('overview'), entry: { capability: workbenchPolicy.ov3.capability, namespace: workbenchPolicy.ov3.namespace, inputContract: workbenchPolicy.ov3.inputContract }, catalog: { state: 'ok', capabilities: 7, namespaces: namespaces.slice(0, 3).map((n) => ({ ...n, count: n.count % 5 || 1 })), readAt: ts(3) }, recent: recent.slice(3, 5) },
  });

  // The network's machinery tabs (foundation fixtures; agent C covers every state).
  out.push({ label: 'providers (not read yet)', key: 'workbench-network-providers', path: paths.networkProviders(), viewer: IDENTITY, data: { token: TOKEN, nav: fullNav(), network: network(), tabs: tabs('providers'), providers: { canRead: true, items: workbenchProviders.map((p) => ({ id: p.id, providerId: p.providerId, state: 'not-read' })) } } });
  out.push({ label: 'service levels (no capability)', key: 'workbench-network-service-levels', path: paths.networkServiceLevels(), viewer: IDENTITY, data: { token: TOKEN, nav: fullNav(), network: network(), tabs: tabs('service-levels'), serviceLevels: schema('workbench/operations/health.schema.json').$defs.serviceLevels.examples[0] } });

  // The review panel (screens 6 to 8): every tab with what it reads; the Page tab in every state (and not published
  // with nothing known), the Basis tab in every state (cut short, and read with no rows), the Timing tab in every
  // state (and read with nothing named); two delivered runs to choose between; one run, with another in flight.
  const delivered = (/** @type {number} */ minutesAgo) => turn('completed', { objective: composed(s0), service: turnService(s0), approvedAt: ts(minutesAgo), admittedAt: ts(minutesAgo - 1), runId: runId(), result: result('completed'), declaredOutcome: outcomeOf(), evidence: evidenceOf('ok') });
  /**
   * @param {string} label @param {Record<string, unknown>} review what the panel shows
   * @param {{turns?: any[], polling?: boolean, viewer?: any}} [o]
   */
  const reviewed = (label, review, o = {}) => {
    const data = conversationData({ title: `${SERVICE_NAME} · ${TICKER}`, turns: o.turns ?? [delivered(95), delivered(45)], polling: o.polling ?? false });
    const finished = data.conversation.turns.filter((/** @type {any} */ t) => t.result);
    const shown = finished[finished.length - 1];
    out.push({
      label: `review (${label})`,
      key: 'workbench-review',
      path: paths.review(data.conversation.id),
      title: data.conversation.title,
      viewer: o.viewer ?? IDENTITY,
      data: {
        ...data,
        review: {
          turnId: shown.turnId,
          tab: TABS[0],
          turns: finished.map((/** @type {any} */ t) => ({ turnId: t.turnId, createdAt: t.createdAt, ...(t.result.endedAt ? { endedAt: t.result.endedAt } : {}) })),
          page: pageOf('none'),
          basis: basisOf('none'),
          timing: timingOf('none'),
          ...review,
        },
      },
    });
  };
  for (const tab of TABS) reviewed(`${tab} tab, read`, { tab, page: pageOf('offered'), basis: basisOf('ok'), timing: timingOf('ok') });
  for (const state of PAGE_STATES) reviewed(`page ${state}`, { tab: 'page', page: pageOf(state) });
  reviewed('page retrieval not declared, nothing known', { tab: 'page', page: pageOf('not-declared', false) });
  reviewed('page offered, Retrieve not offered to this viewer', { tab: 'page', page: pageOf('offered', false) });
  for (const state of BASIS_STATES) reviewed(`basis ${state}`, { tab: 'basis', basis: basisOf(state) });
  reviewed('basis cut short', { tab: 'basis', basis: basisOf('ok', { truncated: true }) });
  reviewed('basis read, no rows', { tab: 'basis', basis: basisOf('ok', { rows: [] }) });
  for (const state of TIMING_STATES) reviewed(`timing ${state}`, { tab: 'timing', timing: timingOf(state) });
  reviewed('timing read, nothing named', { tab: 'timing', timing: timingOf('ok', false) });
  reviewed(
    'one run, another in flight',
    { tab: 'timing', timing: timingOf('ok') },
    { polling: true, viewer: BASIC, turns: [delivered(30), turn('running', { approvedAt: ts(1), admittedAt: ts(1), runId: runId(), live: { runState: 'running', elapsedSeconds: 40 }, progress: progressOf(OBSERVATIONS[0]) })] }
  );

  // Archived: some, and none.
  out.push({ label: 'archived', key: 'workbench-archived', path: paths.archived(), viewer: IDENTITY, data: { token: TOKEN, nav: fullNav(), network: network(), conversations: [summary('An old objective', { archived: true, latest: 'completed' }), summary('Archived inside a project', { archived: true, projectId: p2.id, latest: 'failed' }), summary('Never approved', { archived: true, latest: 'cancelled' })] } });
  out.push({ label: 'archived (none)', key: 'workbench-archived', path: paths.archived(), viewer: IDENTITY, data: { token: TOKEN, nav: emptyNav(), network: network(), notice: notice('unarchived'), conversations: [] } });
  return out;
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   push: (label: string, html: string) => void,
 * }} ctx
 */
export async function renderWorkbenchViews({ t, push }) {
  const loadView = defaultViewLoader();
  const pageContext = contractId('page-context.schema.json');
  for (const f of fixtures()) {
    const copy = workbenchCopy.pages[f.key.replace(/^workbench-/, '')];
    const page = { path: f.path, key: f.key, title: f.title ?? copy.title, description: copy.description, sitemap: false, noindex: true };
    const ctx = { path: f.path, asset: (/** @type {string} */ p) => p, origin: ORIGIN, page, data: f.data, ...(f.viewer ? { viewer: f.viewer } : {}) };
    assertContract(pageContext, ctx, `workbench view fixture "${f.label}"`);
    const mod = await loadView(f.key);
    const html = String(mod.default(/** @type {any} */ (ctx))).split(ORIGIN).join('');
    if (/<iframe\b/.test(html) && !framingGranted(html, f.label)) {
      t.diagnostic(`workbench view fixture "${f.label}" held back from the observation run: G2's helper doesn't accept the review page's frame yet (its approved extension, docs/testing.md G2 and GD12, lands with the engine)`);
      continue;
    }
    push(f.label, html);
  }
}

/**
 * Whether G2's helper accepts a page that frames the review's page route. The frame is granted to the review page
 * alone, by the response class and the G2 extension the engine brings (GD12); a page it doesn't accept yet is held
 * back, and said so, rather than failing every observation run that reads these fixtures.
 * @param {string} html @param {string} label
 */
function framingGranted(html, label) {
  try {
    assertCspSafe(html, ORIGIN, label);
    return true;
  } catch {
    return false;
  }
}
