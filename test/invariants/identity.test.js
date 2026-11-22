// @ts-check
/**
 * Ring 0 guards for admin identity (docs/testing.md G11–G13; docs/sfx-api-integration-plan.md H5–H7): behavior
 * no schema can express, whose failure would be silent and severe. Generic: pages come from the registry,
 * endpoints and bounds from policy, credentials from the fake API's account (contract examples).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { pages } from '../../src/content/site.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { editorPaths } from '../../src/lib/editor-paths.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { bootReal } from '../helpers/real-app.js';
import { FORM_HEADERS, startApp } from '../helpers/server-harness.js';
import { formFields } from '../helpers/cms-admin.js';
import { contractId, contractValidator } from '../helpers/contracts.js';
import { workbenchForm, workbenchForms } from '../helpers/workbench-forms.js';
import { EDITOR, testPolicy } from '../helpers/sfx-api.js';
import { BREAK_GLASS_PASSWORD, bootIdentity, breakGlassAuth, sessionCookie, setCookies, signIn, signOut } from '../helpers/identity.js';
import { citedKinds, contentWithReading } from '../helpers/readings-public.js';
import { journeyCatalog, until } from '../helpers/workbench-admin.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchProviders } from '../../src/content/workbench.js';
import { HELD_RUNS, capturesOf, driveOperations, schemaOf } from '../helpers/workbench-ops.js';
import { composeViews } from '../helpers/workbench-compose.js';

/** @typedef {{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}} Response */

