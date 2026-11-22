// @ts-check
/**
 * The composition-by-reference concern of the shared observation tests (contracts/observed/compose-orchestration v4;
 * docs/composition-by-reference.md): every case of test/fixtures/composition-promotion-cases is read, derived, edited,
 * assembled as its authoring request and stored by the foundation's Ring 0 (src/lib/run-calls.js, composition.js,
 * composition-dsl.js, composition-request.js, composition-proposal.js, orchestration-view.js;
 * src/store/content/documents.js) and measured here by computations of
 * the observer's own over the case's events, output and statement, never by restating a schema rule. Cases are data; the
 * same observations evaluate every case. A card's pin is the caller's input (the person's catalog and details reads,
 * CC3), outside what is measured, so each card here stands in with the identity and the contracts the case states. Each
 * case's record also carries what a person sees (screens): the compose observation tests drives it through its rendered pages and
 * forms (./workbench-compose-promotion.js) and hands its facts in.
 */
import crypto from 'node:crypto';
import { derivedCapabilities, runCalls } from '../../src/lib/run-calls.js';
import { bind, candidateDigest, emptyLayout, integrityProblems, place, refused, remove, repin, restored, revised, unbind } from '../../src/lib/composition.js';
import { operationsOf } from '../../src/lib/composition-dsl.js';
import { authoringRequestOf } from '../../src/lib/composition-request.js';
import { applyMeaning } from '../../src/lib/composition-proposal.js';
import { orchestrationView } from '../../src/lib/orchestration-view.js';
import { readDocument } from '../../src/store/content/documents.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { compositionCases, contractsOf, declaredOf, shownBy } from './workbench-compose-promotion.js';

const INVOKED = 'nested-capability-invocation.v1';
const GRAPH = 'execution-graph-captured.v1';
/** Equal as JSON (key order kept: every value compared here is built in one order). @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The operation a cell id names: what follows cell:<altitude>:. @param {string} cellId */
const opOf = (cellId) => cellId.split(':').slice(2).join(':');
const READER = 'f0e1d2c3-b4a5-4697-8879-6a5b4c3d2e1f';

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
 * @param {ReadonlyMap<string, Record<string, any>>} [screens] each case's screen facts, measured by the compose observation tests
 *   (./workbench-compose-promotion.js): a case without them is recorded without them, and its record is red
 */
