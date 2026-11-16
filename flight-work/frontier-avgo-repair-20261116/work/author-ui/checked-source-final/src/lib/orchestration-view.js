// @ts-check
/**
 * What the run page's Orchestration tab and the Capability Composer's scenario draw, made ready to draw
 * (docs/compose-orchestration-plan.md 7.4; contracts/workbench/compose/orchestration-defs.schema.json; Ring 0): every
 * box and link of a tree already placed, so views only draw. Pure: the caller reads (the run's events through
 * ./run-calls.js, the person's composition), passes the URL's state and the policy's words, metrics and bounds; nothing
 * here reads, and no policy is imported (G1).
 *
 *   kindOf             a call's kind from its calling cell's port: the estate's kind and its word, icon and tone as
 *                      policy/workbench compose.callKinds maps the platform, or the platform itself when it maps none
 *   tidyLayout         a tidy tree, left to right: each node a box of its rows, each child to the right of its parent,
 *                      stacked in order; a child two rows call is placed once and linked from both
 *   orchestrationView  the Orchestration tab (orchestration-defs orchestration): the run's own capability and every call
 *                      under an open card as cards, each open card's rows (its calls in cursor order, or with its steps
 *                      shown, its operations in graph order), the links, the kinds drawn, and the derive sheet
 *   scenarioView       a composition's scenario (orchestration-defs scenarioView): its operations in order, each claim
 *                      with its card, the one segment, and the tree of the composition and the cards its claims name
 *   operationView      one operation, inspected (orchestration-defs operationView)
 *   comparisonView     the claims beside another run's calls (orchestration-defs comparison)
 *   scenarioSummary    the scenario as the composition's frame names it (orchestration-defs scenarioSummary)
 *
 * URL state: open names the deepest open card (it and its ancestors are open; the run's own capability always is);
 * steps the card whose steps are shown (it is open too); derive the call the derive sheet starts from. A key the run does
 * not hold is ignored, never guessed at.
 */
import { calleesOf, compareClaims } from './composition-derive.js';
import { executionOf, findExecution, localName } from './run-calls.js';

/** @typedef {import('./run-calls.js').RunCalls} RunCalls */
/** @typedef {import('./run-calls.js').Execution} Execution */
/** @typedef {import('./run-calls.js').Call} Call */
/** @typedef {import('./composition.js').Candidate} Candidate */
/** @typedef {import('./composition.js').Scenario} Scenario */
/** @typedef {import('./composition-derive.js').Comparison} Comparison */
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
 *   runId: string, open?: string, steps?: string, derive?: number, kinds: CallKinds, metrics: TreeMetrics, callsMax: number,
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
  const derive = o.derive !== undefined ? deriveSheet(run, o.derive) : undefined;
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
 * The derive sheet for one call: the capability it reached, the operation that made it, and what the composition will
 * carry (its operations, steps and calls, and the capabilities its calls reached), or why it cannot be derived.
 * Undefined when the run holds no such call.
 * @param {RunCalls} run @param {number} cursor
 */
export function deriveSheet(run, cursor) {
  const call = run.calls.find((c) => c.cursor === cursor);
  if (!call) return undefined;
  const parent = call.parent === null ? run.root : executionOf(run, call.parent);
  const base = {
    call: cursor,
    capabilityId: call.capabilityId,
    ...(call.operationId ? { operationId: call.operationId, local: localName(call.operationId, parent?.capabilityId ?? '') } : {}),
  };
  const d = calleesOf(run, cursor);
  if ('error' in d) return { ...base, derivable: false, refusal: d.error };
  const ops = d.execution.operations;
  return { ...base, derivable: true, counts: { operations: ops.length, steps: ops.filter((op) => op.role === 'step').length, calls: ops.filter((op) => op.role === 'call').length, callees: d.callees.length } };
}

/**
 * The scenario as the composition's frame names it: where it was derived from and its counts. Undefined without one.
 * @param {Pick<Candidate, 'scenario'>} candidate
 */
export function scenarioSummary(candidate) {
  const s = candidate.scenario;
  if (!s) return undefined;
  const calls = s.operations.filter((op) => op.role === 'call');
  return {
    derivedFrom: { runId: s.derivedFrom.runId, call: s.derivedFrom.call, capabilityId: s.derivedFrom.capabilityId },
    operations: s.operations.length,
    steps: s.operations.length - calls.length,
    calls: calls.length,
    claims: calls.filter((op) => op.claim).length,
  };
}

/**
 * A claim as drawn: its card's capability as the composition pins it, and the call that showed it.
 * @param {Candidate} candidate @param {NonNullable<import('./composition.js').ScenarioOperation['claim']>} claim
 */
function claimOf(candidate, claim) {
  const card = candidate.cards.find((c) => c.id === claim.card);
  const cap = card?.capability;
  return {
    card: claim.card,
    capabilityId: claim.capabilityId,
    ...(cap?.revision ? { revision: cap.revision } : {}),
    ...(cap?.definitionDigest ? { definitionDigest: cap.definitionDigest } : {}),
    ...(cap?.name ? { name: cap.name } : {}),
    shownBy: { runId: claim.shownBy.runId, call: claim.shownBy.call },
  };
}

