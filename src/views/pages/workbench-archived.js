// @ts-check
/**
 * The workbench's archived view (docs/workbench-plan.md). ctx.data: contracts/workbench/view.schema.json#/$defs/archived.
 * FOUNDATION STUB: agent B (workbench UI) replaces it with the designed view (designs/agentic-workbench/).
 */
import { stubPage } from '../workbench/stub.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return stubPage(ctx, 'archived');
}
