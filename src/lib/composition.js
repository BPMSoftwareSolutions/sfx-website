// @ts-check
/**
 * A composition's candidate and layout, pure (docs/capability-composer-plan.md 4.1 and 7.1; Ring 0). Everything a
 * check, a proposal and a promotion are held to starts here: the candidate's canonical form and its digest, one edit
 * applied, and the referential integrity the stored contract cannot state (contracts/workbench/compose-defs.schema.json
 * binding: its ends name cards of the same candidate). Also the undo history's steps (CD18), and two of the frame's
 * facts (3.4) as derived from what was answered: a binding as the kept check answered it, and a card's declaration as
 * the catalog answers it now. No policy is imported: every bound is injected (G1).
 *
 * What it never does (4.2): judge whether a binding holds (CC4; nothing here compares two contracts to reach a
 * verdict), order execution (CC8), invent a conversion (CC6), or read the layout for meaning (CC2): the digest covers
 * the candidate's cards and bindings and its basis, never a position.
 *
 * A derived candidate also carries a scenario (docs/compose-orchestration-plan.md 3, 7.2; compose/orchestration-defs):
 * the operations of one source capability in their order, each a step or a call, every call claimed as what a run
 * called. The digest covers the operations' meaning in their order; where the scenario was derived from and which run
 * showed each claim are provenance and stay out (OD8, as a source's read does). Every edit carries the scenario; a card a
 * claim names cannot be removed (card-called); removing the segment clears the scenario (slice 1: one segment, the
 * source capability's operations, moved and removed as one).
 *
 * Every operation returns a new value, or {error} with a code the composer's notices name; nothing is mutated.
 */
import crypto from 'node:crypto';

