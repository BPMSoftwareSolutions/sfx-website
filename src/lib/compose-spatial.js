// @ts-check
/**
 * The Composer's Spatial view data for a composition derived from a run (docs/estate-engineering-plan.md; contracts/workbench/
 * compose/spatial.schema.json; Ring 0): the scene the stage carries and the script reads. It is a second view of the composition,
 * never a second model: the cards, the bindings and the selection are the composition's own; around them the view carries what the
 * run kept when it ran (each card's circuit, the calls between the cards, the order they were made in) and where each card stands.
 * Pure: the caller reads the run (src/lib/run-calls.js) and hands in the policy's settings; no policy and no content is imported (G1),
 * and nothing here decides anything by what a capability is or does.
 *
 *   spatialView   the view data: a card's circuit is its execution's operations in the graph's order, grouped by scenario, each by the
 *                 platform port it runs through (the id of the machine that draws it); a call is a link from the calling operation to
 *                 the card of the capability it called, its kind from the calling port (compose.callKinds); the flow is the calls
 *                 between the cards in cursor order; the cards stand as policy/workbench-estate layout places them
 *
 * What the run did not keep is not drawn: a card with no execution (placed later), no kept graph, or a cell naming no port has a
 * circuit that is not-read, and a run that could not be read gives every card that and no link. A card draws the first contract of
 * each role on its kind's port of that role (the kind has one input and one outcome port). A bound the run passes (a call or an
 * operation more than the tree's) is a stop, never cut.
 */
import { executionOf, localName, operationOf } from './run-calls.js';
import { kindOf } from './orchestration-view.js';
import { inOrder, portsOf } from './composition.js';

/** @typedef {import('./run-calls.js').RunCalls} RunCalls */
/** @typedef {import('./run-calls.js').Execution} Execution */
/** @typedef {import('./run-calls.js').Call} Call */
/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Card} Card */

/** A value to thousandths, so a place on the floor is the same text every time. @param {number} n */
const round = (n) => Math.round(n * 1000) / 1000;

/** A stop: the run passes a bound the view keeps. @param {number} n @param {number} max @param {string} what */
function within(n, max, what) {
  if (n > max) throw new Error(`The run passes the Spatial view's bound of ${max} ${what} (${n}): a limit passed is a stop.`);
}

/**
 * Where each card stands (policy/workbench-estate layout): the scope card aside, level with the middle row, and the other cards in
 * rows of `columns`, centred on the floor, in the composition's order.
 * @param {readonly string[]} grid the cards in rows @param {string | undefined} scope the scope card, when there is one
 * @param {{columns: number, gap: readonly number[], aside: number}} layout
 * @returns {{card: string, at: [number, number]}[]}
 */
function placed(grid, scope, layout) {
  const across = Math.max(1, Math.min(layout.columns, grid.length));
  const down = Math.ceil(grid.length / layout.columns);
  const rows = grid.map((card, i) => ({
    card,
    at: /** @type {[number, number]} */ ([round((i % layout.columns - (across - 1) / 2) * layout.gap[0]), round((Math.floor(i / layout.columns) - (down - 1) / 2) * layout.gap[1])]),
  }));
  return scope ? [{ card: scope, at: [round(-((across - 1) / 2 * layout.gap[0] + layout.aside)), 0] }, ...rows] : rows;
}

/** A call kind as the settings name it: REQUEST_NAMED is request-named. @param {string} kind */
const slug = (kind) => kind.toLowerCase().replaceAll('_', '-');

/**
 * The calls under a call, every level, in cursor order.
 * @param {RunCalls} run @param {number} cursor
 */
function below(run, cursor) {
  const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
  /** @type {Call[]} */
  const found = [];
  for (const queue = [...(byCursor.get(cursor)?.children ?? [])]; queue.length; ) {
    const c = byCursor.get(/** @type {number} */ (queue.shift()));
    if (!c) continue;
    found.push(c);
    queue.push(...c.children);
  }
  return found.sort((a, b) => a.cursor - b.cursor);
}

