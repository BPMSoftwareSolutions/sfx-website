// @ts-check
/**
 * The incident track's crawl (docs/incident-operations-plan.md IN2, RV2, RS2; screens 4 to 13, 17, 22), called by
 * ./workbench-ops.js driveOperations. The foundation's states: the Incidents tab (as read, empty, unavailable); an active
 * incident in every section, its state answer, and the pill and palette it leaves on every page (the viewer's own last
 * read); the incident once its read says it closed, kept create-only as it was read (RD7, RI7) and shown as read; the
 * no-protocol incident; one the read does not name (404); and the propose post, which its own contract refuses while no
 * act is declared (RI2: the generated action ids accept nothing). The incident track adds its screens' states here.
 */
import assert from 'node:assert/strict';
import { INCIDENT_SECTIONS } from '../../src/lib/workbench-paths.js';
import { paths, schemaOf } from './workbench-ops.js';

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveIncident(d) {
  const { b, owner, clock, expect, postBody, state, stored } = d;
  const [active, closed, noProtocol] = schemaOf('external/sfx-api/incident.schema.json').examples;
  await expect(b, 'incidents', paths.networkIncidents(), 200);
  for (const tab of INCIDENT_SECTIONS) await expect(b, `the active incident: ${tab}`, paths.withQuery(paths.networkIncident(active.incidentId), { tab }), 200);
  await state(b, 'the active incident\'s state', active.incidentId);
  const home = await expect(b, 'home, after reading an active incident (the pill: the viewer\'s own last read)', paths.home(), 200);
  assert.ok(home.text.includes(paths.networkIncident(active.incidentId)), 'every page shows the incident the viewer last read active (6.7)');
  await expect(b, 'the no-protocol incident', paths.networkIncident(noProtocol.incidentId), 200);
  await expect(b, 'an incident the read does not name (404)', paths.networkIncident('not-an-incident'), 404);
  await state(b, 'an incident the read does not name: its state (404)', 'not-an-incident', 404);

  // Closed: each read of it kept create-only, as it was read; the page renders the latest, and says whose read it is.
  owner.fake.setOperations({ incident: { [closed.incidentId]: 1 } });
  clock.t += 60_000;
  await expect(b, 'the incident, closed', paths.networkIncident(closed.incidentId), 200);
  await state(b, 'the closed incident\'s state', closed.incidentId);
  assert.ok((await stored('incidents')).some((c) => c.incidentId === closed.incidentId), 'a closed incident\'s read is kept (RD7)');
  await expect(b, 'incidents, with one kept', paths.networkIncidents(), 200);
  owner.fake.setOperations({ incidents: 2, incident: { [closed.incidentId]: { status: 503 } } });
  clock.t += 60_000;
  await expect(b, 'incidents: none active', paths.networkIncidents(), 200);
  await expect(b, 'the closed incident, its read unavailable: shown as kept', paths.networkIncident(closed.incidentId), 200);
  owner.fake.setOperations({ incidents: { status: 503 } });
  await expect(b, 'incidents: the read unavailable', paths.networkIncidents(), 200);
  owner.fake.setOperations({});

  // RI2: the propose post's own contract refuses every act while none is declared (nothing proposed, nothing admitted).
  const page = await expect(b, 'the active incident (to propose an act)', paths.networkIncident(active.incidentId), 200);
  await postBody(b, 'propose an act (no act is declared: refused by its contract)', page, paths.networkIncident(active.incidentId), { intent: 'propose', act: 'act-restart', action: 'restart' }, { status: 400, observe: false });
}
