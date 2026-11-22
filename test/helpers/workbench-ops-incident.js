// @ts-check
/**
 * The incident track's observation tests (docs/incident-operations-plan.md IN2, RV2, RS2, LR2's learning section; screens 4 to 13,
 * 17, 22), called by ./workbench-ops.js driveOperations. Screen 22 ("every state, named") is this observation tests: every page state
 * the incident contracts allow, rendered through the real app and observed against its contract. The incidents are
 * estate query capabilities' outcomes (list-incidents, read-incident: U19), kept as captures of approved runs
 * (workbench/query-capture); none is declared, so the observation run keeps them from the capture contract's examples (d.capture),
 * and no fake Host operation serves them.
 *
 *   The Incidents tab: not declared while nothing is kept; as kept (an empty list, then active and closed, a rehearsal's
 *   apart, an incident only its own capture names), each saying whose capture and how old.
 *   An incident: not declared; drawn from the list's row; from its own capture in every section, its records drawn
 *   through a published view (the summary's status blocks), a view they do not match (named, then generic) and none
 *   (generic); its state answer (the captures kept, read from the store); the poll's markup while open; a newer capture
 *   (a new revision); unobserved since a time; a rehearsal's incident (the band); one whose record names no accountable
 *   owner and no protocol (the fault, no act offered); one no capture names (404).
 *   The pill and the palette: the latest capture of the viewer's own approved run (6.7), never another person's and never
 *   shown to a viewer without a SideFX session.
 *   Closed: every section from its capture, whose it is; shown to a viewer with no session too.
 *   RS2 (the observation tests' policy declares approve-plan, A1): the response section offers the act that action pins from an open
 *   incident's own capture, never a delegated one; propose stores a ready action turn about the incident in a
 *   conversation of the viewer's own started from it (303 to it), its payload the plan's input as answered with the
 *   approver's principal, admitting nothing; its card names what runs on what, under which authority, its effect and
 *   what may repeat; approving admits once (W1, W2, X2 counted). Then 6.7: the incident links that conversation and the
 *   review's Timing for the viewer's own request (another's stays a row), and the conversation links back. On the
 *   shipped policy nothing is offered and the post is not declared; a post its contract refuses is a 400.
 *
 * X2 (nothing here admits a run) is asserted by driveOperations over the whole drive; here, viewing and polling the kept
 * incidents read nothing from the API.
 */
import assert from 'node:assert/strict';
import { INCIDENT_SECTIONS } from '../../src/lib/workbench-paths.js';
import { capturesOf, paths } from './workbench-ops.js';
import { workbenchForm } from './workbench-forms.js';
import { noticeIn } from './workbench-compose.js';
import { finishRun } from './workbench-ops-runs.js';

