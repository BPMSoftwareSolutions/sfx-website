// @ts-check
/**
 * The health track's observation tests (docs/incident-operations-plan.md SL4, LR2, PG1; screens 1 to 3, 18 to 21), called by
 * ./workbench-ops.js driveOperations. Every state the health pages draw, through HTTP. The conditions and the rehearsals
 * are estate query capabilities' outcomes (read-service-conditions, list-rehearsals, read-rehearsal: U19, U20), kept as
 * captures of approved runs (workbench/query-capture); none is declared, so the observation run keeps them from the capture
 * contract's examples (d.capture), and no fake Host operation serves any of them:
 *
 *   Service levels  each section with nothing kept (not declared, U20), then each kept outcome as the latest: a degraded
 *                   service (four signals, two channels), the service unobserved (its channel silent), covering no
 *                   service, and observed with no signal (none); one named by ?service= and one the capture does not
 *                   cover; on the shipped policy and for a viewer without a session (the capture shows to both: it is
 *                   the store's).
 *   Evaluations     none kept (no evaluation capability is declared), then the contract's examples kept (written through
 *                   the store, which validates them: until the evaluate act is declared nothing else writes one): the
 *                   latest drawn through its record's view, the measures of the latest that answers them, each one over
 *                   time; on the shipped policy too.
 *   One signal      not declared while nothing is kept; every signal of the latest capture (a correlated pair, a
 *                   provider-reported event that may affect), one whose correlation does not resolve, one the capture does
 *                   not name (404).
 *   Rehearsals      not declared while nothing is kept; the tab (scenarios with and without rehearsals, a rehearsal of an
 *                   undeclared scenario), none declared; each rehearsal its own capture names, one drawn from the list's
 *                   row, one no capture names (404).
 *
 * X2 (nothing here admits a run) is the driver's; X4 here: every kept evaluation within policy/workbench
 * operations.recordMaxBytes, and no page shows more signals or rehearsals than its bound.
 */
