// @ts-check
/**
 * ARCHITECTURE VIOLATION, recorded 2026-11-16 (docs/composition-by-reference.md, rule CE1; AGENTS.md rule 13). The
 * scenario derived here is a segment of operations copied over an imported declaration, promoted by clone. The model's
 * form is the composed call: an operation that binds an existing capability as its provider. Kept as built until the
 * correction: do not extend the segment form.
 *
 * Deriving a composition from a run, and comparing its claims with another run (docs/compose-orchestration-plan.md 3,
 * 6 and 7.2; Ring 0). Pure: the caller reads the run's evidence (./run-calls.js) and resolves each called capability
 * into a card from the person's own catalog and details reads (CC3); nothing here reads, resolves or admits. No policy
 * is imported: every bound is injected (G1).
 *
 *   calleesOf        what deriving from one call needs resolved: the capability that call reached (the segment's
 *                    source) and, in first-claim order, each capability its operations called; or why it cannot be
 *                    derived (not-found: no such call; no-graph: the run kept no graph of it; calls-differ: one
 *                    operation called two capabilities, so no single claim is what the run called)
 *   deriveScenario   the scenario (compose/orchestration-defs): the capability's operations in its graph's order (one
 *                    segment), each a step or a call, every call claimed as what the run called, naming the card the
 *                    caller placed for that capability; derivedFrom and each shownBy are provenance
 *   applyDerivation  the candidate's next revision: the derived cards placed, the imported source and the scenario
 *                    carried (one revision, intent derive)
 *   compareClaims    each claim beside what another run's execution of the capability called at the operation of the
 *                    same local name (a promoted capability's operation ids are identity-mapped): equal, differs (with
 *                    what it called) or missing; and the calls that run made at operations no claim names
 *
 * What it never does: write a step (a step enters only inside the copied segment, CC6), choose between two capabilities
 * an operation called (calls-differ), order anything but as the graph does (CC8), or judge whether a claim will hold:
 * the promoted capability's own run verifies it (OD9).
 */
import { revised } from './composition.js';
import { executionOf, localName } from './run-calls.js';

/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Card} Card */
/** @typedef {import('./composition.js').Source} Source */
/** @typedef {import('./composition.js').Scenario} Scenario */
/** @typedef {import('./composition.js').ScenarioOperation} ScenarioOperation */
/** @typedef {import('./composition.js').CandidateBounds} CandidateBounds */
/** @typedef {import('./run-calls.js').RunCalls} RunCalls */
/** @typedef {import('./run-calls.js').Execution} Execution */
/** @typedef {import('./run-calls.js').Call} Call */
/**
 * @typedef {{error: 'not-found'|'no-graph'|'calls-differ'|'limit-operations'}} DeriveRefusal
 * @typedef {{capabilityId: string, namespaceId?: string}} Callee
 * @typedef {{execution: Execution, callees: Callee[]}} Derivable
 * @typedef {'equal'|'differs'|'missing'} ClaimState
 * @typedef {{
 *   id: string, operationId: string, local: string, claimed: string, state: ClaimState,
 *   called?: {capabilityId: string, call: number},
 * }} ClaimComparison
 * @typedef {{
 *   execution: {key: string, capabilityId: string}, claims: ClaimComparison[],
 *   counts: {equal: number, differs: number, missing: number},
 *   unclaimed: {local?: string, capabilityId: string, call: number}[],
 * }} Comparison
 *   unclaimed: a call made at an operation no claim names (local: that operation's local name, when the call names its
 *   invoking cell).
 */

/** The calls an execution made, by cursor. @param {RunCalls} run @param {Execution} execution @returns {Call[]} */
const callsOf = (run, execution) => run.calls.filter((c) => execution.calls.includes(c.cursor));

/**
 * What deriving from the call at `call` needs resolved, or why it cannot be derived.
 * @param {RunCalls} run @param {number} call
 * @returns {Derivable | DeriveRefusal}
 */
export function calleesOf(run, call) {
  const execution = executionOf(run, call);
  if (!execution || execution.call === null) return { error: 'not-found' };
  if (!execution.graph || execution.operations.length === 0) return { error: 'no-graph' };
  const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
  /** @type {Callee[]} */
  const callees = [];
  for (const op of execution.operations) {
    if (op.role !== 'call') continue;
    const reached = op.calls.map((cursor) => /** @type {Call} */ (byCursor.get(cursor)));
    if (new Set(reached.map((c) => c.capabilityId)).size > 1) return { error: 'calls-differ' };
    const first = reached[0];
    if (!callees.some((x) => x.capabilityId === first.capabilityId)) callees.push({ capabilityId: first.capabilityId, ...(first.namespaceId ? { namespaceId: first.namespaceId } : {}) });
  }
  return { execution, callees };
}

