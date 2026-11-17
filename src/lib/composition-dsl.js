// @ts-check
/**
 * A composition written as the estate's capability DSL, by reference (docs/composition-by-reference.md CE1 to CE3;
 * docs/composition-correction-plan.md; Ring 0, pure). A composition is a scenario whose operations bind capabilities
 * that already exist as their providers. Nothing here copies a capability: an operation names its provider by id, and
 * the estate's compiler binds that id to its own generic invocation of the declared capability.
 *
 *   operationsOf       the candidate's operations, as composed (docs/composition-lifecycle.md 2.7): one per card inside
 *                      no other (2.3: a card inside another is called by that card, as in the run, and is no operation),
 *                      each binding its card's capability as provider, in the order the bindings give (a card a binding
 *                      feeds right after the card that feeds it; where no binding decides, the order the cards were placed
 *                      in). The first takes the composition's request; one a binding feeds takes the operation before it;
 *                      any other takes nothing. Bindings the estate's grammar cannot declare are refused, named, never
 *                      dropped
 *   compositionSource  the DSL text: the composition's own words, its interface, one `uses provider` operation per
 *                      card with its `input <member> from ...` lines, and `outcome from` the last
 *
 * What the estate's grammar requires and this writes exactly (compile runs 10da43f3 and 08e92150, 2026-11-16):
 *   - an operation with no input line sends its provider an empty request, so the request is mapped member by member:
 *     `input <member> from <scenario-or-operation> <json-path>`, naming the scenario for the first operation and the
 *     operation just before it for a later one, and nothing else (DSL_VALUE_INVALID “does not lead to this operation”,
 *     runs 531dd069, 3fe14deb, 03c1395a): a card fed by two cards, a card feeding two, or a cycle cannot be written;
 *   - a capability's own contracts are written inline. The DSL has no way to name a contract by id, so the composition's
 *     interface repeats the first provider's declared input schema and the last provider's declared output schema, as
 *     the caller read them. That is the one text a composition carries that another capability also declares; its size
 *     is the two schemas', and it grows with nothing else.
 *
 * The line forms are policy data (policy/workbench compose.promotion.forms), injected: no policy is imported (G1), and a
 * change of the estate's grammar is a data edit. What it never does: order anything but as the cards were placed (CC8),
 * invent a mapping between differently named members (CC6: a member is passed under its own name or not at all), drop or
 * reorder a binding (one the grammar cannot write refuses the whole), know anything about a capability but its identity
 * and declared contracts, or judge whether the estate will accept the text (the estate's compiler answers that).
 */
import { inOrder } from './composition.js';

/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Roles} Roles */
/**
 * @typedef {{card: string, capabilityId: string, fed: 'request' | 'previous' | 'nothing'}} Operation
 *   One operation: the card it binds, that card's capability, and what feeds its request.
 * @typedef {{operations: Operation[]} | {error: 'undeclarable', bindings: string[]}} Declared
 *   The operations, or the bindings the estate's grammar cannot declare.
 * @typedef {{
 *   capability: string, intent: string, outcome: string, inquiries: string[], inputContract: string, outputContract: string,
 *   display: string, scenario: string, given: string, when: string, then: string, operation: string, input: string,
 *   outcomeFrom: string,
 * }} Forms
 *   policy/workbench compose.promotion.forms: one line form each (inquiries: one or more), with {placeholders}.
 * @typedef {{contractId: string, schema: Record<string, unknown>}} DeclaredContract
 *   A provider's declared contract as the caller read it: its id and its schema.
 */

/** A form with its placeholders filled; a name the values lack stays as written. @param {string} form @param {Record<string, string>} values */
const fill = (form, values) => form.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(values, k) ? values[k] : m));

/** One line: every run of whitespace, a line break included, becomes one space. @param {string} text */
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/** A binding id's number, for its order (compose-defs bindingId: b and digits). @param {string} id */
const bindingNumber = (id) => Number(id.slice(1)) || 0;

/**
 * The candidate's operations, as composed (docs/composition-lifecycle.md 2.7).
 * @param {Pick<Candidate, 'cards'|'bindings'>} candidate @param {Roles} roles
 * @returns {Declared}
 */
export function operationsOf(candidate, roles) {
  // A card inside another is no operation (2.3), and no binding names one (src/lib/composition.js bind).
  const cards = inOrder(candidate).filter((c) => !c.within);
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

/**
 * The cards of the operations after the first that no binding feeds, in the order they would be declared. Each would
 * send its provider an empty request, so a promotion refuses them, named, never trimmed (docs/composition-lifecycle.md
 * 2.7). The promotion of 2026-11-17 declared fifteen operations, fourteen of them unfed: the owner, “The last promotion
 * was bogus.” Equivalently: the bindings must join every card into one chain from the first.
 * @param {Operation[]} operations @returns {string[]}
 */
export const unfedOf = (operations) => operations.slice(1).filter((o) => o.fed === 'nothing').map((o) => o.card);

/** The top-level members a declared schema names, in its own order. @param {Record<string, unknown>} schema @returns {string[]} */
export const membersOf = (schema) => {
  const p = schema.properties;
  return p !== null && typeof p === 'object' && !Array.isArray(p) ? Object.keys(p) : [];
};

/**
 * The composition's DSL text.
 * @param {{
 *   target: string, intent: string, operations: Operation[], forms: Forms,
 *   inputs: ReadonlyMap<string, DeclaredContract>, output: DeclaredContract,
 * }} c
 *   target: the new capability's id. intent: the person's words for it. inputs: each operation's provider input
 *   contract, by card. output: the last operation's provider output contract.
 * @returns {{source: string} | {error: 'empty' | 'no-contract'}}
 *   empty: no card to bind. no-contract: the first operation's input contract was not handed in.
 */
export function compositionSource({ target, intent, operations, forms, inputs, output }) {
  const first = operations[0];
  const last = operations.at(-1);
  if (!first || !last) return { error: 'empty' };
  const request = inputs.get(first.card);
  if (!request) return { error: 'no-contract' };
  const words = { target, intent: oneLine(intent), first: first.capabilityId, last: last.capabilityId, providers: [...new Set(operations.map((o) => o.capabilityId))].join(', ') };
  const lines = [
    fill(forms.capability, words),
    fill(forms.intent, words),
    fill(forms.outcome, words),
    ...forms.inquiries.map((f) => fill(f, words)),
    fill(forms.inputContract, { ...words, schema: JSON.stringify(request.schema) }),
    fill(forms.outputContract, { ...words, schema: JSON.stringify(output.schema) }),
    fill(forms.display, words),
    fill(forms.scenario, words),
    fill(forms.given, words),
    fill(forms.when, words),
    fill(forms.then, words),
  ];
  operations.forEach((op, i) => {
    lines.push(fill(forms.operation, { ...words, card: op.card, capability: op.capabilityId }));
    if (op.fed === 'nothing') return;
    // The scenario for the first operation, the operation just before it for a later one (the grammar's own rule).
    const from = op.fed === 'request' ? target : `${target}.${operations[i - 1].card}`;
    for (const member of membersOf(inputs.get(op.card)?.schema ?? {})) lines.push(fill(forms.input, { ...words, member, from }));
  });
  lines.push(fill(forms.outcomeFrom, { ...words, card: last.card }));
  return { source: `${lines.join('\n')}\n` };
}
