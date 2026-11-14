// @ts-check
/**
 * The incident track's crawl (docs/incident-operations-plan.md IN2, RV2, RS2, LR2's learning section; screens 4 to 13,
 * 17, 22), called by ./workbench-ops.js driveOperations. Screen 22 ("every state, named") is this crawl: every page state
 * the incident contracts allow, rendered through the real app and observed against its contract.
 *
 *   The Incidents tab: as read (active, closed as kept, a closed one read and not kept yet, rehearsals apart), none
 *   active, unavailable, and the shipped policy's not published (./workbench-ops.js).
 *   An active incident in every section, its records drawn through a published view (the summary's status blocks), a
 *   view they do not match (named, then generic) and none (generic); its state answer; the poll's markup; a new revision;
 *   the read failing (the last read that held, as last read, and held false); unobserved since a time; a rehearsal's
 *   incident (the band); one whose record names no accountable owner and no protocol (the fault, no act offered, the
 *   handover not declared); one the read does not name (404).
 *   The pill and the palette: the viewer's own last read (6.7), never shown to a viewer without a SideFX session.
 *   A closed incident: each read kept create-only (RD7, RI7), every section drawn from the store as read, whose read it is;
 *   still shown as kept when the read fails and to a viewer with no session; X4 on what was kept.
 *   RS2 (the crawl's policy declares approve-plan, A1): the response section offers the plan's act that action pins, never
 *   a delegated one; propose stores a ready action turn about the incident in a conversation of the viewer's own started
 *   from it (303 to it), its payload the plan's input as answered with the approver's principal, admitting nothing; its
 *   card names what runs on what, under which authority, its effect and what may repeat; approving admits once (W1, W2,
 *   X2 counted). Then 6.7: the incident links that conversation and the review's Timing for the viewer's own request
 *   (another's stays a row), and the conversation links back. On the shipped policy nothing is offered and the post is
 *   not declared; a post its contract refuses is a 400. The palette's latest rehearsal is the viewer's own last read.
 *
 * X2 (nothing here admits a run) is asserted by driveOperations over the whole drive.
 */
import assert from 'node:assert/strict';
import { INCIDENT_SECTIONS } from '../../src/lib/workbench-paths.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { paths, schemaOf } from './workbench-ops.js';
import { workbenchForm } from './workbench-forms.js';
import { noticeIn } from './workbench-compose.js';
import { finishRun } from './workbench-ops-runs.js';

