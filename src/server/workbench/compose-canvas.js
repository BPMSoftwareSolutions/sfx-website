// @ts-check
/**
 * The Capability Composer's canvas as its one SVG renderer receives it (docs/capability-composer-plan.md 7.7, CP4, CP6,
 * CP8; screens 4, 6 to 8, 11 to 14), and the status strip (6.7): each card at its position on the grid with its ports
 * (policy/workbench compose.roles), each connector between two ports in its binding's state (3.4), the viewpoint, and
 * an expanded card's capability circuit read from the scenario read with the person's own bearer (3.5).
 *
 * The frame draws three facts itself, from members that are not codes (3.4): whether a binding is checked for the
 * candidate as it stands and whether it holds, whether a card's declaration is current, and a simulation's kind. With
 * no check published (U31, today), every binding is unchecked and says why (CC4, CC13).
 */

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('./compose-edits.js').RegionView} RegionView */

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeCanvas(deps) {
  void deps;
  return {
    /**
     * The canvas's data (contracts/workbench/compose/canvas.schema.json canvas). Scaffold: the canvas track builds it.
     * @param {ComposeCtx} ctx @param {any} doc @param {RegionView} view
     * @returns {Promise<Record<string, any>>}
     */
    async canvasOf(ctx, doc, view) {
      void ctx, doc, view;
      return { state: 'ok' };
    },

    /**
     * The status strip's facts (canvas.schema.json status). Scaffold: the canvas track builds it.
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Record<string, any>}
     */
    statusOf(ctx, doc) {
      void ctx, doc;
      return { state: 'ok' };
    },
  };
}
