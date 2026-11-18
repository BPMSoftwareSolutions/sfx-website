// @ts-check
/**
 * What the composer draws for a composition with cards inside another (docs/composition-lifecycle.md 2.4; option C;
 * designs/derived-lifecycle screens compose and compose-open; contracts/workbench/compose/chain.schema.json; Ring 0):
 * the composition's own card, its operations first, then the calls the scope's capability made in the run the
 * composition was derived from, each a row inside the card that holds the others and reaching the composition's card for
 * the capability it called; those cards one column to the right; and, for a card opened, the calls made inside it, a
 * column further, down to that card. Drawn as the run page's Orchestration tab draws a run (./orchestration-view.js):
 * every box, row and link placed here, so the view only draws. Pure: the caller reads the run (./run-calls.js) and passes
 * the policy's metrics; nothing here reads, and no policy is imported (G1). The run is named, never kept.
 *
 *   compositionChain   the chain (workbench/compose/chain): state ok when the run's calls were handed in, run-unread when
 *                      they were not (each card inside is then a row of its own, without the operation that called it)
 *
 * Opening a card (the URL's selected card) opens the calls that lead to it, as the Orchestration tab opens a card's
 * ancestors: the first call in the run that reached it, and every call above that one up to the scope. Every card of the
 * composition is drawn: by a row, or by opening the card whose call holds it. A card is placed in its column level with
 * the first row that reaches it, else just below the card above it; a card a later row reaches again gets a link only.
 */
import { executionOf, localName } from './run-calls.js';
import { insideOf, inOrder } from './composition.js';

/** @typedef {import('./run-calls.js').RunCalls} RunCalls */
/** @typedef {import('./run-calls.js').Call} Call */
/** @typedef {import('./orchestration-view.js').TreeMetrics} TreeMetrics */
/** @typedef {{x: number, y: number, w: number, h: number}} Box */
/**
 * @typedef {{section: 'heading', of: 'operations'} | {section: 'heading', of: 'inside', within: string}} HeadingRow
 * @typedef {{section: 'operations', position: number, card: string, capabilityId: string, fed: 'request'|'previous'|'nothing', pinned: true}} OperationRow
 * @typedef {{section: 'inside', within: string, capabilityId: string, card?: string, operationId?: string, local?: string, cursor?: number, inside?: number}} InsideRow
 *   One call the card it is inside made in the run (its operation, its cursor, how many calls were made inside it), or,
 *   with the run unread, one card inside it. card: the composition's card for the capability it reached; absent when no
 *   card of the composition is that capability (one removed since).
 * @typedef {HeadingRow | OperationRow | InsideRow} Row
 * @typedef {{
 *   key: string, card?: string, capabilityId: string, revision?: string, box: Box, operation: boolean, within?: string,
 *   cursor?: number, inside?: number, calls?: number, open: boolean, opens: boolean, rows?: InsideRow[],
 * }} DrawnCard
 *   One box: a card of the composition the composition's rows reach (key: its id), or a call an open box made (key:
 *   "call" and its cursor). inside: the calls made inside it in the run; calls: how many times the card holding it called
 *   it; opens: whether opening it draws more (a card of the composition with calls inside it, other than the one holding
 *   the others, whose calls are the composition's own rows).
 * @typedef {{from: string, row: number, to: string, kind: 'operation'|'inside', x1: number, y1: number, x2: number, y2: number}} Link
 */

/** The calls under a list of calls, every level. @param {Map<number, Call>} byCursor @param {readonly number[]} calls */
function countUnder(byCursor, calls) {
  let n = 0;
  const queue = [...calls];
  while (queue.length) {
    const c = byCursor.get(/** @type {number} */ (queue.shift()));
    if (!c) continue;
    n++;
    queue.push(...c.children);
  }
  return n;
}

/** A drawn box's key for a call. @param {number} cursor */
const callKey = (cursor) => `call${cursor}`;

/**
 * The chain's view data (contracts/workbench/compose/chain.schema.json).
 * @param {{
 *   candidate: Pick<import('./composition.js').Candidate, 'cards'>,
 *   operations: readonly {card: string, capabilityId: string, fed: 'request'|'previous'|'nothing'}[],
 *   derivedFrom?: {runId: string, call?: number, capabilityId: string},
 *   run: RunCalls | null,
 *   open?: string,
 *   metrics: TreeMetrics,
 * }} o
 *   operations: the composition's operations (src/lib/composition-dsl.js operationsOf; none when it cannot be declared).
 *   derivedFrom: the run the composition names (none: nothing to read). run: the run's calls, or null when it could not
 *   be read just now. open: the card the URL selects.
 */
