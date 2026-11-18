// @ts-check
/**
 * What the run page's Orchestration tab draws, made ready to draw
 * (docs/compose-orchestration-plan.md 7.4; contracts/workbench/compose/orchestration-defs.schema.json; Ring 0): every
 * box and link of a tree already placed, so views only draw. Pure: the caller reads (the run's events through
 * ./run-calls.js), passes the URL's state and the policy's words, metrics and bounds; nothing
 * here reads, and no policy is imported (G1).
 *
 *   kindOf             a call's kind from its calling cell's port: the estate's kind and its word, icon and tone as
 *                      policy/workbench compose.callKinds maps the platform, or the platform itself when it maps none
 *   tidyLayout         a tidy tree, left to right: each node a box of its rows, each child to the right of its parent,
 *                      stacked in order; a child two rows call is placed once and linked from both
 *   orchestrationView  the Orchestration tab (orchestration-defs orchestration): the run's own capability and every call
 *                      under an open card as cards, each open card's rows (its calls in cursor order, or with its steps
 *                      shown, its operations in graph order), the links, the kinds drawn, and the derive sheet
 *
 * URL state: open names the deepest open card (it and its ancestors are open; the run's own capability always is);
 * steps the card whose steps are shown (it is open too); derive the call the derive sheet starts from. A key the run does
 * not hold is ignored, never guessed at.
 */
import { derivedCapabilities, executionOf, localName } from './run-calls.js';
import { nextIds } from './composition.js';

/** @typedef {import('./run-calls.js').RunCalls} RunCalls */
/** @typedef {import('./run-calls.js').Execution} Execution */
/** @typedef {import('./run-calls.js').Call} Call */
/**
 * @typedef {'positive'|'neutral'|'caution'|'negative'} Tone
 * @typedef {{word: string, icon: string, tone: Tone}} KindWords
 * @typedef {{platforms: Readonly<Record<string, string>>, kinds: Readonly<Record<string, KindWords>>, unmapped: {icon: string, tone: Tone}}} CallKinds
 *   policy/workbench compose.callKinds: the calling cell's port platform to the estate's kind, each kind's word, icon
 *   and tone, and how a platform no entry maps is drawn.
 * @typedef {{width: number, gap: number, head: number, row: number, foot: number, vgap: number}} TreeMetrics
 *   policy/workbench compose.tree: a card's width, the gap between columns, a card's head, one row, its foot and the gap
 *   between stacked cards, in CSS pixels.
 * @typedef {{port: string, word: string, icon: string, tone: Tone, kind?: string}} Kind
 *   A call's kind as drawn: kind is the estate's kind when policy maps the port; otherwise the word is the port itself.
 * @typedef {{x: number, y: number, w: number, h: number}} Box
 * @typedef {{key: string, rows: number, foot: boolean, children: {rows: number[], node: TreeNode}[]}} TreeNode
 *   A node to place: its key, how many rows it draws, whether it draws a foot, and its children, each linked from the
 *   rows (indices into this node's rows) that call it.
 * @typedef {{from: string, to: string, row: number, x1: number, y1: number, x2: number, y2: number}} PlacedLink
 * @typedef {{boxes: Map<string, Box>, links: PlacedLink[], extent: {width: number, height: number}}} Placed
 */

/**
 * A call's kind from its calling cell's port platform.
 * @param {string} port @param {CallKinds} callKinds
 * @returns {Kind}
 */
export function kindOf(port, callKinds) {
  const kind = Object.hasOwn(callKinds.platforms, port) ? callKinds.platforms[port] : undefined;
  const words = kind !== undefined && Object.hasOwn(callKinds.kinds, kind) ? callKinds.kinds[kind] : undefined;
  if (kind === undefined || !words) return { port, word: port, icon: callKinds.unmapped.icon, tone: callKinds.unmapped.tone };
  return { port, kind, word: words.word, icon: words.icon, tone: words.tone };
}

