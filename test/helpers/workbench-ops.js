// @ts-check
/**
 * The incident operations in the observation tests (docs/incident-operations-plan.md section 10): every page, poll, post and kept
 * document of the network's Service levels, Incidents, Rehearsals and Runs tabs, one signal, one incident, one rehearsal
 * and one run, and the person's advisory on their own turn, driven through HTTP against the fake API with SideFX sign-in
 * enabled. The foundation's file, wired into both observation runs:
 *
 *   renderWorkbenchOperationsPages  every page state, through the real app, for G2 and the rendered-classes contract
 *                                   (real-app.js)
 *   observeWorkbenchOperations      for the contract observation tests (observe.js): the page contexts (page-context v15), every post
 *                                   the pages' forms make, the workbench query on every redirect and link, every state
 *                                   answer (workbench/incident-state), every kept query outcome (workbench/query-capture)
 *                                   and run account and every stored conversation, every run read's answer the fake gave,
 *                                   and every log line
 *
 * The viewers: the owner (workbench, operations and views; the fake holds the owner's two retained runs, 82edb03d and
 * 5f9df689, as the run contracts' examples describe them), the pilot (workbench only: X7, every operations route answers
 * 403 but the Runs tab's, which needs only workbench; another principal's run answers 404), a viewer without a SideFX
 * session (break-glass), SideFX sign-in off, and the owner on the shipped workbench policy (no action declared).
 *
 * The business surfaces render kept outcomes of approved estate query runs (workbench/query-capture; the boundary
 * correction of 2026-11-14): no query capability is declared, so no approved run keeps one, and the observation run seeds them in
 * the store (capture) from the capture contract's own examples, whose records are the estate record contracts' examples.
 * No fake Host operation serves any of them; the person's advisory rides in the run's own events (the fake's carries).
 *
 * Each track adds its states in its own file, called in this order by driveOperations:
 *   ./workbench-ops-runs.js      the Runs tab, a run's page and its tabs, Inspect by id, the kept account, Continue (23 to 29)
 *   ./workbench-ops-health.js    Service levels (objectives, signals, measures), one signal, Rehearsals, one rehearsal (1 to 3, 18 to 21)
 *   ./workbench-ops-incident.js  the Incidents tab, an incident and its sections, its state answer, a closed incident kept,
 *                                the propose post, the pill and the palette (4 to 13, 17, 22)
 *   ./workbench-ops-views.js     the three primitives' fixtures and the Views tab's kept-record preview (IN3)
 *   ./workbench-ops-person.js    the advisory on the person's own turn: running, delivered late, ended undelivered (14 to 16)
 *
 * The observation tests assert X2 (nothing on these pages, polls or posts admits a run but an approval), X7 and W6.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { contractId, contractValidator } from './contracts.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, signIn } from './identity.js';
import crypto from 'node:crypto';
import { answerContract, testPolicy } from './sfx-api.js';
import { startApp } from './server-harness.js';
import { workbenchForm } from './workbench-forms.js';
import { composeBrowser, composeViews, noticeIn } from './workbench-compose.js';
import { continuityOf } from './consumer-continuity.js';
import { driveRuns } from './workbench-ops-runs.js';
import { driveHealth } from './workbench-ops-health.js';
import { driveIncident } from './workbench-ops-incident.js';
import { driveViews } from './workbench-ops-views.js';
import { admissionContract, observationWorkbenchPolicy, drivePerson } from './workbench-ops-person.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
export const paths = workbenchPaths(endpoints.adminWorkbench);
/** The observation run's clock (UTC mid-day, so the sidebar's date groups are stable). */
const START = Date.parse('2026-11-13T12:00:00.000Z');

/** A contract's schema. @param {string} file */
export const schemaOf = (file) => /** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema;

/** The owner's two retained runs the run contracts' examples hold (docs/incident-operations-plan.md 7.8). */
export const HELD_RUNS = Object.freeze(schemaOf('workbench/run-account.schema.json').examples.map((/** @type {any} */ e) => e.runId));

