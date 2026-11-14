// @ts-check
/**
 * The person track's crawl (docs/incident-operations-plan.md RS4, RV3, RD8; screens 14 to 16), called by
 * ./workbench-ops.js driveOperations. The foundation's states: the person's own turn while its run is open, its advisory
 * read with the run (the fake answers the advisory contract's first example for the person's own run), and the advisory's
 * last state kept with the turn once, at the run's end (the stored conversation v5 holds it). The person track adds
 * delivered after its deadline and ended undelivered (the advisory read again on viewing) here.
 */
import assert from 'node:assert/strict';
import { finishRun } from './workbench-ops-runs.js';
import { paths, schemaOf } from './workbench-ops.js';

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function drivePerson(d) {
  const { b, owner, expect, submit, stored } = d;
  owner.fake.planRuns({ states: [null, 'running', 'running', 'completed'] });
  const home = await expect(b, 'home (the person\'s own objective)', paths.home(), 200);
  const started = await submit(b, 'the person\'s objective', home, paths.home(), { intent: 'objective' }, { set: { objective: schemaOf('workbench/input/objective.schema.json').examples[0].objective } });
  const at = started.location.split('?')[0];
  const turn = (await stored('workbench')).find((x) => at.endsWith(x.conversationId)).turns[0];
  await submit(b, 'approve the person\'s objective', started.page, at, { intent: 'approve', turn: turn.turnId });
  const { doc } = await finishRun(d, at, 'the person\'s run (its advisory read with it)');
  assert.ok(doc.turns[0].advisory, 'the advisory\'s last state is kept with the turn at the run\'s end (RD8)');
  await expect(b, 'the person\'s finished turn, its advisory as kept', at, 200);
  owner.fake.planRuns();
}
