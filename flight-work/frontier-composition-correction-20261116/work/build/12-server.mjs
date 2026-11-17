// Build step 4c: the server modules that wired the copying path: compositions (the derived card applied by reference),
// the composer's routes, the review, the list, the edits, the run page's derive sheet and the admin wiring.
//   node flight-work/frontier-composition-correction-20261116/work/build/12-server.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };
/** Remove from the start of `a` up to (not including) `b`. */
const cut = (s, a, b) => { const i = s.indexOf(a); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`cut not found: ${a.slice(0, 80)}`); return s.slice(0, i) + s.slice(j); };

// ------------------------------------------------------------------ compositions.js
edit('src/server/workbench/compositions.js', (s) => {
  s = once(s, `import { emptyCandidate, emptyLayout, integrityProblems, moveTo, nextIds, place, pruned, refused, revised } from '../../lib/composition.js';
import { applyDerivation as deriveInto } from '../../lib/composition-derive.js';
import { freeSpot } from '../../lib/canvas-layout.js';
`, `import { emptyCandidate, emptyLayout, integrityProblems, moveTo, nextIds, pruned, refused, revised } from '../../lib/composition.js';
`);
  s = once(s, ` *   resolveCard                    a capability as this person's own validated catalog and details reads answer it
 *                                  (CC3), never from the request
`, ` *   resolveCard                    a capability as this person's own validated catalog and details reads answer it
 *                                  (CC3), never from the request
 *   applyDerived                   a composition derived from a run, by reference: its one card and the run it names
`);
  s = once(s, ` * @typedef {{candidate: Candidate, layout?: Layout, counters?: {card: number, binding: number}, history?: {undo: number[], redo: number[]}, subject?: string, ref?: Record<string, unknown>, extra?: Record<string, unknown>, clear?: ('import'|'derivation')[]}} MeaningChange
 *   clear: the composition's references the change settles, removed in the same write (a derivation applied clears its
 *   pending derivation and its import read: workbench/composition v5 keeps no derivation without its import).
`, ` * @typedef {{candidate: Candidate, layout?: Layout, counters?: {card: number, binding: number}, history?: {undo: number[], redo: number[]}, subject?: string, ref?: Record<string, unknown>, extra?: Record<string, unknown>}} MeaningChange
`);
  s = cut(s, `    /**
     * Keep a complete run capture as meaning through the existing revision/history boundary.`, `    /**
     * Rename: a document edit;`);
  s = once(s, `        const kept = Object.fromEntries(Object.entries(doc).filter(([k]) => !(m.clear ?? []).includes(/** @type {any} */ (k))));
        return { ...kept, updatedAt,`, `        return { ...doc, updatedAt,`);
  s = once(s, `    /**
     * Record (or clear, with null) one of the composition's turn references: a pending import or the latest promotion
     * (contracts/workbench/compose/promotion-defs importRef, promotionRef; compose/orchestration-defs derivationRef: a derivation proposed, written after its import and cleared before it). A document edit; the candidate is untouched.
     * Conditional, retried on the fresh document when another change got there first.
     * @param {string} principalId @param {string} compositionId @param {'import'|'promotion'|'derivation'} member @param {any | null} ref`, `    /**
     * Record (or clear, with null) the composition's latest promotion (contracts/workbench/compose/promotion-defs
     * promotionRef). A document edit; the candidate is untouched. Conditional, retried on the fresh document when another
     * change got there first.
     * @param {string} principalId @param {string} compositionId @param {'promotion'} member @param {any | null} ref`);
  s = cut(s, `    /**
     * Apply an imported declaration (an approved read's answer)`, `    /**
     * Whether a turn may be admitted as far as a composition is concerned`);
  s = once(s, `    /**
     * Whether a turn may be admitted as far as a composition is concerned`, `    /**
     * A composition derived from a run, by reference (docs/composition-by-reference.md): its first change of meaning
     * places the one card the person's own reads resolved (CC3) at the grid's origin and names the run it came from
     * (derivedFrom: provenance, outside the digest). Nothing of the run is kept. Refused (conflict) for another revision.
     * @param {string} principalId @param {string} compositionId @param {number} at
     * @param {Omit<Card, 'id'>} card @param {import('../../lib/composition.js').DerivedFrom} derivedFrom
     */
    async applyDerived(principalId, compositionId, at, card, derivedFrom) {
      return this.changeMeaning(
        principalId,
        compositionId,
        at,
        (doc) => {
          if (doc.candidate.cards.length >= bounds.cardsMax) return { error: 'limit-cards' };
          const { card: cardId } = nextIds(doc.counters);
          const candidate = revised({ basis: doc.candidate.basis, derivedFrom, cards: [...doc.candidate.cards, { ...card, id: cardId }], bindings: doc.candidate.bindings }, doc.candidate.revision + 1);
          const moved = moveTo(doc.layout, cardId, 0, 0, layoutBounds);
          return { candidate, counters: { ...doc.counters, card: doc.counters.card + 1 }, ...(refused(moved) ? {} : { layout: /** @type {Layout} */ (moved) }), subject: cardId };
        },
        { by: 'edit', intent: 'derive', ref: { conversationId: undefined } }
      );
    },

    /**
     * Whether a turn may be admitted as far as a composition is concerned`);
  // A derivation names no turn: its kept revision has no ref.
  s = once(s, `        { by: 'edit', intent: 'derive', ref: { conversationId: undefined } }`, `        { by: 'edit', intent: 'derive' }`);
  return s;
});

