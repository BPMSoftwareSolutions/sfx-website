// @ts-check
/**
 * Promoting a composition into a new declared capability, by reference, written into the estate database by the
 * consumer's own authoring capability (docs/composition-lifecycle.md 2.7; ./estate-authoring.js). The owner, 2026-11-16:
 * “Promotion is an authoring concern.”; 2026-11-17: “We need to fix the promotion process to use the consumer authoring
 * so that it is deterministic and not dependent on the estate.” The person's signed post, bound to the candidate's
 * revision and digest, is the one act. The authoring request is assembled from the saved candidate and one read of the
 * estate database (src/lib/composition-request.js): for every step, one operation that names its provider and forms its
 * request, and one that calls it; then one that returns the last answer. No DSL, no estate compiler, no estate
 * procedure, no turn, no OV3, no sfx-api, no estate run; none of the composition's capabilities is called.
 *
 *   compose-promote  refuse what cannot be declared: bindings that do not make one chain (undeclarable), cards after
 *                    the first that no binding feeds (unfed), a target id that names one of the cards' own capabilities;
 *                    read every capability's contracts and provider declaration in one read and assemble the request;
 *                    claim the composition for this one declaration (a replayed or doubled post declares nothing twice);
 *                    a target held by a capability this composition did not declare is refused, never written over;
 *                    author; record what it answered
 *   admissionOf      the review's promotion state, from the stored composition alone: no read
 *
 * Deterministic: the same candidate and the same provider declarations give the same request, byte for byte, and the
 * authoring writes the same rows and digests (a replay adds nothing). Generic: every word, form and binding is policy
 * data; no capability selects code. Log lines name compositions, targets and dispositions only (CC15).
 */
import { operationsOf, unfedOf } from '../../lib/composition-dsl.js';
import { authoringRequestOf } from '../../lib/composition-request.js';
import { insideCounts } from '../../lib/composition.js';
import { canonicalDigest } from '../../lib/authoring.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/** An authoring answer as the notice the review answers with (query/workbench v12). */
const NOTICE = Object.freeze({
  declared: 'promotion-declared', refused: 'promotion-refused', unavailable: 'promotion-unavailable', 'not-configured': 'not-configured',
});

/** The members of an answer the stored reference keeps, bounded as its contract bounds them. @param {Record<string, any>} a */
const kept = (a) => {
  const message = [a.step, a.message].filter((x) => typeof x === 'string' && x).join(': ');
  return {
    ...(typeof a.code === 'string' && a.code ? { code: a.code.slice(0, 200) } : {}),
    ...(message ? { message: message.slice(0, 2000) } : {}),
    ...(typeof a.reason === 'string' && a.reason ? { reason: a.reason.slice(0, 200) } : {}),
  };
};

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   estateDatabase: import('./estate-database.js').EstateDatabase,
 *   estateAuthoring: ReturnType<typeof import('./estate-authoring.js').createEstateAuthoring>,
 * }} deps
 */
