// @ts-check
/**
 * The OV3 network's Providers tab (/admin/workbench/network/providers; docs/gcp-integration-plan.md M1, screen 14):
 * every declared provider from its latest stored inspection, with whose read it is, or "not read yet"; "Read from
 * the registry" for a viewer who can read. Viewing it reads nothing (GD10).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/networkProviders.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { networkHead } from '../workbench/network-tabs.js';
import { providersBody } from '../workbench/providers.js';
import { pageCopy, ui } from '../workbench/copy.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return workbenchPage(ctx, {
    title: `${pageCopy['network-providers'].title} · ${ui.side.network} · ${ui.brand}`,
    where: { kind: 'network' },
    styles: ['/css/workbench-machinery.css'],
    top: pageTitle('network', ui.side.network),
    body: html`<div class="wb-page">${networkHead(d, ctx.viewer?.roles.includes('views'))}${providersBody(d)}</div>`,
  });
}
