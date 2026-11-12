// @ts-check
/**
 * The signed-in workbench in the crawls (docs/workbench-plan.md): every page state the workbench renders,
 * driven through HTTP against the fake API (sfx-api-fake.js serves runs) with SideFX sign-in enabled, plus a
 * viewer without a SideFX session (break-glass) and SideFX sign-in off.
 *
 *   renderWorkbenchAdminPages  every page state, for G2 and the rendered-classes contract via real-app.js
 *   observeWorkbenchAdmin      for the contract crawl (observe.js): the page contexts, every post
 *                              (workbench/input/*), the workbench query on every redirect and link
 *                              (query/workbench), every stored conversation (workbench/conversation), every state
 *                              answer (workbench/state), every run call (external/sfx-api/admission, admitted,
 *                              run, output, refusal) and every log line
 *
 * States: the home and a new objective (ready); approve, then running (not written yet, running, a read that
 * failed), then completed or failed (with and without output); refused, uncertain (no answer; a 5xx), ended;
 * a turn left admitting by a restart; cancel and restore; a follow-up superseding a ready turn; busy; two
 * approvals at once; rename; move into a project and out with Undo; pin and unpin with Undo; archive and the
 * archived page; the delete confirmation and delete; the project, projects, capabilities and network pages
 * (the catalog read, cached, unavailable, needs-identity, disabled); every composer error and limit; a form left
 * open too long; an unknown conversation and another person's (404); the state answer.
 *
 * Inputs come from contract examples, the rendered forms (workbench-forms.js) and policy, never typed by hand.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { defaultViewLoader } from '../../src/app.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { httpPolicy } from '../../src/policy/http.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { readQuery } from '../../src/lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { assertContract, contractId, contractValidator } from './contracts.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, signIn } from './identity.js';
import { FORM_HEADERS, startApp } from './server-harness.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const paths = workbenchPaths(endpoints.adminWorkbench);
const COOKIE = sfxApiPolicy.session.cookie.name;
/** The crawl's clock starts mid-day (UTC), so the sidebar's date groups are the same on every run. */
const START = Date.parse('2026-11-11T12:00:00.000Z');

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */
/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */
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
 * Requests as one browser makes them: its credentials on every request (a session cookie, kept current as the
 * server reseals it, or Basic credentials), and same-origin form posts.
 * @param {any} app @param {Fetch} fetch @param {{cookie?: string, auth?: Record<string, string>}} who
 */
export function workbenchBrowser(app, fetch, who) {
  let cookie = who.cookie;
  const headers = () => ({ ...(cookie ? { Cookie: cookie } : {}), ...(who.auth ?? {}) });
  /** @param {Response} res */
  const keep = (res) => {
    const set = sessionCookie(res);
    if (set && set !== `${COOKIE}=`) cookie = set;
    return res;
  };
  return {
    app,
    /** @param {string} label @param {string} path */
    get: async (label, path) => keep(await fetch(label, { path, headers: headers() })),
    /** @param {string} label @param {string} path @param {URLSearchParams} fields */
    post: async (label, path, fields) => keep(await fetch(label, { method: 'POST', path, headers: { ...FORM_HEADERS, Origin: app.origin, ...headers() }, body: fields.toString() })),
  };
}

/** @typedef {ReturnType<typeof workbenchBrowser>} Browser */

/**
 * Drive the workbench through every state, reporting each request through the app's fetch.
 * @param {{t: import('node:test').TestContext, boot: Boot, bootOpts?: Record<string, unknown>, fetchFor: (app: any) => Fetch} & Observers} ctx
 * @returns {Promise<{apps: any[], fakes: import('./sfx-api-fake.js').FakeSfxApi[]}>} every app and fake API it used
 */
