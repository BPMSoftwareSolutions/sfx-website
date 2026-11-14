// @ts-check
/**
 * Signals (docs/incident-operations-plan.md 6.3 screens 2 and 3; SL4, RI1, RI5, RI13): the health track's views, and
 * the helpers its other views share.
 *
 *   signalsSection(s, ids)  the Service levels tab's Signals section: how signals reach the estate (each channel's record
 *                           through its view, RD11), then each signal of the service, newest first, as a row: its kind as a
 *                           shape (never a tone), its source and the source's identity, when it was first observed, its
 *                           notifications counted (never multiplied, RI13), what it was taken as (its record view's status,
 *                           V7) and the incident it is part of. Unobserved is said with since when, never drawn as an empty
 *                           list (RI5).
 *   signalBody(d)           one signal's page: its head, its repeats counted, its record as drawn (the source's payload is
 *                           the view's verbatim block), the signals it was correlated with side by side (an identity that
 *                           does not resolve is said, X8), the condition it was classified into, and what else was observed
 *                           (a provider-reported event "may affect", 3.3).
 *   Shared: section, recordCard, conditionStrip, readLine, lastReadWrap, counted.
 *
 * Every word about a signal, a condition or a state is its record's, through its view; the frame draws kinds, identities,
 * times, counts, links and the three facts (RI12). Words: src/content/workbench-operations.json health.
 */
