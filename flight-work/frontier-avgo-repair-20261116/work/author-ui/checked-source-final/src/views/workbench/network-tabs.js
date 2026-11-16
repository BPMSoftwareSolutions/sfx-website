// @ts-check
/**
 * The OV3 network page's head and its tab bar (docs/gcp-integration-plan.md 6.9, GD6; docs/incident-operations-plan.md
 * 6.7, RI11): Overview, Providers, Service levels, Incidents, Rehearsals, Runs and Views in one bar, each shown only to a
 * viewer whose roles include its surface's role. The bar is data: ctx.data.tabs (contracts/workbench/view.schema.json
 * #/$defs/networkTabs) lists the tabs the server found the viewer's roles open (policy/workbench surfaces), in order, so
 * no role is named here. The tabs are links between pages, so the current one carries aria-current="page"; they work
 * with no script. Words: src/content/workbench-operations.json frame.tabs.
 */
import { html, raw } from '../../lib/html.js';
import { operationsCopy } from '../../content/workbench.js';
import { ui } from './copy.js';
import { icon } from './icons.js';
import { paths } from './shell.js';

const CURRENT = raw(' aria-current="page"');

/** Each tab's page and icon. @type {Record<string, [() => string, string]>} */
const TAB = {
  overview: [() => paths.network(), 'network'],
  providers: [() => paths.networkProviders(), 'layers'],
  'service-levels': [() => paths.networkServiceLevels(), 'target'],
  incidents: [() => paths.networkIncidents(), 'siren'],
  rehearsals: [() => paths.networkRehearsals(), 'rehearsal'],
  runs: [() => paths.networkRuns(), 'receipt'],
  views: [() => paths.views(), 'eye'],
};

/**
 * The tab bar.
 * @param {{active: string, items: string[]}} tabs
 */
export function networkTabs(tabs) {
  const c = operationsCopy.frame.tabs;
  return html`<nav class="wbm-tabs" aria-label="${c.label}">
    ${tabs.items.map((key) => html`<a class="wbm-tab" href="${TAB[key][0]()}"${tabs.active === key ? CURRENT : ''}>${icon(TAB[key][1], 'wb-i-sm')}<span>${c.items[key]}</span></a>`)}
  </nav>`;
}

/**
 * The network page's head (as the Overview shows it) and its tab bar, for every other tab.
 * @param {any} d ctx.data (tabs)
 */
export function networkHead(d) {
  const n = ui.networkPage;
  return html`<div class="wb-page-head"><div><p class="wb-kicker">${icon('network', 'wb-i-xs')}${n.kicker}</p><h1>${n.title}</h1><p class="wb-lede">${n.lede}</p></div></div>
    ${networkTabs(d.tabs)}`;
}