export function observeComposeOrchestration(add, screens = new Map()) {
  const policy = workbenchPolicy.compose;
  const kinds = policy.callKinds;
  const metrics = policy.tree;
  const bounds = { cardsMax: policy.cardsMax, bindingsMax: policy.bindingsMax };
  for (const c of compositionCases()) {
    const events = /** @type {any[]} */ (c.events);
    const invocations = events.filter((e) => e.kind === INVOKED).sort((a, b) => a.cursor - b.cursor);
    const graphs = events.filter((e) => e.kind === GRAPH);
    const run = runCalls(events);
    const runId = c.run.runId;
    const shown = shownBy(c);

    // ------------------------------------------------------------ the run's calls and executions, from its evidence
    const admitted = events.find((e) => e.kind === 'run.admitted');
    const rootFromAdmission = run.root.capabilityId === admitted?.payload.capability.subject;
    const callsInCursorOrder = same(run.calls.map((x) => [x.cursor, x.capabilityId]), invocations.map((e) => [e.cursor, e.payload.capabilityId]));
    const parentsFromEvidence = invocations.every((e) => run.calls.find((x) => x.cursor === e.cursor)?.parent === (invocations.find((p) => p.payload.rootExecutionId === e.payload.parentRootExecutionId)?.cursor ?? null));
    const operationsFromInvokingCells = invocations.every((e) => run.calls.find((x) => x.cursor === e.cursor)?.operationId === opOf(e.payload.invokingCellId));
    // Where a scenario's sequence edges form a chain, its operations in the chain's order (the independent walk); where
    // they fork, the same operations, each sequence edge's source before its destination.
    const graphOrderIndependent = graphs.every((g) => {
      const x = run.executions.find((e) => e.rootExecutionId === g.payload.rootExecutionId);
      if (!x || !x.graph) return false;
      const seq = g.payload.edges.filter((/** @type {any} */ e) => e.kind === 'sequence' && e.from.cellId !== e.to.cellId);
      const fanned = (/** @type {'from'|'to'} */ end) => new Set(seq.map((/** @type {any} */ e) => e[end].cellId)).size !== seq.length;
      if (!fanned('from') && !fanned('to')) return same(x.operations.map((o) => o.operationId), walk(g.payload, x.scenarioId));
      const at = new Map(x.operations.map((o, i) => [o.cellId, i]));
      const ops = g.payload.cells.filter((/** @type {any} */ c) => c.kind !== 'scenario' && g.payload.cells.some((/** @type {any} */ p) => p.kind === 'scenario' && p.cellId === c.parentCellId));
      return ops.length === x.operations.length && ops.every((/** @type {any} */ c) => at.has(c.cellId))
        && seq.filter((/** @type {any} */ e) => at.has(e.from.cellId) && at.has(e.to.cellId)).every((/** @type {any} */ e) => /** @type {number} */ (at.get(e.from.cellId)) < /** @type {number} */ (at.get(e.to.cellId)));
    });
    const rolesFromInvocations = run.executions.filter((x) => x.graph).every((x) => x.operations.every((o) => o.role === (invocations.some((e) => e.payload.invokingCellId === o.cellId && e.payload.parentRootExecutionId === x.rootExecutionId) ? 'call' : 'step')));

    // ------------------------------------------------------------ derived by reference: every capability card
    const key = c.derive.call === 'root' ? /** @type {const} */ ('root') : Number(c.derive.call);
    const derived = derivedCapabilities(run, key);
    const placedIds = derived?.capabilities.map((x) => x.capabilityId) ?? [];
    const cardsFromRun = same(placedIds, c.expect.capabilities) && same(placedIds, shown.placed) && derived?.capabilityId === c.expect.capabilityId && derived?.capabilityId === shown.capabilityId;
    const contracts = contractsOf(c);
    /** A card standing in for the person's reads of a capability, with the contracts the case answers for it. @param {string} id @param {string} capabilityId */
    const card = (id, capabilityId) => {
      const k = contracts.get(capabilityId) ?? { input: { contractId: `${capabilityId}-request.v1`, schema: { type: 'object' } }, outcome: { contractId: `${capabilityId}.v1`, schema: { type: 'object' } } };
      return {
        id,
        kind: /** @type {'capability'} */ ('capability'),
        capability: { capabilityId, namespaceId: 'sidefx:capabilities', definitionDigest: `sha256:${crypto.createHash('sha256').update(`pin:${capabilityId}`).digest('hex')}`, readAt: c.run.readAt, readBy: READER },
        contracts: [{ role: policy.roles.inputs[0], contractId: k.input.contractId }, { role: policy.roles.products[0], contractId: k.outcome.contractId }],
      };
    };
    const derivedFrom = { runId, ...(derived?.call ? { call: derived.call.cursor } : {}), capabilityId: derived?.capabilityId ?? '', readAt: c.run.readAt, readBy: READER };
    // As derived (docs/composition-lifecycle.md 2.3, option C): the scope's own card first, every other inside it.
    const asDerived = (/** @type {string[]} */ ids) => ids.map((x, i) => (i === 0 ? card('c1', x) : { ...card(`c${i + 1}`, x), within: 'c1' }));
    const candidate = revised({ derivedFrom, cards: asDerived(placedIds), bindings: [] }, 1);
    // The same cards, each a card of its own (2.4: what removing the scope's card leaves): the edits, the bindings and the
    // operations they make are measured on it.
    const plain = revised({ derivedFrom, cards: placedIds.map((x, i) => card(`c${i + 1}`, x)), bindings: [] }, 1);
    const everyCard = same(candidate.cards.map((k) => [k.id, k.capability.capabilityId]), c.expect.capabilities.map((/** @type {string} */ x, /** @type {number} */ i) => [`c${i + 1}`, x])) && candidate.bindings.length === 0
      && candidate.cards[0]?.capability.capabilityId === c.expect.capabilityId && !('within' in candidate.cards[0]) && candidate.cards.slice(1).every((k) => k.within === candidate.cards[0].id)
      && candidate.derivedFrom?.runId === runId && candidate.derivedFrom.capabilityId === c.expect.capabilityId && candidate.derivedFrom.call === shown.call;
    const evidence = events.flatMap((e) => [e.eventId, e.payload.rootExecutionId, e.payload.invokingCellId, e.payload.canonicalGraphDigest, ...(e.payload.cells ?? []).map((/** @type {any} */ x) => x.cellId)].filter((v) => typeof v === 'string'));
    const held = JSON.stringify(candidate);
    const noEvidenceCopied = Object.keys(candidate).every((k) => ['revision', 'digest', 'derivedFrom', 'cards', 'bindings'].includes(k)) && evidence.every((v) => !held.includes(v));
    const digest = candidateDigest(candidate);
    const provenanceOutsideDigest = candidateDigest({ ...candidate, derivedFrom: { runId: READER, capabilityId: 'elsewhere', readAt: '2026-01-01T00:00:00.000Z', readBy: runId } }) === digest
      && candidateDigest({ ...candidate, cards: [card('c1', 'composition-observer-other'), ...candidate.cards.slice(1)] }) !== digest;

    // ------------------------------------------------------------ every edit carries the reference
    const [first, second] = c.expect.capabilities;
    const last = c.expect.capabilities.at(-1);
    const keeps = (/** @type {any} */ r) => !refused(r) && same(r.derivedFrom, derivedFrom);
    const extra = card(`c${placedIds.length + 1}`, 'composition-observer-other');
    const placed = /** @type {any} */ (place(plain, extra, bounds));
    const c1 = plain.cards[0];
    const c2 = plain.cards[1];
    const binding = { id: 'b1', from: { card: c1.id, role: policy.roles.products[0], contractId: c1.contracts[1].contractId }, to: { card: c2.id, role: policy.roles.inputs[0], contractId: c2.contracts[0].contractId } };
    const bound = /** @type {any} */ (bind(plain, binding, policy.roles, bounds));
    const unboundAgain = refused(bound) ? bound : unbind(bound, 'b1');
    const removed = refused(placed) ? placed : remove(placed, extra.id);
    const otherPin = `sha256:${'f'.repeat(64)}`;
    const repinned = repin(plain, { ...c1, capability: { ...c1.capability, definitionDigest: otherPin } }, policy.roles);
    const back = restored(plain, plain.revision + 5);
    const layout = { revision: 1, positions: plain.cards.map((k, i) => ({ card: k.id, x: (i % 8) * 12, y: Math.floor(i / 8) * 10 })), expanded: [] };
    const proposal = { contractId: policy.proposal, candidateDigest: candidateDigest(plain), summary: 'Place one more card', layout: [], meaning: [{ op: /** @type {'place'} */ ('place'), card: 'p1', capabilityId: 'composition-observer-other', namespaceId: 'sidefx:capabilities' }] };
    const { id: _id, ...resolvedCard } = extra;
    const proposed = applyMeaning({ candidate: plain, layout, counters: { card: placedIds.length, binding: 0 } }, proposal, new Map([['p1', resolvedCard]]), policy.roles, bounds, { grid: policy.grid, card: policy.card });
    const editsCarryReference = c2 !== undefined && [placed, bound, unboundAgain, removed, back].every(keeps) && !refused(repinned) && keeps(/** @type {any} */ (repinned).candidate) && !('error' in proposed) && keeps(/** @type {any} */ (proposed).candidate);

    // ------------------------------------------------------------ the operations and the DSL
    /** The operations, or the refusal, of the plain cards with these bindings. @param {any[]} bindings */
    const declare = (bindings) => operationsOf({ cards: plain.cards, bindings }, policy.roles);
    /** A binding from one card's product to another's input. @param {string} bid @param {any} a @param {any} z */
    const flow = (bid, a, z) => ({ id: bid, from: { card: a.id, role: policy.roles.products[0], contractId: a.contracts[1].contractId }, to: { card: z.id, role: policy.roles.inputs[0], contractId: z.contracts[0].contractId } });
    const ops = (/** @type {any} */ r) => ('operations' in r ? r.operations : []);
    // As derived: the scope's own card alone, fed by the request.
    const derivedOps = ops(operationsOf(candidate, policy.roles));
    const scopeAlone = [{ card: 'c1', capabilityId: placedIds[0], fed: 'request' }];
    const loose = ops(declare([]));
    const joined = refused(bound) ? [] : ops(operationsOf(bound, policy.roles));
    const expected = (/** @type {string} */ fed2) => plain.cards.map((k, i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: i === 0 ? 'request' : i === 1 ? fed2 : 'nothing' }));
    const c3 = plain.cards[2];
    // A later card bound to an earlier one: the earlier is declared right after it, fed by it.
    const reversed = ops(declare([flow('b1', c2, c1)]));
    const reversedOrder = [c2, c1, ...plain.cards.slice(2)].map((k, i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: i === 0 ? 'request' : i === 1 ? 'previous' : 'nothing' }));
    const operationsFollowBindings = same(derivedOps, scopeAlone) && same(loose, expected('nothing')) && same(joined, expected('previous')) && same(reversed, reversedOrder);

    // ------------------------------------------------------------ cards inside another (2.3, 2.4)
    const [d1, d2, d3] = candidate.cards;
    const refusedInside = (/** @type {any} */ r) => refused(r) && r.error === 'inside';
    // Fewer cards inside the scope's: the same one operation.
    const fewer = revised({ derivedFrom, cards: candidate.cards.slice(0, 2), bindings: [] }, 1);
    const repinnedInside = /** @type {any} */ (repin(candidate, { ...plain.cards[1], capability: { ...plain.cards[1].capability, definitionDigest: otherPin } }, policy.roles));
    const freed = /** @type {any} */ (remove(candidate, 'c1'));
    const freedPlain = /** @type {any} */ (remove(plain, 'c1'));
    const nestedTwice = { ...candidate, cards: candidate.cards.map((k, i) => (i === 2 ? { ...k, within: 'c2' } : k)) };
    const outside = { ...candidate, cards: candidate.cards.map((k, i) => (i === 1 ? { ...k, within: 'c999' } : k)) };
    const insideByReference = d3 !== undefined
      && refusedInside(bind(candidate, flow('b1', d1, d2), policy.roles, bounds)) && refusedInside(bind(candidate, flow('b1', d2, d3), policy.roles, bounds))
      && same(ops(operationsOf(fewer, policy.roles)), scopeAlone)
      && !refused(repinnedInside) && repinnedInside.candidate.cards.find((/** @type {any} */ k) => k.id === d2.id)?.within === d1.id && repinnedInside.candidate.cards.find((/** @type {any} */ k) => k.id === d2.id)?.capability.definitionDigest === otherPin
      && !refused(freed) && freed.cards.every((/** @type {any} */ k) => !('within' in k)) && freed.digest === candidateDigest(freedPlain) && candidateDigest(candidate) !== candidateDigest(plain)
      && same(ops(operationsOf(freed, policy.roles)), ops(operationsOf(freedPlain, policy.roles)))
      && integrityProblems(candidate, emptyLayout(), policy.roles).length === 0 && integrityProblems(nestedTwice, emptyLayout(), policy.roles).length > 0 && integrityProblems(outside, emptyLayout(), policy.roles).length > 0;
    const refusedWith = (/** @type {any[]} */ bindings, /** @type {string[]} */ ids) => { const r = declare(bindings); return 'error' in r && same(r.bindings, ids); };
    const undeclarableRefused = c3 !== undefined
      && refusedWith([flow('b1', c1, c3), flow('b2', c2, c3)], ['b1', 'b2'])
      && refusedWith([flow('b1', c1, c2), flow('b2', c1, c3)], ['b1', 'b2'])
      && refusedWith([flow('b1', c1, c2), flow('b2', c2, c1)], ['b1', 'b2']);
    // ------------------------------------------------------------ the authoring request, by reference
    const contractOf = (/** @type {string} */ id, /** @type {'input'|'outcome'} */ role) => /** @type {any} */ (contracts.get(id))[role];
    const declaredRead = declaredOf(c);
    /** The authoring request a promotion of this candidate assembles, or null. @param {any} cand */
    const requestFor = (cand) => {
      const composed = operationsOf(cand, policy.roles);
      if ('error' in composed) return null;
      const r = authoringRequestOf({ candidate: cand, operations: composed.operations, title: c.run.objective.slice(0, policy.titleMaxChars), target: c.target, declared: declaredRead, roles: policy.roles, forms: policy.promotion });
      return 'request' in r ? r.request : null;
    };
    /**
     * Whether a request is these operations' by reference.
     * @param {any} request @param {{card: string, capabilityId: string}[]} operations
     */
    const byReference = (request, operations) => {
      const order = operations.map((o) => [o.card, o.capabilityId]);
      const asked = JSON.stringify(request ?? {});
      return request !== null && order.length > 0
        // every step: one operation that names its capability and forms its request, one that calls it; then the answer
        && same(request.flow.map((/** @type {any} */ f) => [f.op, f.providerId ?? null]), [...order.flatMap(([card, cap]) => [[`${card}-request`, null], [card, cap]]), ['answer', null]])
        && order.every(([card, cap]) => JSON.stringify(request.flow.find((/** @type {any} */ f) => f.op === `${card}-request`)?.port ?? {}).includes(JSON.stringify(cap)))
        // every capability once, as a provider named by the digest of its declaration
        && same(request.providers, [...new Set(order.map(([, cap]) => cap))].map((cap) => ({ providerId: cap, definitionDigest: /** @type {any} */ (declaredRead.get(cap)).providerDigest })))
        // the interface: the first operation's input contract and the last one's outcome contract, as declared
        && same(request.contracts.input, { id: contractOf(order[0][1], 'input').contractId, schema: contractOf(order[0][1], 'input').schema })
        && same(request.contracts.output, { id: contractOf(/** @type {any} */ (order.at(-1))[1], 'outcome').contractId, schema: contractOf(/** @type {any} */ (order.at(-1))[1], 'outcome').schema })
        // nothing of the run's evidence
        && evidence.every((v) => !asked.includes(v));
    };
    // As derived: the scope's own capability alone (three operations); and the plain cards with the first bound to the second.
    const derivedRequest = requestFor(candidate);
    const request = refused(bound) ? null : requestFor(bound);
    const requestByReference = byReference(derivedRequest, derivedOps) && derivedRequest.flow.length === 3 && byReference(request, joined);
    // The run reduced to each placed capability's first call and the calls above it in the scope (no graph, no return, no
    // repeated call): the same cards, the same request.
    const firsts = new Map();
    for (const x of shown.scope) if (!firsts.has(x.capabilityId)) firsts.set(x.capabilityId, x.cursor);
    const parentOf = new Map(shown.calls.map((x) => [x.cursor, x.parent]));
    const keep = new Set(shown.call !== undefined ? [shown.call] : []);
    for (const cursor of firsts.values()) for (let at = cursor; at !== null && at !== undefined && !keep.has(at); at = parentOf.get(at) ?? null) keep.add(at);
    const reduced = events.filter((e) => e.kind === 'run.admitted' || e.kind === 'run.exited' || (e.kind === INVOKED && keep.has(e.cursor)));
    const small = derivedCapabilities(runCalls(reduced), key);
    const smallIds = (small?.capabilities ?? []).map((x) => x.capabilityId);
    const smallFrom = { runId, ...(small?.call ? { call: small.call.cursor } : {}), capabilityId: small?.capabilityId ?? '', readAt: c.run.readAt, readBy: READER };
    const smallCandidate = revised({ derivedFrom: smallFrom, cards: asDerived(smallIds), bindings: [] }, 1);
    const smallPlain = revised({ derivedFrom: smallFrom, cards: smallIds.map((x, i) => card(`c${i + 1}`, x)), bindings: [] }, 1);
    const smallBound = /** @type {any} */ (bind(smallPlain, binding, policy.roles, bounds));
    const again = refused(smallBound) ? null : requestFor(smallBound);
    const sizeFollowsCards = reduced.length < events.length && same(smallCandidate, candidate) && derivedRequest !== null && same(requestFor(smallCandidate), derivedRequest)
      && request !== null && same(again, request);

    // ------------------------------------------------------------ a composition stored in the copying shape, read again
    const call = derived?.call;
    const copied = {
      ...structuredClone(refused(bound) ? candidate : bound),
      source: { capabilityId: first, namespaceId: 'sidefx:capabilities', capabilityRevision: '1', documentDigest: `sha256:${'e'.repeat(64)}`, document: { capabilityId: first, scenarios: [] }, readRunId: runId, readAt: c.run.readAt, readBy: READER },
      ...(call ? { scenario: { derivedFrom: { runId, call: call.cursor, capabilityId: call.capabilityId, readAt: c.run.readAt, readBy: READER }, operations: [] } } : { runCapture: { source: { runId, readAt: c.run.readAt, readBy: READER }, run: { root: { capabilityId: run.root.capabilityId } } } }),
    };
    delete copied.derivedFrom;
    const principal = READER;
    const doc = {
      id: `p${principal.replace(/-/g, '')}.m000000000001`, compositionId: 'm000000000001', principalId: principal, title: c.caseId.slice(0, 80), createdAt: c.run.readAt, updatedAt: c.run.readAt,
      counters: { card: placedIds.length, binding: 1 }, history: { undo: [], redo: [] }, candidate: copied, layout: { revision: 0, positions: [], expanded: [] },
      import: { capabilityId: first, namespaceId: 'sidefx:capabilities', conversationId: 'c000000000001', turnId: 't1', requestedAt: c.run.readAt },
    };
    const kept = { id: `${doc.id}.${copied.revision}`, compositionId: doc.compositionId, principalId: principal, at: c.run.readAt, by: 'edit', intent: 'derive', candidate: copied };
    const readBack = readDocument('compositions', doc.id, JSON.stringify(doc));
    const revisionBack = readDocument('composition-revisions', kept.id, JSON.stringify(kept));
    const expectedFrom = call ? { runId, call: call.cursor, capabilityId: call.capabilityId, readAt: c.run.readAt, readBy: READER } : { runId, capabilityId: run.root.capabilityId, readAt: c.run.readAt, readBy: READER };
    const storedReadByReference = [readBack?.candidate, revisionBack?.candidate].every((x) => !!x && same(x.cards, copied.cards) && same(x.bindings, copied.bindings) && same(x.derivedFrom, expectedFrom) && x.digest === candidateDigest(x) && !('source' in x) && !('scenario' in x) && !('runCapture' in x))
      && !!readBack && !('import' in readBack);

    // ------------------------------------------------------------ the run's trees, placed
    const deepest = [...run.calls].sort((x, y) => y.depth - x.depth || x.cursor - y.cursor)[0];
    const states = [{}, { open: String(deepest?.cursor ?? 'root'), derive: key }, { open: String(shown.call ?? 'root'), steps: 'root', derive: /** @type {const} */ ('root') }];
    const orchestrations = states.map((s) => ({ state: 'ok', ...orchestrationView(run, { runId, kinds, metrics, callsMax: metrics.callsMax, ...s }) }));
    const placements = orchestrations.map((o) => placedWell(o.cards.map((k) => ({ key: k.key, box: k.box })), o.extent, o.links));
    const rowsCall = orchestrations.every((o) => o.links.every((l) => o.cards.find((k) => k.key === l.from)?.rows[l.row]?.calls.some((/** @type {any} */ r) => String(r.cursor) === l.to)));
    const expectKind = (/** @type {string} */ port) => {
      const k = kinds.platforms[port];
      const w = k === undefined ? undefined : kinds.kinds[k];
      return w ? { port, kind: k, word: w.word, icon: w.icon, tone: w.tone } : { port, word: port, icon: kinds.unmapped.icon, tone: kinds.unmapped.tone };
    };
    const drawnKinds = orchestrations.flatMap((o) => o.cards.flatMap((k) => [...(k.call?.kind ? [k.call.kind] : []), ...k.rows.flatMap((/** @type {any} */ r) => (r.kind ? [r.kind] : []))]));
    const kindsFromPolicy = (graphs.length === 0 || drawnKinds.length > 0) && drawnKinds.every((k) => same(k, expectKind(k.port)));

    add('observed/compose-orchestration.schema.json', `compose orchestration case ${c.caseId}`, {
      caseId: c.caseId,
      rootFromAdmission,
      callsInCursorOrder,
      parentsFromEvidence,
      operationsFromInvokingCells,
      graphOrderIndependent,
      rolesFromInvocations,
      cardsFromRun,
      everyCard,
      insideByReference,
      noEvidenceCopied,
      provenanceOutsideDigest,
      editsCarryReference,
      operationsFollowBindings,
      undeclarableRefused,
      requestByReference,
      sizeFollowsCards,
      storedReadByReference,
      layoutContained: placements.every((p) => p.contained),
      layoutDisjoint: placements.every((p) => p.disjoint),
      linksAnchored: placements.every((p) => p.anchored) && rowsCall,
      kindsFromPolicy,
      views: { orchestrations, candidate, operations: derivedOps },
      ...(screens.has(c.caseId) ? { screens: screens.get(c.caseId) } : {}),
    });
  }
}