/** The run reads' contracts, whose answers the observation run observes (the run pages and the turns make them). */
const OBSERVED_ANSWERS = new Set(['run', 'output', 'retained', 'events', 'refusal'].map((n) => `external/sfx-api/${n}.schema.json`));

/** The capture contract's examples of a surface (workbench/query-capture). @param {string} surface */
export const capturesOf = (surface) => schemaOf('workbench/query-capture.schema.json').examples.filter((/** @type {any} */ e) => e.surface === surface);

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
/** @typedef {(label: string, req: RequestOptions) => Promise<Response>} Fetch */
/** @typedef {(t: import('node:test').TestContext, opts?: any) => Promise<any>} Boot */
/** @typedef {ReturnType<typeof composeBrowser>} Browser */

/**
 * What each track's drive receives.
 * @typedef {{
 *   t: import('node:test').TestContext,
 *   owner: {app: any, fake: import('./sfx-api-fake.js').FakeSfxApi, principalId: string},
 *   pilot: {app: any, fake: import('./sfx-api-fake.js').FakeSfxApi, principalId: string},
 *   clock: {t: number},
 *   b: Browser,
 *   pb: Browser,
 *   glass: Browser,
 *   off: Browser,
 *   shipped: Browser,
 *   views: ReturnType<typeof composeViews>,
 *   expect: (b: Browser, label: string, p: string, status: number) => Promise<Response>,
 *   submit: (b: Browser, label: string, page: Response, action: string, match: Record<string, string>, opts?: {set?: Record<string, string>, status?: number, observe?: boolean}) => Promise<{fields: URLSearchParams, page: Response, location: string}>,
 *   postBody: (b: Browser, label: string, page: Response, action: string, body: Record<string, string>, opts?: {status?: number, observe?: boolean}) => Promise<{page: Response, location: string}>,
 *   state: (b: Browser, label: string, incidentId: string, status?: number) => Promise<any>,
 *   stored: (collection: 'captures'|'run-accounts'|'workbench'|'evaluations') => Promise<any[]>,
 *   seed: (collection: 'captures'|'run-accounts'|'workbench'|'evaluations', doc: any) => Promise<void>,
 *   capture: (surface: string, outcome: Record<string, any>, o?: {by?: {principalId: string, name: string}}) => Promise<any>,
 *   approved: () => void,
 *   heldRuns: readonly string[],
 *   bootViewer: (roles: string[]) => Promise<{app: any, fake: import('./sfx-api-fake.js').FakeSfxApi, principalId: string, browser: Browser}>,
 * }} OperationsDrive
 *   pb: the pilot (workbench only). glass: break-glass (every role, no SideFX session). off: SideFX sign-in off. shipped:
 *   the owner on the shipped workbench policy. state: GET an incident's state answer as JSON (observed against
 *   workbench/incident-state). seed: put a document in the store as it is (a state the observation run can't reach through the
 *   pages). capture: keep a query outcome in the owner's store as an approved run's would be kept (create-only, the next
 *   sequence of its surface and subject; by default the owner's own run): no query capability is declared, so this is the
 *   only way a capture exists. approved: count an admission an approval made (X2).
 */

/**
 * Drive the incident operations through every state.
 * @param {{
 *   t: import('node:test').TestContext,
 *   boot: Boot,
 *   bootOpts: Record<string, unknown>,
 *   views: ReturnType<typeof composeViews>,
 *   fetchFor: (app: any) => Fetch,
 *   onPost?: (intent: string, label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 *   onState?: (label: string, answer: unknown) => void,
 * }} ctx
 * @returns {Promise<{apps: any[], fakes: import('./sfx-api-fake.js').FakeSfxApi[]}>}
 */
