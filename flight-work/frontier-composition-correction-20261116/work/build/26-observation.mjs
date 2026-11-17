// Build step 10e: the Ring 0 observation measures derive by capability cards (docs/composition-lifecycle.md 2.3).
//   node flight-work/frontier-composition-correction-20261116/work/build/26-observation.mjs
import fs from 'node:fs';

const f = 'test/helpers/compose-orchestration.js';
let s = fs.readFileSync(f, 'utf8');
const once = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); s = s.replace(a, () => b); };

once(`import { derivedCall, runCalls } from '../../src/lib/run-calls.js';`, `import { derivedCapabilities, runCalls } from '../../src/lib/run-calls.js';`);
once(`import { compositionCases, shownBy } from './workbench-compose-promotion.js';`, `import { compositionCases, contractsOf, shownBy } from './workbench-compose-promotion.js';`);

const a = s.indexOf('    // ------------------------------------------------------------ derived by reference');
const b = s.indexOf('    // ------------------------------------------------------------ the run\'s trees, placed');
if (a < 0 || b < 0) throw new Error('markers');
s = `${s.slice(0, a)}    // ------------------------------------------------------------ derived by reference: every capability card
    const key = c.derive.call === 'root' ? /** @type {const} */ ('root') : Number(c.derive.call);
    const derived = derivedCapabilities(run, key);
    const placedIds = derived?.capabilities.map((x) => x.capabilityId) ?? [];
    const cardsFromRun = same(placedIds, c.expect.capabilities) && same(placedIds, shown.placed) && derived?.capabilityId === c.expect.capabilityId && derived?.capabilityId === shown.capabilityId;
    const contracts = contractsOf(c);
    /** A card standing in for the person's reads of a capability, with the contracts the case answers for it. @param {string} id @param {string} capabilityId */
    const card = (id, capabilityId) => {
      const k = contracts.get(capabilityId) ?? { input: { contractId: \`\${capabilityId}-request.v1\`, schema: { type: 'object' } }, outcome: { contractId: \`\${capabilityId}.v1\`, schema: { type: 'object' } } };
      return {
        id,
        kind: /** @type {'capability'} */ ('capability'),
        capability: { capabilityId, namespaceId: 'sidefx:capabilities', definitionDigest: \`sha256:\${crypto.createHash('sha256').update(\`pin:\${capabilityId}\`).digest('hex')}\`, readAt: c.run.readAt, readBy: READER },
        contracts: [{ role: policy.roles.inputs[0], contractId: k.input.contractId }, { role: policy.roles.products[0], contractId: k.outcome.contractId }],
      };
    };
    const derivedFrom = { runId, ...(derived?.call ? { call: derived.call.cursor } : {}), capabilityId: derived?.capabilityId ?? '', readAt: c.run.readAt, readBy: READER };
    const candidate = revised({ derivedFrom, cards: placedIds.map((x, i) => card(\`c\${i + 1}\`, x)), bindings: [] }, 1);
    const everyCard = same(candidate.cards.map((k) => [k.id, k.capability.capabilityId]), c.expect.capabilities.map((/** @type {string} */ x, /** @type {number} */ i) => [\`c\${i + 1}\`, x])) && candidate.bindings.length === 0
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
    const extra = card(\`c\${placedIds.length + 1}\`, 'composition-observer-other');
    const placed = /** @type {any} */ (place(candidate, extra, bounds));
    const c1 = candidate.cards[0];
    const c2 = candidate.cards[1];
    const binding = { id: 'b1', from: { card: c1.id, role: policy.roles.products[0], contractId: c1.contracts[1].contractId }, to: { card: c2.id, role: policy.roles.inputs[0], contractId: c2.contracts[0].contractId } };
    const bound = /** @type {any} */ (bind(candidate, binding, policy.roles, bounds));
    const unboundAgain = refused(bound) ? bound : unbind(bound, 'b1');
    const removed = refused(placed) ? placed : remove(placed, extra.id);
    const repinned = repin(candidate, { ...c1, capability: { ...c1.capability, definitionDigest: \`sha256:\${'f'.repeat(64)}\` } }, policy.roles);
    const back = restored(candidate, candidate.revision + 5);
    const layout = { revision: 1, positions: candidate.cards.map((k, i) => ({ card: k.id, x: (i % 8) * 12, y: Math.floor(i / 8) * 10 })), expanded: [] };
    const proposal = { contractId: policy.proposal, candidateDigest: digest, summary: 'Place one more card', layout: [], meaning: [{ op: /** @type {'place'} */ ('place'), card: 'p1', capabilityId: 'composition-observer-other', namespaceId: 'sidefx:capabilities' }] };
    const { id: _id, ...resolvedCard } = extra;
    const proposed = applyMeaning({ candidate, layout, counters: { card: placedIds.length, binding: 0 } }, proposal, new Map([['p1', resolvedCard]]), policy.roles, bounds, { grid: policy.grid, card: policy.card });
    const editsCarryReference = c2 !== undefined && [placed, bound, unboundAgain, removed, back].every(keeps) && !refused(repinned) && keeps(/** @type {any} */ (repinned).candidate) && !('error' in proposed) && keeps(/** @type {any} */ (proposed).candidate);

    // ------------------------------------------------------------ the operations and the DSL
    const loose = operationsOf(candidate, policy.roles);
    const joined = refused(bound) ? [] : operationsOf(bound, policy.roles);
    const expected = (/** @type {string} */ fed2) => candidate.cards.map((k, i) => ({ card: k.id, capabilityId: k.capability.capabilityId, fed: i === 0 ? 'request' : i === 1 ? fed2 : 'nothing' }));
    const operationsInPlacementOrder = same(loose, expected('nothing')) && same(joined, expected('previous'));
    const contractOf = (/** @type {string} */ id, /** @type {'input'|'outcome'} */ role) => /** @type {any} */ (contracts.get(id))[role];
    const inputs = new Map(candidate.cards.map((k) => [k.id, contractOf(k.capability.capabilityId, 'input')]));
    const output = contractOf(last, 'outcome');
    const written = compositionSource({ target: c.target, intent: c.purpose, operations: joined, forms: policy.promotion.forms, inputs, output });
    const source = 'source' in written ? written.source : '';
    const lines = source.split('\\n');
    const members = (/** @type {any} */ schema) => Object.keys(schema.properties ?? {});
    const text = (/** @type {any} */ x) => JSON.stringify(x);
    const iface = [text(contractOf(first, 'input').schema), text(output.schema)];
    const dslByReference = source.length > 0
      && same([...source.matchAll(/^operation (\\S+) uses provider (\\S+)$/gm)].map((m) => [m[1], m[2]]), candidate.cards.map((k) => [\`\${c.target}.\${k.id}\`, k.capability.capabilityId]))
      && members(contractOf(first, 'input').schema).every((m) => lines.includes(\`input \${m} from \${c.target} $.\${m}\`))
      && members(contractOf(second, 'input').schema).every((m) => lines.includes(\`input \${m} from \${c.target}.c1 $.\${m}\`))
      && lines.includes(\`outcome from \${c.target}.\${candidate.cards.at(-1)?.id} $\`)
      && iface.every((x) => source.includes(x))
      && [contractOf(first, 'outcome').schema, contractOf(second, 'input').schema].every((x) => iface.includes(text(x)) || !source.includes(text(x)));
    // The run reduced to each placed capability's first call and the calls above it in the scope (no graph, no return, no
    // repeated call): the same cards, the same text.
    const firsts = new Map();
    for (const x of shown.scope) if (!firsts.has(x.capabilityId)) firsts.set(x.capabilityId, x.cursor);
    const parentOf = new Map(shown.calls.map((x) => [x.cursor, x.parent]));
    const keep = new Set(shown.call !== undefined ? [shown.call] : []);
    for (const cursor of firsts.values()) for (let at = cursor; at !== null && at !== undefined && !keep.has(at); at = parentOf.get(at) ?? null) keep.add(at);
    const reduced = events.filter((e) => e.kind === 'run.admitted' || e.kind === 'run.exited' || (e.kind === INVOKED && keep.has(e.cursor)));
    const small = derivedCapabilities(runCalls(reduced), key);
    const smallCandidate = revised({ derivedFrom: { runId, ...(small?.call ? { call: small.call.cursor } : {}), capabilityId: small?.capabilityId ?? '', readAt: c.run.readAt, readBy: READER }, cards: (small?.capabilities ?? []).map((x, i) => card(\`c\${i + 1}\`, x.capabilityId)), bindings: [] }, 1);
    const smallBound = /** @type {any} */ (bind(smallCandidate, binding, policy.roles, bounds));
    const again = refused(smallBound) ? { error: 'refused' } : compositionSource({ target: c.target, intent: c.purpose, operations: operationsOf(smallBound, policy.roles), forms: policy.promotion.forms, inputs, output });
    const sizeFollowsCards = reduced.length < events.length && same(smallCandidate, candidate) && 'source' in again && again.source === source && [...source].length <= policy.promotion.sourceMaxChars;

    // ------------------------------------------------------------ a composition stored in the copying shape, read again
    const call = derived?.call;
    const copied = {
      ...structuredClone(refused(bound) ? candidate : bound),
      source: { capabilityId: first, namespaceId: 'sidefx:capabilities', capabilityRevision: '1', documentDigest: \`sha256:\${'e'.repeat(64)}\`, document: { capabilityId: first, scenarios: [] }, readRunId: runId, readAt: c.run.readAt, readBy: READER },
      ...(call ? { scenario: { derivedFrom: { runId, call: call.cursor, capabilityId: call.capabilityId, readAt: c.run.readAt, readBy: READER }, operations: [] } } : { runCapture: { source: { runId, readAt: c.run.readAt, readBy: READER }, run: { root: { capabilityId: run.root.capabilityId } } } }),
    };
    delete copied.derivedFrom;
    const principal = READER;
    const doc = {
      id: \`p\${principal.replace(/-/g, '')}.m000000000001\`, compositionId: 'm000000000001', principalId: principal, title: c.caseId.slice(0, 80), createdAt: c.run.readAt, updatedAt: c.run.readAt,
      counters: { card: placedIds.length, binding: 1 }, history: { undo: [], redo: [] }, candidate: copied, layout: { revision: 0, positions: [], expanded: [] },
      import: { capabilityId: first, namespaceId: 'sidefx:capabilities', conversationId: 'c000000000001', turnId: 't1', requestedAt: c.run.readAt },
    };
    const kept = { id: \`\${doc.id}.\${copied.revision}\`, compositionId: doc.compositionId, principalId: principal, at: c.run.readAt, by: 'edit', intent: 'derive', candidate: copied };
    const readBack = readDocument('compositions', doc.id, JSON.stringify(doc));
    const revisionBack = readDocument('composition-revisions', kept.id, JSON.stringify(kept));
    const expectedFrom = call ? { runId, call: call.cursor, capabilityId: call.capabilityId, readAt: c.run.readAt, readBy: READER } : { runId, capabilityId: run.root.capabilityId, readAt: c.run.readAt, readBy: READER };
    const storedReadByReference = [readBack?.candidate, revisionBack?.candidate].every((x) => !!x && same(x.cards, copied.cards) && same(x.bindings, copied.bindings) && same(x.derivedFrom, expectedFrom) && x.digest === candidateDigest(x) && !('source' in x) && !('scenario' in x) && !('runCapture' in x))
      && !!readBack && !('import' in readBack);

${s.slice(b)}`;

once(`    const states = [{}, { open: String(deepest?.cursor ?? 'root'), derive: key, producer: shown.producer }, { open: String(shown.bound?.cursor ?? 'root'), steps: 'root', derive: /** @type {const} */ ('root'), producer: shown.producer }];`, `    const states = [{}, { open: String(deepest?.cursor ?? 'root'), derive: key }, { open: String(shown.call ?? 'root'), steps: 'root', derive: /** @type {const} */ ('root') }];`);
once(`      producerNamed,
      oneCard,`, `      cardsFromRun,
      everyCard,`);
once(`      sourceIndependentOfRun,`, `      sizeFollowsCards,`);
fs.writeFileSync(f, s);
console.log('ok');