test('G11: the password and the API bearer never appear in a response, a URL, a redirect or a log record, and the bearer reaches the API only in Authorization', async (t) => {
  const clock = { t: Date.now() };
  const { app, fake } = await bootIdentity(t, bootReal, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => clock.t, roles: ['content', 'leads', 'workbench'], boot: { captureLogs: true } });
  /** @type {{label: string, res: Response}[]} */
  const responses = [];
  /** @type {(label: string, req: import('../helpers/server-harness.js').RequestOptions) => Promise<Response>} */
  const fetch = async (label, req) => {
    const res = await app.request(req);
    responses.push({ label, res });
    return res;
  };

  // A rejected attempt, a sign-in, the admin surfaces, a recheck, signing in over the session, and signing out.
  const wrong = `wrong-${crypto.randomUUID()}`;
  await signIn(app, { fetch, label: 'rejected', password: wrong });
  const first = /** @type {string} */ ((await signIn(app, { fetch, label: 'sign-in' })).cookie);
  await fetch('editor', { path: endpoints.adminContent, headers: { Cookie: first } });
  await fetch('leads', { path: endpoints.admin, headers: { Cookie: first } });
  // An estate reading captured with the editor's session: the bearer reads the catalog, and never reaches the page.
  const readingsPath = editorPaths(endpoints.adminContent).readings();
  const captureForm = formFields((await fetch('readings', { path: readingsPath, headers: { Cookie: first } })).text, readingsPath);
  assert.ok(captureForm, `${readingsPath} renders a capture form`);
  const captured = await fetch('capture', { method: 'POST', path: readingsPath, headers: { ...FORM_HEADERS, Origin: app.origin, Cookie: first }, body: captureForm.toString() });
  assert.equal(captured.status, 303, 'the capture stored a reading');
  await fetch('readings after the capture', { path: String(captured.headers.location), headers: { Cookie: first } });
  // Extension of G11 to the workbench (docs/workbench-plan.md W3, section 10), PENDING OWNER APPROVAL: an objective
  // admitted and its run read with the viewer's bearer, which never reaches the pages, the redirects, the state
  // answer or the logs.
  const wb = workbenchPaths(endpoints.adminWorkbench);
  // The journey (docs/gcp-integration-plan.md X11, approved 2026-11-12): the declared services' declarations, the run's
  // stream, its retained events and graph, and a provider's inspection are read with the same bearer.
  fake.setCatalog(journeyCatalog());
  const objective = /** @type {any} */ (contractValidator().getSchema(contractId('workbench/input/objective.schema.json')))?.schema.examples[0].objective;
  /** Propose and approve one objective as the viewer `cookie` names, and open its running page. @param {string} cookie @param {string} label */
  const approveOne = async (cookie, label) => {
    const posting = { ...FORM_HEADERS, Origin: app.origin, Cookie: cookie };
    const proposal = workbenchForm((await fetch(`${label}: workbench`, { path: wb.home(), headers: { Cookie: cookie } })).text, wb.home(), { intent: 'objective' });
    assert.ok(proposal, `${wb.home()} renders the objective composer`);
    proposal.set('objective', objective);
    const started = await fetch(`${label}: objective`, { method: 'POST', path: wb.home(), headers: posting, body: proposal.toString() });
    const conversation = String(started.headers.location).split('?')[0];
    const [approval] = workbenchForms((await fetch(`${label}: conversation`, { path: conversation, headers: { Cookie: cookie } })).text, conversation, 'approve');
    assert.ok(approval, `${conversation} renders the approval`);
    const approved = await fetch(`${label}: approve`, { method: 'POST', path: conversation, headers: posting, body: approval.toString() });
    await fetch(`${label}: running`, { path: String(approved.headers.location), headers: { Cookie: cookie } });
    return conversation;
  };
  const conversation = await approveOne(first, 'workbench');
  await fetch('workbench state', { path: `${conversation}/state`, headers: { Cookie: first } });
  await fetch('workbench network', { path: wb.network(), headers: { Cookie: first } });
  assert.ok(fake.admissions.length === 1, 'the approval admitted one run');
  await until(() => fake.requests.some((r) => r.path.endsWith('/events/stream')), 'the follower opened the run\'s stream');
  // The run read to its end: its evidence is read once (events, graph).
  for (let i = 0; i < 4; i++) {
    clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
    await fetch(`workbench state (to the end) ${i + 1}`, { path: `${conversation}/state`, headers: { Cookie: first } });
  }
  await fetch('workbench conversation (ended)', { path: conversation, headers: { Cookie: first } });
  // A provider's inspection, captured with the viewer's bearer.
  const provider = workbenchProviders[0];
  if (provider) {
    const inspect = workbenchForm((await fetch('workbench providers', { path: wb.networkProviders(), headers: { Cookie: first } })).text, wb.networkProviders(), { intent: 'inspect', provider: provider.id });
    assert.ok(inspect, `${wb.networkProviders()} renders the inspect form`);
    const captured = await fetch('workbench inspect', { method: 'POST', path: wb.networkProviders(), headers: { ...FORM_HEADERS, Origin: app.origin, Cookie: first }, body: inspect.toString() });
    await fetch('workbench providers (read)', { path: String(captured.headers.location), headers: { Cookie: first } });
  }
  clock.t += (sfxApiPolicy.session.recheckSeconds + 1) * 1000;
  const recheck = await fetch('editor after the recheck interval', { path: endpoints.adminContent, headers: { Cookie: first } });
  const current = sessionCookie(recheck) ?? first;
  const second = /** @type {string} */ ((await signIn(app, { fetch, label: 'sign-in over the session', cookie: current })).cookie);
  // A turn still running when the person signs out: its follower holds their bearer until then, and no longer (X11).
  await approveOne(second, 'workbench (running at sign-out)');
  const streaming = () => [...fake.sessions.keys()].some((bearer) => fake.openStreams(bearer) > 0);
  await until(streaming, 'a follower follows the running turn');
  await signOut(app, second, { fetch, now: () => clock.t });
  const signedOut = fake.requests.length;
  await until(() => !streaming(), 'every follower of the person stopped at sign-out');
  await new Promise((r) => setTimeout(r, 300));

  const bearers = [...fake.sessions.keys()];
  assert.ok(bearers.length >= 2, 'the observation run opened API sessions');
  const secrets = [EDITOR.password, wrong, ...bearers];

  for (const { label, res } of responses) {
    const exposed = [res.text, ...Object.values(res.headers).flat().map(String)].join('\n');
    for (const secret of secrets) assert.ok(!exposed.includes(secret), `${label}: a credential reached the response`);
  }
  const logs = JSON.stringify(app.logs());
  assert.ok(logs.length > 2, 'the flows logged their outcomes');
  for (const secret of secrets) assert.ok(!logs.includes(secret), 'a credential reached the logs');

  // What reached the API: the bearer only in Authorization, the password only in a sign-in body.
  for (const r of fake.requests) {
    const body = JSON.stringify(r.body ?? '');
    const headers = Object.entries(r.headers).filter(([name]) => name !== 'authorization').map(([, v]) => String(v)).join('\n');
    for (const bearer of bearers) {
      assert.ok(!r.path.includes(bearer) && !body.includes(bearer) && !headers.includes(bearer), `${r.method} ${r.path}: the bearer travelled outside Authorization`);
    }
    if (!(r.method === 'POST' && r.path.endsWith('/session'))) {
      for (const password of [EDITOR.password, wrong]) assert.ok(!body.includes(password) && !headers.includes(password), `${r.method} ${r.path}: a password reached the API outside sign-in`);
    }
  }
  assert.ok(fake.requests.some((r) => /^Bearer /.test(String(r.headers.authorization ?? ''))), 'the recheck and sign-out carried the bearer in Authorization');
  assert.ok(fake.requests.some((r) => r.path.endsWith('/circuits') && /^Bearer /.test(String(r.headers.authorization ?? ''))), 'the capture carried the bearer in Authorization');
  assert.ok(fake.requests.some((r) => r.path.startsWith('/sfx/v1/runs/') && /^Bearer /.test(String(r.headers.authorization ?? ''))), 'the run reads carried the bearer in Authorization');
  for (const [what, read] of /** @type {const} */ ([['stream', /\/events\/stream$/], ['events', /\/events$/], ['graph', /\/graph$/], ['declaration', /\/details$/], ['inspection', /\/inspection$/]])) {
    if (what === 'inspection' && !workbenchProviders.length) continue;
    assert.ok(fake.requests.some((r) => read.test(r.path) && /^Bearer /.test(String(r.headers.authorization ?? ''))), `the ${what} read carried the bearer in Authorization`);
  }
  // After the sign-out (its own revocation call aside), no call carries any bearer of the person: their followers stopped.
  const after = fake.requests.slice(signedOut);
  assert.ok(after.every((r) => !bearers.some((bearer) => String(r.headers.authorization ?? '').includes(bearer))), 'a call carried the bearer after the sign-out');

  // Incident operations (docs/incident-operations-plan.md section 10, approved 2026-11-14 with the plan; rewritten with the
  // boundary correction of 2026-11-14): the operations observation tests' whole drive (the owner, a workbench-only viewer, break-glass,
  // sign-in off and the shipped policy), every page, state answer, poll and post recorded. The bearer reaches the run reads
  // the incident operations make (the Runs tab's, and the person's run followed while its events carry the advisory) only
  // in Authorization, and appears in no response, state answer or log.
  /** @type {{label: string, res: Response}[]} */
  const operations = [];
  const views = composeViews();
  const drive = await driveOperations({
    t,
    boot: bootReal,
    bootOpts: { loadView: views.loadView, captureLogs: true },
    views,
    fetchFor: (on) => async (label, req) => {
      const res = await on.request(req);
      operations.push({ label, res });
      return res;
    },
  });
  const driven = drive.fakes.flatMap((f) => [...f.sessions.keys()]);
  assert.ok(driven.length >= drive.fakes.length, 'the drive opened API sessions');
  assert.ok(operations.some(({ res }) => String(res.headers['content-type'] ?? '').startsWith('application/json')), 'the drive read state answers');
  for (const { label, res } of operations) {
    const exposed = [res.text, ...Object.values(res.headers).flat().map(String)].join('\n');
    for (const bearer of driven) assert.ok(!exposed.includes(bearer), `workbench operations: ${label}: the bearer reached the response`);
  }
  const operationsLogs = JSON.stringify(drive.apps.flatMap((a) => a.logs()));
  for (const bearer of driven) assert.ok(!operationsLogs.includes(bearer), 'the bearer reached the logs of the incident operations');
  for (const r of drive.fakes.flatMap((f) => f.requests)) {
    const body = JSON.stringify(r.body ?? '');
    const headers = Object.entries(r.headers).filter(([name]) => name !== 'authorization').map(([, v]) => String(v)).join('\n');
    for (const bearer of driven) assert.ok(!r.path.includes(bearer) && !body.includes(bearer) && !headers.includes(bearer), `${r.method} ${r.path}: the bearer travelled outside Authorization`);
  }
  // Each read, by its path in the policy the drive runs with, carried the bearer in Authorization.
  const declared = testPolicy().operations;
  for (const read of /** @type {const} */ (['readRun', 'readRetainedRun', 'readRunOutput', 'readRunEvents', 'streamRunEvents'])) {
    const template = /** @type {{path: string}} */ (declared[read]).path;
    const at = new RegExp(`${template.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[^}]+\}/g, '[^/]+')}$`);
    assert.ok(drive.fakes[0].requests.some((r) => r.method === 'GET' && at.test(r.path) && /^Bearer /.test(String(r.headers.authorization ?? ''))), `the ${read} read carried the bearer in Authorization`);
  }
});

