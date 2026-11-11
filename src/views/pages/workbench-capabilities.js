// @ts-check
/**
 * The workbench's capabilities view (docs/workbench-plan.md). ctx.data: contracts/workbench/view.schema.json#/$defs/capabilities.
 * FOUNDATION STUB: agent B (workbench UI) replaces it with the designed view (designs/agentic-workbench/).
 */
import { stubPage } from '../workbench/stub.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return stubPage(ctx, 'capabilities');
}
