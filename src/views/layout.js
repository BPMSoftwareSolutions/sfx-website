// @ts-check
import { html, raw, cx } from '../lib/html.js';
import { site, mainNav, footerNav, legalNav, footerFeatures } from '../content/site.js';
import { endpoints } from '../policy/endpoints.js';
import { brandMark } from './primitives.js';
import { toptalBadge } from './features/toptal-badge.js';

/**
 * Footer feature slot: content (src/content/site.js `footerFeatures`) decides WHICH named features
 * appear and with what props; this map owns HOW each one renders. Unknown names throw, so a typo in
 * content fails every page render (and CI) instead of silently dropping the feature.
 * @type {Record<string, (props: Record<string, string>) => unknown>}
 */
const FOOTER_FEATURES = {
  'toptal-badge': (props) => toptalBadge({ url: required(props, 'url', 'toptal-badge'), name: required(props, 'name', 'toptal-badge') }),
};

/** Names of the footer features this layout can render (feeds the generated footer-features enum). */
export const footerFeatureNames = Object.keys(FOOTER_FEATURES);

/** @param {Record<string, string>} props @param {string} key @param {string} feature */
function required(props, key, feature) {
  const value = props?.[key];
  if (typeof value !== 'string' || !value) throw new Error(`Footer feature "${feature}" needs a "${key}" prop`);
  return value;
}

/** @param {{feature: string, props: Record<string, string>}} f */
function footerFeature(f) {
  const render = FOOTER_FEATURES[f.feature];
  if (!render) throw new Error(`Unknown footer feature "${f.feature}". Known features: ${Object.keys(FOOTER_FEATURES).join(', ')}`);
  return render(f.props);
}

/**
 * Context every page view receives from the server.
 * @typedef {Object} PageContext
 * @property {string} path                       current request path, e.g. "/intake"
 * @property {(p: string) => string} asset       fingerprinted URL for a file in /public, e.g. asset('/css/site.css')
 * @property {string} origin                     absolute origin without trailing slash, e.g. "https://sidefx.example"
 * @property {import('../content/site.js').PageDef} [page]  registry entry for this page (title/description)
 * @property {import('../content/forms.js').FormState} [form] present on form pages
 * @property {any} [data]                        page-specific data supplied by the server (e.g. admin leads)
 * @property {number} [status]                   HTTP status being rendered (404/500 pages)
 */

/**
 * @typedef {Object} LayoutOptions
 * @property {unknown} body                  page markup (html`` result)
 * @property {string} [title]                overrides ctx.page.title
 * @property {string} [description]          overrides ctx.page.description
 * @property {string} [bodyClass]
 * @property {string[]} [styles]             extra stylesheets in /public, e.g. ['/css/product.css']
 * @property {boolean} [noindex]
 * @property {boolean} [bare]                omit nav + footer (used by admin)
 */

/**
 * Full HTML document shell: head/meta, skip link, nav, <main>, footer, scripts.
 * @param {PageContext} ctx
 * @param {LayoutOptions} opts
 */
export function layout(ctx, opts) {
  const page = ctx.page;
  const rawTitle = opts.title ?? page?.title ?? site.name;
  const fullTitle = rawTitle.includes(site.name) ? rawTitle : `${rawTitle} — ${site.name}`;
  const description = opts.description ?? page?.description ?? site.description;
  const canonical = ctx.origin + (ctx.path === '/' ? '/' : ctx.path);
  const noindex = opts.noindex ?? page?.noindex ?? false;
  const ogImage = ctx.origin + site.ogImage;
  const styles = [endpoints.stylesheet, ...(opts.styles ?? [])];

  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${description}">
${noindex ? html`<meta name="robots" content="noindex, nofollow">` : html`<link rel="canonical" href="${canonical}">`}
<meta name="theme-color" content="${site.themeColor}">
${site.verification?.google ? html`<meta name="google-site-verification" content="${site.verification.google}">` : ''}
<meta name="color-scheme" content="dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="${ctx.asset('/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="application/atom+xml" title="${site.name} changelog" href="${endpoints.feed}">
${styles.map((href) => html`<link rel="stylesheet" href="${ctx.asset(href)}">`)}
<script src="${ctx.asset('/js/site.js')}" defer></script>
</head>
<body class="${cx(opts.bodyClass)}">
<a class="skip-link" href="#main">Skip to content</a>
${opts.bare ? '' : siteNav(ctx)}
<main id="main" tabindex="-1">
${opts.body}
</main>
${opts.bare ? '' : siteFooter()}
</body>
</html>`;
}

/** @param {PageContext} ctx */
function siteNav(ctx) {
  /** @param {string} href */
  const current = (href) => ctx.path === href || ctx.path.startsWith(href + '/');
  return html`<nav class="site-nav" aria-label="Primary">
  <div class="wrap">
    <a class="brand" href="/" aria-label="${site.name} home">${brandMark()}<span>${site.name}</span></a>
    <div class="navlinks" id="nav-menu">
      ${mainNav.map((l) => html`<a href="${l.href}"${current(l.href) ? raw(' aria-current="page"') : ''}>${l.label}</a>`)}
      <a class="navlinks-secondary" href="/contact"${current('/contact') ? raw(' aria-current="page"') : ''}>Contact sales</a>
    </div>
    <div class="nav-actions">
      <a class="navcta" href="/get-started">Get started</a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-menu" aria-label="Open menu">
        <span></span><span></span>
      </button>
    </div>
  </div>
</nav>`;
}

function siteFooter() {
  const year = new Date().getFullYear();
  return html`<footer class="site-footer">
  <div class="wrap">
    <div class="cols">
      <div>
        <a class="brand" href="/">${brandMark()}<span>${site.name}</span></a>
        <p class="footer-tagline">${site.tagline}.</p>
        ${footerFeatures.map(footerFeature)}
      </div>
      ${footerNav.map(
        (col) => html`<div><h2 class="footer-heading">${col.heading}</h2>${col.links.map((l) => html`<a href="${l.href}">${l.label}</a>`)}</div>`
      )}
    </div>
    <div class="footer-bottom">
      <span>© ${year} ${site.legalName}</span>
      <span class="footer-legal">${legalNav.map((l) => html`<a href="${l.href}">${l.label}</a>`)}</span>
    </div>
  </div>
</footer>`;
}
