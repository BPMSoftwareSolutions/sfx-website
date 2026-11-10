// @ts-check
/**
 * Site-wide content contract: brand metadata, navigation, and the page registry.
 * The server builds its routes and sitemap from `pages`; each page's view lives at
 * src/views/pages/<key>.js and default-exports `render(ctx)`.
 */

export const site = {
  name: 'SideFX',
  tagline: 'The product development system for teams and agents',
  description:
    'SideFX gives humans and agents one shared system for planning and building products — from intent to shipped outcome.',
  // Legal entity shown in the footer and legal pages. Replace with your registered company name.
  legalName: 'SideFX',
  themeColor: '#08090a',
  ogImage: '/img/og.png',
};

/**
 * @typedef {Object} PageDef
 * @property {string} path         URL path (no trailing slash except "/")
 * @property {string} key          view module name: src/views/pages/<key>.js
 * @property {string} title        <title> text (layout appends " — SideFX" unless it is the home page)
 * @property {string} description  meta description (<= 160 chars)
 * @property {boolean} [sitemap]   include in sitemap.xml (default true)
 * @property {boolean} [form]      page hosts a lead form (GET renders, POST submits to the same path)
 * @property {boolean} [noindex]   add robots noindex
 */

/** @type {PageDef[]} */
export const pages = [
  { path: '/', key: 'home', title: 'SideFX — The product development system for teams and agents', description: 'Purpose-built for planning and building products. SideFX gives humans and agents one shared system — from intent to shipped outcome.' },

  // Product
  { path: '/product', key: 'product', title: 'Product', description: 'Intake, Plan, Agents and Build — every stage of product development in one system that people and agents share.' },
  { path: '/intake', key: 'intake', title: 'Intake', description: 'Capture every request in one triage inbox. Agents de-duplicate, group by next action and route work to the right owner.' },
  { path: '/plan', key: 'plan', title: 'Plan', description: 'Plan initiatives, projects and cycles from declared intent. Specs are drafted by agents and approved by people.' },
  { path: '/agents', key: 'agents', title: 'Agents', description: 'Agents work alongside your team as scoped teammates. Delegate whole issues; every outcome is routed, evidenced and retained.' },
  { path: '/build', key: 'build', title: 'Build', description: 'From issue to merged change. Branches, reviews and checks stay linked to intent, with evidence retained on every write.' },

  // Features
  { path: '/asks', key: 'asks', title: 'Asks', description: 'Anyone in your company can ask. SideFX turns asks into tracked, routed work and keeps requesters updated automatically.' },
  { path: '/insights', key: 'insights', title: 'Insights', description: 'See how work actually flows: cycle time, throughput, agent contribution and evidence coverage, in real time.' },
  { path: '/integrations', key: 'integrations', title: 'Integrations', description: 'Connect SideFX to source control, chat, support and your own agents through the API, webhooks and MCP.' },
  { path: '/changelog', key: 'changelog', title: 'Changelog', description: 'New features, improvements and fixes shipped to SideFX.' },

  // Company
  { path: '/about', key: 'about', title: 'About', description: 'SideFX is building the system that keeps product development coherent as people and agents work side by side.' },
  { path: '/customers', key: 'customers', title: 'Customers', description: 'How product, platform and regulated teams use SideFX to ship with agents in the loop.' },
  { path: '/careers', key: 'careers', title: 'Careers', description: 'Help build the system that builds products. Open roles at SideFX.' },
  { path: '/method', key: 'method', title: 'Method', description: 'The SideFX Method: principles for building products with humans and agents — from intent to evidence.' },

  // Conversion
  { path: '/get-started', key: 'get-started', title: 'Get started', description: 'Request early access to SideFX for your team.', form: true },
  { path: '/get-started/thanks', key: 'get-started-thanks', title: 'You’re on the list', description: 'Thanks for requesting early access to SideFX.', sitemap: false, noindex: true },
  { path: '/contact', key: 'contact', title: 'Contact sales', description: 'Talk to the SideFX team about bringing your teams and agents into one system.', form: true },
  { path: '/contact/thanks', key: 'contact-thanks', title: 'Message received', description: 'Thanks for contacting SideFX.', sitemap: false, noindex: true },

  // Legal
  { path: '/privacy', key: 'privacy', title: 'Privacy policy', description: 'How SideFX collects, uses and protects information submitted through this website.' },
  { path: '/terms', key: 'terms', title: 'Terms of use', description: 'Terms that govern your use of the SideFX website.' },
];

/** Error pages rendered by the server (not routable). */
export const errorPages = {
  notFound: { key: 'not-found', title: 'Page not found', description: 'The page you were looking for does not exist.' },
  error: { key: 'error', title: 'Something went wrong', description: 'An unexpected error occurred.' },
};

/** @type {{label: string, href: string}[]} */
export const mainNav = [
  { label: 'Product', href: '/product' },
  { label: 'Agents', href: '/agents' },
  { label: 'Method', href: '/method' },
  { label: 'Customers', href: '/customers' },
  { label: 'Changelog', href: '/changelog' },
];

/** @type {{heading: string, links: {label: string, href: string}[]}[]} */
export const footerNav = [
  {
    heading: 'Product',
    links: [
      { label: 'Intake', href: '/intake' },
      { label: 'Plan', href: '/plan' },
      { label: 'Agents', href: '/agents' },
      { label: 'Build', href: '/build' },
    ],
  },
  {
    heading: 'Features',
    links: [
      { label: 'Asks', href: '/asks' },
      { label: 'Insights', href: '/insights' },
      { label: 'Integrations', href: '/integrations' },
      { label: 'Changelog', href: '/changelog' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Customers', href: '/customers' },
      { label: 'Careers', href: '/careers' },
      { label: 'Method', href: '/method' },
    ],
  },
];

export const legalNav = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'Contact', href: '/contact' },
];

/** Toptal profile shown as the "Top 3% talent" badge in the footer. */
export const toptal = {
  name: 'Sidney Jones',
  url: 'https://www.toptal.com/developers/resume/sidney-jones#DaJrkD',
};

/**
 * The only external URLs the site may link to. Navigation links only: the CSP still forbids
 * loading any resource (script, style, font, image) from another origin. Tests enforce this list.
 */
export const outboundLinks = [toptal.url];

/** @param {string} path */
export function findPage(path) {
  return pages.find((p) => p.path === path);
}