test('G12: with the API down, slow, answering contract violations or a non-JSON 502, every page returns 200 (a page citing an estate reading with the stored reading), readiness status is unchanged, and sign-in answers unavailable', async (t) => {
  const timeoutMs = testPolicy().requestTimeoutSeconds * 1000;
  const { content, reading } = await contentWithReading();
  // The clock moves past any cached read before each failure mode, so each mode is read again.
  const clock = { t: Date.now() };
  const { app, fake, principalId } = await bootIdentity(t, startApp, { slowMs: timeoutMs + 500, roles: ['content', 'leads', 'workbench', 'operations'], now: () => clock.t, boot: { content } });
  const baseline = JSON.parse((await app.request({ path: endpoints.ready })).text).status;

  // The workbench (docs/gcp-integration-plan.md, approved 2026-11-12): a finished conversation with its evidence in the
  // store (the conversation contract's example, as this viewer's), and a running turn whose stream never answers.
  const wb = workbenchPaths(endpoints.adminWorkbench);
  const own = { Cookie: /** @type {string} */ ((await signIn(app)).cookie) };
  const example = /** @type {any} */ (contractValidator().getSchema(contractId('workbench/conversation.schema.json')))?.schema.examples.find((/** @type {any} */ e) => e.turns.some((/** @type {any} */ x) => x.evidence));
  const kept = { ...example, id: `p${principalId.toLowerCase().replace(/-/g, '')}.${example.conversationId}`, principalId: principalId.toLowerCase() };
  await app.content.put('workbench', kept.id, kept);
  fake.planRuns({ stream: 'no-head' });
  await app.request({ path: wb.home(), headers: own });
  const homeData = app.views.last().ctx.data;
  const started = await app.request({ method: 'POST', path: wb.home(), headers: { ...FORM_HEADERS, ...own, Origin: app.origin }, body: new URLSearchParams({ _token: homeData.token, intent: 'objective', objective: /** @type {any} */ (contractValidator().getSchema(contractId('workbench/input/objective.schema.json')))?.schema.examples[0].objective }).toString() });
  const running = String(started.headers.location).split('?')[0];
  await app.request({ path: running, headers: own });
  const turn = app.views.last().ctx.data.conversation.turns[0].turnId;
  const approved = await app.request({ method: 'POST', path: running, headers: { ...FORM_HEADERS, ...own, Origin: app.origin }, body: new URLSearchParams({ _token: app.views.last().ctx.data.token, intent: 'approve', turn }).toString() });
  assert.equal(approved.status, 303, 'the running turn was admitted');
  assert.equal((await app.request({ path: running, headers: own })).status, 200, 'a conversation whose stream never answers renders');
  fake.planRuns();

  // Incident operations (docs/incident-operations-plan.md section 10, approved 2026-11-14 with the plan; rewritten with the
  // boundary correction of 2026-11-14): a kept incident's query outcome and a kept rehearsals outcome (the capture
  // contract's examples) and a kept run account (the account contract's example, as this viewer's) in the store; service
  // levels with no conditions kept (not declared); and a run of the viewer's the API holds and the website never kept.
  const keptIncident = capturesOf('incident')[0];
  await app.content.put('captures', keptIncident.id, keptIncident);
  const keptRehearsals = capturesOf('rehearsals')[0];
  await app.content.put('captures', keptRehearsals.id, keptRehearsals);
  const [account] = schemaOf('workbench/run-account.schema.json').examples;
  const accountId = `p${principalId.toLowerCase().replace(/-/g, '')}.${account.runId}`;
  await app.content.put('run-accounts', accountId, { ...account, id: accountId, principalId: principalId.toLowerCase() });
  const unkept = /** @type {string} */ (HELD_RUNS.find((id) => id !== account.runId));
  fake.holdRun(principalId, unkept);
  /** An operations page while the API fails: 200, and its region's data. @param {string} path @param {string} mode */
  const operationsPage = async (path, mode) => {
    assert.equal((await app.request({ path, headers: own })).status, 200, `${path} while the API is ${mode}`);
    return app.views.last().ctx.data;
  };

  for (const mode of /** @type {const} */ (['down', 'slow', 'garbage', 'html502'])) {
    fake.setMode(mode);
    clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
    for (const page of pages) {
      assert.equal((await app.request({ path: page.path })).status, 200, `${page.path} while the API is ${mode}`);
      // Estate readings come from the store, never the API (plan H6, H7): the stored one still reaches the page.
      if (citedKinds(page).has(reading.kind)) {
        assert.deepEqual(app.views.last().ctx.readings?.[reading.kind], { value: reading.value, observedAt: reading.observedAt }, `${page.path} renders the stored reading while the API is ${mode}`);
      }
    }
    // A conversation renders from the store, its running turn included, and the review panel renders its stored evidence.
    assert.equal((await app.request({ path: wb.conversation(kept.conversationId), headers: own })).status, 200, `a stored conversation while the API is ${mode}`);
    assert.equal((await app.request({ path: running, headers: own })).status, 200, `a running conversation while the API is ${mode}`);
    assert.equal((await app.request({ path: wb.review(kept.conversationId), headers: own })).status, 200, `the review panel while the API is ${mode}`);
    assert.ok(app.views.last().ctx.data.review.basis.rows.length > 0, `the review panel renders its stored evidence while the API is ${mode}`);
    // Kept query outcomes and a kept run account render from the store, and a surface with nothing kept says not declared;
    // a run not kept says its read is unavailable.
    assert.equal((await operationsPage(wb.networkIncident(keptIncident.subject), mode)).incident.state, 'as-read', `a kept incident renders from the store while the API is ${mode}`);
    assert.equal((await operationsPage(wb.networkIncidents(), mode)).incidents.state, 'as-read', `the Incidents tab renders from the store while the API is ${mode}`);
    assert.equal((await operationsPage(wb.networkRehearsals(), mode)).rehearsals.read.state, 'as-read', `kept rehearsals render from the store while the API is ${mode}`);
    assert.equal((await operationsPage(wb.networkServiceLevels(), mode)).serviceLevels.read.state, 'not-declared', `service levels with nothing kept say not declared while the API is ${mode}`);
    const keptRun = (await operationsPage(wb.networkRun(account.runId), mode)).run;
    assert.ok(keptRun.state === 'as-read' && keptRun.kept === true, `a kept run account renders from the store while the API is ${mode}`);
    assert.equal((await operationsPage(wb.networkRun(unkept), mode)).run.state, 'unavailable', `a run not kept says its read is unavailable while the API is ${mode}`);
    const attempt = await signIn(app);
    assert.equal(attempt.res.status, 503, `sign-in answers unavailable while the API is ${mode}`);
    assert.equal(app.views.last().ctx.data?.notice, 'unavailable', `the sign-in page says sign-in is unavailable (${mode})`);
    assert.equal(attempt.cookie, null, `no session while the API is ${mode}`);
    const ready = JSON.parse((await app.request({ path: endpoints.ready })).text);
    assert.equal(ready.status, baseline, `readiness status is unchanged while the API is ${mode}`);
  }
});

