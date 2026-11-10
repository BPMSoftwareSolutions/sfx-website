// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, ctaBand, icon } from '../components.js';
import { categories } from '../../content/integrations.js';

/** Two-letter monogram used in place of third-party logos. */
function monogram(name) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

/** @param {import('../../content/integrations.js').IntegrationCategory} cat */
function categorySection(cat) {
  return section({
    id: cat.id,
    className: 'p-int-section',
    body: html`<div class="p-int-head" data-reveal>
    <span class="p-int-icon">${icon(cat.icon)}</span>
    <div><h2>${cat.title}</h2><p>${cat.blurb}</p></div>
  </div>
  <ul class="p-int-grid">
    ${cat.items.map(
      (it, i) => html`<li class="p-int-tile d${(i % 4) + 1}" data-reveal>
      <span class="p-mono-badge" aria-hidden="true">${monogram(it.name)}</span>
      <div><h3>${it.name}</h3><p>${it.text}</p></div>
    </li>`
    )}
  </ul>`,
  });
}

const SNIPPET = `# Example: an agent attaches evidence to an issue it worked on
POST /v1/issues/SFX-8852/evidence
Authorization: Bearer <scoped agent token>
Content-Type: application/json

{
  "agent": "build-agent",
  "gate": "contract-gates",
  "artifact": "reports/contract-gates.xml",
  "digest": "sha256:51ad…0c9e"
}

# → 201 Created · recorded on the SFX-8852 receipt`;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Integrations',
  title: 'Connect the tools your team already uses',
  sub: 'SideFX sits in the middle of how you build: source control, chat, support, identity and your own agents — all feeding one shared system.',
  actions: [
    { href: '/contact?topic=partnerships', label: 'Request an integration' },
    { href: '#build-your-own', label: 'Build your own', variant: 'ghost' },
  ],
})}

${section({
  className: 'p-cat-nav-section',
  body: html`<nav class="p-cat-nav" aria-label="Integration categories">
    ${categories.map((c) => html`<a href="#${c.id}">${c.title}</a>`)}
    <a href="#build-your-own">API, webhooks &amp; MCP</a>
  </nav>`,
})}

${categories.map(categorySection)}

${section({
  id: 'build-your-own',
  body: html`${sectionHead({
    kicker: 'Build your own',
    title: 'An open system, by design',
    sub: 'Everything you can do in SideFX, your own tools and agents can do too — under the same scopes, receipts and review gates.',
  })}
  ${featureGrid([
    { icon: 'code', title: 'API', text: 'Create and update issues, specs and asks; attach evidence; read receipts.' },
    { icon: 'flow', title: 'Webhooks', text: 'Subscribe to routed outcomes, status changes and gate results.' },
    { icon: 'plug', title: 'MCP server', text: 'Let MCP-capable agents work with SideFX inside a declared scope.' },
  ])}
  <figure class="p-code-figure" data-reveal>
    <pre class="p-code" tabindex="0"><code>${SNIPPET}</code></pre>
    <figcaption>Illustrative request. Every API call made by an agent is recorded on the issue’s receipt.</figcaption>
  </figure>
  <p class="p-inline-links" data-reveal>See how agents use these in <a href="/agents">Agents</a>, and how evidence flows into <a href="/build">Build</a>.</p>`,
})}

${ctaBand({
  title: 'Need something we don’t connect to yet?',
  sub: 'Tell us what your team runs on. Integration requests shape our roadmap.',
  primary: { href: '/contact?topic=partnerships', label: 'Request an integration' },
  secondary: { href: '/get-started', label: 'Get started' },
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
