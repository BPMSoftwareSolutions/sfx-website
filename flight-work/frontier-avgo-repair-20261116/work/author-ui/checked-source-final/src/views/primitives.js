// @ts-check
/**
 * Stable presentational primitives shared by every page. Every function returns SafeHtml (from html``).
 * CSS for these classes lives in public/css/site.css.
 *
 * Signatures here are a contract used by every page: extend freely, but don't change existing
 * parameters. Page-specific or one-off visuals belong in src/views/features/, not here.
 */
import { html, cx } from '../lib/html.js';
import { tokens } from '../generated/tokens.js';
import { icon } from './icons.js';

/** SideFX brand mark (from the original design). Colors come from designs/tokens.json. */
export function brandMark() {
  return html`<svg class="brand-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="${tokens.accent2}" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="${tokens.accent2}"/><circle cx="12" cy="3" r="1.6" fill="${tokens.gold}"/></svg>`;
}

/**
 * @param {{href: string, label: string, variant?: 'primary'|'ghost'}} b
 */
export function button({ href, label, variant = 'primary' }) {
  return html`<a class="btn ${variant}" href="${href}">${label}</a>`;
}

/**
 * Generic section wrapper: <section><div class="wrap">…</div></section>
 * @param {{id?: string, className?: string, body: unknown, label?: string}} s
 */
export function section({ id, className, body, label }) {
  return html`<section${id ? html` id="${id}"` : ''} class="${cx('section', className)}"${label ? html` aria-label="${label}"` : ''}>
  <div class="wrap">${body}</div>
</section>`;
}

/**
 * Interior-page hero (smaller than the home hero).
 * @param {{kicker?: string, title: unknown, sub?: unknown, actions?: {href: string, label: string, variant?: 'primary'|'ghost'}[], visual?: unknown}} h
 */
export function pageHero({ kicker, title, sub, actions = [], visual }) {
  return html`<header class="page-hero">
  <div class="wrap">
    ${kicker && html`<div class="kicker reveal">${kicker}</div>`}
    <h1 class="reveal d1">${title}</h1>
    ${sub && html`<p class="sub reveal d2">${sub}</p>`}
    ${actions.length > 0 && html`<div class="hero-cta reveal d3">${actions.map(button)}</div>`}
    ${visual && html`<div class="page-hero-visual reveal d4">${visual}</div>`}
  </div>
</header>`;
}

/**
 * Section heading block.
 * @param {{kicker?: string, title: unknown, sub?: unknown, center?: boolean}} h
 */
export function sectionHead({ kicker, title, sub, center = false }) {
  return html`<div class="${cx('sec-head', center && 'center')}" data-reveal>
  ${kicker && html`<div class="kicker">${kicker}</div>`}
  <h2>${title}</h2>
  ${sub && html`<p>${sub}</p>`}
</div>`;
}

/**
 * Grid of feature cards.
 * @param {{icon?: string, fig?: string, title: string, text: unknown, href?: string}[]} items
 * @param {{cols?: 2|3|4}} [opts]
 */
export function featureGrid(items, opts = {}) {
  const cols = opts.cols ?? 3;
  return html`<div class="grid cols-${cols}">
  ${items.map(
    (it, i) => html`<div class="card d${(i % 4) + 1}" data-reveal>
    ${it.icon && icon(it.icon)}
    ${it.fig && html`<div class="fig">${it.fig}</div>`}
    <h3>${it.href ? html`<a class="card-link" href="${it.href}">${it.title}</a>` : it.title}</h3>
    <p>${it.text}</p>
  </div>`
  )}
</div>`;
}

/**
 * Numbered steps.
 * @param {{title: string, text: unknown}[]} items
 */
export function steps(items) {
  return html`<ol class="steps">
  ${items.map(
    (s, i) => html`<li class="step d${(i % 4) + 1}" data-reveal>
    <span class="step-n">${String(i + 1).padStart(2, '0')}</span>
    <h3>${s.title}</h3>
    <p>${s.text}</p>
  </li>`
  )}
</ol>`;
}

/**
 * Bulleted list with accent dots.
 * @param {unknown[]} items
 */
export function checklist(items) {
  return html`<ul class="checklist">${items.map((i) => html`<li>${i}</li>`)}</ul>`;
}

/**
 * Two-column copy + visual layout.
 * @param {{kicker?: string, title: unknown, text?: unknown, bullets?: unknown[], visual: unknown, reverse?: boolean, id?: string}} s
 */
export function split({ kicker, title, text, bullets, visual, reverse = false }) {
  return html`<div class="${cx('split', reverse && 'reverse')}">
  <div class="split-copy" data-reveal>
    ${kicker && html`<div class="kicker">${kicker}</div>`}
    <h3>${title}</h3>
    ${text && html`<p>${text}</p>`}
    ${bullets && checklist(bullets)}
  </div>
  <div class="split-visual d2" data-reveal>${visual}</div>
</div>`;
}

/**
 * Pull quote.
 * @param {{text: string, who: string}} q
 */
export function quote({ text, who }) {
  return html`<figure class="quote" data-reveal>
  <blockquote>“${text}”</blockquote>
  <figcaption class="who">${who}</figcaption>
</figure>`;
}

/**
 * Closing call-to-action band used at the bottom of most pages. All copy comes from content
 * (contracts/content/blocks/ctaBand.schema.json requires every field); there are no defaults in code.
 * @param {{title: string, sub: string, primary: {href: string, label: string}, secondary: {href: string, label: string}}} c
 */
export function ctaBand({ title, sub, primary, secondary }) {
  return html`<section class="section cta-band" id="start">
  <div class="wrap">
    <div class="sec-head center" data-reveal>
      <h2>${title}</h2>
      <p>${sub}</p>
    </div>
    <div class="hero-cta d1" data-reveal>
      ${button({ ...primary, variant: 'primary' })}
      ${button({ ...secondary, variant: 'ghost' })}
    </div>
  </div>
</section>`;
}
