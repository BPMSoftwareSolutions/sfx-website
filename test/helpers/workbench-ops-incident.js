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
 *   The propose post: its own contract refuses every act while no act is declared (RI2: the generated action ids accept
 *   nothing, policy/workbench actions is {}), so nothing is proposed and nothing admitted. Once the GCP plan's A1 declares
 *   an action, the response section offers it and a crawl policy can drive propose, the ready turn about the incident and
 *   its approval card.
 *
 * X2 (nothing here admits a run) is asserted by driveOperations over the whole drive.
 */
import assert from 'node:assert/strict';
import { INCIDENT_SECTIONS } from '../../src/lib/workbench-paths.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { paths, schemaOf } from './workbench-ops.js';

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
  const { b, glass, owner, clock, expect, postBody, state, stored } = d;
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

  // ------------------------------------------------ RI2: the propose post's own contract refuses every act while none is declared
  later();
  const page = await expect(b, 'the active incident: response (to propose an act)', tabOf(active.incidentId, 'response'), 200);
  assert.ok(!/name="intent" value="propose"/.test(page.text), 'no act is offered while no action is declared (policy/workbench actions is {})');
  const act = active.acts.find((/** @type {any} */ a) => !a.delegated);
  await postBody(b, 'propose an act (no act is declared: refused by its contract)', page, paths.networkIncident(active.incidentId), { intent: 'propose', act: act.actId, action: 'approve-plan' }, { status: 400, observe: false });
}
