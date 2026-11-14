// @ts-check
/**
 * Incidents (docs/incident-operations-plan.md 6.3 screens 4 to 13, 17, 22; 6.5; 6.7): the incident track's views, built
 * to the design (designs/incident-operations/js/screens/incident.js and response.js) on real view data.
 *
 * Frame and data are told apart (6.5, RI12). The frame draws, from members that are not codes: the incident's identity,
 * its title as answered, its service, its times, its accountable owner (RI8: named, or none named as that fault), the
 * three facts of 3.4 (operations-frame.js facts: the same on every screen), whose read it is, and every absence of 6.4.
 * Every record is drawn through its outcome view or generically (./outcome/index.js outcomeCard), its exact data one
 * tab away; a row or a head shows a record's status blocks as its view resolved them. The frame says which blocks it
 * draws (the design's finding for DS3). Nothing here sets a state, a severity, an owner or a closure: the one act ends at
 * an approval card in the viewer's own conversation (RI2, RI3), and is offered only for an act a declared action pins.
 *
 * Without the script every tab is a link, every act a form post, and "Check now" a link; with it, an active incident's
 * page polls its content-free state answer and swaps in what the server rendered (public/js/workbench-operations.js,
 * the incident track's section; hooks: contracts/ui/workbench-operations-hooks.json).
 *
 * Interface:
 *   incidentsBody(d)          the Incidents tab's body; d: workbench/operations-view#/$defs/incidents
 *   incidentBody(d)           an incident's page body; d: workbench/operations-view#/$defs/incident
 *   incidentTop(d)            an incident's crumbs: OV3 network, Incidents, its title as answered (6.7)
 *   incidentPill(d)           the top bar's incident pill (src/views/workbench/shell.js); d: any workbench view's data,
 *                             d.nav.operations.pill: the viewer's own last read, never a live probe (6.7)
 *   operationsPalette(d, item, group)  the command palette's operations entries (shell.js palette)
 *   aboutChip(about)          an act's turn about an incident (src/views/workbench/turns.js)
 *   aboutBlocks(about, capability)  an incident act's approval card blocks: on what, under which authority (FE2), its
 *                             expected effect, what may repeat (src/views/workbench/actions.js, the card's grid)
 *   startedFromCrumb(incident)  a conversation started from an incident, in its top bar (src/views/workbench/conversation.js)
 */
import { html, cx } from '../../lib/html.js';
import { icon } from './icons.js';
import { paths } from './menus.js';
import { time, utcText } from './format.js';
import { fill, fillHtml, ui } from './copy.js';
import { post } from './forms.js';
import { crumb, pageTitle } from './shell.js';
import { outcomeCard, dataPanel } from './outcome/index.js';
import { reviewHref } from './outcome.js';
import { renderBlocks } from './outcome/blocks.js';
import { absence, asRead, cohortMark, facts, opsCopy, rehearsalBand, sectionTabs, stateMark } from './operations-frame.js';

const C = () => opsCopy.incident;
const F = () => opsCopy.frame;

/** Each section's icon, in the circuit's order (the design's incident frame). @type {Record<string, string>} */
const SECTION_ICON = { overview: 'siren', impact: 'relations', response: 'protocol', communications: 'envelope', recovery: 'recovery', learning: 'learning', data: 'braces' };
/** Each part's icon, beside its heading. @type {Record<string, string>} */
const PART_ICON = { condition: 'gauge', signal: 'signal', impact: 'relations', protocol: 'protocol', plan: 'protocol', act: 'act', communication: 'envelope', restoration: 'restoration', learning: 'learning' };

/** An incident's id, short, with the whole of it in its title. @param {string} id */
const shortId = (id) => html`<code title="${id}">${id.length > 8 ? id.slice(0, 8) : id}</code>`;

/** The incident's name: its title as answered, else its identity. @param {{title?: string, incidentId: string}} x */
const nameOf = (x) => x.title ?? fill(C().untitled, { id: x.incidentId.length > 8 ? x.incidentId.slice(0, 8) : x.incidentId });

