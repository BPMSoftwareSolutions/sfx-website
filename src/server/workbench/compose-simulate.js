// @ts-check
/**
 * The Capability Composer's simulate, review and assembly pages (docs/capability-composer-plan.md 3.6, RP1, RP2, PM;
 * screens 16 to 20, 27 to 31). Three simulations, three controls, three evidence bases, each named on every frame it
 * draws (CC7): a walkthrough of the estate's projection (not published today, U32), a fixture test (not declared, U33,
 * A1) and an evidence replay of the viewer's own finished turn, from what it kept (CD13). Every page here is a GET: it
 * reads and admits nothing (CC7, X2). Review before admission shows each capability at its revision and each binding
 * with its finding; proposing for admission waits for its declared capability (U35, A1). Assemblies are not published
 * (U30).
 */

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   canvasOf: ReturnType<typeof import('./compose-canvas.js').createComposeCanvas>['canvasOf'],
 *   statusOf: ReturnType<typeof import('./compose-canvas.js').createComposeCanvas>['statusOf'],
 *   driftOf: ReturnType<typeof import('./compose-edits.js').createComposeEdits>['driftOf'],
 * }} deps
 *   canvasOf, statusOf, driftOf: the canvas's and the status strip's data and each card's drift, built as the composer
 *   page builds them, so the canvas has one renderer on every page (7.7).
 */
export function createComposeSimulate(deps) {
  const { compositions, renderer, render, summaryOf } = deps;

  /** The viewer's composition the route names, or null. @param {ComposeCtx} ctx */
  const own = async (ctx) => (ctx.principal && 'id' in ctx.route ? (await compositions.get(ctx.principal, ctx.route.id))?.doc ?? null : null);

  return {
    /**
     * The admitted assemblies, as the estate declares them (screen 1's second list). Scaffold: not published (U30).
     * @param {ComposeCtx} ctx
     * @returns {Promise<Record<string, any>>}
     */
    async assembliesOf(ctx) {
      void ctx;
      return { state: 'not-published' };
    },

    /** The simulate page (screens 16 to 20). Scaffold: the simulate track builds it. @param {ComposeCtx} ctx */
    async simulatePage(ctx) {
      const doc = await own(ctx);
      if (!doc) return renderer.notFound(ctx.req, ctx.res, ctx.url);
      return render(ctx.req, ctx.res, ctx.url, ctx.viewer, 'compose-simulate', { ...ctx.base, run: ctx.run, composition: summaryOf(doc), simulate: { state: 'ok' } }, { title: doc.title });
    },

    /** Review before admission (screens 27, 28). Scaffold: the simulate track builds it. @param {ComposeCtx} ctx */
    async reviewPage(ctx) {
      const doc = await own(ctx);
      if (!doc) return renderer.notFound(ctx.req, ctx.res, ctx.url);
      return render(ctx.req, ctx.res, ctx.url, ctx.viewer, 'compose-review', { ...ctx.base, run: ctx.run, composition: summaryOf(doc), review: { state: 'ok' } }, { title: doc.title });
    },

    /** An admitted assembly (screens 30, 31): not published (U30). @param {ComposeCtx} ctx */
    async assemblyPage(ctx) {
      return render(ctx.req, ctx.res, ctx.url, ctx.viewer, 'compose-assembly', { ...ctx.base, run: ctx.run, assembly: { state: 'not-published' } });
    },
  };
}
