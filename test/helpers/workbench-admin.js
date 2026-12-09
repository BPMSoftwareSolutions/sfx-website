// @ts-check
/**
 * The signed-in workbench in the observation tests (docs/workbench-plan.md; docs/gcp-integration-plan.md): every page state the
 * workbench renders, driven through HTTP against the fake API (sfx-api-fake.js serves runs, their streams and
 * evidence, declarations and inspections) with SideFX sign-in enabled, plus a viewer without a SideFX session
 * (break-glass) and SideFX sign-in off.
 *
 *   renderWorkbenchAdminPages  every page state, for G2 and the rendered-classes contract via real-app.js
 *   observeWorkbenchAdmin      for the contract observation tests (observe.js): the page contexts, every post
 *                              (workbench/input/*), the workbench query on every redirect and link
 *                              (query/workbench), every stored conversation (workbench/conversation) and provider
 *                              inspection (workbench/inspection), every state answer (workbench/state), every API
 *                              answer and stream frame the website read (external/sfx-api/*) and every log line
 *   deliveredRun               one signed-in app with a finished, route-shaped turn whose page the person retrieved
 *                              through the declared estate capability (U8: retrieve-page, approved on its card), the
 *                              estate answering as the plan says (matching, wrong, mis-sized, mislabeled, NOT_FOUND):
 *                              the review page and its page route, for the response classes (responses.js), G2's
 *                              delivered documents, G7 and G14
 *
 * States: the home and a new objective (ready); approve, then running (not written yet, running, a read that
 * failed), then completed or failed (with and without output); refused, uncertain (no answer; a 5xx), ended;
 * a turn left admitting by a restart; cancel and restore; a follow-up superseding a ready turn; busy; two
 * approvals at once; rename; move into a project and out with Undo; pin and unpin with Undo; archive and the
 * archived page; the delete confirmation and delete; the project, projects, capabilities and network pages
 * (the catalog read, cached, unavailable, needs-identity, disabled); every composer error and limit; a form left
 * open too long; an unknown conversation and another person's (404); the state answer.
 * The journey (J1–J4, M1): the declared services (one the catalog lists, one it does not), the composer's service,
 * a service post (started, refused not-declared, an input outside its rule) and its scope; a run followed by its
 * stream (following, reconnecting after a drop, unavailable after retrySeconds, ended by session-ended, a stream that
 * never ends stopped at maxSeconds); route-shaped outcomes with and without a declared meaning, and one whose final
 * capability's structured outcome is as large as the turn keeps whole (C09); evidence ok, partial,
 * unavailable and with no events retained; the review panel's tabs with the page offered, retrieving (the retrieve post
 * proposing one action turn, approved on its card), verified, unverified, unavailable, not found and none; a provider's inspection captured, and the capture while the API is down. Followed and polled
 * as they are, no run is admitted but by an approval (X2).
 *
 * Inputs come from contract examples, the rendered forms (workbench-forms.js) and policy, never typed by hand.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { workbenchServices, workbenchProviders } from '../../src/content/workbench.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { cmsPolicy } from '../../src/policy/cms.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';
import { answerContract, observeFrames } from './sfx-api.js';
import { continuityOf } from './consumer-continuity.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
const COOKIE = sfxApiPolicy.session.cookie.name;
/** The observation run's clock starts mid-day (UTC), so the sidebar's date groups are the same on every run. */
const START = Date.parse('2026-11-11T12:00:00.000Z');

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders, body?: Buffer}} Response */
/** @typedef {(label: string, req: RequestOptions) => Promise<Response>} Fetch */
/** @typedef {(t: import('node:test').TestContext, opts?: any) => Promise<any>} Boot */
/**
 * @typedef {{
 *   onPost?: (intent: string, label: string, body: Record<string, string>) => void,
 *   onRedirect?: (label: string, location: string) => void,
 *   onState?: (label: string, body: unknown) => void,
 * }} Observers
 */

