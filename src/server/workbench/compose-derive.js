// @ts-check
/**
 * A composition derived from a run, by reference (docs/composition-by-reference.md CE1 to CE3; docs/composition-
 * correction-plan.md 2). The Orchestration tab's derive sheet posts compose-derive with the whole run (root) or one
 * call's cursor; the run's events and output are read with the person's own bearer, and the capability is the run's
 * answer, never the post's: for the whole run, what its output names as the producer of its outcome when the run's own
 * capability called it, else the run's own; for a call, what that call reached (src/lib/run-calls.js derivedCall). The
 * new composition holds one card, that capability as the person's own catalog and details reads resolve it (CC3), and
 * names the run (derivedFrom: the run, the call, the capability, whose read and when). Nothing of the run or of the
 * capability's declaration is kept, no turn is proposed and nothing is admitted (CC1, X2).
 *
 * The earlier derivation copied the capability's operations over an imported declaration, and the whole-run one copied
 * the run: recorded as an architecture violation and removed (flight frontier-composition-correction-20261116). Log
 * lines name compositions, runs, calls and dispositions only (CC15).
 */
import { resolvePointer } from '../../lib/projection.js';
import { derivedCall, runCalls } from '../../lib/run-calls.js';
import { principalOf } from './store.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('../../sfx-api/events.js').EventsRead} EventsRead */

/** A card resolution's refusal as its notice (content/workbench notices). @param {string} e */
const resolvedNotice = (e) => (e === 'unavailable' ? 'unavailable' : e);

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   readEvents: ((req: {runId: string, token: string}) => Promise<EventsRead>) | null,
 * }} deps
 */
export function createComposeDerive(deps) {
  const { paths, compositions, readOutput, readEvents, policy, done, logger, now } = deps;
  const iso = () => new Date(now()).toISOString();

  return {
    /**
     * compose-derive, from the Orchestration tab's derive sheet. A refusal goes back to the sheet with its notice.
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { res, principal, token } = ctx;
      const input = /** @type {NonNullable<ComposeCtx['post']>} */ (ctx.post).input;
      const back = (/** @type {string} */ notice) => done(res, paths.networkRun(input.runId), notice, { tab: 'orchestration', derive: input.call });
      if (ctx.post?.expired) return back('expired');
      if (!principal || !token) return back(ctx.run.reason === 'disabled' ? 'disabled' : 'needs-identity');
      if (!readEvents) return back('disabled');
      const read = await readEvents({ runId: input.runId, token });
      if (read.kind === 'ended') return back('needs-identity');
      if (read.kind !== 'events') return back(read.kind === 'not-found' ? 'not-derivable' : 'unavailable');
      if (!read.events.length) return back('not-derivable');
      const run = runCalls(/** @type {any[]} */ (read.events));
      const key = input.call === 'root' ? 'root' : Number(input.call);
      // The whole run binds what its output names as its outcome's producer: read only when the whole run is derived.
      let producer;
      if (key === 'root' && readOutput) {
        const out = await readOutput({ runId: input.runId, token });
        if (out.kind === 'ended') return back('needs-identity');
        if (out.kind === 'output') producer = resolvePointer(out.output, policy.retained.producerPointer);
      }
      const call = derivedCall(run, key, producer);
      if (call === undefined) return back('not-derivable');
      const capabilityId = call ? call.capabilityId : run.root.capabilityId;
      const namespaceId = (call ? call.namespaceId : undefined) ?? run.root.namespaceId ?? policy.compose.promotion.promote.namespace;
      if (!capabilityId) return back('not-derivable');
      // The card from the person's own catalog and details reads (CC3), never from the run or the post.
      const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId, namespaceId, cardId: 'c0' });
      if ('error' in resolved) return back(resolvedNotice(resolved.error));
      const title = input.title.trim().slice(0, policy.compose.titleMaxChars);
      const made = await compositions.create(principal, title);
      if (made.disposition !== 'composition-created') return back(made.disposition);
      const id = made.compositionId;
      const { id: _id, ...card } = resolved.card;
      const derivedFrom = { runId: input.runId, ...(call ? { call: call.cursor } : {}), capabilityId, readAt: iso(), readBy: principalOf(principal) };
      const kept = await compositions.applyDerived(principal, id, 0, card, derivedFrom);
      if (kept.disposition !== 'ok') return done(res, paths.composition(id), kept.disposition === 'limit-cards' ? 'limit-cards' : 'conflict');
      logger.info('workbench composition derived', { compositionId: id, runId: input.runId, ...(call ? { call: call.cursor } : {}), revision: kept.doc.candidate.revision, disposition: 'composition-derived' });
      return done(res, paths.composition(id), 'composition-derived');
    },
  };
}
