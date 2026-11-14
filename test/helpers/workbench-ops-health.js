// @ts-check
/**
 * The health track's crawl (docs/incident-operations-plan.md SL4, LR2, PG1; screens 1 to 3, 18 to 21), called by
 * ./workbench-ops.js driveOperations. The foundation's states: the Service levels tab's three sections, for one service
 * the condition read covers and for none; each signal the read names, and one it does not (404); the read unobserved,
 * covering no service, and unavailable; the Rehearsals tab and each rehearsal the read names, one it does not (404), and
 * the read unavailable. The health track adds its screens' states here (and the program board's, PG1).
 */
import { SERVICE_LEVELS_TABS } from '../../src/lib/workbench-paths.js';
import { paths, schemaOf } from './workbench-ops.js';

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveHealth(d) {
  const { b, owner, expect } = d;
  const conditions = schemaOf('external/sfx-api/conditions.schema.json').examples;
  const service = conditions[0].services[0].service;
  for (const tab of SERVICE_LEVELS_TABS) {
    await expect(b, `service levels: ${tab}`, paths.withQuery(paths.networkServiceLevels(), { tab }), 200);
    await expect(b, `service levels: ${tab}, one service`, paths.withQuery(paths.networkServiceLevels(), { tab, service }), 200);
  }
  for (const s of conditions[0].services[0].signals) await expect(b, `signal ${s.signalId.slice(0, 8)}`, paths.networkSignal(s.signalId), 200);
  await expect(b, 'a signal the read does not name (404)', paths.networkSignal('not-a-signal'), 404);
  for (const [i, label] of /** @type {const} */ ([[1, 'unobserved'], [2, 'covering no service']])) {
    owner.fake.setOperations({ conditions: i });
    await expect(b, `service levels: the read ${label}`, paths.withQuery(paths.networkServiceLevels(), { tab: 'signals' }), 200);
  }
  owner.fake.setOperations({ conditions: { status: 503 }, rehearsals: { status: 503 } });
  await expect(b, 'service levels: the read unavailable', paths.networkServiceLevels(), 200);
  await expect(b, 'rehearsals: the read unavailable', paths.networkRehearsals(), 200);
  owner.fake.setOperations({});

  const rehearsals = schemaOf('external/sfx-api/rehearsals.schema.json').examples[0];
  await expect(b, 'rehearsals', paths.networkRehearsals(), 200);
  for (const r of schemaOf('external/sfx-api/rehearsal.schema.json').examples) await expect(b, `rehearsal ${r.rehearsalId.slice(0, 8)}`, paths.networkRehearsal(r.rehearsalId), 200);
  await expect(b, 'a rehearsal the read does not name (404)', paths.networkRehearsal(rehearsals.rehearsals[0].rehearsalId), 404);
  owner.fake.setOperations({ rehearsals: 1 });
  await expect(b, 'rehearsals: none declared', paths.networkRehearsals(), 200);
  owner.fake.setOperations({});
}
