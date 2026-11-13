// @ts-check
/**
 * Asking OV3 about a composition (docs/capability-composer-plan.md CB1, CB3, CD8, CD9; screens 21, 25, 26): the OV3
 * panel shows the composition's own conversation. An instruction becomes an objective composed on the server from the
 * frame's template, the instruction and the candidate whole (or not at all, when it does not fit the objective's bound:
 * CD9), proposed as a turn of that conversation, waiting for approval. It admits nothing: only the conversation's approve
 * post does (W1), and the approval card shows exactly that text. An answer is shown as an answer; a proposal can change
 * the canvas only once the estate declares its contract (CC9, U34).
 */

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeAsk(deps) {
  const { paths, renderer, done } = deps;
  return {
    /**
     * The OV3 panel (contracts/workbench/compose/ask.schema.json panel). Scaffold: the ask track builds it.
     * @param {ComposeCtx} ctx @param {any} doc @param {import('./compose-admin.js').ComposerState['ask']} [typed]
     * @returns {Promise<Record<string, any>>}
     */
    async panelOf(ctx, doc, typed) {
      void ctx, doc, typed;
      return { state: 'ok' };
    },

    /**
     * The ask post. Scaffold: the ask track proposes the turn.
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { req, res, url, route } = ctx;
      if (route.kind !== 'composition' || !ctx.principal) return renderer.notFound(req, res, url);
      return done(res, paths.composition(route.id), 'unchanged');
    },
  };
}
