// @ts-check
/**
 * Shared presentational components. Every function returns SafeHtml (from html``).
 * CSS for these classes lives in public/css/site.css.
 *
 * Signatures here are a contract used by every page — extend freely, but don't change
 * existing parameters.
 */
import { html, raw, cx } from '../lib/html.js';

/* ------------------------------------------------------------------ icons */

/** 24×24 stroke icons (stroke = currentColor). */
const ICONS = /** @type {Record<string, string>} */ ({
  lines: '<path d="M4 6h16M4 12h10M4 18h13"/>',
  orbit: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>',
  bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  route: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.5"/>',
  agent: '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9.5 16h5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-6 3-11.5 7"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  flow: '<rect x="3" y="4" width="6" height="6" rx="1.5"/><rect x="15" y="14" width="6" height="6" rx="1.5"/><path d="M9 7h4a2 2 0 0 1 2 2v5"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  memory: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
  gate: '<path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16"/><path d="M4 11h16M12 3v8"/>',
});

/**
 * @param {string} name   key of ICONS
 * @param {{className?: string, label?: string}} [opts]
 */
export function icon(name, opts = {}) {
  // Unknown names throw instead of silently drawing another icon. Content icon fields are checked
  // against the generated icon-names enum (contracts/generated/icon-names.json) in the editor and CI,
  // and every page is rendered by the test suite, so a typo fails CI instead of shipping.
  const body = ICONS[name];
  if (body === undefined) throw new Error(`Unknown icon "${name}". Known icons: ${Object.keys(ICONS).join(', ')}`);
  const a11y = opts.label ? html`role="img" aria-label="${opts.label}"` : raw('aria-hidden="true"');
  return html`<svg class="${opts.className ?? 'icon'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${raw(body)}</svg>`;
}

/** Source of truth for the generated contracts/generated/icon-names.json enum. */
export const iconNames = Object.keys(ICONS);

/** SideFX brand mark (from the original design). */
export function brandMark() {
  return raw(
    '<svg class="brand-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="#8b93f0" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="#8b93f0"/><circle cx="12" cy="3" r="1.6" fill="#e2b53e"/></svg>'
  );
}

/**
 * Toptal "Top 3% talent" badge — Toptal's embed rebuilt to be CSP-safe: styles live in site.css
 * (no inline <style>/style=), and the Typekit font import is dropped so the page makes no
 * third-party requests (falls back to Arial). Only the outbound profile link leaves the site.
 * @param {{url: string, name: string}} profile
 */
