// @ts-check
/**
 * OV3's proposal drawn on the canvas and listed in the outline, in the observation tests (docs/capability-composer-plan.md CC9, CC2,
 * CC3, CC4; screens 22 to 24; G3): the CB2 views track's file, called by ./workbench-compose.js driveCompose. Each state
 * the canvas and the outline draw differently, rendered on the story's composer page through the real view: the page's
 * proposal data is the proposal part's own example (contracts/workbench/compose/proposal), adapted, and its canvas and
 * outline hold the cards and the binding that example names, built from the example's own moves and ends on the canvas
 * contract's example and the composition contract's capabilities:
 *
 *   proposed        the layout part's moves, the meaning part's place (declared), bind and unbind, all ghosted; again in
 *                   the Contracts viewpoint with one card in and the struck binding selected; again in a viewpoint that
 *                   draws no connector (the ghosted cards and moves, no ghosted connector)
 *   blocked         a place the catalog does not list, a bind into it meeting its edge (unresolved), Apply blocked
 *   unread          a place whose declaration could not be read just now
 *   no room         a place with no spot left on the canvas (no at): listed, not drawn, nor what is bound to it
 *   part applied    the layout part applied (the meaning part still ghosted), and the meaning part applied (the moves)
 *   an empty canvas a proposal placing a card on a canvas with none: drawn in place of the ways to begin
 *   not drawn       the proposals with none shown, and none at all: nothing ghosted, nothing listed
 *   hostile         OV3's summary and every name a proposal or the canvas carries hold markup: escaped and inert (G3)
 *   long words      the longest ids and names the contracts allow, with no place to break: a phone's outline wraps them
 *
 * The story is left as it was: only the view's data is patched, and the patch is cleared when this returns.
 */
import assert from 'node:assert/strict';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { schemaOf } from './workbench-compose.js';

const compose = workbenchPolicy.compose;
/** Markup where a proposal's words go (G3): it renders as text, and a placeholder in it stays as written. */
const HOSTILE = '"><script>alert(1)</script><img src=x onerror=alert(2)>{card}';
/** When a part was applied, in the fixtures that say so. */
const APPLIED_AT = '2026-11-09T09:31:20.000Z';
/** Where a card the proposal names sits when no move of it says: clear of each other and of where its places go. */
const SPOTS = [
  { x: 17, y: 14 },
  { x: 41, y: 4 },
  { x: 57, y: 14 },
];

/**
 * The candidate a proposal is drawn over, as the canvas and the outline see it: every card of the candidate the
 * proposal names (a move's, an end's), where its move says it sits, else at the next spot; each port its ends name (an
 * input or a product, by the policy's roles); every binding it removes, as its ends name it.
 * @param {any} item
 */
function candidateOf(item) {
  /** @type {Map<string, {id: string, at?: {x: number, y: number}, inputs: any[], products: any[]}>} */
  const cards = new Map();
  /** @param {string} id */
  const card = (id) => cards.get(id) ?? /** @type {any} */ (cards.set(id, { id, inputs: [], products: [] }).get(id));
  /** @type {any[]} */
  const bindings = [];
  for (const m of item.layout) if (!m.withMeaning) card(m.card).at = m.from;
  for (const op of item.meaning) {
    if (op.op === 'place' || !op.from) continue;
    for (const e of [op.from, op.to]) {
      if (e.placed) continue;
      const k = card(e.end.card);
      const side = compose.roles.inputs.includes(e.end.role) ? k.inputs : k.products;
      if (!side.some((/** @type {any} */ p) => p.role === e.end.role && p.contractId === e.end.contractId)) side.push({ role: e.end.role, contractId: e.end.contractId });
    }
    if (op.op === 'unbind') bindings.push({ id: op.binding, from: op.from.end, to: op.to.end });
  }
  let next = 0;
  for (const k of cards.values()) k.at ??= SPOTS[next++];
  assert.ok([...cards.values()].every((k) => k.at), 'every card the proposal names has a spot');
  return { cards: [...cards.values()], bindings };
}

