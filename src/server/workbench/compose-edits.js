// @ts-check
/**
 * The Capability Composer's edits (docs/capability-composer-plan.md 7.5, CP4, CP7; screens 4 to 6, 9, 14, 15): each a
 * post with its own closed input contract, already validated by src/server/workbench/admin.js. A change of meaning makes
 * the candidate's next revision (src/lib/composition.js) and keeps it (CC6); a change of layout moves only the layout
 * (CC2). A form rendered for an earlier candidate revision changes nothing and answers the conflict notice.
 *
 * It never judges a binding (CC4): a connector is drawn as a claim, unchecked, and only the estate's answer could say
 * whether it holds. A card is placed only as the person's own validated reads resolve it (CC3), and only the person's
 * post removes one (CC13).
 *
 * Also here: a card's drift (its pinned digest against the digest the catalog answers now), the inspector, the outline
 * form and the trail.
 */
import { bind, moveTo, nextIds, place, refused, remove, setExpanded, unbind } from '../../lib/composition.js';
import { arrange, freeSpot } from '../../lib/canvas-layout.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {{state: 'current'|'newer'|'gone'|'unreadable', digest?: string}} Drift */
/** @typedef {{drift: Map<string, Drift>, selection: Record<string, string>, viewpoint: string, altitude: string}} RegionView */

/** What each refusal of src/lib/composition.js is called in the composer's notices. */
const REFUSAL_NOTICE = Object.freeze({
  'limit-cards': 'limit-cards',
  'limit-bindings': 'limit-bindings',
  'out-of-bounds': 'off-canvas',
  duplicate: 'already-bound',
  unchanged: 'unchanged',
  'no-port': 'conflict',
  'same-card': 'conflict',
  'not-found': 'conflict',
  conflict: 'conflict',
});

