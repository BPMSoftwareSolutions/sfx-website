// @ts-check
/**
 * The incident operations' frame (docs/incident-operations-plan.md 3.4, 6.4, 6.5, 6.7; the foundation's): what every
 * operations page draws the same way, above any record's view, so no view can restyle it.
 *
 *   operationsPage(ctx, {page, body, top?, title?})  a network page: the shell, the network's head and tab bar, the body;
 *                                                    the operations script loaded (public/js/workbench-operations.js)
 *   absence(state, o?)                               a block's 6.4 state as a note: never a blank, never a positive tone
 *   stateMark(state)                                 the same state as a small inline mark
 *   facts(f)                                         the three facts of 3.4, each from a member that is not a code
 *   asRead(a)                                        whose read a kept thing is and when (and "you" for the viewer's own)
 *   queryNote(query, text)                           a surface's query act while it is not declared (U19 to U21): said, never offered
 *   sectionTabs(label, items)                        a tab bar: an ARIA tablist of plain links (6.7), each a Tab stop until the script moves it
 *   cohortMark(cohort), rehearsalBand(), kindMark(kind)
 *
 * Words: src/content/workbench-operations.json frame (opsCopy). Classes: public/css/workbench-operations.css.
 */
import { html, cx, raw } from '../../lib/html.js';
import { operationsCopy } from '../../content/workbench.js';
import { workbenchPage, pageTitle } from './shell.js';
import { networkHead, networkTabs } from './network-tabs.js';
import { pageCopy, ui, fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { time, shortDigest } from './format.js';

/** The incident operations' words (contracts/content/workbench-operations.schema.json). @type {any} */
export const opsCopy = operationsCopy;
const F = opsCopy.frame;

/** Each 6.4 state's icon. @type {Record<string, string>} */
const STATE_ICON = {
  ok: 'eye', 'as-read': 'eye', partial: 'gap', 'not-declared': 'gap', 'not-published': 'eye-off', unobserved: 'signal-off', none: 'list',
  unavailable: 'alert', uncertain: 'uncertain', refused: 'refused', rehearsal: 'rehearsal', 'needs-identity': 'lock', disabled: 'lock',
};

/**
 * A network page of the incident operations: the shell, the network's head and its tab bar (ctx.data.tabs), the body.
 * @param {import('../layout.js').PageContext} ctx
 * One h1 per page: a page whose body draws its own heading (an incident, a signal, a rehearsal: ownHeading) gets the
 * network's tab bar without the network's head, whose title its crumbs already name.
 * @param {{page: string, body: unknown, top?: unknown, title?: string, ownHeading?: boolean}} p page: its key in content/workbench pages
 */
export function operationsPage(ctx, p) {
  const d = /** @type {any} */ (ctx.data);
  return workbenchPage(ctx, {
    title: `${p.title ?? pageCopy[p.page].title} · ${ui.side.network} · ${ui.brand}`,
    where: { kind: 'network' },
    styles: ['/css/workbench-machinery.css'],
    scripts: ['/js/workbench-operations.js'],
    top: p.top ?? pageTitle('network', ui.side.network),
    body: html`<div class="wb-page">${p.ownHeading ? networkTabs(d.tabs) : networkHead(d)}${p.body}</div>`,
  });
}

/**
 * A block's 6.4 state as a note, with the frame's words unless the region gives its own.
 * @param {string} state @param {{title?: string, text?: string, since?: string}} [o]
 */
export function absence(state, o = {}) {
  const s = F.states[state] ?? F.states.none;
  const since = state === 'unobserved' ? html` <span class="wb-abs-since">${o.since ? fillHtml(F.facts.since, { time: time(o.since) }) : F.facts.sinceUnknown}</span>` : '';
  return html`<div class="${cx('wb-abs', `wb-abs-${state}`)}" role="note"><span class="wb-abs-ico">${icon(STATE_ICON[state] ?? 'info', 'wb-i-sm')}</span><div class="wb-abs-body"><p class="wb-abs-t"><b>${o.title ?? s.title}</b>${since}</p><p class="wb-abs-x">${o.text ?? s.text}</p></div></div>`;
}

/** A 6.4 state as a small inline mark. @param {string} state */
export const stateMark = (state) => html`<span class="${cx('wb-smk', `wb-smk-${state}`)}">${icon(STATE_ICON[state] ?? 'info', 'wb-i-xs')}${(F.states[state] ?? F.states.none).title}</span>`;

/**
 * The three facts the frame draws itself (3.4, 6.5): observed (and since when), active or closed, restoration verified.
 * Each only when its member is present; only a verified restoration is positive, and unobserved is a caution.
 * @param {{observed?: boolean, since?: string, closed?: boolean, restorationVerified?: boolean} | undefined} f
 */
export function facts(f) {
  if (!f) return '';
  const fact = (/** @type {string} */ look, /** @type {string} */ ic, /** @type {string} */ word, /** @type {unknown} */ extra = '') =>
    html`<span class="${cx('wb-tri-fact', `wb-tri-fact-${look}`)}" title="${F.facts.drawnBy}">${icon(ic, 'wb-i-xs')}${word}${extra}</span>`;
  return html`<div class="wb-triple wb-triple-compact" role="group" aria-label="${F.facts.label}">
    ${typeof f.observed === 'boolean' ? fact(f.observed ? 'neu' : 'cau', f.observed ? 'eye' : 'eye-off', f.observed ? F.facts.observed : F.facts.unobserved, f.observed ? '' : html` <span class="wb-tri-at">${f.since ? fillHtml(F.facts.since, { time: time(f.since) }) : F.facts.sinceUnknown}</span>`) : ''}
    ${typeof f.closed === 'boolean' ? fact('neu', f.closed ? 'archive' : 'siren', f.closed ? F.facts.closed : F.facts.active) : ''}
    ${typeof f.restorationVerified === 'boolean' ? fact(f.restorationVerified ? 'pos' : 'neu', f.restorationVerified ? 'verified' : 'uncertain', f.restorationVerified ? F.facts.verified : F.facts.unverified) : ''}
  </div>`;
}

/**
 * Whose read a kept thing is, when, and the answer's digest (6.4 As read).
 * @param {{capturedBy: {name: string}, readAt: string, digest: string, own?: true} | undefined} a
 */
export function asRead(a) {
  if (!a) return '';
  return html`<p class="wb-asread">${icon('eye', 'wb-i-xs')}<span>${fillHtml(F.asRead, { name: a.own ? F.you : a.capturedBy.name, time: time(a.readAt) })}</span><code title="${a.digest}">${shortDigest(a.digest)}</code></p>`;
}

/**
 * A surface's query act (workbench/query-capture query): while no declared action keeps the surface, the region's words
 * say so with its request (U19, U20, U21) and nothing is offered (X8). A fresh answer is a new approved run, never a read
 * on viewing.
 * @param {{state: string} | undefined} query @param {string} text the region's words
 */
export const queryNote = (query, text) => (query && query.state === 'not-declared' ? html`<p class="wbm-hint wbm-hint-row">${icon('gap', 'wb-i-xs')}<span>${text}</span></p>` : '');

/**
 * A tab bar of the incident operations: an ARIA tablist of plain links (6.7). Without the script each tab is a link and
 * a Tab stop; with it, the bar is one Tab stop (a roving tabindex) and the arrow keys, Home and End move between its
 * tabs (public/js/workbench-operations.js frame). The page's own tab bar of links, never site.js's in-page tab sets.
 * @param {string} label @param {{href: string, label: string, selected: boolean, icon?: string}[]} items
 */
export function sectionTabs(label, items) {
  return html`<div class="wbm-tabs" role="tablist" aria-label="${label}" data-wb-ops-tabs>${items.map((t) => html`<a class="wbm-tab" role="tab" href="${t.href}" aria-selected="${t.selected ? 'true' : 'false'}"${t.selected ? raw(' aria-current="page"') : ''}>${t.icon ? icon(t.icon, 'wb-i-sm') : ''}<span>${t.label}</span></a>`)}</div>`;
}

/** A record's cohort, said everywhere it is a rehearsal's (RD12). @param {'service'|'rehearsal' | undefined} cohort */
export const cohortMark = (cohort) => (cohort === 'rehearsal' ? stateMark('rehearsal') : '');

/** The band on every screen of a rehearsal's records (RD12). */
export const rehearsalBand = () => html`<div class="wb-rh-band" role="note">${icon('rehearsal', 'wb-i-sm')}<b>${F.cohorts.rehearsal}</b><span>${F.rehearsalBand}</span></div>`;

/** A signal's kind: a distinct shape and its word, never a tone (6.8). @param {'service'|'physical'|'provider'} kind */
export const kindMark = (kind) => html`<span class="${cx('wb-km', `wb-km-${kind}`)}"><i aria-hidden="true"></i>${F.kinds[kind]}</span>`;

/** A short digest, for a row. @param {string} digest */
export const digestCode = (digest) => html`<code title="${digest}">${shortDigest(digest)}</code>`;
