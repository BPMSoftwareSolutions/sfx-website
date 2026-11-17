// Build step 1a: src/lib/composition.js without the copied members (source, scenario, runCapture). A candidate is cards,
// bindings, an optional basis and where it was derived from, by reference.
//   node flight-work/frontier-composition-correction-20261116/work/build/01-composition.mjs
import fs from 'node:fs';

const f = 'src/lib/composition.js';
let s = fs.readFileSync(f, 'utf8');
const once = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 100)}`); s = s.replace(a, () => b); };
/** Remove from the start of `a` up to (not including) `b`. */
const cut = (a, b) => { const i = s.indexOf(a); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`cut not found: ${a.slice(0, 80)}`); s = s.slice(0, i) + s.slice(j); };

once(` * A derived candidate also carries a scenario (docs/compose-orchestration-plan.md 3, 7.2; compose/orchestration-defs):
 * the operations of one source capability in their order, each a step or a call, every call claimed as what a run
 * called. The digest covers the operations' meaning in their order; where the scenario was derived from and which run
 * showed each claim are provenance and stay out (OD8, as a source's read does). Every edit carries the scenario; a card a
 * claim names cannot be removed (card-called); removing the segment clears the scenario (slice 1: one segment, the
 * source capability's operations, moved and removed as one).
`, ` * Composition is by reference (docs/composition-by-reference.md, CE1 to CE3): a candidate names the capabilities it
 * binds and never carries a declaration, a copied operation or a run's evidence. A candidate derived from a run names
 * that run and the call it came from (derivedFrom): provenance, outside the digest, as a card's read is. Its operations
 * are its cards in the order they were placed (the ids the composition minted; ./composition-dsl.js writes them).
`);
once(` * @typedef {{capabilityId: string, namespaceId: string, capabilityRevision: string, documentDigest: string, document: Record<string, unknown>, readRunId: string, readAt: string, readBy: string}} Source
 *   An imported declaration (contracts/workbench/compose/promotion-defs source): the complete authority as answered, with its
 *   identity, revision and digests (meaning) and the read that answered it (provenance).
 * @typedef {{runId: string, call: number}} ShownBy
 *   The run and the call (its nested invocation's cursor) that showed a claim: provenance.
 * @typedef {{card: string, capabilityId: string, shownBy: ShownBy}} Claim
 *   A claimed call: the card of the capability the run called from the operation, and the call that showed it.
 * @typedef {{id: string, operationId: string, role: 'step'|'call', port: string, claim?: Claim}} ScenarioOperation
 *   One operation of the scenario, in order: its own id (o1, o2, ...), the source operation's id, a step or a call, its
 *   port's platform, and for a call its claim.
 * @typedef {{runId: string, call: number, capabilityId: string, readAt: string, readBy: string}} DerivedFrom
 *   The run and call the scenario was derived from, the capability that call reached, and whose read of the run's
 *   evidence it was and when: provenance.
 * @typedef {{derivedFrom: DerivedFrom, operations: ScenarioOperation[]}} Scenario
 *   compose/orchestration-defs scenario: one segment, the source capability's operations in their order.
 * @typedef {{revision: number, digest: string, basis?: Basis, source?: Source, scenario?: Scenario, runCapture?: import('./composition-run-capture.js').RunCapture, cards: Card[], bindings: Binding[]}} Candidate
`, ` * @typedef {{runId: string, call?: number, capabilityId: string, readAt: string, readBy: string}} DerivedFrom
 *   The run a candidate was derived from, the call of it that reached the capability (its nested invocation's cursor;
 *   absent when the capability is the run's own), that capability, and whose read of the run it was and when: a
 *   reference, never a copy of the run.
 * @typedef {{revision: number, digest: string, basis?: Basis, derivedFrom?: DerivedFrom, cards: Card[], bindings: Binding[]}} Candidate
`);
once(` * @typedef {{error: 'not-found'|'limit-cards'|'limit-bindings'|'no-port'|'same-card'|'duplicate'|'out-of-bounds'|'unchanged'|'empty'|'card-called'}} Refusal
 *   empty: undo or redo with nothing kept to return to. card-called: a claim of the scenario names the card.
`, ` * @typedef {{error: 'not-found'|'limit-cards'|'limit-bindings'|'no-port'|'same-card'|'duplicate'|'out-of-bounds'|'unchanged'|'empty'}} Refusal
 *   empty: undo or redo with nothing kept to return to.
`);
once(` * @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'|'runCapture'>} candidate
 */
export function canonicalCandidate(candidate) {`, ` * @param {Pick<Candidate, 'cards'|'bindings'|'basis'>} candidate
 */
export function canonicalCandidate(candidate) {`);
once(`    // An imported declaration is meaning, whole (its identity, revision, digests and every member of its document); the
    // read that answered it is provenance, as a card's is.
    ...(candidate.source ? { source: sourceMeaning(candidate.source) } : {}),
    // A scenario's operations are meaning, in their order (CC8: never sorted); where it was derived from and which run
    // showed each claim are provenance (OD8).
    ...(candidate.scenario ? { scenario: scenarioMeaning(candidate.scenario) } : {}),
    ...(candidate.runCapture ? { runCapture: runCaptureMeaning(candidate.runCapture) } : {}),
`, '');
cut('/** An imported source\'s meaning: what a promotion is made from. @param {Source} source */', '/** The SHA-256 of a candidate\'s canonical form');
once(`/** The SHA-256 of a candidate's canonical form, as sha256:<hex>. @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'|'runCapture'>} candidate */`,
  `/** The SHA-256 of a candidate's canonical form, as sha256:<hex>. @param {Pick<Candidate, 'cards'|'bindings'|'basis'>} candidate */`);
once(` * @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'source'|'scenario'|'runCapture'>} next @param {number} revision`, ` * @param {Pick<Candidate, 'cards'|'bindings'|'basis'|'derivedFrom'>} next @param {number} revision`);
once(`    ...(next.source ? { source: next.source } : {}),
    ...(next.scenario ? { scenario: next.scenario } : {}),
    ...(next.runCapture ? { runCapture: next.runCapture } : {}),
`, `    ...(next.derivedFrom ? { derivedFrom: next.derivedFrom } : {}),
`);
once(`/** What every edit carries over unchanged. @param {Pick<Candidate, 'basis'|'source'|'scenario'|'runCapture'>} c */
const carried = (c) => ({ basis: c.basis, source: c.source, scenario: c.scenario, runCapture: c.runCapture });

/** The cards the scenario's claims name. @param {Pick<Candidate, 'scenario'>} candidate @returns {Set<string>} */
export const claimedCards = (candidate) => new Set((candidate.scenario?.operations ?? []).flatMap((o) => (o.claim ? [o.claim.card] : [])));
`, `/** What every edit carries over unchanged: the basis, and where the candidate was derived from. @param {Pick<Candidate, 'basis'|'derivedFrom'>} c */
export const carried = (c) => ({ basis: c.basis, derivedFrom: c.derivedFrom });

/** The candidate's cards in the order they were placed: the order of its operations. @param {Pick<Candidate, 'cards'>} candidate @returns {Card[]} */
export const inOrder = (candidate) => [...candidate.cards].sort(byId);
`);
once(` * candidate and ports those cards declare; every claim of the scenario names a card of the candidate, holding the
 * capability it claims; the scenario's segment is the imported source's own operations, each once; every position and
 * expanded card names a card of the candidate.`, ` * candidate and ports those cards declare; every position and expanded card names a card of the candidate.`);
cut('  const scenario = candidate.scenario;\n  if (scenario) {', '  for (const p of layout.positions)');
once(` * Remove a card and every binding that names it. Only the person's post removes a card (CC13). Refused (card-called)
 * while a claim of the scenario names it: a claimed call keeps its card until its segment is removed.
`, ` * Remove a card and every binding that names it. Only the person's post removes a card (CC13).
`);
once(`  if (claimedCards(candidate).has(cardId)) return { error: 'card-called' };
`, '');
cut('/**\n * Remove the scenario\'s segment (slice 1:', '/**\n * Take a newer revision of a card\'s capability (X6)');
fs.writeFileSync(f, s);
console.log('composition.js ok;', s.split('\n').length, 'lines; remaining mentions:', (s.match(/scenario|runCapture|\bsource\b/g) ?? []).length);
