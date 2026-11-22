// @ts-check
/**
 * The runs track's observation tests (docs/incident-operations-plan.md 7.8, RN1 to RN3; screens 23 to 29), called by
 * ./workbench-ops.js driveOperations after the foundation's first visits (the owner's held runs read once without any
 * outcome view published, so their codes show as themselves). Every state of the Runs tab and a run's page:
 *
 *   the Runs tab: every filter; "Inspect a run by its id" (a run id answers 303 to its page; anything else the tab with
 *     its notice, never echoed; another principal's run, or none, 404 with the tab saying so)
 *   the owner's held runs (82edb03d: OV3 not fulfilled with a continuation kept; 5f9df689: a failed plan; the design's
 *     act's flight, screen 29), every tab, each read once and kept (RN2), drawn through the outcome views published for
 *     their contracts (workbench/view-record examples) as well as generically
 *   each read unavailable (an answer naming another run, chunks that are not what they say): the page says which read,
 *     and nothing is kept (H4)
 *   a run of the owner's own conversation whose capture is incomplete, while running and once ended: partial, never kept,
 *     Check now reads it again (X5)
 *   RN3: a run that kept a continuation, continued from its kept account: proposed as a turn waiting for approval,
 *     admitted once by the approve post to the continuation's input contract; the new run's page names the one it
 *     continues, and the first offers Continue no more (a second continue post proposes nothing)
 *
 * X2: opening, inspecting and Check now admit nothing (the driver counts every admission against the approvals). W6:
 * the pilot reads none of the owner's runs and keeps no account. X4: every kept account holds within policy/workbench runs.
 */
import assert from 'node:assert/strict';
import { RUN_TABS } from '../../src/lib/workbench-paths.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { operationsCopy } from '../../src/content/workbench.js';
import { noticeIn } from './workbench-compose.js';
import { workbenchForm } from './workbench-forms.js';
import { paths, schemaOf } from './workbench-ops.js';
import { structuredOutput } from './workbench-admin.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';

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

