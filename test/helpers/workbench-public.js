// @ts-check
/**
 * The public workbench page, /workbench, in the crawls (docs/workbench-plan.md, WD1, W8): it renders the same
 * with and without a session (plan H6) and never calls the API (G12).
 *
 *   renderWorkbenchPublicPages  its states beyond the registry crawl, via real-app.js
 *   observeWorkbenchPublic      for the contract crawl (observe.js): its page contexts
 *
 * FOUNDATION STUB: agent C (front door) drives the page here. The registry crawl already renders /workbench.
 */

/** @typedef {import('./server-harness.js').RequestOptions} RequestOptions */

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchPublicPages(ctx) {
  void ctx;
}

/**
 * @param {{t: import('node:test').TestContext, add: (contract: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchPublic(ctx) {
  void ctx;
}
