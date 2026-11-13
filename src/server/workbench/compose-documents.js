// @ts-check
/**
 * The Capability Composer's documents and catalog (docs/capability-composer-plan.md CP2, CP3; screens 1 to 3): the
 * person's compositions, a composition's document posts (new, rename, duplicate, delete: CD18), and the catalog panel.
 * The catalog is read with the person's own bearer and reused for that person (src/server/workbench/declarations.js);
 * its sections are what the estate answers (CD14), and its search is a plain filter over what the catalog answered.
 * Searching runs nothing; finding by meaning is OV3's work, as an approved objective (CD14, GD14).
 */

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => (Array.from(s).length <= max ? s : Array.from(s).slice(0, max).join('').trimEnd());

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeDocuments(deps) {
  const { paths, compositions, policy, composeCopy, renderer, done } = deps;
  const titleMax = policy.compose.titleMaxChars;

  /** A title as stored: the person's words, cut to the policy's bound. @param {string | undefined} raw @param {string} fallback */
  const titleOf = (raw, fallback) => clip((raw ?? '').trim() || fallback, titleMax);

  return {
    /**
     * The compositions page (screen 1): the person's compositions, newest change first; a viewer with no SideFX
     * principal keeps none.
     * @param {ComposeCtx} ctx
     */
    async listPage(ctx) {
      const items = ctx.principal ? await compositions.list(ctx.principal) : [];
      return {
        ...ctx.base,
        run: ctx.run,
        compositions: {
          state: !ctx.principal ? 'needs-identity' : items.length ? 'ok' : 'none',
          items: items.map((d) => ({ id: d.compositionId, title: d.title, updatedAt: d.updatedAt, revision: d.candidate.revision, cards: d.candidate.cards.length, bindings: d.candidate.bindings.length })),
          limit: policy.compose.compositionsPerPrincipal,
        },
      };
    },

    /**
     * The catalog panel (screen 3). Scaffold: the catalog track builds the panel's data.
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Promise<Record<string, any>>}
     */
    async catalogPanel(ctx, doc) {
      void doc;
      return { state: ctx.token ? 'ok' : ctx.run.reason === 'disabled' ? 'disabled' : 'needs-identity' };
    },

    /**
     * The document posts.
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { req, res, url, route, post, principal } = ctx;
      const input = /** @type {NonNullable<ComposeCtx['post']>} */ (post).input;
      const intent = /** @type {NonNullable<ComposeCtx['post']>} */ (post).intent;
      const at = 'id' in route ? paths.composition(route.id) : paths.compose();
      if (post?.expired) return done(res, at, 'expired');
      if (!principal) return route.kind === 'compose' ? done(res, paths.compose(), 'needs-identity') : renderer.notFound(req, res, url);
      switch (intent) {
        case 'compose-new': {
          const made = await compositions.create(principal, titleOf(input.title, composeCopy.frame.defaultTitle));
          if (made.disposition !== 'composition-created') return done(res, paths.compose(), made.disposition);
          return done(res, paths.composition(made.compositionId), made.disposition);
        }
        case 'compose-rename': {
          if (!('id' in route)) return renderer.notFound(req, res, url);
          const verdict = await compositions.rename(principal, route.id, titleOf(input.title, composeCopy.frame.defaultTitle));
          return verdict === 'not-found' ? renderer.notFound(req, res, url) : done(res, at, verdict);
        }
        case 'compose-duplicate': {
          if (!('id' in route)) return renderer.notFound(req, res, url);
          const row = await compositions.get(principal, route.id);
          if (!row) return renderer.notFound(req, res, url);
          const made = await compositions.duplicate(principal, route.id, titleOf(composeCopy.frame.copyTitle.replace('{title}', () => row.doc.title), composeCopy.frame.defaultTitle));
          if (made.disposition === 'not-found') return renderer.notFound(req, res, url);
          if (made.disposition !== 'composition-duplicated') return done(res, at, made.disposition);
          return done(res, paths.composition(made.compositionId), made.disposition);
        }
        case 'compose-delete': {
          if (!('id' in route)) return renderer.notFound(req, res, url);
          const verdict = await compositions.remove(principal, route.id);
          return verdict === 'not-found' ? renderer.notFound(req, res, url) : done(res, paths.compose(), verdict);
        }
        default:
          return renderer.notFound(req, res, url);
      }
    },
  };
}