/** A binding end as a form posts it: card|role|contractId. @param {string} field */
const endOf = (field) => {
  const [card, role, ...rest] = field.split('|');
  return { card, role, contractId: rest.join('|') };
};

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeEdits(deps) {
  const { paths, compositions, policy, renderer, done, showComposer } = deps;
  const roles = policy.compose.roles;
  const { bounds, layoutBounds } = compositions;

  /**
   * The answer to a change: 303 to the composition with its notice, or the refusal's notice.
   * @param {ComposeCtx} ctx @param {{disposition: string}} result @param {string} notice @param {Record<string, string>} [more]
   */
  function answer(ctx, result, notice, more = {}) {
    const { req, res, url, route } = ctx;
    const at = paths.composition(/** @type {{id: string}} */ (route).id);
    if (result.disposition === 'not-found') return renderer.notFound(req, res, url);
    if (result.disposition === 'ok') return done(res, at, notice, more);
    return done(res, at, /** @type {Record<string, string>} */ (REFUSAL_NOTICE)[result.disposition] ?? 'conflict');
  }

  /** @param {string} s */
  const int = (s) => Number.parseInt(s, 10);

  return {
    /**
     * Every card's declaration as the catalog answers it now (3.4, CP7): current, a newer revision, no longer declared,
     * or unreadable. Scaffold: every card current. The edits track compares each pinned digest with the catalog's.
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Promise<Map<string, Drift>>}
     */
    async driftOf(ctx, doc) {
      void ctx;
      return new Map(doc.candidate.cards.map((/** @type {any} */ c) => [c.id, /** @type {Drift} */ ({ state: 'current' })]));
    },

    /**
     * The inspector (screens 5, 9, 10). Scaffold: the edits track builds it.
     * @param {ComposeCtx} ctx @param {any} doc @param {RegionView} view
     * @returns {Promise<Record<string, any>>}
     */
    async inspectorOf(ctx, doc, view) {
      void ctx, doc, view;
      return { state: 'ok' };
    },

    /**
     * The outline form (screen 15). Scaffold: the edits track builds it.
     * @param {ComposeCtx} ctx @param {any} doc @param {RegionView} view
     * @returns {Promise<Record<string, any>>}
     */
    async outlineOf(ctx, doc, view) {
      void ctx, doc, view;
      return { state: 'ok' };
    },

    /**
     * Every edit post.
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { req, res, url, route, principal, token, run } = ctx;
      const post = /** @type {NonNullable<ComposeCtx['post']>} */ (ctx.post);
      const input = post.input;
      if (route.kind !== 'composition' || !principal) return renderer.notFound(req, res, url);
      const id = route.id;
      const at = paths.composition(id);
      if (post.expired) return done(res, at, 'expired');
      const revision = int(input.at);
      switch (post.intent) {
        case 'compose-place': {
          // CC3: resolved from this person's own catalog and details reads, never from the post.
          if (!token) return done(res, at, run.reason === 'disabled' ? 'disabled' : 'needs-identity');
          const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: input.capability, namespaceId: input.namespace, cardId: 'c0' });
          if ('error' in resolved) {
            if (resolved.error === 'unavailable') return done(res, at, 'unavailable');
            return showComposer(ctx, { status: 422, notice: { code: resolved.error } });
          }
          /** @type {string | undefined} */
          let placed;
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            (doc) => {
              const card = { ...resolved.card, id: nextIds(doc.counters).card };
              const spot = input.x !== undefined ? { x: int(input.x), y: int(input.y) } : freeSpot(doc.layout, layoutBounds);
              if (!spot) return { error: 'out-of-bounds' };
              const candidate = place(doc.candidate, card, bounds);
              if (refused(candidate)) return candidate;
              const layout = moveTo(doc.layout, card.id, spot.x, spot.y, layoutBounds);
              if (refused(layout)) return layout;
              placed = card.id;
              return { candidate, layout, counters: { ...doc.counters, card: doc.counters.card + 1 } };
            },
            { by: 'edit', intent: 'place' }
          );
          if (result.disposition === 'out-of-bounds' && input.x === undefined) return done(res, at, 'canvas-full');
          return answer(ctx, result, 'card-placed', { ...(placed ? { card: placed } : {}), ...(input.q ? { q: input.q } : {}), ...(input.section ? { section: input.section } : {}) });
        }
        case 'compose-bind': {
          /** @type {string | undefined} */
          let made;
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            (doc) => {
              const binding = { id: nextIds(doc.counters).binding, from: endOf(input.from), to: endOf(input.to) };
              const candidate = bind(doc.candidate, binding, roles, bounds);
              if (refused(candidate)) return candidate;
              made = binding.id;
              return { candidate, counters: { ...doc.counters, binding: doc.counters.binding + 1 } };
            },
            { by: 'edit', intent: 'bind' }
          );
          return answer(ctx, result, 'bound', made ? { binding: made } : {});
        }
        case 'compose-unbind':
          return answer(ctx, await compositions.changeMeaning(principal, id, revision, (doc) => {
            const candidate = unbind(doc.candidate, input.binding);
            return refused(candidate) ? candidate : { candidate };
          }, { by: 'edit', intent: 'unbind', subject: input.binding }), 'unbound');
        case 'compose-remove':
          return answer(ctx, await compositions.changeMeaning(principal, id, revision, (doc) => {
            const candidate = remove(doc.candidate, input.card);
            return refused(candidate) ? candidate : { candidate };
          }, { by: 'edit', intent: 'remove', subject: input.card }), 'card-removed');
        case 'compose-move':
          return answer(ctx, await compositions.changeLayout(principal, id, (layout, doc) => (doc.candidate.cards.some((/** @type {any} */ c) => c.id === input.card) ? moveTo(layout, input.card, int(input.x), int(input.y), layoutBounds) : { error: 'not-found' }), 'move'), 'card-moved', { card: input.card });
        case 'compose-arrange':
          return answer(ctx, await compositions.changeLayout(principal, id, (layout, doc) => arrange(doc.candidate, layout, layoutBounds), 'arrange'), 'cards-arranged');
        case 'compose-expand': {
          const open = input.expanded === 'true';
          return answer(ctx, await compositions.changeLayout(principal, id, (layout, doc) => (doc.candidate.cards.some((/** @type {any} */ c) => c.id === input.card) ? setExpanded(layout, input.card, open) : { error: 'not-found' }), 'expand'), open ? 'card-expanded' : 'card-collapsed', { card: input.card });
        }
        case 'compose-repin':
        case 'compose-undo':
        case 'compose-redo':
        case 'compose-restore':
          // Scaffold: the edits track implements re-pinning (CP7) and the trail (undo, redo, restore: CD18).
          return done(res, at, 'unchanged');
        default:
          return renderer.notFound(req, res, url);
      }
    },
  };
}
