// @ts-check
/**
 * Rehearsals (docs/incident-operations-plan.md 6.3 screens 18 and 19; LR2, RD12, RI14, RI15): the health track's views.
 * Every screen of a rehearsal says it is one (the band, the mark on every row, RD12), and its counts stay in its cohort.
 *
 *   rehearsalsBody(d)  the Rehearsals tab: the counts (scenarios declared and rehearsed, rehearsals run: identities
 *                      counted, never a code); each declared scenario, its record drawn through its view (its statement
 *                      and predicted circuit are the view's), the rehearsals run of it as rows (newest first, each with its
 *                      record view's verdict, V7) or "not rehearsed yet"; "Rehearse a scenario" as the act it is (not
 *                      declared, so not offered); rehearsals naming a scenario the read does not declare, shown (X8).
 *   rehearsalBody(d)   one rehearsal: its head (scenario, when, its run and its record's digest), its verdict as its
 *                      record view gives it, its record as drawn (where it was confined, and the predicted circuit beside
 *                      the recording: the comparison primitive's, generic until it is published), the scenario it
 *                      rehearsed, the records it produced, and the other rehearsals of its scenario.
 *   rehearsalCrumbs(d) its top bar.
 *
 * Words: src/content/workbench-operations.json rehearsals; every word about a scenario, a rehearsal or a verdict is its
 * record's, through its view (RI12).
 */
