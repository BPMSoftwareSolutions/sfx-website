// @ts-check
/**
 * Hero for the 404/500 pages: small orbit mark, status code chip, title, actions and quick links.
 * Orbit colors come from designs/tokens.json.
 */
import { html } from '../../lib/html.js';
import { tokens } from '../../generated/tokens.js';
import { button } from '../primitives.js';

/**
 * @param {{code: string, title: string, sub?: string, actions?: {href: string, label: string, variant?: 'primary'|'ghost'}[], links?: {href: string, label: string}[]}} e
 */
export function errorHero({ code, title, sub, actions = [], links = [] }) {
  return html`<header class="error-hero">
  <div class="wrap">
    <svg class="error-orbit reveal" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="44" stroke="${tokens.line2}"/>
      <circle cx="60" cy="60" r="26" stroke="${tokens.line}" stroke-dasharray="3 4"/>
      <circle cx="60" cy="60" r="12" fill="${tokens.accent}"/>
      <circle cx="104" cy="60" r="5" fill="${tokens.accent2}"/>
      <circle cx="96" cy="22" r="3.5" fill="${tokens.gold}"/>
    </svg>
    <div class="error-code reveal d1">${code}</div>
    <h1 class="reveal d1">${title}</h1>
    ${sub && html`<p class="sub reveal d2">${sub}</p>`}
    ${actions.length > 0 && html`<div class="hero-cta reveal d3">${actions.map(button)}</div>`}
    ${links.length > 0 && html`<ul class="error-links reveal d4">${links.map((l) => html`<li><a href="${l.href}">${l.label}</a></li>`)}</ul>`}
  </div>
</header>`;
}
