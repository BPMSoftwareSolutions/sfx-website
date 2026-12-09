// @ts-check
/**
 * Workbench › Designs (/admin/workbench/designs; policy/designs): every design in the repository's designs folder, a tile each with its title,
 * its folder's name, what it's about, how it's served (its own server or its files, an icon with its tip), how it stands now and how many
 * pages it has. Each tile opens the design (workbench-design.js). The search is a GET form, so it all works without a script. Every word is
 * the page's copy (content/workbench-designs); every value is the view's data.
 *
 * ctx.data: contracts/workbench/designs-view.schema.json.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle } from '../workbench/shell.js';
import { emptyState } from '../workbench/lists.js';
import { icon } from '../workbench/icons.js';
import { fill } from '../workbench/copy.js';
import { designsCopy as C } from '../../content/workbench.js';

/** How a design is served, drawn as its icon. */
const KIND_ICON = /** @type {const} */ ({ server: 'plug', files: 'file' });
/** How its server stands, drawn as its icon. */
const STATE_ICON = /** @type {const} */ ({ idle: 'pause', starting: 'hourglass', serving: 'check-circle', failed: 'alert' });

/** @param {any} d a design of the list */
const tile = (d) => html`<li><a class="wb-des-tile" href="${d.href}" data-wb-des-name="${d.name}">
  <span class="wb-des-tile-head">
    <span class="wb-des-kind">${icon(KIND_ICON[/** @type {'server' | 'files'} */ (d.kind)], 'wb-i-sm')}<span class="wb-des-tip" role="tooltip"><b>${C.kinds[d.kind].word}</b><span>${C.kinds[d.kind].tip}</span></span></span>
    <span class="wb-des-state wb-des-${d.state}">${icon(STATE_ICON[/** @type {'idle' | 'starting' | 'serving' | 'failed'} */ (d.state)], 'wb-i-xs')}<span>${C.states[d.state]}</span></span>
  </span>
  <b class="wb-des-title">${d.title}</b>
  <code class="wb-des-name">${d.name}</code>
  ${d.about ? html`<span class="wb-des-about">${d.about}</span>` : ''}
  <span class="wb-des-pages">${fill(C.pages, { n: d.pages })}</span></a></li>`;

/** The designs that match, or why there are none. @param {any} L */
function results(L) {
  if (!L.available) return emptyState('layout', C.none, C.noneHint);
  if (!L.items.length) {
    return html`<div class="wb-des-empty"><b>${fill(C.empty, { query: L.query ?? '' })}</b><span>${C.emptyHint}</span>${L.clear ? html`<a class="wb-btn wb-btn-sm" href="${L.clear}">${C.clear}</a>` : ''}</div>`;
  }
  return html`<p class="wb-des-count">${fill(C.count, { shown: L.items.length, total: L.total })}</p>
    <ul class="wb-des-grid">${L.items.map(tile)}</ul>`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const L = /** @type {any} */ (ctx.data).designs;
  return workbenchPage(ctx, {
    title: C.title,
    where: { kind: 'designs' },
    top: pageTitle('layout', C.title),
    styles: ['/css/workbench-designs.css'],
    body: html`<div class="wb-des">
      <div class="wb-page-head"><div><h1>${C.title}</h1><p class="wb-lede">${C.about}</p></div></div>
      ${L.available ? html`<form class="wb-des-search" method="get" action="${L.href}" role="search">
        ${icon('search', 'wb-i-sm')}<input type="search" name="q" value="${L.query ?? ''}" maxlength="80" placeholder="${C.search}" aria-label="${C.search}" autocomplete="off" spellcheck="false">
      </form>` : ''}
      <div class="wb-des-results">${results(L)}</div>
    </div>`,
  });
}