export function toptalBadge({ url, name }) {
  return html`<div class="tt-badge">
  <div class="tt-hex">
    <div class="tt-face">
      ${raw(
        '<svg class="tt-stars" width="64" viewBox="0 0 60 17" aria-hidden="true"><path d="m20.85 6.38 6.06-.89 2.72-5.49 2.71 5.49 6.06.89-4.39 4.28 1.04 6.03-5.42-2.85-5.43 2.85 1.04-6.03zm33.06 7.17 1.85-.27.82-1.67.83 1.67 1.84.27-1.33 1.31.31 1.83-1.65-.87-1.66.87.32-1.83zm-3.38-3.01-3.61-.52-1.61-3.26-1.62 3.26-3.6.52 2.6 2.55-.61 3.59 3.23-1.69 3.21 1.69-.61-3.59zm-45.19 3.01-1.85-.27-.82-1.67-.83 1.67-1.84.27 1.33 1.31-.31 1.83 1.65-.87 1.65.87-.31-1.83zm3.38-3.01 3.61-.52 1.61-3.26 1.61 3.26 3.61.52-2.6 2.55.61 3.59-3.23-1.69-3.22 1.69.62-3.59z" fill="#00c3ff"/></svg>'
      )}
      <p class="tt-title">TOP 3% TALENT</p>
      <div class="tt-rule" aria-hidden="true"></div>
      <span class="tt-vetted">Vetted by</span>
      ${raw(
        '<svg class="tt-wordmark" width="100" viewBox="0 0 108 30" role="img" aria-label="Toptal"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.11 0L14.82 6.7C14.87 6.75 14.91 6.8 14.97 6.85L20.82 12.7L11.31 22.16L15.66 26.52L12.75 29.41L6.09 22.75C6.01 22.68 5.93 22.6 5.85 22.52L0 16.68L9.48 7.25L5.16 2.94L8.11 0ZM12.36 10.5C12.27 10.48 12.18 10.48 12.1 10.5C12.01 10.53 11.94 10.57 11.78 10.72L6.37 16.11C6.21 16.27 6.17 16.34 6.15 16.42C6.12 16.51 6.12 16.6 6.15 16.68C6.17 16.77 6.22 16.85 6.37 17L8.09 18.72C8.24 18.87 8.31 18.91 8.4 18.94C8.49 18.96 8.57 18.96 8.66 18.94C8.75 18.91 8.82 18.87 8.97 18.72L14.38 13.33C14.54 13.18 14.58 13.1 14.61 13.02C14.63 12.93 14.63 12.85 14.61 12.76C14.59 12.67 14.54 12.6 14.39 12.45L12.67 10.73C12.52 10.57 12.44 10.53 12.36 10.5Z" fill="#204ecf"/><path fill-rule="evenodd" clip-rule="evenodd" d="M62.65 7.76C64.76 7.76 66.56 8.58 67.99 10.16C69.45 11.69 70.18 13.8 70.17 16.42C70.17 18.98 69.42 21.22 67.93 22.8C66.46 24.37 64.59 25.17 62.35 25.17C60.42 25.16 58.67 24.47 57.51 23.28L57.35 23.11L57.34 29.86L53.52 29.85V29.57L53.56 7.96L57.36 7.96L57.35 10.6C58.6 9.19 60.61 7.76 62.65 7.76ZM87.1 7.82C89.28 7.82 90.78 8.31 91.94 9.26C93.05 10.18 93.64 11.82 93.69 13.55L93.69 13.81L93.67 24.95H89.8L89.8 24.49C89.8 24.01 89.8 23.52 89.8 23.02C88.68 24.57 87.12 25.32 85.04 25.32C83.39 25.32 81.99 24.82 80.97 23.9C79.94 22.95 79.39 21.66 79.39 20.16C79.41 17.33 81.41 15.37 84.91 14.76L85.18 14.71L89.82 13.98V13.61C89.82 12.83 89.59 11.89 89.13 11.5C88.66 11.1 88.09 10.77 87.1 10.77C84.37 10.77 83.81 12.78 83.78 13.79L83.78 13.88L80.36 13.92C80.36 12.43 81.05 10.5 82.44 9.29C83.56 8.32 85.19 7.87 86.77 7.82L87.07 7.82H87.1ZM72.12 3.46L75.93 3.46L75.92 8.02L79.45 8.02L79.45 11.2L75.91 11.19L75.9 19.73C75.9 20.67 76.09 21.29 76.5 21.58C76.93 21.88 77.8 21.6 77.8 21.6L78.14 24.92C78.14 24.92 76.94 25.23 76.18 25.23C75.19 25.23 74.34 24.98 73.69 24.48C72.63 23.68 72.09 22.28 72.09 20.31L72.11 11.19L68.92 8L72.12 8.01L72.12 3.46ZM49.66 10.26C50.76 11.39 52.07 13.4 52.06 16.52C52.05 19.63 50.74 21.63 49.65 22.76C48.15 24.3 46.11 25.18 44.06 25.18C43.98 25.18 43.9 25.18 43.81 25.17C41.62 25.16 39.68 24.38 38.06 22.84C36.43 21.29 35.6 19.16 35.6 16.48C35.6 13.8 36.44 11.66 38.07 10.12C39.69 8.59 41.62 7.82 43.82 7.82C45.99 7.75 48.11 8.65 49.66 10.26ZM40.85 3.22V6.99L33.49 7L33.51 24.97L29.54 24.96V24.62L29.57 6.99H22.06L22.07 3.22H40.85ZM95.53 3.47L98.95 3.48V3.57L98.92 24.95L95.5 24.94V24.84L95.53 3.47ZM89.82 17.05L86.01 17.69C84.15 18.01 83.29 18.73 83.28 19.99C83.27 21.14 84.09 21.91 85.37 21.98L85.53 21.98H85.55C87.99 21.98 89.72 20.08 89.81 17.31L89.82 17.09V17.05ZM43.8 11.21C42.52 11.21 41.41 11.7 40.51 12.68C39.63 13.64 39.18 14.92 39.18 16.49C39.18 18.07 39.63 19.35 40.51 20.31C41.4 21.29 42.51 21.78 43.79 21.79C45.09 21.79 46.21 21.3 47.1 20.32C48 19.34 48.45 18.06 48.46 16.51C48.47 14.95 48.01 13.67 47.11 12.69C46.21 11.71 45.1 11.21 43.8 11.21ZM61.74 11.33H61.72C60.44 11.33 59.38 11.79 58.48 12.76C57.58 13.7 57.13 14.92 57.12 16.39C57.12 17.88 57.57 19.22 58.47 20.2C59.39 21.14 60.45 21.61 61.72 21.61C63.01 21.61 64.1 21.13 64.97 20.2C65.88 19.23 66.32 17.9 66.33 16.41C66.33 14.93 65.87 13.71 64.99 12.78C64.12 11.82 63.03 11.33 61.74 11.33Z" fill="#262d3d"/></svg>'
      )}
      <a class="tt-cta" href="${url}" target="_blank" rel="noopener">Hire me<span class="visually-hidden"> — ${name} on Toptal (opens in a new tab)</span></a>
    </div>
  </div>
</div>`;
}

