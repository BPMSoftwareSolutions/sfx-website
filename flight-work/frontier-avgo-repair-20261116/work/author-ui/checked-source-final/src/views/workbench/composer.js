// @ts-check
/**
 * The objective composer: a plain post (intent objective) with a textarea named objective, and on a project
 * page a hidden project field (docs/workbench-plan.md form conventions). A refused post shows its error and
 * the objective again, verbatim (composer.error, composer.objective); a program unit's request text pre-fills it
 * (composer.request). Started from a declared service (composer.service, ?service=<id>), it becomes that service's
 * post instead: its chip and its one declared input (./services.js; docs/gcp-integration-plan.md 6.6). The +
 * menu starts from a declared service (the home's list); capability groups, files and dictation are coming soon
 * and say so (WD6); the OV3 chip links to the network page and shows the API's last known state.
 * public/js/workbench.js adds Enter to send (Shift+Enter for a new line), autosizing and the draft a visitor
 * wrote on the front door before signing in.
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill } from './copy.js';
import { icon } from './icons.js';
import { hidden } from './forms.js';
import { menu, soonItem, paths } from './menus.js';
import { serviceComposer } from './services.js';

/**
 * The composer's own controls: the + menu, the OV3 chip, dictation (coming soon) and send.
 * @param {any} d @param {{disabled?: boolean}} [o] disabled: nothing can be sent from this composer
 */
function bar(d, o = {}) {
  return html`<div class="wb-cmp-bar">
      ${menu({
        cls: 'wb-plus',
        place: 'above-start',
        summaryCls: 'wb-round',
        summary: icon('plus'),
        label: ui.composer.add,
        popCls: 'wb-pop-wide',
        body: html`<p class="wb-mlabel">${ui.composer.add}</p><a class="wb-mi" href="${paths.home()}#wb-services">${icon('contract', 'wb-i-sm')}<span class="wb-mi-text">${ui.services.menu}<small>${ui.services.menuSub}</small></span></a>${soonItem('hexagons', ui.composer.group, ui.composer.groupSub)}${soonItem('clip', ui.composer.files, ui.composer.filesSub)}`,
      })}
      <a class="wb-chip-btn wb-net-chip wb-state-${d.network.state}" href="${paths.network()}" title="${ui.composer.netTitle}"><span class="wb-dot" aria-hidden="true"></span><b>${ui.tag}</b><span class="wb-chip-lbl">${ui.top.net[d.network.state] ?? d.network.state}</span></a>
      <span class="wb-grow"></span>
      <button class="wb-round wb-mic" type="button" aria-disabled="true" aria-label="${ui.composer.mic}" title="${ui.composer.mic}">${icon('mic', 'wb-i-sm')}<span class="wb-soon-dot" aria-hidden="true"></span></button>
      <button class="wb-send" type="submit" aria-label="${ui.composer.send}" title="${ui.composer.send}"${o.disabled ? html` disabled` : ''}>${icon('arrow-up', 'wb-i-sm')}</button>
    </div>`;
}

/**
 * @param {any} d ctx.data (token, composer, network)
 * @param {{action: string, placeholder: string, project?: string, cls?: string}} o
 */
export function composer(d, o) {
  const c = d.composer;
  if (c.service) return serviceComposer(d, { action: o.action, project: o.project, bar: bar(d, { disabled: c.service.state === 'not-declared' }) });
  const error = c.error ? fill(ui.composer.errors[c.error] ?? c.error, { max: c.maxChars }) : '';
  return html`<form class="${cx('wb-composer', error && 'wb-composer-error', o.cls)}" method="post" action="${o.action}" data-intent="objective" data-wb-composer>
    ${hidden('_token', d.token)}${hidden('intent', 'objective')}${o.project ? hidden('project', o.project) : ''}
    <label class="visually-hidden" for="wb-objective">${ui.composer.label}</label>
    <textarea class="wb-cmp-input" id="wb-objective" name="objective" rows="1" maxlength="${c.maxChars}" required placeholder="${o.placeholder}"${error ? html` aria-invalid="true" aria-describedby="wb-objective-error"` : ''}>${c.objective ?? c.request ?? ''}</textarea>
    ${error ? html`<p class="wb-cmp-error" id="wb-objective-error" role="alert">${icon('alert', 'wb-i-xs')}<span>${error}</span></p>` : ''}
    ${bar(d)}
  </form>`;
}
