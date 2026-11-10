// @ts-check
import { findPage } from '../../src/content/site.js';

/**
 * Build a PageContext for rendering a view in isolation (no server).
 * @param {string} path
 * @param {Partial<import('../../src/views/layout.js').PageContext>} [overrides]
 * @returns {import('../../src/views/layout.js').PageContext}
 */
export function fakeCtx(path, overrides = {}) {
  return {
    path,
    asset: (p) => `${p}?v=test`,
    origin: 'https://sidefx.test',
    query: {},
    page: findPage(path),
    ...overrides,
  };
}

/**
 * Render a page module by key and return the HTML string.
 * @param {string} key
 * @param {Partial<import('../../src/views/layout.js').PageContext> & {path: string}} ctx
 */
export async function renderPage(key, ctx) {
  const mod = await import(`../../src/views/pages/${key}.js`);
  return String(mod.default(fakeCtx(ctx.path, ctx)));
}
