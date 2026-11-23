// @ts-check
/**
 * The logo library (/admin/workbench/library/logos; the approved design, designs/marks): a tab per set with its count, the search, a chip per
 * category, the logos that match a page at a time, and the open logo's detail beside them, with its reference to copy, what it stands for, what
 * it was made from, its terms, its files and how it stands on a light ground and on a dark one. Every tab, chip, page and detail is a link and
 * the search a GET form, so it all works without a script; public/js/workbench-library.js (contracts/ui/workbench-library-hooks.json) makes the
 * search live, `/` focus it, Copy copy a reference and Show more add the next page in place. Every word is the library's copy
 * (content/workbench-library); every value is the view's data.
 *
 * ctx.data: contracts/workbench/library-logos-view.schema.json.
 */
import { html } from '../../lib/html.js';
import { workbenchPage, pageTitle, crumb, paths } from '../workbench/shell.js';
import { emptyState } from '../workbench/lists.js';
import { icon } from '../workbench/icons.js';
import { fill } from '../workbench/copy.js';
import { libraryCopy as C } from '../../content/workbench.js';
import { ALL_SETS } from '../../lib/marks.js';

/** A count as people read it: 1,985. @param {number} n */
const number = (n) => n.toLocaleString('en-US');
/** A tile's own size, so the grid holds its place while each loads. */
const TILE = 512;

/** @param {any} m a tile of the page */
const tile = (m) => html`<li><a class="wb-lib-tile" href="${m.href}" data-wb-lib-reference="${m.reference}"${m.open ? html` aria-current="true"` : ''}>
  <span class="wb-lib-plate"><img src="${m.tile}" alt="${m.title}" width="${TILE}" height="${TILE}" loading="lazy" decoding="async"></span>
  <span class="wb-lib-name">${m.title}</span></a></li>`;

/** The logos that match, or why there are none: what the search swaps in place. @param {any} L */
export function results(L) {
  if (!L.sets.length) return emptyState('product-mark', C.none, C.noneHint);
  if (!L.marks.length) {
    return html`<div class="wb-lib-empty"><b>${L.query ? fill(C.empty, { query: L.query }) : C.emptyCategory}</b><span>${C.emptyHint}</span>${L.clear ? html`<a class="wb-btn wb-btn-sm" href="${L.clear}">${C.clear}</a>` : ''}</div>`;
  }
  return html`<p class="wb-lib-count" data-wb-lib-count>${fill(C.count, { shown: number(L.page.shown), total: number(L.page.total) })}</p>
    <ul class="wb-lib-grid" data-wb-lib-grid>${L.marks.map(tile)}</ul>
    ${L.page.more ? html`<a class="wb-btn wb-lib-more" href="${L.page.more}" data-wb-lib-more>${C.more}</a>` : ''}`;
}

