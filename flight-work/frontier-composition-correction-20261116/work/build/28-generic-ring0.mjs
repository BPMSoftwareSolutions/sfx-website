// Build step 11 (the owner, 2026-11-16: “The lifecycle is generic and shouldn't know anything about the cards that are
// on the canvas besides the fact that they are capabilities within the estate.” “Promotion is an authoring concern.”;
// docs/composition-lifecycle.md 2.3, 2.7). Ring 0: derive places every capability that ran in its scope, the run's own
// included; the declaration follows the composition's bindings, and what the estate's grammar cannot declare is refused
// with the bindings named, never trimmed.
//   node flight-work/frontier-composition-correction-20261116/work/build/28-generic-ring0.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };

edit('src/lib/run-calls.js', (s) => {
  s = once(s, ` * What a composition derived from a run places (docs/composition-lifecycle.md 2.3): one card for every capability the
 * scope called, each capability once, in the order it was first called. The scope of the whole run ('root') is every
 * call the run made; the scope of a call is that call and every call inside it, at any depth. A run that called nothing
 * places its own capability. Undefined when the run holds no such call. Nothing of the run is copied by the caller: it
 * names the run, the call and the capability of the scope.`, ` * What a composition derived from a run places (docs/composition-lifecycle.md 2.3): one card for every capability that
 * ran in the scope, each capability once, in the order it first ran. The whole run's ('root') is the run's own capability
 * and every capability it called, at any depth; a call's is that call's capability and every capability called inside
 * it. Nothing is placed or left out for what a capability is or does. Undefined when the run holds no such call. Nothing
 * of the run is copied by the caller: it names the run, the call and the capability whose execution was the scope.`);
  s = once(s, `  /** @type {Map<string, {capabilityId: string, namespaceId?: string}>} */
  const placed = new Map();
  for (const c of scope.sort((a, b) => a.cursor - b.cursor)) {
    if (!placed.has(c.capabilityId)) placed.set(c.capabilityId, { capabilityId: c.capabilityId, ...(c.namespaceId ? { namespaceId: c.namespaceId } : {}) });
  }
  const own = call ? call.capabilityId : run.root.capabilityId;
  if (!own) return undefined;
  const capabilities = placed.size ? [...placed.values()] : [{ capabilityId: own, ...(run.root.namespaceId ? { namespaceId: run.root.namespaceId } : {}) }];
  return { capabilityId: own, ...(call ? { call } : {}), capabilities };`, `  const own = call ? call.capabilityId : run.root.capabilityId;
  if (!own) return undefined;
  /** @type {Map<string, {capabilityId: string, namespaceId?: string}>} */
  const placed = new Map();
  // The whole run's own capability ran first: it is the first card, as a call's own capability is.
  if (!call) placed.set(own, { capabilityId: own, ...(run.root.namespaceId ? { namespaceId: run.root.namespaceId } : {}) });
  for (const c of scope.sort((a, b) => a.cursor - b.cursor)) {
    if (!placed.has(c.capabilityId)) placed.set(c.capabilityId, { capabilityId: c.capabilityId, ...(c.namespaceId ? { namespaceId: c.namespaceId } : {}) });
  }
  return { capabilityId: own, ...(call ? { call } : {}), capabilities: [...placed.values()] };`);
  return s;
});

