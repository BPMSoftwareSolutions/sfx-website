// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-incidents (docs/incident-operations-plan.md 7.2, 7.8):
 * the Incidents tab (screen 4). The frame is the foundation's (../workbench/operations-frame.js); the body is the incident track's
 * (../workbench/incidents.js incidentsBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/incidents.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { incidentsBody } from '../workbench/incidents.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-incidents', body: incidentsBody(/** @type {any} */ (ctx.data)) });
}
