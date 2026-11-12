// @ts-check
/**
 * FOUNDATION STUB (docs/gcp-integration-plan.md section 10): plain renderings of the GCP integration's new view
 * data, so every new route renders, every new form exists by the form conventions (./forms.js) and the crawls can
 * drive them before the designed views land. Agent B replaces the journey's (services, review) and agent C the
 * machinery's and the program's (providers, service levels, after) with the designed views, and this file goes.
 *
 * Forms (the crawls find them by these, test/helpers/workbench-forms.js):
 *   - service:  intent service, a hidden service field and a text field named input (home, project, conversation)
 *   - inspect:  intent inspect, a hidden provider field (the Providers tab)
 *   - action:   intent action, data-turn and a hidden turn field (an action turn's approval card)
 */
import { html } from '../../lib/html.js';
import { post } from './forms.js';
import { paths } from './shell.js';

/**
 * The declared services with a start form each (view services). On a project page the form posts there, so the
 * conversation starts in the project.
 * @param {any} d ctx.data (token, services) @param {{action: string}} o
 */
export function servicesBlock(d, o) {
  const s = d.services;
  return html`<section class="wb-page" data-stub="services" data-state="${s.state}">
    ${s.items.map(
      (/** @type {any} */ item) => html`<div class="wb-note wb-note-quiet" data-service="${item.id}" data-state="${item.state}">
        <p class="wb-kicker"><code>${item.capabilityId}</code></p>${item.name ? html`<p>${item.name}</p>` : ''}
        ${post({
          action: o.action,
          intent: 'service',
          token: d.token,
          fields: { service: item.id },
          body: html`<label class="wb-muted">${item.input.label ?? item.input.name} <input class="wb-minput" type="text" name="input" maxlength="${item.input.maxLength}" required></label><button class="wb-btn wb-btn-sm" type="submit">${item.input.name}</button>`,
        })}
      </div>`
    )}
  </section>`;
}

/**
 * An action turn's approval form (view turn.action): the action post, by turn.
 * @param {any} d ctx.data @param {any} turn a view turn whose kind is action
 */
export function actionForm(d, turn) {
  return post({
    action: paths.conversation(d.conversation.id),
    intent: 'action',
    token: d.token,
    turn: turn.turnId,
    body: html`<button class="wb-btn wb-btn-primary wb-btn-sm" type="submit">${turn.action.actionId}</button>`,
  });
}

/** The review panel (view review), plainly. @param {any} d */
export function reviewBody(d) {
  const r = d.review;
  return html`<div class="wb-page" data-stub="review" data-tab="${r.tab}">
    <p class="wb-kicker"><a href="${paths.withQuery(paths.review(d.conversation.id), { tab: 'page', turn: r.turnId })}">page</a> · <a href="${paths.withQuery(paths.review(d.conversation.id), { tab: 'basis', turn: r.turnId })}">basis</a> · <a href="${paths.withQuery(paths.review(d.conversation.id), { tab: 'timing', turn: r.turnId })}">timing</a></p>
    <p class="wb-note" data-page="${r.page.state}">${r.page.state}${r.page.digest ? html` <code>${r.page.digest}</code>` : ''}</p>
    <dl class="wb-entry" data-basis="${r.basis.state}">${r.basis.rows.map((/** @type {any} */ row) => html`<div><dt>${row.label}</dt><dd>${row.value}</dd></div>`)}</dl>
    <dl class="wb-entry" data-timing="${r.timing.state}">${r.timing.steps.map((/** @type {any} */ s) => html`<div><dt>${s.label}</dt><dd>${s.seconds}</dd></div>`)}</dl>
  </div>`;
}

/** The Providers tab (view providers), with an inspect form per declared provider. @param {any} d */
export function providersBody(d) {
  const p = d.providers;
  return html`<div class="wb-page" data-stub="providers">
    ${p.items.map(
      (/** @type {any} */ item) => html`<div class="wb-note wb-note-quiet" data-provider="${item.id}" data-state="${item.state}">
        <p class="wb-kicker"><code>${item.providerId}</code></p>
        ${item.inspection ? html`<p class="wb-muted">${item.inspection.capturedBy} · ${item.inspection.readAt}</p>${item.inspection.sections.map((/** @type {any} */ s) => html`<dl class="wb-entry" data-section="${s.key}">${s.rows.map((/** @type {any} */ r) => html`<div><dt>${r.name}</dt><dd>${r.value}</dd></div>`)}</dl>`)}` : ''}
        ${p.canRead ? post({ action: paths.networkProviders(), intent: 'inspect', token: d.token, fields: { provider: item.id }, body: html`<button class="wb-btn wb-btn-sm" type="submit">${item.providerId}</button>` }) : ''}
      </div>`
    )}
  </div>`;
}

/** The Service levels tab (view serviceLevels). @param {any} d */
export function serviceLevelsBody(d) {
  return html`<div class="wb-page" data-stub="service-levels"><p class="wb-note wb-note-quiet" data-state="${d.serviceLevels.state}">${d.serviceLevels.state}</p></div>`;
}

/** A program's After the MVP tab (view after). @param {any} d */
export function afterBody(d) {
  const a = d.after;
  /** @param {{title: string, detail?: string}[]} list */
  const titled = (list) => html`<ul>${list.map((x) => html`<li>${x.title}${x.detail ? html` <span class="wb-muted">${x.detail}</span>` : ''}</li>`)}</ul>`;
  return html`<div class="wb-page wb-prose" data-stub="after"><h1>${a.title}</h1>${titled(a.stages)}${titled(a.tracks)}${titled(a.verticals)}<ul>${a.fixed.map((/** @type {string} */ x) => html`<li>${x}</li>`)}</ul></div>`;
}
