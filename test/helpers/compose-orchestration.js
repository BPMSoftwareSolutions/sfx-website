// @ts-check
/**
 * The compose orchestration concern of the shared crawl (contracts/observed/compose-orchestration v1;
 * docs/compose-orchestration-plan.md 7.2, 9): every derivation case of test/fixtures/composition-promotion-cases is read,
 * derived, edited, compared and placed by the foundation's Ring 0 (src/lib/run-calls.js, composition-derive.js,
 * composition.js, composition-proposal.js, orchestration-view.js) and measured here by computations of the observer's
 * own over the case's events, its pinned source and its stated expectation, never by restating a schema rule. Cases are
 * data; the same observations evaluate every case. A card's pin is the caller's input (the person's catalog and details
 * reads, CC3), outside what is measured, so each card here stands in with the identity the run's call names. Each case's
 * record also carries what a person sees (screens): the compose crawl drives the case through its rendered pages and
 * forms (./workbench-compose-orchestration.js) and hands its facts in.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { executionOf, runCalls } from '../../src/lib/run-calls.js';
import { applyDerivation, calleesOf, deriveScenario } from '../../src/lib/composition-derive.js';
import { captureRun, producerCall } from '../../src/lib/composition-run-capture.js';
import { bind, candidateDigest, integrityProblems, emptyCandidate, place, refused, remove, removeSegment, repin, restored, revised, unbind } from '../../src/lib/composition.js';
import { applyMeaning } from '../../src/lib/composition-proposal.js';
import { comparisonView, operationView, orchestrationView, scenarioSummary, scenarioView } from '../../src/lib/orchestration-view.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';

const INVOKED = 'nested-capability-invocation.v1';
const GRAPH = 'execution-graph-captured.v1';
/** Equal as JSON (key order kept: every value compared here is built in one order). @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The operation a cell id names: what follows cell:<altitude>:. @param {string} cellId */
const opOf = (cellId) => cellId.split(':').slice(2).join(':');

/** Whole-run relationships are measured from the native event projection, independently of captureRun/runCalls.
 * This is the root variant of the existing observer, not a second test entry point.
 * @param {(file:string,label:string,value:unknown)=>void} add @param {any} c @param {Record<string,any>|undefined} screens */