async function driveWorkbench({ t, boot, bootOpts = {}, fetchFor, onPost, onRedirect, onState }) {
  const policy = workbenchPolicy;
  const clock = { t: START };
  /** @param {number} seconds */
  const advance = (seconds) => void (clock.t += seconds * 1000);
  const objective = firstExample('workbench/input/objective.schema.json').objective;
  const title = firstExample('workbench/input/rename.schema.json').title;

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
      advance(policy.stateCacheSeconds + 1);
      if ((await state(b, `${label}: state poll ${i}`, id)).turns.every((/** @type {any} */ turn) => turn.terminal)) break;
    }
    return b.get(`${label}: ended`, paths.conversation(id));
  };

  // ------------------------------------------------------------ SideFX sign-in, a viewer with the workbench role
  const { app, fake, principalId } = await bootIdentity(t, boot, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, roles: /** @type {any} */ (['workbench']), now: () => clock.t, boot: bootOpts });
  const fetch = fetchFor(app);
  const signedIn = async () => {
    const { cookie } = await signIn(app);
    assert.ok(cookie, 'the workbench viewer signs in with SideFX');
    return workbenchBrowser(app, fetch, { cookie: /** @type {string} */ (cookie) });
  };
  const admitted = () => fake.admissions.length;
  const runReads = () => fake.requests.filter((r) => r.method === 'GET' && r.path.startsWith('/sfx/v1/runs/')).length;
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

  // Archive, the archived page, and restoring from it.
  ({ page } = await submit(b, 'archive', page, paths.conversation(inProject), { intent: 'archive', archived: 'true' }));
  const archived = await b.get('archived page', paths.archived());
  await submit(b, 'restore from the archive', archived, paths.conversation(inProject), { intent: 'archive', archived: 'false' });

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

  // View publication and previews use the editor's retained outcomes. This crawl goes through the same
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

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** The run-call contract each fake API answer is read with (refusals: their own contract). @param {import('./sfx-api-fake.js').FakeAnswer} a */
function runAnswerContract(a) {
  if (!a.path.startsWith('/sfx/v1/runs')) return null;
  if (a.status >= 400) return 'external/sfx-api/refusal.schema.json';
  if (a.method === 'POST') return 'external/sfx-api/admitted.schema.json';
  return a.path.endsWith('/output') ? 'external/sfx-api/output.schema.json' : 'external/sfx-api/run.schema.json';
}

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
  /** Every distinct conversation document the stores held during the crawl. @type {Map<string, any>} */
  const stored = new Map();
  /** @type {Map<'views'|'view-revisions', Map<string, any>>} */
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
  assert.deepEqual([...phases].sort(), ['admitting', 'cancelled', 'completed', 'failed', 'ready', 'refused', 'running', 'superseded', 'uncertain'], 'the crawl stored a turn in every phase');

  for (const [n, fake] of fakes.entries()) {
    fake.requests.filter((r) => r.method === 'POST' && r.path === '/sfx/v1/runs').forEach((r, i) => add('external/sfx-api/admission.schema.json', `workbench fake ${n + 1}: admission ${i + 1} the website sent`, r.body));
    fake.answers.forEach((a, i) => {
      const contract = a.mode === 'garbage' ? null : runAnswerContract(a);
      if (contract) add(contract, `workbench fake ${n + 1}: answer ${i + 1}: ${a.method} ${a.path} ${a.status} (${a.mode})`, a.body);
    });
  }
  for (const [i, app] of apps.entries()) {
    app.logs().forEach((/** @type {any} */ record, /** @type {number} */ n) => add('observed/log-record.schema.json', `workbench app ${i + 1} log line ${n + 1} ("${record.msg}")`, record));
  }
  const keys = new Set(seen.map((s) => s.key));
  for (const key of ['workbench-home', 'workbench-conversation', 'workbench-project', 'workbench-projects', 'workbench-capabilities', 'workbench-network', 'workbench-archived', 'workbench-views', 'workbench-view-editor', 'workbench-view-history']) assert.ok(keys.has(key), `the crawl rendered ${key}`);
  const outcomes = new Set();
  for (const { key, ctx } of seen) {
    add('page-context.schema.json', `workbench: ctx for view "${key}" at ${ctx.path}`, ctx);
    if (ctx.data?.editor?.preview) add('workbench/outcome-model.schema.json', `workbench: preview for ${ctx.path}`, ctx.data.editor.preview);
    for (const turn of ctx.data?.conversation?.turns ?? []) {
      if (turn.outcome) {
        outcomes.add(turn.outcome.kind);
        add('workbench/outcome-model.schema.json', `workbench: outcome for turn ${turn.turnId}`, turn.outcome);
      }
    }
  }
  const model = /** @type {any} */ (contractValidator().getSchema(contractId('workbench/outcome-model.schema.json')))?.schema;
  assert.deepEqual([...outcomes].sort(), model.oneOf.map((/** @type {any} */ branch) => branch.properties.kind.const).sort(), 'the workbench renders every outcome state');
}
