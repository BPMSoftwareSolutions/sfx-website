// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-run (docs/incident-operations-plan.md 7.2, 7.8):
 * one of the person's runs and its tabs (screens 24 to 29). The frame is the foundation's (../workbench/operations-frame.js); the body is the runs track's
 * (../workbench/runs.js runBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/run.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { runBody } from '../workbench/runs.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-run', body: runBody(/** @type {any} */ (ctx.data)) });
}
