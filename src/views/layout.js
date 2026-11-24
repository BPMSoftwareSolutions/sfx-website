// @ts-check
import { html, raw, cx } from '../lib/html.js';
import { site, mainNav, footerNav, legalNav, footerFeatures } from '../content/site.js';
import { endpoints } from '../policy/endpoints.js';
import { brandMark } from './primitives.js';
import { toptalBadge } from './features/toptal-badge.js';
import { articlesCopy } from '../content/articles.js';
import { loadContent } from '../content/load.js';

/** The header's "Sign in" label (contracts/content/identity.schema.json header). */
const signInLabel = loadContent('identity.json').header.signIn;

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
 * @property {{kind: 'identity'|'basic', name: string, roles: import('../policy/access.js').Role[], signOut?: {action: string, token: string}}} [viewer]
 *   who is signed in, on admin-space pages only (contracts/identity/view.schema.json viewer; never on a public page)
 * @property {{href: string}} [signIn]          where the header's "Sign in" link goes; the same for every visitor
 * @property {Record<string, {value: string | number | boolean, observedAt: string}>} [readings]
 *   the latest stored estate reading of each kind the page's content cites (contracts/page-context.schema.json
 *   readings; src/server/cms/readings.js); a kind with no reading yet is absent
 */

/**
 * @typedef {Object} LayoutOptions
 * @property {unknown} body                  page markup (html`` result)
 * @property {string} [title]                overrides ctx.page.title
 * @property {string} [description]          overrides ctx.page.description
 * @property {string} [bodyClass]
 * @property {string[]} [styles]             extra stylesheets in /public, e.g. ['/css/product.css']
 * @property {string[]} [scripts]            extra deferred scripts in /public, after site.js, e.g. ['/js/workbench.js']
 * @property {boolean} [noindex]
 * @property {string} [theme] the contracted theme of a workspace
 * @property {boolean} [bare]                omit nav + footer (used by admin)
 * @property {SocialMeta} [social]           Open Graph / article metadata of a content page (articles)
 * @property {unknown[]} [jsonLd]            structured data (schema.org), each rendered as an application/ld+json block
 */

/**
 * Social and search metadata of a content page. The image URL is a path on this site (made absolute here);
 * without one the page shares the site image.
 * @typedef {Object} SocialMeta
 * @property {'article'} type
 * @property {{url: string, width?: number, height?: number, alt?: string}} [image]
 * @property {string} [publishedTime]   ISO timestamp
 * @property {string} [modifiedTime]    ISO timestamp
 * @property {string[]} [authors]       author names
 * @property {string} [section]         category name
 * @property {string[]} [tags]          topics
 */

/**
 * JSON for a <script type="application/ld+json"> data block: nothing in it can close the element or start
 * markup, whatever the content says.
 * @param {unknown} data
 */
function jsonForScript(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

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
  const social = opts.social;
  const image = social?.image ? { ...social.image, url: ctx.origin + social.image.url } : { url: ctx.origin + site.ogImage, width: 1200, height: 630, alt: undefined };
  const styles = [endpoints.stylesheet, ...(opts.styles ?? [])];

  return html`<!DOCTYPE html>
<html lang="en"${opts.theme ? html` data-theme="${opts.theme}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${description}">
${noindex ? html`<meta name="robots" content="noindex, nofollow">` : html`<link rel="canonical" href="${canonical}">`}
<meta name="theme-color" content="${site.themeColor}">
${site.verification?.google ? html`<meta name="google-site-verification" content="${site.verification.google}">` : ''}
<meta name="color-scheme" content="${opts.theme ?? 'dark'}">
<meta property="og:type" content="${social?.type ?? 'website'}">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${image.url}">
${image.width && image.height ? html`<meta property="og:image:width" content="${image.width}">
<meta property="og:image:height" content="${image.height}">` : ''}
${image.alt ? html`<meta property="og:image:alt" content="${image.alt}">` : ''}
${social?.publishedTime ? html`<meta property="article:published_time" content="${social.publishedTime}">` : ''}
${social?.modifiedTime ? html`<meta property="article:modified_time" content="${social.modifiedTime}">` : ''}
${(social?.authors ?? []).map((a) => html`<meta property="article:author" content="${a}">`)}
${social?.section ? html`<meta property="article:section" content="${social.section}">` : ''}
${(social?.tags ?? []).map((t) => html`<meta property="article:tag" content="${t}">`)}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${fullTitle}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image.url}">
${image.alt ? html`<meta name="twitter:image:alt" content="${image.alt}">` : ''}
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="${ctx.asset('/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="application/atom+xml" title="${site.name} changelog" href="${endpoints.feed}">
<link rel="alternate" type="application/atom+xml" title="${articlesCopy.feed.linkTitle}" href="${endpoints.articlesFeed}">
${styles.map((href) => html`<link rel="stylesheet" href="${ctx.asset(href)}">`)}
${(opts.jsonLd ?? []).map((d) => html`<script type="application/ld+json">${raw(jsonForScript(d))}</script>`)}
<script src="${ctx.asset('/js/site.js')}" defer></script>
${(opts.scripts ?? []).map((src) => html`<script src="${ctx.asset(src)}" defer></script>`)}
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
      ${ctx.signIn ? html`<a class="navsignin" href="${ctx.signIn.href}"${current(ctx.signIn.href) ? raw(' aria-current="page"') : ''}>${signInLabel}</a>` : ''}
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