/* ------------------------------------------------------------- primitives */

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
 * Closing call-to-action band used at the bottom of most pages.
 * @param {{title?: string, sub?: string, primary?: {href: string, label: string}, secondary?: {href: string, label: string}}} [c]
 */
export function ctaBand(c = {}) {
  const primary = c.primary ?? { href: '/get-started', label: 'Get started' };
  const secondary = c.secondary ?? { href: '/contact', label: 'Contact sales' };
  return html`<section class="section cta-band" id="start">
  <div class="wrap">
    <div class="sec-head center" data-reveal>
      <h2>${c.title ?? 'Built for the future. Available today.'}</h2>
      <p>${c.sub ?? 'Bring your teams and your agents into one system.'}</p>
    </div>
    <div class="hero-cta d1" data-reveal>
      ${button({ ...primary, variant: 'primary' })}
      ${button({ ...secondary, variant: 'ghost' })}
    </div>
  </div>
</section>`;
}

/* ------------------------------------------------------------ product mocks */

/**
 * App-window chrome used for product illustrations.
 * @param {{title: string, body: unknown, className?: string}} m
 */
export function mockWindow({ title, body, className }) {
  return html`<div class="${cx('mock', className)}" role="img" aria-label="${`Illustration: ${title}`}">
  <div class="mock-bar" aria-hidden="true"><i></i><i></i><i></i><span class="title">${title}</span></div>
  <div class="mock-content" aria-hidden="true">${body}</div>
</div>`;
}

/**
 * Issue row as in the hero mock.
 * @param {{state?: 'done'|'prog'|'todo'|'review', id: string, title: string, tag?: string}} r
 */
export function issueRow({ state = 'todo', id, title, tag }) {
  return html`<div class="issue-row"><span class="${cx('st', state !== 'todo' && state)}"></span><span class="id">${id}</span><span class="issue-title">${title}</span>${tag && html`<span class="tag">${tag}</span>`}</div>`;
}

/**
 * Agent activity line as in the hero mock.
 * @param {{name?: string, text: unknown}} a
 */
export function agentLine({ name = 'SideFX Agent', text }) {
  return html`<div class="agent-line"><span class="av"></span><div><strong>${name}</strong> — ${text}</div></div>`;
}

/* ------------------------------------------------------------- error pages */

/**
 * Hero for 404/500 pages: small orbit mark, status code chip, title, actions and quick links.
 * @param {{code: string, title: string, sub?: string, actions?: {href: string, label: string, variant?: 'primary'|'ghost'}[], links?: {href: string, label: string}[]}} e
 */
export function errorHero({ code, title, sub, actions = [], links = [] }) {
  return html`<header class="error-hero">
  <div class="wrap">
    <svg class="error-orbit reveal" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="44" stroke="rgba(255,255,255,0.14)"/>
      <circle cx="60" cy="60" r="26" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 4"/>
      <circle cx="60" cy="60" r="12" fill="#5e6ad2"/>
      <circle cx="104" cy="60" r="5" fill="#8b93f0"/>
      <circle cx="96" cy="22" r="3.5" fill="#e2b53e"/>
    </svg>
    <div class="error-code reveal d1">${code}</div>
    <h1 class="reveal d1">${title}</h1>
    ${sub && html`<p class="sub reveal d2">${sub}</p>`}
    ${actions.length > 0 && html`<div class="hero-cta reveal d3">${actions.map(button)}</div>`}
    ${links.length > 0 && html`<ul class="error-links reveal d4">${links.map((l) => html`<li><a href="${l.href}">${l.label}</a></li>`)}</ul>`}
  </div>
</header>`;
}