/**
 * The Spatial view data of a composition (workbench/compose/spatial).
 * @param {{
 *   candidate: Pick<Candidate, 'cards'|'bindings'> & {derivedFrom: NonNullable<Candidate['derivedFrom']>},
 *   run: RunCalls | null,
 *   readAt?: string,
 *   declarations: ReadonlyMap<string, {state: string}>,
 *   roles: import('./composition.js').Roles,
 *   callKinds: import('./orchestration-view.js').CallKinds,
 *   layout: {columns: number, gap: readonly number[], aside: number},
 *   camera: string,
 *   kinds: Readonly<Record<string, {ports: readonly {id: string, role: string}[]}>>,
 *   bounds: {callsMax: number, operationsMax: number},
 *   selection: {card?: string, binding?: string},
 *   labels: boolean,
 * }} o
 *   candidate: the composition's candidate, derived from a run. run: the run's calls, or null when it could not be read just now;
 *   readAt: when they were read. declarations: each card's declaration as the catalog answers it now. kinds: each kind's ports (the
 *   catalog's kinds hold them). bounds: policy/workbench compose.tree. camera: the preset the camera opens in.
 */
export function spatialView(o) {
  const cards = inOrder(o.candidate);
  const from = o.candidate.derivedFrom;
  /** The execution the composition was derived from: the run's own, or the call it names. */
  const scopeExecution = o.run ? executionOf(o.run, from.call === undefined ? 'root' : from.call) : undefined;
  const run = o.run && scopeExecution && scopeExecution.capabilityId === from.capabilityId ? o.run : null;
  /** The calls the scope made, at every level: all of the run's, or those under the call it names. */
  const calls = run ? (from.call === undefined ? run.calls : below(run, from.call)) : [];
  within(calls.length, o.bounds.callsMax, 'calls');
  const byCursor = new Map(calls.map((c) => [c.cursor, c]));
  /** Each executed capability of the scope, the scope's own first, then each call's in cursor order. */
  const executions = run && scopeExecution ? [scopeExecution, ...calls.map((c) => /** @type {Execution} */ (executionOf(run, c.cursor)))] : [];

  /** The composition's card for a capability: the first placed (as the chain draws it). @type {Map<string, string>} */
  const cardOf = new Map();
  for (const c of cards) if (!cardOf.has(c.capability.capabilityId)) cardOf.set(c.capability.capabilityId, c.id);
  const scope = cards.find((c) => !c.within && c.capability.capabilityId === from.capabilityId)?.id;

  /** @type {Map<string, Map<string, {role: string}>>} each card's operations by id, for the links that leave them */
  const operationsOf = new Map();
  const drawn = cards.map((c) => {
    const x = run ? (c.id === scope ? scopeExecution : executions.find((e) => e.capabilityId === c.capability.capabilityId)) : undefined;
    const named = x ? x.operations.filter((op) => op.port) : [];
    const kept = x && x.graph && x.operations.length > 0 && named.length === x.operations.length;
    within(x ? x.operations.length : 0, o.bounds.operationsMax, 'operations');
    /** @type {Map<string, any[]>} the operations by scenario, in the graph's order */
    const scenarios = new Map();
    if (x && kept) {
      for (const op of x.operations) {
        const reached = [...new Set(op.calls.map((cursor) => cardOf.get(/** @type {Call} */ (byCursor.get(cursor))?.capabilityId ?? '')).filter((id) => id !== undefined))];
        const id = localName(op.operationId, c.capability.capabilityId);
        scenarios.set(op.scenario, [...(scenarios.get(op.scenario) ?? []), {
          id, label: id, kind: op.port, role: op.role, ...(op.role === 'call' && reached.length ? { calls: reached } : {}),
        }]);
      }
      operationsOf.set(c.id, new Map([...scenarios.values()].flat().map((op) => [op.id, op])));
    }
    const { inputs, products } = portsOf(c, o.roles);
    /** @param {'input' | 'outcome'} role @param {{contractId: string} | undefined} contract */
    const socket = (role, contract) => (contract ? [{ id: /** @type {{id: string}} */ (o.kinds[c.kind].ports.find((p) => p.role === role)).id, role, contractId: contract.contractId }] : []);
    return {
      id: c.id,
      kind: c.kind,
      capabilityId: c.capability.capabilityId,
      ...(c.capability.revision ? { revision: c.capability.revision } : {}),
      digest: c.capability.definitionDigest,
      declaration: /** @type {any} */ (o.declarations.get(c.id)?.state ?? 'unreadable'),
      ...(c.within ? { within: c.within } : {}),
      calls: calls.filter((k) => k.capabilityId === c.capability.capabilityId).length,
      ports: [...socket('input', inputs[0]), ...socket('outcome', products[0])],
      circuit: kept ? { state: 'read', scenarios: [...scenarios].map(([cell, operations]) => ({ id: operationOf(cell), operations })) } : { state: 'not-read' },
    };
  });

  /** @param {{role: string}} end @returns {'input' | 'outcome'} */
  const roleOf = (end) => (o.roles.inputs.includes(end.role) ? 'input' : 'outcome');
  const kindPort = (/** @type {{card: string, role: string}} */ end) => {
    const card = /** @type {Card} */ (cards.find((c) => c.id === end.card));
    return { card: end.card, port: /** @type {{id: string}} */ (o.kinds[card.kind].ports.find((p) => p.role === roleOf(end))).id };
  };
  const bindings = o.candidate.bindings.map((b) => ({ id: b.id, from: kindPort(b.from), to: kindPort(b.to), state: 'unchecked' }));

  // The links: one for each distinct operation that called a card (the card that made the call, the operation, the card it reached).
  /** @type {Map<string, string>} */
  const linked = new Map();
  /** @type {any[]} */
  const links = [];
  /** @type {string[][]} */
  const steps = [];
  for (const call of calls) {
    const caller = executions.find((e) => e.rootExecutionId === call.parentRootExecutionId);
    const out = caller && cardOf.get(caller.capabilityId);
    const to = cardOf.get(call.capabilityId);
    // A call a card made to itself has no path between two bases to draw.
    if (!caller || !out || !to || out === to) continue;
    const name = call.operationId ? localName(call.operationId, caller.capabilityId) : undefined;
    const operation = name && operationsOf.get(out)?.get(name)?.role === 'call' ? name : undefined;
    const key = `${out}|${operation ?? ''}|${to}`;
    if (!linked.has(key)) {
      const port = caller.operations.find((op) => op.cellId === call.invokingCellId)?.port;
      const id = `l${links.length + 1}`;
      linked.set(key, id);
      links.push({
        id,
        kind: slug(kindOf(port ?? '', o.callKinds).kind ?? 'unmapped'),
        from: { card: out, ...(operation ? { operation } : {}) },
        to: { card: to },
        ...(name ? { label: name } : {}),
      });
    }
    steps.push([/** @type {string} */ (linked.get(key))]);
  }
  within(steps.length, o.bounds.callsMax, 'calls between the cards');

  const grid = cards.filter((c) => c.id !== scope).map((c) => c.id);
  return {
    run: run
      ? { state: 'read', runId: from.runId, readAt: /** @type {string} */ (o.readAt) }
      : { state: 'unread', runId: from.runId },
    cards: drawn,
    bindings,
    links,
    ...(steps.length ? { flow: { steps } } : {}),
    layout: { camera: o.camera, positions: placed(grid, scope, o.layout) },
    selection: { ...(o.selection.card ? { card: o.selection.card } : {}), ...(o.selection.binding ? { binding: o.selection.binding } : {}) },
    labels: o.labels,
  };
}
