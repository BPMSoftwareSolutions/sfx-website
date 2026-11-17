// @ts-check
/**
 * Promoting a composition into a new declared capability, by reference: authoring (docs/composition-lifecycle.md 2.7;
 * the owner, 2026-11-16: “Promotion is an authoring concern.”). It proposes one governed change and calls none of the
 * composition's capabilities. The declared scenario is the composition as composed (src/lib/composition-dsl.js): one
 * operation per card, each binding its card's capability as provider by id, in the order the bindings give, each binding
 * declared as the data passing between its two operations; the estate's compiler binds each id to its own generic
 * invocation of the declared capability. Bindings the estate's grammar cannot declare refuse the promotion, named.
 * Nothing of a provider's declaration is copied; the text's only schemas are the composition's interface (the first
 * provider's input and the last provider's outcome), because the DSL has no other way to name a contract.
 *
 *   compose-promote  the saved candidate resolved from the person's store, the DSL text written from it and from the
 *                    providers' declared contracts as the person's own reads answer them (./invocations.js
 *                    declaredContract), the declared change the policy names (policy/workbench compose.promotion:
 *                    the governed writer, its envelope and payload members) prepared and proposed as a turn; approval
 *                    admits it only while the candidate is still that revision and digest (compositions.approvalCurrent)
 *   admissionOf      the review's promotion state: empty, ready (the operations as they would be declared), proposed
 *                    (the text the turn's request carries, stale when the candidate changed since), finished (the
 *                    change's disposition as the run answered it, or the run's failure)
 *
 * Generic: every identity and line form is policy data; no capability selects code. Nothing here admits a run (CC1,
 * W1). The import of a whole declaration and the clone promotion it fed are recorded as an architecture violation and
 * removed (flight frontier-composition-correction-20261116). Log lines name compositions, turns and dispositions only
 * (CC15).
 */
import { compositionSource, operationsOf } from '../../lib/composition-dsl.js';
import { canonicalDigest } from '../../lib/authoring.js';
import { resolvePointer } from '../../lib/projection.js';
import { validate as validateRequest } from '../../generated/validators/workbench-compose-promotion-request.js';
import { lengthOf } from './service.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/** A finished turn's phases. */
const FINISHED = new Set(['completed', 'failed']);

/** A read's or a preparation's disposition as the notice the review answers with (content/workbench notices). @param {string} d */
const noticeOf = (d) => (d === 'not-declared' ? 'not-declared' : d === 'too-large' ? 'too-large' : d === 'invalid-input' ? 'conflict' : 'unavailable');

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   invocations: import('./invocations.js').Invocations,
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   conversation: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 * }} deps
 */
