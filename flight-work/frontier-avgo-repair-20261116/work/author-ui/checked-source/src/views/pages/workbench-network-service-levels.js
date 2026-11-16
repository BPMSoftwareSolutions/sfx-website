// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-service-levels (docs/incident-operations-plan.md 7.2, 7.8):
 * the Service levels tab: objectives, signals, measures (screens 1, 2, 20). The frame is the foundation's (../workbench/operations-frame.js); the body is the health track's
 * (../workbench/service-levels.js serviceLevelsBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/serviceLevels.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { serviceLevelsBody } from '../workbench/service-levels.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-service-levels', body: serviceLevelsBody(/** @type {any} */ (ctx.data)) });
}
