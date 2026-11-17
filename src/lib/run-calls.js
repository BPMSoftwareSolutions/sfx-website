// @ts-check
/**
 * A run's calls, from its own kept evidence (docs/compose-orchestration-plan.md 3 and 7.2; Ring 0): what a run called,
 * from which operation, in which order, as its retained events answered them (external/sfx-api/event v2). Pure: no read,
 * no policy (G1); the caller hands the run's events, already held to their contract by the API client.
 *
 *   runCalls(events)   the calls as a tree in cursor order, each with the operation that made it (its invoking cell),
 *                      its parent call and its disposition; and each executed capability's operations in its graph's
 *                      order (execution-graph-captured.v1), each a step or a call
 *   localName          an operation's name within its capability (the operation id without the capability's prefix)
 *   executionOf        the executed capability a key names: 'root' (the run's own capability) or a call's cursor
 *   findExecution      the first executed capability of the run (the root, then calls in cursor order) whose capability
 *                      is one of the given ids
 *
 * A cell is a step or a call: a call is a cell that a nested invocation of this execution names as its invokingCellId;
 * every other operation of the execution is a step (slice 1, decision 1). An operation is a top-level cell of one of the
 * graph's scenarios (its parent is a scenario cell); a cell inside an operation (an expression's fields) is that
 * operation's own work. Order is the graph's: scenarios from the entry one along its selection edges, and each
 * scenario's operations along its sequence edges; nothing is sorted by name. Nothing here is invented: an execution
 * whose graph the run did not keep has no operations (graph false), and its calls are still drawn from its invocations.
 */

/** The kinds of retained event this module reads (external/sfx-api/event v2). */
const ADMITTED = 'run.admitted';
const INVOKED = 'nested-capability-invocation.v1';
const GRAPH = 'execution-graph-captured.v1';
const RETURNED = 'execution-outcome-returned.v1';
/** A cell's id is cell:<altitude>:<the operation's id>. */
const CELL_PREFIX = /^cell:[a-z]+:/;
/** A cell's authority is operation:<the port's platform>. */
const AUTHORITY_PREFIX = /^operation:/;

/**
 * @typedef {{eventId?: string, cursor: number, at: string, kind: string, payload: Record<string, any>}} RunEvent
 *   One retained event as external/sfx-api/event v2 holds it.
 * @typedef {{disposition: string, outcomeVariant?: string, outcomeContractId?: string, cursor: number, at: string}} Returned
 *   What a root's execution-outcome-returned.v1 answered.
 * @typedef {{
 *   cursor: number, at: string, capabilityId: string, namespaceId?: string, scenarioId?: string,
 *   rootExecutionId: string, parentRootExecutionId?: string, invokingCellId?: string, invokingCellExecutionId?: string, operationId?: string,
 *   parent: number | null, depth: number, children: number[], returned?: Returned,
 * }} Call
 *   One call (a nested-capability-invocation.v1 event, identified by its cursor): the capability it reached, the operation
 *   that made it (its invoking cell, without the cell prefix), its parent call (null: the run's own capability made it),
 *   its depth (1 for a call the run's own capability made), the calls it made in turn, and its return when kept.
 * @typedef {{cellId: string, operationId: string, scenario: string, port: string, role: 'step'|'call', calls: number[]}} Operation
 *   One operation of an executed capability: its cell, its id, the scenario cell it belongs to, its port's platform (the
 *   cell's authority without its operation: prefix), and the calls it made in this run (cursor order; a call when any).
 * @typedef {{
 *   key: string, capabilityId: string, namespaceId?: string, scenarioId?: string, rootExecutionId: string,
 *   call: number | null, graph: boolean, graphDigest?: string, operations: Operation[], calls: number[], returned?: Returned,
 * }} Execution
 *   One executed capability: the run's own (key 'root', call null) or the one a call reached (key its cursor), its graph
 *   when kept, its operations in graph order, and the calls it made, in cursor order.
 * @typedef {{
 *   root: Execution, calls: Call[], executions: Execution[], startedAt: string | null, endedAt: string | null,
 * }} RunCalls
 *   The run's calls in cursor order, every executed capability (the root first, then each call's in cursor order), and the
 *   first and last kept event's time (the facade's).
 */