function observeRoot(add, c, screens) {
  const events = /** @type {any[]} */ (c.events);
  const reader = 'f0e1d2c3-b4a5-4697-8879-6a5b4c3d2e1f';
  const source = { runId: c.run.runId, eventsDigest: c.run.eventsDigest, readAt: c.run.readAt, readBy: reader };
  const result = captureRun(events, source);
  if ('error' in result) throw new Error(`compose orchestration case ${c.caseId}: root refused (${result.error})`);
  const capture = result.runCapture;
  const run = capture.run;
  const invocations = events.filter((e) => e.kind === INVOKED).sort((a,b) => a.cursor-b.cursor);
  const graphs = events.filter((e) => e.kind === GRAPH);
  const admission = events.find((e) => e.kind === 'run.admitted');
  const rootFromAdmission = run.root.capabilityId === admission?.payload.capability.subject && run.root.capabilityId === c.expect.capabilityId && run.root.call === null;
  const callsInCursorOrder = same(run.calls.map((x) => [x.cursor,x.capabilityId,x.rootExecutionId]), invocations.map((e) => [e.cursor,e.payload.capabilityId,e.payload.rootExecutionId]));
  const parentsFromEvidence = invocations.every((e) => {
    const call = run.calls.find((x) => x.cursor === e.cursor);
    const parent = invocations.find((p) => p.payload.rootExecutionId === e.payload.parentRootExecutionId);
    return call?.parent === (parent?.cursor ?? null) && call?.parentRootExecutionId === e.payload.parentRootExecutionId
      && call?.invokingCellId === e.payload.invokingCellId && call?.invokingCellExecutionId === e.payload.invokingCellExecutionId
      && call?.operationId === opOf(e.payload.invokingCellId);
  });
  const operationsFromEvidence = graphs.length === run.executions.length && graphs.every((g) => {
    const execution = run.executions.find((x) => x.rootExecutionId === g.payload.rootExecutionId);
    if (!execution) return false;
    const scenarios = g.payload.cells.filter((/** @type {any} */ x) => x.kind === 'scenario').map((/** @type {any} */ x) => x.cellId);
    const operations = g.payload.cells.filter((/** @type {any} */ x) => scenarios.includes(x.parentCellId) && x.kind !== 'scenario');
    const index = new Map(execution.operations.map((x,i) => [x.cellId,i]));
    return operations.length === execution.operations.length && operations.every((/** @type {any} */ x) => {
      const kept = execution.operations.find((o) => o.cellId === x.cellId);
      const made = invocations.filter((e) => e.payload.parentRootExecutionId === execution.rootExecutionId && e.payload.invokingCellId === x.cellId).map((e) => e.cursor);
      return kept?.operationId === opOf(x.cellId) && same(kept.calls,made) && kept.role === (made.length ? 'call' : 'step');
    }) && g.payload.edges.filter((/** @type {any} */ x) => x.kind === 'sequence' && index.has(x.from?.cellId) && index.has(x.to?.cellId)).every((/** @type {any} */ x) => /** @type {number} */ (index.get(x.from.cellId)) < /** @type {number} */ (index.get(x.to.cellId)));
  });
  const graphIds = [...new Set(graphs.map((g) => g.payload.canonicalGraphDigest))];
  const graphsExact = same(capture.graphs.map((g) => g.digest),graphIds) && graphs.every((g) => {
    const kept = capture.graphs.find((x) => x.digest === g.payload.canonicalGraphDigest);
    return same(kept?.cells,g.payload.cells) && same(kept?.edges,g.payload.edges)
      && run.executions.find((x) => x.rootExecutionId === g.payload.rootExecutionId)?.graphDigest === kept?.digest;
  });
  const edgeEvents = events.filter((e) => e.payload?.testimonyType === 'edge-execution-testimony.v1').sort((a,b) => a.cursor-b.cursor);
  const fields = ['sourceCellExecutionId','edgeId','destinationCellId','logicalOrder','admissionDisposition','iterationId'];
  const flowExact = same(capture.flow,edgeEvents.map((e) => Object.fromEntries([['cursor',e.cursor],...fields.filter((k) => e.payload[k] !== undefined).map((k) => [k,e.payload[k]])])));
  const candidate = revised({ ...emptyCandidate(), runCapture: capture },1);
  const digest = candidateDigest(candidate);
  const changed = (/** @type {(x:any)=>void} */ change) => { const copy=structuredClone(candidate); change(copy.runCapture); return candidateDigest(copy)!==digest; };
  const digestCoversCapture = changed((x) => { x.run.calls[0].capabilityId+='-changed'; })
    && changed((x) => { x.run.calls[0].parentRootExecutionId+='-changed'; })
    && changed((x) => { x.graphs[0].edges[0].to.portId+='-changed'; })
    && changed((x) => { x.flow[0].destinationCellId+='-changed'; })
    && changed((x) => { x.run.calls.reverse(); });
  const elsewhere = structuredClone(candidate);
  elsewhere.runCapture.source = { ...source,runId:reader,eventsDigest:`sha256:${'a'.repeat(64)}`,readAt:'2026-01-01T00:00:00.000Z',readBy:c.run.runId };
  const provenanceOutsideDigest = candidateDigest(elsewhere)===digest;
  const card = { id:'c1',kind:/** @type {const} */ ('capability'),capability:{capabilityId:'sample-added',namespaceId:'sidefx:capabilities',definitionDigest:`sha256:${'1'.repeat(64)}`,readAt:c.run.readAt,readBy:reader},contracts:[] };
  const placed=place(candidate,card,workbenchPolicy.compose);
  const removed=refused(placed)?placed:remove(placed,'c1');
  const back=restored(candidate,5);
  const editsCarryCapture=[placed,removed,back].every((x)=>!refused(x)&&same(x.runCapture,capture));
  const cleared=restored(emptyCandidate(),2);
  const captureRestorable=!('runCapture' in cleared)&&same(cleared.cards,candidate.cards)&&same(cleared.bindings,candidate.bindings)&&same(back.runCapture,capture)&&cleared.digest!==digest;
  const noAdmission=captureRun(events.filter((e)=>e.kind!=='run.admitted'),source);
  const absentGraph=graphs.find((g)=>g.payload.rootExecutionId===invocations[0].payload.rootExecutionId);
  const noGraph=captureRun(events.filter((e)=>e!==absentGraph),source);
  const orphan=captureRun(events.map((e)=>e===invocations[0]?{...e,payload:{...e.payload,parentRootExecutionId:'missing-parent'}}:e),source);
  const prefix=captureRun(events.filter((e)=>e.kind!=='run.exited'),source);
  const refusalsNamed='error' in noAdmission&&noAdmission.error==='not-found'&&'error' in noGraph&&noGraph.error==='no-graph'&&'error' in orphan&&orphan.error==='incomplete-evidence'&&'error' in prefix&&prefix.error==='incomplete-evidence';
  // The call a whole-run derivation takes its declaration from, against the events alone: the root's last call that
  // reached what the case's output names at the policy's pointer, as the case expects it; and none for a capability the
  // root never called itself, a capability only a nested call reached, a value that is no capability, or no output.
  const called = new Set(invocations.map((e) => e.payload.rootExecutionId));
  const rootExecution = invocations.map((e) => e.payload.parentRootExecutionId).find((x) => !called.has(x));
  const own = invocations.filter((e) => e.payload.parentRootExecutionId === rootExecution);
  const named = workbenchPolicy.retained.producerPointer.split('/').slice(1).reduce((/** @type {any} */ at, /** @type {string} */ key) => (at && typeof at === 'object' ? at[key] : undefined), c.run.output);
  const lastOwn = (/** @type {unknown} */ id) => own.filter((e) => e.payload.capabilityId === id).at(-1)?.cursor;
  const nestedOnly = invocations.find((e) => e.payload.parentRootExecutionId !== rootExecution && lastOwn(e.payload.capabilityId) === undefined)?.payload.capabilityId;
  const producerFromOutput = producerCall(run, named)?.cursor === lastOwn(named) && lastOwn(named) === c.expect.declaration.call
    && (c.expect.declaration.call === undefined ? c.expect.declaration.capabilityId === c.expect.capabilityId : c.expect.declaration.capabilityId === named)
    && own.every((e) => producerCall(run, e.payload.capabilityId)?.cursor === lastOwn(e.payload.capabilityId))
    && producerCall(run, 'sample-never-called') === undefined && producerCall(run, undefined) === undefined && producerCall(run, { capabilityId: named }) === undefined
    && (nestedOnly === undefined || producerCall(run, nestedOnly) === undefined);
  add('observed/compose-orchestration.schema.json',`compose orchestration case ${c.caseId}`,{
    caseId:c.caseId,mode:'root',rootFromAdmission,callsInCursorOrder,parentsFromEvidence,operationsFromEvidence,graphsExact,flowExact,
    bindingTruth:capture.bindingState===(edgeEvents.length?'flow-only':'unavailable')&&candidate.bindings.length===0&&candidate.source===undefined&&candidate.scenario===undefined,
    digestCoversCapture,provenanceOutsideDigest,editsCarryCapture,captureRestorable,refusalsNamed,producerFromOutput,...(screens?{screens}:{}),views:{candidate},
  });
}