/** A published outcome view for the incident record's contract, with the given status blocks (the crawl's fixture). @param {string} contractId @param {number} revision @param {any[]} blocks @param {any} maps @param {number} at */
const viewRecord = (contractId, revision, blocks, maps, at) => ({
  id: contractId,
  view: { contractId, name: 'Incident', revision, state: 'published', blocks, omitted: [], maps },
  updatedBy: 'admin',
  updatedAt: new Date(at).toISOString(),
  action: 'publish',
});

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveIncident(d) {
  const { b, glass, owner, clock, expect, submit, postBody, state, stored } = d;
  const ops = workbenchPolicy.operations;
  const [active, closed, noProtocol] = schemaOf('external/sfx-api/incident.schema.json').examples;
  const [listed] = schemaOf('external/sfx-api/incidents.schema.json').examples;
  const later = () => void (clock.t += (ops.readCacheSeconds + 1) * 1000);
  const tabOf = (/** @type {string} */ id, /** @type {string} */ tab) => paths.withQuery(paths.networkIncident(id), { tab });

  // ------------------------------------------------ 4 · the Incidents tab, as read
  later();
  const list = await expect(b, 'incidents: as read', paths.networkIncidents(), 200);
  for (const i of listed.incidents) assert.ok(list.text.includes(paths.networkIncident(i.incidentId)), 'every active incident the read answers is listed (screen 4)');

  // ------------------------------------------------ 5 to 11 · an active incident, every section, drawn generically
  later();
  for (const tab of INCIDENT_SECTIONS) await expect(b, `the active incident: ${tab}`, tabOf(active.incidentId, tab), 200);
  const overview = await expect(b, 'the active incident (its poll and its signals)', paths.networkIncident(active.incidentId), 200);
  assert.ok(overview.text.includes(`data-wb-incident-poll="${paths.networkIncidentState(active.incidentId)}"`), 'an active incident read now follows its state while open (RD7)');
  for (const r of active.records.filter((/** @type {any} */ x) => x.part === 'signal')) assert.ok(overview.text.includes(paths.networkSignal(r.id)), 'from an incident to each signal (6.7)');
  const first = await state(b, 'the active incident\'s state', active.incidentId);
  assert.equal(first.held, true);
  const home = await expect(b, 'home, after reading an active incident (the pill: the viewer\'s own last read)', paths.home(), 200);
  assert.ok(home.text.includes(paths.networkIncident(active.incidentId)), 'every page shows the incident the viewer last read active (6.7)');
  const glassHome = await expect(glass, 'break-glass home (no SideFX session: no pill, never another person\'s read)', paths.home(), 200);
  assert.ok(!glassHome.text.includes(paths.networkIncident(active.incidentId)), 'the pill is the viewer\'s own last read, never another person\'s (6.7)');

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
  later();
  const viewed = await expect(b, 'the active incident, its record through its published view', paths.networkIncident(active.incidentId), 200);
  assert.ok(viewed.text.includes('Responding'), 'the incident\'s states are its view\'s words (V7, X1)');
  await expect(b, 'incidents, each row\'s states through the published view', paths.networkIncidents(), 200);
  // A view the record does not match: named, and the record drawn from its field names (W10).
  await owner.app.content.put('views', contractId, viewRecord(contractId, 2, [{ primitive: 'status', items: [{ label: 'Nothing', value: { pointer: '/notAMember', as: 'code', map: 'states' } }] }], { states: {} }, clock.t));
  later();
  await expect(b, 'the active incident, a published view its record does not match', paths.networkIncident(active.incidentId), 200);
  await expect(b, 'incidents, a view the records do not match', paths.networkIncidents(), 200);
  await owner.app.content.remove('views', contractId);

  // A new revision: the state answer counts the distinct answers this person's reads returned.
  owner.fake.setOperations({ incident: { [active.incidentId]: { ...active, revision: active.revision + 1 } } });
  later();
  const second = await state(b, 'the active incident\'s state, after it changed', active.incidentId);
  assert.ok(second.revision > first.revision, 'a changed incident answers a new revision');

  // The read failing: the last read that held, shown as last read; the state answer says the read did not hold.
  owner.fake.setOperations({ incident: { [active.incidentId]: { status: 503 } } });
  later();
  for (const tab of ['overview', 'response', 'data']) await expect(b, `the active incident, its read unavailable (as last read): ${tab}`, tabOf(active.incidentId, tab), 200);
  const failing = await state(b, 'the active incident\'s state, its read unavailable', active.incidentId);
  assert.equal(failing.held, false);

  // Unobserved since a time (RI5): the frame draws it, and the pill says so.
  owner.fake.setOperations({ incident: { [active.incidentId]: { ...active, observed: false, since: '2026-12-03T19:15:00.000Z' } } });
  later();
  await expect(b, 'the active incident, its service unobserved', paths.networkIncident(active.incidentId), 200);
  await expect(b, 'home, the pill saying unobserved', paths.home(), 200);

  // A rehearsal's incident (RD12): the band on its page, and its row apart from the service's.
  const rehearsed = { ...active, incidentId: 'rehearsal-incident-1', cohort: 'rehearsal' };
  owner.fake.setOperations({
    incident: { [rehearsed.incidentId]: rehearsed },
    incidents: { ...listed, incidents: [...listed.incidents, { ...listed.incidents[0], incidentId: rehearsed.incidentId, cohort: 'rehearsal' }] },
  });
  later();
  await expect(b, 'a rehearsal\'s incident', paths.networkIncident(rehearsed.incidentId), 200);
  await expect(b, 'incidents, a rehearsal\'s apart', paths.networkIncidents(), 200);
  owner.fake.setOperations({});

  // ------------------------------------------------ 13 · no protocol, no accountable owner named (RI8)
  later();
  for (const tab of ['overview', 'response', 'data']) {
    const page = await expect(b, `the no-protocol incident: ${tab}`, tabOf(noProtocol.incidentId, tab), 200);
    assert.ok(page.text.includes('wb-in-fault'), 'an incident whose record names no accountable owner says so (RI8)');
  }
  await expect(b, 'an incident the read does not name (404)', paths.networkIncident('not-an-incident'), 404);
  await state(b, 'an incident the read does not name: its state (404)', 'not-an-incident', 404);

  // ------------------------------------------------ 12 · closed: each read kept create-only, as it was read
  later();
  await expect(b, 'the active incident, read again before it closes (the pill points at it)', paths.networkIncident(active.incidentId), 200);
  owner.fake.setOperations({ incident: { [closed.incidentId]: 1 } });
  later();
  for (const tab of INCIDENT_SECTIONS) await expect(b, `the incident, closed: ${tab}`, tabOf(closed.incidentId, tab), 200);
  await state(b, 'the closed incident\'s state', closed.incidentId);
  const kept = await stored('incidents');
  assert.ok(kept.some((c) => c.incidentId === closed.incidentId), 'a closed incident\'s read is kept (RD7)');
  for (const c of kept) {
    assert.ok(c.records.length <= ops.recordsKept, 'a kept incident holds no more records than policy keeps (X4)');
    for (const r of c.records) assert.ok(Buffer.byteLength(JSON.stringify(r.record)) <= ops.recordMaxBytes, 'a kept record is within its bound (X4)');
  }
  const closedHome = await expect(b, 'home, after reading the incident closed (no pill)', paths.home(), 200);
  assert.ok(!closedHome.text.includes('wb-inc-pill'), 'the pill shows an active incident only');
  await expect(b, 'incidents, with one kept', paths.networkIncidents(), 200);
  await expect(glass, 'break-glass: the closed incident, as kept (nothing is read to show it)', paths.networkIncident(closed.incidentId), 200);
  owner.fake.setOperations({ incidents: 2, incident: { [closed.incidentId]: { status: 503 } } });
  later();
  await expect(b, 'incidents: none active', paths.networkIncidents(), 200);
  await expect(b, 'the closed incident, its read unavailable: shown as kept', paths.networkIncident(closed.incidentId), 200);
  // A closed incident the list answers and nobody kept yet: as read now.
  owner.fake.setOperations({ incidents: { ...listed, incidents: [{ ...listed.incidents[0], incidentId: 'closed-not-kept', closed: true, closedAt: '2026-12-03T19:24:10.336Z' }] } });
  later();
  await expect(b, 'incidents: one closed and not kept yet', paths.networkIncidents(), 200);
  owner.fake.setOperations({ incidents: { status: 503 } });
  later();
  await expect(b, 'incidents: the read unavailable', paths.networkIncidents(), 200);
  owner.fake.setOperations({});

  // ------------------------------------------------ RS2: an act the plan permits, proposed, approved on its card, admitted once
  // The crawl's policy declares approve-plan (A1; ./workbench-ops-person.js crawlWorkbenchPolicy): the plan's act whose
  // capability it pins is offered; a delegated act never is (RI3).
  owner.fake.setOperations({});
  later();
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
  const doc = (await stored('workbench')).find((x) => x.conversationId === cid);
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
  owner.fake.setOperations({ incident: { [active.incidentId]: { ...active, obligations: [{ runId }, ...active.obligations] } } });
  later();
  const withObligations = await expect(b, 'the active incident: its obligations (the viewer\'s own request linked)', paths.networkIncident(active.incidentId), 200);
  const timing = paths.withQuery(paths.review(cid), { tab: 'timing', turn: ran.turns[0].turnId }).replace(/&/g, '&amp;');
  assert.ok(withObligations.text.includes(`href="${timing}"`), 'the viewer\'s own request links to the review\'s Timing');
  assert.equal((withObligations.text.match(/tab=timing/g) ?? []).length, 1, 'another person\'s request is never linked (RI11)');
  const where = await expect(b, 'the active incident: response (where its acts ran)', tabOf(active.incidentId, 'response'), 200);
  assert.ok(where.text.includes(`href="${paths.conversation(cid)}"`), 'from an incident to the conversation its act ran in');
  const started = await expect(b, 'the conversation started from the incident (where it started)', paths.conversation(cid), 200);
  assert.ok(started.text.includes(`href="${paths.networkIncident(active.incidentId)}"`), 'a conversation started from an incident links back to it');
  owner.fake.setOperations({});

  // The shipped policy declares no action: nothing is offered and the post proposes nothing (not declared). A post its
  // contract refuses is a 400.
  const shippedHome = await expect(d.shipped, 'shipped policy: home (a form token)', paths.home(), 200);
  const refused = await postBody(d.shipped, 'shipped policy: propose an act (not declared)', shippedHome, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId, action: 'approve-plan' });
  assert.equal(noticeIn(refused.location), 'not-declared');
  assert.ok(!/value="propose"/.test(refused.page.text), 'nothing is offered on the shipped policy');
  await postBody(b, 'propose an action no contract permits (400)', response, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId, action: 'restart' }, { status: 400, observe: false });
  await postBody(b, 'propose a malformed act (400)', response, paths.networkIncident(active.incidentId), { intent: 'propose', act: 'not an act', action: 'approve-plan' }, { status: 400, observe: false });

  // 6.7: the palette's latest rehearsal is the viewer's own last rehearsals read, never a live probe.
  later();
  await expect(b, 'rehearsals (the viewer\'s own read)', paths.networkRehearsals(), 200);
  const [newest] = schemaOf('external/sfx-api/rehearsals.schema.json').examples[0].rehearsals.slice().sort((/** @type {any} */ x, /** @type {any} */ y) => String(y.at).localeCompare(String(x.at)));
  const palette = await expect(b, 'home: the palette offers the latest rehearsal the viewer read', paths.home(), 200);
  assert.ok(palette.text.includes(paths.networkRehearsal(newest.rehearsalId)), 'the palette offers the latest rehearsal of the viewer\'s own read (6.7)');
}
