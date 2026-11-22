// @ts-check
/**
 * The Capability Composer's simulate, review and assembly pages in the observation tests (docs/capability-composer-plan.md 3.6,
 * RP1, RP2, PM; screens 16 to 20, 27 to 31): the simulate track's file, called by ./workbench-compose.js driveCompose.
 *
 *   16      the three simulations side by side
 *   17      the walkthrough: the projection not published (U32)
 *   18, 19  the fixture test: not declared (U33, A1)
 *   20      the evidence replay: no run to replay yet; then the owner's own finished turns, seeded from the
 *           conversation contract's examples (a turn whose kept steps name capabilities on the story's cards and one
 *           that is not, played to a step and to its end; one that kept no evidence; one whose evidence couldn't be
 *           read; one that kept no step; more finished runs than the policy lists, and one older than those listed,
 *           chosen, so listed and marked chosen); another person's turn, an unknown one and an unfinished one answer
 *           404 (CC12, W6)
 *   27-29   review before admission: the story (no check is kept, none is published, U31; proposing not declared,
 *           U35), and a composition seeded from the composition contract's second example with its check kept for
 *           the candidate as it stands (bindings that hold, one that does not, one the check did not judge, so not
 *           published), its bindings' findings drawn through the outcome view published for their contract and what it
 *           said about the whole drawn generically (no view is published for it); then stale (made for an earlier
 *           revision), then with nothing said about the whole; an empty composition
 *   30, 31  an assembly: not published (U30)
 *
 * Every frame of the simulate page draws the canvas and, read only, the outline (on a phone, the canvas's place): its
 * binding facts on the overview, none while a simulation plays, and what a replay lights, with each card's kept step.
 *
 * Every page here is a GET and admits nothing; the driver asserts X2 at the end. Everything seeded is removed again, so
 * the story is left as found: three cards, one binding.
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { checkAnswer, composeCatalog, schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);

/** A conversation's storage key, as src/server/workbench/store.js keys it. @param {string} principal @param {string} conversationId */
const conversationKey = (principal, conversationId) => `p${principal.replace(/-/g, '')}.${conversationId}`;
/** A composition's storage key, as src/server/workbench/compose-store.js keys it. @param {string} principal @param {string} compositionId */
const compositionKey = (principal, compositionId) => `p${principal.replace(/-/g, '')}.${compositionId}`;

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveSimulate(c) {
  const { b, expect, story, owner, stored, seed, clock } = c;
  const principal = owner.principalId.toLowerCase();
  const sim = paths.composeSimulate(story.id);
  /** @param {Record<string, string>} q */
  const at = (q) => paths.withQuery(sim, q);
  const doc = (await stored()).find((d) => d.compositionId === story.id);
  assert.equal(doc.candidate.cards.length, 3, 'the story has three cards when the simulate pages are driven');

  // 16, 17, 18: the three side by side; the walkthrough and the fixture test as today's reads leave them.
  await expect(b, 'simulate: the three simulations', sim, 200);
  for (const kind of schemaOf('workbench/compose-defs.schema.json').$defs.simulationKind.enum.filter((/** @type {string} */ k) => k !== 'replay')) {
    await expect(b, `simulate: ${kind}`, at({ kind }), 200);
  }
  // 20: no finished run to replay yet.
  await expect(b, 'simulate: replay, no run to replay yet', at({ kind: 'replay' }), 200);

  // ------------------------------------------------------------------ the owner's finished turns, as the store keeps them
  const examples = schemaOf('workbench/conversation.schema.json').examples;
  const [plain, delivered] = examples;
  /** The contract's example conversation as the owner's own, with its turns. @param {any} example @param {string} conversationId @param {any[]} turns */
  const own = (example, conversationId, turns) => ({ ...structuredClone(example), id: conversationKey(principal, conversationId), principalId: principal, conversationId, turns });
  /** @param {any} example @param {string} turnId @param {Record<string, any>} [more] */
  const turnOf = (example, turnId, more = {}) => ({ ...structuredClone(example.turns[0]), turnId, ...more });
  const [onCanvas, alsoOnCanvas] = doc.candidate.cards.map((/** @type {any} */ card) => card.capability.capabilityId);
  const [elsewhere] = delivered.turns[0].evidence.timing.steps;
  assert.ok(!doc.candidate.cards.some((/** @type {any} */ card) => card.capability.capabilityId === elsewhere.capability), "the example's kept step names a capability with no card on the story");
  const { evidence, result } = delivered.turns[0];
  const replayed = own(delivered, 'creplay000001', [
    turnOf(delivered, 't0000000001', {
      // The newest finished run, so the list shows it chosen.
      result: { ...structuredClone(result), endedAt: '2026-11-12T09:30:00.000Z', readAt: '2026-11-12T09:30:01.000Z' },
      evidence: {
        ...structuredClone(evidence),
        timing: {
          ...structuredClone(evidence.timing),
          steps: [
            { label: onCanvas, capability: onCanvas, startSeconds: 2, seconds: 9 },
            structuredClone(elsewhere),
            { label: alsoOnCanvas, capability: alsoOnCanvas, startSeconds: 92, seconds: 6.5 },
          ],
        },
      },
    }),
  ]);
  // A finished turn that kept no evidence (the contract's first example), and one still waiting for its approval.
  const unkept = own(plain, 'cnoevidence01', [turnOf(plain, 't0000000002')]);
  const waiting = turnOf(plain, 't0000000003', { phase: 'ready' });
  for (const k of ['approvedAt', 'admittedAt', 'runId', 'result']) delete waiting[k];
  unkept.turns.push(waiting);
  // Evidence that couldn't be read when the run ended, and evidence that kept no step.
  const thin = own(delivered, 'cunavailable1', [
    turnOf(delivered, 't0000000004', { evidence: { readAt: evidence.readAt, state: 'unavailable' } }),
    turnOf(delivered, 't0000000005', { evidence: { ...structuredClone(evidence), timing: { steps: [] } } }),
  ]);
  // More finished runs than a replay lists (policy/workbench compose.replayRunsShown).
  const extra = workbenchPolicy.compose.replayRunsShown;
  const many = own(delivered, 'cmanyruns0001', Array.from({ length: Math.min(extra, workbenchPolicy.limits.turnsPerConversation) }, (_, i) => turnOf(delivered, `t1${String(i).padStart(9, '0')}`)));
  // Another person's conversation, as the contract's example has it.
  const theirs = structuredClone(delivered);
  assert.notEqual(theirs.principalId, principal, "the example's conversation is another person's");
  const seeded = [replayed, unkept, thin, many, theirs];
  for (const conversation of seeded) await owner.app.content.put('workbench', conversation.id, conversation);

  const chosen = { kind: 'replay', conversation: replayed.conversationId, turn: replayed.turns[0].turnId };
  await expect(b, 'simulate: replay, choose one of your finished runs', at({ kind: 'replay' }), 200);
  await expect(b, 'simulate: replay, a finished run over the canvas (two steps on cards, one with no card here)', at(chosen), 200);
  await expect(b, 'simulate: replay, at its first kept step', at({ ...chosen, step: '1' }), 200);
  await expect(b, 'simulate: replay, at a kept step with no card here', at({ ...chosen, step: '2' }), 200);
  await expect(b, 'simulate: replay, a step past its last (its end)', at({ ...chosen, step: '99' }), 200);
  await expect(b, 'simulate: replay, a finished run that kept no evidence', at({ kind: 'replay', conversation: unkept.conversationId, turn: unkept.turns[0].turnId }), 200);
  await expect(b, "simulate: replay, a run whose evidence couldn't be read", at({ kind: 'replay', conversation: thin.conversationId, turn: thin.turns[0].turnId }), 200);
  await expect(b, 'simulate: replay, a run whose evidence kept no step', at({ kind: 'replay', conversation: thin.conversationId, turn: thin.turns[1].turnId }), 200);
  // Older than the runs a replay lists (the same end as the others, the lowest turn): chosen, it is listed and marked so.
  await expect(b, 'simulate: replay, a run older than those listed, chosen', at({ kind: 'replay', conversation: many.conversationId, turn: many.turns[0].turnId }), 200);
  await expect(b, "simulate: replay, another person's turn (404)", at({ kind: 'replay', conversation: theirs.conversationId, turn: theirs.turns[0].turnId }), 404);
  await expect(b, 'simulate: replay, an unknown turn (404)', at({ kind: 'replay', conversation: replayed.conversationId, turn: 't9999999999' }), 404);
  await expect(b, 'simulate: replay, a turn that has not run (404)', at({ kind: 'replay', conversation: unkept.conversationId, turn: waiting.turnId }), 404);

  // ------------------------------------------------------------------ 27 to 29: review before admission
  await expect(b, 'review: no check kept, none published; proposing not declared', paths.composeReview(story.id), 200);
  // The composition contract's second example, the owner's own, with its check kept: b1 holds, b3 does not, b4 not judged.
  const example = schemaOf('workbench/composition.schema.json').examples[1];
  /** @param {(doc: any) => void} change */
  const checked = (change) => {
    const d = structuredClone(example);
    Object.assign(d, { id: compositionKey(principal, d.compositionId), principalId: principal });
    for (const card of d.candidate.cards) card.capability.readBy = principal;
    change(d);
    return d;
  };
  const rows = composeCatalog();
  // Drift as the catalog answers it (3.4 fact 2): one card pins a digest the catalog no longer declares for it, one
  // pins a capability the catalog does not list.
  const gone = delivered.turns[0].service.capabilityId;
  assert.ok(!rows.some((/** @type {any} */ r) => r.capabilityId === gone), "the example's declared service is no capability of the observation tests' catalog");
  const held = checked((d) => {
    const [, b3, b4] = d.check.answer.bindings;
    b3.holds = false;
    d.check.answer.admissible = false;
    d.check.answer.bindings = d.check.answer.bindings.filter((/** @type {any} */ x) => x !== b4);
    d.candidate.cards[3].capability.definitionDigest = d.candidate.cards[0].capability.definitionDigest;
    d.candidate.cards[2].capability.capabilityId = gone;
  });
  await seed(held);
  // The bindings' findings are drawn through the outcome view their contract's owner published (CD12, W10); what the
  // check said about the whole has none published, so it is drawn generically. Each with its Data tab.
  // The check's findings are read from its run, where they are retained (src/server/workbench/compose-check.js).
  const answered = checkAnswer(held.check);
  await expect(b, "review: checked, the check's run not read", paths.composeReview(held.compositionId), 200);
  owner.fake.holdOutput(principal, held.check.runId, answered);
  const findingContract = answered.bindings[0].findings[0].contractId;
  assert.ok(answered.findings.every((/** @type {any} */ f) => f.contractId !== findingContract), "the answer's finding about the whole is another contract's");
  const findingView = {
    id: findingContract,
    view: {
      contractId: findingContract,
      name: 'Binding finding',
      revision: 1,
      state: 'published',
      blocks: [{ primitive: 'facts', label: 'Finding', rows: [{ label: 'Code', value: { pointer: '/code', as: 'text' } }, { label: 'About', value: { pointer: '/about', as: 'text' } }, { label: 'Binding', value: { pointer: '/binding', as: 'id' } }] }],
      omitted: [],
      maps: {},
    },
    updatedBy: 'admin',
    updatedAt: new Date(clock.t).toISOString(),
    action: 'publish',
  };
  await owner.app.content.put('views', findingContract, findingView);
  await expect(b, 'review: checked for the candidate as it stands (holds, does not hold, not judged), its findings through their published view', paths.composeReview(held.compositionId), 200);
  await owner.app.content.remove('views', findingContract);
  await expect(b, 'review: the same, no view published for its findings (drawn generically)', paths.composeReview(held.compositionId), 200);
  const stale = checked((d) => {
    d.check.candidateRevision = d.candidate.revision - 1;
    d.check.candidateDigest = d.check.answerDigest;
    d.check.answer.candidateDigest = d.check.answerDigest;
    d.check.readBy = principal;
  });
  await seed(stale);
  owner.fake.holdOutput(principal, stale.check.runId, checkAnswer(stale.check));
  await expect(b, 'review: the kept check is stale (made for an earlier revision)', paths.composeReview(stale.compositionId), 200);
  const quiet = checked(() => {});
  await seed(quiet);
  owner.fake.holdOutput(principal, quiet.check.runId, checkAnswer(quiet.check, { whole: [] }));
  await expect(b, 'review: the estate said nothing about the whole candidate', paths.composeReview(quiet.compositionId), 200);
  const empty = structuredClone(schemaOf('workbench/composition.schema.json').examples[2]);
  Object.assign(empty, { id: compositionKey(principal, empty.compositionId), principalId: principal });
  await seed(empty);
  await expect(b, 'review: an empty composition', paths.composeReview(empty.compositionId), 200);
  await expect(b, 'simulate: an empty composition', paths.composeSimulate(empty.compositionId), 200);

  // ------------------------------------------------------------------ 30, 31: an assembly
  await expect(b, 'an assembly (not published)', paths.composeAssembly('financial-position'), 200);

  // Leave the store as found: the story, three cards and one binding.
  for (const conversation of seeded) await owner.app.content.remove('workbench', conversation.id);
  for (const id of [held.id, empty.id]) await owner.app.content.remove('compositions', id);
  assert.equal((await stored()).find((d) => d.compositionId === story.id).candidate.cards.length, 3, 'the story keeps its three cards');
}
