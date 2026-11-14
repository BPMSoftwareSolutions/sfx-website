// @ts-check
/**
 * The person track's crawl (docs/incident-operations-plan.md RS4, RV3, RD8; screens 14 to 16; and the GCP plan's A1, the
 * actions engine), called by ./workbench-ops.js driveOperations. Every state comes from the contracts' examples (the
 * advisory read's, the action body's) and the policy's contract; nothing is typed by hand but the digests the crawl's own
 * turns kept.
 *
 *   14  a running turn with its advisory read with the run: the statement resting on a digest the turn did not keep is
 *       withheld and said; the state answer repeats the advisory's revision, which moves when SideFX says something new
 *       (workbench/state v3); an answer about another run is never used (H4), and the last read shows as last read.
 *   15  the run's end keeps the advisory's last state with the turn once (W5); viewing again reads nothing and rewrites
 *       nothing (X6); the page draws it as kept.
 *   16  a run that ended undelivered: what exists and what is missing from its retained facts, the advisory read again on
 *       viewing for the conversation's latest such turn (view data, never stored), nothing said, unavailable with the
 *       kept one as last read, an answer about another run; and on the shipped policy (no advisory read is declared, U21)
 *       the read says not published, with nothing composed in its place.
 *   A1  an action turn approved on its card admits the declared action once with its own body contract (observed:
 *       external/sfx-api/action-approve-plan); approving again admits nothing (W1, W2); an action the policy declares
 *       otherwise than the turn showed is not declared and nothing is sent (X8); a payload outside its body contract is
 *       never sent (H3) and the turn waits for approval again.
 *   X2, W6  no view, poll or advisory read admits; every advisory read names the reader's own run.
 *
 * Exports for the driver: crawlWorkbenchPolicy (the owner's policy: the shipped one with the declared action approve-plan,
 * as its contract pins it, the U8 precedent) and admissionContract (which contract an admission body the fake recorded is
 * observed against).
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { assertContract, contractId } from './contracts.js';
import { noticeIn } from './workbench-compose.js';
import { finishRun } from './workbench-ops-runs.js';
import { paths, schemaOf } from './workbench-ops.js';

/** The declared action the crawl's policy declares, and its body contract. */
const ACTION = 'approve-plan';
const ACTION_CONTRACT = `external/sfx-api/action-${ACTION}.schema.json`;

/** Every action the policy's contract permits, by id. @returns {string[]} */
const actionIds = () => Object.keys(schemaOf('policy/workbench.schema.json').properties.actions.properties);

/** An action as the policy's contract pins it (each member const). @param {string} [id] */
function declaredAction(id = ACTION) {
  const entry = schemaOf('policy/workbench.schema.json').properties.actions.properties[id].properties;
  return /** @type {import('../../src/policy/workbench.js').DeclaredAction} */ (Object.fromEntries(Object.entries(entry).map(([k, v]) => [k, /** @type {any} */ (v).const])));
}

/**
 * The owner's workbench policy in the incident operations' crawl: the shipped file with every action its contract permits
 * declared as the contract pins it (A1: approve-plan; H2: the proposed evaluate act, whose result its turn keeps as an
 * evaluation; the shipped file declares none), proven against the policy contract like the shipped file.
 * @returns {import('../../src/policy/workbench.js').WorkbenchPolicy}
 */
export function crawlWorkbenchPolicy() {
  const policy = { ...structuredClone(workbenchPolicy), actions: Object.fromEntries(actionIds().map((id) => [id, declaredAction(id)])) };
  assertContract(contractId('policy/workbench.schema.json'), { $schema: '../../contracts/editor/policy/workbench.schema.json', ...policy }, 'the crawl\'s workbench policy (every action declared)');
  return policy;
}

/**
 * The contract an admission body the fake recorded is observed against: a declared action's own body contract
 * (external/sfx-api/action-<id>) when it admits that action's capability, else the OV3 entry's admission.
 * @param {any} body
 */
export function admissionContract(body) {
  const id = actionIds().find((a) => body?.subject === schemaOf(`external/sfx-api/action-${a}.schema.json`).properties.subject.const);
  return id ? `external/sfx-api/action-${id}.schema.json` : 'external/sfx-api/admission.schema.json';
}