/**
 * The scenario derived from the call at `call`: the operations of the capability it reached, in its graph's order,
 * keyed o1, o2, ...; a call claims the card the caller placed for the capability it reached (cardOf), shown by its
 * first call. Refused as calleesOf refuses, not-found when a called capability has no card, and limit-operations past
 * operationsMax.
 * @param {RunCalls} run
 * @param {{runId: string, call: number, readAt: string, readBy: string}} from the run read, and whose read it was and when
 * @param {ReadonlyMap<string, string>} cardOf each called capability's card id
 * @param {number} operationsMax
 * @returns {{scenario: Scenario} | DeriveRefusal}
 */
export function deriveScenario(run, from, cardOf, operationsMax) {
  const derivable = calleesOf(run, from.call);
  if ('error' in derivable) return derivable;
  const { execution } = derivable;
  if (execution.operations.length > operationsMax) return { error: 'limit-operations' };
  const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
  /** @type {ScenarioOperation[]} */
  const operations = [];
  for (const [i, op] of execution.operations.entries()) {
    const base = { id: `o${i + 1}`, operationId: op.operationId, port: op.port };
    if (op.role === 'step') {
      operations.push({ ...base, role: 'step' });
      continue;
    }
    const first = /** @type {Call} */ (byCursor.get(op.calls[0]));
    const card = cardOf.get(first.capabilityId);
    if (!card) return { error: 'not-found' };
    operations.push({ ...base, role: 'call', claim: { card, capabilityId: first.capabilityId, shownBy: { runId: from.runId, call: first.cursor } } });
  }
  return {
    scenario: {
      derivedFrom: { runId: from.runId, call: from.call, capabilityId: execution.capabilityId, readAt: from.readAt, readBy: from.readBy },
      operations,
    },
  };
}

/**
 * The candidate's next revision with a derivation applied: each card placed (in order; a card already on the canvas
 * is not placed twice), the imported source and the scenario carried. Refused limit-cards past the bound and duplicate
 * when a new card's id is taken.
 * @param {Candidate} candidate @param {{source: Source, cards: Card[], scenario: Scenario}} derivation @param {CandidateBounds} bounds
 * @returns {Candidate | {error: 'limit-cards'|'duplicate'}}
 */
export function applyDerivation(candidate, derivation, bounds) {
  const ids = new Set(candidate.cards.map((c) => c.id));
  if (derivation.cards.some((c) => ids.has(c.id)) || new Set(derivation.cards.map((c) => c.id)).size !== derivation.cards.length) return { error: 'duplicate' };
  const cards = [...candidate.cards, ...derivation.cards];
  if (cards.length > bounds.cardsMax) return { error: 'limit-cards' };
  return revised({ basis: candidate.basis, source: derivation.source, scenario: derivation.scenario, cards, bindings: candidate.bindings }, candidate.revision + 1);
}

/**
 * Each claim of the scenario beside what an execution of another run called at the operation of the same local name:
 * equal when every call made there reached the claimed capability; differs when one reached another (the first such
 * is named); missing when none was made there. Calls made at operations no claim names are listed as unclaimed, in
 * cursor order.
 * @param {Scenario} scenario @param {RunCalls} run @param {Execution} execution
 * @returns {Comparison}
 */
export function compareClaims(scenario, run, execution) {
  const made = callsOf(run, execution).map((c) => ({ call: c, local: c.operationId ? localName(c.operationId, execution.capabilityId) : undefined }));
  const own = scenario.derivedFrom.capabilityId;
  /** @type {ClaimComparison[]} */
  const claims = [];
  const claimed = new Set();
  for (const op of scenario.operations) {
    if (!op.claim) continue;
    const local = localName(op.operationId, own);
    claimed.add(local);
    const there = made.filter((m) => m.local === local).map((m) => m.call);
    const other = there.find((c) => c.capabilityId !== op.claim?.capabilityId);
    const base = { id: op.id, operationId: op.operationId, local, claimed: op.claim.capabilityId };
    if (there.length === 0) claims.push({ ...base, state: 'missing' });
    else if (other) claims.push({ ...base, state: 'differs', called: { capabilityId: other.capabilityId, call: other.cursor } });
    else claims.push({ ...base, state: 'equal', called: { capabilityId: there[0].capabilityId, call: there[0].cursor } });
  }
  const count = (/** @type {ClaimState} */ s) => claims.filter((c) => c.state === s).length;
  return {
    execution: { key: execution.key, capabilityId: execution.capabilityId },
    claims,
    counts: { equal: count('equal'), differs: count('differs'), missing: count('missing') },
    unclaimed: made.filter((m) => m.local === undefined || !claimed.has(m.local)).map((m) => ({ ...(m.local !== undefined ? { local: m.local } : {}), capabilityId: m.call.capabilityId, call: m.call.cursor })),
  };
}