export function compositionChain(o) {
  const m = o.metrics;
  const cards = inOrder(o.candidate);
  const byId = new Map(cards.map((c) => [c.id, c]));
  /** @type {Map<string, string>} the composition's card for a capability: the first placed */
  const cardOf = new Map();
  for (const c of cards) if (!cardOf.has(c.capability.capabilityId)) cardOf.set(c.capability.capabilityId, c.id);
  const revisionOf = (/** @type {string | undefined} */ id) => (id ? byId.get(id)?.capability.revision : undefined);
  const holders = insideOf(o.candidate);
  const from = o.derivedFrom;
  // The execution the composition was derived from: the run's own capability, or the call it names.
  const scope = o.run && from ? executionOf(o.run, from.call === undefined ? 'root' : from.call) : undefined;
  const read = Boolean(o.run && from && scope && scope.capabilityId === from.capabilityId);
  const run = /** @type {RunCalls} */ (o.run);
  /** @type {Map<number, Call>} */
  const byCursor = read ? new Map(run.calls.map((c) => [c.cursor, c])) : new Map();
  const under = (/** @type {number} */ cursor) => countUnder(byCursor, executionOf(run, cursor)?.calls ?? []);

  /** The calls one execution made, as rows inside a card. @param {number | 'root'} key @param {string} within */
  const callRows = (key, within) => {
    const x = executionOf(run, key);
    if (!x) return [];
    return x.calls.map((cursor) => {
      const c = /** @type {Call} */ (byCursor.get(cursor));
      const card = cardOf.get(c.capabilityId);
      return /** @type {InsideRow} */ ({
        section: 'inside', within, capabilityId: c.capabilityId, ...(card ? { card } : {}),
        ...(c.operationId ? { operationId: c.operationId, local: localName(c.operationId, x.capabilityId) } : {}),
        cursor, inside: under(cursor),
      });
    });
  };

  // The composition's own rows: its operations, then what each card holding others holds.
  /** @type {Row[]} */
  const rows = [{ section: 'heading', of: 'operations' }];
  o.operations.forEach((op, i) => rows.push({ section: 'operations', position: i + 1, card: op.card, capabilityId: op.capabilityId, fed: op.fed, pinned: true }));
  /** The card holding the others whose capability is the scope's: its rows are the scope's calls. */
  const scopeCard = from ? [...holders.keys()].find((id) => byId.get(id)?.capability.capabilityId === from.capabilityId) : undefined;
  for (const [holder, inside] of holders) {
    rows.push({ section: 'heading', of: 'inside', within: holder });
    if (read && from && holder === scopeCard) rows.push(...callRows(from.call === undefined ? 'root' : from.call, holder));
    else for (const id of inside) rows.push({ section: 'inside', within: holder, card: id, capabilityId: /** @type {any} */ (byId.get(id)).capability.capabilityId });
  }
  const insideRows = /** @type {InsideRow[]} */ (rows.filter((r) => r.section === 'inside'));
  /** The calls the holding card made to a card (state ok). @param {string} id */
  const callsTo = (id) => insideRows.filter((r) => r.card === id && r.cursor !== undefined).map((r) => /** @type {number} */ (r.cursor));

  // The calls that lead to the card the URL selects: the first call in the run that reached it, and every call above it.
  /** @type {number[]} */
  const path = [];
  if (read && o.open && o.open !== scopeCard && byId.has(o.open)) {
    const capability = byId.get(o.open)?.capability.capabilityId;
    const top = new Set(insideRows.map((r) => r.cursor));
    const target = run.calls.find((c) => c.capabilityId === capability && isUnder(c, top));
    for (let at = target; at; at = at.parent === null || top.has(at.cursor) ? undefined : byCursor.get(at.parent)) path.unshift(at.cursor);
  }
  /** Whether a call is one of the scope's or under one. @param {Call} c @param {Set<number | undefined>} top */
  function isUnder(c, top) {
    for (let at = /** @type {Call | undefined} */ (c), guard = 0; at && guard <= byCursor.size; guard++) {
      if (top.has(at.cursor)) return true;
      at = at.parent === null ? undefined : byCursor.get(at.parent);
    }
    return false;
  }

  // The first column: every operation's card, then every card a row inside reaches, each once, in the order reached.
  /** @type {string[]} */
  const first = [];
  for (const r of rows) {
    const id = r.section === 'operations' || r.section === 'inside' ? r.card : undefined;
    if (id && byId.has(id) && !first.includes(id)) first.push(id);
  }
  const insideOfCard = (/** @type {string} */ id) => (id === scopeCard ? countUnder(byCursor, /** @type {Execution} */ (scope).calls) : callsTo(id).reduce((n, cursor) => n + under(cursor), 0));
  /** The first column's card the path starts at, open when the path goes on or it has calls inside. */
  const startAt = path.length ? cardOf.get(/** @type {Call} */ (byCursor.get(path[0])).capabilityId) : undefined;
  /** @type {DrawnCard[]} */
  const column1 = first.map((id) => {
    const c = /** @type {any} */ (byId.get(id));
    const inside = read ? insideOfCard(id) : undefined;
    const calls = callsTo(id).length;
    const open = id === startAt && (path.length > 1 || (inside ?? 0) > 0);
    return {
      key: id, card: id, capabilityId: c.capability.capabilityId, ...(c.capability.revision ? { revision: c.capability.revision } : {}),
      box: { x: 0, y: 0, w: m.width, h: 0 }, operation: o.operations.some((op) => op.card === id), ...(c.within ? { within: c.within } : {}),
      ...(inside !== undefined ? { inside } : {}), ...(calls > 1 ? { calls } : {}),
      open, opens: read && id !== scopeCard && (inside ?? 0) > 0,
      ...(open ? { rows: callsTo(id).flatMap((cursor) => callRows(cursor, c.within ?? id)) } : {}),
    };
  });

  // Placement: the composition's card at the origin; each column level with the first row that reaches each card.
  const composition = { x: 0, y: 0, w: m.width, h: m.head + rows.length * m.row };
  /** @type {Link[]} */
  const links = [];
  /** @param {DrawnCard[]} list @param {number} col @param {string} fromKey @param {Box} fromBox @param {{to?: string, kind: 'operation'|'inside'}[]} reach */
  const place = (list, col, fromKey, fromBox, reach) => {
    /** @type {Map<string, number>} */
    const want = new Map();
    reach.forEach((r, i) => { if (r.to && !want.has(r.to)) want.set(r.to, fromBox.y + m.head + i * m.row + m.row / 2); });
    let bottom = -Infinity;
    for (const card of list) {
      const h = m.head + (card.rows?.length ?? 0) * m.row + m.foot;
      const at = want.has(card.key) ? /** @type {number} */ (want.get(card.key)) - m.head / 2 : 0;
      const y = Math.max(0, at, bottom === -Infinity ? 0 : bottom + m.vgap);
      card.box = { x: col * (m.width + m.gap), y, w: m.width, h };
      bottom = y + h;
    }
    const at = new Map(list.map((c) => [c.key, c.box]));
    reach.forEach((r, i) => {
      const to = r.to ? at.get(r.to) : undefined;
      if (r.to && to) links.push({ from: fromKey, row: i, to: r.to, kind: r.kind, x1: fromBox.x + fromBox.w, y1: fromBox.y + m.head + i * m.row + m.row / 2, x2: to.x, y2: to.y + m.head / 2 });
    });
  };
  place(column1, 1, 'composition', composition, rows.map((r) => ({
    to: r.section === 'operations' || r.section === 'inside' ? r.card : undefined,
    kind: /** @type {'operation'|'inside'} */ (r.section === 'operations' ? 'operation' : 'inside'),
  })));

  // Each open box's calls, a column further, down the path.
  const drawn = [...column1];
  let opened = column1.find((c) => c.open);
  for (let level = 1, col = 2; opened && col <= path.length + 1; level++, col++) {
    const parent = opened;
    const within = parent.within ?? /** @type {string} */ (parent.card);
    const next = path[level];
    const column = (parent.rows ?? []).map((r) => {
      const cursor = /** @type {number} */ (r.cursor);
      const open = cursor === next && (level < path.length - 1 || (r.inside ?? 0) > 0);
      return /** @type {DrawnCard} */ ({
        key: callKey(cursor), ...(r.card ? { card: r.card } : {}), capabilityId: r.capabilityId, ...(revisionOf(r.card) ? { revision: revisionOf(r.card) } : {}),
        box: { x: 0, y: 0, w: m.width, h: 0 }, operation: false, within, cursor, inside: r.inside ?? 0,
        open, opens: Boolean(r.card) && (r.inside ?? 0) > 0,
        ...(open ? { rows: callRows(cursor, within) } : {}),
      });
    });
    place(column, col, parent.key, parent.box, (parent.rows ?? []).map((r) => ({ to: callKey(/** @type {number} */ (r.cursor)), kind: /** @type {const} */ ('inside') })));
    drawn.push(...column);
    opened = column.find((c) => c.open);
  }
  const extent = {
    width: Math.max(composition.w, ...drawn.map((c) => c.box.x + c.box.w)),
    height: Math.max(composition.h, ...drawn.map((c) => c.box.y + c.box.h)),
  };
  return {
    state: /** @type {'ok'|'run-unread'} */ (read ? 'ok' : 'run-unread'),
    ...(from ? { runId: from.runId } : {}),
    composition: { box: composition, rows },
    cards: drawn,
    links,
    extent,
    metrics: { head: m.head, row: m.row, foot: m.foot },
    ...(path.length && o.open ? { open: o.open } : {}),
  };
}

/** @typedef {import('./run-calls.js').Execution} Execution */
