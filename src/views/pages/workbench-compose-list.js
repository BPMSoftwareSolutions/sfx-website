// @ts-check
/**
 * The Capability Composer's compositions (/admin/workbench/compose; docs/capability-composer-plan.md CP2; screen 1):
 * the person's compositions, each with its title, when it was last edited and its size, New composition (a form post),
 * and the admitted assemblies as the estate declares them (not published today, U30). Both empty states are drawn.
 * ctx.data: contracts/workbench/compose-view.schema.json#/$defs/list.
 */
import { html } from '../../lib/html.js';
import { absence, cc, composePage, paths, sessionNote } from '../workbench/compose/frame.js';
import { assembliesList } from '../workbench/compose/simulate.js';
import { pageTitle } from '../workbench/shell.js';
import { post } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const list = d.compositions;
  const create = post({ cls: 'wb-inline-form', action: paths.compose(), intent: 'compose-new', token: d.token, body: html`<button class="wb-btn wb-btn-primary" type="submit"${d.run.canRun ? '' : html` disabled`}>${icon('plus', 'wb-i-sm')}${cc.frame.newComposition}</button>` });
  return composePage(ctx, {
    title: `${cc.frame.surface}`,
    top: pageTitle('canvas', cc.frame.surface),
    mode: 'list',
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><h1>${cc.frame.surface}</h1></div><div class="wb-row">${create}</div></div>
      ${sessionNote(d.run)}
      ${list.state === 'ok'
        ? html`<ul class="wb-comp-list">${list.items.map((/** @type {any} */ c) => html`<li class="wb-comp"><a class="wb-comp-link" href="${paths.composition(c.id)}"><span class="wb-comp-main"><b>${c.title}</b></span></a></li>`)}</ul>`
        : list.state === 'none' ? absence({ icon: 'canvas', title: cc.frame.newComposition }) : ''}
      ${assembliesList(d.assemblies)}
    </div>`,
  });
}
