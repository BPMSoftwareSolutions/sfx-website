// @ts-check
/**
 * OV3's proposals in the observation tests (docs/capability-composer-plan.md CB2, CC9, CC2, CC3, CC6; screens 22 to 24, 26): the
 * proposals track's file, called by ./workbench-compose.js driveCompose after the ask track. Each proposal is OV3's
 * answer to an ask in the story composition's own conversation, asked, approved and followed through the panel's
 * rendered forms, the fake run answering with the proposal as its reply (planRuns reply), or once as the final capability's
 * structured outcome its output carries (planRuns given: the output contract's route-shaped example, its result the
 * proposal; C09, kept whole and recognized there). Each proposal is built from
 * workbench/composition-proposal's own examples, with the story composition's real card and binding ids; a capability
 * no catalog lists is taken from workbench/compose/proposal's example of one. Every apply and dismiss is posted through a
 * form the tray or the inspector rendered (submit), its fields set only where a post must reach what the page offers no
 * form for (a stale or not-applicable turn, a meaning part blocked).
 *
 * States:
 *   proposed     made for the candidate as it stands: the tray with both parts and Dismiss; its meaning part inspected
 *                (?inspect=proposal&turn=, screen 23), each place resolved against the fake catalog
 *   applied      the layout part (cards moved, the candidate's digest untouched: CC2), then the meaning part from the
 *                inspector: one candidate revision kept by the proposal (CC6), the ids the composition minted, the
 *                placed card where the layout part put it, the trail naming the proposal (screen 24); the toast's Undo
 *   blocked      a place whose capability the catalog does not list: Apply unavailable with why, and the part posted
 *                anyway refused with not-in-catalog (CC3)
 *   stale        after another edit of meaning: drawn as what it was, its form from before refused (409), and an apply
 *                naming it refused with proposal-stale
 *   violation    an answer that names the proposal contract with a member it does not allow (screen 26), and the prose
 *                answers the ask track left (an answer, not a proposal); applying either is not applicable
 *   dismissed    from its tray
 *   who can't    a viewer without a SideFX session (404, CC12)
 */
import assert from 'node:assert/strict';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { composeCopy } from '../../src/content/workbench.js';
import { workbenchForm, workbenchForms } from './workbench-forms.js';
import { compositionIn, noticeIn, schemaOf } from './workbench-compose.js';

const paths = workbenchPaths(endpoints.adminWorkbench);
const roles = workbenchPolicy.compose.roles;
/** The proposal's words (content/workbench-compose proposal). @type {any} */
const P = composeCopy.proposal;
/** The ask box's form. */
const ASK = { intent: 'compose-ask' };

/**
 * A capability's declared contracts as the fake answers its details read (the details contract's example, for that
 * capability: test/helpers/sfx-api-fake.js).
 * @param {string} capabilityId
 * @returns {{role: string, contractId: string}[]}
 */
function declaredContracts(capabilityId) {
  const read = schemaOf('external/sfx-api/details.schema.json').examples[0];
  const sets = JSON.parse(JSON.stringify(read.sets).replaceAll(read.capabilityId, capabilityId));
  return sets.contracts.map((/** @type {any} */ r) => ({ role: r.contract_role, contractId: r.contract_id }));
}

/** A card or binding id the candidate does not use, and the composition will not mint next. @param {string} prefix @param {number} counter @param {{id: string}[]} used */
const ownId = (prefix, counter, used) => {
  for (let n = counter + 7; ; n++) if (!used.some((x) => x.id === `${prefix}${n}`)) return `${prefix}${n}`;
};

/** The furthest column a card may sit at (policy compose: the grid less a card's footprint). */
const MAX_X = workbenchPolicy.compose.grid.columns - workbenchPolicy.compose.card.columns;

/**
 * Where a move puts a card: the place asked for, nudged along its row, inside the canvas, until it differs from where
 * the card sits now and from every other place a move puts a card, so applying the layout part moves it.
 * @param {{x: number, y: number}} to @param {{x: number, y: number} | undefined} now @param {{x: number, y: number}[]} taken
 */
