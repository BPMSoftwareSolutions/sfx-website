// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-rehearsal (docs/incident-operations-plan.md 7.2, 7.8):
 * one rehearsal (screen 19). The frame is the foundation's (../workbench/operations-frame.js); the body is the health track's
 * (../workbench/rehearsals.js rehearsalBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/rehearsal.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { rehearsalBody, rehearsalCrumbs } from '../workbench/rehearsals.js';

/** @param {import('../layout.js').PageContext} ctx */
// Shared edit (incident track, fix pass): the body draws its own h1, so the frame draws no second one.
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-rehearsal', ownHeading: true, top: rehearsalCrumbs(/** @type {any} */ (ctx.data)), body: rehearsalBody(/** @type {any} */ (ctx.data)) });
}