/** The link to the service's levels (6.7: from an incident to the service's levels). @param {string} service */
const serviceHref = (service) => paths.withQuery(paths.networkServiceLevels(), { service });

/** A section's heading row (the design's wb-section-h). @param {string} title @param {string} [aside] */
const sectionHead = (title, aside) => html`<div class="wb-section-h"><h2>${title}</h2>${aside ? html`<span class="wb-muted">${aside}</span>` : ''}</div>`;

/** A record's status blocks, as its view resolved them (V7), or that no view draws it yet. @param {any} summary @param {string} id */
function statusOf(summary, id) {
  if (!summary) return '';
  if (summary.kind !== 'view') return html`<p class="wb-in-meta">${icon('layers', 'wb-i-xs')}<span>${C().noView}</span></p>`;
  return summary.blocks.length ? renderBlocks(summary.blocks, id, () => html``) : '';
}

/** RI8: the accountable owner as the record names it, or none named, as that fault. @param {{state: string, name?: string}} owner @param {boolean} [full] */
function ownerOf(owner, full) {
  if (owner.state === 'named') return html`<span class="wb-in-who"><b>${owner.name}</b></span>`;
  return html`<span class="wb-in-fault">${icon('alert', 'wb-i-xs')}<b>${C().ownerNone.title}</b><span>${full ? C().ownerFault : C().ownerNone.text}</span></span>`;
}

/**
 * An act's authority in FE2's words: approving one act is the accountable owner's decision, at the plan's digest when the
 * act is its own flight, else for a stage of the running response.
 * @param {string} capability @param {string} [planDigest]
 */
const authorityOf = (capability, planDigest) => planDigest
  ? html`<span>${fillHtml(C().acts.authorityFlight, { capability: html`<code>${capability}</code>` })}</span> <code title="${planDigest}">${planDigest.slice(0, 19)}…</code>`
  : html`<span>${fillHtml(C().acts.authorityStage, { capability: html`<code>${capability}</code>` })}</span>`;

/* ================================================================ 4 · the Incidents tab */

/** One incident in a list (the design's incidentRow). @param {any} i @param {string} key */
function row(i, key) {
  return html`<li class="wb-in-row"><span class="wb-in-row-ico">${icon(i.cohort === 'rehearsal' ? 'rehearsal' : 'siren', 'wb-i-sm')}</span>
    <div class="wb-in-row-main"><a class="wb-in-row-t" href="${paths.networkIncident(i.incidentId)}">${nameOf(i)}</a>
      <p class="wb-in-row-m"><span>${icon('contract', 'wb-i-xs')}${i.service}</span>${i.establishedAt ? html`<span>${fillHtml(C().began, { time: time(i.establishedAt) })}</span>` : ''}${i.closedAt ? html`<span>${fillHtml(C().closedOn, { time: time(i.closedAt) })}</span>` : ''}${cohortMark(i.cohort)}${shortId(i.incidentId)}</p>
      ${facts(i.facts)}
      ${statusOf(i.summary, `in-${key}`)}</div>
    <dl class="wb-in-row-end"><div><dt>${C().owner}</dt><dd>${ownerOf(i.owner)}</dd></div></dl>
    ${i.asRead ? html`<div class="wb-in-row-kept">${asRead(i.asRead)}</div>` : i.facts.closed ? html`<div class="wb-in-row-kept"><p class="wb-in-meta">${icon('eye', 'wb-i-xs')}<span>${C().notKept}</span></p></div>` : ''}</li>`;
}