function placeFor(to, now, taken) {
  /** @param {number} x */
  const clash = (x) => (now !== undefined && now.x === x && now.y === to.y) || taken.some((p) => p.x === x && p.y === to.y);
  for (let step = 0; step <= MAX_X; step++) for (const x of [to.x + step, to.x - step]) if (x >= 0 && x <= MAX_X && !clash(x)) return { x, y: to.y };
  throw new Error('no free place on the row');
}

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveProposals(c) {
  const { b, expect, submit, story, stored, owner, clock, glass, onPost } = c;
  const at = story.path;
  const storyDoc = async () => (await stored()).find((d) => d.compositionId === story.id);
  const keptRevisions = async () => (await owner.app.content.list('composition-revisions')).map((/** @type {any} */ r) => r.doc).filter((/** @type {any} */ r) => r.compositionId === story.id);
  const instruction = schemaOf('workbench/input/compose-ask.schema.json').examples[0].instruction;
  const examples = schemaOf('workbench/composition-proposal.schema.json').examples;
  /** @param {{location: string}} r @param {string} notice @param {string} what */
  const noticed = (r, notice, what) => assert.equal(noticeIn(r.location), notice, what);
  /** @param {string} p @param {Record<string, string>} q */
  const sel = (p, q) => paths.withQuery(p, q);
  /** @param {{card: string, role: string, contractId: string}} e */
  const end = (e) => `${e.card}|${e.role}|${e.contractId}`;

  let doc = await storyDoc();
  const conversationId = /** @type {string} */ (doc.conversationId);
  assert.ok(conversationId, "the ask track left the story composition its own conversation");
  const conversation = paths.conversation(conversationId);
  const proseTurns = (await owner.app.content.list('workbench')).map((/** @type {any} */ r) => r.doc).find((/** @type {any} */ d) => d.conversationId === conversationId).turns.filter((/** @type {any} */ t) => t.phase === 'completed').map((/** @type {any} */ t) => t.turnId);
  assert.ok(proseTurns.length > 0, 'the ask track left a finished answer that is not a proposal');

  /**
   * Ask OV3 from the panel (nothing selected, so it is about the whole candidate) and approve the turn there, the run
   * answering `reply`, or carrying `structured` as its final capability's structured outcome (the output contract's
   * route-shaped example with that result, its own prose reply beside it); then follow it as the panel's page polls, and
   * the composer again. Returns the turn and the composer as rendered once it finished.
   * @param {string} label @param {string} reply @param {unknown} [structured]
   */
  async function proposalAnswered(label, reply, structured) {
    if (structured === undefined) owner.fake.planRuns({ reply });
    else {
      const routed = structuredClone(schemaOf('external/sfx-api/output.schema.json').examples.find((/** @type {any} */ e) => e.output?.invocationResult?.result)).output;
      routed.invocationResult.result = structured;
      owner.fake.planRuns({ given: routed });
    }
    const page = await expect(b, `proposals: the composer (${label})`, at, 200);
    const asked = await submit(b, `proposals: ask OV3 (${label})`, page, at, ASK, { set: { instruction } });
    noticed(asked, 'asked', 'the ask is a turn waiting for approval');
    const turn = String(workbenchForms(asked.page.text, conversation, 'approve').at(-1)?.get('turn'));
    const approved = await submit(b, `proposals: approve the ask (${label})`, asked.page, conversation, { intent: 'approve', turn });
    noticed(approved, 'admitted', 'the approval admits the run (W1)');
    assert.equal(compositionIn(approved.location), story.id, 'the approval returns to the composition');
    for (let i = 1; i <= 6; i++) {
      clock.t += (workbenchPolicy.stateCacheSeconds + 1) * 1000;
      const state = await expect(b, `proposals: ${label}: state poll ${i}`, paths.state(conversationId), 200);
      if (JSON.parse(state.text).turns.every((/** @type {any} */ t) => t.terminal)) break;
    }
    return { turn, page: await expect(b, `proposals: ${label}: answered`, at, 200) };
  }

  /** The tray's form for a part of the turn's proposal, as the page rendered it (null when it rendered none). @param {any} page @param {string} turn @param {string} part */
  const applyForm = (page, turn, part) => workbenchForm(page.text, at, { intent: 'compose-apply', turn, part });

  // ------------------------------------------------- screen 22: a proposal made for the candidate as it stands
  doc = await storyDoc();
  const [k1, k2] = doc.candidate.cards;
  assert.ok(k1 && k2, 'the story composition holds two cards to propose about');
  const live = structuredClone(examples[0]);
  const examplePlace = live.meaning.find((/** @type {any} */ m) => m.op === 'place');
  const exampleBind = live.meaning.find((/** @type {any} */ m) => m.op === 'bind');
  const own = ownId('c', doc.counters.card, doc.candidate.cards);
  const ownBinding = ownId('b', doc.counters.binding, doc.candidate.bindings);
  // The example's cards, in the order it names them, as the story's own: the card its meaning part places is a new one.
  const named = /** @type {string[]} */ ([...new Set(live.layout.map((/** @type {any} */ m) => m.card))].filter((id) => id !== examplePlace.card));
  /** @type {Record<string, string>} */
  const as = Object.fromEntries([[examplePlace.card, own], ...named.map((id, i) => [id, [k1.id, k2.id][i] ?? k1.id])]);
  const positions = new Map(doc.layout.positions.map((/** @type {any} */ p) => [p.card, p]));
  /** @type {{x: number, y: number}[]} */
  const taken = [];
  const product = declaredContracts(examplePlace.capabilityId).find((k) => roles.products.includes(k.role));
  const input = k2.contracts.find((/** @type {any} */ k) => roles.inputs.includes(k.role));
  assert.ok(product && input, 'the placed capability declares a product, and the second card an input');
  live.candidateDigest = doc.candidate.digest;
  live.layout = live.layout.map((/** @type {any} */ m) => {
    const card = as[m.card];
    const to = placeFor(m, card === own ? undefined : positions.get(card), taken);
    taken.push(to);
    return { ...m, card, ...to };
  });
  live.meaning = [
    { ...examplePlace, card: own },
    { ...exampleBind, binding: ownBinding, from: { card: own, role: product.role, contractId: product.contractId }, to: { card: k2.id, role: input.role, contractId: input.contractId } },
  ];
  let answered = await proposalAnswered('a proposal for the candidate as it stands', JSON.stringify(live));
  const p1 = answered.turn;
  let page = answered.page;
  assert.equal(owner.fake.admissions.at(-1)?.plan.reply, JSON.stringify(live), 'the run answered with the proposal');
  assert.ok(applyForm(page, p1, 'layout') && applyForm(page, p1, 'meaning'), 'the tray offers each part its own Apply (CC2)');
  assert.ok(workbenchForm(page.text, at, { intent: 'compose-dismiss', turn: p1 }), 'the tray offers Dismiss');
  assert.ok(page.text.includes(P.note), 'the tray says the proposal is not yet the person’s (CC9)');
  assert.equal((await storyDoc()).candidate.digest, doc.candidate.digest, 'an answer changes nothing by being answered (CC9)');

  // ------------------------------------------------- screen 23: its meaning part inspected
  const inspecting = sel(at, { inspect: 'proposal', turn: p1 });
  page = await expect(b, 'proposals: the meaning part inspected (screen 23)', inspecting, 200);
  assert.match(page.text, /id="wb-cc-insp"/, 'the inspector opens on the proposal');
  assert.ok(page.text.includes(P.resolved), 'each place is resolved against the catalog (CC3)');
  assert.ok(page.text.includes(P.claim), 'each bind is drawn as a claim (CC4)');

  // ------------------------------------------------- the layout part applied: cards move, and nothing else (CC2)
  let r = await submit(b, 'proposals: apply the layout part (the tray)', await expect(b, 'proposals: the tray', at, 200), at, { intent: 'compose-apply', turn: p1, part: 'layout' });
  noticed(r, 'proposal-layout-applied', 'the layout part is applied');
  let after = await storyDoc();
  assert.equal(after.candidate.digest, doc.candidate.digest, 'the layout part changes no meaning (CC2)');
  assert.equal(after.candidate.revision, doc.candidate.revision, 'the layout part makes no candidate revision');
  for (const m of live.layout.filter((/** @type {any} */ x) => x.card !== own)) {
    const p = after.layout.positions.find((/** @type {any} */ x) => x.card === m.card);
    assert.deepEqual([p.x, p.y], [m.x, m.y], `the layout part moves ${m.card} where it puts it`);
  }
  assert.ok(after.proposals.find((/** @type {any} */ x) => x.turn === p1)?.layout?.revision === after.layout.revision, 'the composition records the layout part applied, with the layout revision it made');
  assert.ok(r.page.text.includes(P.note) && !applyForm(r.page, p1, 'layout') && applyForm(r.page, p1, 'meaning'), 'its meaning part is still proposed, and the layout part applied');

  // ------------------------------------------------- screen 24: the meaning part applied, from the inspector
  page = await expect(b, 'proposals: the meaning part inspected again', inspecting, 200);
  const before = await storyDoc();
  r = await submit(b, 'proposals: apply the meaning part (the inspector)', page, at, { intent: 'compose-apply', turn: p1, part: 'meaning' });
  noticed(r, 'proposal-meaning-applied', 'the meaning part is applied');
  assert.equal(new URL(r.location, 'http://redirect.invalid').searchParams.get('inspect'), 'trail', 'the inspector opens on the trail (screen 24)');
  after = await storyDoc();
  const card = `c${before.counters.card + 1}`;
  const binding = `b${before.counters.binding + 1}`;
  assert.equal(after.candidate.revision, before.candidate.revision + 1, 'the meaning part is one candidate revision');
  const placed = after.candidate.cards.find((/** @type {any} */ x) => x.id === card);
  assert.ok(placed && !after.candidate.cards.some((/** @type {any} */ x) => x.id === own), 'the card is placed under the id the composition minted, not the proposal’s own');
  assert.equal(placed.capability.capabilityId, examplePlace.capabilityId, 'the placed card is the capability the proposal names');
  assert.equal(placed.capability.readBy, owner.principalId.toLowerCase(), 'the placed card is resolved from the person’s own reads (CC3)');
  const bound = after.candidate.bindings.find((/** @type {any} */ x) => x.id === binding);
  assert.ok(bound && bound.from.card === card && bound.to.card === k2.id, 'the binding is drawn under a minted id, from the minted card');
  const where = after.layout.positions.find((/** @type {any} */ x) => x.card === card);
  const move = live.layout.find((/** @type {any} */ x) => x.card === own);
  assert.deepEqual([where.x, where.y], [move.x, move.y], 'the placed card takes the layout part’s place for it');
  assert.deepEqual(after.counters, { card: before.counters.card + 1, binding: before.counters.binding + 1 }, 'the composition minted one card id and one binding id');
  const revision = (await keptRevisions()).find((/** @type {any} */ x) => x.candidate.revision === after.candidate.revision);
  assert.deepEqual([revision.by, revision.intent, revision.ref], ['proposal', 'apply', { conversationId, turn: p1, part: 'meaning' }], 'the kept revision names the proposal, its turn and its part (CC6)');
  assert.equal(after.proposals.find((/** @type {any} */ x) => x.turn === p1)?.meaning?.revision, after.candidate.revision, 'the composition records the meaning part applied');
  assert.ok(r.page.text.includes(P.trail.replace('{part}', 'meaning')), 'the trail names the proposal’s meaning part, applied by the person');
  assert.ok(r.page.text.includes(P.noteApplied), 'the proposal is drawn applied');

  // The toast's Undo (6.8): back to the candidate the proposal was made for, as the next revision.
  const toast = /<div class="wb-toasts">[\s\S]*?<\/div><\/div>/.exec(r.page.text)?.[0] ?? '';
  assert.match(toast, /data-intent="compose-undo"/, 'the toast offers Undo for the meaning part applied');
  r = await submit(b, "proposals: undo the meaning part (the toast's Undo)", { ...r.page, text: toast }, at, { intent: 'compose-undo' });
  noticed(r, 'undone', 'Undo takes the meaning part back');
  after = await storyDoc();
  assert.equal(after.candidate.digest, before.candidate.digest, 'undone, the candidate means what it meant before');
  assert.ok(r.page.text.includes(P.noteApplied) && !applyForm(r.page, p1, 'meaning'), 'an applied proposal stays applied: nothing more of it applies');
  await expect(b, 'proposals: an applied proposal inspected', inspecting, 200);

  // ------------------------------------------------- a place the catalog does not list: blocked (CC3)
  doc = await storyDoc();
  // The view contract's own example of a proposal whose place the catalog does not list.
  const undeclaredItem = schemaOf('workbench/compose/proposal.schema.json').examples[1].items.find((/** @type {any} */ i) => (i.meaning ?? []).some((/** @type {any} */ m) => m.declaration?.state === 'not-declared'));
  const undeclared = undeclaredItem.record.meaning.find((/** @type {any} */ m) => m.op === 'place');
  const blockedCard = ownId('c', doc.counters.card, doc.candidate.cards);
  const k1At = doc.layout.positions.find((/** @type {any} */ p) => p.card === k1.id);
  const blocked = {
    ...structuredClone(undeclaredItem.record),
    candidateDigest: doc.candidate.digest,
    layout: [{ op: 'move', card: k1.id, ...placeFor(k1At, k1At, []) }],
    meaning: [{ ...undeclared, card: blockedCard }],
  };
  answered = await proposalAnswered('a place the catalog does not list', JSON.stringify(blocked));
  const p2 = answered.turn;
  const before2 = answered.page;
  assert.ok(applyForm(before2, p2, 'layout') && !applyForm(before2, p2, 'meaning'), 'its meaning part has no Apply: the catalog does not list what it places');
  assert.ok(before2.text.includes(P.blocked['not-declared'].replace('{card}', blockedCard)), 'the tray says why the meaning part cannot be applied');
  page = await expect(b, 'proposals: a place not declared, inspected', sel(at, { inspect: 'proposal', turn: p2 }), 200);
  assert.ok(page.text.includes(P.notDeclared), 'the inspector says the capability is not declared');
  r = await submit(b, 'proposals: apply a meaning part that places what the catalog does not list', before2, at, { intent: 'compose-apply', turn: p2, part: 'layout' }, { set: { part: 'meaning' } });
  noticed(r, 'not-in-catalog', 'a capability the catalog does not list is not placed (CC3)');
  assert.equal((await storyDoc()).candidate.digest, doc.candidate.digest, 'nothing was applied');

  // ------------------------------------------------- stale: another edit of meaning, then the proposal is what it was
  doc = await storyDoc();
  const pairs = doc.candidate.cards.flatMap((/** @type {any} */ from) => doc.candidate.cards.filter((/** @type {any} */ to) => to.id !== from.id).map((/** @type {any} */ to) => ({ from, to })));
  const free = pairs
    .map(({ from, to }) => ({ from: from.contracts.find((/** @type {any} */ k) => roles.products.includes(k.role)), fromCard: from.id, to: to.contracts.find((/** @type {any} */ k) => roles.inputs.includes(k.role)), toCard: to.id }))
    .find((x) => x.from && x.to && !doc.candidate.bindings.some((/** @type {any} */ bb) => bb.from.card === x.fromCard && bb.to.card === x.toCard && bb.from.contractId === x.from.contractId && bb.to.contractId === x.to.contractId));
  assert.ok(free, 'two cards of the story can still be bound');
  const fromEnd = { card: free.fromCard, role: free.from.role, contractId: free.from.contractId };
  const toEnd = { card: free.toCard, role: free.to.role, contractId: free.to.contractId };
  r = await submit(b, 'proposals: another edit of meaning (the outline binds)', r.page, at, { intent: 'compose-bind', from: end(fromEnd) }, { set: { to: end(toEnd) } });
  noticed(r, 'bound', 'another edit makes the next candidate revision');
  assert.ok(r.page.text.includes(P.noteStale) && !applyForm(r.page, p2, 'layout'), 'a proposal for an earlier revision is shown as what it was, with nothing to apply (6.4)');
  await expect(b, 'proposals: a stale proposal inspected', sel(at, { inspect: 'proposal', turn: p2 }), 200);
  // Its tray's form, from the page rendered before the edit: a form for an earlier revision changes nothing (7.5).
  r = await submit(b, 'proposals: apply from a form of an earlier revision', before2, at, { intent: 'compose-apply', turn: p2, part: 'layout' }, { status: 409 });
  assert.ok((await storyDoc()).layout.positions.some((/** @type {any} */ p) => p.card === k1.id && p.x === k1At.x && p.y === k1At.y), 'nothing was applied');

  // ------------------------------------------------- one for the candidate as it stands again, layout and an unbind
  doc = await storyDoc();
  const drawn = doc.candidate.bindings.find((/** @type {any} */ x) => x.from.card === fromEnd.card && x.to.card === toEnd.card);
  const k2At = doc.layout.positions.find((/** @type {any} */ p) => p.card === k2.id);
  const tidy = {
    ...structuredClone(examples[1]),
    candidateDigest: doc.candidate.digest,
    layout: [{ op: 'move', card: k2.id, ...placeFor(k2At, k2At, []) }],
    meaning: [{ op: 'unbind', binding: drawn.id }],
  };
  answered = await proposalAnswered('a proposal that removes a binding, as the final capability\'s structured outcome', JSON.stringify(tidy), tidy);
  const p3 = answered.turn;
  page = answered.page;
  assert.ok(applyForm(page, p3, 'layout') && applyForm(page, p3, 'meaning'), 'a proposal for the candidate as it stands offers both parts, recognized in the structured outcome the turn kept (C09)');
  r = await submit(b, 'proposals: apply a proposal made for an earlier revision', page, at, { intent: 'compose-apply', turn: p3, part: 'layout' }, { set: { turn: p2 } });
  noticed(r, 'proposal-stale', 'a proposal made for an earlier revision is never applied (6.4)');
  r = await submit(b, 'proposals: apply an answer that is not a proposal', page, at, { intent: 'compose-apply', turn: p3, part: 'layout' }, { set: { turn: proseTurns[0] } });
  noticed(r, 'proposal-not-applicable', 'an answer that is not a proposal has nothing to apply');
  assert.ok(r.page.text.includes(composeCopy.ask.turn.answer), 'a prose answer is shown as an answer, not a proposal');

  // ------------------------------------------------- screen 26: an answer that names the proposal contract and violates it
  const violating = structuredClone(live);
  violating.candidateDigest = doc.candidate.digest;
  violating.meaning[0] = { ...violating.meaning[0], x: move.x, y: move.y };
  answered = await proposalAnswered('an answer that violates the proposal contract', JSON.stringify(violating));
  const p4 = answered.turn;
  page = answered.page;
  assert.match(page.text, /class="wb-nap is-violation"/, 'an answer that violates the proposal contract says so (screen 26)');
  assert.ok(page.text.includes(P.problems.additionalProperties.replace('{member}', 'x')), 'it names the member the contract does not allow');
  assert.ok(!applyForm(page, p4, 'layout') && !applyForm(page, p4, 'meaning'), 'nothing of it can be applied');
  await expect(b, 'proposals: a violating answer inspected', sel(at, { inspect: 'proposal', turn: p4 }), 200);
  r = await submit(b, 'proposals: apply an answer that violates the proposal contract', page, at, { intent: 'compose-apply', turn: p3, part: 'meaning' }, { set: { turn: p4 } });
  noticed(r, 'proposal-not-applicable', 'nothing of a violating answer is applied (CC9)');
  assert.equal((await storyDoc()).candidate.digest, doc.candidate.digest, 'nothing was applied');

  // ------------------------------------------------- dismissed
  r = await submit(b, 'proposals: dismiss a proposal (the tray)', r.page, at, { intent: 'compose-dismiss', turn: p3 });
  noticed(r, 'proposal-dismissed', 'the proposal is dismissed');
  after = await storyDoc();
  assert.ok(after.proposals.find((/** @type {any} */ x) => x.turn === p3)?.dismissed, 'the composition records it dismissed');
  assert.equal(after.candidate.digest, doc.candidate.digest, 'dismissing changes nothing on the canvas');
  assert.ok(r.page.text.includes(P.noteDismissed) && !applyForm(r.page, p3, 'layout'), 'a dismissed proposal is drawn as dismissed, with nothing to apply');
  await expect(b, 'proposals: a dismissed proposal inspected', sel(at, { inspect: 'proposal', turn: p3 }), 200);

  // ------------------------------------------------- who can't apply
  // A viewer without a SideFX session keeps no composition: its apply on the owner's answers 404 (CC12).
  const glassList = await expect(glass, 'break-glass: compositions (its form token)', paths.compose(), 200);
  const body = { _token: String(workbenchForm(glassList.text, paths.compose(), { intent: 'compose-new' })?.get('_token')), intent: 'compose-apply', at: String(after.candidate.revision), turn: p1, part: 'layout' };
  onPost?.('compose-apply', "break-glass: apply a proposal on the owner's composition", body);
  const refused = await glass.post("break-glass: apply a proposal on the owner's composition", at, new URLSearchParams(body));
  assert.equal(refused.status, 404, 'a viewer without a SideFX session applies nothing (CC12)');
}