/** Every tab of a run's page. @param {string} runId */
const tabsOf = (runId) => RUN_TABS.map((tab) => [tab, tab === 'summary' ? paths.networkRun(runId) : paths.withQuery(paths.networkRun(runId), { tab })]);

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function driveRuns(d) {
  const { b, pb, owner, pilot, clock, expect, submit, postBody, stored, heldRuns } = d;
  const kept = async (/** @type {string} */ runId) => (await stored('run-accounts')).some((a) => a.runId === runId);
  const C = schemaOf('workbench/operations/runs.schema.json');

  // Inspect a run by its id: a run id answers 303 to its page; anything else answers the tab with its notice (never echoed).
  const inspect = await expect(b, 'inspect a run by its id', paths.withQuery(paths.networkRuns(), { run: heldRuns[0] }), 303);
  assert.equal(String(inspect.headers.location), paths.networkRun(heldRuns[0]), 'Inspect answers 303 to the run\'s page');
  const invalid = await expect(b, 'inspect: not a run id (the notice)', paths.withQuery(paths.networkRuns(), { run: 'not-a-run-id' }), 200);
  assert.ok(invalid.text.includes('wb-rn-inspect-n') && !invalid.text.includes('not-a-run-id'), 'an invalid id is the notice, never echoed');

  // The owner's held runs, every tab, before any view is published: each read once and kept (RN2), codes as themselves.
  for (const runId of heldRuns) for (const [tab, p] of tabsOf(runId)) await expect(b, `run ${runId.slice(0, 8)}: ${tab}`, p, 200);
  for (const runId of heldRuns) assert.ok(await kept(runId), `a complete run is read once and kept (${runId.slice(0, 8)}, RN2)`);

  // The run outcomes' views, published as their owners would author them: a run's codes then take their views' words.
  for (const record of schemaOf('workbench/view-record.schema.json').examples) await owner.app.content.put('views', record.id, record);
  clock.t += (workbenchPolicy.outcomes.cacheSeconds + 1) * 1000;
  for (const runId of heldRuns) for (const [tab, p] of tabsOf(runId)) await expect(b, `run ${runId.slice(0, 8)} through its outcome's view: ${tab}`, p, 200);

  // The Runs tab: every filter.
  for (const filter of C.$defs.filter.enum) await expect(b, `runs: ${filter}`, filter === 'all' ? paths.networkRuns() : paths.withQuery(paths.networkRuns(), { filter }), 200);

  // W6: another principal's runs read nothing kept for the pilot, and the owner's are not found for them.
  for (const runId of heldRuns) {
    const res = await expect(pb, `pilot: the owner's run ${runId.slice(0, 8)} (not found)`, paths.networkRun(runId), 404);
    assert.ok(res.text.includes('wb-rn-inspect-n'), 'the Runs tab says no run of theirs has that id');
  }
  assert.equal((await pilot.app.content.list('run-accounts')).length, 0, 'another principal\'s run is never kept (W6)');

  // Each read unavailable (H4): an answer naming another run, or chunks that are not what they say. The page says which
  // read, and nothing is kept.
  const runExamples = schemaOf('external/sfx-api/run.schema.json').examples;
  const outputExamples = schemaOf('external/sfx-api/output.schema.json').examples;
  const retainedExamples = schemaOf('external/sfx-api/retained.schema.json').examples;
  const base = /** @type {any} */ (owner.fake.held.get(heldRuns[1]));
  const broken = /** @type {Array<[string, string, (id: string) => Record<string, any>]>} */ ([
    ['readRun', '0b6c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c21', () => ({ run: runExamples[0] })],
    ['readRetainedRun', '0b6c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c22', (id) => ({ run: { ...base.run, runId: id, run: { ...base.run.run, runId: id } }, retained: retainedExamples[0] })],
    ['readRunOutput', '0b6c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c23', (id) => ({ run: { ...base.run, runId: id, run: { ...base.run.run, runId: id } }, retained: { ...base.retained, runId: id }, output: outputExamples[0] })],
    ['readRunEvents', '0b6c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c24', (id) => ({ run: { ...base.run, runId: id, run: { ...base.run.run, runId: id } }, retained: { ...base.retained, runId: id }, output: { ...base.output, runId: id }, chunks: { status: 'READ', runId: id, chunkCount: 1, chunks: [] } })],
  ]);
  for (const [read, runId, answers] of broken) {
    owner.fake.held.set(runId, { ...base, runId, chunks: undefined, ...answers(runId) });
    const page = await expect(b, `a run whose ${read} is unavailable`, paths.networkRun(runId), 200);
    assert.ok(page.text.includes(`<code>${read}</code>`), `the page names the unavailable read (${read})`);
    assert.ok(page.text.includes(/** @type {any} */ (operationsCopy).runs.readCauses.contract), `the page says why: an answer outside its contract (${read}, 7.8)`);
    assert.ok(!(await kept(runId)), `a read that is unavailable keeps nothing (${read}, H4)`);
    owner.fake.held.delete(runId);
  }

  // A run of the owner's own conversation whose capture is incomplete: partial while running and once ended, never kept;
  // Check now reads it again.
  owner.fake.planRuns({ states: [null, 'running', 'running', 'running', 'completed'] });
  const objective = schemaOf('workbench/input/objective.schema.json').examples[0].objective;
  const home0 = await expect(b, 'home (an objective whose evidence stays incomplete)', paths.home(), 200);
  const started0 = await submit(b, 'an objective whose evidence stays incomplete', home0, paths.home(), { intent: 'objective' }, { set: { objective } });
  const at0 = started0.location.split('?')[0];
  const turn0 = (await stored('workbench')).find((x) => at0.endsWith(x.conversationId)).turns[0];
  await submit(b, 'approve the objective whose evidence stays incomplete', started0.page, at0, { intent: 'approve', turn: turn0.turnId });
  clock.t += 5000;
  await expect(b, 'its conversation, running', at0, 200);
  const running = (await stored('workbench')).find((x) => at0.endsWith(x.conversationId)).turns[0].runId;
  for (const [tab, p] of tabsOf(running)) await expect(b, `a running run: ${tab}`, p, 200);
  await finishRun(d, at0, 'the run whose evidence stays incomplete');
  const ended = await expect(b, 'the ended run, its evidence incomplete', paths.networkRun(running), 200);
  assert.ok(workbenchForm(ended.text, paths.networkRun(running), { intent: 'continue' }) === null, 'a run that is not kept offers no act');
  await expect(b, 'Check now (a link: one read again)', paths.networkRun(running), 200);
  assert.ok(!(await kept(running)), 'an incomplete run is never kept (RN2, X5)');
  await expect(b, 'runs: not kept', paths.withQuery(paths.networkRuns(), { filter: 'not-kept' }), 200);
  owner.fake.planRuns();

  // C09 (F03): a run of the owner's own conversation whose structured outcome is past the members the views draw (the
  // inspection's 59,714-byte reproduction) and one whose answer is at the delivery bound: the run's page draws the output
  // whole in its Data view, as the continuity rule measures (consumer-outcome-continuity).
  for (const [label, size] of /** @type {const} */ ([
    ['a structured outcome past the members the views draw', { resultBytes: 59714 }],
    ['a structured outcome at the API delivery bound', { answerBytes: sfxApiPolicy.operations.readRunOutput.maxResponseBytes }],
  ])) {
    owner.fake.planRuns({ given: structuredOutput(size) });
    const homeBig = await expect(b, `home (${label})`, paths.home(), 200);
    const startedBig = await submit(b, label, homeBig, paths.home(), { intent: 'objective' }, { set: { objective } });
    const atBig = startedBig.location.split('?')[0];
    const turnBig = (await stored('workbench')).find((x) => atBig.endsWith(x.conversationId)).turns[0];
    await submit(b, `approve (${label})`, startedBig.page, atBig, { intent: 'approve', turn: turnBig.turnId });
    const { doc: bigDoc } = await finishRun(d, atBig, label);
    for (const [tab, p] of tabsOf(bigDoc.turns[0].runId)) await expect(b, `the run page (${label}): ${tab}`, p, 200);
    owner.fake.planRuns();
  }

  // RN3: a run of the owner's own conversation that kept a continuation, continued from its kept account.
  owner.fake.planRuns({ output: 'continuation', retained: 'complete' });
  const home = await expect(b, 'home (an objective to continue later)', paths.home(), 200);
  const started = await submit(b, 'an objective to continue later', home, paths.home(), { intent: 'objective' }, { set: { objective } });
  const at = started.location.split('?')[0];
  const turn = (await stored('workbench')).find((x) => at.endsWith(x.conversationId)).turns[0];
  await submit(b, 'approve the objective to continue later', started.page, at, { intent: 'approve', turn: turn.turnId });
  const { doc } = await finishRun(d, at, 'the run to continue');
  const runId = doc.turns[0].runId;
  const runPage = await expect(b, 'the finished run\'s page (kept)', paths.networkRun(runId), 200);
  assert.ok((await stored('run-accounts')).find((a) => a.runId === runId)?.continuation, 'the kept account holds the run\'s continuation');
  for (const [tab, p] of tabsOf(runId)) await expect(b, `the run to continue: ${tab}`, p, 200);
  const continued = await submit(b, 'continue from the kept continuation', runPage, paths.networkRun(runId), { intent: 'continue' });
  assert.equal(noticeIn(continued.location), 'continuation-proposed', 'continuing proposes a turn waiting for approval');
  const after = (await stored('workbench')).find((x) => x.conversationId === doc.conversationId);
  const next = after.turns[after.turns.length - 1];
  assert.equal(next.phase, 'ready', 'the continuation waits for approval (W1)');
  assert.equal(next.continues.runId, runId, 'the turn names the run it continues');
  const proposedPage = await expect(b, 'the continued run\'s page (the continuation proposed)', paths.networkRun(runId), 200);
  assert.equal(workbenchForm(proposedPage.text, paths.networkRun(runId), { intent: 'continue' }), null, 'a continuation already proposed is not offered again');
  const again = await postBody(b, 'continue again (proposes nothing)', runPage, paths.networkRun(runId), { intent: 'continue' });
  assert.notEqual(noticeIn(again.location), 'continuation-proposed', 'a second continue post proposes nothing');
  await submit(b, 'approve the continuation', continued.page, paths.conversation(doc.conversationId), { intent: 'approve', turn: next.turnId });
  const admission = owner.fake.admissions[owner.fake.admissions.length - 1];
  assert.equal(/** @type {any} */ (admission.body).input.contractId, schemaOf('policy/workbench.schema.json').properties.ov3.properties.continuationContract.const, 'a continuation is admitted to the continuation\'s input contract (RN3)');
  const { doc: done } = await finishRun(d, paths.conversation(doc.conversationId), 'the continued run');
  const nextRun = done.turns[done.turns.length - 1].runId;
  const nextPage = await expect(b, 'the new run\'s page (it names the run it continues)', paths.networkRun(nextRun), 200);
  assert.ok(nextPage.text.includes(`href="${paths.networkRun(runId)}"`), 'the new run\'s page names the one it continues (RN3)');
  await expect(b, 'runs (after a continuation)', paths.networkRuns(), 200);
  owner.fake.planRuns();

  // X4: every kept account holds within policy/workbench runs.
  const bounds = workbenchPolicy.runs;
  for (const account of await stored('run-accounts')) {
    assert.ok(account.events.kinds.length <= bounds.kindsMax && account.iterations.length <= bounds.iterationsMax && account.nested.length <= bounds.invocationsMax, `a kept account's lists hold within policy (${account.runId.slice(0, 8)}, X4)`);
    assert.ok(account.spans.length <= bounds.spansMax && account.digests.length <= bounds.digestsMax && (account.outcome?.codes.length ?? 0) <= bounds.codesMax && (account.outcome?.counts.length ?? 0) <= bounds.codesMax, `a kept account's spans, digests and codes hold within policy (${account.runId.slice(0, 8)}, X4)`);
  }
}
