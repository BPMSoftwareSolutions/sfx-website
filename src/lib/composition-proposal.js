// @ts-check
/**
 * A proposal for a composition, pure (docs/capability-composer-plan.md CC9, CC2, CC3; screens 22 to 24, 26; Ring 0):
 * what contracts/workbench/composition-proposal.schema.json cannot state, checked against the candidate it was made for;
 * where each card its meaning part places is drawn and first put; and each part applied, layout apart from meaning. No
 * policy is imported: every bound is injected (G1).
 *
 * What it never does: judge whether a binding holds (CC4), resolve a capability (CC3: the caller resolves each placed
 * capability from the person's own catalog and details reads, and hands the cards in), or apply anything on its own
 * (CC9: the caller applies a part only on the person's post, and only for the candidate as it stands).
 *
 *   proposalProblems  the references the contract cannot state, as {pointer, member} (empty when whole)
 *   placesOf          where each placed card goes: the layout part's move for it, else the first free spot
 *   applyLayout       the layout part: each move of a card the candidate holds (a card the meaning part places takes
 *                     its move when that part is applied); one layout revision
 *   applyMeaning      the meaning part, as one candidate revision: every place, then every unbind, then every bind, with
 *                     the ids the composition mints; the placed cards' first positions; the ids minted for each of the
 *                     proposal's own
 *
 * Every function returns a new value, or {error} with the code the composer's notices name, and for the meaning part the
 * operation that was refused; nothing is mutated.
 */
import { bind, moveTo, nextIds, place, refused, revised, unbind } from './composition.js';
import { freeSpot } from './canvas-layout.js';

/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Layout} Layout */
/** @typedef {import('./composition.js').Card} Card */
/** @typedef {import('./composition.js').End} End */
/** @typedef {import('./composition.js').Counters} Counters */
/** @typedef {import('./composition.js').Roles} Roles */
/** @typedef {import('./composition.js').CandidateBounds} CandidateBounds */
/** @typedef {import('./composition.js').LayoutBounds} LayoutBounds */
/** @typedef {import('./composition.js').Refusal} Refusal */
/** @typedef {{op: 'move', card: string, x: number, y: number}} Move */
/** @typedef {{op: 'place', card: string, capabilityId: string, namespaceId: string}} Place */
/** @typedef {{op: 'bind', binding: string, from: End, to: End}} Bind */
/** @typedef {{op: 'unbind', binding: string}} Unbind */
/** @typedef {Place | Bind | Unbind} MeaningOp */
/**
 * @typedef {{contractId: string, candidateDigest: string, author?: string, summary: string, layout: Move[], meaning: MeaningOp[]}} Proposal
 *   As contracts/workbench/composition-proposal.schema.json v1 admits it.
 * @typedef {{pointer: string, member: string}} Problem
 *   A reference the contract cannot state: the JSON pointer of the member in the proposal, and the id it names.
 * @typedef {{cards: Record<string, string>, bindings: Record<string, string>}} Minted
 *   The ids the composition minted for the proposal's own: its card id to the composition's, its binding id likewise.
 */

/** @param {number} x @param {number} y @param {LayoutBounds} bounds */
const inside = (x, y, bounds) => x >= 0 && y >= 0 && x + bounds.card.columns <= bounds.grid.columns && y + bounds.card.rows <= bounds.grid.rows;

/**
 * What the contract cannot state, against the candidate (empty when whole): a place names a card the candidate does not
 * hold, and no other place names it; a bind names a binding the candidate does not hold, once, and each end a card the
 * candidate holds or the meaning part places; an unbind names a binding the candidate holds, once; a move names a card
 * the candidate holds or the meaning part places, at a position inside the canvas. Read only for the candidate the
 * proposal was made for: one for an earlier revision is shown as what it was and never applied (6.4).
 * @param {Proposal} proposal @param {Pick<Candidate, 'cards'|'bindings'>} candidate @param {LayoutBounds} bounds
 * @returns {Problem[]}
 */