import { html, cx } from '../../lib/html.js';
import { paths } from './menus.js';
import { fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';
import { outcomeCard } from './outcome/index.js';
import { displayValue } from './outcome/format.js';
import { absence, facts, kindMark, opsCopy, stateMark } from './operations-frame.js';
import { crumb, pageTitle } from './shell.js';

const C = () => opsCopy.health;

/** A count in words: the copy's one, else its many with {count}. @param {number} n @param {string} one @param {string} many */
export const counted = (n, one, many) => (n === 1 ? one : fill(many, { count: n.toLocaleString('en-US') }));

/**
 * A titled section of a health page.
 * @param {string} title @param {unknown} body @param {{aside?: unknown, id?: string, cls?: string}} [o]
 */
export const section = (title, body, o = {}) =>
  html`<section class="${cx('wb-hl-sec', o.cls)}"${o.id ? html` id="${o.id}"` : ''} aria-label="${title}"><div class="wb-section-h wbm-wrap"><h2>${title}</h2>${o.aside ? html`<span class="wb-muted">${o.aside}</span>` : ''}</div>${body}</section>`;

/** Unique ids for the outcome cards of one page (their View and Data tabs are radio groups). */
export function cardIds(prefix = 'hl') {
  let n = 0;
  return () => `${prefix}-rec-${++n}`;
}

/**
 * A record as drawn through its view or generically, with its Data tab (RD5), under a frame title. A record past the
 * workbench's bound is said, never drawn partly (X4).
 * @param {any} model @param {() => string} nextId @param {{title?: string, compact?: boolean, digest?: string}} [o]
 */
export function recordCard(model, nextId, o = {}) {
  return html`<div class="${cx('wb-rec', o.compact && 'wb-rec-compact')}">
    ${o.title ? html`<p class="wb-rec-title">${o.title}</p>` : ''}
    ${model ? outcomeCard(model, { id: nextId() }) : html`<p class="wb-blk-none">${icon('gap', 'wb-i-sm')}<span>${C().recordTooLarge}</span>${o.digest ? html`<code title="${o.digest}">${shortDigest(o.digest)}</code>` : ''}</p>`}
  </div>`;
}

/** The page's read, as the frame says it: when it was read, with the viewer's own session. @param {any} read */
export const readLine = (read) =>
  read && read.state === 'ok' && read.at ? html`<p class="wb-asread">${icon('eye', 'wb-i-xs')}<span>${fillHtml(C().readAt, { time: time(read.at) })}</span></p>` : '';

/**
 * A page whose read failed (6.4 Unavailable): the absence, then what this person last read, said to be the last read and
 * when, never as current; or the read's state alone.
 * @param {any} read @param {() => unknown} body
 */
export function lastReadWrap(read, body) {
  if (!read || read.state !== 'unavailable') return body();
  if (!read.lastReadAt) return absence('unavailable');
  return html`${absence('unavailable')}
    <div class="wb-hl-lastread" aria-label="${C().lastReadLabel}">
      <p class="wb-hl-lastread-h">${stateMark('unavailable')}<span>${fillHtml(C().lastRead, { time: time(read.lastReadAt) })}</span></p>
      ${body()}
    </div>`;
}

/**
 * The service's condition as the frame draws it (3.4): its observed fact from the read's own member, the label and tone
 * its record's view gives (never the frame's), and the kinds of the signals it rests on.
 * @param {any} c the condition block @param {{service?: string, signalsHref?: string}} [o]
 */
export function conditionStrip(c, o = {}) {
  const H = C();
  const rests = c.restsOn ?? [];
  const status = c.model && c.model.kind === 'view' && c.model.status ? displayValue(c.model.status) : '';
  return html`<div class="wb-hl-cond">
    <div class="wb-hl-cond-a"><span class="wb-hl-k">${icon('gauge', 'wb-i-xs')}${H.condition}</span>
      <div class="wb-hl-cond-v">${facts(c.facts)}${status}</div>
      ${c.state === 'none' ? html`<p class="wb-hl-cond-by">${H.noCondition}</p>` : ''}</div>
    <div class="wb-hl-cond-b"><span class="wb-hl-k">${icon('signal', 'wb-i-xs')}${H.restsOn}</span>
      <p class="wb-hl-cond-sigs">${rests.map((/** @type {any} */ x) => kindMark(x.kind))}<span class="wb-muted">${counted(rests.length, H.signalsOne, H.signalsMany)}</span></p>
      ${o.signalsHref ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${o.signalsHref}">${H.toSignals}${icon('arrow-right', 'wb-i-xs')}</a>` : ''}</div>
  </div>`;
}

/** "3 notifications, one signal" (RI13). @param {number} n */
const repeats = (n) => (n > 1 ? fill(C().repeatsMany, { count: n.toLocaleString('en-US') }) : C().repeatsOne);

/** One signal as a row, a link to its page. @param {any} g */
function signalRow(g) {
  const H = C();
  return html`<li><a class="wb-rowcard wb-hl-sigrow" href="${paths.networkSignal(g.signalId)}">
    <span class="wb-rowcard-ico">${icon('signal', 'wb-i-sm')}</span>
    <span class="wb-rowcard-t">${kindMark(g.kind)}<span class="wb-hl-src">${fillHtml(H.from, { source: html`<code>${g.source}</code>` })}</span>${g.cohort === 'rehearsal' ? stateMark('rehearsal') : ''}</span>
    <span class="wb-rowcard-m"><span>${fillHtml(H.firstObserved, { time: time(g.observedAt) })}</span><span class="wb-hl-rep">${icon('loop', 'wb-i-xs')}${repeats(g.notifications)}</span><span class="wb-hl-sid" title="${g.sourceIdentity}">${H.sourceIdentity} <code>${g.sourceIdentity}</code></span></span>
    <span class="wb-rowcard-end">${g.status ? displayValue(g.status) : ''}${g.incidentId ? html`<span class="wb-hl-incid" title="${H.partOfIncident}">${icon('siren', 'wb-i-xs')}<code>${g.incidentId.slice(0, 8)}</code></span>` : ''}${icon('chev-right', 'wb-i-sm wb-hl-chev')}</span>
  </a></li>`;
}

/**
 * The Service levels tab's Signals section (screen 2).
 * @param {any} s the health part's serviceLevels @param {() => string} nextId
 */
export function signalsSection(s, nextId) {
  const H = C();
  const g = s.signals;
  const ch = g.channels;
  const channels = ch.state === 'ok'
    ? html`<div class="wb-grid-2 wb-hl-chans">${(ch.items ?? []).map((/** @type {any} */ x) => recordCard(x.model, nextId, { compact: true }))}</div>
      <p class="wbm-hint wbm-hint-row">${icon('signal-off', 'wb-i-xs')}<span>${H.channelsHint}</span></p>`
    : ch.state === 'none' ? html`<p class="wb-empty">${H.noChannels}</p>` : absence(ch.state);
  const list = g.state === 'ok' && g.items
    ? html`<ul class="wb-rowlist wb-hl-sigs">${g.items.map(signalRow)}</ul>${g.more ? html`<p class="wbm-hint">${fill(H.more, { count: g.more })}</p>` : ''}`
    : g.state === 'none' ? absence('none', { title: H.noSignalsTitle, text: H.noSignals })
      : g.state === 'unobserved' ? absence('unobserved', { since: g.since, title: H.unobservedTitle, text: H.unobservedText })
        : absence(g.state);
  return html`${section(H.channelsSection, channels, { aside: H.channelsAside })}
    ${section(H.signalsSection, list, { aside: g.items?.length ? fill(H.signalsAside, { count: g.items.length }) : '' })}`;
}

/**
 * One signal's top bar: the network, Service levels, the service's signals, this signal (6.7).
 * @param {any} d workbench/operations-view#/$defs/signal
 */
export function signalCrumbs(d) {
  const H = C();
  const x = d.signal;
  return html`${crumb(paths.network(), 'network', opsCopy.frame.crumbs.network)}${crumb(paths.networkServiceLevels(), 'target', H.serviceLevels)}${crumb(paths.withQuery(paths.networkServiceLevels(), { tab: 'signals', ...(x.service ? { service: x.service } : {}) }), 'signal', H.sections.signals)}${pageTitle('signal', fill(H.signalCrumb, { id: short(x.signalId) }))}`;
}

/** The kicker's short id. @param {string} id */
const short = (id) => (id.length > 8 ? id.slice(0, 8) : id);

/**
 * One signal's page body (screen 3).
 * @param {any} d workbench/operations-view#/$defs/signal
 */
export function signalBody(d) {
  const H = C();
  const x = d.signal;
  const nextId = cardIds('sig');
  if (!x.signal) {
    return html`<section class="wb-hl-sigpage" aria-label="${H.signal}">
      <p class="wb-kicker">${icon('signal', 'wb-i-xs')}${H.signal} <code class="wb-kick-id" title="${x.signalId}">${short(x.signalId)}</code></p>
      ${x.state === 'unavailable' && x.read ? lastReadWrap(x.read, () => '') : absence(x.state, x.state === 'not-published' ? { title: H.notPublishedTitle, text: H.notPublishedText } : {})}
    </section>`;
  }
  const g = x.signal;
  const n = g.notifications;
  const head = html`<header class="wb-hl-sighead">
    <p class="wb-kicker">${icon('signal', 'wb-i-xs')}${H.signal} <code class="wb-kick-id" title="${g.signalId}">${short(g.signalId)}</code>${g.cohort === 'rehearsal' ? stateMark('rehearsal') : ''}</p>
    <h1 class="wb-hl-sigtitle">${fillHtml(H.signalTitle, { kind: opsCopy.frame.kinds[g.kind], source: html`<code>${g.source}</code>` })}</h1>
    <div class="wb-hl-sigfacts">${kindMark(g.kind)}${g.status ? displayValue(g.status) : ''}<span class="wb-rc">${icon('clock', 'wb-i-xs')}${fillHtml(H.firstObserved, { time: time(g.observedAt) })}</span>${g.digest ? html`<span class="wb-rc">${icon('digest', 'wb-i-xs')}${H.payload} <code title="${g.digest}">${shortDigest(g.digest)}</code></span>` : ''}<span class="wb-rc" title="${g.sourceIdentity}">${icon('plug', 'wb-i-xs')}${H.sourceIdentity} <code>${g.sourceIdentity}</code></span>${g.incidentId ? html`<a class="wb-rc" href="${paths.networkIncident(g.incidentId)}">${icon('siren', 'wb-i-xs')}${H.partOfIncident} <code>${short(g.incidentId)}</code></a>` : ''}</div>
    ${facts(x.facts)}
    ${readLine(x.read)}
  </header>`;
  const reps = html`<div class="wb-hl-reps"><b>${n.toLocaleString('en-US')}</b><div><p><strong>${n > 1 ? H.repeatsHeadMany : H.repeatsHeadOne}</strong></p><p>${n > 1 && g.lastNotifiedAt ? fillHtml(H.repeatsText, { first: time(g.observedAt), last: time(g.lastNotifiedAt) }) : fillHtml(H.repeatsAt, { time: time(g.observedAt) })}</p></div></div>`;
  const pair = x.pair ?? [];
  const pairHtml = pair.length
    ? html`<div class="wb-hl-why">${icon('relations', 'wb-i-sm')}<div><b>${H.pairWhy}</b><p>${H.pairWhyText}</p></div></div>
      <div class="wb-grid-2 wb-hl-pair">
        <div class="wb-hl-paircol"><p class="wb-hl-this">${icon('pin', 'wb-i-xs')}${H.thisSignal}</p>${recordCard(g.model, nextId, { digest: g.digest })}</div>
        ${pair.map((/** @type {any} */ p) => p.signal
          ? html`<div class="wb-hl-paircol"><p class="wb-hl-this">${kindMark(p.signal.kind)}<a class="wb-hl-open" href="${paths.networkSignal(p.signalId)}">${H.openIt}${icon('arrow-right', 'wb-i-xs')}</a></p>${recordCard(p.signal.model, nextId, { digest: p.signal.digest })}</div>`
          : html`<div class="wb-hl-paircol"><p class="wb-hl-this">${icon('gap', 'wb-i-xs')}<code>${short(p.signalId)}</code></p>${absence('none', { title: H.unresolvedTitle, text: fill(H.unresolvedText, { id: p.signalId }) })}</div>`)}
      </div>`
    : recordCard(g.model, nextId, { digest: g.digest });
  const cl = x.classified;
  const classified = cl.state === 'ok'
    ? html`<div class="wb-hl-condrow"><div class="wb-hl-cond-v">${facts(x.facts)}${cl.model && cl.model.kind === 'view' && cl.model.status ? displayValue(cl.model.status) : ''}</div>${cl.incidentId ? html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.networkIncident(cl.incidentId)}">${icon('siren', 'wb-i-sm')}${H.itsIncident} <code>${short(cl.incidentId)}</code>${icon('arrow-right', 'wb-i-xs')}</a>` : ''}</div>${recordCard(cl.model, nextId, { compact: true, title: H.conditionRecord })}`
    : absence('none', { title: H.classifiedNone, text: H.classifiedNoneText });
  const also = x.also ?? [];
  const alsoHtml = also.map((/** @type {any} */ a) => html`<div class="wb-hl-also"><p class="wb-hl-also-h">${kindMark(a.kind)}<span>${fillHtml(H.from, { source: html`<code>${a.source}</code>` })}</span>${a.status ? displayValue(a.status) : ''}<a class="wb-hl-open" href="${paths.networkSignal(a.signalId)}">${H.openIt}${icon('arrow-right', 'wb-i-xs')}</a></p>
      <p class="wb-hl-also-x">${a.kind === 'provider' ? H.mayAffect : H.alsoText}</p>
      ${recordCard(a.model, nextId, { compact: true, digest: a.digest })}</div>`);
  const content = () => html`${head}
    ${section(H.repeatsSection, reps)}
    ${section(pair.length ? H.pairSection : H.asGivenSection, pairHtml, { aside: pair.length ? H.pairAside : '' })}
    ${section(H.classifiedSection, classified)}
    ${also.length ? section(H.alsoSection, alsoHtml, { aside: H.alsoAside }) : ''}`;
  // A failed read: this person's last read, inside the frame that says it is the last read and not current (6.4).
  return html`<section class="wb-hl-sigpage" aria-label="${H.signal}">
    ${x.state === 'unavailable' ? lastReadWrap(x.read, content) : content()}
    <p class="wbm-hint wbm-hint-row">${icon('lock', 'wb-i-xs')}<span>${H.signalHint}</span></p>
  </section>`;
}