export function createComposePromotion(deps) {
  const { paths, compositions, estateDatabase, estateAuthoring, policy, done, logger, now } = deps;
  const declared = policy.compose.promotion;
  const roles = policy.compose.roles;
  const iso = () => new Date(now()).toISOString();

  return {
    /**
     * The review's promotion state (compose/promotion-defs v6 admission), from the stored composition alone.
     * @param {ComposeCtx} _ctx @param {any} doc
     */
    admissionOf(_ctx, doc) {
      const p = doc.promotion ?? null;
      const history = p ? { promotion: p } : {};
      const composed = operationsOf(doc.candidate, roles);
      if ('error' in composed) return { state: 'undeclarable', bindings: composed.bindings, ...history };
      const operations = composed.operations;
      if (!operations.length) return { state: 'empty', ...history };
      const unfed = unfedOf(operations);
      if (unfed.length) return { state: 'unfed', cards: unfed, ...history };
      // The cards inside another (2.3): no operation, drawn under the operations.
      const counted = insideCounts(doc.candidate);
      const inside = counted.length ? { inside: counted } : {};
      if (!estateAuthoring.configured) return { state: 'not-configured', operations, ...inside, ...history };
      if (!p || p.route !== 'estate-database') return { state: 'ready', operations, ...inside, ...history };
      return { state: p.state, operations, ...inside, promotion: p, stale: doc.candidate.revision !== p.revision || doc.candidate.digest !== p.digest };
    },

    /** compose-promote. @param {ComposeCtx} ctx */
    async post(ctx) {
      const { res, route, post, principal } = ctx;
      const input = /** @type {NonNullable<ComposeCtx['post']>} */ (post).input;
      const id = /** @type {{id: string}} */ (route).id;
      const review = paths.composeReview(id);
      if (post?.expired) return done(res, review, 'expired');
      if (!principal) return done(res, review, 'needs-identity');
      if (!estateAuthoring.configured) return done(res, review, 'not-configured');
      const row = await compositions.get(principal, id);
      if (!row) return deps.renderer.notFound(ctx.req, res, ctx.url);
      const doc = row.doc;
      const cand = doc.candidate;
      if (cand.revision !== Number(input.at) || cand.digest !== input.digest) return done(res, review, 'conflict');
      const composed = operationsOf(cand, roles);
      if ('error' in composed) return done(res, review, 'undeclarable');
      const operations = composed.operations;
      if (!operations.length) return done(res, review, 'conflict');
      if (unfedOf(operations).length) return done(res, review, 'unfed');
      const target = { capabilityId: input.target, namespaceId: declared.namespace };
      // A capability cannot be one of its own providers.
      if (operations.some((o) => o.capabilityId === target.capabilityId)) return done(res, review, 'target-taken');

      // One read of the estate database: every card capability's root contracts and provider declaration. The new
      // capability's intent is the composition's own title: the person named it; nothing more is asked.
      const read = await estateDatabase.contracts(operations.map((o) => o.capabilityId));
      if (read.disposition !== 'read') return done(res, review, read.disposition === 'not-configured' ? 'not-configured' : 'promotion-unavailable');
      const assembled = authoringRequestOf({ candidate: cand, operations, title: doc.title, target: target.capabilityId, declared: read.capabilities, roles, forms: declared });
      if ('notice' in assembled) return done(res, review, assembled.notice);
      const request = assembled.request;
      const requestDigest = canonicalDigest(request);

      const requestedAt = iso();
      const claim = await compositions.claimDeclaration(principal, id, { revision: cand.revision, digest: cand.digest, target, requestedAt, claimSeconds: declared.claimSeconds, nowMs: now() });
      if (claim.kind === 'not-found') return deps.renderer.notFound(ctx.req, res, ctx.url);
      if (claim.kind !== 'claimed') return done(res, review, claim.kind);
      /** @param {Record<string, unknown>} outcome @param {string} notice */
      const settle = async (outcome, notice) => {
        const recorded = await compositions.settleDeclaration(principal, id, requestedAt, { requestDigest, ...outcome });
        logger.info('workbench composition promotion', { compositionId: id, revision: cand.revision, target: target.capabilityId, state: outcome.state, recorded });
        return done(res, review, notice);
      };

      // A capability this composition did not declare is someone else's, never written over. One it declared before
      // is authored again: the authoring is idempotent, so the same request adds nothing.
      const held = await estateDatabase.status(target.capabilityId);
      if (held.disposition === 'unavailable') return settle({ state: 'unavailable', ...kept(held) }, NOTICE.unavailable);
      if (held.disposition === 'not-configured') return settle({ state: 'not-configured' }, NOTICE['not-configured']);
      if (held.disposition === 'found') {
        const was = claim.previous;
        if (was === null || was.target?.capabilityId !== target.capabilityId) return settle({ state: 'refused', code: 'target-taken' }, 'target-taken');
      }

      const answer = await estateAuthoring.author(request, principal);
      if (answer.disposition === 'declared') {
        return settle({ state: 'declared', documentDigest: answer.documentDigest, capabilityVersion: answer.capabilityVersionPk }, NOTICE.declared);
      }
      if (answer.disposition === 'refused') return settle({ state: 'refused', ...kept(answer) }, NOTICE.refused);
      if (answer.disposition === 'unavailable') return settle({ state: 'unavailable', ...kept(answer) }, NOTICE.unavailable);
      return settle({ state: 'not-configured' }, NOTICE['not-configured']);
    },
  };
}