/**
 * A tidy tree, left to right: a node's box is its head, a row per row and its foot; its children sit one column to the
 * right, stacked in order from the node's top, each below the last child's subtree. A link runs from the middle of the
 * row that calls a child to the middle of the child's head. A node placed once is not placed again: a later row that
 * calls it gets a link only.
 * @param {TreeNode} root @param {TreeMetrics} m
 * @returns {Placed}
 */
export function tidyLayout(root, m) {
  /** @type {Map<string, Box>} */
  const boxes = new Map();
  /** @type {PlacedLink[]} */
  const links = [];
  /** @param {TreeNode} node @param {number} depth @param {number} y @returns {number} the bottom of its subtree */
  const place = (node, depth, y) => {
    const box = { x: depth * (m.width + m.gap), y, w: m.width, h: m.head + node.rows * m.row + (node.foot ? m.foot : 0) };
    boxes.set(node.key, box);
    let bottom = y + box.h;
    let next = y;
    for (const child of node.children) {
      const placedBefore = boxes.has(child.node.key);
      const below = placedBefore ? next : place(child.node, depth + 1, next);
      const to = /** @type {Box} */ (boxes.get(child.node.key));
      for (const row of child.rows) links.push({ from: node.key, to: child.node.key, row, x1: box.x + box.w, y1: y + m.head + row * m.row + m.row / 2, x2: to.x, y2: to.y + m.head / 2 });
      if (!placedBefore) {
        bottom = Math.max(bottom, below);
        next = below + m.vgap;
      }
    }
    return bottom;
  };
  const height = place(root, 0, 0);
  const width = Math.max(...[...boxes.values()].map((b) => b.x + b.w));
  return { boxes, links, extent: { width, height } };
}

/** Milliseconds from one instant to another (the facade's times). @param {string | null} from @param {string} at */
const offsetOf = (from, at) => (from ? Math.max(0, Date.parse(at) - Date.parse(from)) : 0);

/** The keys of an execution and its ancestors. @param {RunCalls} run @param {string} key @returns {string[]} */
function pathTo(run, key) {
  const byCursor = new Map(run.calls.map((c) => [String(c.cursor), c]));
  /** @type {string[]} */
  const path = [];
  for (let at = byCursor.get(key), guard = 0; at && guard <= run.calls.length; guard++) {
    path.push(String(at.cursor));
    at = at.parent === null ? undefined : byCursor.get(String(at.parent));
  }
  return [...path, 'root'];
}

/** Every call under an execution, recursively. @param {RunCalls} run @param {Execution} x */
function insideOf(run, x) {
  const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
  let n = 0;
  const queue = [...x.calls];
  while (queue.length) {
    const c = byCursor.get(/** @type {number} */ (queue.shift()));
    if (!c) continue;
    n++;
    queue.push(...c.children);
  }
  return n;
}

/**
 * The Orchestration tab's view data (orchestration-defs orchestration): the run's own capability and every call under
 * an open card, each drawn as a card; an open card's rows are its calls in cursor order, or with its steps shown (a
 * graph kept), its operations in graph order with each call operation's calls; the links between them; the kinds drawn;
 * and, with derive, the sheet for that call. Calls past callsMax are not drawn and the view says it was cut (X4).
 * @param {RunCalls} run
 * @param {{
 *   runId: string, open?: string, steps?: string, derive?: number | 'root', kinds: CallKinds, metrics: TreeMetrics, callsMax: number,
 *   objective?: string, titleMaxChars?: number,
 *   pins?: ReadonlyMap<string, {revision?: string, definitionDigest?: string}>,
 * }} o
 */