/** @typedef {{role: string, contractId: string}} Contract */
/** @typedef {{card: string, role: string, contractId: string}} End */
/**
 * @typedef {{
 *   capabilityId: string, namespaceId: string, definitionDigest: string, revision?: string, name?: string,
 *   readAt: string, readBy: string, answerDigest?: string, scenarioCount?: number, variants?: string[],
 * }} CapabilityAsRead
 * @typedef {{id: string, kind: 'capability', capability: CapabilityAsRead, contracts: Contract[]}} Card
 * @typedef {{id: string, from: End, to: End}} Binding
 * @typedef {{assemblyId: string, name?: string, revision: number, digest: string, readBy: string, readAt: string}} Basis
 * @typedef {{capabilityId: string, namespaceId: string, capabilityRevision: string, documentDigest: string, document: Record<string, unknown>, readRunId: string, readAt: string, readBy: string}} Source
 *   An imported declaration (contracts/workbench/compose/promotion-defs source): the complete authority as answered, with its
 *   identity, revision and digests (meaning) and the read that answered it (provenance).
 * @typedef {{runId: string, call: number}} ShownBy
 *   The run and the call (its nested invocation's cursor) that showed a claim: provenance.
 * @typedef {{card: string, capabilityId: string, shownBy: ShownBy}} Claim
 *   A claimed call: the card of the capability the run called from the operation, and the call that showed it.
 * @typedef {{id: string, operationId: string, role: 'step'|'call', port: string, claim?: Claim}} ScenarioOperation
 *   One operation of the scenario, in order: its own id (o1, o2, ...), the source operation's id, a step or a call, its
 *   port's platform, and for a call its claim.
 * @typedef {{runId: string, call: number, capabilityId: string, readAt: string, readBy: string}} DerivedFrom
 *   The run and call the scenario was derived from, the capability that call reached, and whose read of the run's
 *   evidence it was and when: provenance.
 * @typedef {{derivedFrom: DerivedFrom, operations: ScenarioOperation[]}} Scenario
 *   compose/orchestration-defs scenario: one segment, the source capability's operations in their order.
 * @typedef {{revision: number, digest: string, basis?: Basis, source?: Source, scenario?: Scenario, runCapture?: import('./composition-run-capture.js').RunCapture, cards: Card[], bindings: Binding[]}} Candidate
 * @typedef {{revision: number, positions: {card: string, x: number, y: number}[], expanded: string[]}} Layout
 * @typedef {{card: number, binding: number}} Counters
 * @typedef {{inputs: readonly string[], products: readonly string[]}} Roles
 *   Which contract roles are a card's inputs and which its products (policy/workbench compose.roles, CC14). A role in
 *   neither list is a declared contract of the card, not a port (V5).
 * @typedef {{cardsMax: number, bindingsMax: number}} CandidateBounds
 * @typedef {{columns: number, rows: number}} Extent
 * @typedef {{grid: Extent, card: Extent}} LayoutBounds
 *   grid: the canvas's extent in grid units; card: a card's footprint in grid units (policy/workbench compose).
 * @typedef {{error: 'not-found'|'limit-cards'|'limit-bindings'|'no-port'|'same-card'|'duplicate'|'out-of-bounds'|'unchanged'|'empty'|'card-called'}} Refusal
 *   empty: undo or redo with nothing kept to return to. card-called: a claim of the scenario names the card.
 * @typedef {{undo: number[], redo: number[]}} History
 *   The candidate revisions undo and redo return to (CD18), newest last.
 * @typedef {{candidateDigest: string, candidateRevision: number, answer: {candidateDigest?: string, bindings: {id: string, holds: boolean}[]}}} KeptCheck
 *   The members of a kept check (compose-defs check) the frame reads: the digest it judged, the digest its answer names,
 *   and each binding's holds.
 * @typedef {'not-published'|'unchecked'|'unavailable'} Unjudged
 *   What a binding no usable kept check judged is (3.4, 6.4): not published while no check of a candidate is published to
 *   this consumer (U31, today: "today every binding says so", 6.3 screen 7); once the check read is published, its caller
 *   says what that read makes it: unchecked when the estate has not judged the candidate as it stands, unavailable when
 *   the check could not be read just now.
 * @typedef {{state: 'checked', holds: boolean} | {state: 'stale', was: {holds: boolean, revision: number}} | {state: Unjudged}} BindingFact
 *   The frame's first fact (3.4): checked for the candidate as it stands, with the estate's own holds; stale, with what
 *   it was and for which revision; or unjudged.
 * @typedef {{card: string, x: number, y: number}[]} Positions
 * @typedef {{state: 'current'} | {state: 'newer', digest: string} | {state: 'gone'} | {state: 'unreadable'}} DeclarationFact
 *   The frame's second fact (3.4): the digest a card pins against the digest the catalog answers now.
 */

