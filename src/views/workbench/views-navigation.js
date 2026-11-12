// @ts-check
import { html } from '../../lib/html.js';
import { loadContent } from '../../content/load.js';
import { icon } from './icons.js';
import { paths } from './shell.js';

export const viewsCopy = loadContent('workbench-views.json');
export const viewsStylesheet = '/css/workbench-views.css';

/** @param {'overview'|'views'} current */
export function networkViewTabs(current) {
  return html`<nav class="wv-network-tabs" aria-label="${viewsCopy.navigation}">
    <a href="${paths.network()}"${current === 'overview' ? html` aria-current="page"` : ''}>${icon('network', 'wb-i-sm')}${viewsCopy.overview}</a>
    <a href="${paths.views()}"${current === 'views' ? html` aria-current="page"` : ''}>${icon('layers', 'wb-i-sm')}${viewsCopy.views}</a>
  </nav>`;
}
