// @ts-check
/**
 * The health track's crawl (docs/incident-operations-plan.md SL4, LR2, PG1; screens 1 to 3, 18 to 21), called by
 * ./workbench-ops.js driveOperations. Every state the health pages draw, through HTTP against the fake API:
 *
 *   Service levels  each section (objectives, signals, measures) for the service the read covers, one named by ?service=
 *                   and one the read does not cover; the read answering a degraded service (four signals, two channels),
 *                   the service unobserved (its channel silent), covering no service, and observed with no signal (none);
 *                   the read failing after this person read it (shown as last read) and before; the shipped policy (not
 *                   published) and a viewer without a session.
 *   Evaluations     none kept (no evaluation capability is declared), then the contract's examples kept (written through
 *                   the store, which validates them: until the evaluate act is declared nothing else writes one): the
 *                   latest drawn through its record's view, the measures of the latest that answers them, each one over
 *                   time; on the shipped policy too (kept evaluations show while the condition read is not published).
 *   One signal      every signal of the read (a correlated pair, a provider-reported event that may affect), one whose
 *                   correlation does not resolve, one the read does not name (404), and the read failing (last read).
 *   Rehearsals      the tab (scenarios with and without rehearsals, a rehearsal of an undeclared scenario), none declared,
 *                   the read failing; each rehearsal the read names, one it does not (404), and one whose read fails.
 *
 * X2 (nothing here admits a run) is the driver's; X4 here: every kept evaluation within policy/workbench
 * operations.recordMaxBytes, and no page shows more signals or rehearsals than its bound.
 */
