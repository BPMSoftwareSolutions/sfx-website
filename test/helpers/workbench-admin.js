// @ts-check
/**
 * The signed-in workbench in the crawls (docs/workbench-plan.md): every page state the workbench renders,
 * driven against the fake API (sfx-api-fake.js serves runs) with SideFX sign-in enabled, plus a viewer without
 * a SideFX session and SideFX sign-in off.
 *
 *   renderWorkbenchAdminPages  every page state, for G2 and the rendered-classes contract via real-app.js
 *   observeWorkbenchAdmin      for the contract crawl (observe.js): the page contexts, every post
 *                              (workbench/input/*), the workbench query on every redirect (query/workbench),
 *                              every stored conversation (workbench/conversation), every state answer
 *                              (workbench/state), every API call (external/sfx-api/*) and every log line
 *
 * FOUNDATION STUB: agent A (engine) drives the workbench here. Inputs come from contract examples, the rendered
 * forms (workbench-forms.js) and policy, never typed by hand.
 */

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchAdminPages(ctx) {
  void ctx;
}

/**
 * @param {{t: import('node:test').TestContext, add: (contract: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchAdmin(ctx) {
  void ctx;
}
