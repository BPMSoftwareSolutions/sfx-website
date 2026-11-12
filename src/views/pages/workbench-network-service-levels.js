// @ts-check
/**
 * The network's Service levels tab (/admin/workbench/network/service-levels). ctx.data: contracts/workbench/view.schema.json#/$defs/networkServiceLevels.
 * FOUNDATION STUB (docs/gcp-integration-plan.md section 10): replaced by the designed view.
 */
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { pageCopy, ui } from '../workbench/copy.js';
import { serviceLevelsBody } from '../workbench/stub.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  void ui;
  return workbenchPage(ctx, {
    title: `${pageCopy['network-service-levels'].title} · ${ui.brand}`,
    where: { kind: 'network' },
    top: pageTitle('network', pageCopy['network-service-levels'].title),
    body: serviceLevelsBody(d),
  });
}
