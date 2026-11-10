// @ts-check
/**
 * Content page: render a page content file (src/content/pages/<key>.json) inside the layout. A page made
 * only of blocks needs no module: contentPageView(key) is its view, and its formatting is page data too.
 */
import { html } from '../../lib/html.js';
import { contentExists, loadContent } from '../../content/load.js';
import { layout } from '../layout.js';
import { renderBlocks } from './index.js';

/**
 * @typedef {Object} PageContent
 * @property {string} $schema
 * @property {string[]} [styles]                     extra stylesheets in /public
 * @property {import('./index.js').HeadSpacing} [headSpacing]  whitespace around section heads (formatting only)
 * @property {{title?: string, description?: string, noindex?: boolean}} [meta]  overrides the route registry (error pages)
 * @property {import('./index.js').Block[]} blocks
 */

/**
 * @param {import('../layout.js').PageContext} ctx
 * @param {PageContent} content
 * @param {{headSpacing?: import('./index.js').HeadSpacing}} [opts]
 */
export function renderContentPage(ctx, content, opts = {}) {
  const body = html`
${renderBlocks(content.blocks, { ctx, headSpacing: opts.headSpacing ?? content.headSpacing ?? 'none' })}
`;
  return layout(ctx, {
    body,
    ...(content.styles ? { styles: content.styles } : {}),
    ...(content.meta ?? {}),
  });
}

/** @type {Map<string, {default: (ctx: import('../layout.js').PageContext) => unknown}>} */
const contentViews = new Map();

/**
 * The view of a page made only of blocks: its content file, src/content/pages/<key>.json (validated against
 * its contract when first loaded). Undefined when the page has no content file.
 * @param {string} key
 */
export function contentPageView(key) {
  const cached = contentViews.get(key);
  if (cached) return cached;
  if (!contentExists(`pages/${key}.json`)) return undefined;
  /** @type {PageContent} */
  const content = loadContent(`pages/${key}.json`);
  const view = { default: (/** @type {import('../layout.js').PageContext} */ ctx) => renderContentPage(ctx, content) };
  contentViews.set(key, view);
  return view;
}
