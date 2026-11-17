// Build step 11c: the cases, the observation and the crawl for the generic lifecycle (docs/composition-lifecycle.md 2.3,
// 2.7): a whole run's derivation places the run's own capability first; the declaration follows the bindings; what the
// estate's grammar cannot declare is refused and named.
//   node flight-work/frontier-composition-correction-20261116/work/build/30-generic-tests.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => { fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); console.log('wrote', f); };
const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
const text = { type: 'string', minLength: 1, maxLength: 200 };
const object = (members) => ({ type: 'object', additionalProperties: false, required: Object.keys(members), properties: members });
const fixture = (id, input, outcomeMembers = { status: text }) => ({
  capabilityId: id,
  input: { contractId: `${id}-request.v1`, schema: object(input) },
  outcome: { contractId: `${id}.v1`, schema: { type: 'object', required: Object.keys(outcomeMembers), properties: outcomeMembers } },
  provenance: 'Fixture contracts standing in for the declared ones: the capability ran in this run; its schemas here are not read from the estate.',
});

// ------------------------------------------------------------------ cases: the run's own capability first for a whole run
const DIR = 'test/fixtures/composition-promotion-cases';
for (const [file, first, second] of [
  ['derive-root-34193871.json', fixture('request-capability-from-objective-v3', { objective: { type: 'string', minLength: 1, maxLength: 4000 } }, { contractId: text, status: text }), fixture('ask-system-one', { question: text }, { answer: text })],
  ['derive-root-repeated-branches.json', fixture('sample-orchestrator', { subject: text }), fixture('sample-worker', { status: text })],
]) {
  const f = `${DIR}/${file}`;
  const c = read(f);
  const root = c.events.find((e) => e.kind === 'run.admitted').payload.capability.subject;
  if (root !== c.expect.capabilityId || first.capabilityId !== root) throw new Error(`${file}: root ${root}`);
  c.expect.capabilities = [root, ...c.expect.capabilities.filter((x) => x !== root)];
  c.expect.provenance = c.expect.provenance.replace(/Deriving from the whole run places one card for each, in the order each was first called; the router that ran them is named as where the composition came from, not placed\./, 'Deriving from the whole run places one card for every capability that ran: the run’s own first, then each it called, in the order each first ran.').replace(/Deriving from the whole run places (\d+) cards, each capability once, in the order first called\./, (_, n) => `Deriving from the whole run places ${Number(n) + 1} cards: the run’s own capability, then each it called, once, in the order each first ran.`);
  if (c.expect.capabilities[1] !== second.capabilityId) throw new Error(`${file}: second card ${c.expect.capabilities[1]}`);
  c.providers = [first, second];
  write(f, c);
}

// ------------------------------------------------------------------ the observed contracts
{
  const f = 'contracts/observed/compose-orchestration.schema.json';
  const s = read(f);
  if (!s.required.includes('operationsInPlacementOrder')) console.log(f, 'already restated'); else {
  const at = s.required.indexOf('operationsInPlacementOrder');
  s.required.splice(at, 1, 'operationsFollowBindings', 'undeclarableRefused');
  delete s.properties.operationsInPlacementOrder;
  s.properties.operationsFollowBindings = { const: true, $comment: 'The operations are the composition as composed (docs/composition-lifecycle.md 2.7): with no binding, one per card in the order placed, the first fed by the request and the rest by nothing; with the first card bound to the second, the second fed by the first; with a later card bound to an earlier one, the earlier declared right after it and fed by it.' };
  s.properties.undeclarableRefused = { const: true, $comment: 'A card fed by two cards, a card feeding two, and a cycle of bindings are each refused with exactly those bindings named; nothing is dropped.' };
  }
  s.properties.cardsFromRun.$comment = 'The capabilities deriving places are the case’s, and an independent walk of the run’s events gives them: every capability that ran in the scope, each once, in the order it first ran (the whole run: its own capability, then every capability it called; a call: its capability and every capability called inside it).';
  write(f, s);
}
{
  const f = 'contracts/observed/composition-promotion.schema.json';
  const s = read(f);
  if (!s.required.includes('undeclarableRefused')) s.required.push('undeclarableRefused');
  s.properties.undeclarableRefused = { const: true, $comment: 'Once the first card also feeds a third, the composer and the review name the bindings the estate’s grammar cannot declare and offer no promotion, and a promotion posted for that candidate is refused.' };
  s.properties.requestByReference.$comment = 'The proposed turn invokes the policy’s declared writer with its declared change: the policy’s envelope and payload members, and a DSL text naming each card’s capability once as a provider, in the declared order, holding no execution id or event id of the run and no provider schema but the interface’s two.';
  write(f, s);
}

