// @ts-check
/**
 * The workbench's views rendered from fixture data, in the rendered-pages crawl (real-app.js): every view in
 * every state its data contract allows (contracts/workbench/view.schema.json, through page-context v8), before
 * and beside the engine's real crawl (workbench-admin.js). The markup, CSP, rendered-classes and client-hooks
 * checks then see every state the views can render, including ones a fake run can't easily reach.
 *
 * FOUNDATION STUB: agent B (workbench UI) renders the fixtures here. Each fixture's page context must satisfy
 * contracts/page-context.schema.json (assert it) before it is rendered.
 */

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   push: (label: string, html: string) => void,
 * }} ctx
 */
export async function renderWorkbenchViews(ctx) {
  void ctx;
}