/**
 * A graph's operations in order, by an independent walk: the scenarios from the entry one breadth first along the
 * selection edges (then any other, in the graph's order), and within each scenario the chain of its sequence edges from
 * the operation no sibling's sequence edge reaches.
 * @param {any} graph @param {string | undefined} entry
 */
function walk(graph, entry) {
  const cells = graph.cells;
  const scenarios = cells.filter((/** @type {any} */ c) => c.kind === 'scenario').map((/** @type {any} */ c) => c.cellId);
  const selection = graph.edges.filter((/** @type {any} */ e) => e.kind === 'selection' && e.from.cellId !== e.to.cellId && scenarios.includes(e.from.cellId) && scenarios.includes(e.to.cellId));
  const start = entry && scenarios.includes(`cell:scenario:${entry}`) ? `cell:scenario:${entry}` : scenarios.find((/** @type {string} */ s) => !selection.some((/** @type {any} */ e) => e.to.cellId === s));
  /** @type {string[]} */
  const order = [];
  for (let queue = start ? [start] : []; queue.length; ) {
    const s = /** @type {string} */ (queue.shift());
    if (order.includes(s)) continue;
    order.push(s);
    queue.push(...selection.filter((/** @type {any} */ e) => e.from.cellId === s).map((/** @type {any} */ e) => e.to.cellId));
  }
  order.push(...scenarios.filter((/** @type {string} */ s) => !order.includes(s)));
  return order.flatMap((s) => {
    const ops = cells.filter((/** @type {any} */ c) => c.parentCellId === s && c.kind !== 'scenario').map((/** @type {any} */ c) => c.cellId);
    const next = new Map(graph.edges.filter((/** @type {any} */ e) => e.kind === 'sequence' && ops.includes(e.from.cellId) && ops.includes(e.to.cellId)).map((/** @type {any} */ e) => [e.from.cellId, e.to.cellId]));
    const reached = new Set(next.values());
    /** @type {string[]} */
    const chain = [];
    for (let at = ops.find((/** @type {string} */ o) => !reached.has(o)); at && !chain.includes(at); at = next.get(at)) chain.push(at);
    return [...chain, ...ops.filter((/** @type {string} */ o) => !chain.includes(o))].map(opOf);
  });
}

