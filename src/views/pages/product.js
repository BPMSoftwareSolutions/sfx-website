// @ts-check
import { html, raw } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, ctaBand, icon } from '../components.js';

/**
 * The four product stages, in order. Shared by the hub and the stage pages (stageNav).
 */
export const stages = [
  {
    href: '/intake',
    label: 'Intake',
    icon: 'inbox',
    fig: 'Fig 1.1',
    text: 'Every request lands in one triage inbox. Agents de-duplicate and group by next action; watcher profiles route the rest to an owner.',
  },
  {
    href: '/plan',
    label: 'Plan',
    icon: 'target',
    fig: 'Fig 1.2',
    text: 'Declare the intent, let an agent draft the spec, then approve it. Initiatives, projects and cycles all trace back to a document.',
  },
  {
    href: '/agents',
    label: 'Agents',
    icon: 'agent',
    fig: 'Fig 1.3',
    text: 'Delegate whole issues to scoped agents or pair with them on the hard ones. Every action they take leaves a receipt.',
  },
  {
    href: '/build',
    label: 'Build',
    icon: 'branch',
    fig: 'Fig 1.4',
    text: 'Branches, pull requests and checks stay linked to intent. Review gates decide what ships; digests prove what shipped.',
  },
];

/**
 * Previous / next navigation between product stages, with a progress track.
 * @param {string} href  the current stage path
 */
export function stageNav(href) {
  const i = stages.findIndex((s) => s.href === href);
  const prev = i <= 0 ? { href: '/product', label: 'Product overview' } : stages[i - 1];
  const next = i === stages.length - 1 ? { href: '/method', label: 'The SideFX Method' } : stages[i + 1];
  return section({
    className: 'p-stage-nav-section',
    body: html`<nav class="p-stage-nav" aria-label="Product stages" data-reveal>
  <a class="p-stage-link prev" href="${prev.href}"><span class="p-stage-dir">Previous</span><span class="p-stage-name">${prev.label}</span></a>
  <ol class="p-stage-track">
    ${stages.map(
      (s) => html`<li><a href="${s.href}"${s.href === href ? raw(' aria-current="step"') : ''}>${s.label}</a></li>`
    )}
  </ol>
  <a class="p-stage-link next" href="${next.href}"><span class="p-stage-dir">Next</span><span class="p-stage-name">${next.label}</span></a>
</nav>`,
  });
}

/** intent → contract → execution → evidence → gates → reviewable output */
export function pipeline() {
  const parts = [
    ['Intent', 'Declared'],
    ['Contract', 'Gates defined'],
    ['Execution', 'People + agents'],
    ['Evidence', 'Observed'],
    ['Gates', 'Passed'],
    ['Output', 'Reviewable'],
  ];
  return html`<div class="p-pipeline" role="img" aria-label="The SideFX flow: intent, contract, execution, evidence, gates, reviewable output">
  ${parts.map(
    ([title, state], i) => html`<div class="p-pipe-step"><span class="p-pipe-n">${String(i + 1).padStart(2, '0')}</span><strong>${title}</strong><span class="p-pipe-state">${state}</span></div>`
  )}
</div>`;
}

/** Small decorative illustration per stage (inline SVG, aria-hidden). */
const MINI = /** @type {Record<string, string>} */ ({
  '/intake':
    '<rect class="m-line" x="8" y="8" width="70" height="8" rx="4"/><rect class="m-line" x="8" y="24" width="56" height="8" rx="4"/><rect class="m-line" x="8" y="40" width="64" height="8" rx="4"/><path class="m-stroke" d="M84 12c14 0 14 16 26 16M84 28h26M84 44c14 0 14-16 26-16"/><circle class="m-accent" cx="114" cy="28" r="6"/>',
  '/plan':
    '<rect class="m-line" x="8" y="8" width="52" height="8" rx="4"/><rect class="m-accent" x="34" y="24" width="60" height="8" rx="4"/><rect class="m-dash" x="70" y="40" width="50" height="8" rx="4"/><path class="m-stroke" d="M60 12h8v16M94 28h6v16"/>',
  '/agents':
    '<circle class="m-ring" cx="64" cy="28" r="22"/><circle class="m-accent" cx="64" cy="28" r="8"/><circle class="m-gold" cx="86" cy="28" r="4"/><circle class="m-teal" cx="48" cy="12" r="3.5"/><circle class="m-line" cx="50" cy="46" r="3"/>',
  '/build':
    '<path class="m-stroke" d="M16 10v36M16 18c0 12 30 6 30 22M46 40h30"/><circle class="m-line" cx="16" cy="10" r="5"/><circle class="m-line" cx="16" cy="46" r="5"/><circle class="m-accent" cx="46" cy="40" r="5"/><circle class="m-teal" cx="80" cy="40" r="6"/><path class="m-check" d="m77 40 2.2 2.2 4-4.4"/><rect class="m-line" x="94" y="36" width="26" height="8" rx="4"/>',
});

