// @ts-check
/**
 * Admin identity in the crawls (docs/sfx-api-integration-plan.md, Phase 1): the sign-in, sign-out and
 * break-glass flows against the fake API (sfx-api-fake.js), with SFX_API_ORIGIN and SESSION_KEY set.
 *
 *   renderIdentityPages  every page state they render (the sign-in page and each disposition, admin and
 *                        editor pages showing a viewer), for G2 and the rendered-classes contract via
 *                        real-app.js
 *   observeIdentity      for the contract crawl (observe.js): the page contexts of those views, every sign-in
 *                        and sign-out post (identity/input/*), the return-path query (query/signin), every
 *                        sealed session the server issues, unsealed with the test key (identity/session),
 *                        the response headers of every class they produce, and their log lines
 *
 * FOUNDATION STUB: owned by the identity agent. Fill both, and add the contracts each observes to the
 * manifest's `observed` list and their `observed` enforcement in contracts/boundaries.json.
 */

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderIdentityPages(ctx) {
  void ctx;
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   add: (file: string, label: string, value: unknown) => void,
 * }} ctx
 */
export async function observeIdentity(ctx) {
  void ctx;
}
