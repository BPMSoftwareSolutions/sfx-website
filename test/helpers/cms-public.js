// @ts-check
/**
 * Public CMS pages for the crawls: every kind of page public delivery renders (listings, search and topic
 * states, articles, videos, empty states), seeded through the publishing service, never typed by hand.
 */

/**
 * Render every kind of public CMS page (feeds G2 and the rendered-classes contract via real-app.js).
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} _ctx
 */
export async function renderCmsPublicPages(_ctx) {}

/**
 * Public CMS observations for the contract crawl (test/helpers/observe.js), on the crawl's own app so page
 * contexts and logs are recorded too.
 * @param {{
 *   t: import('node:test').TestContext,
 *   app: any,
 *   get: (label: string, req: import('./server-harness.js').RequestOptions, status?: number) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   add: (file: string, label: string, value: unknown) => void,
 * }} _ctx
 */
export async function observeCmsPublic(_ctx) {}
