// @ts-check
/**
 * A composition derived from a run, by reference (docs/composition-lifecycle.md 2.3; docs/composition-by-reference.md
 * CE1 to CE3). The Orchestration tab's derive sheet posts compose-derive with the whole run (root) or one call's cursor;
 * the run's events are read with the person's own bearer, and what is placed is the run's answer, never the post's: one
 * card for every capability the scope called, each once, in the order it was first called (src/lib/run-calls.js
 * derivedCapabilities; the owner, 2026-11-16: “I should see all the capability cards from the derived run in the created
 * composition.”). Each card is resolved from the person's own catalog and details reads (CC3); a capability they can't
 * pin refuses the derivation, so nothing is placed partly. The composition names the run (derivedFrom: the run, the call,
 * the scope's capability, whose read and when). It is wired as the run was, with nothing left to the person (option C;
 * the owner, 2026-11-17: “Let's go with option C”): the scope's own card takes the composition's input, and every other
 * card is inside it (compositions.applyDerived), so promoting it as derived calls the scope's capability, which calls
 * the rest itself. No binding is derived (CC6); nothing of the run or of a declaration is kept; no turn is proposed and
 * nothing is admitted (CC1, X2).
 *
 * The earlier derivation copied the capability's operations over an imported declaration, and the whole-run one copied
 * the run: recorded as an architecture violation and removed (flight frontier-composition-correction-20261116). Log
 * lines name compositions, runs, calls and dispositions only (CC15).
 */
import { derivedCapabilities, runCalls } from '../../lib/run-calls.js';
import { principalOf } from './store.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('../../sfx-api/events.js').EventsRead} EventsRead */

/** A card resolution's refusal as its notice (content/workbench notices). @param {string} e */
const resolvedNotice = (e) => (e === 'unavailable' ? 'unavailable' : e);

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   readEvents: ((req: {runId: string, token: string}) => Promise<EventsRead>) | null,
 * }} deps
 */
export function createComposeDerive(deps) {
  const { paths, compositions, readEvents, policy, done, logger, now } = deps;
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
      const derived = derivedCapabilities(run, input.call === 'root' ? 'root' : Number(input.call));
      if (!derived) return back('not-derivable');
      // A composition holds at most cardsMax cards; a scope that called more is refused before anything is read (CE4).
      if (derived.capabilities.length > policy.compose.cardsMax) return back('limit-cards');
      // Every card from the person's own catalog and details reads (CC3), never from the run or the post.
      const fallback = run.root.namespaceId ?? policy.compose.promotion.namespace;
      /** @type {any[]} */
      const cards = [];
      for (const c of derived.capabilities) {
        const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: c.capabilityId, namespaceId: c.namespaceId ?? fallback, cardId: 'c0' });
        if ('error' in resolved) return back(resolvedNotice(resolved.error));
        const { id: _id, ...card } = resolved.card;
        cards.push(card);
      }
      const title = input.title.trim().slice(0, policy.compose.titleMaxChars);
      const made = await compositions.create(principal, title);
      if (made.disposition !== 'composition-created') return back(made.disposition);
      const id = made.compositionId;
      const derivedFrom = { runId: input.runId, ...(derived.call ? { call: derived.call.cursor } : {}), capabilityId: derived.capabilityId, readAt: iso(), readBy: principalOf(principal) };
      const kept = await compositions.applyDerived(principal, id, 0, cards, derivedFrom);
      if (kept.disposition !== 'ok') return done(res, paths.composition(id), kept.disposition === 'limit-cards' ? 'limit-cards' : 'conflict');
      logger.info('workbench composition derived', { compositionId: id, runId: input.runId, ...(derived.call ? { call: derived.call.cursor } : {}), cards: cards.length, revision: kept.doc.candidate.revision, disposition: 'composition-derived' });
      return done(res, paths.composition(id), 'composition-derived');
    },
  };
}