/** A conversation id from a /c/{id} location. @param {string} at */
const conversationOf = (at) => /** @type {string} */ (/\/c\/(c[0-9a-z]{12})/.exec(at)?.[1]);

/** A turn id, as the service mints them. */
const turnId = () => `t${Array.from({ length: 10 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[crypto.randomInt(36)]).join('')}`;

/** @param {import('./workbench-ops.js').OperationsDrive} d */
export async function drivePerson(d) {
  const { b, owner, expect, submit, stored, seed, clock } = d;
  const fake = owner.fake;
  const examples = schemaOf('external/sfx-api/advisory.schema.json').examples;
  const objective = schemaOf('workbench/input/objective.schema.json').examples[0].objective;
  /** @param {string} id */
  const conversation = async (id) => (await stored('workbench')).find((x) => x.conversationId === id);
  /** The advisory reads the fake answered so far. */
  const advisoryReads = () => fake.requests.filter((r) => r.method === 'GET' && /\/advisory$/.test(r.path));
  /** An objective started and approved: its conversation's path. @param {string} label */
  const started = async (label) => {
    const home = await expect(b, `${label}: home`, paths.home(), 200);
    const s = await submit(b, `${label}: the objective`, home, paths.home(), { intent: 'objective' }, { set: { objective } });
    const at = s.location.split('?')[0];
    const turn = (await conversation(conversationOf(at))).turns[0];
    await submit(b, `${label}: approve`, s.page, at, { intent: 'approve', turn: turn.turnId });
    return at;
  };

  // ------------------------------------------------------------ 14 and 15: running, then kept at the run's end
  fake.planRuns({ states: [null, 'running', 'running', 'running', 'running', 'completed'] });
  fake.setOperations({});
  const at = await started('the person\'s run (14, 15)');
  const id = conversationOf(at);
  clock.t += 5000;
  let page = await expect(b, 'the person\'s running turn, its advisory read with the run (14)', at, 200);
  assert.match(page.text, /data-wb-advisory="1"/, 'the running card shows the advisory, at its first revision');
  assert.ok(page.text.includes(examples[0].advisory.statements[0].text), 'a statement resting on this run is shown (RI10)');
  assert.ok(!page.text.includes(examples[0].advisory.statements[1].text), 'a statement resting on a digest the turn did not keep is not shown (RI10)');
  let state = JSON.parse((await expect(b, 'the running turn\'s state', paths.state(id), 200)).text);
  assert.equal(state.turns[0].advisory, 1, 'the state answer repeats the advisory\'s revision (workbench/state v3)');
  // SideFX says something new (a rehearsal's advisory, marked as one): the revision moves, so an open page swaps the card.
  fake.setOperations({ advisory: 4 });
  clock.t += 5000;
  state = JSON.parse((await expect(b, 'the running turn\'s state, after SideFX said something new', paths.state(id), 200)).text);
  assert.equal(state.turns[0].advisory, 2, 'a new advisory moves the revision');
  page = await expect(b, 'the running turn, a rehearsal\'s advisory (RD12)', at, 200);
  assert.ok(page.text.includes(examples[4].advisory.statements[0].text) && page.text.includes('wb-smk-rehearsal'), 'the new advisory is shown, marked as a rehearsal\'s');
  // H4: an answer about another run is never used; what was last read shows as last read.
  const other = structuredClone(examples[2]);
  other.advisory.run = '00000000-0000-4000-8000-000000000000';
  fake.setOperations({ advisory: other });
  clock.t += 5000;
  page = await expect(b, 'the running turn, an advisory about another run (unavailable, last read shown)', at, 200);
  assert.ok(!page.text.includes(other.advisory.statements[2].text), 'an advisory about another run is never shown (H4, W6)');
  assert.ok(page.text.includes(examples[4].advisory.statements[0].text), 'what was last read is shown, as last read');
  // The run's end: delivered after its deadline, the statement resting on the page the turn kept (a digest the run's
  // events name: the event contract's examples).
  const said = structuredClone(examples[1]);
  said.advisory.run = (await conversation(id)).turns[0].runId;
  said.advisory.statements[0].evidence[1].value = /** @type {string} */ (JSON.stringify(schemaOf('external/sfx-api/event.schema.json').examples).match(/sha256:[0-9a-f]{64}/g)?.[0]);
  fake.setOperations({ advisory: said });
  const { doc } = await finishRun(d, at, 'the person\'s run');
  const kept = doc.turns[0].advisory;
  assert.ok(kept, 'the advisory\'s last state is kept with the turn at the run\'s end (RD8, W5)');
  assert.equal(kept.advisory.statements[0].text, said.advisory.statements[0].text, 'what is kept is the last state read');
  fake.setOperations({ advisory: 0 });
  const readsBefore = advisoryReads().length;
  page = await expect(b, 'the person\'s delivered turn, its advisory as kept (15)', at, 200);
  assert.ok(page.text.includes(said.advisory.statements[0].text), 'the kept advisory is drawn from the store');
  assert.equal(advisoryReads().length, readsBefore, 'viewing a delivered turn reads no advisory (W5)');
  assert.deepEqual((await conversation(id)).turns[0].advisory, kept, 'the kept advisory is never rewritten (X6)');
  // X4: every bound of policy/workbench operations holds on what was kept.
  const ops = workbenchPolicy.operations;
  assert.ok(kept.advisory.statements.length <= ops.advisoryStatementsMax && kept.advisory.statements.every((/** @type {any} */ s) => Array.from(s.text).length <= ops.advisoryTextMaxChars && s.evidence.length <= ops.evidenceRefsMax), 'the kept advisory holds policy/workbench operations bounds (X4)');

  // ------------------------------------------------------------ 16: ended undelivered, read again on viewing
  fake.planRuns({ states: [null, 'running', 'failed'] });
  const failedAt = await started('the person\'s run that ends undelivered (16)');
  const failedId = conversationOf(failedAt);
  await finishRun(d, failedAt, 'the person\'s run that ends undelivered');
  const failedDoc = await conversation(failedId);
  /** @param {string} label @param {Record<string, any>} plan @param {(text: string) => void} check */
  const viewed = async (label, plan, check) => {
    fake.setOperations(plan);
    const before = JSON.stringify(await conversation(failedId));
    const reads = advisoryReads().length;
    const p = await expect(b, `the turn that ended undelivered: ${label}`, failedAt, 200);
    assert.equal(advisoryReads().length, reads + 1, `viewing reads the latest undelivered turn's advisory once (${label})`);
    assert.equal(JSON.stringify(await conversation(failedId)), before, `what was read on viewing is never stored (${label}, 4.5)`);
    check(p.text);
  };
  const restored = structuredClone(examples[2]);
  restored.advisory.run = failedDoc.turns[0].runId;
  restored.advisory.statements[1].evidence[0].value = failedDoc.turns[0].progress?.kept?.[0]?.digest ?? restored.advisory.statements[1].evidence[0].value;
  await viewed('as read on return', { advisory: restored }, (text) => assert.ok(text.includes(restored.advisory.statements[2].text), 'the advisory read on viewing is shown'));
  await viewed('nothing said', { advisory: 3 }, (text) => assert.ok(text.includes('wb-abs-none'), 'nothing said is said (6.4 none)'));
  await viewed('the read failed', { advisory: { status: 503 } }, (text) => assert.ok(text.includes('wb-pn-last'), 'a failed read shows the advisory kept at the run’s end, as last read (6.4 unavailable)'));
  // X4: a statement longer than the workbench keeps is cut to policy/workbench operations bounds, and says so.
  const long = structuredClone(examples[2]);
  long.advisory.run = failedDoc.turns[0].runId;
  long.advisory.statements[0].text = long.advisory.statements[0].text.padEnd(workbenchPolicy.operations.advisoryTextMaxChars + 40, ' .');
  await viewed('a statement past its bound', { advisory: long }, (text) => assert.ok(text.includes('wb-pn-cut'), 'a cut advisory says it was cut (X4)'));
  await viewed('a rehearsal\'s', { advisory: 4 }, (text) => assert.ok(text.includes(examples[4].advisory.statements[0].text), 'a rehearsal\'s advisory is shown, marked'));
  const another = structuredClone(examples[2]);
  another.advisory.run = '00000000-0000-4000-8000-000000000000';
  await viewed('an advisory about another run', { advisory: another }, (text) => assert.ok(!text.includes(another.advisory.statements[2].text), 'an advisory about another run is never shown (H4)'));
  fake.setOperations({});

  // On the shipped policy no advisory read is declared (U21): an ended-undelivered turn says not published; nothing is read.
  const shippedHome = await expect(d.shipped, 'shipped policy: home', paths.home(), 200);
  const shippedStart = await submit(d.shipped, 'shipped policy: an objective (never approved)', shippedHome, paths.home(), { intent: 'objective' }, { set: { objective } });
  const shippedId = conversationOf(shippedStart.location);
  const shippedDoc = (await d.shipped.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc).find((/** @type {any} */ x) => x.conversationId === shippedId);
  const { advisory: _kept, ...ended } = failedDoc.turns[0];
  await d.shipped.app.content.put('workbench', shippedDoc.id, { ...shippedDoc, turns: [{ ...ended, turnId: shippedDoc.turns[0].turnId, objective: shippedDoc.turns[0].objective, idempotencyKey: shippedDoc.turns[0].idempotencyKey }] });
  const shippedPage = await expect(d.shipped, 'shipped policy: a turn that ended undelivered (the advisory read not published)', paths.conversation(shippedId), 200);
  assert.ok(shippedPage.text.includes('wb-abs-not-published'), 'the read on viewing says not published (6.4), and nothing is composed in its place');

  // ------------------------------------------------------------ A1: an action turn, approved on its card
  const example = schemaOf(ACTION_CONTRACT).examples[0];
  const declared = declaredAction();
  /**
   * Put a ready action turn into a conversation of the owner's (a state no page of this track reaches: an incident's
   * propose post makes one), superseding a ready latest turn as the service does.
   * @param {string} label @param {Record<string, any>} action
   */
  const proposed = async (label, action) => {
    const home = await expect(b, `${label}: home`, paths.home(), 200);
    const s = await submit(b, `${label}: a conversation`, home, paths.home(), { intent: 'objective' }, { set: { objective } });
    const cid = conversationOf(s.location);
    const c = await conversation(cid);
    const at = new Date(clock.t).toISOString();
    const turn = { turnId: turnId(), kind: 'action', phase: 'ready', createdAt: at, idempotencyKey: crypto.randomUUID(), action };
    await seed('workbench', { ...c, updatedAt: at, turns: [{ ...c.turns[0], phase: 'superseded' }, turn] });
    return { cid, turn, page: await expect(b, `${label}: its approval card`, paths.conversation(cid), 200) };
  };
  const action = {
    actionId: ACTION, capabilityId: declared.capability, namespaceId: declared.namespace, inputContract: declared.inputContract,
    payload: { ...example.input.payload, principalId: owner.principalId.toLowerCase() },
  };
  fake.planRuns({ states: [null, 'running', 'completed'] });
  const a = await proposed('an approve-plan action turn', action);
  const count = fake.admissions.length;
  const approvedAction = await submit(b, 'approve the action on its card (A1)', a.page, paths.conversation(a.cid), { intent: 'action', turn: a.turn.turnId });
  assert.equal(noticeIn(approvedAction.location), 'admitted', 'the action post admits the approved action');
  d.approved();
  assert.equal(fake.admissions.length, count + 1, 'one admission (W2)');
  const admitted = fake.admissions[fake.admissions.length - 1];
  assert.equal(admissionContract(admitted.body), ACTION_CONTRACT, 'the admission is the action\'s own body (its capability, from the policy)');
  assert.deepEqual(/** @type {any} */ (admitted.body).input.payload, action.payload, 'the payload is exactly what the card showed');
  assert.equal(admitted.idempotencyKey, a.turn.idempotencyKey, 'with the turn\'s own idempotency key');
  const again = await d.postBody(b, 'approve the action again (W1, W2)', approvedAction.page, paths.conversation(a.cid), { intent: 'action', turn: a.turn.turnId });
  assert.equal(noticeIn(again.location), 'busy', 'a second approval of the running action admits nothing (busy)');
  assert.equal(fake.admissions.length, count + 1, 'still one admission');
  const finished = await finishRun(d, paths.conversation(a.cid), 'the action\'s run');
  assert.equal(finished.doc.turns[1].phase, 'completed', 'the action\'s run is followed and finished like an objective\'s');

  // X8: an action turn the policy declares otherwise (another capability) is not declared, and nothing is sent.
  const otherwise = await proposed('an action turn the policy declares otherwise', { ...action, capabilityId: 'review-flight-plan' });
  const refused = await submit(b, 'approve an action the policy declares otherwise (X8)', otherwise.page, paths.conversation(otherwise.cid), { intent: 'action', turn: otherwise.turn.turnId });
  assert.equal(noticeIn(refused.location), 'not-declared', 'not declared: nothing is offered');
  // H3: a payload outside the action's body contract is never sent; the turn waits for approval again.
  const { ownerStatement: _statement, ...short } = action.payload;
  const invalid = await proposed('an action turn whose payload breaks its body contract', { ...action, payload: short });
  const unsent = await submit(b, 'approve an action whose payload breaks its body contract (H3)', invalid.page, paths.conversation(invalid.cid), { intent: 'action', turn: invalid.turn.turnId });
  assert.equal(noticeIn(unsent.location), 'unavailable', 'nothing was sent');
  assert.equal((await conversation(invalid.cid)).turns[1].phase, 'ready', 'the turn waits for approval again');
  assert.equal(fake.admissions.length, count + 1, 'neither admitted anything (X8, H3)');

  // H2: the evaluate act (proposed; declared only by the crawl's policy): its finished turn keeps its run's result as an
  // evaluation (policy actions keeps), once, as the person's own run. The fake answers the output contract's evaluation
  // example (its sixth), the evaluation record as answered.
  const evaluate = declaredAction('evaluate');
  const evaluateExample = schemaOf('external/sfx-api/action-evaluate.schema.json').examples[0];
  const evaluationOutput = schemaOf('external/sfx-api/output.schema.json').examples.findIndex((/** @type {any} */ e) => typeof e.output.service === 'string' && e.output.window);
  fake.planRuns({ states: [null, 'running', 'completed'], output: evaluationOutput });
  const keptBefore = (await stored('evaluations')).length;
  const e = await proposed('an evaluate action turn (H2)', { actionId: 'evaluate', capabilityId: evaluate.capability, namespaceId: evaluate.namespace, inputContract: evaluate.inputContract, payload: { ...evaluateExample.input.payload, principalId: owner.principalId.toLowerCase() } });
  const evaluated = await submit(b, 'approve the evaluate act on its card (H2)', e.page, paths.conversation(e.cid), { intent: 'action', turn: e.turn.turnId });
  assert.equal(noticeIn(evaluated.location), 'admitted', 'the evaluate act is admitted on its card');
  d.approved();
  const evaluationRun = await finishRun(d, paths.conversation(e.cid), 'the evaluate act\'s run');
  const runOfEvaluation = evaluationRun.doc.turns[1].runId;
  await expect(b, 'the evaluate act\'s finished turn, viewed again', paths.conversation(e.cid), 200);
  const keptNow = (await stored('evaluations')).filter((x) => x.runId === runOfEvaluation);
  assert.equal(keptNow.length, 1, 'the finished turn keeps its run\'s evaluation once (H2), and viewing again keeps nothing more');
  assert.equal((await stored('evaluations')).length, keptBefore + 1, 'one evaluation kept');
  assert.equal(keptNow[0].capturedBy.principalId, owner.principalId.toLowerCase(), 'kept as the person\'s own run (GD10)');
  await expect(b, 'service levels: the evaluation the act kept', paths.networkServiceLevels(), 200);
  // An approve-plan run keeps nothing (its declared action keeps nothing).
  assert.ok(!(await stored('evaluations')).some((x) => x.runId === finished.doc.turns[1].runId), 'an action that keeps nothing kept nothing');
  fake.planRuns();

  // W6: every advisory read named the reader's own run.
  const own = new Set([...fake.admissions.map((r) => r.runId), ...d.heldRuns]);
  for (const r of advisoryReads()) assert.ok(own.has(decodeURIComponent(r.path.split('/')[4])), `an advisory read names the reader's own run (${r.path})`);
  fake.planRuns();
  fake.setOperations({});
}
