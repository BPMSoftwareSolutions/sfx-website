// @ts-check
// Copy: src/content/pages/about.json (contract: contracts/content/pages/page.schema.json).
import { loadContent } from '../../content/load.js';
import { renderContentPage } from '../blocks/page.js';

const content = loadContent('pages/about.json');

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return renderContentPage(ctx, content, { headSpacing: 'lead' });
}
