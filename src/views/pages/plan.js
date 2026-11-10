// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, split, ctaBand, mockWindow } from '../components.js';
import { stageNav } from '../features/stage-nav.js';

function roadmapMock() {
  const bars = [
    { cls: 'a', state: 'done', label: 'Watcher profile scopes', id: 'SFX-8830' },
    { cls: 'b', state: 'prog', label: 'Outcome streaming', id: 'SFX-8841' },
    { cls: 'c', state: 'prog', label: 'Faster capability launch', id: 'SFX-8852' },
    { cls: 'd', state: 'planned', label: 'Offline mode', id: 'Spec in review' },
  ];
  return mockWindow({
    title: 'sidefx / plan / roadmap',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-mock-head"><span>Initiative · Agent-native workflows</span><span class="p-chip ok">On track</span></div>
  <div class="p-roadmap">
    <span class="p-month m1">Sep</span><span class="p-month m2">Oct</span><span class="p-month m3">Nov</span><span class="p-month m4">Dec</span>
    ${bars.map(
      (b) => html`<div class="p-bar p-bar-${b.cls} ${b.state}"><span class="p-bar-label">${b.label}</span><span class="p-bar-id">${b.id}</span></div>`
    )}
  </div>
  <div class="p-legend"><span class="p-key done">Shipped</span><span class="p-key prog">In progress</span><span class="p-key planned">Planned</span></div>
</div>`,
  });
}

function intentMock() {
  const rows = [
    ['Problem', 'Field teams lose context when connectivity drops.'],
    ['Outcome', 'Issues, specs and receipts stay readable and editable offline.'],
    ['Constraints', 'No data loss on reconnect; conflicts surfaced, never merged silently.'],
    ['Gates', 'Sync conflict suite green · Platform review · Docs updated'],
  ];
  return mockWindow({
    title: 'intent · offline-mode.md',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <dl class="p-kv p-kv-wide">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  <div class="p-mock-foot"><span class="p-chip">Drafted by SideFX Agent from 7 requests</span><span class="p-chip ok">Approved by Product lead</span></div>
</div>`,
  });
}

function capabilityMock() {
  const rows = [
    { cap: 'export.roadmap', doc: 'intents/roadmap-export.md', state: 'ok', label: 'Declared' },
    { cap: 'router.stream', doc: 'specs/outcome-streaming.md', state: 'ok', label: 'Declared' },
    { cap: 'sync.offline', doc: 'intents/offline-mode.md', state: 'pending', label: 'In review' },
    { cap: 'billing.proration', doc: '— no document', state: 'fail', label: 'Blocked' },
  ];
  return mockWindow({
    title: 'sidefx / capabilities',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-cap-row p-cap-head"><span>Capability</span><span>Declared document</span><span>Status</span></div>
  ${rows.map(
    (r) => html`<div class="p-cap-row"><span class="p-mono">${r.cap}</span><span class="p-mono p-muted">${r.doc}</span><span class="p-status ${r.state}"><span class="p-dot"></span>${r.label}</span></div>`
  )}
</div>`,
  });
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Plan',
  title: 'Plan from intent, not from tickets',
  sub: 'Declare what you are building and why. Agents draft the specs, people approve them, and every initiative, project and cycle traces back to a declared document.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '#intent', label: 'How intents work', variant: 'ghost' },
  ],
  visual: roadmapMock(),
})}

${section({
  id: 'intent',
  body: html`${sectionHead({
    kicker: 'Intent & specs',
    title: 'Agents draft. People decide.',
    sub: 'The fastest spec is the one you only have to review.',
  })}
  ${split({
    title: 'Start every piece of work with a declared intent',
    text: 'An intent captures the problem, the outcome you want, the constraints you won’t trade away and the gates that prove it is done. Agents draft intents and specs from accepted requests — citing every source — and they stay drafts until a person approves them.',
    bullets: [
      'Drafts follow your team’s own templates',
      'Every requirement links to the request or document it came from',
      'Approval is recorded, so “who decided this?” always has an answer',
    ],
    visual: intentMock(),
  })}`,
})}

${section({
  id: 'structure',
  body: html`${sectionHead({
    kicker: 'Structure',
    title: 'Initiatives, projects and cycles that stay connected',
    sub: 'Strategy at the top, momentum at the bottom, and a clear line between them.',
  })}
  ${featureGrid([
    {
      icon: 'target',
      fig: 'Fig 3.1',
      title: 'Initiatives',
      text: 'Company-level bets with an owner and a declared outcome. Health rolls up from the projects underneath — nobody has to paint it green by hand.',
    },
    {
      icon: 'layers',
      fig: 'Fig 3.2',
      title: 'Projects',
      text: 'Scoped bodies of work with an approved spec, milestones and the agents allowed to work on them. Progress comes from receipts, not estimates.',
    },
    {
      icon: 'calendar',
      fig: 'Fig 3.3',
      title: 'Cycles',
      text: 'Short, predictable rhythms for teams and their agents. Unfinished work rolls forward automatically, with the reason it slipped.',
    },
  ])}`,
})}

${section({
  id: 'capabilities',
  body: html`${sectionHead({
    kicker: 'Declared documents',
    title: 'Every capability resolves to a declared document',
    sub: 'If it isn’t written down, it isn’t planned — and agents won’t guess.',
  })}
  ${split({
    reverse: true,
    title: 'A plan you can check, not just read',
    text: 'Each capability on the roadmap points at the intent or spec that defines it. Agents only pick up work whose capability resolves; anything undeclared shows up as blocked, with the gap named, before it can surprise you mid-cycle.',
    bullets: [
      'Undeclared work is visible instead of implicit',
      'Specs are versioned alongside the work that implements them',
      'Changes to a declared document notify everyone downstream',
    ],
    visual: capabilityMock(),
  })}
  ${featureGrid([
    {
      icon: 'flow',
      title: 'Dependencies',
      text: 'Link projects and issues that block each other. When an upstream date moves, the downstream plan shows it immediately.',
    },
    {
      icon: 'users',
      title: 'Capacity for people and agents',
      text: 'See what each team and each agent has taken on this cycle, so delegating more work is a decision rather than a hope.',
    },
    {
      icon: 'chart',
      title: 'Roadmaps that update themselves',
      text: html`Timeline and board views driven by real progress. Dig into the numbers in <a href="/insights">Insights</a>.`,
    },
  ])}`,
})}

${stageNav('/plan')}

${ctaBand({
  title: 'Turn your next request into an approved spec.',
  sub: 'Let an agent write the first draft. Keep the decision with your team.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
