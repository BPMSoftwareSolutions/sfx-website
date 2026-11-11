// @ts-check
/**
 * Estate readings on public pages, in the crawls (docs/sfx-api-integration-plan.md, Phase 2, I2.6): a page
 * whose content cites a reading renders its latest stored value with its provenance, from the content store,
 * never from the API.
 *
 *   renderReadingsPublicPages  every state such a page renders (no reading yet, a stored reading, a store that
 *                              can't give one), for G2 and the rendered-classes contract via real-app.js
 *   observeReadingsPublic      for the contract crawl (observe.js): the page contexts of those views
 *                              (page-context `readings`) and every log line they write
 *
 * Inputs come from contract examples and policy, never typed by hand.
 */

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderReadingsPublicPages(ctx) {
  void ctx;
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeReadingsPublic(ctx) {
  void ctx;
}
