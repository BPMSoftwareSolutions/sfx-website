// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { icon } from '../components.js';

const NEXT = [
  { href: '/customers', icon: 'users', title: 'How teams use SideFX', text: 'Product, platform and regulated teams with agents in the loop.' },
  { href: '/product', icon: 'layers', title: 'Tour the product', text: 'Intake, Plan, Agents and Build — one shared system.' },
  { href: '/changelog', icon: 'spark', title: 'Recent releases', text: 'New features, improvements and fixes.' },
];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
<section class="section c-thanks">
  <div class="wrap">
    <div class="c-thanks-card reveal">
      <span class="c-thanks-icon">${icon('check')}</span>
      <h1>Message received</h1>
      <p>Thanks for reaching out. Your message is with the team, and someone will get back to you soon.</p>
      <div class="hero-cta">
        <a class="btn ghost" href="/">Back to home</a>
      </div>
    </div>
    <h2 class="c-thanks-next-title" data-reveal>Keep exploring</h2>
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
