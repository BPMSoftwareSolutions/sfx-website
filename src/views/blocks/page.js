// @ts-check
/**
 * Content page: render a page content file (src/content/pages/<key>.json) inside the layout.
 * Page modules stay one-liners that pick the content file and formatting; all copy is data.
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { renderBlocks } from './index.js';

/**
 * @typedef {Object} PageContent
 * @property {string} $schema
 * @property {string[]} [styles]                     extra stylesheets in /public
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
${renderBlocks(content.blocks, { ctx, headSpacing: opts.headSpacing ?? 'none' })}
`;
  return layout(ctx, {
    body,
    ...(content.styles ? { styles: content.styles } : {}),
    ...(content.meta ?? {}),
  });
}
