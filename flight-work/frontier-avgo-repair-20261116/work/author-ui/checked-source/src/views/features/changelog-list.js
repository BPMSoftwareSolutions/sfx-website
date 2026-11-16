// @ts-check
import { html } from '../../lib/html.js';
import { icon } from '../components.js';
import { entries } from '../../content/changelog.js';

/**
 * Release list for /changelog. Entries come from src/content/changelog.json; labels, month names
 * and the empty-state copy come from the page content. With no entries it renders `emptyText`
 * instead of an empty list. Contract: contracts/content/features/changelog-list.schema.json
 * @param {{label: string, feedLabel: string, tagsLabel: string, months: string[], emptyText: string}} p
 */
export function changelogList(p) {
  /** Format YYYY-MM-DD without timezone drift. @param {string} iso */
  const formatDate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return `${p.months[m - 1]} ${d}, ${y}`;
  };
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return html`<section class="section c-changelog" aria-label="${p.label}">
  <div class="wrap">
    <p class="c-feed"><a href="/changelog.xml">${icon('globe')}<span>${p.feedLabel}</span></a></p>
    ${sorted.length === 0
      ? html`<p class="muted">${p.emptyText}</p>`
      : html`<ol class="c-entries">
      ${sorted.map(
        (e) => html`<li class="c-entry" id="${e.slug}" data-reveal>
        <div class="c-entry-meta">
          <time datetime="${e.date}">${formatDate(e.date)}</time>
          ${e.tags?.length ? html`<ul class="c-tags" aria-label="${p.tagsLabel}">${e.tags.map((t) => html`<li class="c-tag">${t}</li>`)}</ul>` : ''}
        </div>
        <article class="c-entry-body">
          <h2><a href="#${e.slug}">${e.title}</a></h2>
          <p>${e.summary}</p>
          ${e.items?.length ? html`<ul class="c-entry-items">${e.items.map((it) => html`<li>${it}</li>`)}</ul>` : ''}
        </article>
      </li>`
      )}
    </ol>`}
  </div>
</section>`;
}