/** The read bar: a read, never a live probe; Check now is a link. @param {{at: string, href: string, following?: boolean}} o */
const readBar = (o) => html`<div class="wb-in-read" role="status"><span class="wb-in-read-t">${icon('eye', 'wb-i-xs')}<span>${fillHtml(C().read, { time: time(o.at) })}</span></span>
  ${o.following ? html`<span class="wb-in-follow" title="${C().followingTitle}"><span class="wb-pulse wb-busy" aria-hidden="true"></span>${C().following}</span>` : ''}
  <a class="wb-btn wb-btn-ghost wb-btn-sm" href="${o.href}" title="${C().checkNowTitle}">${icon('refresh', 'wb-i-sm')}${C().checkNow}</a></div>`;

/** @param {any} d */
export function incidentsBody(d) {
  const x = d.incidents;
  const tile = (/** @type {number} */ n, /** @type {string} */ text) => html`<div><b>${n}</b><span>${text}</span></div>`;
  const list = (/** @type {any[]} */ rows, /** @type {string} */ key, /** @type {{title: string, text: string}} */ empty) =>
    rows.length ? html`<ul class="wb-in-rows">${rows.map((i, n) => row(i, `${key}${n}`))}</ul>` : absence('none', empty);
  const read = x.state === 'ok' || x.state === 'none';
  return html`<div class="wb-in">
    <p class="wbm-tab-lede">${C().lede}</p>
    ${read ? readBar({ at: x.readAt, href: paths.networkIncidents() }) : absence(x.state)}
    <div class="wb-in-cohorts">
      <div class="wb-in-cohort"><p class="wb-in-k">${C().cohorts.service}</p><div class="wb-counts">${tile(x.active.length, C().tiles.active)}${tile(x.closed.length, C().tiles.closed)}</div></div>
      <div class="wb-in-cohort wb-in-cohort-rh"><p class="wb-in-k">${icon('rehearsal', 'wb-i-xs')}${C().cohorts.rehearsal}</p><div class="wb-counts">${tile(x.rehearsals.length, C().tiles.rehearsals)}</div></div>
    </div>
    ${sectionHead(C().active, C().activeAside)}
    ${read ? list(x.active, 'a', C().noActive) : absence(x.state)}
    ${sectionHead(C().closed, C().closedAside)}
    ${list(x.closed, 'c', C().noClosed)}
    ${sectionHead(C().rehearsals, C().rehearsalsAside)}
    ${list(x.rehearsals, 'r', C().noRehearsals)}
  </div>`;
}

/* ================================================================ 5 to 13, 17 · an incident */

/**
 * A record of the incident, through its view, under the frame's heading for its part.
 * @param {any} r a drawn record @param {string} id @param {string} [heading]
 */
function recordCard(r, id, heading) {
  const signal = r.part === 'signal' && r.id ? html`<a class="wb-in-go" href="${paths.networkSignal(r.id)}">${C().openSignal}${icon('chev-right', 'wb-i-xs')}</a>` : '';
  return html`<section class="wb-in-recd" aria-label="${heading ?? C().parts[r.part]}">
    <h3 class="wb-in-k">${icon(PART_ICON[r.part] ?? 'siren', 'wb-i-xs')}${heading ?? C().parts[r.part]}${signal}</h3>
    ${outcomeCard(r.model, { id })}
  </section>`;
}

/** The records a section draws, or its empty state (as data, 4.3). @param {any[]} records @param {string} key @param {{title: string, text: string}} empty @param {boolean} [two] */
const recordsOf = (records, key, empty, two) =>
  records.length ? html`<div class="${cx('wb-rp-recs', two && records.length > 1 && 'wb-rp-recs-2')}">${records.map((r, n) => recordCard(r, `inc-${key}-${n}`))}</div>` : absence('none', empty);

/** An act of 7.5 the section would offer, not declared yet. @param {{title: string, text: string}} w */
const undeclared = (w) => absence('not-declared', w);