// ------------------------------------------------------------------ the crawl's view of what derive places
edit('test/helpers/workbench-compose-promotion.js', (s) => {
  s = once(s, `  const placed = [...new Set(scope.map((x) => x.capabilityId))];
  const start = key === 'root' ? undefined : calls.find((x) => x.cursor === key);
  return { root, calls, scope, placed: placed.length ? placed : [root], capabilityId: start ? start.capabilityId : root, call: start?.cursor };`, `  // Every capability that ran in the scope, once, in the order it first ran: the whole run's own capability first.
  const placed = [...new Set([...(key === 'root' ? [root] : []), ...scope.map((x) => x.capabilityId)])];
  const start = key === 'root' ? undefined : calls.find((x) => x.cursor === key);
  return { root, calls, scope, placed, capabilityId: start ? start.capabilityId : root, call: start?.cursor };`);
  s = once(s, ` * capability; and what a derivation of the case's scope places: every capability the scope called, each once, in the
 * order first called (the whole run: every call; a call: it and every call inside it).`, ` * capability; and what a derivation of the case's scope places: every capability that ran in the scope, each once, in
 * the order it first ran (the whole run: its own capability, then every capability it called; a call: it and every call
 * inside it).`);
  // After the result is drawn: the first card also feeds the third, which the estate's grammar cannot declare.
  s = once(s, `    const resultDrawn = finished?.state === 'finished' && finished.disposition === 'COMMITTED' && review.text.includes('COMMITTED') && review.text.includes(c.target);
`, `    const resultDrawn = finished?.state === 'finished' && finished.disposition === 'COMMITTED' && review.text.includes('COMMITTED') && review.text.includes(c.target);

    // ------------------------------------------------ what the estate's grammar cannot declare is refused, named
    const composer = await expect(b, L('the composition, to bind the first card to the third'), at, 200);
    const c3 = cards[2];
    const fanned = await submit(b, L('bind the first card to the third'), composer, at, { intent: 'compose-bind', from: end(c1, 'OUTCOME') }, { set: { to: end(c3, 'INPUT') } });
    const spread = (await stored()).find((d) => d.compositionId === id);
    const named = spread.candidate.bindings.filter((/** @type {any} */ x) => x.from.card === c1.id).map((/** @type {any} */ x) => x.id);
    const composerSays = same(drawn()?.undeclarable, named) && !('operations' in (drawn() ?? {}));
    review = await expect(b, L('review, bindings the grammar cannot declare'), paths.composeReview(id), 200);
    const reviewSays = drawn()?.review?.admission?.state === 'undeclarable' && same(drawn()?.review?.admission?.bindings, named) && named.every((x) => review.text.includes(x))
      && !review.text.includes('name="purpose"');
    const refusedPost = await postBody(b, L('promote what the grammar cannot declare (a post its page does not offer)'), fanned.page, at, { intent: 'compose-promote', at: String(spread.candidate.revision), digest: spread.candidate.digest, target: c.target, purpose: c.purpose });
    const undeclarableRefused = noticeIn(fanned.location) === 'bound' && named.length === 2 && composerSays && reviewSays && noticeIn(refusedPost.location) === 'conflict'
      && (await stored()).find((d) => d.compositionId === id).promotion.turnId === latest.turnId;
`);
  s = once(s, `    promotion.push({ caseId: c.caseId, layoutPreserves, requestByReference, requestConforms, sourceDrawn, semanticEditInvalidates, reproposed, promotionAdmitted, duplicateSingle, resultDrawn });`, `    promotion.push({ caseId: c.caseId, layoutPreserves, requestByReference, requestConforms, sourceDrawn, semanticEditInvalidates, reproposed, promotionAdmitted, duplicateSingle, resultDrawn, undeclarableRefused });`);
  return s;
});