import { html } from '../../lib/html.js';
import { paths } from './menus.js';
import { fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';
import { displayValue } from './outcome/format.js';
import { absence, opsCopy, rehearsalBand, stateMark } from './operations-frame.js';
import { crumb, pageTitle } from './shell.js';
import { cardIds, counted, lastReadWrap, readLine, recordCard, section } from './signals.js';

/** A short id. @param {string} id */
const short = (id) => (id.length > 8 ? id.slice(0, 8) : id);

/** One rehearsal as a row, a link to its page, marked as a rehearsal everywhere (RD12). @param {any} r */
function rehearsalRow(r) {
  const R = opsCopy.rehearsals;
  return html`<li><a class="wb-rowcard wb-pn-rhrow" href="${paths.networkRehearsal(r.rehearsalId)}">
    <span class="wb-rowcard-ico">${icon('rehearsal', 'wb-i-sm')}</span>
    <span class="wb-rowcard-t">${fillHtml(R.row, { id: html`<code>${short(r.rehearsalId)}</code>`, time: time(r.at) })}</span>
    <span class="wb-rowcard-m">${r.runId ? html`<span class="wb-pn-dim">${R.itsRun} <code>${short(r.runId)}</code></span>` : ''}${r.digest ? html`<span class="wb-pn-dim">${R.record} <code title="${r.digest}">${shortDigest(r.digest)}</code></span>` : ''}</span>
    <span class="wb-rowcard-end">${r.status ? displayValue(r.status) : ''}${stateMark('rehearsal')}</span>
  </a></li>`;
}

/** @param {any} d workbench/operations-view#/$defs/rehearsals */
export function rehearsalsBody(d) {
  const x = d.rehearsals;
  const R = opsCopy.rehearsals;
  const nextId = cardIds('rh');
  const act = absence(x.rehearse.state, { title: R.rehearseTitle, text: R.rehearseText });
  const content = () => {
    const sc = x.scenarios;
    const rh = x.rehearsals;
    const declared = sc.items?.length ?? 0;
    const counts = sc.state === 'ok' || sc.state === 'none'
      ? html`<div class="wb-counts wb-pn-counts" aria-label="${R.countsLabel}"><div><b>${declared.toLocaleString('en-US')}</b><span>${R.scenariosDeclared}</span></div><div><b>${(rh.rehearsed ?? 0).toLocaleString('en-US')}</b><span>${R.scenariosRehearsed}</span></div><div><b>${(rh.count ?? 0).toLocaleString('en-US')}</b><span>${R.rehearsalsRun}</span></div></div>
        <p class="wb-pn-cohort">${stateMark('rehearsal')}<span>${R.cohortNote}</span><a href="${paths.withQuery(paths.networkServiceLevels(), { tab: 'measures' })}">${R.toMeasures}</a></p>`
      : '';
    const scenario = (/** @type {any} */ s) => html`<section class="wb-card wb-pn-scn" aria-label="${fill(R.scenario, { id: s.scenarioId })}">
      <header class="wb-card-h"><h3>${icon('rehearsal', 'wb-i-sm')}<span>${fill(R.scenario, { id: s.scenarioId })}${Number.isInteger(s.revision) ? html` <span class="wb-pn-dim">${fill(R.revision, { revision: s.revision })}</span>` : ''}</span></h3><span class="wbm-tag wbm-tag-muted">${counted(s.rehearsals.length, R.rehearsalsOne, R.rehearsalsMany)}</span></header>
      <div class="wb-card-b">
        ${recordCard(s.model, nextId, { compact: true, title: R.scenarioRecord })}
        ${s.rehearsals.length ? html`<ul class="wb-rowlist">${s.rehearsals.map(rehearsalRow)}</ul>` : absence('none', { title: R.notRehearsedTitle, text: R.notRehearsedText })}
      </div>
    </section>`;
    const scenarios = sc.state === 'ok'
      ? html`<div class="wb-pn-scns">${sc.items.map(scenario)}</div>`
      : sc.state === 'none' ? absence('none', { title: R.noScenariosTitle, text: R.noScenarios }) : absence(sc.state);
    const unmatched = rh.unmatched?.length ? section(R.unmatched, html`<ul class="wb-rowlist">${rh.unmatched.map(rehearsalRow)}</ul>`, { aside: R.unmatchedAside }) : '';
    const more = rh.more ? html`<p class="wbm-hint">${fill(R.more, { count: rh.more })}</p>` : '';
    return html`${counts}${section(R.scenarios, scenarios)}${unmatched}${more}`;
  };
  return html`<section class="wb-pn-rhtab" aria-label="${R.rehearsals}">
    ${rehearsalBand()}
    <p class="wbm-tab-lede">${R.lede}</p>
    ${readLine(x.read)}
    ${x.read.state === 'ok' || x.read.state === 'unavailable' ? lastReadWrap(x.read, content) : absence(x.read.state, x.read.state === 'not-published' ? { title: R.notPublishedTitle, text: R.notPublishedText } : {})}
    ${section(R.rehearseSection, act)}
  </section>`;
}

/** One rehearsal's top bar (6.7). @param {any} d */
export function rehearsalCrumbs(d) {
  const R = opsCopy.rehearsals;
  return html`${crumb(paths.network(), 'network', opsCopy.frame.crumbs.network)}${crumb(paths.networkRehearsals(), 'rehearsal', R.rehearsals)}${pageTitle('rehearsal', fill(R.crumb, { id: short(d.rehearsal.rehearsalId) }))}`;
}

/** @param {any} d workbench/operations-view#/$defs/rehearsal */
export function rehearsalBody(d) {
  const x = d.rehearsal;
  const R = opsCopy.rehearsals;
  const nextId = cardIds('rh1');
  const kicker = html`<p class="wb-kicker">${icon('rehearsal', 'wb-i-xs')}${R.rehearsal} <code class="wb-kick-id" title="${x.rehearsalId}">${short(x.rehearsalId)}</code>${x.cohort === 'rehearsal' ? stateMark('rehearsal') : ''}</p>`;
  if (!x.scenarioId) {
    return html`<section class="wb-pn-rh-page" aria-label="${R.rehearsal}">${rehearsalBand()}${kicker}${x.state === 'unavailable' ? lastReadWrap(x.read, () => '') : absence(x.state, x.state === 'not-published' ? { title: R.notPublishedOneTitle, text: R.notPublishedText } : {})}</section>`;
  }
  const head = html`<header class="wb-pn-rhh">
    ${kicker}
    <h1 class="wb-pn-rh-title">${fillHtml(R.title, { scenario: html`<code>${x.scenarioId}</code>` })}</h1>
    <p class="wb-pn-rh-sub">${icon('clock', 'wb-i-xs')}<span>${fillHtml(R.ranAt, { time: time(x.at) })}</span></p>
    <div class="wb-pn-ids">${x.runId ? html`<span class="wb-rc">${icon('play', 'wb-i-xs')}${R.itsRun} <code title="${x.runId}">${short(x.runId)}</code></span>` : ''}${x.digest ? html`<span class="wb-rc">${icon('digest', 'wb-i-xs')}${R.record} <code title="${x.digest}">${shortDigest(x.digest)}</code></span>` : ''}</div>
    ${readLine(x.read)}
  </header>`;
  const facets = html`<div class="wb-pn-facets" role="group" aria-label="${R.facetsLabel}">
    <div class="wb-pn-facet"><span class="wb-pn-facet-k">${icon('comparison', 'wb-i-xs')}${R.verdict}</span><span class="wb-pn-facet-v">${x.status ? displayValue(x.status) : html`<span class="wb-muted">${R.verdictGeneric}</span>`}</span><small>${R.verdictNote}</small></div>
    <div class="wb-pn-facet"><span class="wb-pn-facet-k">${icon('rehearsal', 'wb-i-xs')}${R.cohortLabel}</span><span class="wb-pn-facet-v">${stateMark('rehearsal')}</span><small>${R.cohortFacet}</small></div>
    <div class="wb-pn-facet"><span class="wb-pn-facet-k">${icon('database', 'wb-i-xs')}${R.produced}</span><span class="wb-pn-facet-v"><b class="wb-pn-hid">${x.records.length.toLocaleString('en-US')}</b></span><small>${R.producedNote}</small></div>
  </div>`;
  const others = x.others.state === 'rehearsal'
    ? html`<ul class="wb-rowlist">${x.others.items.map(rehearsalRow)}</ul>`
    : x.others.state === 'none' ? absence('none', { title: R.othersNoneTitle, text: R.othersNone }) : absence(x.others.state);
  const content = () => html`${head}${facets}
    ${section(R.comparisonSection, recordCard(x.model, nextId, { digest: x.digest }), { aside: R.comparisonAside })}
    ${x.scenario ? section(R.scenarioSection, recordCard(x.scenario.model, nextId, { compact: true })) : ''}
    ${section(R.producedSection, x.records.length ? html`<div class="wb-stack">${x.records.map((/** @type {any} */ r) => recordCard(r.model, nextId, { compact: true }))}</div>` : absence('none', { title: R.producedNoneTitle, text: R.producedNone }))}
    ${section(R.othersSection, others, { aside: html`<a href="${paths.networkRehearsals()}">${R.allRehearsals}</a>` })}`;
  return html`<section class="wb-pn-rh-page" aria-label="${R.rehearsal}">${rehearsalBand()}${x.state === 'unavailable' ? lastReadWrap(x.read, content) : content()}</section>`;
}
