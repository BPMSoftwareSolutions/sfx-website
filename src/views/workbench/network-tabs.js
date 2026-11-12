// @ts-check
/**
 * The OV3 network page's head and tabs (docs/gcp-integration-plan.md section 6.9, GD6): Overview (the network page
 * itself), Providers, Service levels for a viewer holding the operations role, and Views for a viewer holding the
 * views role (docs/outcome-views-plan.md 4.7, VD8). The tabs are links between pages, so the current one carries
 * aria-current="page"; they work with no script (the ARIA tabs pattern is for panels within one page, which these
 * are not). The words are the chrome's: src/content/workbench-machinery.json, and the Views tab's
 * src/content/workbench-views.json. ctx.data.tabs: contracts/workbench/view.schema.json#/$defs/networkTabs.
 */
import { html, raw } from '../../lib/html.js';
import { machineryCopy } from '../../content/workbench.js';
import { ui } from './copy.js';
import { icon } from './icons.js';
import { paths } from './shell.js';
import { viewsCopy } from './views-navigation.js';

const CURRENT = raw(' aria-current="page"');

/**
 * The tabs.
 * @param {{active: 'overview'|'providers'|'service-levels'|'views', serviceLevels: boolean}} tabs
 * @param {boolean} [views] whether the viewer holds the views role (its Views tab)
 */
export function networkTabs(tabs, views = false) {
  const c = machineryCopy.tabs;
  /** @param {typeof tabs.active} key @param {string} href @param {string} ic @param {string} label */
  const tab = (key, href, ic, label) => html`<a class="wbm-tab" href="${href}"${tabs.active === key ? CURRENT : ''}>${icon(ic, 'wb-i-sm')}<span>${label}</span></a>`;
  return html`<nav class="wbm-tabs" aria-label="${c.label}">
    ${tab('overview', paths.network(), 'network', c.overview)}
    ${tab('providers', paths.networkProviders(), 'layers', c.providers)}
    ${tabs.serviceLevels ? tab('service-levels', paths.networkServiceLevels(), 'target', c.serviceLevels) : ''}
    ${views ? tab('views', paths.views(), 'eye', viewsCopy.views) : ''}
  </nav>`;
}

/**
 * The network page's head (as the Overview shows it) and its tabs, for the Providers and Service levels tabs.
 * @param {any} d ctx.data (tabs) @param {boolean} [views] whether the viewer holds the views role
 */
export function networkHead(d, views = false) {
  const n = ui.networkPage;
  return html`<div class="wb-page-head"><div><p class="wb-kicker">${icon('network', 'wb-i-xs')}${n.kicker}</p><h1>${n.title}</h1><p class="wb-lede">${n.lede}</p></div></div>
    ${networkTabs(d.tabs, views)}`;
}