edit('src/lib/composition-dsl.js', (s) => {
  s = once(s, ` *   operationsOf       the candidate's operations: its cards in the order they were placed, each binding its card's
 *                      capability as provider. The first is fed by the composition's own request; a later one is fed by
 *                      the card before it when a binding joins them, and by nothing otherwise`, ` *   operationsOf       the candidate's operations, as composed (docs/composition-lifecycle.md 2.7): one per card, each
 *                      binding its card's capability as provider, in the order the bindings give (a card a binding feeds
 *                      right after the card that feeds it; where no binding decides, the order the cards were placed in).
 *                      The first takes the composition's request; one a binding feeds takes the operation before it; any
 *                      other takes nothing. Bindings the estate's grammar cannot declare are refused, named, never dropped`);
  s = once(s, `What the estate's grammar requires and this writes exactly (compile runs 10da43f3 and 08e92150, 2026-11-16):
 *   - an operation with no input line sends its provider an empty request, so the request is mapped member by member:
 *     \`input <member> from <scenario-or-operation> <json-path>\`, naming the scenario for the first operation and the
 *     operation just before it for a later one;`, `What the estate's grammar requires and this writes exactly (compile runs 10da43f3 and 08e92150, 2026-11-16):
 *   - an operation with no input line sends its provider an empty request, so the request is mapped member by member:
 *     \`input <member> from <scenario-or-operation> <json-path>\`, naming the scenario for the first operation and the
 *     operation just before it for a later one, and nothing else (DSL_VALUE_INVALID “does not lead to this operation”,
 *     runs 531dd069, 3fe14deb, 03c1395a): a card fed by two cards, a card feeding two, or a cycle cannot be written;`);
  s = once(s, `invent a mapping between differently named members (CC6: a member is passed under its own name or not at all), or
 * judge whether the estate will accept the text (the estate's compiler answers that).`, `invent a mapping between differently named members (CC6: a member is passed under its own name or not at all), drop or
 * reorder a binding (one the grammar cannot write refuses the whole), know anything about a capability but its identity
 * and declared contracts, or judge whether the estate will accept the text (the estate's compiler answers that).`);
  s = once(s, ` * @typedef {{card: string, capabilityId: string, fed: 'request' | 'previous' | 'nothing'}} Operation
 *   One operation: the card it binds, that card's capability, and what feeds its request.`, ` * @typedef {{card: string, capabilityId: string, fed: 'request' | 'previous' | 'nothing'}} Operation
 *   One operation: the card it binds, that card's capability, and what feeds its request.
 * @typedef {{operations: Operation[]} | {error: 'undeclarable', bindings: string[]}} Declared
 *   The operations, or the bindings the estate's grammar cannot declare.`);
  const a = s.indexOf('/**\n * The candidate\'s operations, in order.');
  const b = s.indexOf('/** The top-level members a declared schema names');
  if (a < 0 || b < 0) throw new Error('operationsOf');
  s = `${s.slice(0, a)}/** A binding id's number, for its order (compose-defs bindingId: b and digits). @param {string} id */
const bindingNumber = (id) => Number(id.slice(1)) || 0;

/**
 * The candidate's operations, as composed (docs/composition-lifecycle.md 2.7).
 * @param {Pick<Candidate, 'cards'|'bindings'>} candidate @param {Roles} roles
 * @returns {Declared}
 */
export function operationsOf(candidate, roles) {
  const cards = inOrder(candidate);
  const held = new Set(cards.map((c) => c.id));
  // The data a binding carries: a product of one card to an input of another.
  const flows = candidate.bindings.filter((b) => b.from.card !== b.to.card && held.has(b.from.card) && held.has(b.to.card) && roles.products.includes(b.from.role) && roles.inputs.includes(b.to.role));
  /** @type {Map<string, Set<string>>} */
  const fedBy = new Map();
  /** @type {Map<string, Set<string>>} */
  const feeds = new Map();
  for (const f of flows) {
    fedBy.set(f.to.card, (fedBy.get(f.to.card) ?? new Set()).add(f.from.card));
    feeds.set(f.from.card, (feeds.get(f.from.card) ?? new Set()).add(f.to.card));
  }
  // The grammar's one source: the operation just before. A card fed by two cards, or feeding two, cannot be written.
  const crowded = new Set([...fedBy].filter(([, from]) => from.size > 1).map(([card]) => card));
  const spread = new Set([...feeds].filter(([, to]) => to.size > 1).map(([card]) => card));
  const undeclarable = flows.filter((f) => crowded.has(f.to.card) || spread.has(f.from.card));
  if (undeclarable.length) return { error: 'undeclarable', bindings: [...new Set(undeclarable.map((f) => f.id))].sort((x, y) => bindingNumber(x) - bindingNumber(y)) };
  /** @type {string[]} */
  const order = [];
  for (const head of cards.filter((c) => !fedBy.has(c.id))) {
    for (let card = /** @type {string | undefined} */ (head.id); card !== undefined && !order.includes(card); card = [...(feeds.get(card) ?? [])][0]) order.push(card);
  }
  // What no head reaches is a cycle of bindings.
  if (order.length < cards.length) {
    const left = new Set(cards.map((c) => c.id).filter((id) => !order.includes(id)));
    return { error: 'undeclarable', bindings: [...new Set(flows.filter((f) => left.has(f.from.card) || left.has(f.to.card)).map((f) => f.id))].sort((x, y) => bindingNumber(x) - bindingNumber(y)) };
  }
  const capabilityOf = new Map(cards.map((c) => [c.id, c.capability.capabilityId]));
  return { operations: order.map((card, i) => ({ card, capabilityId: /** @type {string} */ (capabilityOf.get(card)), fed: i === 0 ? 'request' : fedBy.has(card) ? 'previous' : 'nothing' })) };
}

${s.slice(b)}`;
  return s;
});
