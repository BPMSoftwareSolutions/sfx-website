// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, icon, ctaBand } from '../components.js';
import { entries } from '../../content/changelog.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Format YYYY-MM-DD without timezone drift. @param {string} iso */
export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const body = html`
${pageHero({
  kicker: 'Changelog',
  title: 'What’s new in SideFX',
  sub: 'New features, improvements and fixes — shipped with evidence, like everything else.',
})}
<section class="section c-changelog" aria-label="Releases">
  <div class="wrap">
    <p class="c-feed"><a href="/changelog.xml">${icon('globe')}<span>Subscribe via Atom feed</span></a></p>
    <ol class="c-entries">
      ${sorted.map(
        (e) => html`<li class="c-entry" id="${e.slug}" data-reveal>
        <div class="c-entry-meta">
          <time datetime="${e.date}">${formatDate(e.date)}</time>
          ${e.tags?.length ? html`<ul class="c-tags" aria-label="Tags">${e.tags.map((t) => html`<li class="c-tag">${t}</li>`)}</ul>` : ''}
        </div>
        <article class="c-entry-body">
          <h2><a href="#${e.slug}">${e.title}</a></h2>
          <p>${e.summary}</p>
          ${e.items?.length ? html`<ul class="c-entry-items">${e.items.map((it) => html`<li>${it}</li>`)}</ul>` : ''}
        </article>
      </li>`
      )}
    </ol>
  </div>
</section>
${ctaBand({ title: 'See it in your own workflow.', sub: 'Every release lands in the same system your teams and agents already share.' })}`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