// ------------------------------------------------------------------ compose-admin.js
edit('src/server/workbench/compose-admin.js', (s) => {
  s = once(s, ` *   ./compose-derive.js      a composition derived from a run's call, its scenario, an operation inspected and its claims
 *                            beside a run (docs/compose-orchestration-plan.md 7.3, 7.4)`, ` *   ./compose-derive.js      a composition derived from a run, by reference: one card and the run it names
 *   ./compose-promotion.js   a composition promoted into a new declared capability, its cards bound as providers`);
  s = once(s, `import { createComposePromotion, sourceSummary } from './compose-promotion.js';
import { createComposeDerive, runCaptureSummary } from './compose-derive.js';
import { scenarioSummary } from '../../lib/orchestration-view.js';`, `import { createComposePromotion } from './compose-promotion.js';
import { createComposeDerive } from './compose-derive.js';
import { operationsOf } from '../../lib/composition-dsl.js';`);
  s = once(s, `  compose: ['compose-new', 'compose-import', 'compose-derive'],`, `  compose: ['compose-new', 'compose-derive'],`);
  s = once(s, `    'compose-import', 'compose-import-apply', 'compose-promote',
    'compose-derive-apply', 'compose-segment-remove',
  ],`, `    'compose-promote',
  ],`);
  s = once(s, `  'compose-import': 'promotion', 'compose-import-apply': 'promotion', 'compose-promote': 'promotion',
  'compose-derive': 'derive', 'compose-derive-apply': 'derive', 'compose-segment-remove': 'edits',`, `  'compose-promote': 'promotion',
  'compose-derive': 'derive',`);
  s = once(s, ` * the proposal the inspector or the canvas shows (query/workbench v5). op and compare: the operation inspected and the run
 * the claims are compared with (query/workbench v7).
 */
const KEPT_VIEW = Object.freeze(['viewpoint', 'altitude', 'outline', 'panel', 'inspect', 'card', 'binding', 'q', 'section', 'turn', 'op', 'compare']);`, ` * the proposal the inspector or the canvas shows (query/workbench v5).
 */
const KEPT_VIEW = Object.freeze(['viewpoint', 'altitude', 'outline', 'panel', 'inspect', 'card', 'binding', 'q', 'section', 'turn']);`);
  s = once(s, `    ...(doc.candidate.source ? { source: sourceSummary(doc) } : {}),
    // Compose orchestrations (compose-view v9): the scenario the candidate carries, and a derivation proposed, not applied.
    ...(doc.candidate.scenario ? { scenario: scenarioSummary(doc.candidate) } : {}),
    ...(doc.candidate.runCapture ? { runCapture: runCaptureSummary(doc.candidate.runCapture) } : {}),
    ...(doc.derivation ? { derivation: doc.derivation } : {}),`, `    // Where the candidate was derived from: the run it names, by reference.
    ...(doc.candidate.derivedFrom ? { derivedFrom: doc.candidate.derivedFrom } : {}),`);
  s = once(s, `    // A proposed import, with its read's phase (./compose-promotion.js).
    const pending = await promotion.importOf(ctx, doc);
    // The scenario, the operation inspected and the claims beside a run (./compose-derive.js).
    const derived = await derive.viewOf(ctx, doc, query);
    // A proposal's meaning part is inspected by its turn, while that turn carries one (?inspect=proposal&turn=); an
    // operation by its id, while the scenario holds it (?inspect=operation&op=).
    const inspected = query.inspect === 'proposal'
      ? (proposal.items ?? []).some((/** @type {any} */ i) => i.turn === query.turn) ? { inspect: 'proposal', turn: query.turn } : {}
      : query.inspect === 'operation'
        ? derived.operation ? { inspect: 'operation', op: derived.operation.id } : {}
        : query.inspect ? { inspect: query.inspect } : {};
    /** @type {{card?: string, binding?: string, inspect?: any, turn?: string, op?: string}} */`, `    // A proposal's meaning part is inspected by its turn, while that turn carries one (?inspect=proposal&turn=).
    const inspected = query.inspect === 'proposal'
      ? (proposal.items ?? []).some((/** @type {any} */ i) => i.turn === query.turn) ? { inspect: 'proposal', turn: query.turn } : {}
      : query.inspect ? { inspect: query.inspect } : {};
    /** @type {{card?: string, binding?: string, inspect?: any, turn?: string}} */`);
  s = once(s, `        composition: { ...summaryOf(doc), ...(pending ? { import: pending } : {}) },`, `        composition: summaryOf(doc),`);
  s = once(s, `        proposal,
        ...(derived.scenario ? { scenario: derived.scenario } : {}),
        ...(derived.runCapture ? { runCapture: derived.runCapture } : {}),
        ...(derived.operation ? { operation: derived.operation } : {}),
        ...(derived.compare ? { compare: derived.compare } : {}),
      },`, `        proposal,
        // The operations a promotion would declare, in order (src/lib/composition-dsl.js; no read).
        operations: operationsOf(doc.candidate, deps.policy.compose.roles),
      },`);
  s = once(s, `  // Import and promotion (./compose-promotion.js): the review page draws its state too.
  const promotion = createComposePromotion(/** @type {any} */ (shared));
  // Compose orchestrations (./compose-derive.js): the review page draws its scenario too.
  const derive = createComposeDerive(/** @type {any} */ (shared));`, `  // Promotion (./compose-promotion.js): the review page draws its state too.
  const promotion = createComposePromotion(/** @type {any} */ (shared));
  // A composition derived from a run (./compose-derive.js).
  const derive = createComposeDerive(/** @type {any} */ (shared));`);
  s = once(s, `driftOf: edits.driftOf, outlineOf: edits.outlineOf, promotion, derive });`, `driftOf: edits.driftOf, outlineOf: edits.outlineOf, promotion });`);
  return s;
});