export function orchestrationView(run, o) {
  const known = (/** @type {string | undefined} */ key) => (key !== undefined && executionOf(run, key) ? key : undefined);
  const openKey = known(o.open) ?? 'root';
  const stepsKey = known(o.steps);
  const open = new Set([...pathTo(run, openKey), ...(stepsKey ? pathTo(run, stepsKey) : [])]);
  const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
  const started = run.startedAt;
  /** @type {Map<string, Kind>} */
  const drawnKinds = new Map();
  /** @param {string} port */
  const kind = (port) => {
    const k = kindOf(port, o.kinds);
    drawnKinds.set(k.kind ?? `port:${k.port}`, k);
    return k;
  };
  /** @param {Call} c */
  const callRef = (c) => ({ cursor: c.cursor, capabilityId: c.capabilityId, offsetMs: offsetOf(started, c.at) });

  /** @type {any[]} */
  const cards = [];
  let drawn = 0;
  let truncated = false;
  /** @param {Execution} x @returns {TreeNode} */
  const node = (x) => {
    drawn++;
    const isOpen = open.has(x.key);
    const showSteps = isOpen && stepsKey === x.key && x.graph;
    const position = new Map(x.operations.map((op, i) => [op.operationId, i + 1]));
    const portOf = new Map(x.operations.map((op) => [op.operationId, op.port]));
    /** @type {any[]} */
    const rows = [];
    if (isOpen && showSteps) {
      for (const [i, op] of x.operations.entries()) {
        const calls = op.calls.map((cursor) => /** @type {Call} */ (byCursor.get(cursor)));
        rows.push({ position: i + 1, role: op.role, operationId: op.operationId, local: localName(op.operationId, x.capabilityId), port: op.port, ...(op.role === 'call' ? { kind: kind(op.port) } : {}), calls: calls.map(callRef) });
      }
    } else if (isOpen) {
      for (const cursor of x.calls) {
        const c = /** @type {Call} */ (byCursor.get(cursor));
        const port = c.operationId ? portOf.get(c.operationId) : undefined;
        rows.push({
          ...(c.operationId && position.has(c.operationId) ? { position: position.get(c.operationId) } : {}),
          role: 'call',
          ...(c.operationId ? { operationId: c.operationId, local: localName(c.operationId, x.capabilityId) } : {}),
          ...(port !== undefined ? { port, kind: kind(port) } : {}),
          calls: [callRef(c)],
        });
      }
    }
    const steps = x.operations.filter((op) => op.role === 'step').length;
    const foot = (!isOpen && x.calls.length > 0) || (isOpen && !showSteps && steps > 0);
    const pin = o.pins?.get(x.capabilityId);
    const parent = x.call === null ? undefined : byCursor.get(x.call);
    const parentExecution = parent && parent.parent !== null ? executionOf(run, parent.parent) : run.root;
    const callPort = parent?.operationId ? parentExecution?.operations.find((op) => op.operationId === parent.operationId)?.port : undefined;
    const card = {
      key: x.key,
      capabilityId: x.capabilityId,
      ...(x.namespaceId ? { namespaceId: x.namespaceId } : {}),
      ...(pin?.revision ? { revision: pin.revision } : {}),
      ...(pin?.definitionDigest ? { definitionDigest: pin.definitionDigest } : {}),
      ...(parent
        ? {
            call: {
              cursor: parent.cursor,
              ...(parent.operationId ? { operationId: parent.operationId, local: localName(parent.operationId, parentExecution?.capabilityId ?? '') } : {}),
              ...(callPort !== undefined ? { port: callPort, kind: kind(callPort) } : {}),
              at: parent.at,
              offsetMs: offsetOf(started, parent.at),
            },
          }
        : {}),
      ...(x.returned ? { returned: { disposition: x.returned.disposition, ...(x.returned.outcomeVariant ? { outcomeVariant: x.returned.outcomeVariant } : {}), ...(x.returned.outcomeContractId ? { outcomeContractId: x.returned.outcomeContractId } : {}) } } : {}),
      graph: x.graph,
      counts: { operations: x.operations.length, steps, calls: x.calls.length },
      inside: insideOf(run, x),
      open: isOpen,
      steps: showSteps,
      ...(foot ? { foot: isOpen ? 'steps' : 'inside' } : {}),
      rows,
    };
    cards.push(card);
    /** @type {TreeNode['children']} */
    const children = [];
    if (isOpen) {
      rows.forEach((row, i) => {
        for (const ref of row.calls) {
          const child = executionOf(run, ref.cursor);
          if (!child) continue;
          if (drawn >= o.callsMax + 1) {
            truncated = true;
            continue;
          }
          const existing = children.find((ch) => ch.node.key === child.key);
          if (existing) existing.rows.push(i);
          else children.push({ rows: [i], node: node(child) });
        }
      });
    }
    return { key: x.key, rows: rows.length, foot, children };
  };
  const tree = node(run.root);
  const placed = tidyLayout(tree, o.metrics);
  const kindOfLink = (/** @type {PlacedLink} */ l) => cards.find((c) => c.key === l.to)?.call?.kind;
  const derive = o.derive !== undefined ? deriveSheet(run, o.derive, { ...(o.objective ? { objective: o.objective } : {}), ...(o.titleMaxChars ? { titleMaxChars: o.titleMaxChars } : {}) }) : undefined;
  return {
    runId: o.runId,
    capabilityId: run.root.capabilityId,
    ...(started ? { startedAt: started } : {}),
    counts: { calls: run.calls.length, capabilities: new Set(run.calls.map((c) => c.capabilityId)).size, depth: Math.max(0, ...run.calls.map((c) => c.depth)) },
    open: openKey,
    ...(stepsKey ? { steps: stepsKey } : {}),
    cards: cards.map((c) => ({ ...c, box: /** @type {Box} */ (placed.boxes.get(c.key)) })),
    links: placed.links.map((l) => {
      const k = kindOfLink(l);
      return { ...l, ...(k ? { port: k.port, tone: k.tone, ...(k.kind ? { kind: k.kind } : {}) } : {}) };
    }),
    extent: placed.extent,
    metrics: partsOf(o.metrics),
    kinds: [...drawnKinds.values()],
    ...(derive ? { derive } : {}),
    ...(truncated ? { truncated: true } : {}),
  };
}