export async function driveOperations({ t, boot, bootOpts, views, fetchFor, onPost, onRedirect, onState }) {
  const clock = { t: START };
  let approvals = 0;
  const env = { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD };
  // The owner's retained run 82edb03d decodes to more than the test policy's 64 KiB of events: the owner reads with the
  // shipped bound (policy/sfx-api readRunEvents.maxDecodedBytes).
  const ownerOperations = { ...testPolicy().operations, readRunEvents: { ...testPolicy().operations.readRunEvents, maxDecodedBytes: sfxApiPolicy.operations.readRunEvents.maxDecodedBytes } };
  // The owner's workbench policy declares the action approve-plan, as its contract pins it (the person track's A1; the
  // shipped file declares none, the U8 precedent).
  const owner = await bootIdentity(t, boot, { env, roles: /** @type {any} */ (['workbench', 'operations', 'views']), now: () => clock.t, boot: { ...bootOpts, workbenchPolicy: observationWorkbenchPolicy() }, policy: { operations: ownerOperations } });
  for (const runId of HELD_RUNS) owner.fake.holdRun(owner.principalId, runId);
  // The pilot's policy declares the actions too, so a workbench-only viewer meets their role check (RI3, the person track).
  const pilot = await bootIdentity(t, boot, { env, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: { ...bootOpts, workbenchPolicy: observationWorkbenchPolicy() } });
  const shippedApp = await bootIdentity(t, boot, { env, roles: /** @type {any} */ (['workbench', 'operations', 'views']), now: () => clock.t, boot: bootOpts });
  /** @param {{app: any}} who */
  const signedIn = async (who) => {
    const { cookie } = await signIn(who.app);
    assert.ok(cookie, 'the viewer signs in with SideFX');
    return composeBrowser(who.app, fetchFor(who.app), { cookie: /** @type {string} */ (cookie) });
  };
  const b = await signedIn(owner);
  const pb = await signedIn(pilot);
  const shipped = await signedIn(shippedApp);
  const glass = composeBrowser(owner.app, fetchFor(owner.app), { auth: breakGlassAuth(owner.app) });
  const offApp = await boot(t, { ...bootOpts, env, now: () => clock.t });
  const off = composeBrowser(offApp, fetchFor(offApp), { auth: breakGlassAuth(offApp) });

  /** @type {OperationsDrive['expect']} */
  const expect = async (br, label, p, status) => {
    const res = await br.get(label, p);
    assert.equal(res.status, status, `${label}: status`);
    return res;
  };
  /** @type {OperationsDrive['submit']} */
  const submit = async (br, label, page, action, match, opts = {}) => {
    const fields = workbenchForm(page.text, action, match);
    assert.ok(fields, `${label}: the page renders the form ${JSON.stringify(match)} posting to ${action}`);
    for (const [k, v] of Object.entries(opts.set ?? {})) fields.set(k, v);
    if (opts.observe !== false) onPost?.(String(fields.get('intent')), label, Object.fromEntries(fields));
    const res = await br.post(label, action, fields);
    assert.equal(res.status, opts.status ?? 303, `${label}: status`);
    if (res.status !== 303) return { fields, page: res, location: '' };
    const location = String(res.headers.location);
    if (fields.get('intent') === 'approve' && noticeIn(location) === 'admitted') approvals += 1;
    onRedirect?.(label, location);
    return { fields, page: await br.get(`${label} -> ${location}`, location), location };
  };
  /** @type {OperationsDrive['postBody']} */
  const postBody = async (br, label, page, action, body, opts = {}) => {
    // The token of a form posting to this action, else of any workbench form on the page (one with an intent: never the
    // sign-out form's, which is bound to another form id).
    const forms = [...page.text.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map((m) => m[0]);
    const token = workbenchForm(page.text, action, {})?.get('_token') ?? forms.filter((form) => /name="intent"/.test(form)).map((form) => /name="_token" value="([^"]+)"/.exec(form)?.[1]).find(Boolean);
    assert.ok(token, `${label}: the page renders a form token`);
    const fields = new URLSearchParams({ _token: /** @type {string} */ (token), ...body });
    if (opts.observe !== false) onPost?.(String(fields.get('intent')), label, Object.fromEntries(fields));
    const res = await br.post(label, action, fields);
    assert.equal(res.status, opts.status ?? 303, `${label}: status`);
    if (res.status !== 303) return { page: res, location: '' };
    const location = String(res.headers.location);
    onRedirect?.(label, location);
    return { page: await br.get(`${label} -> ${location}`, location), location };
  };
  /** @type {OperationsDrive['state']} */
  const state = async (br, label, incidentId, status = 200) => {
    const res = await expect(br, label, paths.networkIncidentState(incidentId), status);
    if (status !== 200) return null;
    const answer = JSON.parse(res.text);
    onState?.(label, answer);
    return answer;
  };
  /** @type {OperationsDrive['stored']} */
  const stored = async (collection) => (await owner.app.content.list(collection)).map((/** @type {any} */ r) => r.doc);
  /** @type {OperationsDrive['seed']} */
  const seed = async (collection, doc) => void (await owner.app.content.put(collection, doc.id, doc));
  /** @type {OperationsDrive['capture']} */
  const capture = async (surface, outcome, o = {}) => {
    const subject = surface === 'incident' ? outcome.incidentId : surface === 'rehearsal' ? outcome.rehearsalId : undefined;
    const prefix = subject ? `${surface}.${subject}.` : `${surface}.`;
    const kept = (await stored('captures')).filter((x) => x.id.startsWith(prefix) && x.surface === surface);
    const sequence = kept.reduce((n, x) => Math.max(n, x.sequence + 1), 0);
    const doc = {
      id: `${prefix}${sequence}`,
      surface,
      ...(subject ? { subject } : {}),
      sequence,
      runId: crypto.randomUUID(),
      readAt: new Date(clock.t).toISOString(),
      digest: `sha256:${crypto.createHash('sha256').update(JSON.stringify(outcome)).digest('hex')}`,
      capturedBy: o.by ?? { principalId: owner.principalId.toLowerCase(), name: 'The owner' },
      outcome,
    };
    await owner.app.content.put('captures', doc.id, doc, { ifMatch: null });
    clock.t += 1000;
    return doc;
  };

  // ------------------------------------------------- the foundation's states: every route, every viewer
  // Before anything is kept: every surface says not declared (U19, U20), and none reads the API to say so (X2).
  const incidentExample = capturesOf('incident')[0].outcome;
  const signalExample = capturesOf('service-conditions')[0].outcome.services[0].signals[0];
  const rehearsalExample = capturesOf('rehearsal')[0].outcome;
  const operationsPages = [
    ['service levels', paths.networkServiceLevels()],
    ['a signal', paths.networkSignal(signalExample.signalId)],
    ['incidents', paths.networkIncidents()],
    ['an incident', paths.networkIncident(incidentExample.incidentId)],
    ['rehearsals', paths.networkRehearsals()],
    ['a rehearsal', paths.networkRehearsal(rehearsalExample.rehearsalId)],
  ];
  for (const [label, p] of operationsPages) await expect(b, `owner: ${label}`, p, 200);
  await state(b, 'owner: an incident\'s state', incidentExample.incidentId);
  await expect(b, 'owner: runs', paths.networkRuns(), 200);
  for (const runId of HELD_RUNS) await expect(b, `owner: run ${runId.slice(0, 8)}`, paths.networkRun(runId), 200);
  // X7: without operations, every operations route answers 403; the Runs tab needs only workbench. W6: another
  // principal's run answers 404, as the API answers the run reads (7.8).
  for (const [label, p] of operationsPages) await expect(pb, `pilot: ${label} (403)`, p, 403);
  await expect(pb, 'pilot: an incident\'s state (403)', paths.networkIncidentState(incidentExample.incidentId), 403);
  await expect(pb, 'pilot: runs', paths.networkRuns(), 200);
  for (const runId of HELD_RUNS) await expect(pb, `pilot: the owner's run ${runId.slice(0, 8)} (404)`, paths.networkRun(runId), 404);
  // No SideFX session, SideFX sign-in off, and the shipped policy: nothing kept, each surface says not declared.
  for (const [who, br] of /** @type {const} */ ([['break-glass', glass], ['sign-in off', off], ['shipped policy', shipped]])) {
    for (const [label, p] of operationsPages) await expect(br, `${who}: ${label}`, p, 200);
    await expect(br, `${who}: runs`, paths.networkRuns(), 200);
    await state(br, `${who}: an incident's state`, incidentExample.incidentId);
  }
  // Routes that name nothing: an unknown run and a path no route has.
  await expect(b, 'owner: a run nobody holds (404)', paths.networkRun('00000000-0000-4000-8000-000000000000'), 404);
  await expect(b, 'owner: a malformed incident path (404)', `${paths.networkIncidents()}/a.b`, 404);

  // ------------------------------------------------- each track's states
  // Shared edit (views track): another signed-in viewer with the roles a track needs, on an app of its own (the Views
  // tab's kept-record preview needs an editor without operations: V8 as plan 4.5 restates it, RI11). Its app's logs and
  // its fake's answers join the observation tests', and its fake must admit nothing (X2).
  const extra = { apps: /** @type {any[]} */ ([]), fakes: /** @type {import('./sfx-api-fake.js').FakeSfxApi[]} */ ([]) };
  /** @param {string[]} roles */
  const bootViewer = async (roles) => {
    const who = await bootIdentity(t, boot, { env, roles: /** @type {any} */ (roles), now: () => clock.t, boot: bootOpts });
    extra.apps.push(who.app);
    extra.fakes.push(who.fake);
    return { ...who, browser: await signedIn(who) };
  };
  /** @type {OperationsDrive} */
  const drive = { t, owner, pilot, clock, b, pb, glass, off, shipped, views, expect, submit, postBody, state, stored, seed, capture, approved: () => void (approvals += 1), heldRuns: HELD_RUNS, bootViewer };
  await driveRuns(drive);
  await driveHealth(drive);
  await driveIncident(drive);
  await driveViews(drive);
  await drivePerson(drive);

  assert.equal(owner.fake.admissions.length, approvals, 'nothing in the incident operations admits a run but an approval, one run each (X2, W1, W2)');
  // X4: every bound of policy/workbench holds on what was kept.
  for (const doc of await stored('captures')) assert.ok(Buffer.byteLength(JSON.stringify(doc.outcome)) <= workbenchPolicy.operations.captureMaxBytes, `kept query outcome ${doc.id}: within policy/workbench operations.captureMaxBytes (X4)`);
  for (const fake of [pilot.fake, shippedApp.fake, ...extra.fakes]) assert.equal(fake.admissions.length, 0, 'no page, poll or read of the incident operations admits a run (X2)');
  return { apps: [owner.app, pilot.app, shippedApp.app, offApp, ...extra.apps], fakes: [owner.fake, pilot.fake, shippedApp.fake, ...extra.fakes] };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchOperationsPages({ t, grab, bootReal }) {
  const views = composeViews();
  await driveOperations({ t, boot: bootReal, bootOpts: { loadView: views.loadView }, views, fetchFor: (app) => (label, req) => grab(app, `workbench operations: ${label}`, req) });
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchOperations({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const views = composeViews((key, ctx) => seen.push({ key, ctx }));
  /** Every distinct stored document of each collection during the observation run. @type {Record<string, Map<string, any>>} */
  // evaluations: the health track's kept evaluations (shared edit), observed against workbench/evaluation.
  const kept = { captures: new Map(), 'run-accounts': new Map(), workbench: new Map(), evaluations: new Map(), 'retained-outcomes': new Map() };
  /** @param {string} label @param {string} location */
  const query = (label, location) =>
    add('query/workbench.schema.json', label, readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, new URL(location, 'http://redirect.invalid').searchParams));
  /** @param {string} s */
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

  const { apps, fakes } = await driveOperations({
    t,
    boot: startApp,
    bootOpts: { loadView: views.loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    views,
    fetchFor: (app) => {
      const snapshot = async () => {
        for (const collection of /** @type {const} */ (['captures', 'run-accounts', 'workbench', 'evaluations', 'retained-outcomes'])) for (const { doc } of await app.content.list(collection)) kept[collection].set(JSON.stringify(doc), doc);
      };
      return async (label, req) => {
        await snapshot();
        const res = await app.request(req);
        for (const m of res.text.matchAll(/\shref="([^"#]*)"/g)) {
          const href = decode(m[1]);
          if (href.startsWith(endpoints.adminWorkbench) && href.includes('?')) query(`workbench operations: ${label}: link ${href}`, href);
        }
        await snapshot();
        return res;
      };
    },
    onPost: (intent, label, body) => add(`workbench/input/${intent}.schema.json`, `workbench operations: ${label}: the post`, body),
    onRedirect: (label, location) => query(`${location} (redirect after workbench operations: ${label})`, location),
    onState: (label, answer) => add('workbench/incident-state.schema.json', `workbench operations: ${label}`, answer),
  });

  [...kept.captures.values()].forEach((doc, i) => add('workbench/query-capture.schema.json', `workbench operations: kept query outcome ${i + 1} (${doc.id})`, doc));
  [...kept['run-accounts'].values()].forEach((doc, i) => add('workbench/run-account.schema.json', `workbench operations: kept run account ${i + 1} (${doc.runId})`, doc));
  [...kept.workbench.values()].forEach((doc, i) => add('workbench/conversation.schema.json', `workbench operations: stored conversation ${i + 1} (${doc.conversationId})`, doc));
  [...kept.evaluations.values()].forEach((doc, i) => add('workbench/evaluation.schema.json', `workbench operations: kept evaluation ${i + 1} (${doc.id})`, doc));
  for (const [i, fake] of fakes.entries()) {
    fake.answers.forEach((a, n) => {
      const contract = answerContract(a);
      if (contract && OBSERVED_ANSWERS.has(contract)) add(contract, `workbench operations fake ${i + 1} answer ${n + 1} (${a.method} ${a.path} ${a.status})`, a.body);
    });
    // An admission of a declared action is observed against its own body contract (the person track's A1).
    fake.admissions.forEach((run, n) => add(admissionContract(run.body), `workbench operations fake ${i + 1} admission ${n + 1}`, run.body));
  }
  for (const [i, app] of apps.entries()) {
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench operations app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }
  // C09: the runs of the consumer's own conversations, joined by run id across the API's answers, the stored turns, the kept
  // outcomes and the pages that drew them (the run page's Data view among them).
  const outputContract = contractValidator().getSchema(contractId('external/sfx-api/output.schema.json'));
  const storedTurns = [...kept.workbench.values()];
  const retainedOutcomes = new Map([...kept['retained-outcomes'].values()].map((doc) => [doc.id, doc]));
  const accepted = fakes.flatMap((fake) => fake.answers.filter((a) => answerContract(a) === 'external/sfx-api/output.schema.json' && outputContract?.(a.body) && storedTurns.some((doc) => doc.turns.some((/** @type {any} */ turn) => turn.runId === /** @type {any} */ (a.body).runId))));
  for (const { label, value } of continuityOf({ answers: accepted, declarations: fakes.flatMap(fake => fake.answers.filter(answer => answerContract(answer) === 'external/sfx-api/details.schema.json').map(answer => answer.body)), stored: storedTurns, retained: retainedOutcomes, seen })) add('observed/consumer-outcome-continuity.schema.json', `workbench operations: ${label}`, value);
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-network-service-levels', 'workbench-network-signal', 'workbench-network-incidents', 'workbench-network-incident', 'workbench-network-rehearsals', 'workbench-network-rehearsal', 'workbench-network-runs', 'workbench-network-run']) assert.ok(keys.has(key), `the observation run rendered ${key}`);
  for (const { key, ctx } of seen) add('page-context.schema.json', `workbench operations: ctx for view "${key}" at ${ctx.path}`, ctx);
}