// ------------------------------------------------------------------ compose-simulate.js
edit('src/server/workbench/compose-simulate.js', (s) => {
  s = once(s, ` *   promotion: ReturnType<typeof import('./compose-promotion.js').createComposePromotion>,
 *   derive: ReturnType<typeof import('./compose-derive.js').createComposeDerive>,`, ` *   promotion: ReturnType<typeof import('./compose-promotion.js').createComposePromotion>,`);
  s = once(s, `outlineOf, promotion, derive } = deps;`, `outlineOf, promotion } = deps;`);
  s = once(s, `      // Proposing for admission (screens 28, 29): the promotion of an imported candidate (./compose-promotion.js).
      const source = promotion.sourceOf(doc);
      const review = { ...(await reviewOf(/** @type {string} */ (ctx.principal), doc, await driftOf(ctx, doc))), status: statusOf(ctx, doc), admission: await promotion.admissionOf(ctx, doc), ...(source ? { source } : {}) };
      // A derived composition's scenario as it would be proposed: every operation and claim (compose-view v9 review scenario).
      const scenario = derive.reviewOf(ctx, doc);
      const runCapture = derive.captureReviewOf(doc, ctx.query);
      return render(req, res, url, viewer, 'compose-review', { ...ctx.base, run: ctx.run, composition: summaryOf(doc), review, ...(scenario ? { scenario } : {}), ...(runCapture ? { runCapture } : {}) }, { title: doc.title });`, `      // Proposing for admission (screens 28, 29): the promotion by reference (./compose-promotion.js).
      const review = { ...(await reviewOf(/** @type {string} */ (ctx.principal), doc, await driftOf(ctx, doc))), status: statusOf(ctx, doc), admission: await promotion.admissionOf(ctx, doc) };
      return render(req, res, url, viewer, 'compose-review', { ...ctx.base, run: ctx.run, composition: summaryOf(doc), review }, { title: doc.title });`);
  return s;
});

// ------------------------------------------------------------------ compose-documents.js
edit('src/server/workbench/compose-documents.js', (s) => {
  s = once(s, `import { runCaptureSummary } from './compose-derive.js';\n`, '');
  s = once(s, `            ...(d.candidate.runCapture ? { runCapture: runCaptureSummary(d.candidate.runCapture) } : {}),\n`, '');
  return s;
});

// ------------------------------------------------------------------ compose-edits.js
edit('src/server/workbench/compose-edits.js', (s) => {
  s = once(s, ` *   segment-remove                 the scenario's segment removed as one (docs/compose-orchestration-plan.md 4, 7.3: its
 *                                  operations share their state in order); its cards and the imported source stay. A card
 *                                  a claim names is never removed alone (card-called)
`, '');
  s = once(s, `remove, removeSegment, repin,`, `remove, repin,`);
  s = once(s, `  empty: 'conflict',
  'card-called': 'card-called',
});`, `  empty: 'conflict',
});`);
  s = cut(s, `        case 'compose-segment-remove':`, `        case 'compose-move':`);
  return s;
});