import assert from 'node:assert/strict';
import { SERVICE_LEVELS_TABS } from '../../src/lib/workbench-paths.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { paths, schemaOf } from './workbench-ops.js';

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveHealth(d) {
  const { b, owner, glass, shipped, clock, expect, seed, stored } = d;
  const ops = workbenchPolicy.operations;
  const conditions = schemaOf('external/sfx-api/conditions.schema.json').examples;
  const service = conditions[0].services[0].service;
  const levels = (/** @type {Record<string, string>} */ q) => paths.withQuery(paths.networkServiceLevels(), q);
  /** Let this person's cached read expire, so the next view reads again (RD7). */
  const later = () => void (clock.t += (ops.readCacheSeconds + 1) * 1000);

  // ------------------------------------------------- Service levels: no evaluation kept yet (not declared)
  later();
  for (const tab of SERVICE_LEVELS_TABS) {
    await expect(b, `service levels: ${tab}`, levels({ tab }), 200);
    await expect(b, `service levels: ${tab}, one service`, levels({ tab, service }), 200);
    await expect(shipped, `shipped policy: service levels: ${tab}`, levels({ tab }), 200);
  }
  await expect(b, 'service levels: a service the read does not cover', levels({ tab: 'signals', service: 'not-covered' }), 200);

  // ------------------------------------------------- the condition read's other answers
  for (const [i, label] of /** @type {const} */ ([[1, 'unobserved'], [2, 'covering no service'], [3, 'observed, no signal (none)']])) {
    owner.fake.setOperations({ conditions: i });
    later();
    for (const tab of ['objectives', 'signals']) await expect(b, `service levels: ${tab}, the read ${label}`, levels({ tab }), 200);
  }
  owner.fake.setOperations({});
  later();
  const read = await expect(b, 'service levels: signals, as read', levels({ tab: 'signals' }), 200);
  const shown = (read.text.match(/class="wb-rowcard wb-hl-sigrow"/g) ?? []).length;
  assert.ok(shown > 0 && shown <= ops.signalsShown, 'the Signals section shows the read\'s signals, within policy/workbench operations.signalsShown (X4)');

  // ------------------------------------------------- one signal
  const signals = conditions[0].services[0].signals;
  for (const s of signals) await expect(b, `signal ${s.signalId.slice(0, 8)}`, paths.networkSignal(s.signalId), 200);
  await expect(b, 'a signal the read does not name (404)', paths.networkSignal('not-a-signal'), 404);
  const correlated = signals.find((/** @type {any} */ s) => s.correlatedWith?.length);
  owner.fake.setOperations({ conditions: { ...conditions[0], services: [{ ...conditions[0].services[0], signals: signals.filter((/** @type {any} */ s) => !correlated.correlatedWith.includes(s.signalId)) }] } });
  later();
  await expect(b, 'signal: a correlation that does not resolve within the read', paths.networkSignal(correlated.signalId), 200);

  // ------------------------------------------------- the read failing: what this person last read, as last read
  owner.fake.setOperations({ conditions: { status: 503 }, rehearsals: { status: 503 } });
  later();
  await expect(b, 'service levels: the read unavailable (as last read)', levels({ tab: 'signals' }), 200);
  await expect(b, 'service levels: objectives, the read unavailable', levels({ tab: 'objectives' }), 200);
  await expect(b, 'signal: the read unavailable (as last read)', paths.networkSignal(signals[0].signalId), 200);
  await expect(b, 'rehearsals: the read unavailable (as last read)', paths.networkRehearsals(), 200);
  owner.fake.setOperations({});
  for (const [who, br] of /** @type {const} */ ([['break-glass', glass], ['shipped policy', shipped]])) await expect(br, `${who}: service levels: signals`, levels({ tab: 'signals' }), 200);

  // ------------------------------------------------- kept evaluations (GD10, M2): the contract's examples
  for (const doc of schemaOf('workbench/evaluation.schema.json').examples) await seed('evaluations', doc);
  later();
  for (const tab of SERVICE_LEVELS_TABS) {
    await expect(b, `service levels: ${tab}, evaluations kept`, levels({ tab }), 200);
    await expect(shipped, `shipped policy: service levels: ${tab}, evaluations kept`, levels({ tab, service }), 200);
  }
  for (const doc of await stored('evaluations')) assert.ok(Buffer.byteLength(JSON.stringify(doc.record)) <= ops.recordMaxBytes, `kept evaluation ${doc.id}: its record is within policy/workbench operations.recordMaxBytes (X4)`);

  // ------------------------------------------------- rehearsals
  const rehearsals = schemaOf('external/sfx-api/rehearsals.schema.json').examples;
  later();
  const tab = await expect(b, 'rehearsals', paths.networkRehearsals(), 200);
  assert.ok((tab.text.match(/class="wb-rowcard wb-pn-rhrow"/g) ?? []).length <= ops.rehearsalsShown, 'the Rehearsals tab shows at most policy/workbench operations.rehearsalsShown rehearsals (X4)');
  const one = schemaOf('external/sfx-api/rehearsal.schema.json').examples;
  for (const r of one) await expect(b, `rehearsal ${r.rehearsalId.slice(0, 8)}`, paths.networkRehearsal(r.rehearsalId), 200);
  await expect(b, 'a rehearsal the read does not name (404)', paths.networkRehearsal(rehearsals[0].rehearsals[0].rehearsalId), 404);
  owner.fake.setOperations({ rehearsal: { [one[0].rehearsalId]: { status: 503 } } });
  later();
  await expect(b, 'rehearsal: the read unavailable (as last read)', paths.networkRehearsal(one[0].rehearsalId), 200);
  owner.fake.setOperations({ rehearsal: { 'never-read-before': { status: 503 } } });
  await expect(b, 'rehearsal: the read unavailable, never read before', paths.networkRehearsal('never-read-before'), 200);
  const stray = { ...rehearsals[0].rehearsals[0], rehearsalId: 'a1b2c3d4-0000-4000-8000-000000000001', scenarioId: 'not-declared-here' };
  owner.fake.setOperations({ rehearsals: { ...rehearsals[0], rehearsals: [...rehearsals[0].rehearsals, stray] } });
  later();
  await expect(b, 'rehearsals: a rehearsal of a scenario the read does not declare', paths.networkRehearsals(), 200);
  owner.fake.setOperations({ rehearsals: 1 });
  later();
  await expect(b, 'rehearsals: none declared', paths.networkRehearsals(), 200);
  owner.fake.setOperations({});
  later();
}
