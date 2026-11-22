// @ts-check
/**
 * The person track's observation tests (docs/incident-operations-plan.md RS4, RV3, RD8; screens 14 to 16; and the GCP plan's A1, the
 * actions engine), called by ./workbench-ops.js driveOperations. Every state comes from the contracts' examples (the
 * estate's run-advisory record's, the event that carries one, the action body's) and the policy's contract; nothing is
 * typed by hand but the digests the observation tests' own turns kept. The advisory is the record the person's own run carries in
 * its events (the fake's carries; the boundary correction of 2026-11-14): no request reads an advisory.
 *
 *   14  a running turn with the advisory its events carry: the statement resting on a digest the turn did not keep is
 *       withheld and said; the state answer repeats the advisory's revision, which moves when the estate says something
 *       new (workbench/state v3); a statement past its bound is cut and says so (X4); a record about another run is never
 *       used (H4), and the last shown shows as last read.
 *   15  the run's end keeps the advisory's last state with the turn once (W5); viewing again reads nothing and rewrites
 *       nothing (X6); the page draws it as kept, with its age.
 *   16  a run that ended undelivered: what exists and what is missing from its retained facts, its retained advisory with
 *       its age, and a fresh advisory not declared (read-run-advisory, U21: said, never offered); viewing reads nothing
 *       and rewrites nothing; on the shipped policy a turn with nothing retained says the same.
 *   A1  an action turn approved on its card admits the declared action once with its own body contract (observed:
 *       external/sfx-api/action-approve-plan); approving again admits nothing (W1, W2); an action the policy declares
 *       otherwise than the turn showed is not declared and nothing is sent (X8); a payload outside its body contract is
 *       never sent (H3) and the turn waits for approval again; an action that keeps nothing keeps no evaluation (H2).
 *   RI3 a workbench-only viewer (the pilot) gets no action turn proposed or admitted: 403, nothing stored, nothing admitted.
 *   X2, W6  no view or poll admits; no request reads an advisory (no Host operation of its own, RD8).
 *
 * Exports for the driver: observationWorkbenchPolicy (the owner's and the pilot's policy: the shipped one with every action its
 * contract permits declared, approve-plan, as the contract pins it, the U8 precedent) and admissionContract (which contract an admission body the fake recorded is
 * observed against).
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { assertContract, contractId } from './contracts.js';
import { noticeIn } from './workbench-compose.js';
import { finishRun } from './workbench-ops-runs.js';
import { paths, schemaOf } from './workbench-ops.js';

/** The declared action the observation tests' policy declares, and its body contract. */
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
 * The owner's workbench policy in the incident operations' observation tests: the shipped file with every action its contract permits
 * declared as the contract pins it (A1: approve-plan; H2: the proposed evaluate act, whose result its turn keeps as an
 * evaluation; the shipped file declares none), proven against the policy contract like the shipped file.
 * @returns {import('../../src/policy/workbench.js').WorkbenchPolicy}
 */