/** A published outcome view for the incident record's contract, with the given status blocks (the observation tests' fixture). @param {string} contractId @param {number} revision @param {any[]} blocks @param {any} maps @param {number} at */
const viewRecord = (contractId, revision, blocks, maps, at) => ({
  id: contractId,
  view: { contractId, name: 'Incident', revision, state: 'published', blocks, omitted: [], maps },
  updatedBy: 'admin',
  updatedAt: new Date(at).toISOString(),
  action: 'publish',
});

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveIncident(d) {
  const { b, glass, owner, clock, expect, submit, postBody, state, capture } = d;
  const [active, closed, noProtocol] = capturesOf('incident').map((/** @type {any} */ c) => c.outcome);
  const lists = capturesOf('incidents').map((/** @type {any} */ c) => c.outcome);
  // Another person's approved run (the capture contract's examples' capturer): never the owner's pill or palette.
  const other = capturesOf('incident')[0].capturedBy;
  const tabOf = (/** @type {string} */ id, /** @type {string} */ tab) => paths.withQuery(paths.networkIncident(id), { tab });
  // What the pages asked the API for, beyond the session and the catalog the shell names services from.
  const apiCalls = () => owner.fake.requests.filter((r) => !/^\/sfx\/v1\/(?:session|circuits)/.test(r.path)).length;

  // ------------------------------------------------ nothing kept: not declared (U19)
  const none = await expect(b, 'incidents, nothing kept (not declared)', paths.networkIncidents(), 200);
  assert.ok(none.text.includes('wb-abs-not-declared'), 'with nothing kept the tab says not declared (U19)');
  assert.ok(!/value="propose"/.test((await expect(b, 'an incident, nothing kept (not declared)', paths.networkIncident(active.incidentId), 200)).text), 'nothing is offered while nothing is kept');

  // ------------------------------------------------ 4 · the Incidents tab, as kept
  const calls = apiCalls();
  await capture('incidents', lists[2]);
  await expect(b, 'incidents: as kept, nothing active', paths.networkIncidents(), 200);
  await capture('incidents', lists[0]);
  const list = await expect(b, 'incidents: as kept', paths.networkIncidents(), 200);
  for (const i of lists[0].incidents) assert.ok(list.text.includes(paths.networkIncident(i.incidentId)), 'every incident the latest capture names is listed (screen 4)');
  assert.ok(list.text.includes('class="wb-asread"'), 'the tab says whose capture it draws and how old (RD7)');
  // An incident only the list capture names: drawn from its row, nothing offered.
  const fromRow = await expect(b, 'an incident drawn from the list capture\'s row', tabOf(active.incidentId, 'response'), 200);
  assert.ok(!/value="propose"/.test(fromRow.text), 'nothing is offered from a list\'s row (RI3)');
  assert.deepEqual(await state(b, 'an incident only the list names: its state', active.incidentId), { revision: 0, held: true });

  // ------------------------------------------------ 5 to 11 · an open incident, its own capture, every section
  await capture('incident', active);
  for (const tab of INCIDENT_SECTIONS) await expect(b, `the active incident: ${tab}`, tabOf(active.incidentId, tab), 200);
  const overview = await expect(b, 'the active incident (its poll and its signals)', paths.networkIncident(active.incidentId), 200);
  assert.ok(overview.text.includes(`data-wb-incident-poll="${paths.networkIncidentState(active.incidentId)}"`), 'an open incident\'s page asks for its state while open (RD7)');
  for (const r of active.records.filter((/** @type {any} */ x) => x.part === 'signal')) assert.ok(overview.text.includes(paths.networkSignal(r.id)), 'from an incident to each signal (6.7)');
  const first = await state(b, 'the active incident\'s state', active.incidentId);
  assert.deepEqual(first, { revision: 1, held: true });
  const home = await expect(b, 'home, after the owner\'s capture of an open incident (the pill)', paths.home(), 200);
  assert.ok(home.text.includes(paths.networkIncident(active.incidentId)), 'every page shows the open incident of the viewer\'s own latest capture (6.7)');
  const glassHome = await expect(glass, 'break-glass home (no SideFX session: no pill, never another person\'s capture)', paths.home(), 200);
  assert.ok(!glassHome.text.includes(paths.networkIncident(active.incidentId)), 'the pill is the viewer\'s own capture, never another person\'s (6.7)');

  // Through a published view: the head and the rows draw the record's status blocks as the view resolved them (V7).
  const contractId = active.record.contractId;
  const tone = (/** @type {string} */ label, /** @type {string} */ t) => ({ label, tone: t });
  await owner.app.content.put('views', contractId, viewRecord(contractId, 1, [
    { primitive: 'headline', kicker: 'Incident', title: { pointer: '/title', as: 'text' } },
    { primitive: 'status', items: [
      { label: 'Service', value: { pointer: '/condition/state', as: 'code', map: 'conditions' } },
      { label: 'Incident', value: { pointer: '/state', as: 'code', map: 'states' } },
      { label: 'Recovery', value: { pointer: '/recovery/state', as: 'code', map: 'recovery' } },
    ] },
  ], {
    conditions: { WITHIN_OBJECTIVE: tone('Within objective', 'neutral'), DEGRADED: tone('Degraded', 'negative'), UNAVAILABLE: tone('Unavailable', 'negative') },
    states: { ESTABLISHED: tone('Established', 'caution'), RESPONDING: tone('Responding', 'caution'), CLOSED_RESTORED: tone('Closed: restored', 'neutral') },
    recovery: { UNVERIFIED: tone('Unverified', 'caution'), VERIFIED: tone('Verified', 'positive') },
  }, clock.t));
  const viewed = await expect(b, 'the active incident, its record through its published view', paths.networkIncident(active.incidentId), 200);
  assert.ok(viewed.text.includes('Responding'), 'the incident\'s states are its view\'s words (V7, X1)');
  await expect(b, 'incidents, each row\'s states through the published view', paths.networkIncidents(), 200);
  // A view the record does not match: named, and the record drawn from its field names (W10).
  await owner.app.content.put('views', contractId, viewRecord(contractId, 2, [{ primitive: 'status', items: [{ label: 'Nothing', value: { pointer: '/notAMember', as: 'code', map: 'states' } }] }], { states: {} }, clock.t));
  await expect(b, 'the active incident, a published view its record does not match', paths.networkIncident(active.incidentId), 200);
  await expect(b, 'incidents, a view the records do not match', paths.networkIncidents(), 200);
  await owner.app.content.remove('views', contractId);

  // A newer capture: the state answer counts this incident's kept captures, so an open page swaps it in.
  await capture('incident', { ...active, revision: active.revision + 1 });
  const second = await state(b, 'the active incident\'s state, after a newer capture', active.incidentId);
  assert.ok(second.revision > first.revision, 'a newer capture answers a new revision');

  // Unobserved since a time (RI5): the frame draws it, and the pill says so.
  await capture('incident', { ...active, observed: false, since: '2026-12-03T19:15:00.000Z' });
  await expect(b, 'the active incident, its service unobserved', paths.networkIncident(active.incidentId), 200);
  await expect(b, 'home, the pill saying unobserved', paths.home(), 200);
  await capture('incident', active);

  // A rehearsal's incident (RD12), another person's capture: the band on its page, and its row apart from the service's.
  const rehearsed = { ...active, incidentId: 'rehearsal-incident-1', cohort: 'rehearsal' };
  await capture('incident', rehearsed, { by: other });
  await capture('incidents', { ...lists[0], incidents: [...lists[0].incidents, { ...lists[0].incidents[0], incidentId: rehearsed.incidentId, cohort: 'rehearsal' }] });
  await expect(b, 'a rehearsal\'s incident (another person\'s capture)', paths.networkIncident(rehearsed.incidentId), 200);
  await expect(b, 'incidents, a rehearsal\'s apart', paths.networkIncidents(), 200);

  // ------------------------------------------------ 13 · no protocol, no accountable owner named (RI8)
  await capture('incident', noProtocol, { by: other });
  for (const tab of ['overview', 'response', 'data']) {
    const page = await expect(b, `the no-protocol incident: ${tab}`, tabOf(noProtocol.incidentId, tab), 200);
    assert.ok(page.text.includes('wb-in-fault'), 'an incident whose record names no accountable owner says so (RI8)');
  }
  await expect(b, 'an incident no capture names (404)', paths.networkIncident('not-an-incident'), 404);
  await state(b, 'an incident no capture names: its state (404)', 'not-an-incident', 404);
  assert.equal(apiCalls(), calls, 'viewing and polling the kept incidents read nothing from the API (X2, RD7)');

  // ------------------------------------------------ RS2: an act the plan permits, proposed, approved on its card, admitted once
  // The observation run's policy declares approve-plan (A1; ./workbench-ops-person.js observationWorkbenchPolicy): the act whose
  // capability it pins is offered from the open incident's own capture; a delegated act never is (RI3).
  const response = await expect(b, 'the active incident: response (the declared act offered)', tabOf(active.incidentId, 'response'), 200);
  const act = active.acts.find((/** @type {any} */ a) => !a.delegated);
  const delegated = active.acts.find((/** @type {any} */ a) => a.delegated);
  assert.ok(workbenchForm(response.text, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId }), 'the act a declared action pins is offered (RS2)');
  assert.ok(!workbenchForm(response.text, paths.networkIncident(active.incidentId), { intent: 'propose', act: delegated.actId }), 'a delegated act is never offered (RI3)');
  assert.equal((response.text.match(/<h1\b/g) ?? []).length, 1, 'one h1 per page');
  assert.ok(response.text.includes('data-wb-incident-fold'), 'the head folds on a phone (the design\'s DS3 finding)');
  const notOffered = await postBody(b, 'propose a delegated act (not declared: nothing proposed)', response, paths.networkIncident(active.incidentId), { intent: 'propose', act: delegated.actId, action: 'approve-plan' });
  assert.equal(noticeIn(notOffered.location), 'not-declared');
  const admittedBefore = owner.fake.admissions.length;
  const proposal = await submit(b, 'propose the act the plan permits (RS2)', response, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId });
  assert.equal(noticeIn(proposal.location), 'act-proposed', 'propose answers 303 to the turn it proposed');
  const cid = /** @type {string} */ (/\/c\/(c[0-9a-z]{12})/.exec(proposal.location)?.[1]);
  const doc = (await d.stored('workbench')).find((x) => x.conversationId === cid);
  assert.equal(doc.incidentId, active.incidentId, 'the conversation records the incident it was started from (RD6)');
  const [turn] = doc.turns;
  assert.equal(turn.kind, 'action');
  assert.equal(turn.phase, 'ready');
  assert.equal(turn.about.incidentId, active.incidentId, 'the turn is about the incident (RD6)');
  assert.deepEqual(turn.action.payload, { ...act.input, principalId: owner.principalId.toLowerCase() }, 'the payload is the plan\'s input as answered, with the approver\'s own principal (RI3)');
  for (const said of [act.on, act.effect, act.mayRepeat, act.planDigest.slice(0, 19)]) assert.ok(proposal.page.text.includes(said), 'the card names what runs on what, under which authority, its effect and what may repeat (7.5)');
  assert.equal(owner.fake.admissions.length, admittedBefore, 'proposing admits nothing (W1)');
  owner.fake.planRuns({ states: [null, 'running', 'completed'] });
  const approved = await submit(b, 'approve the act on its card (W1)', proposal.page, paths.conversation(cid), { intent: 'action', turn: turn.turnId });
  assert.equal(noticeIn(approved.location), 'admitted', 'the action post admits the approved act');
  d.approved();
  assert.equal(owner.fake.admissions.length, admittedBefore + 1, 'admitted once (W2)');
  const again = await postBody(b, 'approve the act again (W1, W2)', approved.page, paths.conversation(cid), { intent: 'action', turn: turn.turnId });
  assert.equal(noticeIn(again.location), 'busy', 'a second approval admits nothing');
  const { doc: ran } = await finishRun(d, paths.conversation(cid), 'the act\'s run');
  const runId = ran.turns[0].runId;

  // 6.7: from an incident to the conversation an act ran in, and to the review's Timing for a request the viewer owns;
  // another person's request is a row without a link (RI11).
  await capture('incident', { ...active, obligations: [{ runId }, ...active.obligations] });
  const withObligations = await expect(b, 'the active incident: its obligations (the viewer\'s own request linked)', paths.networkIncident(active.incidentId), 200);
  const timing = paths.withQuery(paths.review(cid), { tab: 'timing', turn: ran.turns[0].turnId }).replace(/&/g, '&amp;');
  assert.ok(withObligations.text.includes(`href="${timing}"`), 'the viewer\'s own request links to the review\'s Timing');
  assert.equal((withObligations.text.match(/tab=timing/g) ?? []).length, 1, 'another person\'s request is never linked (RI11)');
  const where = await expect(b, 'the active incident: response (where its acts ran)', tabOf(active.incidentId, 'response'), 200);
  assert.ok(where.text.includes(`href="${paths.conversation(cid)}"`), 'from an incident to the conversation its act ran in');
  const started = await expect(b, 'the conversation started from the incident (where it started)', paths.conversation(cid), 200);
  assert.ok(started.text.includes(`href="${paths.networkIncident(active.incidentId)}"`), 'a conversation started from an incident links back to it');

  // ------------------------------------------------ 12 · closed: its capture, as it was answered
  await capture('incident', closed);
  for (const tab of INCIDENT_SECTIONS) await expect(b, `the incident, closed: ${tab}`, tabOf(closed.incidentId, tab), 200);
  const closedPage = await expect(b, 'the closed incident (no poll, nothing offered)', tabOf(closed.incidentId, 'response'), 200);
  assert.ok(!closedPage.text.includes('data-wb-incident-poll') && !/value="propose"/.test(closedPage.text), 'a closed incident is not polled and offers nothing');
  await state(b, 'the closed incident\'s state', closed.incidentId);
  const closedHome = await expect(b, 'home, after the owner\'s capture of the incident closed (no pill)', paths.home(), 200);
  assert.ok(!closedHome.text.includes('wb-inc-pill'), 'the pill shows the viewer\'s own open incident only');
  await expect(b, 'incidents, with one closed', paths.networkIncidents(), 200);
  await expect(glass, 'break-glass: the closed incident, as kept (nothing is read to show it)', paths.networkIncident(closed.incidentId), 200);
  await capture('incidents', lists[1]);
  await expect(b, 'incidents: the latest capture with one closed', paths.networkIncidents(), 200);

  // The shipped policy declares no action, and nothing is kept on its app: nothing is offered and the post proposes
  // nothing (not declared). A post its contract refuses is a 400.
  const shippedHome = await expect(d.shipped, 'shipped policy: home (a form token)', paths.home(), 200);
  const refused = await postBody(d.shipped, 'shipped policy: propose an act (not declared)', shippedHome, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId, action: 'approve-plan' });
  assert.equal(noticeIn(refused.location), 'not-declared');
  assert.ok(!/value="propose"/.test(refused.page.text), 'nothing is offered on the shipped policy');
  await postBody(b, 'propose an action no contract permits (400)', response, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId, action: 'restart' }, { status: 400, observe: false });
  await postBody(b, 'propose a malformed act (400)', response, paths.networkIncident(active.incidentId), { intent: 'propose', act: 'not an act', action: 'approve-plan' }, { status: 400, observe: false });

  // 6.7: the palette's latest rehearsal is the newest of the viewer's own latest rehearsals capture, never a live probe.
  const [ownList] = (await d.stored('captures')).filter((x) => x.surface === 'rehearsals').sort((x, y) => y.sequence - x.sequence);
  const [newest] = ownList.outcome.rehearsals.slice().sort((/** @type {any} */ x, /** @type {any} */ y) => String(y.at).localeCompare(String(x.at)));
  const palette = await expect(b, 'home: the palette offers the latest rehearsal of the viewer\'s own capture', paths.home(), 200);
  assert.ok(palette.text.includes(paths.networkRehearsal(newest.rehearsalId)), 'the palette offers the latest rehearsal of the viewer\'s own capture (6.7)');
}
