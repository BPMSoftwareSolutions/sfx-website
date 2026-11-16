// @ts-check
import { html } from '../../lib/html.js';
import { section, icon } from '../components.js';
import { categories } from '../../content/integrations.js';

/** Two-letter monogram used in place of third-party logos. @param {string} name */
function monogram(name) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

/** @param {import('../../content/integrations.js').IntegrationCategory} cat */
function categorySection(cat) {
  return section({
    id: cat.id,
    className: 'p-int-section',
    body: html`<div class="p-int-head" data-reveal>
    <span class="p-int-icon">${icon(cat.icon)}</span>
    <div><h2>${cat.title}</h2><p>${cat.blurb}</p></div>
  </div>
  <ul class="p-int-grid">
    ${cat.items.map(
      (it, i) => html`<li class="p-int-tile d${(i % 4) + 1}" data-reveal>
      <span class="p-mono-badge" aria-hidden="true">${monogram(it.name)}</span>
      <div><h3>${it.name}</h3><p>${it.text}</p></div>
    </li>`
    )}
  </ul>`,
  });
}

/**
 * Category jump-nav plus one section per integration category (data: src/content/integrations.json).
 * Contract: contracts/content/features/integration-catalog.schema.json
 * @param {{navLabel: string, extraLink: {href: string, label: string}}} p
 */
export function integrationCatalog(p) {
  const nav = section({
    className: 'p-cat-nav-section',
    body: html`<nav class="p-cat-nav" aria-label="${p.navLabel}">
    ${categories.map((c) => html`<a href="#${c.id}">${c.title}</a>`)}
    <a href="${p.extraLink.href}">${p.extraLink.label}</a>
  </nav>`,
  });
  return html`${nav}

${categories.map(categorySection)}`;
}

/**
 * Illustrative code sample with a caption. Contract: contracts/content/features/code-figure.schema.json
 * @param {{lines: string[], caption: string}} p
 */
export function codeFigure(p) {
  return html`<figure class="p-code-figure" data-reveal>
    <pre class="p-code" tabindex="0"><code>${p.lines.join('\n')}</code></pre>
    <figcaption>${p.caption}</figcaption>
  </figure>`;
}