/**
 * A composition's scenario, ready to draw (orchestration-defs scenarioView): where it was derived from (and whether the
 * viewer read it), the one segment, every operation in order with its position, role, port, kind (a call) and claim, the
 * counts, and the tree: the composition's box with a row per operation, and each card the claims name, placed once to
 * its right and linked from every call that claims it. Undefined without a scenario.
 * @param {Candidate} candidate
 * @param {{kinds: CallKinds, metrics: TreeMetrics, viewer?: string, inside?: ReadonlyMap<string, number>}} o
 *   inside: each claimed card's calls inside, as the derivation run showed them, when the caller read it
 */
export function scenarioView(candidate, o) {
  const s = candidate.scenario;
  if (!s) return undefined;
  const own = s.derivedFrom.capabilityId;
  const operations = s.operations.map((op, i) => ({
    id: op.id,
    position: i + 1,
    operationId: op.operationId,
    local: localName(op.operationId, own),
    role: op.role,
    port: op.port,
    ...(op.role === 'call' ? { kind: kindOf(op.port, o.kinds) } : {}),
    ...(op.claim ? { claim: claimOf(candidate, op.claim) } : {}),
  }));
  /** @type {Map<string, TreeNode['children'][number]>} */
  const children = new Map();
  s.operations.forEach((op, i) => {
    if (!op.claim) return;
    const at = children.get(op.claim.card);
    if (at) at.rows.push(i);
    else children.set(op.claim.card, { rows: [i], node: { key: op.claim.card, rows: 0, foot: (o.inside?.get(op.claim.card) ?? 0) > 0, children: [] } });
  });
  const placed = tidyLayout({ key: 'composition', rows: s.operations.length, foot: false, children: [...children.values()] }, o.metrics);
  const calls = s.operations.filter((op) => op.role === 'call').length;
  const box = (/** @type {string} */ key) => /** @type {Box} */ (placed.boxes.get(key));
  return {
    derivedFrom: { ...s.derivedFrom, ...(o.viewer ? { yours: o.viewer === s.derivedFrom.readBy } : {}) },
    segment: {
      capabilityId: own,
      ...(candidate.source?.capabilityId === own ? { capabilityRevision: candidate.source.capabilityRevision } : {}),
      operations: s.operations.length,
      steps: s.operations.length - calls,
      calls,
    },
    operations,
    counts: { operations: s.operations.length, steps: s.operations.length - calls, calls, claims: s.operations.filter((op) => op.claim).length, cards: children.size },
    tree: {
      composition: box('composition'),
      cards: [...children.keys()].map((card) => {
        const cap = candidate.cards.find((c) => c.id === card)?.capability;
        const inside = o.inside?.get(card);
        return { card, ...(cap ? { capabilityId: cap.capabilityId, ...(cap.revision ? { revision: cap.revision } : {}) } : {}), ...(inside !== undefined ? { inside } : {}), box: box(card) };
      }),
      links: placed.links.map((l) => {
        const k = /** @type {any} */ (operations[l.row]).kind;
        return { to: l.to, row: l.row, op: operations[l.row].id, x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, ...(k ? { port: k.port, tone: k.tone, ...(k.kind ? { kind: k.kind } : {}) } : {}) };
      }),
      extent: placed.extent,
      metrics: partsOf(o.metrics),
    },
  };
}

/**
 * One operation of the scenario, inspected (?inspect=operation&op=): its position of how many, its identity, role, port
 * and kind, its claim with the card's pin, and the segment it was copied from. Undefined when no operation has this id.
 * @param {Candidate} candidate @param {string} id @param {CallKinds} kinds
 */
export function operationView(candidate, id, kinds) {
  const s = candidate.scenario;
  const i = s ? s.operations.findIndex((op) => op.id === id) : -1;
  if (!s || i < 0) return undefined;
  const op = s.operations[i];
  const own = s.derivedFrom.capabilityId;
  return {
    id: op.id,
    position: i + 1,
    total: s.operations.length,
    operationId: op.operationId,
    local: localName(op.operationId, own),
    role: op.role,
    port: op.port,
    ...(op.role === 'call' ? { kind: kindOf(op.port, kinds) } : {}),
    ...(op.claim ? { claim: claimOf(candidate, op.claim) } : {}),
    segment: { capabilityId: own, ...(candidate.source?.capabilityId === own ? { capabilityRevision: candidate.source.capabilityRevision } : {}) },
  };
}

/**
 * The claims beside another run's calls (?compare=): that run's first execution of one of these capabilities (the
 * promoted capability first, then the source), each claim equal, differing (with what it called) or missing, and the
 * calls it made where no claim is. State none when the run executed none of them; the caller says unavailable,
 * needs-identity or disabled when the run could not be read.
 * @param {Scenario} scenario @param {RunCalls} run @param {string} runId @param {readonly string[]} capabilityIds
 */
export function comparisonView(scenario, run, runId, capabilityIds) {
  const execution = findExecution(run, capabilityIds);
  if (!execution) return { runId, state: 'none' };
  /** @type {Comparison} */
  const compared = compareClaims(scenario, run, execution);
  return { runId, state: 'ok', ...compared };
}