export function observationWorkbenchPolicy() {
  const policy = { ...structuredClone(workbenchPolicy), actions: Object.fromEntries(actionIds().map((id) => [id, declaredAction(id)])) };
  assertContract(contractId('policy/workbench.schema.json'), { $schema: '../../contracts/editor/policy/workbench.schema.json', ...policy }, 'the observation run\'s workbench policy (every action declared)');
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
  const examples = schemaOf('external/sfx-estate/run-advisory.schema.json').examples;
  const objective = schemaOf('workbench/input/objective.schema.json').examples[0].objective;
  /** @param {string} id */
  const conversation = async (id) => (await stored('workbench')).find((x) => x.conversationId === id);
  /** A moment of real time: the follower receives the run's events on its own. */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
  /**
   * View a running turn until its card shows what is expected (each view is one run read, at most once per
   * stateCacheSeconds of the observation tests' clock).
   * @param {string} label @param {string} at @param {(text: string) => boolean} check
   */
  const until = async (label, at, check) => {
    for (let i = 1; i <= 6; i++) {
      await settle();
      clock.t += 5000;
      const p = await expect(b, `${label} (view ${i})`, at, 200);
      if (check(p.text)) return p;
    }
    throw new Error(`${label}: never shown`);
  };
  /** The run's next read answers its end. @param {string} runId @param {'completed'|'failed'} end */
  const endNext = (runId, end) => {
    const run = /** @type {any} */ (fake.runs.get(runId));
    run.plan.states = [...run.plan.states.slice(0, Math.max(1, run.reads)), end];
  };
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
  // The run's events carry the estate's advisory record (the fake's carries: the event contract's example that carries
  // one), which the follower observes on its own; each view waits a moment for it, and a run read moves the run on.
  fake.planRuns({ states: [null, ...Array(30).fill('running'), 'completed'], carries: [examples[0]] });
  const at = await started('the person\'s run (14, 15)');
  const id = conversationOf(at);
  const runId = (await conversation(id)).turns[0].runId;
  let page = await until('the person\'s running turn, the advisory its events carry (14)', at, (t) => /data-wb-advisory="1"/.test(t));
  assert.ok(page.text.includes(examples[0].statements[0].text), 'a statement resting on this run is shown (RI10)');
  assert.ok(!page.text.includes(examples[0].statements[1].text), 'a statement resting on a digest the turn did not keep is not shown (RI10)');
  let state = JSON.parse((await expect(b, 'the running turn\'s state', paths.state(id), 200)).text);
  assert.equal(state.turns[0].advisory, 1, 'the state answer repeats the advisory\'s revision (workbench/state v3)');
  // The estate says something new (a rehearsal's advisory, marked as one): the revision moves, so an open page swaps the card.
  fake.carry(runId, { ...examples[3], run: runId });
  page = await until('the running turn, a rehearsal\'s advisory (RD12)', at, (t) => /data-wb-advisory="2"/.test(t));
  state = JSON.parse((await expect(b, 'the running turn\'s state, after the estate said something new', paths.state(id), 200)).text);
  assert.equal(state.turns[0].advisory, 2, 'a new advisory moves the revision');
  assert.ok(page.text.includes(examples[3].statements[0].text) && page.text.includes('wb-smk-rehearsal'), 'the new advisory is shown, marked as a rehearsal\'s');
  // X4: a statement longer than the workbench keeps is cut to policy/workbench operations bounds, and says so.
  const long = structuredClone(examples[2]);
  long.run = runId;
  long.statements[0].text = long.statements[0].text.padEnd(workbenchPolicy.operations.advisoryTextMaxChars + 40, ' .');
  fake.carry(runId, long);
  page = await until('the running turn, a statement past its bound', at, (t) => /data-wb-advisory="3"/.test(t));
  assert.ok(page.text.includes('wb-pn-cut'), 'a cut advisory says it was cut (X4)');
  // H4: a record about another run is never used; what was last shown shows as last read.
  const other = { ...structuredClone(examples[0]), run: '00000000-0000-4000-8000-000000000000' };
  fake.carry(runId, other);
  page = await until('the running turn, an advisory about another run (unavailable, last shown as last read)', at, (t) => t.includes('wb-pn-last'));
  assert.ok(!page.text.includes(other.statements[0].text), 'an advisory about another run is never shown (H4, W6)');
  assert.ok(page.text.includes(long.statements[2].text), 'what was last shown is shown, as last read');
  // The run's end: delivered after its deadline, the statement resting on the page the turn kept (a digest the run's
  // events name: the event contract's examples).
  const kept0 = /** @type {string} */ (JSON.stringify(schemaOf('external/sfx-api/event.schema.json').examples).match(/sha256:[0-9a-f]{64}/g)?.[0]);
  const said = { ...structuredClone(examples[1]), run: runId };
  said.statements[0].evidence[1].value = kept0;
  fake.carry(runId, said);
  await until('the running turn, the advisory at its end', at, (t) => t.includes(said.statements[0].text));
  endNext(runId, 'completed');
  const { doc } = await finishRun(d, at, 'the person\'s run');
  const kept = doc.turns[0].advisory;
  assert.ok(kept, 'the advisory\'s last state is kept with the turn at the run\'s end (RD8, W5)');
  assert.equal(kept.advisory.statements[0].text, said.statements[0].text, 'what is kept is the last state the run carried');
  const runReads = () => fake.requests.filter((r) => r.path.includes(runId)).length;
  const readsBefore = runReads();
  page = await expect(b, 'the person\'s delivered turn, its advisory as kept (15)', at, 200);
  assert.ok(page.text.includes(said.statements[0].text), 'the kept advisory is drawn from the store, with its age');
  assert.equal(runReads(), readsBefore, 'viewing a delivered turn reads nothing of its run (W5)');
  assert.deepEqual((await conversation(id)).turns[0].advisory, kept, 'the kept advisory is never rewritten (X6)');
  // X4: every bound of policy/workbench operations holds on what was kept.
  const ops = workbenchPolicy.operations;
  assert.ok(kept.advisory.statements.length <= ops.advisoryStatementsMax && kept.advisory.statements.every((/** @type {any} */ s) => Array.from(s.text).length <= ops.advisoryTextMaxChars && s.evidence.length <= ops.evidenceRefsMax), 'the kept advisory holds policy/workbench operations bounds (X4)');

  // ------------------------------------------------------------ 16: ended undelivered, its retained advisory and its age
  const restored = structuredClone(examples[2]);
  restored.statements[1].evidence[0].value = kept0;
  fake.planRuns({ states: [null, ...Array(30).fill('running'), 'failed'], carries: [restored] });
  const failedAt = await started('the person\'s run that ends undelivered (16)');
  const failedId = conversationOf(failedAt);
  const failedRun = (await conversation(failedId)).turns[0].runId;
  await until('the run that will end undelivered, its advisory carried', failedAt, (t) => /data-wb-advisory="1"/.test(t));
  endNext(failedRun, 'failed');
  await finishRun(d, failedAt, 'the person\'s run that ends undelivered');
  const failedDoc = await conversation(failedId);
  assert.ok(failedDoc.turns[0].advisory, 'the advisory its run carried is kept with the turn at its end (RD8)');
  const before = JSON.stringify(failedDoc);
  const failedReads = fake.requests.filter((r) => r.path.includes(failedRun)).length;
  const ended = await expect(b, 'the turn that ended undelivered: its retained advisory, and a fresh one not declared (16)', failedAt, 200);
  assert.ok(ended.text.includes(restored.statements[2].text), 'the retained advisory is shown, with its age (RD8)');
  assert.ok(ended.text.includes('wb-abs-not-declared'), 'a fresh advisory is an approved read-run-advisory query: not declared, said, never offered (U21)');
  assert.ok(ended.text.includes('wb-pn-ex'), 'what exists and what is missing, from the turn\'s retained facts');
  assert.equal(fake.requests.filter((r) => r.path.includes(failedRun)).length, failedReads, 'viewing an ended turn reads nothing of its run (W5)');
  assert.equal(JSON.stringify(await conversation(failedId)), before, 'viewing rewrites nothing (X6)');
  fake.planRuns();

  // On the shipped policy a turn that ended undelivered, with nothing retained, says so; a fresh advisory is not declared.
  const shippedHome = await expect(d.shipped, 'shipped policy: home', paths.home(), 200);
  const shippedStart = await submit(d.shipped, 'shipped policy: an objective (never approved)', shippedHome, paths.home(), { intent: 'objective' }, { set: { objective } });
  const shippedId = conversationOf(shippedStart.location);
  const shippedDoc = (await d.shipped.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc).find((/** @type {any} */ x) => x.conversationId === shippedId);
  const { advisory: _kept, ...bare } = failedDoc.turns[0];
  await d.shipped.app.content.put('workbench', shippedDoc.id, { ...shippedDoc, turns: [{ ...bare, turnId: shippedDoc.turns[0].turnId, objective: shippedDoc.turns[0].objective, idempotencyKey: shippedDoc.turns[0].idempotencyKey }] });
  const shippedPage = await expect(d.shipped, 'shipped policy: a turn that ended undelivered (nothing retained; a fresh advisory not declared)', paths.conversation(shippedId), 200);
  assert.ok(shippedPage.text.includes('wb-abs-not-declared'), 'a fresh advisory is not declared (U21), and nothing is composed in its place');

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

  // An approve-plan run keeps its result nowhere but the turn (its declared action keeps nothing, H2).
  assert.ok(!(await stored('evaluations')).some((x) => x.runId === finished.doc.turns[1].runId), 'an action that keeps nothing kept nothing (H2)');

  // RI3: a workbench-only viewer (the pilot, whose policy declares approve-plan too) gets no action turn proposed or
  // admitted: an incident's propose post answers 403 (its surface's role), and the action post on a turn in their own
  // conversation answers 403 (the action's role): nothing is stored and nothing is admitted (X2: the pilot's fake counts 0).
  const { pb, pilot } = d;
  const pilotHome = await expect(pb, 'pilot: home', paths.home(), 200);
  const incidentId = schemaOf('workbench/query-capture.schema.json').examples.find((/** @type {any} */ e) => e.surface === 'incident').subject;
  await d.postBody(pb, 'pilot: propose an act (403: the role)', pilotHome, paths.networkIncident(incidentId), { intent: 'propose', act: 'act-1', action: ACTION }, { status: 403, observe: false });
  const ps = await submit(pb, 'pilot: a conversation', pilotHome, paths.home(), { intent: 'objective' }, { set: { objective } });
  const pid = conversationOf(ps.location);
  const pdoc = (await pilot.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc).find((/** @type {any} */ x) => x.conversationId === pid);
  const pat = new Date(clock.t).toISOString();
  const pturn = { turnId: turnId(), kind: 'action', phase: 'ready', createdAt: pat, idempotencyKey: crypto.randomUUID(), action: { ...action, payload: { ...action.payload, principalId: pilot.principalId.toLowerCase() } } };
  await pilot.app.content.put('workbench', pdoc.id, { ...pdoc, updatedAt: pat, turns: [{ ...pdoc.turns[0], phase: 'superseded' }, pturn] });
  const pcard = await expect(pb, 'pilot: an approve-plan turn in their own conversation', paths.conversation(pid), 200);
  await submit(pb, 'pilot: approve the action (403: the action’s role, RI3)', pcard, paths.conversation(pid), { intent: 'action', turn: pturn.turnId }, { status: 403 });
  const pafter = (await pilot.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc).find((/** @type {any} */ x) => x.conversationId === pid);
  assert.equal(pafter.turns[1].phase, 'ready', 'nothing was written: the turn still waits');
  assert.equal(pilot.fake.admissions.length, 0, 'nothing was admitted for a viewer without the action’s role (RI3, X2)');

  // RD8: the advisory rode in the person's own run; no request ever read one (no Host operation of its own).
  assert.ok(!fake.requests.some((r) => /\/advisory$/.test(r.path)), 'no request reads an advisory: it rides in the run\'s own events');
  fake.planRuns();
}