/** @param {unknown} v @returns {v is string} */
const isText = (v) => typeof v === 'string' && v.length > 0;

/** An operation id from its cell id. @param {string} cellId */
export const operationOf = (cellId) => cellId.replace(CELL_PREFIX, '');

/** A port's platform from a cell's authority. @param {string} authorityId */
export const platformOf = (authorityId) => authorityId.replace(AUTHORITY_PREFIX, '');

/**
 * An operation's name within its capability: its id without the capability's own prefix (`<capabilityId>.`). A promoted
 * capability's operation ids are identity-mapped from its source's, so two capabilities' operations are matched by it.
 * @param {string} operationId @param {string} capabilityId
 */
export const localName = (operationId, capabilityId) => (operationId.startsWith(`${capabilityId}.`) ? operationId.slice(capabilityId.length + 1) : operationId);

/**
 * The operations of one captured graph in the graph's order: its scenarios from the entry one along the selection edges
 * (then any scenario no selection reaches, in the graph's own order), and within each scenario its operations along the
 * sequence edges (a topological order, ties in the graph's own order). An operation is a cell whose parent is a scenario
 * cell; its role is filled in by the caller.
 * @param {{cells?: any[], edges?: any[]}} graph @param {string | undefined} entry the scenario id the execution entered, when named
 * @returns {Omit<Operation, 'role'|'calls'>[]}
 */
function graphOperations(graph, entry) {
  const cells = Array.isArray(graph.cells) ? graph.cells.filter((c) => c && isText(c.cellId)) : [];
  const edges = Array.isArray(graph.edges) ? graph.edges.filter((e) => e && isText(e.from?.cellId) && isText(e.to?.cellId)) : [];
  const scenarios = cells.filter((c) => c.kind === 'scenario').map((c) => c.cellId);
  const isScenario = new Set(scenarios);
  const selections = edges.filter((e) => e.kind === 'selection' && isScenario.has(e.from.cellId) && isScenario.has(e.to.cellId) && e.from.cellId !== e.to.cellId);
  const named = entry ? scenarios.find((s) => s === `cell:scenario:${entry}`) : undefined;
  const first = named ?? scenarios.find((s) => !selections.some((e) => e.to.cellId === s)) ?? scenarios[0];
  /** @type {string[]} */
  const order = [];
  const queue = first ? [first] : [];
  while (queue.length) {
    const s = /** @type {string} */ (queue.shift());
    if (order.includes(s)) continue;
    order.push(s);
    for (const e of selections) if (e.from.cellId === s && !order.includes(e.to.cellId)) queue.push(e.to.cellId);
  }
  for (const s of scenarios) if (!order.includes(s)) order.push(s);
  return order.flatMap((scenario) => {
    const ops = cells.filter((c) => c.parentCellId === scenario && c.kind !== 'scenario');
    const ids = new Set(ops.map((c) => c.cellId));
    const sequence = edges.filter((e) => e.kind === 'sequence' && ids.has(e.from.cellId) && ids.has(e.to.cellId) && e.from.cellId !== e.to.cellId);
    const incoming = new Map(ops.map((c) => [c.cellId, sequence.filter((e) => e.to.cellId === c.cellId).length]));
    /** @type {any[]} */
    const sorted = [];
    const placed = new Set();
    while (sorted.length < ops.length) {
      const next = ops.find((c) => !placed.has(c.cellId) && incoming.get(c.cellId) === 0) ?? ops.find((c) => !placed.has(c.cellId));
      placed.add(next.cellId);
      sorted.push(next);
      for (const e of sequence) if (e.from.cellId === next.cellId) incoming.set(e.to.cellId, (incoming.get(e.to.cellId) ?? 1) - 1);
    }
    return sorted.map((c) => ({ cellId: c.cellId, operationId: operationOf(c.cellId), scenario, port: platformOf(isText(c.authorityId) ? c.authorityId : '') }));
  });
}

