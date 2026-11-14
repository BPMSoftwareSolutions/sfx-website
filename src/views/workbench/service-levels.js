// @ts-check
/**
 * The Service levels tab (docs/incident-operations-plan.md 6.3 screens 1, 2, 20; SL4, LR2, RD10, RI5, RI15;
 * docs/gcp-integration-plan.md GD10, M2): the health track's view.
 *
 *   The tab bar     Objectives, Signals, Measures: an ARIA tablist of plain links (6.7), for the service shown.
 *   The services    the ones the condition read covers (U20), each with whether it is observed and since when, drawn by the
 *                   frame from the read's own member (3.4: no view can recolor it). A service is a link to its levels.
 *   The condition   the service's condition first: its observed fact, its record view's label (never the frame's), the
 *                   kinds of the signals it rests on, and its record as drawn, with its Data tab (RD5).
 *   Objectives      the latest kept evaluation, as read (whose approved run, when, its digest), drawn through the
 *                   evaluation record's view (counts first, RD10, are the view's), and "Evaluate now" as the act it is:
 *                   not declared today (unit 9), so not offered. None kept: no evaluation capability is declared.
 *   Signals         ./signals.js signalsSection. Measures: ./measures.js measuresSection.
 *   A failed read   the absence, then what this person last read, said to be the last read (6.4 Unavailable).
 *
 * Interface: serviceLevelsBody(d); d: workbench/operations-view#/$defs/serviceLevels.
 */
import { html, cx, raw } from '../../lib/html.js';
import { paths } from './menus.js';
import { fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time } from './format.js';
import { absence, asRead, facts, opsCopy, sectionTabs } from './operations-frame.js';
import { cardIds, conditionStrip, lastReadWrap, readLine, recordCard, section, signalsSection } from './signals.js';
import { measuresSection } from './measures.js';

const TAB_ICONS = /** @type {Record<string, string>} */ ({ objectives: 'target', signals: 'signal', measures: 'measure' });

/** This tab at another section, for the service shown. @param {any} s @param {string} tab @param {string} [service] */
const hrefOf = (s, tab, service = s.service) => paths.withQuery(paths.networkServiceLevels(), { tab, ...(service ? { service } : {}) });

/** The services the read covers, each a link to its levels with its observed fact (RI5). @param {any} s */
function servicesStrip(s) {
  const H = opsCopy.health;
  const v = s.services;
  if (v.state === 'none') return html`<p class="wb-empty">${H.noServices}</p>`;
  if (v.state !== 'ok') return '';
  return html`<ul class="wb-hl-services" aria-label="${H.services}">${v.items.map((/** @type {any} */ x) => html`<li><a class="${cx('wb-hl-svc', x.selected && 'wb-hl-svc-on')}" href="${hrefOf(s, s.tab, x.service)}"${x.selected ? raw(' aria-current="page"') : ''}>${icon('contract', 'wb-i-xs')}<code>${x.service}</code>${facts(x.facts)}</a></li>`)}</ul>`;
}

/** The Objectives section: the latest kept evaluation through its record's view, or why there is none. @param {any} s @param {() => string} nextId */
function objectivesSection(s, nextId) {
  const H = opsCopy.health;
  const o = s.objectives;
  const act = html`<div class="wb-hl-act">${absence(o.evaluate.state, { title: H.evaluateTitle, text: H.evaluateText })}</div>`;
  if (o.state !== 'as-read' || !o.evaluation) {
    return html`${absence(o.state, o.state === 'not-declared' ? { title: H.noEvaluationTitle, text: H.noEvaluationText } : {})}${act}`;
  }
  const e = o.evaluation;
  const ctx = html`<div class="wb-hl-ctx">
      ${e.window ? html`<span class="wb-rc">${icon('calendar', 'wb-i-xs')}${fillHtml(H.window, { from: time(e.window.from), to: time(e.window.to) })}</span>` : ''}
      <span class="wb-rc">${icon('play', 'wb-i-xs')}${H.evaluatedIn} <code title="${e.runId}">${e.runId.slice(0, 8)}</code></span>
      <span class="wb-rc">${icon('history', 'wb-i-xs')}${fill(o.kept === 1 ? H.keptOne : H.keptMany, { count: o.kept })}</span>
    </div>
    ${asRead(e.asRead)}`;
  return html`${ctx}
    ${recordCard(e.model, nextId, { title: H.evaluationRecord, digest: e.asRead.digest })}
    <div class="wb-hl-rules">${H.rules.map((/** @type {string} */ r) => html`<p>${icon('info', 'wb-i-xs')}${r}</p>`)}</div>
    ${act}`;
}

/** @param {any} d */
export function serviceLevelsBody(d) {
  const s = d.serviceLevels;
  const H = opsCopy.health;
  const nextId = cardIds('sl');
  const tabs = /** @type {string[]} */ (Object.keys(H.sections)).map((key) => ({ key, label: H.sections[key], icon: TAB_ICONS[key], href: hrefOf(s, key), selected: key === s.tab }));
  const services = s.services.state === 'ok' || s.services.state === 'none' ? servicesStrip(s) : '';
  const condition = s.condition;
  const conditionHtml = condition.state === 'ok' || condition.state === 'unobserved' || condition.state === 'none'
    ? html`${conditionStrip(condition, { signalsHref: s.tab === 'signals' ? undefined : hrefOf(s, 'signals') })}${condition.model ? recordCard(condition.model, nextId, { compact: true, title: H.conditionRecord }) : ''}`
    : absence(condition.state, condition.state === 'not-published' ? { title: H.notPublishedTitle, text: H.notPublishedText } : {});
  // The condition and the signals come from the condition read: a failed read shows this person's last read as the last
  // read. The objectives and the measures come from kept evaluations (7.4), so a failed read never hides them.
  const fromRead = () => {
    const cond = section(H.conditionSection, conditionHtml, { aside: s.read.state === 'ok' ? H.conditionAside : '' });
    const sig = s.signals.state === 'ok' || s.signals.state === 'none' || s.signals.state === 'unobserved' ? signalsSection(s, nextId) : '';
    return s.tab === 'signals' ? html`${cond}${sig}` : cond;
  };
  const body = s.tab === 'measures'
    ? measuresSection(s)
    : html`${lastReadWrap(s.read, fromRead)}${s.tab === 'objectives' ? section(H.objectivesSection, objectivesSection(s, nextId), { aside: H.objectivesAside }) : ''}`;
  const head = html`${sectionTabs(H.sectionsLabel, tabs)}
    ${s.service ? html`<p class="wb-hl-subsvc">${icon('contract', 'wb-i-xs')}<span>${H.serviceShown}</span><b><code>${s.service}</code></b></p>` : ''}
    ${readLine(s.read)}`;
  return html`<section class="wb-hl-tab" aria-label="${H.sectionsLabel}">
    ${head}
    ${s.services.state === 'ok' || s.services.state === 'none' ? section(H.services, services) : ''}
    ${body}
  </section>`;
}

