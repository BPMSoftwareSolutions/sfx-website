// @ts-check
/**
 * The network's Providers tab (/admin/workbench/network/providers). ctx.data: contracts/workbench/view.schema.json#/$defs/networkProviders.
 * FOUNDATION STUB (docs/gcp-integration-plan.md section 10): replaced by the designed view.
 */
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { pageCopy, ui } from '../workbench/copy.js';
import { providersBody } from '../workbench/stub.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  void ui;
  return workbenchPage(ctx, {
    title: `${pageCopy['network-providers'].title} · ${ui.brand}`,
    where: { kind: 'network' },
    top: pageTitle('network', pageCopy['network-providers'].title),
    body: providersBody(d),
  });
}
