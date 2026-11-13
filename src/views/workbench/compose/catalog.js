// @ts-check
/**
 * The catalog panel (docs/capability-composer-plan.md CP3, CD14; screens 2 and 3; designs/capability-composer core.js
 * CC.catalogPanel), left of the canvas: search across the estate (a GET form: a plain filter over what the person's
 * catalog answered, by declared name, id or promise; finding by meaning is OV3's work), sections as the estate answers
 * them, rows with their declared name (or the id, with no declared name: X8), id, namespace, revision (the definition
 * digest, short), scenario count and whether the circuit is available, and Add, a form post (compose-place) that keeps
 * the search. Its states: idle (nothing asked yet), none found, unavailable (the read failed just now), a SideFX sign-in
 * needed, and SideFX sign-in off (6.4). Every word about a capability is data from the read (CC14).
 *
 * Folding the panel is a viewer's convenience kept in their browser (6.7): its two controls are rendered hidden, for
 * public/js/workbench-compose.js to show and wire (data-wb-fold, data-wb-unfold); without a script the panel stays open.
 * ctx.data.catalog: contracts/workbench/compose/catalog.schema.json catalog.
 */
import { html, cx } from '../../../lib/html.js';
import { workbenchPolicy } from '../../../policy/workbench.js';
import { fill, fillHtml } from '../copy.js';
import { time } from '../format.js';
import { icon } from '../icons.js';
import { post } from '../forms.js';
import { absence, atField, cc, paths } from './frame.js';

/** The panel's id: its fold controls name it. */
const PANEL_ID = 'wb-cc-cat';

/** A count as the panel writes it: 836, 1,204. @param {number} n */
const num = (n) => n.toLocaleString('en-US');

/** A definition digest as a row's revision: its first eight hex digits. @param {string} digest */
const revisionOf = (digest) => `${digest.slice('sha256:'.length, 'sha256:'.length + 8)}…`;

/**
 * The view state a search keeps besides itself: the viewpoint, the altitude and the outline form, when not the default.
 * @param {any} d ctx.data
 * @returns {Record<string, string>}
 */
const keptOf = (d) => ({
  ...(d.viewpoint && d.viewpoint !== 'capabilities' ? { viewpoint: d.viewpoint } : {}),
  ...(d.altitude && d.altitude !== 'assembly' ? { altitude: d.altitude } : {}),
  ...(d.outline ? { outline: '1' } : {}),
});

/**
 * The catalog panel.
 * @param {any} d ctx.data (token, composition, selection, viewpoint, altitude, outline, catalog)
 * @param {{sheet?: boolean, close?: string}} [o] sheet: the panel is the phone's open sheet; close: where its close link goes (a phone shows it on the sheet)
 */
export function catalogPanel(d, o = {}) {
  const c = d.catalog;
  const K = cc.catalog;
  const at = paths.composition(d.composition.id);
  const kept = keptOf(d);
  const asked = { ...(c.q ? { q: c.q } : {}), ...(c.section ? { section: c.section } : {}) };
  const off = c.state === 'needs-identity' || c.state === 'disabled';

  const sub = c.state === 'ok'
    ? c.results ? fill(K.count, { count: num(c.results.count), total: num(c.total) }) : fill(K.total, { total: num(c.total) })
    : c.state === 'unavailable' ? K.unavailableHead : c.state === 'disabled' ? K.disabled : K.signin;
  const head = html`<div class="wb-cc-ph"><span class="wb-cc-ph-ico">${icon('catalog', 'wb-i-sm')}</span><div class="wb-cc-ph-t"><h2>${cc.frame.regions.catalog}</h2><span>${sub}</span></div><button class="wb-icon-btn wb-sm" type="button" data-wb-fold="catalog" aria-controls="${PANEL_ID}" aria-label="${K.close}" title="${K.close}" hidden>${icon('x', 'wb-i-sm')}</button>${o.sheet && o.close ? html`<a class="wb-icon-btn wb-sm wb-only-phone" href="${o.close}" aria-label="${K.close}" title="${K.close}">${icon('x', 'wb-i-sm')}</a>` : ''}</div>`;

  const search = html`<form class="wb-cc-search" role="search" method="get" action="${at}"><label class="visually-hidden" for="wb-cc-q">${K.search}</label><span class="wb-field">${icon('search', 'wb-i-xs')}<input id="wb-cc-q" type="search" name="q" value="${c.q ?? ''}" placeholder="${K.placeholder}" maxlength="${workbenchPolicy.compose.searchMaxChars}" autocomplete="off"${off ? html` disabled` : ''}></span>${c.section ? html`<input type="hidden" name="section" value="${c.section}">` : ''}${Object.entries(kept).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}<button class="visually-hidden" type="submit"${off ? html` disabled` : ''}>${K.submit}</button></form>`;

  return html`<aside class="${cx('wb-cc-panel', 'wb-cc-cat', o.sheet && 'is-sheet')}" id="${PANEL_ID}" aria-label="${cc.frame.regions.catalog}">${head}
      <div class="wb-cc-pb">${search}${c.state === 'ok' ? read(d, c, at, kept, asked) : absent(c, at, kept, asked)}</div>
    </aside><button class="wb-cc-fold" type="button" data-wb-unfold="catalog" aria-controls="${PANEL_ID}" aria-label="${K.open}" title="${K.open}" hidden>${icon('catalog', 'wb-i-sm')}<span>${K.open}</span></button>`;
}

/**
 * The panel when the catalog was read: the sections, when it was read, and the rows the search found (or the idle
 * prompt, or none found).
 * @param {any} d @param {any} c @param {string} at @param {Record<string, string>} kept @param {Record<string, string>} asked
 */