/** @param {{id: string}} a @param {{id: string}} b */
const byId = (a, b) => (num(a.id) - num(b.id)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** The number in a minted id (c12 -> 12). @param {string} id */
const num = (id) => Number(id.slice(1)) || 0;

/**
 * JSON with every object's keys in code-point order, arrays as given: one text per value.
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const obj = /** @type {Record<string, unknown>} */ (value);
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * The candidate's meaning, canonical (CC2): each card by id with its capability's identity (id, namespace, the pinned
 * definition digest) and its contracts as answered; each binding by id with its two ends; the basis when derived. Who
 * read a declaration, when, and the words it carried are provenance, not meaning, so they are left out: two people
 * placing the same capability revisions and bindings make the same candidate. Nothing of the layout is here.
 * @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'|'runCapture'>} candidate
 */
export function canonicalCandidate(candidate) {
  return canonicalJson({
    ...(candidate.basis ? { basis: { assemblyId: candidate.basis.assemblyId, revision: candidate.basis.revision, digest: candidate.basis.digest } } : {}),
    // An imported declaration is meaning, whole (its identity, revision, digests and every member of its document); the
    // read that answered it is provenance, as a card's is.
    ...(candidate.source ? { source: sourceMeaning(candidate.source) } : {}),
    // A scenario's operations are meaning, in their order (CC8: never sorted); where it was derived from and which run
    // showed each claim are provenance (OD8).
    ...(candidate.scenario ? { scenario: scenarioMeaning(candidate.scenario) } : {}),
    ...(candidate.runCapture ? { runCapture: runCaptureMeaning(candidate.runCapture) } : {}),
    cards: [...candidate.cards].sort(byId).map((c) => ({
      id: c.id,
      kind: c.kind,
      capability: { capabilityId: c.capability.capabilityId, namespaceId: c.capability.namespaceId, definitionDigest: c.capability.definitionDigest },
      contracts: c.contracts.map((k) => ({ role: k.role, contractId: k.contractId })),
    })),
    bindings: [...candidate.bindings].sort(byId).map((b) => ({ id: b.id, from: b.from, to: b.to })),
  });
}

/** An imported source's meaning: what a promotion is made from. @param {Source} source */
export const sourceMeaning = (source) => ({ capabilityId: source.capabilityId, namespaceId: source.namespaceId, capabilityRevision: source.capabilityRevision, documentDigest: source.documentDigest, document: source.document });

/**
 * A scenario's meaning: its operations in their order, each with its id, the source operation, its role, its port and,
 * for a call, the card and capability it claims. derivedFrom and each claim's shownBy are provenance, left out.
 * @param {Scenario} scenario
 */
export const scenarioMeaning = (scenario) => ({
  operations: scenario.operations.map((o) => ({ id: o.id, operationId: o.operationId, role: o.role, port: o.port, ...(o.claim ? { claim: { card: o.claim.card, capabilityId: o.claim.capabilityId } } : {}) })),
});

/** The captured structure is meaning. Reader identity, wall-clock times and return times are provenance.
 * @param {import('./composition-run-capture.js').RunCapture} capture */
function runCaptureMeaning(capture) {
  const {run}=capture;
  const execution = (/** @type {import('./run-calls.js').Execution} */ e) => ({...e,returned:e.returned?{...e.returned,at:undefined}:undefined});
  return {root:execution(run.root),executions:run.executions.map(execution),calls:run.calls.map(c=>({...c,at:undefined,returned:c.returned?{...c.returned,at:undefined}:undefined})),graphs:capture.graphs,flow:capture.flow,bindingState:capture.bindingState};
}

/** The SHA-256 of a candidate's canonical form, as sha256:<hex>. @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'|'runCapture'>} candidate */
export function candidateDigest(candidate) {
  return `sha256:${crypto.createHash('sha256').update(canonicalCandidate(candidate), 'utf8').digest('hex')}`;
}

/**
 * The candidate at its next revision: the same meaning, re-digested. Every change of meaning goes through this, so no
 * candidate is ever stored with a digest of another.
 * @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'|'runCapture'>} next @param {number} revision
 * @returns {Candidate}
 */
export function revised(next, revision) {
  const candidate = {
    revision,
    digest: '',
    ...(next.basis ? { basis: next.basis } : {}),
    ...(next.source ? { source: next.source } : {}),
    ...(next.scenario ? { scenario: next.scenario } : {}),
    ...(next.runCapture ? { runCapture: next.runCapture } : {}),
    cards: next.cards,
    bindings: next.bindings,
  };
  candidate.digest = candidateDigest(candidate);
  return candidate;
}

/** What every edit carries over unchanged. @param {Pick<Candidate, 'basis'|'source'|'scenario'|'runCapture'>} c */
const carried = (c) => ({ basis: c.basis, source: c.source, scenario: c.scenario, runCapture: c.runCapture });

/** The cards the scenario's claims name. @param {Pick<Candidate, 'scenario'>} candidate @returns {Set<string>} */
export const claimedCards = (candidate) => new Set((candidate.scenario?.operations ?? []).flatMap((o) => (o.claim ? [o.claim.card] : [])));

/** An empty candidate, at revision 0 (an empty composition is a composition: 4.3). @returns {Candidate} */
export const emptyCandidate = () => revised({ cards: [], bindings: [] }, 0);

/** An empty layout, at revision 0. @returns {Layout} */
export const emptyLayout = () => ({ revision: 0, positions: [], expanded: [] });

/** The ids a composition mints next. @param {Counters} counters */
export const nextIds = (counters) => ({ card: `c${counters.card + 1}`, binding: `b${counters.binding + 1}` });

/**
 * A card's ports: its contracts whose role policy names an input or a product, in declared order.
 * @param {Card} card @param {Roles} roles
 */
export function portsOf(card, roles) {
  return {
    inputs: card.contracts.filter((k) => roles.inputs.includes(k.role)),
    products: card.contracts.filter((k) => roles.products.includes(k.role)),
  };
}

/** @param {End} a @param {End} b */
const sameEnd = (a, b) => a.card === b.card && a.role === b.role && a.contractId === b.contractId;

/** Whether a card declares this end as a port of the given kind. @param {Card | undefined} card @param {End} end @param {readonly string[]} roles */
const declares = (card, end, roles) => !!card && roles.includes(end.role) && card.contracts.some((k) => k.role === end.role && k.contractId === end.contractId);

/**
 * What the stored contract cannot state, as problems (empty when whole): every binding's ends name cards of the
 * candidate and ports those cards declare; every claim of the scenario names a card of the candidate, holding the
 * capability it claims; the scenario's segment is the imported source's own operations, each once; every position and
 * expanded card names a card of the candidate. The service refuses to write a composition with any (Ring 0 structure).
 * @param {Candidate} candidate @param {Layout} layout @param {Roles} roles
 * @returns {string[]}
 */
export function integrityProblems(candidate, layout, roles) {
  const cards = new Map(candidate.cards.map((c) => [c.id, c]));
  /** @type {string[]} */
  const problems = [];
  for (const b of candidate.bindings) {
    if (!declares(cards.get(b.from.card), b.from, roles.products)) problems.push(`binding ${b.id}: its product is no port of ${b.from.card}`);
    if (!declares(cards.get(b.to.card), b.to, roles.inputs)) problems.push(`binding ${b.id}: its input is no port of ${b.to.card}`);
  }
  const scenario = candidate.scenario;
  if (scenario) {
    if (scenario.derivedFrom.capabilityId !== candidate.source?.capabilityId) problems.push(`scenario: derived from ${scenario.derivedFrom.capabilityId}, which is not the imported source`);
    const seen = new Set();
    for (const o of scenario.operations) {
      if (seen.has(o.operationId)) problems.push(`scenario: ${o.id} repeats the operation ${o.operationId}`);
      seen.add(o.operationId);
      if (!o.claim) continue;
      const card = cards.get(o.claim.card);
      if (!card) problems.push(`scenario: ${o.id} claims ${o.claim.card}, which is not on the canvas`);
      else if (card.capability.capabilityId !== o.claim.capabilityId) problems.push(`scenario: ${o.id} claims ${o.claim.capabilityId} on ${o.claim.card}, which holds another capability`);
    }
  }
  for (const p of layout.positions) if (!cards.has(p.card)) problems.push(`layout: a position for ${p.card}, which is not on the canvas`);
  for (const id of layout.expanded) if (!cards.has(id)) problems.push(`layout: ${id} expanded, which is not on the canvas`);
  return problems;
}

// ------------------------------------------------------------------ meaning (a new candidate revision each)

/**
 * Place a card: a capability as the person's reads resolved it (CC3), with the id the composition minted.
 * @param {Candidate} candidate @param {Card} card @param {CandidateBounds} bounds
 * @returns {Candidate | Refusal}
 */
export function place(candidate, card, bounds) {
  if (candidate.cards.length >= bounds.cardsMax) return { error: 'limit-cards' };
  if (candidate.cards.some((c) => c.id === card.id)) return { error: 'duplicate' };
  return revised({ ...carried(candidate), cards: [...candidate.cards, card], bindings: candidate.bindings }, candidate.revision + 1);
}

/**
 * Bind one product of one card to one input of another (CC4): a claim, nothing more. Refused when either end is not a
 * port its card declares, when both ends are on one card, or when the same two ends are already bound.
 * @param {Candidate} candidate @param {Binding} binding @param {Roles} roles @param {CandidateBounds} bounds
 * @returns {Candidate | Refusal}
 */
export function bind(candidate, binding, roles, bounds) {
  if (candidate.bindings.length >= bounds.bindingsMax) return { error: 'limit-bindings' };
  const cards = new Map(candidate.cards.map((c) => [c.id, c]));
  if (!cards.has(binding.from.card) || !cards.has(binding.to.card)) return { error: 'not-found' };
  if (binding.from.card === binding.to.card) return { error: 'same-card' };
  if (!declares(cards.get(binding.from.card), binding.from, roles.products) || !declares(cards.get(binding.to.card), binding.to, roles.inputs)) return { error: 'no-port' };
  if (candidate.bindings.some((b) => b.id === binding.id || (sameEnd(b.from, binding.from) && sameEnd(b.to, binding.to)))) return { error: 'duplicate' };
  return revised({ ...carried(candidate), cards: candidate.cards, bindings: [...candidate.bindings, binding] }, candidate.revision + 1);
}

/**
 * Remove one binding.
 * @param {Candidate} candidate @param {string} bindingId
 * @returns {Candidate | Refusal}
 */
export function unbind(candidate, bindingId) {
  if (!candidate.bindings.some((b) => b.id === bindingId)) return { error: 'not-found' };
  return revised({ ...carried(candidate), cards: candidate.cards, bindings: candidate.bindings.filter((b) => b.id !== bindingId) }, candidate.revision + 1);
}

/**
 * Remove a card and every binding that names it. Only the person's post removes a card (CC13). Refused (card-called)
 * while a claim of the scenario names it: a claimed call keeps its card until its segment is removed.
 * @param {Candidate} candidate @param {string} cardId
 * @returns {Candidate | Refusal}
 */
export function remove(candidate, cardId) {
  if (!candidate.cards.some((c) => c.id === cardId)) return { error: 'not-found' };
  if (claimedCards(candidate).has(cardId)) return { error: 'card-called' };
  return revised(
    {
      ...carried(candidate),
      cards: candidate.cards.filter((c) => c.id !== cardId),
      bindings: candidate.bindings.filter((b) => b.from.card !== cardId && b.to.card !== cardId),
    },
    candidate.revision + 1
  );
}

/**
 * Remove the scenario's segment (slice 1: its one segment, the source capability's operations, removed as one): the
 * scenario is cleared; the cards its claims named stay on the canvas, and so does the imported source. Refused
 * (not-found) when the candidate carries no scenario.
 * @param {Candidate} candidate
 * @returns {Candidate | Refusal}
 */
export function removeSegment(candidate) {
  if (!candidate.scenario) return { error: 'not-found' };
  return revised({ basis: candidate.basis, source: candidate.source, cards: candidate.cards, bindings: candidate.bindings }, candidate.revision + 1);
}

/**
 * Take a newer revision of a card's capability (X6): the card keeps its id; its capability and contracts become the
 * newly read ones. A binding whose end the new revision no longer declares cannot stand, so it is removed, and the
 * caller says how many were (dropped). Nothing else changes.
 * @param {Candidate} candidate @param {Card} card the card as newly resolved, with the same id @param {Roles} roles
 * @returns {{candidate: Candidate, dropped: string[]} | Refusal}
 */
export function repin(candidate, card, roles) {
  const old = candidate.cards.find((c) => c.id === card.id);
  if (!old) return { error: 'not-found' };
  if (old.capability.definitionDigest === card.capability.definitionDigest && old.capability.capabilityId === card.capability.capabilityId) return { error: 'unchanged' };
  const cards = candidate.cards.map((c) => (c.id === card.id ? card : c));
  const byCard = new Map(cards.map((c) => [c.id, c]));
  const kept = candidate.bindings.filter((b) => declares(byCard.get(b.from.card), b.from, roles.products) && declares(byCard.get(b.to.card), b.to, roles.inputs));
  const dropped = candidate.bindings.filter((b) => !kept.includes(b)).map((b) => b.id);
  return { candidate: revised({ ...carried(candidate), cards, bindings: kept }, candidate.revision + 1), dropped };
}

/**
 * A kept candidate as the next revision (undo, redo, restore): the same meaning, a new revision number. A finished
 * revision is never rewritten.
 * @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'>} kept @param {number} revision
 */
export const restored = (kept, revision) => revised({ ...carried(kept), cards: kept.cards, bindings: kept.bindings }, revision);

// ------------------------------------------------------------------ the undo history (CD18)

/**
 * One step of undo or redo: the kept revision the newest entry of its stack names, and the history after the step.
 * Undo pops the undo stack and pushes the current revision onto redo; redo the reverse. An entry whose revision is no
 * longer kept (pruned past the revisions kept) is dropped, from both stacks. Refused (empty) when nothing kept is left
 * to return to.
 * @param {History} history @param {'undo'|'redo'} step @param {number} current the candidate's revision now
 * @param {(revision: number) => boolean} kept whether a revision is still kept @param {number} max the steps kept (policy)
 * @returns {{to: number, history: History} | Refusal}
 */
export function historyStep(history, step, current, kept, max) {
  const from = (step === 'undo' ? history.undo : history.redo).filter(kept);
  const to = from.pop();
  if (to === undefined) return { error: 'empty' };
  const other = [...(step === 'undo' ? history.redo : history.undo).filter(kept), current].slice(-max);
  return { to, history: step === 'undo' ? { undo: from, redo: other } : { undo: other, redo: from } };
}

/**
 * The history after restoring a kept revision from the trail: the current revision onto the undo stack, redo cleared,
 * as after any edit.
 * @param {History} history @param {number} current @param {(revision: number) => boolean} kept @param {number} max
 * @returns {History}
 */
export const historyRestored = (history, current, kept, max) => ({ undo: [...history.undo.filter(kept), current].slice(-max), redo: [] });

// ------------------------------------------------------------------ the frame's facts (3.4), from what was answered

/**
 * The kept check, when its answer may be used (H4): an answer about another candidate than the digest the check says it
 * judged is never used, in part or whole. Undefined when none is kept, or when its answer may not be used.
 * @template {KeptCheck} T
 * @param {T | null | undefined} check
 * @returns {T | undefined}
 */
export const usableCheck = (check) => (check && check.answer && check.answer.candidateDigest === check.candidateDigest ? check : undefined);

/**
 * Each binding as the last kept check answered it (CC4, CC5), the one implementation every screen draws the frame's first
 * fact from (3.4: it looks the same on every screen): checked, with the estate's own holds, when a usable check judged
 * the candidate as it stands; stale, with what it was, when it judged another digest; otherwise unjudged (no usable
 * check is kept, or it did not judge this binding), which is not published until the caller says otherwise (Unjudged).
 * It reads the estate's answer only: nothing here compares two contracts.
 * @param {Pick<Candidate, 'digest'|'bindings'>} candidate @param {KeptCheck | null | undefined} check
 * @param {Unjudged} [unjudged]
 * @returns {Map<string, BindingFact>}
 */
export function bindingFacts(candidate, check, unjudged = 'not-published') {
  const kept = usableCheck(check);
  const judged = new Map((kept?.answer.bindings ?? []).map((b) => [b.id, b.holds === true]));
  return new Map(
    candidate.bindings.map((b) => {
      const holds = judged.get(b.id);
      /** @type {BindingFact} */
      const fact = !kept || holds === undefined ? { state: unjudged } : kept.candidateDigest === candidate.digest ? { state: 'checked', holds } : { state: 'stale', was: { holds, revision: kept.candidateRevision } };
      return [b.id, fact];
    })
  );
}

/**
 * How many cards sit elsewhere than when the last check was read (6.7: "how many cards have moved under it"): the cards
 * placed both then and now whose position differs. Layout only (CC2): a move never touches the candidate, so the check
 * still stands for it.
 * @param {{positions: Positions}} layout the layout now @param {{positions: Positions}} then the layout as it was when the check was read
 */
export function movedSince(layout, then) {
  const at = new Map(then.positions.map((p) => [p.card, p]));
  return layout.positions.filter((p) => {
    const was = at.get(p.card);
    return !!was && (was.x !== p.x || was.y !== p.y);
  }).length;
}

/** A definition digest as a card pins it (compose-defs definitionDigest). */
const DEFINITION_DIGEST = /^sha256:[0-9a-f]{64}$/;

/**
 * A card's declaration as the catalog answers it now (X6: one capability against itself over time): current when the
 * catalog's row carries the digest the card pins, newer (with the digest) when it carries another, gone when the catalog
 * lists no row for it, unreadable when its row carries no digest to compare. The caller says unreadable when the catalog
 * itself could not be read. No answer removes a card (CC13).
 * @param {string} pinned the card's definition digest @param {Record<string, unknown> | undefined} row the catalog's row, if listed
 * @returns {DeclarationFact}
 */
export function declarationFact(pinned, row) {
  if (!row) return { state: 'gone' };
  const digest = row.definitionDigest;
  if (typeof digest !== 'string' || !DEFINITION_DIGEST.test(digest)) return { state: 'unreadable' };
  return digest === pinned ? { state: 'current' } : { state: 'newer', digest };
}

// ------------------------------------------------------------------ layout (the layout's own revision, CC2)

/** @param {number} x @param {number} y @param {LayoutBounds} bounds */
const inside = (x, y, bounds) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x + bounds.card.columns <= bounds.grid.columns && y + bounds.card.rows <= bounds.grid.rows;

/**
 * Put a card at a position on the grid (move, or place's first position). The candidate is untouched.
 * @param {Layout} layout @param {string} cardId @param {number} x @param {number} y @param {LayoutBounds} bounds
 * @returns {Layout | Refusal}
 */
export function moveTo(layout, cardId, x, y, bounds) {
  if (!inside(x, y, bounds)) return { error: 'out-of-bounds' };
  const at = layout.positions.find((p) => p.card === cardId);
  if (at && at.x === x && at.y === y) return { error: 'unchanged' };
  const positions = at ? layout.positions.map((p) => (p.card === cardId ? { card: cardId, x, y } : p)) : [...layout.positions, { card: cardId, x, y }];
  return { revision: layout.revision + 1, positions, expanded: layout.expanded };
}

/**
 * Expand or collapse a card in place (3.5).
 * @param {Layout} layout @param {string} cardId @param {boolean} expanded
 * @returns {Layout | Refusal}
 */
export function setExpanded(layout, cardId, expanded) {
  const is = layout.expanded.includes(cardId);
  if (is === expanded) return { error: 'unchanged' };
  return { revision: layout.revision + 1, positions: layout.positions, expanded: expanded ? [...layout.expanded, cardId] : layout.expanded.filter((id) => id !== cardId) };
}

/**
 * The layout after cards left the candidate: their positions and expansions go with them. Not a layout edit of its
 * own (no new revision when nothing changes).
 * @param {Layout} layout @param {Candidate} candidate
 * @returns {Layout}
 */
export function pruned(layout, candidate) {
  const ids = new Set(candidate.cards.map((c) => c.id));
  const positions = layout.positions.filter((p) => ids.has(p.card));
  const expanded = layout.expanded.filter((id) => ids.has(id));
  if (positions.length === layout.positions.length && expanded.length === layout.expanded.length) return layout;
  return { revision: layout.revision + 1, positions, expanded };
}

/**
 * Whether a refusal came back.
 * @template T
 * @param {T | Refusal} r
 * @returns {r is Refusal}
 */
export const refused = (r) => typeof r === 'object' && r !== null && 'error' in r && Object.keys(r).length === 1;
