// @ts-check
/**
 * Content-management interface pages for the crawls: every kind of page the editor renders (dashboard,
 * editor, validation errors, conflicts, preview, revisions, media, authors, categories, videos, settings).
 */

/**
 * Render every kind of editor page (feeds G2 and the rendered-classes contract via real-app.js).
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 *   adminPassword: string,
 * }} _ctx
 */
export async function renderCmsAdminPages(_ctx) {}

/**
 * Editor observations for the contract crawl (test/helpers/observe.js), on the crawl's own app.
 * @param {{
 *   t: import('node:test').TestContext,
 *   app: any,
 *   get: (label: string, req: import('./server-harness.js').RequestOptions, status?: number) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   add: (file: string, label: string, value: unknown) => void,
 *   auth: Record<string, string>,
 * }} _ctx
 */
export async function observeCmsAdmin(_ctx) {}