function read(d, c, at, kept, asked) {
  const K = cc.catalog;
  /** @param {string | undefined} section */
  const sectionHref = (section) => paths.withQuery(at, { ...(c.q ? { q: c.q } : {}), ...(section ? { section } : {}), ...kept });
  const all = c.q ? c.sections.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + s.matches, 0) : c.total;
  const chip = (/** @type {string | undefined} */ section, /** @type {unknown} */ label, /** @type {number} */ count) =>
    html`<a class="${cx('wb-cc-sec', c.section === section && 'is-on')}" href="${sectionHref(section)}"${c.section === section ? html` aria-current="true"` : ''}>${label}<small>${num(count)}</small></a>`;
  const sections = html`<nav class="wb-cc-secs" aria-label="${K.sections}">${chip(undefined, K.all, all)}${c.sections.map((/** @type {any} */ s) => chip(s.namespaceId, html`<code>${s.namespaceId}</code>`, c.q ? s.matches : s.count))}</nav>`;
  const when = html`<p class="wb-cc-read">${icon('clock', 'wb-i-xs')}${fillHtml(K.read, { time: time(c.readAt) })}</p>`;

  if (!c.results) {
    return html`${sections}${when}<div class="wb-cc-idle">${icon('search', 'wb-i-lg')}<b>${fill(K.idle, { total: num(c.total) })}</b><span>${K.idleText}</span></div>`;
  }
  if (c.results.state === 'none') {
    const title = c.q ? fill(K.none, { query: c.q }) : fill(K.noneSection, { section: c.section });
    return html`${sections}${when}${absence({ icon: 'search', title, text: K.noneText })}`;
  }
  const shown = c.results.items.length;
  return html`${sections}${when}<ul class="wb-cat-list">${c.results.items.map((/** @type {any} */ r) => row(d, r, at, asked))}</ul>${shown < c.results.count ? html`<p class="wb-cc-hint">${icon('info', 'wb-i-xs')}${fill(K.more, { shown: num(shown), count: num(c.results.count) })}</p>` : ''}`;
}

/**
 * One catalog row with its Add (a form post that keeps the search; the server resolves the capability from the
 * person's own reads, CC3).
 * @param {any} d @param {any} r @param {string} at @param {Record<string, string>} asked
 */
function row(d, r, at, asked) {
  const K = cc.catalog;
  const named = r.name ?? r.capabilityId;
  const selected = d.selection?.card && r.onCanvas?.includes(d.selection.card);
  const add = post({
    cls: 'wb-cat-add',
    action: at,
    intent: 'compose-place',
    token: d.token,
    fields: { capability: r.capabilityId, namespace: r.namespaceId, ...asked },
    body: html`${atField(d.composition)}<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit" aria-label="${fill(K.addTo, { name: named })}">${icon('plus', 'wb-i-xs')}${K.add}</button>`,
  });
  const scenarios = r.scenarioCount === undefined ? '' : html`<span>${r.scenarioCount === 1 ? K.scenarioOne : fill(K.scenarios, { count: num(r.scenarioCount) })}</span>`;
  const circuit = r.circuitAvailable === undefined ? '' : r.circuitAvailable
    ? html`<span>${icon('stages', 'wb-i-xs')}${K.circuit}</span>`
    : html`<span class="wb-cat-off">${icon('stages', 'wb-i-xs')}${K.circuitNo}</span>`;
  const revision = r.definitionDigest
    ? html`<span title="${r.definitionDigest}">${icon('revision', 'wb-i-xs')}<code>${revisionOf(r.definitionDigest)}</code></span>`
    : html`<span class="wb-cat-off">${icon('revision', 'wb-i-xs')}${K.noRevision}</span>`;
  return html`<li class="${cx('wb-cat-row', r.onCanvas && 'is-placed', selected && 'is-hi')}" data-wb-row="${r.capabilityId}">
        <span class="wb-cat-grip" aria-hidden="true">${icon('grip', 'wb-i-xs')}</span>
        <div class="wb-cat-head"><b class="${cx('wb-cat-name', !r.name && 'is-id')}">${named}</b>${r.name ? '' : html`<span class="wb-cat-noname">${K.noName}</span>`}</div>
        ${add}
        <div class="wb-cat-body">${r.name ? html`<code class="wb-cat-id">${r.capabilityId}</code>` : ''}${r.promise ? html`<p class="wb-cat-promise">${r.promise}</p>` : ''}
          <div class="wb-cat-facts"><span><code>${r.namespaceId}</code></span>${revision}${scenarios}${circuit}</div>
          ${r.onCanvas ? html`<p class="wb-cat-on">${icon('card', 'wb-i-xs')}${fill(K.onCanvas, { cards: r.onCanvas.join(', ') })}</p>` : ''}
        </div>
      </li>`;
}

/**
 * The panel when the catalog was not read: unavailable just now, a SideFX sign-in needed, or sign-in off.
 * @param {any} c @param {string} at @param {Record<string, string>} kept @param {Record<string, string>} asked
 */
function absent(c, at, kept, asked) {
  const K = cc.catalog;
  if (c.state === 'unavailable') {
    const again = html`<a class="wb-btn wb-btn-ghost wb-btn-sm" href="${paths.withQuery(at, { ...asked, ...kept })}">${icon('refresh', 'wb-i-sm')}${K.retry}</a>`;
    return absence({ icon: 'signal-off', title: K.unavailable, text: K.unavailableText, tone: 'warn', act: again });
  }
  return c.state === 'disabled'
    ? absence({ icon: 'signal-off', title: K.disabled, text: K.disabledText, tone: 'warn' })
    : absence({ icon: 'key', title: K.signin, text: K.signinText, tone: 'warn' });
}
