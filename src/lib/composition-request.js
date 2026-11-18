// @ts-check
/**
 * A composition's authoring request (docs/composition-lifecycle.md 2.7; contracts/workbench/estate-authoring-request),
 * assembled from the saved candidate and one read of the estate database. Pure (Ring 0): the forms are policy data,
 * handed in (G1); nothing is read or written here, so the promotion (src/server/workbench/compose-promotion.js) and its
 * checks assemble the very same request.
 *
 *   words      the new capability's feature, through the policy's forms over the composition's title, the target and
 *              the operations' capabilities
 *   contracts  the first operation's input contract and the last one's outcome contract, as the estate declares them
 *   providers  every distinct card capability, named by identity and the digest of its provider declaration there:
 *              by reference, never copied
 *   flow       for every step, in the chain's order, one operation that names the step's provider and forms its
 *              request (what the step takes: the first the composition's input, each later one the answer of the step
 *              before), and one that calls it, its providerId the step's capability (the overlay); then one that returns
 *              the last answer. The estate calls a fixed capability in exactly these two operations.
 *
 * Refusals, each a notice the review answers with: not-declared (a card's capability has no readable root scenario and
 * contracts), provider-changed (a card pinned one contract for a role and the estate declares another now),
 * provider-undeclared (a card's capability is not declared as a provider). Deterministic: the same candidate and the
 * same declarations give the same request, byte for byte.
 */

/** @typedef {import('./composition-dsl.js').Operation} Operation */
/**
 * What the one read answers for one capability (src/server/workbench/estate-database.js contracts).
 * @typedef {{disposition: 'read', documentDigest: string, rootScenarioId: string, input: {contractId: string, schema: Record<string, unknown>},
 *   output: {contractId: string, schema: Record<string, unknown>}, providerDigest: string | null}
 *   | {disposition: 'not-declared', providerDigest: string | null}} Declared
 * @typedef {{platformCapabilityId: string, configuration: Record<string, unknown>}} PortForm
 * @typedef {{
 *   feature: {intent: string, outcome: string, inquiries: string[], given: string, when: string, then: string},
 *   tooling: boolean,
 *   steps: {names: {request: string, call: string, answer: string}, request: PortForm, call: PortForm, answer: PortForm,
 *     takes: {first: Record<string, unknown>, next: Record<string, unknown>}},
 * }} PromotionForms  policy/workbench compose.promotion
 */

/** A form with its {placeholders} filled by the string values named. @param {string} form @param {Record<string, unknown>} values */
export const fill = (form, values) => form.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(values, k) && typeof values[k] === 'string' ? /** @type {string} */ (values[k]) : m));

/**
 * Every string of a JSON value with its {placeholders} filled; a string that is exactly one placeholder of a JSON value
 * (an expression) becomes that value.
 * @param {unknown} value @param {Record<string, unknown>} values @returns {any}
 */
export function filled(value, values) {
  if (typeof value === 'string') {
    const whole = /^\{(\w+)\}$/.exec(value);
    if (whole && Object.hasOwn(values, whole[1]) && typeof values[whole[1]] !== 'string') return structuredClone(values[whole[1]]);
    return fill(value, values);
  }
  if (Array.isArray(value)) return value.map((v) => filled(v, values));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, filled(v, values)]));
  return value;
}

/**
 * @param {{
 *   candidate: {cards: {id: string, capability: {capabilityId: string, namespaceId: string}, contracts: {role: string, contractId: string}[]}[]},
 *   operations: Operation[], title: string, target: string,
 *   declared: Map<string, Declared>, roles: {inputs: readonly string[], products: readonly string[]}, forms: PromotionForms,
 * }} input
 * @returns {{request: import('../server/workbench/estate-authoring.js').AuthoringRequest} | {notice: 'not-declared' | 'provider-changed' | 'provider-undeclared'}}
 */
export function authoringRequestOf({ candidate, operations, title, target, declared, roles, forms }) {
  const cardOf = new Map(candidate.cards.map((c) => [c.id, c]));
  /** @param {string} id */
  const read = (id) => {
    const r = declared.get(id);
    return r && r.disposition === 'read' ? r : null;
  };
  if (operations.some((o) => !read(o.capabilityId))) return { notice: 'not-declared' };
  const first = operations[0];
  const last = operations[operations.length - 1];
  const head = /** @type {NonNullable<ReturnType<typeof read>>} */ (read(first.capabilityId));
  const tail = /** @type {NonNullable<ReturnType<typeof read>>} */ (read(last.capabilityId));
  /** A card that pinned exactly one contract for a role, and another is declared now. @param {string} card @param {'inputs'|'products'} role @param {string} contractId */
  const repinned = (card, role, contractId) => {
    const pinned = (cardOf.get(card)?.contracts ?? []).filter((k) => roles[role].includes(k.role));
    return pinned.length === 1 && pinned[0].contractId !== contractId;
  };
  if (repinned(first.card, 'inputs', head.input.contractId) || repinned(last.card, 'products', tail.output.contractId)) return { notice: 'provider-changed' };

  /** @type {{providerId: string, definitionDigest: string}[]} */
  const providers = [];
  for (const providerId of new Set(operations.map((o) => o.capabilityId))) {
    const digest = declared.get(providerId)?.providerDigest;
    if (!digest) return { notice: 'provider-undeclared' };
    providers.push({ providerId, definitionDigest: digest });
  }

  const values = { target, intent: title, first: first.capabilityId, last: last.capabilityId, providers: operations.map((o) => o.capabilityId).join(', ') };
  const words = forms.feature;
  const steps = forms.steps;
  return {
    request: {
      capabilityId: target,
      tooling: forms.tooling,
      feature: {
        intent: fill(words.intent, values), outcome: fill(words.outcome, values), inquiries: [...new Set(words.inquiries.map((q) => fill(q, values)))],
        given: fill(words.given, values), when: fill(words.when, values), then: fill(words.then, values),
      },
      contracts: { input: { id: head.input.contractId, schema: head.input.schema }, output: { id: tail.output.contractId, schema: tail.output.schema } },
      providers,
      flow: [
        ...operations.flatMap((o, i) => {
          const step = {
            card: o.card, capability: o.capabilityId, namespace: /** @type {any} */ (cardOf.get(o.card)).capability.namespaceId,
            scenario: /** @type {NonNullable<ReturnType<typeof read>>} */ (read(o.capabilityId)).rootScenarioId,
            takes: i === 0 ? steps.takes.first : steps.takes.next,
          };
          return [
            { op: fill(steps.names.request, step), port: filled(steps.request, step) },
            { op: fill(steps.names.call, step), providerId: o.capabilityId, port: filled(steps.call, step) },
          ];
        }),
        { op: steps.names.answer, port: filled(steps.answer, {}) },
      ],
    },
  };
}
