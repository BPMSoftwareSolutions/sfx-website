// @ts-check
/**
 * Incidents (docs/incident-operations-plan.md 6.3 screens 4 to 13, 17, 22; 6.7): the incident track's views. STUBS at
 * the foundation that draw each block's truthful state (6.4) and the frame's three facts; the incident track builds the
 * screens from here. Every word about a record is its outcome view's (RI12); this module draws the frame only.
 *
 * Interface:
 *   incidentsBody(d)          the Incidents tab's body; d: workbench/operations-view#/$defs/incidents
 *   incidentBody(d)           an incident's page body; d: workbench/operations-view#/$defs/incident
 *   incidentPill(d)           the top bar's incident pill (src/views/workbench/shell.js); d: any workbench view's data,
 *                             d.nav.operations.pill: the viewer's own last read, never a live probe (6.7)
 *   operationsPalette(d, item, group)  the command palette's operations entries (shell.js palette): item(href, icon,
 *                             label, hint?) builds one entry, group(label, items) a group
 *   aboutChip(about)          an act's turn about an incident (src/views/workbench/turns.js); about: incident part about
 */
import { html } from '../../lib/html.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { time } from './format.js';
import { absence, asRead, cohortMark, facts, opsCopy, sectionTabs } from './operations-frame.js';

const C = () => opsCopy.incident;

/** One incident's row: its identity, its three facts, whose read it is when kept. @param {any} i */
const row = (i) => html`<li class="wb-card"><div class="wb-card-h"><h3><a href="${paths.networkIncident(i.incidentId)}">${icon('siren', 'wb-i-sm')}<code>${i.incidentId}</code></a>${cohortMark(i.cohort)}</h3>${facts(i.facts)}</div>${i.asRead ? html`<div class="wb-card-f">${asRead(i.asRead)}</div>` : ''}</li>`;

/** @param {any} d */
export function incidentsBody(d) {
  const x = d.incidents;
  return html`<section class="wb-stack" aria-label="${C().sectionsLabel}">
    ${x.state === 'ok' || x.state === 'none' ? '' : absence(x.state)}
    <h2 class="wb-section-h">${C().active}</h2>
    ${x.active.length ? html`<ul class="wb-stack">${x.active.map(row)}</ul>` : html`<p class="wb-empty">${C().noActive}</p>`}
    <h2 class="wb-section-h">${C().closed}</h2>
    ${x.closed.length ? html`<ul class="wb-stack">${x.closed.map(row)}</ul>` : html`<p class="wb-empty">${C().noClosed}</p>`}
  </section>`;
}

/** @param {any} d */
export function incidentBody(d) {
  const x = d.incident;
  const tabs = /** @type {string[]} */ (Object.keys(C().sections)).map((key) => ({ key, label: C().sections[key], href: paths.withQuery(paths.networkIncident(x.incidentId), { tab: key }), selected: key === x.tab }));
  return html`<section class="wb-stack" aria-label="${C().incident}">
    <h2 class="wb-section-h">${icon('siren', 'wb-i-sm')}<code>${x.incidentId}</code>${cohortMark(x.cohort)}</h2>
    ${facts(x.facts)}
    ${sectionTabs(C().sectionsLabel, tabs)}
    ${x.asRead ? asRead(x.asRead) : ''}
    ${x.state === 'ok' || x.state === 'as-read' || x.state === 'rehearsal' ? '' : absence(x.state)}
  </section>`;
}

/** The incident pill (6.7): the viewer's own last read of an active incident, with when. @param {any} d */
export function incidentPill(d) {
  const pill = d?.nav?.operations?.pill;
  if (!pill) return '';
  return html`<a class="wb-net-pill wb-state-unknown" href="${paths.networkIncident(pill.incidentId)}"><b>${C().pill}</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-pill-lbl">${time(pill.at)}</span></a>`;
}

/**
 * The palette's operations entries (6.7): the active incident (the viewer's own last read), service levels, the latest
 * rehearsal.
 * @param {any} d @param {(href: string, ic: string, label: string, hint?: string) => unknown} item @param {(label: string, items: unknown[]) => unknown} group
 */
export function operationsPalette(d, item, group) {
  const entries = d?.nav?.operations?.palette ?? [];
  const p = C().palette;
  return group(p.group, entries.map((/** @type {any} */ e) =>
    e.kind === 'incident' ? item(paths.networkIncident(e.incidentId), 'siren', p.incident, e.title)
      : e.kind === 'rehearsal' ? item(paths.networkRehearsal(e.rehearsalId), 'rehearsal', p.rehearsal)
        : item(paths.networkServiceLevels(), 'target', p.serviceLevels)));
}

/** An act's turn about an incident (RD6). @param {{incidentId: string, title?: string} | undefined} about */
export function aboutChip(about) {
  if (!about) return '';
  return html`<a class="wb-mchip" href="${paths.networkIncident(about.incidentId)}">${icon('siren', 'wb-i-xs')}${C().about}</a>`;
}