/** @param {(typeof stages)[number]} s */
function stageCard(s) {
  return html`<article class="p-stage-card" data-reveal>
  <svg class="p-mini" viewBox="0 0 128 56" aria-hidden="true">${raw(MINI[s.href] ?? '')}</svg>
  <div class="p-stage-head">${icon(s.icon)}<span class="fig">${s.fig}</span></div>
  <h3>${s.label}</h3>
  <p>${s.text}</p>
  <a class="p-more" href="${s.href}">Explore ${s.label}<span aria-hidden="true"> →</span></a>
</article>`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Product',
  title: html`From intent to <span class="grad">shipped outcome</span>`,
  sub: 'Intake, Plan, Agents and Build — four stages of product development in one system that people and agents share. Nothing falls between tools, because there is only one.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '/method', label: 'Read the method', variant: 'ghost' },
  ],
  visual: pipeline(),
})}

${section({
  id: 'stages',
  body: html`${sectionHead({
    kicker: 'The system',
    title: 'Four stages. One shared record.',
    sub: 'Each stage hands the next a declared artifact — a routed request, an approved spec, a receipt, a reviewed change — so context never has to be rebuilt.',
  })}
  <div class="p-stages">${stages.map(stageCard)}</div>`,
})}

${section({
  id: 'principles',
  body: html`${sectionHead({
    kicker: 'Why SideFX',
    title: 'Built around how product work really moves',
    sub: 'Opinionated where it matters, quiet everywhere else.',
  })}
  ${featureGrid([
    {
      icon: 'lines',
      fig: 'Fig 0.1',
      title: 'Purpose-built',
      text: 'Requests, intents, specs, issues and releases are first-class objects with real relationships — not custom fields bolted onto a generic tracker.',
    },
    {
      icon: 'orbit',
      fig: 'Fig 0.2',
      title: 'Powered by agents',
      text: 'Agents triage, draft, build and verify inside declared scopes. People set direction and approve outcomes at the gates that matter.',
    },
    {
      icon: 'bolt',
      fig: 'Fig 0.3',
      title: 'Designed for speed',
      text: 'Keyboard-first, instant to load and quiet by default. Status updates itself from the work, so nobody spends Friday writing it.',
    },
  ])}`,
})}

${section({
  id: 'features',
  body: html`${sectionHead({
    kicker: 'Features',
    title: 'Everything around the core loop',
    sub: 'The pieces that keep the rest of the company connected to what product is building.',
  })}
  ${featureGrid(
    [
      { icon: 'message', title: 'Asks', href: '/asks', text: 'Anyone can ask from chat, email or the web. Asks become routed, tracked work with the requester kept in the loop.' },
      { icon: 'chart', title: 'Insights', href: '/insights', text: 'Cycle time, throughput, agent contribution and evidence coverage — computed from receipts, not self-reported.' },
      { icon: 'plug', title: 'Integrations', href: '/integrations', text: 'Source control, chat, support and your own agents, connected through the API, webhooks and MCP.' },
      { icon: 'receipt', title: 'Changelog', href: '/changelog', text: 'What we shipped and why, assembled from the same evidence our own teams and agents produce.' },
    ],
    { cols: 4 }
  )}`,
})}

${ctaBand({
  title: 'See the whole system on your own work.',
  sub: 'Start with one team and one agent. Bring the rest when the evidence says it works.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