// ------------------------------------------------------------------ the Ring 0 observation
edit('test/helpers/compose-orchestration.js', (s) => {
  s = once(s, `    const loose = operationsOf(candidate, policy.roles);
    const joined = refused(bound) ? [] : operationsOf(bound, policy.roles);
    const expected = (/** @type {string} */ fed2) => candidate.cards.map((k, i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: i === 0 ? 'request' : i === 1 ? fed2 : 'nothing' }));
    const operationsInPlacementOrder = same(loose, expected('nothing')) && same(joined, expected('previous'));`, `    /** The operations, or the refusal, of the candidate with these bindings. @param {any[]} bindings */
    const declare = (bindings) => operationsOf({ cards: candidate.cards, bindings }, policy.roles);
    /** A binding from one card's product to another's input. @param {string} bid @param {any} a @param {any} z */
    const flow = (bid, a, z) => ({ id: bid, from: { card: a.id, role: policy.roles.products[0], contractId: a.contracts[1].contractId }, to: { card: z.id, role: policy.roles.inputs[0], contractId: z.contracts[0].contractId } });
    const ops = (/** @type {any} */ r) => ('operations' in r ? r.operations : []);
    const loose = ops(declare([]));
    const joined = refused(bound) ? [] : ops(operationsOf(bound, policy.roles));
    const expected = (/** @type {string} */ fed2) => candidate.cards.map((k, i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: i === 0 ? 'request' : i === 1 ? fed2 : 'nothing' }));
    const c3 = candidate.cards[2];
    // A later card bound to an earlier one: the earlier is declared right after it, fed by it.
    const reversed = ops(declare([flow('b1', c2, c1)]));
    const reversedOrder = [c2, c1, ...candidate.cards.slice(2)].map((k, i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: i === 0 ? 'request' : i === 1 ? 'previous' : 'nothing' }));
    const operationsFollowBindings = same(loose, expected('nothing')) && same(joined, expected('previous')) && same(reversed, reversedOrder);
    const refusedWith = (/** @type {any[]} */ bindings, /** @type {string[]} */ ids) => { const r = declare(bindings); return 'error' in r && same(r.bindings, ids); };
    const undeclarableRefused = c3 !== undefined
      && refusedWith([flow('b1', c1, c3), flow('b2', c2, c3)], ['b1', 'b2'])
      && refusedWith([flow('b1', c1, c2), flow('b2', c1, c3)], ['b1', 'b2'])
      && refusedWith([flow('b1', c1, c2), flow('b2', c2, c1)], ['b1', 'b2']);`);
  s = once(s, `    const again = refused(smallBound) ? { error: 'refused' } : compositionSource({ target: c.target, intent: c.purpose, operations: operationsOf(smallBound, policy.roles), forms: policy.promotion.forms, inputs, output });`, `    const again = refused(smallBound) ? { error: 'refused' } : compositionSource({ target: c.target, intent: c.purpose, operations: ops(operationsOf(smallBound, policy.roles)), forms: policy.promotion.forms, inputs, output });`);
  s = once(s, `      operationsInPlacementOrder,`, `      operationsFollowBindings,
      undeclarableRefused,`);
  return s;
});