/** Whether every box lies in the extent, no two overlap, and every link starts on its row's card and ends on its target's. */
function placedWell(/** @type {{key: string, box: {x: number, y: number, w: number, h: number}}[]} */ boxes, /** @type {{width: number, height: number}} */ extent, /** @type {{from: string, to: string, x1: number, y1: number, x2: number, y2: number}[]} */ links) {
  const contained = boxes.every(({ box: b }) => b.x >= 0 && b.y >= 0 && b.x + b.w <= extent.width && b.y + b.h <= extent.height);
  const disjoint = boxes.every((a, i) => boxes.every((b, j) => j <= i || !(a.box.x < b.box.x + b.box.w && b.box.x < a.box.x + a.box.w && a.box.y < b.box.y + b.box.h && b.box.y < a.box.y + a.box.h)));
  const at = new Map(boxes.map((b) => [b.key, b.box]));
  const anchored = links.every((l) => {
    const from = at.get(l.from);
    const to = at.get(l.to);
    return !!from && !!to && l.x1 === from.x + from.w && l.y1 > from.y && l.y1 < from.y + from.h && l.x2 === to.x && l.y2 > to.y && l.y2 < to.y + to.h;
  });
  return { contained, disjoint, anchored };
}

/**
 * @param {(file: string, label: string, value: unknown) => void} add
 * @param {ReadonlyMap<string, Record<string, any>>} [screens] each case's screen facts, measured by the compose crawl
 *   (./workbench-compose-orchestration.js): a case without them is recorded without them, and its record is red
 */