import assert from 'node:assert/strict';
import { SERVICE_LEVELS_TABS } from '../../src/lib/workbench-paths.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { capturesOf, paths, schemaOf } from './workbench-ops.js';

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveHealth(d) {
  const { b, owner, glass, shipped, expect, seed, stored, capture } = d;
  const ops = workbenchPolicy.operations;
  const conditions = capturesOf('service-conditions').map((/** @type {any} */ c) => c.outcome);
  const service = conditions[0].services[0].service;
  const levels = (/** @type {Record<string, string>} */ q) => paths.withQuery(paths.networkServiceLevels(), q);
  // What the pages asked the API for, beyond the session and the catalog the shell names services from.
  const apiCalls = () => owner.fake.requests.filter((r) => !/^\/sfx\/v1\/(?:session|circuits)/.test(r.path)).length;

  // ------------------------------------------------- Service levels: nothing kept, no query declared (U20)
  for (const tab of SERVICE_LEVELS_TABS) {
    const page = await expect(b, `service levels: ${tab}, not declared`, levels({ tab }), 200);
    if (tab !== 'measures') assert.ok(page.text.includes('wb-abs-not-declared'), 'with nothing kept the condition says not declared (U20)');
    await expect(shipped, `shipped policy: service levels: ${tab}`, levels({ tab }), 200);
  }
  await expect(b, 'a signal, nothing kept (not declared)', paths.networkSignal(conditions[0].services[0].signals[0].signalId), 200);

  // ------------------------------------------------- each kept outcome, as the latest capture (RD7)
  const calls = apiCalls();
  for (const [i, label] of /** @type {const} */ ([[1, 'unobserved'], [2, 'covering no service'], [3, 'observed, no signal (none)']])) {
    await capture('service-conditions', conditions[i]);
    for (const tab of ['objectives', 'signals']) await expect(b, `service levels: ${tab}, the capture ${label}`, levels({ tab }), 200);
  }
  await capture('service-conditions', conditions[0]);
  for (const tab of SERVICE_LEVELS_TABS) {
    await expect(b, `service levels: ${tab}, as kept`, levels({ tab }), 200);
    await expect(b, `service levels: ${tab}, one service`, levels({ tab, service }), 200);
  }
  await expect(b, 'service levels: a service the capture does not cover', levels({ tab: 'signals', service: 'not-covered' }), 200);
  const read = await expect(b, 'service levels: signals, as kept', levels({ tab: 'signals' }), 200);
  const shown = (read.text.match(/class="wb-rowcard wb-hl-sigrow"/g) ?? []).length;
  assert.ok(shown > 0 && shown <= ops.signalsShown, 'the Signals section shows the capture\'s signals, within policy/workbench operations.signalsShown (X4)');
  assert.ok(read.text.includes('class="wb-asread"'), 'the page says whose capture it draws and how old (RD7)');
  for (const [who, br] of /** @type {const} */ ([['break-glass', glass], ['shipped policy', shipped]])) await expect(br, `${who}: service levels: signals`, levels({ tab: 'signals' }), 200);

  // ------------------------------------------------- one signal
  const signals = conditions[0].services[0].signals;
  for (const s of signals) await expect(b, `signal ${s.signalId.slice(0, 8)}`, paths.networkSignal(s.signalId), 200);
  await expect(b, 'a signal the capture does not name (404)', paths.networkSignal('not-a-signal'), 404);
  const correlated = signals.find((/** @type {any} */ s) => s.correlatedWith?.length);
  await capture('service-conditions', { ...conditions[0], services: [{ ...conditions[0].services[0], signals: signals.filter((/** @type {any} */ s) => !correlated.correlatedWith.includes(s.signalId)) }] });
  await expect(b, 'signal: a correlation that does not resolve within the capture', paths.networkSignal(correlated.signalId), 200);
  await capture('service-conditions', conditions[0]);
  assert.equal(apiCalls(), calls, 'viewing the kept conditions reads nothing from the API (X2, RD7)');

  // ------------------------------------------------- kept evaluations (GD10, M2): the contract's examples
  for (const doc of schemaOf('workbench/evaluation.schema.json').examples) await seed('evaluations', doc);
  for (const tab of SERVICE_LEVELS_TABS) {
    await expect(b, `service levels: ${tab}, evaluations kept`, levels({ tab }), 200);
    await expect(shipped, `shipped policy: service levels: ${tab}, evaluations kept`, levels({ tab, service }), 200);
  }
  for (const doc of await stored('evaluations')) assert.ok(Buffer.byteLength(JSON.stringify(doc.record)) <= ops.recordMaxBytes, `kept evaluation ${doc.id}: its record is within policy/workbench operations.recordMaxBytes (X4)`);

  // ------------------------------------------------- rehearsals
  const lists = capturesOf('rehearsals').map((/** @type {any} */ c) => c.outcome);
  const one = capturesOf('rehearsal').map((/** @type {any} */ c) => c.outcome);
  const none = await expect(b, 'rehearsals, nothing kept (not declared)', paths.networkRehearsals(), 200);
  assert.ok(none.text.includes('wb-abs-not-declared'), 'with nothing kept the tab says not declared (U19)');
  await expect(b, 'a rehearsal, nothing kept (not declared)', paths.networkRehearsal(one[0].rehearsalId), 200);
  await capture('rehearsals', lists[0]);
  const tab = await expect(b, 'rehearsals, as kept', paths.networkRehearsals(), 200);
  assert.ok((tab.text.match(/class="wb-rowcard wb-pn-rhrow"/g) ?? []).length <= ops.rehearsalsShown, 'the Rehearsals tab shows at most policy/workbench operations.rehearsalsShown rehearsals (X4)');
  const listed = lists[0].rehearsals.find((/** @type {any} */ x) => !one.some((/** @type {any} */ o) => o.rehearsalId === x.rehearsalId));
  if (listed) await expect(b, 'a rehearsal the list capture names, drawn from its row', paths.networkRehearsal(listed.rehearsalId), 200);
  for (const r of one) {
    await capture('rehearsal', r);
    await expect(b, `rehearsal ${r.rehearsalId.slice(0, 8)}, as kept`, paths.networkRehearsal(r.rehearsalId), 200);
  }
  await expect(b, 'a rehearsal no capture names (404)', paths.networkRehearsal('a1b2c3d4-0000-4000-8000-00000000ffff'), 404);
  const stray = { ...lists[0].rehearsals[0], rehearsalId: 'a1b2c3d4-0000-4000-8000-000000000001', scenarioId: 'not-declared-here' };
  await capture('rehearsals', { ...lists[0], rehearsals: [...lists[0].rehearsals, stray] });
  await expect(b, 'rehearsals: a rehearsal of a scenario the capture does not declare', paths.networkRehearsals(), 200);
  await capture('rehearsals', lists[1]);
  await expect(b, 'rehearsals: none declared', paths.networkRehearsals(), 200);
  // The latest list capture is the owner's own, with rehearsals (the palette's latest rehearsal, 6.7).
  await capture('rehearsals', lists[0]);
}
