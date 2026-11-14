// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-rehearsals (docs/incident-operations-plan.md 7.2, 7.8):
 * the Rehearsals tab (screen 18). The frame is the foundation's (../workbench/operations-frame.js); the body is the health track's
 * (../workbench/rehearsals.js rehearsalsBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/rehearsals.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { rehearsalsBody } from '../workbench/rehearsals.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-rehearsals', body: rehearsalsBody(/** @type {any} */ (ctx.data)) });
}
