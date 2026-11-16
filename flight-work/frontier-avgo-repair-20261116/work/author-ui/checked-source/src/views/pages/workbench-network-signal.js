// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-signal (docs/incident-operations-plan.md 7.2, 7.8):
 * one signal (screen 3). The frame is the foundation's (../workbench/operations-frame.js); the body is the health track's
 * (../workbench/signals.js signalBody).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/signal.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { signalBody, signalCrumbs } from '../workbench/signals.js';

/** @param {import('../layout.js').PageContext} ctx */
// Shared edit (incident track, fix pass): the body draws its own h1, so the frame draws no second one.
export default function render(ctx) {
  return operationsPage(ctx, { page: 'network-signal', ownHeading: true, top: signalCrumbs(/** @type {any} */ (ctx.data)), body: signalBody(/** @type {any} */ (ctx.data)) });
}
