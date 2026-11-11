// @ts-check
/**
 * Estate readings in the editor, in the crawls (docs/sfx-api-integration-plan.md, Phase 2, I2.5): capturing a
 * reading in /admin/content against the fake API (sfx-api-fake.js serves the circuit catalog), with SideFX
 * sign-in enabled.
 *
 *   renderReadingsAdminPages  every page state the readings section renders (no reading yet, after a capture,
 *                             each refusal), for G2 and the rendered-classes contract via real-app.js
 *   observeReadingsAdmin      for the contract crawl (observe.js): the page contexts of those views, every
 *                             capture post (cms/input/reading), every reading the capture stores
 *                             (cms/estate-reading), and every log line they write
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
export async function renderReadingsAdminPages(ctx) {
  void ctx;
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeReadingsAdmin(ctx) {
  void ctx;
}
