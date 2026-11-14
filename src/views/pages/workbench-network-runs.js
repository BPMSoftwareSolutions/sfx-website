// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-runs (docs/incident-operations-plan.md 7.2, 7.8):
 * the person's own runs (screen 23). The frame is the foundation's (../workbench/operations-frame.js); the body is the runs track's
 * (../workbench/runs.js runsBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/runs.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { runsBody } from '../workbench/runs.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-runs', body: runsBody(/** @type {any} */ (ctx.data)) });
}
