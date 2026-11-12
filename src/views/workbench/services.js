// @ts-check
/**
 * The declared services (docs/gcp-integration-plan.md 6.6, J1; screen 1): the list on the workbench home and the
 * composer started from one. Every service's name, promise, user story, scenario count, revision and input label
 * is the declaration's, read by the engine and handed over in ctx.data (X1); what isn't declared or couldn't be
 * read says so (X8). Choosing a service is a link (?service=<id>): the page renders the composer with its chip and
 * its one declared input, which posts intent `service` (contracts/workbench/input/service.schema.json). A service
 * whose capability the estate doesn't declare can't be started.
 *
 *   servicesList(d, here)      the home's list (view services), each item linking to here?service=<id>
 *   serviceComposer(d, o)      the composer for view composer.service: the chip, the input, the service post
 *   fromChip(service)          "From the service: <name>" on a person's message (view turn.service)
 */
import { html, cx } from '../../lib/html.js';
import { ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { hidden } from './forms.js';
import { paths } from './menus.js';
import { shortDigest } from './format.js';

/** A count in the copy's words: "1 service", "3 services". @param {number} n @param {string} one @param {string} many */
export const counted = (n, one, many) => (n === 1 ? one : fill(many, { count: n }));

/** The tag each service state wears. @param {string} state */
const tagClass = (state) => cx('wb-tag', state === 'not-declared' && 'wb-tag-gold', state === 'unavailable' && 'wb-tag-muted');

/** A service's name as declared, or its capability id while the declaration is unread (X1). @param {{name?: string, capabilityId: string}} s */
const named = (s) => (s.name ? html`<span>${s.name}</span>` : html`<code>${s.capabilityId}</code>`);

/**
 * One declared service. A not-declared one is shown, never linked: it can't be started.
 * @param {any} item a view service @param {string} here the page the composer is on @param {string | undefined} picked
 */
function serviceItem(item, here, picked) {
  const off = item.state === 'not-declared';
  const isPicked = picked === item.id;
  const facts = [
    item.name ? html`<span>${icon('route', 'wb-i-xs')}<code>${item.capabilityId}</code></span>` : '',
    html`<span>${icon('pencil', 'wb-i-xs')}${fill(ui.services.input, { name: item.input.label ?? item.input.name })}</span>`,
    item.scenarios !== undefined ? html`<span>${icon('checklist', 'wb-i-xs')}${counted(item.scenarios, ui.services.scenarioOne, ui.services.scenarioMany)}</span>` : '',
    item.revision ? html`<span title="${item.revision}">${icon('release', 'wb-i-xs')}${fillHtml(ui.services.revision, { revision: html`<code>${shortDigest(item.revision)}</code>` })}</span>` : '',
  ];
  const body = html`<span class="wb-svc-ico" aria-hidden="true">${icon('contract')}</span>
    <span class="wb-svc-main">
      <span class="wb-svc-t">${named(item)}<span class="${tagClass(item.state)}">${ui.services.state[item.state] ?? item.state}</span></span>
      <span class="wb-svc-d">${item.promise ?? ui.services.stateText[item.state] ?? ''}</span>
      ${item.userStory ? html`<span class="wb-svc-story">${item.userStory}</span>` : ''}
      <span class="wb-svc-facts">${facts}</span>
    </span>
    ${off ? '' : html`<span class="wb-svc-go">${isPicked ? ui.services.picked : ui.services.use}${icon(isPicked ? 'check' : 'arrow-right', 'wb-i-sm')}</span>`}`;
  if (off) return html`<div class="wb-svc is-off">${body}</div>`;
  return html`<a class="${cx('wb-svc', isPicked && 'is-picked')}" href="${paths.withQuery(here, { service: item.id })}"${isPicked ? html` aria-current="true"` : ''}>${body}</a>`;
}

/**
 * The home's declared services (view services): where they were read from, how many resolved, each one.
 * @param {any} d ctx.data (services, composer) @param {string} here the page's path (the composer posts there)
 */
export function servicesList(d, here) {
  const s = d.services;
  const declared = s.items.filter((/** @type {any} */ i) => i.state === 'declared').length;
  const source = s.state === 'ok' ? fill(ui.services.source.ok, { count: counted(declared, ui.services.countOne, ui.services.countMany) }) : (ui.services.source[s.state] ?? s.state);
  return html`<section class="wb-svc-wrap" id="wb-services" aria-labelledby="wb-svc-h">
    <div class="wb-svc-h"><h2 class="wb-eyebrow" id="wb-svc-h">${ui.services.title}</h2><span>${source}</span></div>
    ${s.items.length ? s.items.map((/** @type {any} */ item) => serviceItem(item, here, d.composer.service?.id)) : html`<p class="wb-svc-empty">${ui.services.empty}</p>`}
  </section>`;
}

/**
 * The composer started from a declared service (view composer.service): the service's chip (removing it is a link
 * back to the page), its one declared input with its declared label and bound, and the service post. The objective
 * is composed on the server from the service's words, so this form sends no objective. Not declared: shown, never
 * sendable.
 * @param {any} d ctx.data (token, composer, network)
 * @param {{action: string, project?: string, bar: unknown}} o bar: the composer's own controls (+ menu, OV3 chip, send)
 */
export function serviceComposer(d, o) {
  const c = d.composer;
  const s = c.service;
  const off = s.state === 'not-declared';
  const error = c.error ? fill(ui.composer.errors[c.error] ?? c.error, { max: c.maxChars }) : '';
  const described = [error ? 'wb-svc-input-error' : '', 'wb-svc-input-hint'].filter(Boolean).join(' ');
  return html`<form class="${cx('wb-composer', error && 'wb-composer-error')}" method="post" action="${o.action}" data-intent="service" data-wb-composer>
    ${hidden('_token', d.token)}${hidden('intent', 'service')}${hidden('service', s.id)}${o.project ? hidden('project', o.project) : ''}${c.unit ? hidden('unit', c.unit) : ''}
    <div class="wb-cmp-svc">
      <span class="wb-svc-chip">${icon('contract', 'wb-i-xs')}<span class="wb-svc-chip-name">${named(s)}</span>${s.state === 'declared' ? '' : html`<span class="${tagClass(s.state)}">${ui.services.state[s.state] ?? s.state}</span>`}<a class="wb-x" href="${o.action}" aria-label="${ui.services.remove}" title="${ui.services.remove}">${icon('x', 'wb-i-xs')}</a></span>
      <label class="wb-field"><span>${s.input.label ?? s.input.name}</span><input type="text" id="wb-svc-input" name="input" value="${s.input.value ?? ''}" maxlength="${s.input.maxLength}" required autocomplete="off" spellcheck="false" aria-describedby="${described}"${error ? html` aria-invalid="true"` : ''}${off ? html` disabled` : html` autofocus`}></label>
      <span class="wb-field-hint" id="wb-svc-input-hint">${ui.services.inputHint}</span>
    </div>
    ${error ? html`<p class="wb-cmp-error" id="wb-svc-input-error" role="alert">${icon('alert', 'wb-i-xs')}<span>${error}</span></p>` : off ? html`<p class="wb-cmp-note">${icon('info', 'wb-i-xs')}<span>${ui.services.stateText['not-declared']}</span></p>` : ''}
    ${o.bar}
  </form>`;
}

/** Where a person's objective came from (view turn.service): the declared service, by name once read. @param {any} service */
export function fromChip(service) {
  return html`<span class="wb-chip-from">${icon('contract', 'wb-i-xs')}${fill(ui.services.from, { name: service.name ?? service.capabilityId })}</span>`;
}