export function proposalProblems(proposal, candidate, bounds) {
  const cards = new Set(candidate.cards.map((c) => c.id));
  const bindings = new Set(candidate.bindings.map((b) => b.id));
  const placed = new Set(proposal.meaning.filter((m) => m.op === 'place').map((m) => m.card));
  /** @type {Problem[]} */
  const problems = [];
  const onCanvas = (/** @type {string} */ id) => cards.has(id) || placed.has(id);
  const seenPlace = new Set();
  const seenBind = new Set();
  const seenUnbind = new Set();
  proposal.meaning.forEach((m, i) => {
    const at = `/meaning/${i}`;
    if (m.op === 'place') {
      if (cards.has(m.card) || seenPlace.has(m.card)) problems.push({ pointer: `${at}/card`, member: m.card });
      seenPlace.add(m.card);
    } else if (m.op === 'bind') {
      if (bindings.has(m.binding) || seenBind.has(m.binding)) problems.push({ pointer: `${at}/binding`, member: m.binding });
      seenBind.add(m.binding);
      if (!onCanvas(m.from.card)) problems.push({ pointer: `${at}/from/card`, member: m.from.card });
      if (!onCanvas(m.to.card)) problems.push({ pointer: `${at}/to/card`, member: m.to.card });
    } else {
      if (!bindings.has(m.binding) || seenUnbind.has(m.binding)) problems.push({ pointer: `${at}/binding`, member: m.binding });
      seenUnbind.add(m.binding);
    }
  });
  proposal.layout.forEach((m, i) => {
    if (!onCanvas(m.card)) problems.push({ pointer: `/layout/${i}/card`, member: m.card });
    else if (!inside(m.x, m.y, bounds)) problems.push({ pointer: `/layout/${i}/x`, member: m.card });
  });
  return problems;
}

/**
 * Where each card the meaning part places is drawn as a proposal and first put when that part is applied: the layout
 * part's move for it when it has one, else the first free spot (src/lib/canvas-layout.js freeSpot) among the cards the
 * layout holds, as the layout part would move them, and the cards placed before it. A card with no room left on the
 * canvas is absent from the answer.
 * @param {Proposal} proposal @param {Layout} layout @param {LayoutBounds} bounds
 * @returns {Map<string, {x: number, y: number}>}
 */
export function placesOf(proposal, layout, bounds) {
  const moved = new Map(proposal.layout.map((m) => [m.card, { x: m.x, y: m.y }]));
  /** @type {{card: string, x: number, y: number}[]} */
  const taken = layout.positions.map((p) => ({ card: p.card, ...(moved.get(p.card) ?? { x: p.x, y: p.y }) }));
  /** @type {Map<string, {x: number, y: number}>} */
  const places = new Map();
  for (const m of proposal.meaning) {
    if (m.op !== 'place') continue;
    const at = moved.get(m.card) ?? freeSpot({ revision: 0, positions: taken, expanded: [] }, bounds);
    if (!at) continue;
    places.set(m.card, at);
    taken.push({ card: m.card, ...at });
  }
  return places;
}

/**
 * The layout part applied (CC2): each move of a card the candidate holds, as one layout revision. A move of a card the
 * meaning part places waits for that part (applyMeaning puts the card there). Refused out-of-bounds when a move leaves
 * the canvas, unchanged when every card already sits where the part puts it.
 * @param {Layout} layout @param {Pick<Candidate, 'cards'>} candidate @param {Proposal} proposal @param {LayoutBounds} bounds
 * @returns {Layout | Refusal}
 */