/** The open logo's detail. @param {any} m */
function detail(m) {
  const D = C.detail;
  const dark = m.white
    ? html`<img src="${m.white}" alt="${fill(D.onDarkWhiteAlt, { title: m.title })}" width="${TILE}" height="${TILE}">`
    : html`<span class="wb-lib-onplate"><img src="${m.tile}" alt="${fill(D.onDarkPlateAlt, { title: m.title })}" width="${TILE}" height="${TILE}"></span>`;
  return html`<aside class="wb-lib-detail" aria-labelledby="wb-lib-detail-title">
    <div class="wb-lib-detail-head"><h2 id="wb-lib-detail-title">${m.title}</h2><a class="wb-icon-btn wb-sm" href="${m.close}" aria-label="${D.close}" title="${D.close}" data-wb-lib-close>${icon('x', 'wb-i-sm')}</a></div>
    ${m.category ? html`<span class="wb-lib-cat">${m.category}</span>` : ''}
    <div class="wb-lib-previews">
      <div class="wb-lib-ground wb-lib-light"><img src="${m.tile}" alt="${fill(D.onLight, { title: m.title })}" width="${TILE}" height="${TILE}"></div>
      <div class="wb-lib-ground wb-lib-dark">${dark}</div>
    </div>
    <dl class="wb-lib-fields">
      <div><dt>${D.onDark}</dt><dd>${m.white ? D.onDarkWhite : D.onDarkPlate}</dd></div>
      <div><dt>${D.reference}</dt><dd class="wb-lib-ref" data-wb-lib-reference="${m.reference}"><code>${m.reference}</code><button class="wb-btn wb-btn-sm" type="button" data-wb-lib-copy data-wb-lib-copied="${D.copied}" hidden>${icon('copy', 'wb-i-xs')}<span>${D.copy}</span></button></dd></div>
      <div><dt>${D.standsFor}</dt><dd>${m.standsFor.join(', ')}</dd></div>
      <div><dt>${D.source}</dt><dd>${D.kinds[m.kind]}${m.url ? html`<a class="wb-lib-link" href="${m.url}" rel="noopener noreferrer" target="_blank">${m.url}</a>` : ''}</dd></div>
      <div><dt>${D.terms}</dt><dd>${m.terms}${m.page ? html` <a class="wb-lib-link" href="${m.page}" rel="noopener noreferrer" target="_blank">${new URL(m.page).hostname}</a>` : ''}</dd></div>
      <div><dt>${D.files}</dt><dd class="wb-lib-files">${m.files.map((/** @type {any} */ f) => html`<a class="wb-btn wb-btn-sm" href="${f.href}" download>${icon('download', 'wb-i-xs')}<span>${D.fileKinds[f.kind]}</span></a>`)}</dd></div>
    </dl>
  </aside>`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const L = /** @type {any} */ (ctx.data).library;
  const kept = (/** @type {string} */ name, /** @type {string | undefined} */ value) => (value ? html`<input type="hidden" name="${name}" value="${value}">` : '');
  return workbenchPage(ctx, {
    title: `${C.title} · ${C.crumb}`,
    where: { kind: 'library' },
    top: html`${crumb(paths.libraryLogos(), 'catalog', C.crumb)}${pageTitle('product-mark', C.title)}`,
    styles: ['/css/workbench-library.css'],
    scripts: ['/js/workbench-library.js'],
    body: html`<div class="${L.selected ? 'wb-lib wb-lib-open' : 'wb-lib'}">
      <div class="wb-lib-main">
        <div class="wb-page-head"><div><h1>${C.title}</h1><p class="wb-lede">${C.about}</p></div></div>
        ${L.sets.length ? html`<div class="wb-lib-bar">
          <nav class="wb-lib-tabs" aria-label="${C.setsLabel}">${L.sets.map((/** @type {any} */ s) => html`<a class="wb-lib-tab" href="${s.href}"${s.id === L.set ? html` aria-current="page"` : ''}>${s.title}<b>${number(s.count)}</b></a>`)}${L.set === ALL_SETS ? html`<span class="wb-lib-tab" aria-current="page">${C.allSets}</span>` : ''}</nav>
          <form class="wb-lib-search" method="get" action="${L.href}" role="search" data-wb-lib-search>
            ${kept('set', L.set === L.sets[0].id ? undefined : L.set)}${kept('cat', L.category)}
            ${icon('search', 'wb-i-sm')}<input type="search" id="wb-lib-q" name="q" value="${L.query ?? ''}" maxlength="80" placeholder="${C.search}" aria-label="${C.search}" autocomplete="off" spellcheck="false"><kbd aria-hidden="true">${C.searchHint}</kbd>
          </form>
        </div>` : ''}
        ${L.categories.length ? html`<nav class="wb-lib-chips" aria-label="${C.categoriesLabel}">
          <a class="wb-lib-chip" href="${L.all}"${L.category ? '' : html` aria-current="true"`}>${C.all}</a>
          ${L.categories.map((/** @type {any} */ c) => html`<a class="wb-lib-chip" href="${c.href}"${c.label === L.category ? html` aria-current="true"` : ''}>${c.label}<b>${number(c.count)}</b></a>`)}
        </nav>` : ''}
        <div class="wb-lib-results" id="wb-lib-results" aria-live="polite">${results(L)}</div>
      </div>
      ${L.selected ? detail(L.selected) : ''}
    </div>`,
  });
}
