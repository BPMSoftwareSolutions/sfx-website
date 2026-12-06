// @ts-check
/**
 * Site-wide content: brand metadata, the page registry, navigation and footer features.
 * DATA lives in JSON next to this module, each file validated by its contract:
 *   site.json            brand metadata                 contracts/content/site.schema.json
 *   routes.json          page registry + error pages    contracts/content/routes.schema.json
 *   navigation.json      header, footer and legal nav   contracts/content/navigation.schema.json
 *   footer.json          footer features                contracts/content/footer.schema.json
 *   outbound-links.json  external-link allowlist        contracts/content/outbound-links.schema.json
 * This module only loads that data and DERIVES what is computed: confirmation pages, lookups.
 * The server builds its routes and sitemap from `pages`; each page's view lives at
 * src/views/pages/<key>.js and default-exports `render(ctx)`.
 */
import { loadContent } from './load.js';
import { tokens } from '../generated/tokens.js';

/**
 * Brand metadata (site.json) plus the browser theme color, which is the background design token
 * (designs/tokens.json) rather than a second copy of the value.
 * @type {{name: string, tagline: string, description: string, legalName: string, themeColor: string, ogImage: string, verification?: {google?: string}}}
 */
export const site = (({ $schema, ...meta }) => ({ ...meta, themeColor: tokens.bg }))(loadContent('site.json'));

/**
 * @typedef {Object} PageDef
 * @property {string} path         URL path (no trailing slash except "/")
 * @property {string} key          view module name: src/views/pages/<key>.js
 * @property {string} title        <title> text (layout appends " — SideFX" unless it is the home page)
 * @property {string} description  meta description (<= 160 chars)
 * @property {boolean} [sitemap]   include in sitemap.xml (default true)
 * @property {string} [form]       id of the lead form this page hosts (a contracts/lead-form/<id>.schema.json);
 *                                 GET renders it, POST submits it, `${path}/thanks` is the PRG target
 * @property {{title: string, description: string}} [thanks]
 *                                 copy for the derived confirmation page (required exactly when `form` is set)
 * @property {string} [query]      the query-string contract this page reads (contracts/query/<name>.schema.json);
 *                                 a page without one reads no query parameters
 * @property {PrefillRule[]} [prefill]  how the declared query parameters prefill the page's form, in order
 * @property {boolean} [noindex]   add robots noindex
 * @property {'articles'|'videos'} [collection]  this page lists a CMS collection; `${path}/<slug>` serves its items
 */

/**
 * @typedef {{field: string, fromQuery: string} | {field: string, value: string, whenQuery?: string}} PrefillRule
 */

const routes = loadContent('routes.json');

/**
 * Hand-authored page registry (routes.json). Confirmation pages are NOT declared there: every page
 * with a `form` gets a derived `${path}/thanks` page (see `pages`).
 * @type {PageDef[]}
 */
export const registry = routes.routes;

/**
 * PRG target of a form page. The only place the `/thanks` convention is spelled out.
 * @param {PageDef} page
 */
export function thanksPath(page) {
  return `${page.path}/thanks`;
}

/**
 * The derived confirmation page of a form page: `${path}/thanks`, view `${key}-thanks`, never indexed.
 * @param {PageDef} page
 * @returns {PageDef}
 */
function thanksPage(page) {
  if (!page.thanks) throw new Error(`page ${page.path} hosts form "${page.form}" but declares no thanks copy`);
  return {
    path: thanksPath(page),
    key: `${page.key}-thanks`,
    title: page.thanks.title,
    description: page.thanks.description,
    sitemap: false,
    noindex: true,
  };
}

/**
 * Every routable page: the registry plus one derived confirmation page per form page (right after
 * it). The router, sitemap, link checks and `findPage` all use this list.
 * @type {PageDef[]}
 */
export const pages = registry.flatMap((p) => (p.form ? [p, thanksPage(p)] : [p]));

/**
 * Error pages rendered by the server (not routable).
 * @type {{notFound: {key: string, title: string, description: string}, error: {key: string, title: string, description: string}}}
 */
export const errorPages = routes.errorPages;

/** @typedef {{label: string, href: string}} NavLink */

const navigation = loadContent('navigation.json');

/** @type {NavLink[]} */
export const mainNav = navigation.main;

/** @type {{heading: string, links: NavLink[]}[]} */
export const footerNav = navigation.footer;

/** @type {NavLink[]} */
export const legalNav = navigation.legal;

/**
 * Site-chrome features rendered in the footer brand column, in order. Content decides WHICH features
 * appear (and their props); views/layout.js owns HOW each named feature renders.
 * @type {{feature: string, props: Record<string, string>}[]}
 */
export const footerFeatures = loadContent('footer.json').features;

/**
 * The only external URLs the site may link to (outbound-links.json). Navigation links only: the CSP
 * still forbids loading any resource (script, style, font, image) from another origin. Tests enforce
 * this list, and the footer contract requires every footer-feature URL to be one of them.
 * @type {string[]}
 */
export const outboundLinks = loadContent('outbound-links.json').links;

/** @param {string} path */
export function findPage(path) {
  return pages.find((p) => p.path === path);
}