export function applyLayout(layout, candidate, proposal, bounds) {
  const cards = new Set(candidate.cards.map((c) => c.id));
  let next = layout;
  let changed = false;
  for (const m of proposal.layout) {
    if (!cards.has(m.card)) continue;
    const moved = moveTo(next, m.card, m.x, m.y, bounds);
    if (refused(moved)) {
      if (moved.error === 'unchanged') continue;
      return moved;
    }
    next = moved;
    changed = true;
  }
  if (!changed) return { error: 'unchanged' };
  return { revision: layout.revision + 1, positions: next.positions, expanded: next.expanded };
}

/**
 * The meaning part applied, as one candidate revision (CC9): every place (each card as the caller resolved it from the
 * person's reads, CC3, under the id the composition mints), then every unbind, then every bind (its ends under the minted
 * card ids, the binding under a minted id). Each placed card takes its first position (placesOf), so the layout gains a
 * revision when any is placed. Refused with the code an edit would answer and the index of the operation refused; the
 * caller refuses a part that names a capability it could not resolve before calling (not-in-catalog).
 * @param {{candidate: Candidate, layout: Layout, counters: Counters}} doc
 * @param {Proposal} proposal
 * @param {Map<string, Omit<Card, 'id'>>} resolved each placed card by the proposal's own id, as resolved (CC3)
 * @param {Roles} roles @param {CandidateBounds} bounds @param {LayoutBounds} layoutBounds
 * @returns {{candidate: Candidate, layout: Layout, counters: Counters, minted: Minted} | (Refusal & {op?: number})}
 */
export function applyMeaning(doc, proposal, resolved, roles, bounds, layoutBounds) {
  const places = placesOf(proposal, doc.layout, layoutBounds);
  /** @type {Minted} */
  const minted = { cards: {}, bindings: {} };
  let counters = { ...doc.counters };
  let candidate = doc.candidate;
  let positions = [...doc.layout.positions];
  const order = [
    ...proposal.meaning.map((m, i) => ({ m, i })).filter(({ m }) => m.op === 'place'),
    ...proposal.meaning.map((m, i) => ({ m, i })).filter(({ m }) => m.op === 'unbind'),
    ...proposal.meaning.map((m, i) => ({ m, i })).filter(({ m }) => m.op === 'bind'),
  ];
  /** @param {End} e */
  const endOf = (e) => ({ card: minted.cards[e.card] ?? e.card, role: e.role, contractId: e.contractId });
  for (const { m, i } of order) {
    /** @type {Candidate | Refusal} */
    let next;
    if (m.op === 'place') {
      const card = resolved.get(m.card);
      if (!card) return { error: 'not-found', op: i };
      const at = places.get(m.card);
      if (!at) return { error: 'out-of-bounds', op: i };
      const id = nextIds(counters).card;
      next = place(candidate, { ...card, id }, bounds);
      if (refused(next)) return { ...next, op: i };
      minted.cards[m.card] = id;
      counters = { ...counters, card: counters.card + 1 };
      positions = [...positions, { card: id, x: at.x, y: at.y }];
    } else if (m.op === 'unbind') {
      next = unbind(candidate, m.binding);
      if (refused(next)) return { ...next, op: i };
    } else {
      const id = nextIds(counters).binding;
      next = bind(candidate, { id, from: endOf(m.from), to: endOf(m.to) }, roles, bounds);
      if (refused(next)) return { ...next, op: i };
      minted.bindings[m.binding] = id;
      counters = { ...counters, binding: counters.binding + 1 };
    }
    candidate = next;
  }
  if (order.length === 0) return { error: 'unchanged' };
  const placed = Object.keys(minted.cards).length > 0;
  return {
    // The whole meaning carried: the basis, the imported source and the scenario stay as they were (a proposal places,
    // binds and unbinds only).
    candidate: revised({ basis: candidate.basis, source: candidate.source, scenario: candidate.scenario, runCapture: candidate.runCapture, cards: candidate.cards, bindings: candidate.bindings }, doc.candidate.revision + 1),
    layout: placed ? { revision: doc.layout.revision + 1, positions, expanded: doc.layout.expanded } : doc.layout,
    counters,
    minted,
  };
}