// ------------------------------------------------------------------ runs.js: the derive sheet by reference
edit('src/server/workbench/runs.js', (s) => {
  s = once(s, `import { captureRun } from '../../lib/composition-run-capture.js';\n`, '');
  s = once(s, `   * once the run ended (partial before). The toolbar selects the whole root; numeric call selectors remain explicit.
   * @param {string} runId @param {import('../../sfx-api/events.js').EventsRead} read @param {OrchestrationState} view @param {boolean} ended @param {string} principal
   */
  function orchestrationOf(runId, read, view, ended, principal) {`, `   * once the run ended (partial before). The toolbar derives from the whole run: what its output names as the producer
   * of its outcome (output, as read), else its own capability; a call's card derives from that call.
   * @param {string} runId @param {import('../../sfx-api/events.js').EventsRead} read @param {OrchestrationState} view @param {boolean} ended @param {Record<string, any> | null} output
   */
  function orchestrationOf(runId, read, view, ended, output) {`);
  s = once(s, `      ...(view.derive && view.derive !== 'root' ? { derive: Number(view.derive) } : {}),`, `      ...(view.derive ? { derive: view.derive === 'root' ? /** @type {const} */ ('root') : Number(view.derive), producer: output ? resolvePointer(output, policy.retained.producerPointer) : undefined } : {}),`);
  s = once(s, `    const capture = view.derive === 'root'
      ? captureRun(/** @type {any[]} */ (read.events), { runId, eventsDigest: read.digest, readAt: new Date(now()).toISOString(), readBy: principalOf(principal) })
      : undefined;
    const operations = run.executions.flatMap((e) => e.operations);
    const derive = capture ? { call: 'root', capabilityId: run.root.capabilityId, derivable: !('error' in capture), ...('error' in capture ? { refusal: capture.error } : { counts: { operations: operations.length, steps: operations.filter((o) => o.role === 'step').length, calls: run.calls.length, callees: new Set(run.calls.map((c) => c.capabilityId)).size, executions: run.executions.length } }) } : undefined;
    const exited = ended || read.events.some((e) => e.kind === 'run.exited');
    return { state: exited ? 'ok' : 'partial', ...drawn, work: 'root', ...(derive ? { derive } : {}), ...(view.outline ? { outline: /** @type {const} */ (true) } : {}) };`, `    const exited = ended || read.events.some((e) => e.kind === 'run.exited');
    return { state: exited ? 'ok' : 'partial', ...drawn, work: 'root', ...(view.outline ? { outline: /** @type {const} */ (true) } : {}) };`);
  s = once(s, `orchestration: orchestrationOf(runId, await reads.readEvents({ runId, token }), view, true, r.principalId) } : kept;`, `orchestration: orchestrationOf(runId, await reads.readEvents({ runId, token }), view, true, out?.kind === 'output' ? /** @type {Record<string, any>} */ (out.output) : null) } : kept;`);
  s = once(s, `      // The Orchestration tab draws from the same events read (one read per view).
      const charts = () => (charted ? { orchestration: orchestrationOf(runId, events, view, typeof runDoc?.endedAt === 'string' && runDoc.endedAt.length > 0, r.principalId) } : {});`, `      // The Orchestration tab draws from the same events and output reads (one read each per view).
      const charts = () => (charted ? { orchestration: orchestrationOf(runId, events, view, typeof runDoc?.endedAt === 'string' && runDoc.endedAt.length > 0, output?.kind === 'output' ? /** @type {Record<string, any>} */ (output.output) : null) } : {});`);
  return s;
});

// ------------------------------------------------------------------ admin.js: the compose wiring's words
edit('src/server/workbench/admin.js', (s) => {
  s = once(s, `    // Import and promotion (./compose-promotion.js): the generic invocation preparation, the finished run's output read with
    // the person's bearer, and the person's conversation as it stands.`, `    // Promotion (./compose-promotion.js): the generic invocation preparation and declared-contract read, the finished run's
    // output read with the person's bearer, and the person's conversation as it stands.`);
  s = once(s, `    // Compose orchestrations (docs/compose-orchestration-plan.md 7.3, OD11): a run's retained events, read with the person's
    // own bearer, to derive a composition from one of its calls and to compare its claims with a run. A read (X2).`, `    // A composition derived from a run (./compose-derive.js): the run's events and output, read with the person's own
    // bearer, name what it binds. A read (X2).`);
  return s;
});