/** One act the response plan permits (screen 7): delegated, offered, or not declared. @param {any} d @param {any} a @param {number} i @param {boolean} current */
function actItem(d, a, i, current) {
  const x = d.incident;
  const A = C().acts;
  const end = a.delegated
    ? html`<p class="wb-rp-note">${icon('delegated', 'wb-i-xs')}<span>${A.delegated}</span></p>`
    : a.action
      ? html`${post({ cls: 'wb-inline-form', action: paths.networkIncident(x.incidentId), intent: 'propose', token: d.token, fields: { act: a.actId, action: a.action }, body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('act', 'wb-i-sm')}${A.propose}</button>` })}<p class="wb-rp-hint">${A.proposeHint}</p>`
      : html`${stateMark('not-declared')}<p class="wb-rp-hint">${current ? A.notDeclared.text : A.notCurrent}</p>`;
  return html`<li class="wb-rp-act" aria-label="${a.label ?? a.actId}">
    <span class="wb-rp-act-n" aria-hidden="true">${i + 1}</span>
    <div class="wb-rp-act-main"><p class="wb-rp-act-kind">${icon(a.delegated ? 'delegated' : 'person-required', 'wb-i-xs')}${a.delegated ? A.delegatedKind : A.approval}</p><h3 class="wb-rp-act-t">${a.label ?? a.actId}</h3><p class="wb-rp-act-cap"><code>${a.capability}</code></p>
      ${a.delegated ? '' : html`<p class="wb-rp-act-rep">${icon('person-required', 'wb-i-xs')}${authorityOf(a.capability, a.planDigest)}</p>`}
      ${a.mayRepeat ? html`<p class="wb-rp-act-rep">${icon('loop', 'wb-i-xs')}<span><b>${A.mayRepeat}</b> ${a.mayRepeat}</span></p>` : ''}</div>
    <div class="wb-rp-act-end">${end}</div>
  </li>`;
}

/**
 * The incident's obligations by their request's run (6.7, RI11): the viewer's own request links to the review's Timing;
 * another person's is a row, never a link.
 * @param {any} x
 */
const obligationsOf = (x) => html`<section class="wb-in-recd" aria-label="${C().obligations}"><h3 class="wb-in-k">${icon('user', 'wb-i-xs')}${C().obligations}</h3>
  ${(x.obligations ?? []).length ? html`<ul class="wb-in-obls">${x.obligations.map((/** @type {any} */ o) => html`<li class="wb-in-obl">${o.review
    ? html`<a class="wb-in-go" href="${reviewHref(o.review.conversationId, o.review.turnId, 'timing')}">${icon('stopwatch', 'wb-i-xs')}${C().ownRequest}</a>`
    : html`<span class="wb-in-meta">${icon('lock', 'wb-i-xs')}${C().otherRequest}</span>`}${shortId(o.runId)}</li>`)}</ul>` : absence('none', C().obligationsNone)}
</section>`;

/** The viewer's own conversations started from this incident, where its acts ran (6.7, W6). @param {any} x */
const ranIn = (x) => html`<section class="wb-rp-sec" aria-label="${C().acts.ran}"><div class="wb-rp-h"><h2>${icon('chat', 'wb-i-sm')}<span>${C().acts.ran}</span></h2></div>
  ${(x.conversations ?? []).length ? html`<ul class="wb-in-obls">${x.conversations.map((/** @type {any} */ c) => html`<li class="wb-in-obl"><a class="wb-in-go" href="${paths.conversation(c.conversationId)}">${icon('chat', 'wb-i-xs')}${c.title}</a></li>`)}</ul>` : absence('none', C().acts.ranNone)}
