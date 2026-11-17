// @ts-check
/**
 * ARCHITECTURE VIOLATION, recorded 2026-11-16 (docs/composition-by-reference.md, rules CE1 to CE3; AGENTS.md rule 13).
 * Import copies a capability's whole declaration into the candidate, and promotion has the estate re-express that copy
 * under another identity: a clone. Composition binds existing capabilities as providers and names them by identity and
 * digest. Kept as built until the correction: do not extend this module, and do not model another on it.
 *
 * The Capability Composer's import and promotion (flight frontier-compose-promotion-20261115, plan revision 10, step 3):
 * a declared capability's complete authority imported into a saved, principal-owned composition, and that saved
 * candidate promoted into a new admitted capability under a target identity. Generic: the capabilities an import and a
 * promotion invoke are policy data (policy/workbench compose.promotion), resolved like any declared invocation
 * (./invocations.js prepare: catalogue membership, the declared root input, its exact schema revision, the payload's
 * conformance); no capability, provider or source identity selects code here.
 *
 *   compose-import        a new composition, or the captured root's declaration for an existing composition, and the
 *                         read proposed in its own conversation (CD8: the OV3 panel draws its approval card)
 *   compose-import-apply  the approved read's answer (held to workbench/compose/imported-declaration) applied as the
 *                         candidate's next revision: its source, and the source capability placed as a card
 *   compose-promote       the saved candidate resolved from the person's store, the exact request built from it
 *                         (workbench/compose/promotion-request), prepared and proposed as a turn; approval admits it only
 *                         while the candidate is still that revision and digest (compositions.approvalCurrent)
 *
 * Nothing here admits a run (CC1, W1): every effect is a turn the person approves in the conversation. Reading a turn's
 * phase and a finished run's output is a read with the person's own bearer (X2). Log lines name compositions, turns and
 * dispositions only (CC15).
 */
import { canonicalCandidate, sourceMeaning } from '../../lib/composition.js';
import { canonicalDigest } from '../../lib/authoring.js';
import { validate as validateRequest } from '../../generated/validators/workbench-compose-promotion-request.js';
import { validate as validateResult } from '../../generated/validators/workbench-compose-promotion-result.js';
import { validate as validateImported } from '../../generated/validators/workbench-compose-imported-declaration.js';
import { principalOf } from './store.js';
import { proposeOwn } from './compose-ask.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/** A finished turn's phases. */
const FINISHED = new Set(['completed', 'failed']);

/** A prepare disposition as the notice the composer answers with (content/workbench notices). @param {string} d */
const noticeOf = (d) => (d === 'not-declared' ? 'not-declared' : d === 'too-large' ? 'too-large' : d === 'invalid-input' ? 'conflict' : 'unavailable');

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   invocations: import('./invocations.js').Invocations,
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   conversation: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 * }} deps
 */
/** The imported source as a frame draws it (compose/promotion-defs sourceSummary), derived from the kept document, or undefined. @param {any} doc */
export function sourceSummary(doc) {
  const s = doc.candidate.source;
  if (!s) return undefined;
  const scenarios = Array.isArray(s.document.scenarios) ? s.document.scenarios : [];
  const steps = scenarios.flatMap((/** @type {any} */ sc) => {
    const bindings = new Map((sc.portBindings ?? []).map((/** @type {any} */ b) => [b.portId, b]));
    return (sc.operations ?? []).map((/** @type {any} */ op) => ({
      scenario: String(sc.scenarioId), operation: String(op.operationId), kind: String(op.kind),
      ...(op.portId ? { port: String(op.portId) } : {}),
      ...(bindings.get(op.portId)?.platformCapabilityId ? { platform: String(bindings.get(op.portId).platformCapabilityId) } : {}),
    }));
  });
  return {
    capabilityId: s.capabilityId, namespaceId: s.namespaceId, capabilityRevision: s.capabilityRevision, documentDigest: s.documentDigest, readRunId: s.readRunId,
    scenarios: scenarios.length, operations: steps.length,
    ports: scenarios.reduce((/** @type {number} */ n, /** @type {any} */ sc) => n + (sc.portBindings ?? []).length, 0),
    contracts: (Array.isArray(s.document.contracts) ? s.document.contracts : []).map((/** @type {any} */ c) => String(c.id)).slice(0, 200),
    steps: steps.slice(0, 2000),
  };
}