/** @param {import('./workbench-compose.js').ComposeDrive} c */
export async function driveProposalViews(c) {
  const { b, expect, story, views } = c;
  const examples = schemaOf('workbench/compose/proposal.schema.json').examples;
  const ok = examples.find((/** @type {any} */ x) => x.state === 'ok');
  const none = examples.find((/** @type {any} */ x) => x.state === 'none');
  assert.ok(ok && none, "the proposal part's examples hold proposals and none");
  // The example's two proposed items: one with both parts (moves, a place, a bind, an unbind), one with a place the
  // catalog does not list (blocked).
  const [whole, undeclared] = ok.items.filter((/** @type {any} */ i) => i.state === 'proposed');
  assert.ok(whole.layout.length && whole.meaning.some((/** @type {any} */ m) => m.op === 'unbind'), 'the example proposes moves and every meaning operation');
  assert.equal(undeclared.blocked?.reason, 'not-declared', "the example's second proposal is blocked by a place the catalog does not list");

  // The candidate as the example's ends and moves name it, each card's capability the composition contract's own.
  const base = structuredClone(schemaOf('workbench/compose/canvas.schema.json').$defs.canvas.examples[0]);
  const held = schemaOf('workbench/composition.schema.json').examples[1].candidate.cards;
  const cand = candidateOf(whole);
  /** @param {string} id */
  const capabilityOf = (id) => {
    const k = held.find((/** @type {any} */ x) => x.id === id)?.capability ?? base.cards[1].capability;
    const { capabilityId, namespaceId, definitionDigest, revision, name, scenarioCount, variants } = k;
    return { capabilityId, namespaceId, definitionDigest, ...(revision ? { revision } : {}), ...(name ? { name } : {}), ...(scenarioCount === undefined ? {} : { scenarioCount }), ...(variants ? { variants } : {}) };
  };
  /** @param {{card: string, role: string, contractId: string}} e @param {any} p @param {string} id */
  const at = (e, p, id) => e.card === id && e.role === p.role && e.contractId === p.contractId;
  /**
   * The canvas data over a candidate (compose/canvas), every binding unchecked.
   * @param {Record<string, unknown>} [over] @param {(id: string) => any} [cap] @param {ReturnType<typeof candidateOf>} [held]
   */
  const canvasOf = (over = {}, cap = capabilityOf, held = cand) => ({
    ...base,
    compositionId: story.id,
    selection: {},
    cards: held.cards.map((k) => ({
      id: k.id,
      x: /** @type {any} */ (k.at).x,
      y: /** @type {any} */ (k.at).y,
      capability: cap(k.id),
      inputs: k.inputs.map((p) => ({ ...p, bound: held.bindings.some((x) => at(x.to, p, k.id)) })),
      products: k.products,
      others: 0,
      declaration: { state: 'current' },
    })),
    bindings: held.bindings.map((x) => ({ ...x, state: 'unchecked' })),
    ...over,
  });
  /** The outline data over the same canvas (compose/edits outline). @param {any} canvas */
  const outlineOf = (canvas) => {
    const nameOf = (/** @type {string} */ id) => canvas.cards.find((/** @type {any} */ k) => k.id === id)?.capability.name;
    /** @param {string} id @param {any} p @param {'from'|'to'} side */
    const boundTo = (id, p, side) =>
      canvas.bindings
        .filter((/** @type {any} */ x) => at(x[side], p, id))
        .map((/** @type {any} */ x) => {
          const other = x[side === 'to' ? 'from' : 'to'];
          return { id: x.id, card: other.card, role: other.role, contractId: other.contractId, ...(nameOf(other.card) ? { name: nameOf(other.card) } : {}), fact: { state: 'unchecked' } };
        });
    return {
      state: 'ok',
      cards: canvas.cards.map((/** @type {any} */ k) => ({
        id: k.id,
        capabilityId: k.capability.capabilityId,
        ...(k.capability.name ? { name: k.capability.name } : {}),
        definitionDigest: k.capability.definitionDigest,
        declaration: { state: 'current' },
        position: { x: k.x, y: k.y },
        expanded: false,
        inputs: k.inputs.map((/** @type {any} */ p) => ({ role: p.role, contractId: p.contractId, bindings: boundTo(k.id, p, 'to') })),
        products: k.products.map((/** @type {any} */ p) => ({ role: p.role, contractId: p.contractId, bindings: boundTo(k.id, p, 'from') })),
        others: [],
      })),
      targets: canvas.cards.flatMap((/** @type {any} */ k) => k.inputs.map((/** @type {any} */ p) => ({ card: k.id, role: p.role, contractId: p.contractId, ...(k.capability.name ? { name: k.capability.name } : {}) }))),
      grid: { x: compose.grid.columns - compose.card.columns, y: compose.grid.rows - compose.card.rows },
    };
  };
  /** The proposals with one item shown, the example's others kept. @param {any} item */
  const showing = (item) => ({ ...ok, shown: item.turn, items: ok.items.map((/** @type {any} */ i) => (i.turn === item.turn ? item : i)) });

  // ------------------------------------------------- the states the canvas and the outline draw differently
  const canvas = canvasOf();
  const struck = cand.bindings[0].id;
  const into = whole.meaning.find((/** @type {any} */ m) => m.op === 'bind').to.end.card;
  // Blocked: the example's undeclared place, and a bind from a card the candidate holds into it (its end meets the
  // undeclared card's edge: no declaration names its contract).
  const blocked = structuredClone(undeclared);
  const from = whole.meaning.find((/** @type {any} */ m) => m.op === 'unbind').from;
  const loose = { op: 'bind', binding: 'b9', from: from.end, to: { card: blocked.meaning[0].card, role: compose.roles.inputs[0], contractId: from.end.contractId } };
  blocked.record.meaning.push(loose);
  blocked.meaning.push({ op: 'bind', binding: loose.binding, from, to: { end: loose.to, placed: true } });
  // Unread: the same place, its declaration not read just now.
  const unread = structuredClone(blocked);
  unread.meaning[0].declaration = { state: 'unavailable' };
  unread.blocked = { ...unread.blocked, reason: 'unavailable' };
  // No room: the place has no move of its own and no spot left on the canvas.
  const full = structuredClone(whole);
  const placedCard = full.meaning.find((/** @type {any} */ m) => m.op === 'place').card;
  full.layout = full.layout.filter((/** @type {any} */ m) => m.card !== placedCard);
  full.record.layout = full.record.layout.filter((/** @type {any} */ m) => m.card !== placedCard);
  delete full.meaning.find((/** @type {any} */ m) => m.op === 'place').at;
  full.blocked = { reason: 'canvas-full', op: full.meaning.findIndex((/** @type {any} */ m) => m.op === 'place'), card: placedCard };
  // One part applied, the other still proposed (CC2: each apart).
  const madeAt = whole.madeFor.revision;
  const layoutDone = { ...structuredClone(whole), applied: { layout: { at: APPLIED_AT, revision: madeAt } } };
  const meaningDone = { ...structuredClone(whole), applied: { meaning: { at: APPLIED_AT, revision: madeAt + 1 } } };
  // Hostile: OV3's summary, the names it answers and a card's declared name hold markup (G3).
  const hostile = structuredClone(whole);
  hostile.record.summary = HOSTILE;
  for (const m of hostile.layout) m.name = HOSTILE;
  for (const m of hostile.meaning) {
    if (m.op === 'place') m.declaration.name = HOSTILE;
    else for (const e of [m.from, m.to]) if (e) e.name = HOSTILE;
  }
  const hostileCanvas = canvasOf({}, (id) => ({ ...capabilityOf(id), name: HOSTILE }));
  // Long words: the longest ids and names the contracts allow, none with a place to break (a phone's outline wraps
  // them): every contract id, the place's capability and namespace, the run, OV3's summary and every name.
  /** An unbroken word of n characters. @param {number} n @param {string} [first] */
  const word = (n, first = 'w') => `${first}${'abcdefghij'.repeat(Math.ceil(n / 10))}`.slice(0, n);
  const longest = structuredClone(whole);
  /** @type {Map<string, string>} */
  const contracts = new Map();
  /** @param {{contractId: string}} k */
  const longContract = (k) => {
    if (!contracts.has(k.contractId)) contracts.set(k.contractId, word(160, `k${contracts.size}`));
    k.contractId = /** @type {string} */ (contracts.get(k.contractId));
  };
  longest.runId = word(128, 'r');
  longest.record.summary = `${word(400, 'S')} ${longest.record.summary}`;
  for (const m of longest.layout) m.name = word(200, 'M');
  for (const m of longest.record.meaning) {
    if (m.op === 'place') Object.assign(m, { capabilityId: word(200, 'c'), namespaceId: word(100, 'N') });
    if (m.op === 'bind') [m.from, m.to].forEach(longContract);
  }
  for (const m of longest.meaning) {
    if (m.op === 'place') {
      Object.assign(m, { capabilityId: word(200, 'c'), namespaceId: word(100, 'N') });
      m.declaration.name = word(200, 'D');
      [...m.declaration.inputs, ...m.declaration.products].forEach(longContract);
      continue;
    }
    for (const e of [m.from, m.to].filter(Boolean)) {
      e.name = word(200, 'E');
      longContract(e.end);
    }
  }
  const longCanvas = canvasOf({}, (id) => ({ ...capabilityOf(id), capabilityId: word(200, 'c'), name: word(200, 'L') }), candidateOf(longest));

  /** @type {[string, Record<string, unknown>][]} */
  const states = [
    ['proposed: moves, a place, a bind and an unbind, ghosted', { canvas, outlineForm: outlineOf(canvas), proposal: showing(whole) }],
    ['proposed, in the Contracts viewpoint, one card in, the struck binding selected', { canvas: canvasOf({ viewpoint: { key: 'contracts', state: 'ok' }, altitude: { key: 'capability', state: 'ok', card: into }, selection: { binding: struck } }), outlineForm: outlineOf(canvas), proposal: showing(whole) }],
    ['proposed, in a viewpoint that draws no connector', { canvas: canvasOf({ viewpoint: { key: 'providers', state: 'not-published' } }), outlineForm: outlineOf(canvas), proposal: showing(whole) }],
    ['blocked: a place the catalog does not list, a bind into it unresolved', { canvas, outlineForm: outlineOf(canvas), proposal: showing(blocked) }],
    ['unread: a place whose declaration could not be read just now', { canvas, outlineForm: outlineOf(canvas), proposal: showing(unread) }],
    ['no room: a place with no spot left on the canvas', { canvas, outlineForm: outlineOf(canvas), proposal: showing(full) }],
    ['the layout part applied, the meaning part still proposed', { canvas, outlineForm: outlineOf(canvas), proposal: showing(layoutDone) }],
    ['the meaning part applied, the layout part still proposed', { canvas, outlineForm: outlineOf(canvas), proposal: showing(meaningDone) }],
    ['an empty canvas, a card proposed on it', { canvas: { ...canvas, cards: [], bindings: [] }, outlineForm: { state: 'none' }, proposal: showing(whole) }],
    ['proposals, none shown', { canvas, outlineForm: outlineOf(canvas), proposal: (({ shown, ...rest }) => rest)(ok) }],
    ['no proposal', { canvas, outlineForm: outlineOf(canvas), proposal: none }],
    ['hostile words in a proposal and on the canvas', { canvas: hostileCanvas, outlineForm: outlineOf(hostileCanvas), proposal: showing(hostile) }],
    ['long words: the longest ids and names the contracts allow, unbroken', { canvas: longCanvas, outlineForm: outlineOf(longCanvas), proposal: showing(longest) }],
  ];
  /** @type {Record<string, string>} */
  const pages = {};
  for (const [label, data] of states) {
    views.set({ label: `proposal: ${label}`, key: 'workbench-compose', data });
    pages[label] = (await expect(b, `proposal fixture: ${label}`, story.path, 200)).text;
  }
  views.set(null);

  // What each draws: the ghosts carry no hook for the script and no link (each card and binding of the candidate is
  // drawn once, as itself); nothing is ghosted or listed when no proposal is shown; hostile words stay text (G3).
  const drawn = pages[states[0][0]];
  for (const cls of ['wb-cv-card wb-cv-ghost is-proposed', 'wb-cv-moveto wb-cv-ghost', 'wb-cv-bind wb-cv-ghost is-proposed', 'is-struck', 'class="wb-ol-pp"']) assert.ok(drawn.includes(cls), `the proposal draws ${cls}`);
  assert.equal(drawn.match(/\sdata-wb-card="/g)?.length, canvas.cards.length, 'a ghost carries no card hook');
  assert.equal(drawn.match(/\sdata-wb-binding="/g)?.length, canvas.bindings.length, 'a ghost carries no binding hook');
  assert.ok(pages[states[3][0]].includes('wb-cv-bind wb-cv-ghost is-proposed is-unresolved') && pages[states[3][0]].includes('is-undeclared'), 'a place the catalog does not list is marked, and a bind into it meets its edge');
  for (const label of [states[9][0], states[10][0]]) assert.ok(!pages[label].includes('wb-cv-ghost') && !pages[label].includes('class="wb-ol-pp"'), `${label}: nothing ghosted or listed`);
  const wild = pages[states[11][0]];
  assert.ok(!/<script>alert|<img src=x/.test(wild), 'hostile words never render as markup (G3)');
  assert.ok(wild.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'hostile words render as text (G3)');
}
