// @ts-check
import { html } from '../../lib/html.js';
import { icon } from '../components.js';

/**
 * Form confirmation card with "keep exploring" link cards.
 * Contract: contracts/content/features/thanks.schema.json
 * @param {{title: string, text: string, home: {href: string, label: string}, nextTitle: string, next: {href: string, icon: string, title: string, text: string}[]}} p
 */
export function thanks(p) {
  return html`<section class="section c-thanks">
  <div class="wrap">
    <div class="c-thanks-card reveal">
      <span class="c-thanks-icon">${icon('check')}</span>
      <h1>${p.title}</h1>
      <p>${p.text}</p>
      <div class="hero-cta">
        <a class="btn ghost" href="${p.home.href}">${p.home.label}</a>
      </div>
    </div>
    <h2 class="c-thanks-next-title" data-reveal>${p.nextTitle}</h2>
    <div class="c-link-cards">
      ${p.next.map(
        (n, i) => html`<a class="c-link-card d${i + 1}" href="${n.href}" data-reveal>
        ${icon(n.icon)}
        <span class="c-link-card-title">${n.title}</span>
        <span class="c-link-card-text">${n.text}</span>
      </a>`
      )}
    </div>
  </div>
</section>`;
}