export function observeComposeOrchestration(add, screens = new Map()) {
  const policy = workbenchPolicy.compose;
  const kinds = policy.callKinds;
  const metrics = policy.tree;
  const bounds = { cardsMax: policy.cardsMax, bindingsMax: policy.bindingsMax };
  const directory = new URL('../fixtures/composition-promotion-cases/', import.meta.url);
  const cases = fs.readdirSync(directory).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(fs.readFileSync(new URL(n, directory), 'utf8')));
  for (const c of cases.filter((x) => 'events' in x)) {
    if(c.derive.call==='root') { observeRoot(add,c,screens.get(c.caseId)); continue; }
    const events = /** @type {any[]} */ (c.events);
    const invocations = events.filter((e) => e.kind === INVOKED).sort((a, b) => a.cursor - b.cursor);
    const run = runCalls(events);
    const runId = c.run.runId;
    const reader = 'f0e1d2c3-b4a5-4697-8879-6a5b4c3d2e1f';

    // ------------------------------------------------------------ the run's calls and executions, from its evidence
    const admitted = events.find((e) => e.kind === 'run.admitted');
    const rootFromAdmission = run.root.capabilityId === admitted?.payload.capability.subject;
    const callsInCursorOrder = same(run.calls.map((x) => [x.cursor, x.capabilityId]), invocations.map((e) => [e.cursor, e.payload.capabilityId]));
    const parentsFromEvidence = invocations.every((e) => run.calls.find((x) => x.cursor === e.cursor)?.parent === (invocations.find((p) => p.payload.rootExecutionId === e.payload.parentRootExecutionId)?.cursor ?? null));
    const operationsFromInvokingCells = invocations.every((e) => run.calls.find((x) => x.cursor === e.cursor)?.operationId === opOf(e.payload.invokingCellId));
    const graphs = events.filter((e) => e.kind === GRAPH);
    const executionOfGraph = (/** @type {any} */ g) => run.executions.find((x) => x.rootExecutionId === g.payload.rootExecutionId);
    const graphOrderIndependent = graphs.length > 0 && graphs.every((g) => {
      const x = executionOfGraph(g);
      return !!x && x.graph && same(x.operations.map((o) => o.operationId), walk(g.payload, x.scenarioId));
    });
    const rolesFromInvocations = run.executions.filter((x) => x.graph).every((x) => x.operations.every((o) => o.role === (invocations.some((e) => e.payload.invokingCellId === o.cellId && e.payload.parentRootExecutionId === x.rootExecutionId) ? 'call' : 'step')));

    // ------------------------------------------------------------ the derivation
    const call = c.derive.call;
    const execution = /** @type {import('../../src/lib/run-calls.js').Execution} */ (executionOf(run, call));
    const sourceCase = cases.find((x) => x.caseId === c.derive.sourceCase);
    const declared = sourceCase?.source.document.scenarios[0].operations.map((/** @type {any} */ o) => o.operationId) ?? [];
    const declarationAgrees = !!sourceCase && sourceCase.source.capabilityId === execution.capabilityId && same(execution.operations.map((o) => o.operationId), declared);
    const made = invocations.filter((e) => e.payload.parentRootExecutionId === execution.rootExecutionId);
    const callees = [...new Set(made.map((e) => e.payload.capabilityId))];
    /** A card standing in for the person's reads of a capability. @param {string} id @param {string} capabilityId @param {string} namespaceId */
    const card = (id, capabilityId, namespaceId) => ({
      id,
      kind: /** @type {'capability'} */ ('capability'),
      capability: { capabilityId, namespaceId, definitionDigest: `sha256:${crypto.createHash('sha256').update(`pin:${capabilityId}`).digest('hex')}`, readAt: c.run.readAt, readBy: reader },
      contracts: [{ role: policy.roles.inputs[0], contractId: `${capabilityId}.input` }, { role: policy.roles.products[0], contractId: `${capabilityId}.outcome` }],
    });
    const namespace = (/** @type {string} */ id) => made.find((e) => e.payload.capabilityId === id)?.payload.namespaceId ?? sourceCase?.source.namespaceId;
    const cards = [card('c1', execution.capabilityId, sourceCase?.source.namespaceId ?? ''), ...callees.map((id, i) => card(`c${i + 2}`, id, namespace(id)))];
    const cardOf = new Map(cards.slice(1).map((k) => [k.capability.capabilityId, k.id]));
    const derived = deriveScenario(run, { runId, call, readAt: c.run.readAt, readBy: reader }, cardOf, metrics.operationsMax);
    if ('error' in derived) throw new Error(`compose orchestration case ${c.caseId}: derivation refused (${derived.error})`);
    const scenario = derived.scenario;
    const source = { capabilityId: sourceCase.source.capabilityId, namespaceId: sourceCase.source.namespaceId, capabilityRevision: sourceCase.source.capabilityRevision, documentDigest: sourceCase.source.documentDigest, document: sourceCase.source.document, readRunId: runId, readAt: c.run.readAt, readBy: reader };
    const candidate = /** @type {import('../../src/lib/composition.js').Candidate} */ (applyDerivation(emptyCandidate(), { source, cards, scenario }, bounds));
    const layout = { revision: 1, positions: [{ card: 'c1', x: 0, y: 0 }], expanded: [] };
    const own = `${execution.capabilityId}.`;
    const local = (/** @type {string} */ id) => (id.startsWith(own) ? id.slice(own.length) : id);
    const expectationMet = scenario.derivedFrom.capabilityId === c.expect.capabilityId && same(scenario.operations.map((o) => local(o.operationId)), c.expect.operations) && same(scenario.operations.filter((o) => o.role === 'call').map((o) => ({ local: local(o.operationId), capabilityId: o.claim?.capabilityId })), c.expect.calls);
    const derivedInOrder = same(scenario.operations.map((o) => o.operationId), execution.operations.map((o) => o.operationId)) && scenario.operations.every((o, i) => o.id === `o${i + 1}`);
    const claimsFromRun = scenario.operations.filter((o) => o.role === 'call').every((o) => {
      const first = made.filter((e) => opOf(e.payload.invokingCellId) === o.operationId).sort((a, b) => a.cursor - b.cursor)[0];
      const held = candidate.cards.find((k) => k.id === o.claim?.card);
      return !!first && o.claim?.capabilityId === first.payload.capabilityId && o.claim.shownBy.runId === runId && o.claim.shownBy.call === first.cursor && held?.capability.capabilityId === first.payload.capabilityId;
    });
    const stepsUnclaimed = scenario.operations.filter((o) => o.role === 'step').every((o) => !('claim' in o));
    const placedIds = candidate.cards.slice(1).map((k) => k.capability.capabilityId);
    const cardsPlaced = candidate.cards[0].capability.capabilityId === execution.capabilityId && new Set(placedIds).size === placedIds.length && same([...placedIds].sort(), [...callees].sort());
    const integrityWhole = integrityProblems(candidate, layout, policy.roles).length === 0;

    // ------------------------------------------------------------ meaning and provenance
    const digest = candidateDigest(candidate);
    const ops = scenario.operations;
    const swapped = { ...candidate, scenario: { ...scenario, operations: [ops[1], ops[0], ...ops.slice(2)] } };
    const claimAt = ops.findIndex((o) => o.claim);
    const other = cards.find((k) => k.id !== ops[claimAt]?.claim?.card && k.id !== 'c1');
    const recarded = { ...candidate, scenario: { ...scenario, operations: ops.map((o, i) => (i === claimAt && o.claim && other ? { ...o, claim: { ...o.claim, card: other.id } } : o)) } };
    const digestCoversScenario = candidateDigest(swapped) !== digest && candidateDigest(recarded) !== digest;
    const elsewhere = {
      ...candidate,
      scenario: {
        derivedFrom: { runId: reader, call: call + 1, capabilityId: scenario.derivedFrom.capabilityId, readAt: '2026-01-01T00:00:00.000Z', readBy: runId },
        operations: ops.map((o) => (o.claim ? { ...o, claim: { ...o.claim, shownBy: { runId: reader, call: o.claim.shownBy.call + 1 } } } : o)),
      },
    };
    const provenanceOutsideDigest = candidateDigest(elsewhere) === digest;

    // ------------------------------------------------------------ every edit carries the scenario
    const keeps = (/** @type {any} */ r) => !refused(r) && same(r.scenario, candidate.scenario) && same(r.source, candidate.source);
    const extra = card(`c${cards.length + 1}`, callees[0], namespace(callees[0]));
    const placed = place(candidate, extra, bounds);
    const [a, b] = cards.slice(1);
    const binding = { id: 'b1', from: { card: a.id, role: a.contracts[1].role, contractId: a.contracts[1].contractId }, to: { card: b.id, role: b.contracts[0].role, contractId: b.contracts[0].contractId } };
    const bound = bind(candidate, binding, policy.roles, bounds);
    const unbound = refused(bound) ? bound : unbind(bound, 'b1');
    const removed = refused(placed) ? placed : remove(placed, extra.id);
    const repinned = repin(candidate, { ...a, capability: { ...a.capability, definitionDigest: `sha256:${'f'.repeat(64)}` } }, policy.roles);
    const back = restored(candidate, candidate.revision + 5);
    const proposal = { contractId: policy.proposal, candidateDigest: digest, summary: 'Place one more card', layout: [], meaning: [{ op: /** @type {'place'} */ ('place'), card: 'p1', capabilityId: extra.capability.capabilityId, namespaceId: extra.capability.namespaceId }] };
    const { id: _id, ...resolvedCard } = extra;
    const proposed = applyMeaning({ candidate, layout, counters: { card: cards.length, binding: 0 } }, proposal, new Map([['p1', resolvedCard]]), policy.roles, bounds, { grid: policy.grid, card: policy.card });
    const editsCarryScenario = [placed, bound, unbound, removed, back].every(keeps) && !refused(repinned) && keeps(/** @type {any} */ (repinned).candidate) && !('error' in proposed) && keeps(/** @type {any} */ (proposed).candidate);
    const claimedCard = /** @type {string} */ (ops.find((o) => o.claim)?.claim?.card);
    const claimedCardKept = same(remove(candidate, claimedCard), { error: 'card-called' }) && !refused(remove(candidate, 'c1'));
    const cleared = removeSegment(candidate);
    const segmentRemovable = !refused(cleared) && !('scenario' in cleared) && same(cleared.cards, candidate.cards) && same(cleared.bindings, candidate.bindings) && same(cleared.source, candidate.source) && cleared.digest !== digest;
    const unkept = run.calls.find((x) => !events.some((e) => e.kind === GRAPH && e.payload.rootExecutionId === x.rootExecutionId));
    const notCall = /** @type {number} */ (admitted?.cursor);
    const refusalsNamed = same(calleesOf(run, notCall), { error: 'not-found' }) && (!unkept || same(calleesOf(run, unkept.cursor), { error: 'no-graph' }));

    // ------------------------------------------------------------ claims beside other runs
    const claims = ops.filter((o) => o.claim);
    const sameRun = comparisonView(scenario, run, runId, [execution.capabilityId]);
    const compareSameRunEqual = sameRun.state === 'ok' && sameRun.counts?.equal === claims.length && sameRun.counts.differs === 0 && sameRun.counts.missing === 0 && sameRun.unclaimed?.length === 0;
    const firstClaimed = made.find((e) => opOf(e.payload.invokingCellId) === claims[0].operationId);
    const lastClaimed = made.filter((e) => opOf(e.payload.invokingCellId) === claims.at(-1)?.operationId);
    const elsewhereCapability = callees.find((id) => id !== firstClaimed?.payload.capabilityId) ?? execution.capabilityId;
    const differing = events.map((e) => (e === firstClaimed ? { ...e, payload: { ...e.payload, capabilityId: elsewhereCapability } } : e));
    const differs = comparisonView(scenario, runCalls(differing), runId, [execution.capabilityId]);
    const compareDiffers = differs.state === 'ok' && (differs.claims ?? []).every((x) => (x.id === claims[0].id ? x.state === 'differs' && x.called?.capabilityId === elsewhereCapability : x.state === 'equal'));
    const missing = comparisonView(scenario, runCalls(events.filter((e) => !lastClaimed.includes(e))), runId, [execution.capabilityId]);
    const lastId = claims.at(-1)?.id;
    const compareMissing = missing.state === 'ok' && (missing.claims ?? []).every((x) => (x.id === lastId ? x.state === 'missing' : x.state === 'equal'));
    const none = comparisonView(scenario, run, runId, []);

    // ------------------------------------------------------------ the trees, placed
    const deepest = [...run.calls].sort((x, y) => y.depth - x.depth || x.cursor - y.cursor)[0];
    const states = [{}, { open: String(deepest?.cursor ?? 'root'), steps: String(call), derive: call }, { open: String(call), steps: 'root', derive: unkept?.cursor ?? call }];
    const orchestrations = states.map((s) => ({ state: 'ok', ...orchestrationView(run, { runId, kinds, metrics, callsMax: metrics.callsMax, ...s }) }));
    const tree = /** @type {any} */ (scenarioView(candidate, { kinds, metrics, viewer: reader }));
    const placements = [
      ...orchestrations.map((o) => placedWell(o.cards.map((k) => ({ key: k.key, box: k.box })), o.extent, o.links)),
      placedWell([{ key: 'composition', box: tree.tree.composition }, ...tree.tree.cards.map((/** @type {any} */ k) => ({ key: k.card, box: k.box }))], tree.tree.extent, tree.tree.links.map((/** @type {any} */ l) => ({ ...l, from: 'composition' }))),
    ];
    const rowsCall = orchestrations.every((o) => o.links.every((l) => o.cards.find((k) => k.key === l.from)?.rows[l.row]?.calls.some((/** @type {any} */ r) => String(r.cursor) === l.to)));
    const expectKind = (/** @type {string} */ port) => {
      const k = kinds.platforms[port];
      const w = k === undefined ? undefined : kinds.kinds[k];
      return w ? { port, kind: k, word: w.word, icon: w.icon, tone: w.tone } : { port, word: port, icon: kinds.unmapped.icon, tone: kinds.unmapped.tone };
    };
    const drawnKinds = [
      ...orchestrations.flatMap((o) => o.cards.flatMap((k) => [...(k.call?.kind ? [k.call.kind] : []), ...k.rows.flatMap((/** @type {any} */ r) => (r.kind ? [r.kind] : []))])),
      ...tree.operations.flatMap((/** @type {any} */ o) => (o.kind ? [o.kind] : [])),
    ];
    const kindsFromPolicy = drawnKinds.length > 0 && drawnKinds.every((k) => same(k, expectKind(k.port)));

    add('observed/compose-orchestration.schema.json', `compose orchestration case ${c.caseId}`, {
      caseId: c.caseId,
      rootFromAdmission,
      callsInCursorOrder,
      parentsFromEvidence,
      operationsFromInvokingCells,
      graphOrderIndependent,
      rolesFromInvocations,
      declarationAgrees,
      expectationMet,
      derivedInOrder,
      claimsFromRun,
      stepsUnclaimed,
      cardsPlaced,
      integrityWhole,
      digestCoversScenario,
      provenanceOutsideDigest,
      editsCarryScenario,
      claimedCardKept,
      segmentRemovable,
      refusalsNamed,
      compareSameRunEqual,
      compareDiffers,
      compareMissing,
      layoutContained: placements.every((p) => p.contained),
      layoutDisjoint: placements.every((p) => p.disjoint),
      linksAnchored: placements.every((p) => p.anchored) && rowsCall,
      kindsFromPolicy,
      ...(screens.has(c.caseId) ? { screens: screens.get(c.caseId) } : {}),
      views: {
        orchestrations,
        candidate,
        summary: scenarioSummary(candidate),
        scenario: tree,
        operations: [operationView(candidate, ops[0].id, kinds), operationView(candidate, claims[0].id, kinds)],
        comparisons: [sameRun, differs, missing, none],
      },
    });
  }
}