/**
 * The run's calls and executed capabilities, from its retained events (any order; read by cursor). Events of other
 * kinds are not read.
 * @param {readonly RunEvent[]} events
 * @returns {RunCalls}
 */
export function runCalls(events) {
  const kept = [...events].filter((e) => e && Number.isInteger(e.cursor) && e.payload && typeof e.payload === 'object').sort((a, b) => a.cursor - b.cursor);
  const admitted = kept.find((e) => e.kind === ADMITTED);
  const invocations = kept.filter((e) => e.kind === INVOKED && isText(e.payload.capabilityId) && isText(e.payload.rootExecutionId));
  const graphs = kept.filter((e) => e.kind === GRAPH && isText(e.payload.rootExecutionId));
  const returns = kept.filter((e) => e.kind === RETURNED && isText(e.payload.rootExecutionId));
  const nested = new Set(invocations.map((e) => e.payload.rootExecutionId));
  // The run's own execution: the graph no call reached, else the parent the first call names.
  const rootGraph = graphs.find((e) => !nested.has(e.payload.rootExecutionId));
  const rootExecutionId = rootGraph?.payload.rootExecutionId ?? invocations.find((e) => !nested.has(e.payload.parentRootExecutionId))?.payload.parentRootExecutionId ?? '';
  /** @param {string} id @returns {Returned | undefined} */
  const returnOf = (id) => {
    const e = returns.find((r) => r.payload.rootExecutionId === id);
    if (!e || !isText(e.payload.disposition)) return undefined;
    return {
      disposition: e.payload.disposition,
      ...(isText(e.payload.outcomeVariant) ? { outcomeVariant: e.payload.outcomeVariant } : {}),
      ...(isText(e.payload.outcomeContractId) ? { outcomeContractId: e.payload.outcomeContractId } : {}),
      cursor: e.cursor,
      at: e.at,
    };
  };

  const byRoot = new Map(invocations.map((e) => [e.payload.rootExecutionId, e.cursor]));
  /** @type {Call[]} */
  const calls = invocations.map((e) => {
    const p = e.payload;
    const parent = isText(p.parentRootExecutionId) ? byRoot.get(p.parentRootExecutionId) ?? null : null;
    return {
      cursor: e.cursor,
      at: e.at,
      capabilityId: p.capabilityId,
      ...(isText(p.namespaceId) ? { namespaceId: p.namespaceId } : {}),
      ...(isText(p.scenarioId) ? { scenarioId: p.scenarioId } : {}),
      rootExecutionId: p.rootExecutionId,
      ...(isText(p.parentRootExecutionId) ? { parentRootExecutionId: p.parentRootExecutionId } : {}),
      ...(isText(p.invokingCellId) ? { invokingCellId: p.invokingCellId, operationId: operationOf(p.invokingCellId) } : {}),
      ...(isText(p.invokingCellExecutionId) ? { invokingCellExecutionId: p.invokingCellExecutionId } : {}),
      parent: parent !== undefined && parent !== e.cursor ? parent : null,
      depth: 1,
      children: [],
      ...(returnOf(p.rootExecutionId) ? { returned: returnOf(p.rootExecutionId) } : {}),
    };
  });
  const byCursor = new Map(calls.map((c) => [c.cursor, c]));
  for (const c of calls) {
    if (c.parent !== null) byCursor.get(c.parent)?.children.push(c.cursor);
    let depth = 1;
    for (let p = c.parent, guard = 0; p !== null && guard < calls.length; guard++) {
      depth++;
      p = byCursor.get(p)?.parent ?? null;
    }
    c.depth = depth;
  }

  /**
   * @param {string} key @param {string} capabilityId @param {string | undefined} namespaceId @param {string | undefined} scenarioId
   * @param {string} executionId @param {number | null} call
   * @returns {Execution}
   */
  const execution = (key, capabilityId, namespaceId, scenarioId, executionId, call) => {
    const graph = graphs.find((e) => e.payload.rootExecutionId === executionId);
    const made = calls.filter((c) => c.parentRootExecutionId === executionId);
    const operations = graph
      ? graphOperations(graph.payload, scenarioId).map((op) => {
          const from = made.filter((c) => c.invokingCellId === op.cellId).map((c) => c.cursor);
          return { ...op, role: /** @type {'step'|'call'} */ (from.length ? 'call' : 'step'), calls: from };
        })
      : [];
    const returned = returnOf(executionId);
    return {
      key,
      capabilityId,
      ...(namespaceId ? { namespaceId } : {}),
      ...(scenarioId ? { scenarioId } : {}),
      rootExecutionId: executionId,
      call,
      graph: !!graph,
      ...(graph && isText(graph.payload.canonicalGraphDigest) ? { graphDigest: graph.payload.canonicalGraphDigest } : {}),
      operations,
      calls: made.map((c) => c.cursor),
      ...(returned ? { returned } : {}),
    };
  };
  const subject = admitted?.payload.capability;
  const root = execution(
    'root',
    isText(subject?.subject) ? subject.subject : '',
    isText(subject?.namespace) ? subject.namespace : undefined,
    undefined,
    rootExecutionId,
    null
  );
  const executions = [root, ...calls.map((c) => execution(String(c.cursor), c.capabilityId, c.namespaceId, c.scenarioId, c.rootExecutionId, c.cursor))];
  return { root, calls, executions, startedAt: kept[0]?.at ?? null, endedAt: kept.at(-1)?.at ?? null };
}

