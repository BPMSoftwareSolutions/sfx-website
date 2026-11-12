// @ts-check
/**
 * The OV3 network's Service levels tab (/admin/workbench/network/service-levels; docs/gcp-integration-plan.md M2,
 * screen 15), for a viewer holding the operations role: no evaluation capability is declared yet, so it says so
 * (8.7, X8).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/networkServiceLevels.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { networkHead } from '../workbench/network-tabs.js';
import { serviceLevelsBody } from '../workbench/service-levels.js';
import { pageCopy, ui } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return workbenchPage(ctx, {
    title: `${pageCopy['network-service-levels'].title} · ${ui.side.network} · ${ui.brand}`,
    where: { kind: 'network' },
    styles: ['/css/workbench-machinery.css'],
    top: pageTitle('network', ui.side.network),
    body: html`<div class="wb-page">${networkHead(d, ctx.viewer?.roles.includes('views'))}${serviceLevelsBody()}</div>`,
  });
}