export function createComposePromotion(deps) {
  const { paths, compositions, invocations, service, readOutput, conversation, policy, composeCopy, done, logger, now } = deps;
  const declared = policy.compose.promotion;
  const words = composeCopy.promotion;
  const iso = () => new Date(now()).toISOString();
  const fill = (/** @type {string} */ s, /** @type {Record<string, string | number>} */ v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

  /** The turn a reference names, as the person's conversation keeps it now (refreshed with their bearer), or null. */
  async function turnOf(/** @type {ComposeCtx} */ ctx, /** @type {{conversationId: string, turnId: string}} */ ref) {
    const doc = await conversation(/** @type {string} */ (ctx.principal), ref.conversationId, ctx.token);
    return doc?.turns?.find((/** @type {any} */ t) => t.turnId === ref.turnId) ?? null;
  }

  /**
   * Propose a promotion's invocation turn: in the conversation the latest promotion already uses when it takes another
   * turn, else a new one.
   * @param {string} principal @param {{objective: string, title: string, invocation: any}} turn @param {string | undefined} conversationId
   */
  async function propose(principal, turn, conversationId) {
    let proposed = conversationId ? await service.proposeTurn(principal, { conversationId, ...turn }) : { disposition: 'not-found' };
    if (proposed.disposition === 'not-found' || proposed.disposition === 'limit-turns' || proposed.disposition === 'busy') proposed = await service.proposeTurn(principal, turn);
    return proposed;
  }

  const sourceOf = sourceSummary;

  return {
    sourceOf,

    /** A pending import as a frame draws it (compose/promotion-defs importSummary), or undefined. @param {ComposeCtx} ctx @param {any} doc */
    async importOf(ctx, doc) {
      const ref = doc.import;
      if (!ref) return undefined;
      const turn = await turnOf(ctx, ref);
      return { capabilityId: ref.capabilityId, namespaceId: ref.namespaceId, conversationId: ref.conversationId, turnId: ref.turnId, phase: turn?.phase ?? 'gone' };
    },

    /**
     * The review's promotion state (compose/promotion-defs admission): no-source; ready (the form); proposed (the latest
     * promotion and its turn's phase, stale when the candidate changed since); finished (its run's answer, held to
     * workbench/compose/promotion-result, or the run's failure).
     * @param {ComposeCtx} ctx @param {any} doc
     */
    async admissionOf(ctx, doc) {
      if (!doc.candidate.source) return { state: 'no-source' };
      const offer = { capability: declared.promote.capability, proofCases: declared.proofCases };
      const p = doc.promotion;
      if (!p) return { state: 'ready', ...offer };
      const turn = await turnOf(ctx, p);
      const stale = doc.candidate.revision !== p.revision || doc.candidate.digest !== p.digest;
      if (!turn || !FINISHED.has(turn.phase) || typeof turn.runId !== 'string') return { state: 'proposed', ...offer, promotion: p, phase: turn?.phase ?? 'gone', stale };
      const finished = { state: 'finished', ...offer, promotion: p, phase: turn.phase, stale, runId: turn.runId };
      if (turn.phase === 'failed') return { ...finished, failure: { ...(turn.result?.failure?.code ? { code: String(turn.result.failure.code).slice(0, 200) } : {}), ...(turn.result?.failure?.message ? { message: String(turn.result.failure.message).slice(0, 2000) } : {}) } };
      if (!ctx.token || !readOutput) return finished;
      const read = await readOutput({ runId: turn.runId, token: ctx.token });
      if (read.kind !== 'output' || !validateResult(read.output)) return finished;
      return { ...finished, result: read.output };
    },

    /** The import and promotion posts. @param {ComposeCtx} ctx */
    async post(ctx) {
      const { res, route, post, principal, token } = ctx;
      const input = /** @type {NonNullable<ComposeCtx['post']>} */ (post).input;
      const intent = /** @type {NonNullable<ComposeCtx['post']>} */ (post).intent;
      if (intent === 'compose-import') {
        if (!principal || !token) return done(res, paths.compose(), 'needs-identity');
        const existing = 'id' in route ? await compositions.get(principal, route.id) : null;
        if ('id' in route && !existing) return deps.renderer.notFound(ctx.req, res, ctx.url);
        const root = existing?.doc.candidate.runCapture?.run.root;
        if (existing && !root) return done(res, paths.composition(existing.doc.compositionId), 'conflict');
        const title = existing?.doc.title ?? input.title.trim().slice(0, policy.compose.titleMaxChars);
        const made = existing ? { disposition: 'composition-created', compositionId: existing.doc.compositionId } : await compositions.create(principal, title);
        if (made.disposition !== 'composition-created') return done(res, paths.compose(), made.disposition);
        const id = made.compositionId;
        // An existing capture supplies its root identity; the posted selection cannot replace it.
        const capabilityId = root?.capabilityId ?? input.capabilityId;
        const namespaceId = root?.namespaceId ?? declared.import.namespace;
        const prepared = await invocations.prepare({ capabilityId: declared.import.capability, namespaceId: declared.import.namespace, ...(declared.import.inputContract ? { inputContract: declared.import.inputContract } : {}), payload: { capabilityId, namespaceId } }, token);
        if (prepared.disposition !== 'prepared') return done(res, paths.composition(id), noticeOf(prepared.disposition));
        // In the composition's own conversation (CD8): its OV3 panel draws the read's approval card, and the approval
        // answers back here (./compose-ask.js proposeOwn).
        const proposed = await proposeOwn(deps, principal, { compositionId: id, title }, { objective: fill(words.importPending, { capability: capabilityId }), invocation: prepared.invocation });
        if (proposed.disposition !== 'proposed' || !('turnId' in proposed)) return done(res, paths.composition(id), proposed.disposition === 'busy' ? 'busy' : 'conflict');
        await compositions.setReference(principal, id, 'import', { capabilityId, namespaceId, conversationId: proposed.conversationId, turnId: proposed.turnId, requestedAt: iso() });
        logger.info('workbench composition import proposed', { compositionId: id, conversationId: proposed.conversationId, turnId: proposed.turnId, disposition: 'act-proposed' });
        return done(res, paths.composition(id), 'act-proposed');
      }
      const id = /** @type {{id: string}} */ (route).id;
      const here = paths.composition(id);
      if (!principal || !token) return done(res, here, 'needs-identity');
      const row = await compositions.get(principal, id);
      if (!row) return deps.renderer.notFound(ctx.req, res, ctx.url);
      const doc = row.doc;
      const at = Number(input.at);
      if (intent === 'compose-import-apply') {
        const ref = doc.import;
        if (!ref) return done(res, here, 'unchanged');
        // A derivation's import read is applied with its scenario (./compose-derive.js compose-derive-apply), never alone.
        if (doc.derivation) return done(res, here, 'conflict');
        const turn = await turnOf(ctx, ref);
        if (!turn || turn.phase !== 'completed' || typeof turn.runId !== 'string' || !readOutput) return done(res, here, 'busy');
        const read = await readOutput({ runId: turn.runId, token });
        if (read.kind !== 'output') return done(res, here, 'unavailable');
        const answer = read.output;
        if (!validateImported(answer) || answer.capabilityId !== ref.capabilityId || answer.document.capabilityId !== ref.capabilityId) return done(res, here, 'not-in-catalog');
        const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: ref.capabilityId, namespaceId: ref.namespaceId, cardId: 'c0' });
        if ('error' in resolved) return done(res, here, resolved.error === 'unavailable' ? 'unavailable' : resolved.error);
        const revision = resolved.card.capability.revision;
        if (typeof revision !== 'string') return done(res, here, 'unavailable');
        const source = { capabilityId: ref.capabilityId, namespaceId: ref.namespaceId, capabilityRevision: revision, documentDigest: answer.documentDigest, document: answer.document, readRunId: turn.runId, readAt: iso(), readBy: principalOf(principal) };
        const made = await compositions.applySource(principal, id, at, source, async (cardId) => ({ card: { ...resolved.card, id: cardId } }), { conversationId: ref.conversationId, turnId: ref.turnId });
        if (made.disposition !== 'ok') return done(res, here, made.disposition === 'not-found' ? 'not-found' : made.disposition === 'limit-cards' ? 'limit-cards' : 'conflict');
        logger.info('workbench composition import applied', { compositionId: id, revision: made.doc.candidate.revision, disposition: 'card-placed' });
        return done(res, here, 'card-placed');
      }
      // compose-promote
      const review = paths.composeReview(id);
      const cand = doc.candidate;
      if (cand.revision !== at || cand.digest !== input.digest || !cand.source) return done(res, review, 'conflict');
      const canonical = JSON.parse(canonicalCandidate({ cards: cand.cards, bindings: cand.bindings, ...(cand.basis ? { basis: cand.basis } : {}) }));
      const request = {
        contractId: 'composition-promotion-request.v1',
        principalId: principalOf(principal),
        compositionId: id,
        // The candidate as saved: its revision and full digest, its imported source with the document's members in the
        // order answered (shared contract schemas keep their exact text), and its canonical cards and bindings.
        candidate: { revision: cand.revision, digest: cand.digest, ...(canonical.basis ? { basis: canonical.basis } : {}), source: sourceMeaning(cand.source), cards: canonical.cards, bindings: canonical.bindings },
        target: { capabilityId: input.target, namespaceId: declared.promote.namespace },
        proof: { cases: declared.proofCases },
      };
      if (!validateRequest(request)) return done(res, review, 'conflict');
      const prepared = await invocations.prepare({ capabilityId: declared.promote.capability, namespaceId: declared.promote.namespace, ...(declared.promote.inputContract ? { inputContract: declared.promote.inputContract } : {}), payload: request }, token);
      if (prepared.disposition !== 'prepared') return done(res, review, noticeOf(prepared.disposition));
      const proposed = await propose(principal, { objective: fill(words.proposedText, { target: input.target, revision: cand.revision }), title: doc.title, invocation: prepared.invocation }, doc.promotion?.conversationId);
      if (proposed.disposition !== 'proposed' || !('turnId' in proposed)) return done(res, review, proposed.disposition === 'busy' ? 'busy' : 'conflict');
      const ref = { target: request.target, revision: cand.revision, digest: cand.digest, requestDigest: canonicalDigest(request), conversationId: proposed.conversationId, turnId: proposed.turnId, requestedAt: iso() };
      const recorded = await compositions.setReference(principal, id, 'promotion', ref);
      if (recorded !== 'ok') return done(res, review, 'conflict');
      logger.info('workbench composition promotion proposed', { compositionId: id, revision: cand.revision, conversationId: proposed.conversationId, turnId: proposed.turnId, disposition: 'act-proposed' });
      return done(res, review, 'act-proposed');
    },
  };
}
