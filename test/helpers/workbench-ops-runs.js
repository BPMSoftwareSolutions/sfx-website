// @ts-check
/**
 * The runs track's crawl (docs/incident-operations-plan.md 7.8, RN1 to RN3; screens 23 to 29), called by
 * ./workbench-ops.js driveOperations. The foundation's states: "Inspect a run by its id" (303 to its page; an id that is
 * not one is ignored), every tab of the owner's two held runs (each complete: read once and kept, RN2), and a run of the
 * owner's own conversation whose output kept a continuation, approved, finished, kept and continued: the continuation is
 * proposed as a turn waiting for approval and admitted once by the approve post, to the continuation's input contract (RN3).
 * The runs track adds its screens' states here.
 */
import assert from 'node:assert/strict';
import { RUN_TABS } from '../../src/lib/workbench-paths.js';
import { noticeIn } from './workbench-compose.js';
import { paths, schemaOf } from './workbench-ops.js';

/** Read the conversation until its turn finished (the fake's run reads advance a run; the service reads at most once per stateCacheSeconds). @param {import('./workbench-ops.js').OperationsDrive} d @param {string} at @param {string} label */
export async function finishRun(d, at, label) {
  for (let i = 0; i < 6; i++) {
    d.clock.t += 5000;
    const page = await d.expect(d.b, `${label}: read ${i + 1}`, at, 200);
    const id = /\/c\/(c[0-9a-z]{12})/.exec(at)?.[1];
    const doc = (await d.stored('workbench')).find((x) => x.conversationId === id);
    if (doc && ['completed', 'failed'].includes(doc.turns[doc.turns.length - 1].phase)) return { page, doc };
  }
  throw new Error(`${label}: the run never finished`);
}

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveRuns(d) {
  const { b, owner, expect, submit, stored, heldRuns } = d;
  // Inspect a run by its id: a valid id answers 303 to its page; one that is not an id is ignored.
  const inspect = await expect(b, 'inspect a run by its id', paths.withQuery(paths.networkRuns(), { run: heldRuns[0] }), 303);
  assert.equal(String(inspect.headers.location), paths.networkRun(heldRuns[0]), 'Inspect answers 303 to the run\'s page');
  await expect(b, 'inspect: not a run id (ignored)', paths.withQuery(paths.networkRuns(), { run: 'not-a-run-id' }), 200);
  for (const runId of heldRuns) for (const tab of RUN_TABS) await expect(b, `run ${runId.slice(0, 8)}: ${tab}`, paths.withQuery(paths.networkRun(runId), { tab }), 200);
  const accounts = await stored('run-accounts');
  for (const runId of heldRuns) assert.ok(accounts.some((a) => a.runId === runId), `a complete run is read once and kept (${runId.slice(0, 8)}, RN2)`);

  // RN3: a run of the owner's own conversation that kept a continuation, continued from its kept account.
  owner.fake.planRuns({ output: 'continuation', retained: 'complete' });
  const home = await expect(b, 'home (an objective to continue later)', paths.home(), 200);
  const started = await submit(b, 'an objective to continue later', home, paths.home(), { intent: 'objective' }, { set: { objective: schemaOf('workbench/input/objective.schema.json').examples[0].objective } });
  const at = started.location.split('?')[0];
  const turn = (await stored('workbench')).find((x) => at.endsWith(x.conversationId)).turns[0];
  await submit(b, 'approve the objective to continue later', started.page, at, { intent: 'approve', turn: turn.turnId });
  const { doc } = await finishRun(d, at, 'the run to continue');
  const runId = doc.turns[0].runId;
  const runPage = await expect(b, 'the finished run\'s page (kept)', paths.networkRun(runId), 200);
  assert.ok((await stored('run-accounts')).find((a) => a.runId === runId)?.continuation, 'the kept account holds the run\'s continuation');
  const continued = await submit(b, 'continue from the kept continuation', runPage, paths.networkRun(runId), { intent: 'continue' });
  assert.equal(noticeIn(continued.location), 'continuation-proposed', 'continuing proposes a turn waiting for approval');
  const after = (await stored('workbench')).find((x) => x.conversationId === doc.conversationId);
  const next = after.turns[after.turns.length - 1];
  assert.equal(next.phase, 'ready', 'the continuation waits for approval (W1)');
  assert.equal(next.continues.runId, runId, 'the turn names the run it continues');
  await submit(b, 'approve the continuation', continued.page, paths.conversation(doc.conversationId), { intent: 'approve', turn: next.turnId });
  const admission = owner.fake.admissions[owner.fake.admissions.length - 1];
  assert.equal(/** @type {any} */ (admission.body).input.contractId, schemaOf('policy/workbench.schema.json').properties.ov3.properties.continuationContract.const, 'a continuation is admitted to the continuation\'s input contract (RN3)');
  await finishRun(d, paths.conversation(doc.conversationId), 'the continued run');
  owner.fake.planRuns();
}
