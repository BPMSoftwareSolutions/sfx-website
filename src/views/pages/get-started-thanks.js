// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { icon } from '../components.js';

const NEXT = [
  { href: '/method', icon: 'doc', title: 'Read the SideFX Method', text: 'The principles behind building with people and agents.' },
  { href: '/agents', icon: 'agent', title: 'See agents in the loop', text: 'How agents work as scoped teammates in SideFX.' },
  { href: '/changelog', icon: 'spark', title: 'Follow the changelog', text: 'What we’ve shipped lately, and what’s coming.' },
];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
<section class="section c-thanks">
  <div class="wrap">
    <div class="c-thanks-card reveal">
      <span class="c-thanks-icon">${icon('check')}</span>
      <h1>You’re on the list</h1>
      <p>Thanks for requesting early access. A person on our team will review your request and reach out with next steps. We bring teams on in waves, so we can give each one a proper onboarding.</p>
      <div class="hero-cta">
        <a class="btn ghost" href="/">Back to home</a>
      </div>
    </div>
    <h2 class="c-thanks-next-title" data-reveal>In the meantime</h2>
    <div class="c-link-cards">
      ${NEXT.map(
        (n, i) => html`<a class="c-link-card d${i + 1}" href="${n.href}" data-reveal>
        ${icon(n.icon)}
        <span class="c-link-card-title">${n.title}</span>
        <span class="c-link-card-text">${n.text}</span>
      </a>`
      )}
    </div>
  </div>
</section>`;
  return layout(ctx, { body, styles: ['/css/company.css'] });
}