/** A contract's first example. @param {string} file */
const firstExample = (file) => structuredClone(/** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema.examples[0]);

/**
 * The published design contract's first example (contracts/cms/design), published through the app's own store as the publish tool
 * publishes one (scripts/designs/publish.mjs): each of its pages a small page of its own, kept by its digest. Where the app serves it, and
 * its pages.
 * @param {any} app the harness's app @param {() => number} now
 */
export async function publishedDesign(app, now) {
  const { manifest, publishedAt, publishedBy, ...design } = firstExample('cms/design.schema.json');
  /** @type {Record<string, {sha256: string, type: string, bytes: number}>} */
  const files = {};
  const bytesOf = new Map();
  for (const page of design.pages) {
    const bytes = Buffer.from(`<!DOCTYPE html><title>${design.title}</title><h1>${page || design.title}</h1>`);
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    files[`${endpoints.designs.slice(1)}/${design.id}/${page}`] = { sha256, type: 'text/html; charset=utf-8', bytes: bytes.length };
    bytesOf.set(sha256, bytes);
  }
  void manifest; void publishedAt;
  await app.app.designs.publish(design, { design: design.id, files }, bytesOf, { actor: publishedBy, now });
  return { name: /** @type {string} */ (design.id), pages: /** @type {string[]} */ (design.pages), file: `${endpoints.designs}/${design.id}/` };
}

/** @param {string} file @param {string} [fragment] */
const examples = (file, fragment = '') => structuredClone(/** @type {any} */ (contractValidator().getSchema(contractId(file) + fragment))?.schema.examples);

/**
 * The shipped workbench policy with `overrides`, proven against contracts/policy/workbench.schema.json like the
 * shipped file.
 * @param {{limits?: Partial<import('../../src/policy/workbench.js').WorkbenchPolicy['limits']>}} overrides
 */
export function testWorkbenchPolicy(overrides) {
  const policy = { ...structuredClone(workbenchPolicy), limits: { ...workbenchPolicy.limits, ...overrides.limits } };
  assertContract(contractId('policy/workbench.schema.json'), { $schema: '../../contracts/editor/policy/workbench.schema.json', ...policy }, 'test workbench policy');
  return policy;
}

/** The conversation id a workbench path names. @param {string} location */
const conversationIn = (location) => /** @type {string} */ (/\/c\/(c[0-9a-z]{12})(?:[/?]|$)/.exec(location)?.[1]);

/** The notice a redirect carries. @param {string} location */
const noticeIn = (location) => new URL(location, 'http://redirect.invalid').searchParams.get('notice');

/**
 * Wait (in real time, bounded) until `ready` holds: the follower runs beside the requests that started it.
 * @param {() => unknown | Promise<unknown>} ready @param {string} label @param {number} [ms]
 */
export async function until(ready, label, ms = 8000) {
  const deadline = Date.now() + ms;
  for (;;) {
    if (await ready()) return;
    assert.ok(Date.now() < deadline, `timed out waiting until ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

/**
 * OV3's route-shaped output (the output contract's example that carries the final capability's outcome) whose structured
 * outcome is exactly as large as asked, and holds more members than the outcome views draw (policy/workbench
 * outcomes.parseMaxMembers; Consumer Stability C09): its result grows by small members, then one string is padded so the
 * JSON text measures the asked bytes. `answerBytes` sizes the whole answer the API delivers ({status, runId, output}) instead,
 * for the delivery bound (policy/sfx-api readRunOutput.maxResponseBytes). Measured here, independently of the consumer's rule.
 * @param {{resultBytes?: number, answerBytes?: number}} size
 */
export function structuredOutput(size) {
  const routed = structuredClone(examples('external/sfx-api/output.schema.json').find((/** @type {any} */ e) => e.output?.invocationResult?.result)).output;
  const base = routed.invocationResult.result;
  const members = workbenchPolicy.outcomes.parseMaxMembers + 100;
  const entries = Array.from({ length: members }, (_, i) => ({ n: i, ok: i % 2 === 0 }));
  const build = (/** @type {number} */ pad) => ({ ...base, entries, note: 'x'.repeat(pad) });
  /** @param {number} pad */
  const measure = (pad) => {
    const result = build(pad);
    if (size.resultBytes !== undefined) return Buffer.byteLength(JSON.stringify(result));
    const out = structuredClone(routed);
    out.invocationResult.result = result;
    return Buffer.byteLength(JSON.stringify({ status: 'READ', runId: '0'.repeat(36), output: out }));
  };
  const target = size.resultBytes ?? size.answerBytes ?? 0;
  const pad = target - measure(0);
  assert.ok(pad > 0, 'the members alone fit the asked size');
  assert.equal(measure(pad), target, 'the padded outcome measures the asked bytes');
  routed.invocationResult.result = build(pad);
  return routed;
}

/**
 * The catalog the observation tests' fake answers: the circuits contract's example, with every declared service but the first
 * listed, so one service is declared and one is not (X8).
 */
export function journeyCatalog() {
  const rows = firstExample('external/sfx-api/circuits.schema.json');
  const digest = rows.find((/** @type {any} */ r) => typeof r.definitionDigest === 'string')?.definitionDigest;
  return [...rows, ...workbenchServices.slice(1).map((s) => ({ capabilityId: s.capabilityId, namespaceId: s.namespaceId, ...(digest ? { definitionDigest: digest } : {}) }))];
}

/**
 * Requests as one browser makes them: its credentials on every request (a session cookie, kept current as the
 * server reseals it, or Basic credentials), and same-origin form posts.
 * @param {any} app @param {Fetch} fetch @param {{cookie?: string, auth?: Record<string, string>, headers?: Record<string, string>}} who
 */
export function workbenchBrowser(app, fetch, who) {
  let cookie = who.cookie;
  const headers = () => ({ ...(who.headers ?? {}), ...(cookie ? { Cookie: cookie } : {}), ...(who.auth ?? {}) });
  /** @param {Response} res */
  const keep = (res) => {
    const set = sessionCookie(res);
    if (set && set !== `${COOKIE}=`) cookie = set;
    return res;
  };
  return {
    app,
    /** The session cookie it holds now. */
    cookie: () => cookie,
    /** @param {string} label @param {string} path */
    get: async (label, path) => keep(await fetch(label, { path, headers: headers() })),
    /** @param {string} label @param {string} path @param {URLSearchParams} fields */
    post: async (label, path, fields) => keep(await fetch(label, { method: 'POST', path, headers: { ...FORM_HEADERS, Origin: app.origin, ...headers() }, body: fields.toString() })),
  };
}

/** @typedef {ReturnType<typeof workbenchBrowser>} Browser */

/**
 * The observation run's moves over one clock: posting a rendered form, polling the state, running a turn to its end.
 * @param {{clock: {t: number}} & Observers} ctx
 */
function moves({ clock, onPost, onRedirect, onState }) {
  /** @param {number} seconds */
  const advance = (seconds) => void (clock.t += seconds * 1000);

  /**
   * Post a form the page rendered, as the browser would, and follow its redirect.
   * @param {Browser} b @param {string} label @param {Response} page @param {string} action
   * @param {Record<string, string>} match the fields that pick the form (workbench-forms.js)
   * @param {{set?: Record<string, string>, status?: number, observe?: boolean}} [opts] observe: false for a post its
   *   contract refuses on purpose
   */
  const submit = async (b, label, page, action, match, opts = {}) => {
    const fields = workbenchForm(page.text, action, match);
    assert.ok(fields, `${label}: the page renders the form ${JSON.stringify(match)} posting to ${action}`);
    for (const [k, v] of Object.entries(opts.set ?? {})) fields.set(k, v);
    if (opts.observe !== false) onPost?.(String(fields.get('intent')), label, Object.fromEntries(fields));
    const res = await b.post(label, action, fields);
    assert.equal(res.status, opts.status ?? 303, `${label}: status`);
    if (res.status !== 303) return { res, page: res, location: '' };
    const location = String(res.headers.location);
    onRedirect?.(label, location);
    return { res, page: await b.get(`${label} -> ${location}`, location), location };
  };

  /** @param {Browser} b @param {string} label @param {string} id */
  const state = async (b, label, id) => {
    const res = await b.get(label, paths.state(id));
    assert.equal(res.status, 200, `${label}: status`);
    assert.match(String(res.headers['content-type']), /^application\/json/, `${label}: JSON`);
    const body = JSON.parse(res.text);
    onState?.(label, body);
    return body;
  };

  /** The turn the page offers `intent` for (its latest turn). @param {Response} page @param {string} id @param {string} intent */
  const offered = (page, id, intent) => {
    const forms = workbenchForms(page.text, paths.conversation(id), intent);
    assert.ok(forms.length > 0, `the conversation offers ${intent}`);
    return String(forms[forms.length - 1].get('turn'));
  };

  /** Poll a running conversation as its page would until every turn is terminal; then show it. @param {Browser} b @param {string} label @param {string} id */
  const runToEnd = async (b, label, id) => {
    for (let i = 1; i <= 6; i++) {
      advance(workbenchPolicy.stateCacheSeconds + 1);
      if ((await state(b, `${label}: state poll ${i}`, id)).turns.every((/** @type {any} */ turn) => turn.terminal)) break;
    }
    return b.get(`${label}: ended`, paths.conversation(id));
  };

  /**
   * Retrieve a delivered turn's page as the person does (docs/gcp-integration-plan.md U8, corrected 2026-11-14): the Page
   * tab offers Retrieve, whose post proposes one turn of the declared action that keeps artifact and admits nothing (W1);
   * the person approves it on its card (the action post), and the run is followed to its end. The Page tab is viewed at
   * each step (offered, retrieving, and as the retrieval ended). Returns the retrieval turn's id.
   * @param {Browser} b @param {string} label @param {string} id @param {string} turnId the delivered turn
   */
  const retrieve = async (b, label, id, turnId) => {
    const tab = paths.withQuery(paths.review(id), { tab: 'page', turn: turnId });
    const offeredTab = await b.get(`review (page offered, ${label})`, tab);
    const proposed = await submit(b, `retrieve (${label})`, offeredTab, paths.conversation(id), { intent: 'retrieve', turn: turnId });
    assert.equal(noticeIn(proposed.location), 'act-proposed', `${label}: the retrieval waits for approval on its card`);
    const retrieval = offered(proposed.page, id, 'action');
    await b.get(`review (page retrieving, ${label})`, tab);
    await submit(b, `approve the retrieval (${label})`, proposed.page, paths.conversation(id), { intent: 'action', turn: retrieval });
    await runToEnd(b, `the retrieval (${label})`, id);
    await b.get(`review (page retrieved, ${label})`, tab);
    return retrieval;
  };

  return { advance, submit, state, offered, runToEnd, retrieve };
}

/**
 * One signed-in app with a finished turn whose route-shaped output names the delivered page, and the page retrieved as
 * the person does (U8, corrected 2026-11-14: the shipped policy's retrieve-page, approved on its card, admitted through
 * the established admission and read through the run output read), the estate answering as `artifact` says (matching,
 * wrong, mis-sized, mislabeled bytes, or NOT_FOUND). turnId: the delivered turn; retrievalTurnId: its retrieval.
 * @param {import('node:test').TestContext} t @param {Boot} boot
 * @param {{artifact?: import('./sfx-api-fake.js').RunPlan['artifact'], retrieve?: boolean, env?: Record<string, string>, headers?: Record<string, string>, boot?: Record<string, unknown>, fetch?: (app: any) => Fetch}} [opts]
 *   retrieve: false leaves the page offered and not retrieved.
 */
export async function deliveredRun(t, boot, opts = {}) {
  const clock = { t: START };
  const { app, fake } = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD, ...opts.env }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: opts.boot });
  // The journey's catalog from the first view on: the declarations are cached per person.
  fake.setCatalog(journeyCatalog());
  const headers = opts.headers ?? {};
  /** @type {Fetch} */
  const plain = (_label, req) => app.request({ ...req, headers: { ...headers, ...req.headers } });
  const fetch = opts.fetch ? opts.fetch(app) : plain;
  const { cookie } = await signIn(app, { fetch: plain });
  assert.ok(cookie, 'the viewer signs in');
  const b = workbenchBrowser(app, fetch, { cookie: /** @type {string} */ (cookie), headers });
  const m = moves({ clock });
  fake.planRuns({ output: 'route', artifact: opts.artifact ?? 'match' });
  const objective = firstExample('workbench/input/objective.schema.json').objective;
  const start = await m.submit(b, 'objective (a delivered review)', await b.get('home', paths.home()), paths.home(), { intent: 'objective' }, { set: { objective } });
  const id = conversationIn(start.location);
  const approved = await m.submit(b, 'approve (a delivered review)', start.page, paths.conversation(id), { intent: 'approve', turn: m.offered(start.page, id, 'approve') });
  await m.runToEnd(b, 'a delivered review', id);
  void approved;
  const turn = (await app.content.list('workbench')).find((/** @type {any} */ r) => r.doc.conversationId === id)?.doc.turns.at(-1);
  assert.ok(turn?.outcome, 'the delivered turn keeps its outcome');
  const turnId = /** @type {string} */ (turn.turnId);
  const retrievalTurnId = opts.retrieve === false ? null : await m.retrieve(b, `a delivered review (${opts.artifact ?? 'match'})`, id, turnId);
  return { app, fake, browser: b, conversationId: id, turnId, retrievalTurnId, headers };
}

/**
 * Drive the workbench through every state, reporting each request through the app's fetch.
 * @param {{t: import('node:test').TestContext, boot: Boot, bootOpts?: Record<string, unknown>, fetchFor: (app: any) => Fetch} & Observers} ctx
 * @returns {Promise<{apps: any[], fakes: import('./sfx-api-fake.js').FakeSfxApi[]}>} every app and fake API it used
 */
async function driveWorkbench({ t, boot, bootOpts = {}, fetchFor, onPost, onRedirect, onState }) {
  const policy = workbenchPolicy;
  const clock = { t: START };
  const { advance, submit, state, offered, runToEnd, retrieve } = moves({ clock, onPost, onRedirect, onState });
  const objective = firstExample('workbench/input/objective.schema.json').objective;
  const title = firstExample('workbench/input/rename.schema.json').title;

  /**
   * An objective from a viewer who can't run: refused with `notice`. A view that offers such a viewer no composer
   * shows the notice it would have led to instead.
   * @param {Browser} b @param {string} label @param {Response} page @param {string} notice
   */
  const refusedObjective = async (b, label, page, notice) => {
    if (!workbenchForm(page.text, paths.home(), { intent: 'objective' })) return b.get(`${label} (no composer offered)`, paths.withQuery(paths.home(), { notice }));
    const { location } = await submit(b, label, page, paths.home(), { intent: 'objective' }, { set: { objective } });
    assert.equal(noticeIn(location), notice, `${label}: ${notice}`);
  };

  // ------------------------------------------------------------ SideFX sign-in, a viewer with the workbench role
  const { app, fake, principalId } = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: bootOpts });
  // One declared service the catalog lists, one it does not (the declarations are cached per person from the first view).
  fake.setCatalog(journeyCatalog());
  const fetch = fetchFor(app);
  const signedIn = async () => {
    const { cookie } = await signIn(app);
    assert.ok(cookie, 'the workbench viewer signs in with SideFX');
    return workbenchBrowser(app, fetch, { cookie: /** @type {string} */ (cookie) });
  };
  const admitted = () => fake.admissions.length;
  // Run state reads only: the follower's stream and the evidence reads are other operations.
  const runReads = () => fake.requests.filter((r) => r.method === 'GET' && /^\/sfx\/v1\/runs\/[^/]+$/.test(r.path)).length;
  /** The stored conversation. @param {string} id */
  const stored = async (id) => (await app.content.list('workbench')).find((/** @type {any} */ r) => r.doc.conversationId === id)?.doc;
  let b = await signedIn();

  // The home, empty; the composer's own refusals (blank; longer than the policy allows).
  let home = await b.get('home (no conversations yet)', paths.home());
  assert.equal(home.status, 200, 'the workbench home renders');
  await submit(b, 'objective (blank)', home, paths.home(), { intent: 'objective' }, { set: { objective: ' \n\t ' }, status: 422, observe: false });
  await submit(b, 'objective (too long)', home, paths.home(), { intent: 'objective' }, { set: { objective: 'x'.repeat(policy.limits.objectiveMaxChars + 1) }, status: 422 });
  assert.equal((await b.app.content.list('workbench')).length, 0, 'a refused objective starts nothing');

  // A new objective: a conversation whose turn waits for approval. Cancel it, then bring it back.
  let { page, location } = await submit(b, 'new objective', home, paths.home(), { intent: 'objective' }, { set: { objective } });
  assert.equal(noticeIn(location), 'created');
  const first = conversationIn(location);
  const at = paths.conversation(first);
  const turn1 = offered(page, first, 'approve');
  ({ page } = await submit(b, 'cancel', page, at, { intent: 'cancel', turn: turn1 }));
  ({ page } = await submit(b, 'restore', page, at, { intent: 'restore', turn: turn1 }));
  assert.equal(admitted(), 0, 'proposing, cancelling and restoring admit nothing (W1)');

  // Approve: one admission with the turn's idempotency key; the run isn't written yet, so the page polls.
  const approveFields = /** @type {URLSearchParams} */ (workbenchForm(page.text, at, { intent: 'approve', turn: turn1 }));
  ({ page, location } = await submit(b, 'approve', page, at, { intent: 'approve', turn: turn1 }));
  assert.equal(noticeIn(location), 'admitted');
  assert.equal(admitted(), 1, 'one approval admits one run (W2)');
  assert.match(String(fake.admissions[0].idempotencyKey), /^[0-9a-f-]{36}$/, 'the admission carries its idempotency key');
  assert.match(page.text, /data-wb-poll=/, 'a running conversation renders its poll hook');
  const readsAfterView = runReads();
  await state(b, 'state (within the cache interval)', first);
  assert.equal(runReads(), readsAfterView, 'a poll within stateCacheSeconds reads nothing (W4)');
  // Running; a follow-up is refused while it runs, and approving again admits nothing.
  advance(policy.stateCacheSeconds + 1);
  await state(b, 'state (running)', first);
  page = await b.get('conversation (running)', at);
  await submit(b, 'follow-up while running', page, at, { intent: 'objective' }, { set: { objective }, status: 409 });
  onPost?.('approve', 'approve again while running', Object.fromEntries(approveFields));
  const again = await b.post('approve again while running', at, approveFields);
  assert.equal(noticeIn(String(again.headers.location)), 'busy', 'a second approval of a running turn is busy');
  onRedirect?.('approve again while running', String(again.headers.location));
  await b.get('conversation (approve again while running)', String(again.headers.location));
  // A read that fails: the stored phase, marked unavailable.
  fake.setMode('down');
  advance(policy.stateCacheSeconds + 1);
  await state(b, 'state (run read unavailable)', first);
  await b.get('conversation (run read unavailable)', at);
  fake.setMode('normal');
  page = await runToEnd(b, 'first run', first);
  assert.equal(admitted(), 1, 'reading, polling and refreshing never admit (W1)');
  assert.ok(fake.requests.some((r) => /^\/sfx\/v1\/runs\/[^/]+\/output$/.test(r.path)), 'an ended run has its output read');
  await state(b, 'state (completed)', first);
  // Its review: OV3's own output names no page (none); its evidence was read once at its end.
  await b.get('review (no page named)', paths.review(first));

  // Follow-ups: one proposed, a second supersedes it; the second fails.
  ({ page } = await submit(b, 'follow-up', page, at, { intent: 'objective' }, { set: { objective: `${objective} Then group them by owner.` } }));
  ({ page } = await submit(b, 'follow-up superseding a proposed one', page, at, { intent: 'objective' }, { set: { objective: `${objective} Then list the owners.` } }));
  fake.planRuns({ states: ['running', 'failed'] });
  ({ page } = await submit(b, 'approve (a run that fails)', page, at, { intent: 'approve', turn: offered(page, first, 'approve') }));
  page = await runToEnd(b, 'failed run', first);

  // Two approvals of one turn at once: exactly one admission (W2).
  fake.planRuns();
  ({ page } = await submit(b, 'follow-up (approved twice at once)', page, at, { intent: 'objective' }, { set: { objective: `${objective} Once more.` } }));
  const twice = /** @type {URLSearchParams} */ (workbenchForm(page.text, at, { intent: 'approve', turn: offered(page, first, 'approve') }));
  const before = admitted();
  b = await signedIn(); // a fresh session, so neither post waits on a recheck
  onPost?.('approve', 'approve (first of two at once)', Object.fromEntries(twice));
  onPost?.('approve', 'approve (second of two at once)', Object.fromEntries(twice));
  const both = await Promise.all([b.post('approve (first of two at once)', at, twice), b.post('approve (second of two at once)', at, twice)]);
  const notices = both.map((r) => noticeIn(String(r.headers.location))).sort();
  assert.equal(admitted(), before + 1, 'two approvals of one turn admit one run (W2)');
  assert.ok(notices.includes('admitted') && notices.some((n) => n === 'busy' || n === 'conflict'), `one approval admits, the other doesn't (${notices.join(', ')})`);
  both.forEach((r, i) => onRedirect?.(`approve (${i + 1} of two at once)`, String(r.headers.location)));
  page = await runToEnd(b, 'run approved twice at once', first);

  // Rename; move into a project and back out, each with its Undo; pin, Undo, pin again.
  ({ page } = await submit(b, 'rename', page, at, { intent: 'rename' }, { set: { title } }));
  const target = workbenchForms(page.text, at, 'move').map((f) => String(f.get('project'))).find((p) => p !== 'none');
  assert.ok(target, 'the conversation can be moved into a project');
  ({ page, location } = await submit(b, 'move into a project', page, at, { intent: 'move', project: target }));
  assert.equal(noticeIn(location), 'moved');
  ({ page, location } = await submit(b, 'undo the move', page, at, { intent: 'move', project: 'none' }));
  assert.equal(noticeIn(location), 'removed');
  ({ page } = await submit(b, 'undo taking it out', page, at, { intent: 'move', project: target }));
  ({ page } = await submit(b, 'pin', page, at, { intent: 'pin', pinned: 'true' }));
  ({ page } = await submit(b, 'undo the pin', page, at, { intent: 'pin', pinned: 'false' }));
  ({ page } = await submit(b, 'pin again', page, at, { intent: 'pin', pinned: 'true' }));

  // The project's page, and a conversation started there; the projects and capability-group pages.
  const project = await b.get('project page', paths.project(target));
  ({ page, location } = await submit(b, 'objective in a project', project, paths.project(target), { intent: 'objective' }, { set: { objective: `${objective} For this project.` } }));
  const inProject = conversationIn(location);
  assert.equal((await b.app.content.list('workbench')).find((/** @type {any} */ r) => r.doc.conversationId === inProject)?.doc.projectId, target, 'a conversation started on a project page starts in it');
  await b.get('projects page', paths.projects());
  await b.get('capability groups page', paths.capabilities());

  // The network page: the catalog unavailable, then read with the viewer's session, then reused (cached).
  fake.setMode('down');
  await b.get('network (catalog unavailable)', paths.network());
  fake.setMode('normal');
  await b.get('network', paths.network());
  const catalogReads = fake.requests.filter((r) => r.path === '/sfx/v1/circuits').length;
  await b.get('network (catalog reused)', paths.network());
  assert.equal(fake.requests.filter((r) => r.path === '/sfx/v1/circuits').length, catalogReads, 'the catalog is reused for catalogCacheSeconds');

  // ---------------------------------------------------------- the journey (docs/gcp-integration-plan.md J1–J4, M1)
  const journeyStart = admitted();
  const [notDeclared, declared] = workbenchServices;
  const input = firstExample('workbench/input/service.schema.json').input;
  /** The latest admission's fake run. */
  const latestRun = () => /** @type {import('./sfx-api-fake.js').FakeRun} */ (fake.admissions.at(-1));
  /** The observation the state answer gives a conversation's running turn. @param {string} label @param {string} id */
  const observation = async (label, id) => (await state(b, label, id)).turns.find((/** @type {any} */ x) => !x.terminal)?.observation;
  /**
   * Start, approve and open one objective run under `plan`: the page view starts its follower.
   * @param {string} label @param {Partial<import('./sfx-api-fake.js').RunPlan>} plan
   */
  const started = async (label, plan) => {
    fake.planRuns(plan);
    const s = await submit(b, `objective (${label})`, await b.get(`home (${label})`, paths.home()), paths.home(), { intent: 'objective' }, { set: { objective: `${objective} (${label})` } });
    const id = conversationIn(s.location);
    await submit(b, `approve (${label})`, s.page, paths.conversation(id), { intent: 'approve', turn: offered(s.page, id, 'approve') });
    return id;
  };

  if (declared) {
    // A declared service, chosen: its chip and input in the composer, the objective composed in its words, the scope
    // read from its declaration; then approved, followed by its stream to the end, and its review.
    fake.planRuns({ output: 'route', nested: declared.capabilityId, artifact: 'match' });
    const chosen = await b.get('home (a declared service chosen)', paths.withQuery(paths.home(), { service: declared.id }));
    await submit(b, 'service (an input outside its rule)', chosen, paths.home(), { intent: 'service', service: declared.id }, { set: { input: 'x'.repeat(declared.input.maxLength + 1) }, status: 422, observe: false });
    ({ page, location } = await submit(b, 'service (declared)', chosen, paths.home(), { intent: 'service', service: declared.id }, { set: { input } }));
    assert.equal(noticeIn(location), 'created');
    const journey = conversationIn(location);
    const jat = paths.conversation(journey);
    assert.equal((await stored(journey))?.turns[0].service?.serviceId, declared.id, 'the turn records the service it was composed from');
    ({ page } = await submit(b, 'approve (a declared service)', page, jat, { intent: 'approve', turn: offered(page, journey, 'approve') }));
    await until(async () => (await stored(journey))?.turns.at(-1)?.progress, 'the follower wrote the running turn\'s progress');
    assert.equal(await observation('state (following)', journey), 'following');
    await b.get('conversation (followed)', jat);
    page = await runToEnd(b, 'a declared service\'s run', journey);
    const done = (await stored(journey))?.turns.at(-1);
    assert.ok(done?.outcome && done?.evidence, 'a finished run keeps its outcome and its evidence');
    // U8: the page retrieved through the estate's declared capability, approved on its card; then the review's tabs, of the
    // delivered turn and of its retrieval (the latest finished turn, which shows the page of the turn it is about).
    const retrieval = await retrieve(b, 'the page verified', journey, done.turnId);
    const kept = (await stored(journey))?.turns.find((/** @type {any} */ x) => x.turnId === retrieval);
    assert.ok(kept?.result && kept.result.output === undefined, 'a retrieval keeps no output: the bytes are never stored (GD3)');
    for (const tab of ['page', 'basis', 'timing']) await b.get(`review (${tab}, the page verified)`, paths.withQuery(paths.review(journey), { tab, turn: done.turnId }));
    await b.get('review (page, the retrieval itself)', paths.withQuery(paths.review(journey), { tab: 'page' }));
    // A follow-up from the service, where the conversation's composer offers it.
    const offeredHere = await b.get('conversation (a service chosen)', paths.withQuery(jat, { service: declared.id }));
    if (workbenchForm(offeredHere.text, jat, { intent: 'service', service: declared.id })) await submit(b, 'service (a follow-up)', offeredHere, jat, { intent: 'service', service: declared.id }, { set: { input } });
  }
  if (notDeclared && declared) {
    // A service whose capability the catalog does not list: shown as such, and it cannot start (a view that offers
    // no start for it shows only that).
    const chosen = await b.get('home (a service not declared chosen)', paths.withQuery(paths.home(), { service: notDeclared.id }));
    if (workbenchForm(chosen.text, paths.home(), { intent: 'service', service: notDeclared.id })) {
      await submit(b, 'service (not declared)', chosen, paths.home(), { intent: 'service', service: notDeclared.id }, { set: { input }, status: 422 });
    }
  }

  // A stream that drops: the follower reconnects after its cursor, and follows on.
  const dropping = await started('a stream that drops', { stream: 'drop' });
  await b.get('conversation (following after a drop)', paths.conversation(dropping));
  await until(() => latestRun().streams >= 2, 'the follower reconnected after the drop');
  await state(b, 'state (resumed after a drop)', dropping);
  await runToEnd(b, 'a run whose stream dropped', dropping);
  // A stream the API cannot serve: reconnecting, then unavailable after retrySeconds; the run is still read.
  const busy = await started('a stream that cannot be served', { stream: 'unavailable' });
  await b.get('conversation (stream unavailable)', paths.conversation(busy));
  await until(async () => (await observation('state (reconnecting)', busy)) === 'reconnecting', 'the follower is reconnecting');
  advance(policy.observe.retrySeconds + 1);
  await until(async () => (await observation('state (stream unavailable)', busy)) === 'unavailable', 'the stream is unavailable after retrySeconds');
  await runToEnd(b, 'a run followed by its state only', busy);
  // The stream ends at the session's end: the follower stops and never reconnects with that session (X11).
  const expiring = await started('a stream ended by the session', { stream: 'session-ended' });
  await b.get('conversation (session-ended)', paths.conversation(expiring));
  await until(async () => (await observation('state (stream ended)', expiring)) === 'ended', 'the follower stopped at session-ended');
  await runToEnd(b, 'a run whose stream ended with the session', expiring);
  // A stream that never ends: bounded by observe.maxSeconds.
  const silent = await started('a stream that never ends', { stream: 'silent' });
  await b.get('conversation (a quiet stream)', paths.conversation(silent));
  await until(async () => (await stored(silent))?.turns.at(-1)?.progress, 'the follower wrote what the quiet stream sent');
  advance(policy.observe.maxSeconds + 1);
  await until(async () => (await observation('state (past maxSeconds)', silent)) === 'unavailable', 'the follower stopped at maxSeconds');
  b = await signedIn(); // the clock moved past the recheck interval
  await runToEnd(b, 'a run whose stream never ended', silent);

  // A contract-derived declaration whose failure variants share a contract-level experience, with explicit bounded success text.
  const sharedMeaning = structuredClone(examples('external/sfx-api/details.schema.json').find((/** @type {any} */ e) => e.sets?.capability_intent?.filter((/** @type {any} */ r) => r.scope === 'ROOT_SCENARIO' && r.field === 'variant').length > 1));
  const sharedVariants = sharedMeaning.sets.capability_intent.filter((/** @type {any} */ r) => r.scope === 'ROOT_SCENARIO' && r.field === 'variant');
  fake.setDeclaredReads(sharedMeaning.capabilityId, { details: sharedMeaning, scenarios: {} });
  for (const variant of sharedVariants) {
    const routed = structuredClone(examples('external/sfx-api/output.schema.json').find((/** @type {any} */ e) => e.output?.invocationResult)).output;
    routed.capabilityId = sharedMeaning.capabilityId;
    routed.invocationResult.executionTarget = sharedMeaning.capabilityId;
    routed.invocationResult.result.status = variant.value;
    const label = `a shared product contract with variant ${variant.value}`;
    const id = await started(label, { given: routed });
    await runToEnd(b, label, id);
  }

  // Outcomes and evidence: a variant the declaration gives no meaning; evidence partial, unavailable, no events kept.
  for (const [label, plan] of /** @type {const} */ ([
    ['an outcome variant without a declared meaning', { output: 'route', variant: 'NOT_RETAINED' }],
    ['a completed child with an unfinished parent', { given: structuredClone(examples('external/sfx-api/output.schema.json').find((/** @type {any} */ e) => e.output?.continuation && e.output?.invocationResult)).output }],
    // C09 (F03): a structured outcome the API validly delivered past the members the views draw (59,714 bytes, the
    // inspection's reproduction), and one whose answer is at the delivery bound: kept whole, drawn exactly in the Data view.
    ['a structured outcome past the members the views draw', { given: structuredOutput({ resultBytes: 59714 }) }],
    ['a structured outcome at the API delivery bound', { given: structuredOutput({ answerBytes: sfxApiPolicy.operations.readRunOutput.maxResponseBytes }) }],
    ['evidence partial', { events: 'digest' }],
    ['evidence unavailable', { events: 'digest', graph: 'unavailable' }],
    ['no events retained', { events: 'none' }],
    // U8: the page as the estate's retrieval answers it: other bytes, a length that differs, bytes under another digest, none.
    ['a page whose bytes differ', { output: 'route', artifact: 'wrong' }],
    ['a page that cannot be read', { output: 'route', artifact: 'length' }],
    ['a page whose bytes are mislabeled', { output: 'route', artifact: 'mislabeled' }],
    ['a page the estate does not hold', { output: 'route', artifact: 'not-found' }],
  ])) {
    const id = await started(label, plan);
    await runToEnd(b, label, id);
    const delivered = /** @type {string} */ ((await stored(id))?.turns.at(-1)?.turnId);
    if ('artifact' in plan) await retrieve(b, label, id, delivered);
    for (const tab of ['page', 'basis', 'timing']) await b.get(`review (${tab}, ${label})`, paths.withQuery(paths.review(id), { tab, turn: delivered }));
  }
  // Every admission was an approval: 4 streams, 11 outcomes and evidence, the shared-contract variants, the declared service's run and its retrieval, and 4
  // retrievals of the page as the estate answers it.
  const approvals = journeyStart + 15 + sharedVariants.length + (declared ? 2 : 0) + 4;
  assert.equal(admitted(), approvals, 'following streams, polling, reading declarations and evidence, and viewing the Page tab admit nothing (X2)');
  fake.planRuns();

  // A declared provider's inspection, captured with the viewer's bearer, and a capture while the API is down.
  const provider = workbenchProviders[0];
  if (provider) {
    const providers = await b.get('providers (not read yet)', paths.networkProviders());
    if (workbenchForm(providers.text, paths.networkProviders(), { intent: 'inspect', provider: provider.id })) {
      ({ location } = await submit(b, 'inspect (captured)', providers, paths.networkProviders(), { intent: 'inspect', provider: provider.id }));
      assert.equal(noticeIn(location), 'provider-read');
      fake.setMode('down');
      ({ location } = await submit(b, 'inspect (the API down)', await b.get('providers (read)', paths.networkProviders()), paths.networkProviders(), { intent: 'inspect', provider: provider.id }));
      fake.setMode('normal');
      assert.equal(noticeIn(location), 'unavailable');
      assert.equal(admitted(), approvals, 'a capture admits nothing (X2)');
    }
  }

  // Archive, the archived page, and restoring from it.
  ({ page } = await submit(b, 'archive', page, paths.conversation(inProject), { intent: 'archive', archived: 'true' }));
  const archived = await b.get('archived page', paths.archived());
  await submit(b, 'restore from the archive', archived, paths.conversation(inProject), { intent: 'archive', archived: 'false' });

  // The logo library (designs/marks): empty, then with the mark contract's own examples published through the app, and copies of the first
  // past one page so Show more is drawn; at one link of each kind its page draws (a set, a category, a detail, the next page) and the
  // searches (one that matches nothing, and Insert a logo's, across every set).
  await b.get('library (nothing published)', paths.libraryLogos());
  const tile = fs.readFileSync(path.join(ROOT_DIR, 'public', 'img', 'og.png'));
  const markExamples = /** @type {any} */ (contractValidator().getSchema(contractId('cms/mark.schema.json'))?.schema).examples;
  const published = [...markExamples, ...Array.from({ length: cmsPolicy.marks.pageSize }, (_, n) => ({ ...markExamples[0], id: `${markExamples[0].id}-${n + 2}` }))];
  for (const example of published) {
    const { files, publishedAt, publishedBy, onDark, ...mark } = example;
    await app.app.marks.publish({ ...mark, ...(onDark ? { onDark } : {}) }, { png: tile, ...(onDark ? { pngWhite: tile } : {}) }, { actor: 'publisher', now: () => clock.t });
  }
  const library = await b.get('library', paths.libraryLogos());
  const links = [...library.text.matchAll(/<a\b[^>]*\shref="([^"#]*\/library\/logos\?[^"#]+)"/g)].map((m) => decode(m[1]));
  for (const key of ['set', 'cat', 'mark', 'page']) {
    const link = links.find((l) => new URL(l, 'http://library').searchParams.has(key));
    assert.ok(link, `the library links to a page with ?${key}`);
    await b.get(`library: ${link}`, /** @type {string} */ (link));
  }
  await b.get('library: nothing matches', paths.withQuery(paths.libraryLogos(), { q: 'zzzz' }));
  await b.get('library: the search of Insert a logo', paths.withQuery(paths.libraryLogos(), { set: 'all', q: 'k' }));

  // Designs: none published, then the design contract's own example published through the app's store as the publish tool publishes one:
  // the list, a search that matches nothing, and the design framed at each of its pages. What it serves at the designs endpoint is the
  // design's, under its own class (test/helpers/responses.js observes it); its behavior is test/invariants/designs-published.test.js's.
  await b.get('designs (nothing published)', paths.designs());
  const design = await publishedDesign(app, () => clock.t);
  await b.get('designs', paths.designs());
  await b.get('designs: nothing matches', paths.withQuery(paths.designs(), { q: 'zzzz' }));
  await b.get('design', paths.design(design.name));
  for (const page of design.pages.filter(Boolean)) await b.get(`design: ${page}`, paths.withQuery(paths.design(design.name), { page }));

  // Delete: the confirmation, then the conversation is gone.
  const confirm = await b.get('delete confirmation', paths.withQuery(paths.conversation(inProject), { confirm: 'delete' }));
  ({ location } = await submit(b, 'delete', confirm, paths.conversation(inProject), { intent: 'delete', confirm: 'delete' }));
  assert.equal(noticeIn(location), 'deleted');
  assert.equal((await b.get('deleted conversation', paths.conversation(inProject))).status, 404, 'a deleted conversation is gone');

  // An ended run without output, kept without one.
  fake.planRuns({ output: 'not-found' });
  ({ page, location } = await submit(b, 'objective (a run without output)', await b.get('home', paths.home()), paths.home(), { intent: 'objective' }, { set: { objective: `${objective} Without output.` } }));
  const bare = conversationIn(location);
  ({ page } = await submit(b, 'approve (a run without output)', page, paths.conversation(bare), { intent: 'approve', turn: offered(page, bare, 'approve') }));
  await runToEnd(b, 'run without output', bare);
  fake.planRuns();

  // Refused (429), uncertain (no answer; a 5xx), and ended (401): each from a fresh session, so the post makes no recheck.
  // Start this separate journey after the prior admissions' rolling hour; the limit is exercised below with its own policy.
  advance(60 * 60 + 1);
  /** @param {string} label @param {import('./sfx-api-fake.js').FakeMode | 'revoked'} failure @param {string} notice */
  const failedAdmission = async (label, failure, notice) => {
    b = await signedIn();
    const start = await submit(b, `objective (${label})`, await b.get(`home (${label})`, paths.home()), paths.home(), { intent: 'objective' }, { set: { objective: `${objective} (${label})` } });
    const id = conversationIn(start.location);
    const count = admitted();
    if (failure === 'revoked') for (const bearer of fake.sessions.keys()) fake.revoke(bearer);
    else fake.setMode(failure);
    const done = await submit(b, `approve (${label})`, start.page, paths.conversation(id), { intent: 'approve', turn: offered(start.page, id, 'approve') });
    fake.setMode('normal');
    assert.equal(noticeIn(done.location), notice, `an admission ${label} is ${notice}`);
    assert.equal(admitted(), count, `the API admitted nothing (${label})`);
    return id;
  };
  await failedAdmission('refused by the API', 'throttled', 'refused');
  await failedAdmission('with no answer', 'down', 'uncertain');
  await failedAdmission('answered with a 5xx', 'unavailable', 'uncertain');
  await failedAdmission('after the API ended the session', 'revoked', 'ended');
  b = await signedIn();

  // A turn left admitting by a restart is recorded uncertain once admittingMaxSeconds pass; an unknown
  // conversation and another person's answer 404 alike (W6).
  const example = firstExample('workbench/conversation.schema.json');
  const stuckId = 'cstuck0000001';
  const exampleTurn = example.turns[0];
  const stuck = {
    ...example,
    id: `p${principalId.toLowerCase().replace(/-/g, '')}.${stuckId}`,
    principalId: principalId.toLowerCase(),
    conversationId: stuckId,
    createdAt: new Date(clock.t - 600_000).toISOString(),
    updatedAt: new Date(clock.t - 600_000).toISOString(),
    turns: [{ turnId: exampleTurn.turnId, objective: exampleTurn.objective, phase: 'admitting', createdAt: new Date(clock.t - 600_000).toISOString(), idempotencyKey: exampleTurn.idempotencyKey, approvedAt: new Date(clock.t - (policy.admittingMaxSeconds + 1) * 1000).toISOString() }],
  };
  await b.app.content.put('workbench', stuck.id, stuck);
  await b.get('conversation (a turn left admitting)', paths.conversation(stuckId));
  assert.equal((await b.app.content.get('workbench', stuck.id))?.doc.turns[0].phase, 'uncertain', 'a turn left admitting is recorded uncertain');
  await b.app.content.put('workbench', example.id, example);
  assert.equal((await b.get('another person\'s conversation', paths.conversation(example.conversationId))).status, 404, 'another person\'s conversation is not found');
  assert.equal((await b.get('another person\'s run state', paths.state(example.conversationId))).status, 404, 'another person\'s run state is not found');
  assert.equal((await b.get('another person\'s review', paths.review(example.conversationId))).status, 404, 'another person\'s review is not found');
  assert.equal((await b.get('an unknown conversation', paths.conversation('c000000000000'))).status, 404, 'an unknown conversation is not found');
  page = await b.get('conversation (own)', at);
  const rename = /** @type {URLSearchParams} */ (workbenchForm(page.text, at, { intent: 'rename' }));
  onPost?.('rename', 'rename another person\'s conversation', Object.fromEntries(rename));
  assert.equal((await b.post('rename another person\'s conversation', paths.conversation(example.conversationId), rename)).status, 404, 'another person\'s conversation can\'t be changed');

  // Forms left open too long: the objective is shown again; any other post changes nothing.
  const staleHome = await b.get('home (a form left open)', paths.home());
  const staleConversation = await b.get('conversation (a form left open)', at);
  advance(httpPolicy.formTokens.maxAgeSeconds + 1);
  b = await signedIn();
  await submit(b, 'objective (form left open too long)', staleHome, paths.home(), { intent: 'objective' }, { set: { objective }, status: 422 });
  await submit(b, 'follow-up (form left open too long)', staleConversation, at, { intent: 'objective' }, { set: { objective }, status: 422 });
  ({ location } = await submit(b, 'rename (form left open too long)', staleConversation, at, { intent: 'rename' }, { set: { title: 'Not applied' } }));
  assert.equal(noticeIn(location), 'expired');
  await b.get('home (a day later)', paths.home());

  // View publication and previews use the editor's retained outcomes. This observation run goes through the same
  // forms and store used by the workbench, and past conversations pick up the publication on their next read.
  assert.equal((await b.get('Views (workbench role only)', paths.views())).status, 403);
  const editor = await bootIdentity(t, boot, { roles: ['workbench', 'views'], now: () => clock.t, boot: bootOpts });
  const edit = workbenchBrowser(editor.app, fetchFor(editor.app), { cookie: /** @type {string} */ ((await signIn(editor.app)).cookie) });
  const viewExamples = examples('workbench/outcome-view.schema.json');
  const samples = examples('workbench/outcome-model.schema.json', '#/$defs/sample');
  const replies = [...samples.map((/** @type {unknown} */ value) => JSON.stringify(value)), ...examples('workbench/defs.schema.json', '#/$defs/result/properties/output/properties/reply')];
  const keptId = example.conversationId;
  const retained = { ...example, id: `p${editor.principalId.toLowerCase().replace(/-/g, '')}.${keptId}`, principalId: editor.principalId.toLowerCase(), turns: replies.map((/** @type {string} */ reply, /** @type {number} */ i) => ({
    ...exampleTurn,
    turnId: `t${i.toString(36).padStart(10, '0')}`,
    result: { ...exampleTurn.result, output: { ...exampleTurn.result.output, reply } },
  })) };
  // C09: a turn that kept the final capability's structured outcome whole (the second sample outcome), OV3's reply beside
  // it: the editor's samples and the conversation's page draw it as kept, from its own document.
  const structuredSample = samples[samples.length - 1];
  const structuredJson = JSON.stringify(structuredSample);
  const structuredDoc = {
    id: `p${editor.principalId.toLowerCase().replace(/-/g, '')}.${exampleTurn.runId}`,
    principalId: editor.principalId.toLowerCase(),
    runId: exampleTurn.runId,
    readAt: exampleTurn.result.readAt,
    outputDigest: exampleTurn.result.digest,
    pointer: workbenchPolicy.retained.structuredPointer,
    digest: `sha256:${crypto.createHash('sha256').update(structuredJson, 'utf8').digest('hex')}`,
    bytes: Buffer.byteLength(structuredJson),
    contractId: structuredSample.contractId,
    json: structuredJson,
  };
  await editor.app.content.put('retained-outcomes', structuredDoc.id, structuredDoc, { ifMatch: null });
  retained.turns.push(
    { ...exampleTurn, turnId: `t${retained.turns.length.toString(36).padStart(10, '0')}`, result: { ...exampleTurn.result, output: { ...exampleTurn.result.output, structured: { digest: structuredDoc.digest, bytes: structuredDoc.bytes, contractId: structuredSample.contractId } } } },
  );
  const structuredTurn = retained.turns[retained.turns.length - 1];
  await editor.app.content.put('workbench', retained.id, retained);
  const foreign = { ...example, turns: [{ ...exampleTurn, result: { ...exampleTurn.result, output: { ...exampleTurn.result.output, reply: replies[0] } } }] };
  await editor.app.content.put('workbench', foreign.id, foreign);
  await edit.get('network (views role)', paths.network());
  await edit.get('Views (contracts seen)', paths.views());
  await edit.get('outcomes before publication', paths.conversation(keptId));
  const foreignSample = paths.withQuery(paths.view(viewExamples[0].contractId), { sample: exampleTurn.turnId });
  assert.equal((await edit.get('another person’s outcome as a sample', foreignSample)).status, 404);

  for (const declaration of viewExamples) {
    const id = declaration.contractId;
    const selected = retained.turns.find((/** @type {any} */ t) => t.result.output.reply.includes(`"${id}"`));
    assert.ok(selected, 'each declaration example has an outcome sample');
    const action = paths.withQuery(paths.view(id), { sample: selected.turnId });
    const fresh = await edit.get('new view editor', action);
    assert.equal(fresh.status, 200);
    const save = firstExample('workbench/input/view-save.schema.json').intent;
    const publish = firstExample('workbench/input/view-publish.schema.json').intent;
    await submit(edit, 'preview an unsaved draft', fresh, action, { intent: save }, { status: 200, set: { declaration: JSON.stringify(declaration), mode: 'preview' } });
    const saved = await submit(edit, 'save an outcome view draft', fresh, action, { intent: save }, { set: { declaration: JSON.stringify(declaration) } });
    assert.equal(noticeIn(saved.location), 'view-saved');
    const published = await submit(edit, 'publish an outcome view', saved.page, action, { intent: publish });
    assert.equal(noticeIn(published.location), 'view-published');
    const stale = await submit(edit, 'save from a stale editor', fresh, action, { intent: save }, { set: { declaration: JSON.stringify(declaration) } });
    assert.equal(noticeIn(stale.location), 'view-conflict');
  }
  // A view previewed against a turn's kept structured outcome as its sample (C09: the editor's sample is the outcome the
  // conversation draws, whole).
  const structuredView = viewExamples.find((/** @type {any} */ v) => v.contractId === structuredSample.contractId);
  if (structuredView) assert.equal((await edit.get('view editor (a kept structured outcome as its sample)', paths.withQuery(paths.view(structuredView.contractId), { sample: structuredTurn.turnId }))).status, 200, 'a turn\'s kept structured outcome is a preview sample');
  await edit.get('Views (published)', paths.views());
  await edit.get('outcomes after publication', paths.conversation(keptId));

  const firstView = viewExamples[0];
  const original = retained.turns[0];
  const changed = JSON.parse(original.result.output.reply);
  delete changed[firstView.outcomeStatus.pointer.slice(1)];
  const mismatched = { ...retained, turns: [{ ...original, result: { ...original.result, output: { ...original.result.output, reply: JSON.stringify(changed) } } }, ...retained.turns.slice(1)] };
  await editor.app.content.put('workbench', retained.id, mismatched);
  await edit.get('outcome whose required binding is missing', paths.conversation(keptId));
  const current = await editor.app.content.get('views', firstView.contractId);
  assert.ok(current, 'publication created the outcome view');
  const editorPath = paths.view(firstView.contractId);
  const history = await edit.get('view revision history', paths.viewHistory(firstView.contractId));
  assert.equal(history.status, 200);
  const oldest = current.doc.view.revision - 1;
  const revision = await edit.get('a view revision', paths.viewRevision(firstView.contractId, oldest));
  const restore = firstExample('workbench/input/view-restore.schema.json').intent;
  const archive = firstExample('workbench/input/view-archive.schema.json').intent;
  const restored = await submit(edit, 'restore an earlier view revision', revision, editorPath, { intent: restore });
  assert.equal(noticeIn(restored.location), 'view-restored');
  const archivePath = paths.withQuery(editorPath, { sample: original.turnId });
  const archivedView = await submit(edit, 'archive the outcome view', restored.page, archivePath, { intent: archive });
  assert.equal(noticeIn(archivedView.location), 'view-archived');
  await edit.get('outcome after view archive', paths.conversation(keptId));
  assert.equal(editor.fake.admissions.length, 0, 'outcome view reads, previews and edits admit nothing');

  // A viewer without a SideFX session (break-glass): the workbench, but nothing can run or be kept.
  const glass = workbenchBrowser(app, fetch, { auth: breakGlassAuth(app) });
  home = await glass.get('break-glass: home', paths.home());
  assert.equal(home.status, 200, 'a break-glass viewer sees the workbench');
  await refusedObjective(glass, 'break-glass: objective', home, 'needs-identity');
  await glass.get('break-glass: network', paths.network());
  await glass.get('break-glass: archived', paths.archived());
  assert.equal((await glass.get('break-glass: a conversation', at)).status, 404, 'a viewer without a SideFX identity has no conversations');

  // SideFX sign-in off: nothing can run.
  const off = await boot(t, { ...bootOpts, env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t });
  const offGlass = workbenchBrowser(off, fetchFor(off), { auth: breakGlassAuth(off) });
  home = await offGlass.get('sign-in off: home', paths.home());
  await refusedObjective(offGlass, 'sign-in off: objective', home, 'disabled');
  await offGlass.get('sign-in off: network', paths.network());
  await offGlass.get('sign-in off: project', paths.project(target));

  // Limits (W7), with a policy of two conversations, one turn each and one admission an hour.
  const tight = testWorkbenchPolicy({ limits: { conversationsPerPrincipal: 2, turnsPerConversation: 1, admissionsPerHour: 1 } });
  const limits = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: { ...bootOpts, workbenchPolicy: tight } });
  const lb = workbenchBrowser(limits.app, fetchFor(limits.app), { cookie: /** @type {string} */ ((await signIn(limits.app)).cookie) });
  const limitHome = await lb.get('limits: home', paths.home());
  const one = await submit(lb, 'limits: first conversation', limitHome, paths.home(), { intent: 'objective' }, { set: { objective } });
  const oneId = conversationIn(one.location);
  const limit = tight.retained.replyMaxChars;
  limits.fake.planRuns({ reply: '🌐'.repeat(limit + 1) });
  await submit(lb, 'limits: first approval', one.page, paths.conversation(oneId), { intent: 'approve', turn: offered(one.page, oneId, 'approve') });
  const two = await submit(lb, 'limits: second conversation', limitHome, paths.home(), { intent: 'objective' }, { set: { objective } });
  const twoId = conversationIn(two.location);
  const capped = await submit(lb, 'limits: second approval this hour', two.page, paths.conversation(twoId), { intent: 'approve', turn: offered(two.page, twoId, 'approve') });
  assert.equal(noticeIn(capped.location), 'limit-admissions');
  assert.equal(limits.fake.admissions.length, 1, 'the hourly limit admits nothing more');
  await submit(lb, 'limits: a third conversation', limitHome, paths.home(), { intent: 'objective' }, { set: { objective }, status: 422 });
  await submit(lb, 'limits: a second turn', capped.page, paths.conversation(twoId), { intent: 'objective' }, { set: { objective }, status: 422 });
  assert.equal((await limits.app.content.list('workbench')).length, 2, 'the conversation limit keeps two');
  await runToEnd(lb, 'limits: clipped reply', oneId);
  const finished = (await limits.app.content.list('workbench')).find((row) => row.doc.conversationId === oneId)?.doc.turns[0].result?.output;
  assert.equal(Array.from(finished?.reply ?? '').length, limit, 'the retained reply is clipped by Unicode code points');
  assert.equal(finished?.replyOmitted, 1, 'the finished turn records the omitted characters');

  return { apps: [app, off, limits.app, editor.app], fakes: [fake, limits.fake, editor.fake] };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<any>,
 *   bootReal: Boot,
 * }} ctx
 */
export async function renderWorkbenchAdminPages({ t, grab, bootReal }) {
  await driveWorkbench({ t, boot: bootReal, fetchFor: (app) => (label, req) => grab(app, `workbench: ${label}`, req) });
}

/**
 * The delivered documents the review's page route serves (inline and as a download) for a page whose bytes match the
 * outcome's digest, with their headers: G2 checks each against its own response class. They are never among the
 * rendered pages, whose CSP is the site's.
 * @param {{t: import('node:test').TestContext, bootReal: Boot}} ctx
 * @returns {Promise<{label: string, status: number, html: string, headers: import('node:http').IncomingHttpHeaders}[]>}
 */
export async function renderDeliveredDocuments({ t, bootReal }) {
  const { browser, conversationId, turnId } = await deliveredRun(t, bootReal);
  const out = [];
  for (const [label, query] of /** @type {const} */ ([['inline', { turn: turnId }], ['download', { turn: turnId, download: '1' }]])) {
    const res = await browser.get(`delivered document (${label})`, paths.withQuery(paths.reviewPage(conversationId), query));
    out.push({ label: `workbench: delivered document (${label})`, status: res.status, html: res.text, headers: res.headers });
  }
  return out;
}

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/**
 * @param {{t: import('node:test').TestContext, add: (contract: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchAdmin({ t, add }) {
  /** @type {{key: string, ctx: any}[]} */
  const seen = [];
  const real = defaultViewLoader();
  /** @param {string} key */
  const loadView = async (key) => {
    const mod = await real(key);
    return { default: (/** @type {any} */ ctx) => (seen.push({ key, ctx }), mod.default(ctx)) };
  };
  /** Every distinct conversation document the stores held during the observation run. @type {Map<string, any>} */
  const stored = new Map();
  /** Every distinct retained structured outcome the store held (workbench/retained-outcome), by its key. @type {Map<string, any>} */
  const retainedStore = new Map();
  /** Every distinct provider inspection the stores held. @type {Map<string, any>} */
  const inspections = new Map();
  /** Every distinct outcome view record and revision the stores held. @type {Map<'views'|'view-revisions', Map<string, any>>} */
  const storedViews = new Map([['views', new Map()], ['view-revisions', new Map()]]);
  /** @param {string} label @param {string} location */
  const query = (label, location) =>
    add('query/workbench.schema.json', label, readQuery(/** @type {any} */ (querySchemas).workbench, /** @type {any} */ (queryValidators).workbench, new URL(location, 'http://redirect.invalid').searchParams));

  const { apps, fakes } = await driveWorkbench({
    t,
    boot: startApp,
    bootOpts: { loadView, publicDir: PUBLIC_DIR, captureLogs: true },
    fetchFor: (app) => {
      const snapshot = async () => {
        for (const { doc } of await app.content.list('workbench')) stored.set(JSON.stringify(doc), doc);
        for (const { doc } of await app.content.list('retained-outcomes')) retainedStore.set(doc.id, doc);
        for (const { doc } of await app.content.list('inspections')) inspections.set(JSON.stringify(doc), doc);
        for (const [collection, records] of storedViews) {
          for (const { doc } of await app.content.list(collection)) records.set(JSON.stringify(doc), doc);
        }
      };
      return async (label, req) => {
        // What the store holds before and after each request: every phase a turn passes through on the way.
        await snapshot();
        const res = await app.request(req);
        for (const m of res.text.matchAll(/\shref="([^"#]*)"/g)) {
          const href = decode(m[1]);
          if (href.startsWith(endpoints.adminWorkbench) && href.includes('?')) query(`${label}: link ${href}`, href);
        }
        await snapshot();
        return res;
      };
    },
    onPost: (intent, label, body) => add(`workbench/input/${intent}.schema.json`, `${label}: the post the rendered form makes`, body),
    onRedirect: (label, location) => query(`${location} (redirect after ${label})`, location),
    onState: (label, body) => add('workbench/state.schema.json', `workbench ${label}`, body),
  });
  // A hostile query: nothing it carries survives the contract.
  query('hostile notice, from and confirm', `${paths.home()}?${new URLSearchParams({ notice: '<script>', from: '../elsewhere', confirm: 'yes' })}`);

  [...stored.values()].forEach((doc, i) => add('workbench/conversation.schema.json', `workbench: stored conversation ${i + 1} (${doc.conversationId}: ${doc.turns.map((/** @type {any} */ x) => x.phase).join(', ')})`, doc));
  for (const [collection, records] of storedViews) {
    const file = collection === 'views' ? 'workbench/view-record.schema.json' : 'workbench/view-revision.schema.json';
    for (const doc of records.values()) add(file, `workbench: ${collection}/${doc.id} revision ${doc.view.revision}`, doc);
  }
  const phases = new Set([...stored.values()].flatMap((doc) => doc.turns.map((/** @type {any} */ x) => x.phase)));
  assert.deepEqual([...phases].sort(), ['admitting', 'cancelled', 'completed', 'failed', 'ready', 'refused', 'running', 'superseded', 'uncertain'], 'the observation run stored a turn in every phase');
  [...retainedStore.values()].forEach((doc, i) => add('workbench/retained-outcome.schema.json', `workbench: kept structured outcome ${i + 1} (${doc.id}, ${doc.bytes} bytes)`, doc));
  [...inspections.values()].forEach((doc, i) => add('workbench/inspection.schema.json', `workbench: stored inspection ${i + 1} (${doc.id})`, doc));
  // Every bound of policy/workbench v2 holds on what the observation run stored (X4), and a capture keeps only the result sets the
  // policy allows: never the raw SQL or the model prompts an inspection answers beside them.
  const { observe, evidence, inspection } = workbenchPolicy;
  for (const doc of stored.values()) {
    for (const x of doc.turns) {
      if (x.progress) assert.ok(x.progress.steps.length <= observe.stepsMax && x.progress.kept.length <= observe.keptMax, `${doc.conversationId}: progress within observe.stepsMax and keptMax`);
      if (x.evidence) assert.ok((x.evidence.basis ?? []).length <= evidence.basisMax && (x.evidence.timing?.steps ?? []).length <= evidence.timingStepsMax && (x.evidence.attempts ?? []).length <= evidence.attemptsMax, `${doc.conversationId}: evidence within its bounds`);
      if (x.outcome) assert.ok(x.outcome.fields.length <= evidence.fieldsMax, `${doc.conversationId}: outcome within evidence.fieldsMax`);
    }
  }
  assert.ok([...stored.values()].some((doc) => doc.turns.some((/** @type {any} */ x) => x.progress && x.evidence && x.outcome)), 'the observation run stored a followed run with its outcome and evidence');
  for (const doc of inspections.values()) {
    assert.ok(doc.sections.length <= inspection.sectionsMax, `${doc.id}: within inspection.sectionsMax`);
    for (const s of doc.sections) {
      assert.ok(inspection.resultSets.includes(s.key), `${doc.id}: only an allowed result set is kept (${s.key})`);
      assert.ok(s.rows.length <= inspection.rowsMax && s.rows.every((/** @type {any} */ r) => Array.from(r.value).length <= inspection.valueMaxChars), `${doc.id}: ${s.key} within inspection.rowsMax and valueMaxChars`);
    }
  }
  if (workbenchProviders.length) assert.ok([...inspections.values()].some((doc) => doc.truncated), 'a capture past its bounds is kept truncated and says so');

  /** @param {string} file */
  const schemaOf = (file) => /** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema;
  // A declared action's admission is its own body contract's (external/sfx-api/action-<id>, by the capability it pins);
  // every other admission is the OV3 entry's (A1; U8: the Page tab's retrieval).
  const actionBodies = new Map(Object.keys(schemaOf('policy/workbench.schema.json').properties.actions.properties).map((id) => [schemaOf(`external/sfx-api/action-${id}.schema.json`).properties.subject.const, `external/sfx-api/action-${id}.schema.json`]));
  // What a retrieval's run output carries is the estate's retained artifact (external/sfx-estate/retained-artifact, U8).
  const artifactContract = schemaOf('external/sfx-estate/retained-artifact.schema.json').examples[0].contractId;
  for (const [n, fake] of fakes.entries()) {
    fake.requests.filter((r) => r.method === 'POST' && r.path === '/sfx/v1/runs').forEach((r, i) => add(actionBodies.get(/** @type {any} */ (r.body)?.subject) ?? 'external/sfx-api/admission.schema.json', `workbench fake ${n + 1}: admission ${i + 1} the website sent`, r.body));
    fake.answers.forEach((a, i) => {
      const contract = a.mode === 'garbage' || a.mode === 'html502' ? null : answerContract(a);
      if (contract) add(contract, `workbench fake ${n + 1}: answer ${i + 1}: ${a.method} ${a.path} ${a.status} (${a.mode})`, a.body);
      const output = /** @type {any} */ (a.body)?.output;
      if (contract === 'external/sfx-api/output.schema.json' && output?.contractId === artifactContract) add('external/sfx-estate/retained-artifact.schema.json', `workbench fake ${n + 1}: answer ${i + 1}: the retrieval's retained artifact`, output);
    });
    observeFrames(fake, `workbench fake ${n + 1}`, add);
  }
  for (const [i, app] of apps.entries()) {
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-home', 'workbench-conversation', 'workbench-review', 'workbench-project', 'workbench-projects', 'workbench-capabilities', 'workbench-network', 'workbench-archived', 'workbench-views', 'workbench-view-editor', 'workbench-view-history']) assert.ok(keys.has(key), `the observation run rendered ${key}`);
  const outcomes = new Set();
  for (const { key, ctx } of seen) {
    add('page-context.schema.json', `workbench: ctx for view "${key}" at ${ctx.path}`, ctx);
    if (ctx.data?.editor?.preview) add('workbench/outcome-model.schema.json', `workbench: preview for ${ctx.path}`, ctx.data.editor.preview);
    for (const turn of ctx.data?.conversation?.turns ?? []) {
      if (turn.outcome) {
        outcomes.add(turn.outcome.kind);
        add('workbench/outcome-model.schema.json', `workbench: outcome for turn ${turn.turnId}`, turn.outcome);
      }
      if (turn.reply) add('workbench/outcome-model.schema.json', `workbench: reply beside the structured outcome of turn ${turn.turnId}`, turn.reply);
    }
  }
  const model = /** @type {any} */ (contractValidator().getSchema(contractId('workbench/outcome-model.schema.json')))?.schema;
  assert.deepEqual([...outcomes].sort(), model.oneOf.map((/** @type {any} */ branch) => branch.properties.kind.const).sort(), 'the workbench renders every outcome state');

  // Architectural continuity over the same real HTTP journey; no second observation tests or
  // capability-specific fixture. Join only accepted output answers to the run
  // that actually retained and rendered them. Rules live in the observed schema.
  const outputContract = contractValidator().getSchema(contractId('external/sfx-api/output.schema.json'));
  const accepted = fakes.flatMap((fake) => fake.answers.filter((answer) => answerContract(answer) === 'external/sfx-api/output.schema.json' && outputContract?.(answer.body)));
  for (const { label, value } of continuityOf({ answers: accepted, declarations: fakes.flatMap(fake => fake.answers.filter(answer => answerContract(answer) === 'external/sfx-api/details.schema.json').map(answer => answer.body)), stored: [...stored.values()], retained: retainedStore, seen })) add('observed/consumer-outcome-continuity.schema.json', label, value);
}