test('G13: every registered page is byte-identical with and without a valid session cookie, and no public response sets a cookie', async (t) => {
  const fixed = Date.now();
  // A stored estate reading, so a page that cites one renders it in both cases.
  const { content } = await contentWithReading();
  const { app } = await bootIdentity(t, bootReal, { env: { ADMIN_PASSWORD: BREAK_GLASS_PASSWORD }, now: () => fixed, boot: { content } });
  const identity = (await signIn(app)).cookie;
  const glass = sessionCookie(await app.request({ path: endpoints.adminBreakGlass, headers: breakGlassAuth(app) }));
  assert.ok(identity && glass, 'both kinds of session were issued');

  for (const page of pages) {
    const plain = await app.request({ path: page.path });
    assert.deepEqual(setCookies(plain), [], `${page.path} sets no cookie`);
    for (const [kind, cookie] of [['identity', identity], ['break-glass', glass]]) {
      const withSession = await app.request({ path: page.path, headers: { Cookie: /** @type {string} */ (cookie) } });
      assert.equal(withSession.status, plain.status, `${page.path}: same status with a ${kind} session`);
      assert.ok(withSession.body.equals(plain.body), `${page.path}: byte-identical with a ${kind} session`);
      assert.deepEqual(setCookies(withSession), [], `${page.path} sets no cookie with a ${kind} session`);
    }
  }
});