/**
 * The executed capability a key names: 'root' or a call's cursor (as a number or its text).
 * @param {RunCalls} run @param {string | number} key
 * @returns {Execution | undefined}
 */
export const executionOf = (run, key) => run.executions.find((x) => x.key === String(key));

/**
 * The first executed capability of the run (the root, then each call's, in cursor order) whose capability is one of
 * these, in the order given (the first id that has one wins).
 * @param {RunCalls} run @param {readonly string[]} capabilityIds
 * @returns {Execution | undefined}
 */
export function findExecution(run, capabilityIds) {
  for (const id of capabilityIds) {
    const found = run.executions.find((x) => x.capabilityId === id);
    if (found) return found;
  }
  return undefined;
}

/**
 * The call a whole run is derived from: the root's own call that reached the capability the run's output names as what
 * produced its outcome (the last, when the root reached it more than once). Undefined when the output names no
 * capability the root called: the run's work is then its own capability's.
 * @param {RunCalls} run @param {unknown} producer what the output names, as read
 * @returns {Call | undefined}
 */
export function producerCall(run, producer) {
  if (typeof producer !== 'string') return undefined;
  return run.calls.filter((c) => c.parent === null && c.capabilityId === producer).at(-1);
}

/**
 * What a composition derived from a run binds (docs/composition-by-reference.md): for the whole run ('root'), the root's
 * call to what its output names as the producer of its outcome (producerCall), else null, the run's own capability; for
 * a call's cursor, that call. Undefined when the run holds no such call. Nothing of the run is copied by the caller: it
 * names the run, this call's cursor and its capability.
 * @param {RunCalls} run @param {'root' | number} key @param {unknown} producer what the run's output names, as read
 * @returns {Call | null | undefined}
 */
export function derivedCall(run, key, producer) {
  if (key === 'root') return producerCall(run, producer) ?? null;
  return run.calls.find((c) => c.cursor === key);
}