</section>`;

/** The body of the selected section. @param {any} d */
function sectionBody(d) {
  const x = d.incident;
  const recs = x.records ?? [];
  const of = (/** @type {string[]} */ parts) => recs.filter((/** @type {any} */ r) => parts.includes(r.part));
  const lede = x.tab === 'overview' ? '' : html`<p class="wbm-tab-lede">${C().ledes[x.tab]}</p>`;
  switch (x.tab) {
    case 'overview':
      return html`<div class="wb-in-split">
        <div class="wb-in-main">${x.record ? recordCard(x.record, 'inc-record', C().record) : ''}</div>
        <aside class="wb-in-side" aria-label="${C().standing}"><h2 class="wb-in-k">${C().standing}</h2>
          ${obligationsOf(x)}
          ${recs.length ? recs.map((/** @type {any} */ r, /** @type {number} */ n) => recordCard(r, `inc-ov-${n}`)) : absence('none', C().empty.overview)}
        </aside>
      </div>`;
    case 'impact':
      return html`${lede}${recordsOf(recs, 'impact', C().empty.impact)}`;
    case 'response': {
      const acts = x.acts ?? [];
      const current = x.state === 'ok' || x.state === 'rehearsal';
      return html`${lede}
        <section class="wb-rp-sec" aria-label="${C().acts.head}">
          <div class="wb-rp-h"><h2>${icon('act', 'wb-i-sm')}<span>${C().acts.head}</span></h2></div>
          ${acts.length ? html`<ol class="wb-rp-acts">${acts.map((/** @type {any} */ a, /** @type {number} */ i) => actItem(d, a, i, current))}</ol>` : html`${absence('none', C().acts.none)}${undeclared(C().undeclared.handover)}`}
        </section>
        ${ranIn(x)}
        <section class="wb-rp-sec" aria-label="${C().sectionsLabel}">${recordsOf(recs, 'response', C().empty.response, true)}</section>`;
    }
    case 'communications':
      return html`${lede}${recordsOf(recs, 'comms', C().empty.communications, true)}${undeclared(C().undeclared.communications)}`;
    case 'recovery': {
      const col = (/** @type {string} */ ic, /** @type {{title: string, text: string}} */ w, /** @type {unknown} */ inner) => html`<section class="wb-in-col" aria-label="${w.title}"><header class="wb-in-colh">${icon(ic, 'wb-i-sm')}<div><h2>${w.title}</h2><p>${w.text}</p></div></header>${inner}</section>`;
      return html`${lede}<div class="wb-in-apart">
          ${col('recovery', C().columns.recovery, recordsOf(of(['act']), 'phys', C().empty.recovery))}
          ${col('restoration', C().columns.restoration, recordsOf(of(['restoration']), 'rest', C().empty.restoration))}
        </div>${obligationsOf(x)}${undeclared(C().undeclared.recovery)}`;
    }
    case 'learning':
      return html`${lede}${recordsOf(recs, 'learning', C().empty.learning)}${undeclared(C().undeclared.learning)}`;
    case 'data': {
      const answer = x.read ?? x.asRead ?? x.lastRead;
      const caption = x.asRead ? C().data.captionKept : x.lastRead ? C().data.captionLast : C().data.caption;
      return html`${lede}<section class="wb-in-data" aria-label="${caption}">
          <p class="wb-in-meta">${icon('file', 'wb-i-xs')}<span>${caption}</span></p>
          ${answer ? html`<p class="wb-data-digest">${icon('digest', 'wb-i-xs')}<span>${C().data.digest}</span><code title="${answer.digest}">${answer.digest}</code></p>` : ''}
          ${x.record ? dataPanel(x.record.model.data, true) : ''}
        </section>`;
    }
    default:
      return '';
  }
}

/** Whether the page follows the incident while open (RD7): a current read of an active incident. @param {any} x */
const following = (x) => Boolean(x.read && x.facts && x.facts.closed === false);

/** @param {any} d */
export function incidentBody(d) {
  const x = d.incident;
  const content = x.state === 'ok' || x.state === 'rehearsal' || x.state === 'as-read' || Boolean(x.lastRead);
  const here = paths.withQuery(paths.networkIncident(x.incidentId), { tab: x.tab });
  const tabs = /** @type {string[]} */ (Object.keys(C().sections)).map((key) => ({ key, label: C().sections[key], icon: SECTION_ICON[key], href: paths.withQuery(paths.networkIncident(x.incidentId), { tab: key }), selected: key === x.tab }));
  const follow = following(x);
  const head = html`<header class="wb-inc-head">
      <div class="wb-inc-id"><p class="wb-kicker">${icon('siren', 'wb-i-xs')}${C().incident} ${html`<code class="wb-kick-id" title="${x.incidentId}">${x.incidentId.length > 8 ? x.incidentId.slice(0, 8) : x.incidentId}</code>`}</p>
        <h1 class="wb-inc-title">${nameOf(x)}</h1>
        ${x.service ? html`<p class="wb-inc-svc">${icon('contract', 'wb-i-xs')}<span>${C().service}</span><a href="${serviceHref(x.service)}" title="${C().serviceLevels}"><b>${x.service}</b></a>${x.establishedAt ? html`<span class="wb-inc-dot" aria-hidden="true">·</span><span>${fillHtml(C().established, { time: time(x.establishedAt) })}</span>` : ''}${x.closedAt ? html`<span class="wb-inc-dot" aria-hidden="true">·</span><span>${fillHtml(C().closedOn, { time: time(x.closedAt) })}</span>` : ''}</p>` : ''}</div>
      ${x.asRead ? asRead(x.asRead) : ''}
    </header>`;
  const frame = content ? html`${facts(x.facts)}
      <details class="wb-inc-fold" open data-wb-incident-fold><summary class="wb-inc-fold-s">${icon('chev-down', 'wb-i-xs')}<span>${C().fold}</span>${x.owner?.state === 'none' ? html`<span class="wb-in-fault">${icon('alert', 'wb-i-xs')}<b>${C().ownerNone.title}</b></span>` : ''}</summary>
      <div class="wb-inc-grid">
        <section class="wb-inc-box" aria-label="${C().states}"><h2 class="wb-inc-h">${C().states}</h2>${statusOf(x.summary, 'inc-head')}</section>
        <section class="wb-inc-box" aria-label="${C().owner}"><h2 class="wb-inc-h">${C().owner}</h2>${ownerOf(x.owner, true)}</section>
      </div>
      <p class="wb-inc-note">${icon('info', 'wb-i-xs')}<span>${C().frameNote}</span></p></details>` : '';
  const status = x.read
    ? readBar({ at: x.read.at, href: here, following: follow })
    : x.asRead
      ? html`<div class="wb-in-read wb-in-read-kept" role="note"><span class="wb-in-read-t">${icon('archive', 'wb-i-xs')}<span>${C().kept}</span></span></div>`
      : x.lastRead
        ? html`${absence('unavailable')}<div class="wb-in-read" role="note"><span class="wb-in-read-t">${icon('eye', 'wb-i-xs')}<span>${fillHtml(C().lastRead, { time: time(x.lastRead.at) })}</span></span><a class="wb-btn wb-btn-ghost wb-btn-sm" href="${here}" title="${C().checkNowTitle}">${icon('refresh', 'wb-i-sm')}${C().checkNow}</a></div>`
        : absence(x.state);
  // RD7: an active incident read now, or last read while the read fails, is asked for its state while the page is open.
  const polled = (follow || Boolean(x.lastRead && x.facts?.closed === false));
  const poll = polled
    ? html` data-wb-incident-poll="${paths.networkIncidentState(x.incidentId)}" data-wb-incident-revision="${String((x.read ?? x.lastRead).revision)}" data-wb-incident-held="${x.read ? 'true' : 'false'}" data-wb-incident-seconds="${String(x.pollSeconds)}"`
    : '';
  return html`<div class="wb-inc-page" data-wb-incident${poll}>
    <div data-wb-incident-part="head">
      ${x.cohort === 'rehearsal' ? rehearsalBand() : ''}
      ${head}
      ${frame}
    </div>
    <div class="wb-inc-tabs">${sectionTabs(C().sectionsLabel, tabs)}</div>
    <div class="wb-inc-body" data-wb-incident-part="body"><div class="wb-in">
      ${status}
      ${x.truncated ? html`<p class="wb-in-note">${icon('info', 'wb-i-xs')}<span>${C().truncated}</span></p>` : ''}
      ${content ? sectionBody(d) : ''}
    </div></div>
  </div>`;
}

/** An incident's crumbs (6.7): OV3 network, then Incidents, then its title as answered. @param {any} d */
export function incidentTop(d) {
  const x = d.incident;
  return html`${crumb(paths.network(), 'network', ui.side.network)}${crumb(paths.networkIncidents(), 'siren', F().tabs.items.incidents)}${pageTitle('siren', nameOf(x))}`;
}

/* ================================================================ 6.7 · from anywhere */

/** The incident pill: the viewer's own last read of an active incident, with when (never a live probe). @param {any} d */
export function incidentPill(d) {
  const pill = d?.nav?.operations?.pill;
  if (!pill) return '';
  const unobserved = pill.facts.observed === false;
  return html`<a class="${cx('wb-inc-pill', unobserved && 'wb-inc-caution')}" href="${paths.networkIncident(pill.incidentId)}" title="${fill(C().pillTitle, { time: utcText(pill.at) })}${pill.title ? ` ${pill.title}` : ''}">${icon('siren', 'wb-i-xs')}<b>${C().pill}</b><span class="wb-sep" aria-hidden="true"></span><span class="wb-inc-st">${unobserved ? F().facts.unobserved : F().facts.active}</span><span class="wb-inc-read">${fillHtml(C().pillRead, { time: time(pill.at) })}</span></a>`;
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

/**
 * An act's turn about an incident (RD6): from the incident, by its short id; a link only for a viewer holding the
 * incident's role (about.linked).
 * @param {{incidentId: string, title?: string, linked?: true} | undefined} about
 */
export function aboutChip(about) {
  if (!about) return '';
  const inner = html`${icon('siren', 'wb-i-xs')}<span>${C().about}</span>${shortId(about.incidentId)}`;
  return about.linked ? html`<a class="wb-mchip" href="${paths.networkIncident(about.incidentId)}">${inner}</a>` : html`<span class="wb-mchip">${inner}</span>`;
}

/**
 * An incident act's approval card blocks (7.5, RI3), inside the action card's grid: on what, under which authority (FE2's
 * words: the accountable owner's decision, at the plan's digest when the act is its own flight), its expected effect and
 * what may repeat, each as the response plan answered it when the act was proposed (the turn's about.act). What runs and
 * as whom are the card's own blocks.
 * @param {any} about the view turn's about @param {string} capability the turn's action's capability
 */
export function aboutBlocks(about, capability) {
  const a = about?.act;
  if (!a) return '';
  const A = C().acts;
  const block = (/** @type {string} */ h, /** @type {string} */ ic, /** @type {unknown} */ body, /** @type {boolean} */ wide = false) =>
    html`<div class="${cx('wb-plan-block', wide && 'wb-span2')}"><p class="wb-plan-h">${h}</p><p class="wb-plan-row">${icon(ic, 'wb-i-sm')}${body}</p></div>`;
  const said = (/** @type {string | undefined} */ v) => (v ? html`<span>${v}</span>` : html`<span class="wb-muted">${A.notNamed}</span>`);
  return html`${block(A.on, 'workload', said(a.on))}${block(A.authority, 'delegated', authorityOf(capability, a.planDigest))}${block(A.effect, 'restoration', said(a.effect), true)}${block(A.mayRepeat, 'loop', said(a.mayRepeat), true)}`;
}

/**
 * A conversation started from an incident, in its top bar (6.7): a crumb back to it for a viewer holding its role.
 * @param {{incidentId: string, linked?: true} | undefined} incident
 */
export function startedFromCrumb(incident) {
  if (!incident) return '';
  const label = fill(C().startedFrom, { id: incident.incidentId.length > 8 ? incident.incidentId.slice(0, 8) : incident.incidentId });
  return incident.linked ? crumb(paths.networkIncident(incident.incidentId), 'siren', label) : html`<span class="wb-mchip">${icon('siren', 'wb-i-xs')}<span>${label}</span></span>`;
}
