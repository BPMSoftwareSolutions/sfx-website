// @ts-check
/**
 * The articles listing: search, topics, categories, one page of articles, pagination, and the empty state.
 *
 * ctx.data (contracts/page-context.schema.json $defs.articlesData): the query the contract accepted, one page
 * of listed articles, the topics and categories to filter by, and the media the cards show.
 */
import { html, raw } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero } from '../components.js';
import { endpoints } from '../../policy/endpoints.js';
import { articleCard, articlesPath, copy, fill, listingHref, videosPath } from '../cms/parts.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { query, results, topics, categories, media } = ctx.data;
  const t = copy.listing;
  const filtered = Boolean(query.q || query.tag || query.category);
  /** @param {number} page */
  const pageHref = (page) => listingHref({ ...query, page: page > 1 ? String(page) : undefined });

  const count = results.total === 1 ? t.resultCountOne : fill(t.resultCount, { count: results.total });

  const body = html`${pageHero({ kicker: t.kicker, title: t.title, sub: t.sub })}
<section class="section articles-listing">
  <div class="wrap">
    <form class="article-search" method="get" action="${articlesPath}" role="search">
      <label class="visually-hidden" for="article-q">${t.searchLabel}</label>
      <input class="article-search-input" id="article-q" type="search" name="q" value="${query.q ?? ''}" maxlength="100" autocomplete="off">
      ${query.tag ? html`<input type="hidden" name="tag" value="${query.tag}">` : ''}
      ${query.category ? html`<input type="hidden" name="category" value="${query.category}">` : ''}
      <button class="btn primary" type="submit">${t.searchButton}</button>
    </form>
    ${topics.length
      ? html`<nav class="article-filters" aria-label="${t.topicsLabel}">
      <ul class="topic-chips">
        <li><a class="topic-chip" href="${listingHref({ q: query.q, category: query.category })}"${!query.tag ? raw(' aria-current="page"') : ''}>${t.allTopics}</a></li>
        ${topics.map(
          (/** @type {{tag: string, count: number}} */ x) =>
            html`<li><a class="topic-chip" href="${listingHref({ q: query.q, category: query.category, tag: x.tag })}"${query.tag === x.tag ? raw(' aria-current="page"') : ''}>${x.tag} <span class="topic-count">${x.count}</span></a></li>`
        )}
      </ul>
    </nav>`
      : ''}
    ${categories.length
      ? html`<nav class="article-filters" aria-label="${t.categoryLabel}">
      <ul class="category-links">
        <li><a class="category-link" href="${listingHref({ q: query.q, tag: query.tag })}"${!query.category ? raw(' aria-current="page"') : ''}>${t.allCategories}</a></li>
        ${categories.map(
          (/** @type {{id: string, name: string}} */ c) =>
            html`<li><a class="category-link" href="${listingHref({ q: query.q, tag: query.tag, category: c.id })}"${query.category === c.id ? raw(' aria-current="page"') : ''}>${c.name}</a></li>`
        )}
      </ul>
    </nav>`
      : ''}
    ${query.q ? html`<h2 class="results-heading">${fill(t.resultsFor, { q: query.q })}</h2>` : ''}
    ${results.total ? html`<p class="result-count" role="status">${count}</p>` : ''}
    ${results.items.length
      ? html`<ul class="article-grid">${results.items.map((/** @type {import('../cms/parts.js').Article} */ a) => articleCard(a, media, { heading: 'h2' }))}</ul>`
      : html`<div class="articles-empty">
      <p>${filtered ? t.noResults : t.empty}</p>
      ${filtered ? html`<p><a class="text-link" href="${articlesPath}">${t.clear}</a></p>` : ''}
    </div>`}
    ${results.pages > 1
      ? html`<nav class="pagination" aria-label="${t.paginationLabel}">
      ${results.page > 1 ? html`<a class="pagination-link" href="${pageHref(results.page - 1)}" rel="prev">${t.newer}</a>` : ''}
      <span class="pagination-status">${fill(t.pageOf, { page: results.page, pages: results.pages })}</span>
      ${results.page < results.pages ? html`<a class="pagination-link" href="${pageHref(results.page + 1)}" rel="next">${t.older}</a>` : ''}
    </nav>`
      : ''}
    <p class="articles-links"><a class="text-link" href="${endpoints.articlesFeed}">${t.feedLabel}</a>${videosPath ? html` <span aria-hidden="true">·</span> <a class="text-link" href="${videosPath}">${t.videosLink}</a>` : ''}</p>
  </div>
</section>`;

  return layout(ctx, { body, styles: ['/css/articles.css'] });
}
