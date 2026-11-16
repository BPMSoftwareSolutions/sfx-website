// @ts-check
import { examples, formats } from '../../generated/outcome-primitive-examples.js';
import { outcomeCard } from '../workbench/outcome/index.js';
import { viewEditor } from '../workbench/views-editor.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  return viewEditor(ctx, { outcomeCard, examples, formats });
}