export function createComposePromotion(deps) {
  const { paths, compositions, invocations, service, readOutput, conversation, policy, composeCopy, done, logger, now } = deps;
  const declared = policy.compose.promotion;
  const roles = policy.compose.roles;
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

  /**
   * The DSL text of a candidate under a target, from the providers' declared contracts as the person's reads answer
   * them: the first operation's input and every input an earlier operation feeds (their members are mapped), and the
   * last operation's outcome (the interface). Each capability's contract is read once.
   * @param {any} cand @param {{target: string, intent: string}} named the new capability's id, and its intent (the
   *   composition's own title) @param {string} token
   * @returns {Promise<{source: string} | {notice: string}>}
   */
  async function sourceOf(cand, named, token) {
    const composed = operationsOf(cand, roles);
    if ('error' in composed || !composed.operations.length) return { notice: 'conflict' };
    const operations = composed.operations;
    const cardOf = new Map(cand.cards.map((/** @type {any} */ c) => [c.id, c]));
    /** @type {Map<string, any>} */
    const readsMade = new Map();
    /** @param {string} cardId @param {'inputs'|'products'} role */
    const contractOf = async (cardId, role) => {
      const card = cardOf.get(cardId);
      const pinned = card.contracts.filter((/** @type {any} */ k) => roles[role].includes(k.role));
      const key = `${card.capability.capabilityId}|${role}`;
      if (!readsMade.has(key)) readsMade.set(key, await invocations.declaredContract({ capabilityId: card.capability.capabilityId, namespaceId: card.capability.namespaceId, ...(pinned.length === 1 ? { contractId: pinned[0].contractId } : {}) }, role, token));
      return readsMade.get(key);
    };
    /** @type {Map<string, {contractId: string, schema: Record<string, unknown>}>} */
    const inputs = new Map();
    for (const op of operations) {
      if (op.fed === 'nothing') continue;
      const read = await contractOf(op.card, 'inputs');
      if (read.disposition !== 'read') return { notice: noticeOf(read.disposition) };
      inputs.set(op.card, read.contract);
    }
    const out = await contractOf(/** @type {any} */ (operations.at(-1)).card, 'products');
    if (out.disposition !== 'read') return { notice: noticeOf(out.disposition) };
    const written = compositionSource({ target: named.target, intent: named.intent, operations, forms: declared.forms, inputs, output: out.contract });
    if ('error' in written) return { notice: written.error === 'empty' ? 'conflict' : 'not-declared' };
    if (lengthOf(written.source) > declared.sourceMaxChars) return { notice: 'too-large' };
    return { source: written.source };
  }

  return {
    /**
     * The review's promotion state (compose/promotion-defs admission).
     * @param {ComposeCtx} ctx @param {any} doc
     */
    async admissionOf(ctx, doc) {
      const composed = operationsOf(doc.candidate, roles);
      if ('error' in composed) return { state: 'undeclarable', bindings: composed.bindings };
      const operations = composed.operations;
      if (!operations.length) return { state: 'empty' };
      const offer = { capability: declared.promote.capability, operations };
      const p = doc.promotion;
      if (!p) return { state: 'ready', ...offer };
      const turn = await turnOf(ctx, p);
      const stale = doc.candidate.revision !== p.revision || doc.candidate.digest !== p.digest;
      // The text exactly as the proposed request carries it: the turn keeps its prepared invocation.
      const text = turn?.invocation?.body?.input?.payload?.source;
      const source = typeof text === 'string' && text.length > 0 ? { source: text } : {};
      if (!turn || !FINISHED.has(turn.phase) || typeof turn.runId !== 'string') return { state: 'proposed', ...offer, promotion: p, phase: turn?.phase ?? 'gone', stale, ...source };
      const finished = { state: 'finished', ...offer, promotion: p, phase: turn.phase, stale, runId: turn.runId, ...source };
      if (turn.phase === 'failed') return { ...finished, failure: { ...(turn.result?.failure?.code ? { code: String(turn.result.failure.code).slice(0, 200) } : {}), ...(turn.result?.failure?.message ? { message: String(turn.result.failure.message).slice(0, 2000) } : {}) } };
      if (!ctx.token || !readOutput) return finished;
      const read = await readOutput({ runId: turn.runId, token: ctx.token });
      const disposition = read.kind === 'output' ? resolvePointer(read.output, declared.resultPointer) : undefined;
      return typeof disposition === 'string' && disposition.length > 0 ? { ...finished, disposition: disposition.slice(0, 200) } : finished;
    },

    /** compose-promote. @param {ComposeCtx} ctx */
    async post(ctx) {
      const { res, route, post, principal, token } = ctx;
      const input = /** @type {NonNullable<ComposeCtx['post']>} */ (post).input;
      const id = /** @type {{id: string}} */ (route).id;
      const review = paths.composeReview(id);
      if (post?.expired) return done(res, review, 'expired');
      if (!principal || !token) return done(res, review, 'needs-identity');
      const row = await compositions.get(principal, id);
      if (!row) return deps.renderer.notFound(ctx.req, res, ctx.url);
      const doc = row.doc;
      const cand = doc.candidate;
      if (cand.revision !== Number(input.at) || cand.digest !== input.digest) return done(res, review, 'conflict');
      // The new capability's intent is the composition's own title: the person named it; nothing more is asked.
      const written = await sourceOf(cand, { target: input.target, intent: doc.title }, token);
      if ('notice' in written) return done(res, review, written.notice);
      const request = { contractId: declared.change.contractId, changeKind: declared.change.changeKind, payload: { ...declared.change.payload, source: written.source } };
      if (!validateRequest(request)) return done(res, review, 'conflict');
      const prepared = await invocations.prepare({ capabilityId: declared.promote.capability, namespaceId: declared.promote.namespace, ...(declared.promote.inputContract ? { inputContract: declared.promote.inputContract } : {}), payload: request }, token);
      if (prepared.disposition !== 'prepared') return done(res, review, noticeOf(prepared.disposition));
      const proposed = await propose(principal, { objective: fill(words.proposedText, { target: input.target, revision: cand.revision }), title: doc.title, invocation: prepared.invocation }, doc.promotion?.conversationId);
      if (proposed.disposition !== 'proposed' || !('turnId' in proposed)) return done(res, review, proposed.disposition === 'busy' ? 'busy' : 'conflict');
      const ref = { target: { capabilityId: input.target, namespaceId: declared.promote.namespace }, revision: cand.revision, digest: cand.digest, requestDigest: canonicalDigest(request), conversationId: proposed.conversationId, turnId: proposed.turnId, requestedAt: iso() };
      const recorded = await compositions.setReference(principal, id, 'promotion', ref);
      if (recorded !== 'ok') return done(res, review, 'conflict');
      logger.info('workbench composition promotion proposed', { compositionId: id, revision: cand.revision, conversationId: proposed.conversationId, turnId: proposed.turnId, disposition: 'act-proposed' });
      return done(res, review, 'act-proposed');
    },
  };
}