/** Where a placed box's parts sit (orchestration-defs metrics): its head, each row and its foot. @param {TreeMetrics} m */
const partsOf = (m) => ({ head: m.head, row: m.row, foot: m.foot });

/**
 * The derive sheet (?derive=root or a call's cursor; docs/composition-lifecycle.md 2.3): the scope (the whole run, or a
 * call with the operation that made it), every capability card a composition derived from it places, each once, in the
 * order it was first called (./run-calls.js derivedCapabilities), and how it will be wired (option C): the scope's own
 * capability, the first card of a new composition, takes the composition's input, and every other card is inside it.
 * The title a person keeps or changes: for the whole run, the objective it was asked (the person's own words, or its
 * answer's), cut to the title's bound; else the scope's capability. Nothing of the run or of a capability's declaration
 * is copied. Undefined when the run holds no such call.
 * @param {RunCalls} run @param {number | 'root'} key @param {{objective?: string, titleMaxChars?: number}} [o]
 */
export function deriveSheet(run, key, o = {}) {
  const derived = derivedCapabilities(run, key);
  if (!derived) return undefined;
  const call = derived.call;
  const parent = call ? (call.parent === null ? run.root : executionOf(run, call.parent)) : undefined;
  const asked = key === 'root' && o.objective ? o.objective.replace(/\s+/g, ' ').trim() : '';
  return {
    call: key,
    capabilityId: derived.capabilityId,
    ...(call?.operationId ? { operationId: call.operationId, local: localName(call.operationId, parent?.capabilityId ?? '') } : {}),
    capabilities: derived.capabilities.map((c) => c.capabilityId),
    wiring: { takes: derived.capabilityId, card: nextIds({ card: 0, binding: 0 }).card, inside: derived.capabilities.length - 1 },
    title: (asked || derived.capabilityId).slice(0, o.titleMaxChars ?? Infinity),
  };
}
