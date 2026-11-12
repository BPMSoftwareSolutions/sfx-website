// @ts-check
/**
 * The workbench's views rendered from fixture data, in the rendered-pages crawl (real-app.js): every view in
 * every state its data contract allows (contracts/workbench/view.schema.json, through page-context v8), before
 * and beside the engine's real crawl (workbench-admin.js). The markup, CSP, rendered-classes and client-hooks
 * checks then see every state the views can render, including ones a fake run can't easily reach: every turn
 * phase, every notice (with and without Undo), every composer error, every catalog and API state, a viewer
 * with and without a session the website can end, and no viewer.
 *
 * Every fixture's page context is asserted against contracts/page-context.schema.json before it is rendered,
 * through the real view modules (the app's own view loader). Enumerations come from the contracts, never typed
 * here. The fixtures' origin is not the crawl app's (push() records that app's origin), so the layout's absolute
 * URLs (og:url, og:image, twitter:image) are made relative before a page is pushed; the engine's crawl covers
 * them with the real origin.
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

const paths = workbenchPaths(endpoints.adminWorkbench);
const ORIGIN = 'http://workbench-fixtures.invalid';
const TOKEN = 'fixture-form-token.v1.signed';

/** @param {string} file */
const schema = (file) => JSON.parse(fs.readFileSync(path.join(CONTRACTS_DIR, file), 'utf8'));
const VIEW = schema('workbench/view.schema.json').$defs;
const DEFS = schema('workbench/defs.schema.json').$defs;
const TURN = schema('workbench/conversation.schema.json').$defs.turn.properties;
const QUERY = schema('query/workbench.schema.json').properties;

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

/**
 * The home's declared services (view services): the first declared and read, the rest not declared. Agent B covers
 * every state. @param {string} [state]
 */
const services = (state = 'ok') => ({
  state,
  ...(state === 'ok' ? { readAt: ts(5) } : {}),
  items: workbenchServices.map((s, i) => ({ id: s.id, capabilityId: s.capabilityId, namespaceId: s.namespaceId, state: state !== 'ok' ? 'unavailable' : i ? 'not-declared' : 'declared', input: { name: s.input.name, maxLength: s.input.maxLength }, ...(state === 'ok' && !i ? { name: 'Executive financial review', promise: 'A board-ready review of one company, delivered as a page.', scenarios: 3 } : {}) })),
});
/** The network page's tabs. @param {'overview'|'providers'|'service-levels'} active */
const tabs = (active) => ({ active, serviceLevels: true });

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
 *   confirmDelete?: boolean, notice?: any, run?: any, composer?: any, network?: string}} o
 */
function conversationData(o) {
  const turns = o.turns.map((t, i) => ({ ...t, latest: i === o.turns.length - 1 }));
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

  // The new-objective page: signed in, empty, every reason a viewer can't run, every composer error, every notice.
  home('', {}, IDENTITY);
  home(' (nothing yet, no viewer)', { nav: emptyNav(), network: network(NETWORK_STATES[2]) }, null);
  RUN_REASONS.forEach((reason, i) => home(` (can't run: ${reason})`, { run: { canRun: false, reason }, network: network(NETWORK_STATES[i % 2 ? 1 : 3]) }, BASIC));
  for (const error of COMPOSER_ERRORS) {
    const objective = error === 'empty' ? undefined : error === 'too-long' ? `${OBJECTIVE} `.repeat(Math.ceil((workbenchPolicy.limits.objectiveMaxChars + 40) / (OBJECTIVE.length + 1))).slice(0, workbenchPolicy.limits.objectiveMaxChars + 40) : OBJECTIVE;
    home(` (composer error: ${error})`, { nav: emptyNav(), composer: composer({ error, ...(objective ? { objective } : {}) }) }, IDENTITY);
  }
  for (const code of NOTICE_CODES) home(` (notice: ${code})`, { nav: emptyNav(), notice: notice(code) }, IDENTITY);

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
  out.push({ label: 'service levels (no capability)', key: 'workbench-network-service-levels', path: paths.networkServiceLevels(), viewer: IDENTITY, data: { token: TOKEN, nav: fullNav(), network: network(), tabs: tabs('service-levels'), serviceLevels: { state: 'no-capability' } } });

  // The review panel (foundation fixture; agent B covers every state).
  {
    const data = conversationData({ title: 'Executive financial review for KSTD', turns: [turn('completed', { approvedAt: ts(45), admittedAt: ts(44), runId: runId(), result: result('completed') })] });
    const turnId = data.conversation.turns[0].turnId;
    out.push({ label: 'review (page not published)', key: 'workbench-review', path: paths.review(data.conversation.id), title: data.conversation.title, viewer: IDENTITY, data: { ...data, review: { turnId, tab: 'page', turns: [{ turnId, createdAt: ts(90) }], page: { state: 'not-published' }, basis: { state: 'none', rows: [] }, timing: { state: 'none', steps: [], attempts: [] } } } });
  }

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
  void t;
  const loadView = defaultViewLoader();
  const pageContext = contractId('page-context.schema.json');
  for (const f of fixtures()) {
    const copy = workbenchCopy.pages[f.key.replace(/^workbench-/, '')];
    const page = { path: f.path, key: f.key, title: f.title ?? copy.title, description: copy.description, sitemap: false, noindex: true };
    const ctx = { path: f.path, asset: (/** @type {string} */ p) => p, origin: ORIGIN, page, data: f.data, ...(f.viewer ? { viewer: f.viewer } : {}) };
    assertContract(pageContext, ctx, `workbench view fixture "${f.label}"`);
    const mod = await loadView(f.key);
    push(f.label, String(mod.default(/** @type {any} */ (ctx))).split(ORIGIN).join(''));
  }
}
