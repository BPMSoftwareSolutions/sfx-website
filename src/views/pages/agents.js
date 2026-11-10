// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, split, ctaBand, mockWindow } from '../components.js';
import { stageNav } from '../features/stage-nav.js';

function activityMock() {
  const log = [
    { t: '09:41', what: 'Picked up', detail: 'SFX-8841 · Stream agent outcomes to the router' },
    { t: '09:43', what: 'Read contract', detail: '3 acceptance gates · scope router/*' },
    { t: '09:58', what: 'Opened draft change', detail: '4 files on sfx-8841-outcome-stream' },
    { t: '10:02', what: 'Checks passed', detail: 'unit, contract gates, evidence digest' },
    { t: '10:03', what: 'Requested review', detail: 'Platform watcher profile' },
  ];
  return mockWindow({
    title: 'sidefx / agents / build-agent',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-mock-head"><span class="p-agent-name"><span class="av"></span>build-agent</span><span class="p-chip prog">Working · SFX-8841</span></div>
  <ol class="p-log">
    ${log.map(
      (l, i) => html`<li class="${i === log.length - 1 ? 'current' : ''}"><span class="p-time">${l.t}</span><span class="p-log-what">${l.what}</span><span class="p-log-detail">${l.detail}</span></li>`
    )}
  </ol>
  <div class="p-mock-foot"><span class="p-chip">receipt · sha256:9f2c…e41a</span><span>Every step above is on the receipt</span></div>
</div>`,
  });
}

function scopeMock() {
  return mockWindow({
    title: 'agent scope · build-agent',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-scope">
    <div><div class="p-scope-h">Can</div><ul class="p-check">
      <li class="ok"><span class="p-dot"></span>Read router/* and its specs</li>
      <li class="ok"><span class="p-dot"></span>Open branches and draft changes</li>
      <li class="ok"><span class="p-dot"></span>Run checks and record evidence</li>
    </ul></div>
    <div><div class="p-scope-h">Cannot</div><ul class="p-check">
      <li class="fail"><span class="p-dot"></span>Merge to main</li>
      <li class="fail"><span class="p-dot"></span>Deploy to production</li>
      <li class="fail"><span class="p-dot"></span>Read billing data</li>
    </ul></div>
  </div>
  <div class="p-mock-foot"><span class="p-chip">Reviewed by Platform watcher</span><span class="p-chip">Revocable any time</span></div>
</div>`,
  });
}

function receiptMock() {
  const rows = [
    ['receipt', 'SFX-8819 · retain-artifact-digests', ''],
    ['intent', 'intents/artifact-digests.md', 'Declared'],
    ['contract', '3 of 3 gates', 'Satisfied'],
    ['evidence', 'sha256:4be1…a07c', 'Observed'],
    ['review', 'Platform watcher', 'Approved'],
  ];
  return mockWindow({
    title: 'sidefx / receipts / SFX-8819',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-receipt">
    ${rows.map(
      ([k, v, s]) => html`<div class="p-receipt-row"><span class="p-receipt-k">${k}</span><span class="p-receipt-v">${v}</span>${s ? html`<span class="p-status ok"><span class="p-dot"></span>${s}</span>` : html`<span></span>`}</div>`
    )}
  </div>
</div>`,
  });
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Agents',
  title: html`Agents that work like <span class="grad">teammates</span>`,
  sub: 'Delegate whole issues or pair on the hard ones. Agents work inside declared scopes, every action leaves a receipt, and nothing ships without passing review.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '#governance', label: 'How agents are governed', variant: 'ghost' },
  ],
  visual: activityMock(),
})}

${section({
  id: 'modes',
  body: html`${sectionHead({
    kicker: 'Two ways to work',
    title: 'Delegate it, or build it together',
    sub: 'Agents take assignments the same way teammates do — and hand back the same kind of evidence.',
  })}
  ${featureGrid(
    [
      {
        icon: 'agent',
        fig: 'Fig 4.1',
        title: 'Delegate',
        text: 'Assign an issue to an agent. It reads the contract, plans the work, executes inside its scope and returns with evidence and a change ready for review.',
      },
      {
        icon: 'users',
        fig: 'Fig 4.2',
        title: 'Collaborate',
        text: 'Pair with an agent on complex work: it drafts, you steer. Pass control back and forth on the same issue without losing a line of context.',
      },
    ],
    { cols: 2 }
  )}`,
})}

${section({
  id: 'governance',
  body: html`${sectionHead({
    kicker: 'Governed by default',
    title: 'Clear scopes. Real review. A record of everything.',
    sub: 'Autonomy is granted, not assumed — and every grant is written down.',
  })}
  ${split({
    title: 'Scopes decide what an agent can touch',
    text: 'Each agent runs under a declared scope: what it can read, what it can change and which commands it can run. Watcher profiles decide who reviews its outcomes, and review gates hold merges until a person signs off.',
    bullets: [
      'Scopes are declared documents — versioned, reviewable, revocable',
      'Credentials are granted per scope, never shared across agents',
      'Review gates block “done” until the evidence and the approval exist',
    ],
    visual: scopeMock(),
  })}
  ${split({
    reverse: true,
    title: 'Every action leaves a receipt',
    text: 'Evidence is observed, not assumed. Receipts record the intent an agent worked from, the contract it was held to, the evidence it produced and the review it passed — so you can audit any outcome long after it ships.',
    bullets: [
      'Missing evidence is shown as a gap, never filled in',
      'Artifact digests prove the reviewed output is the shipped output',
      'Receipts export cleanly for audits and incident reviews',
    ],
    visual: receiptMock(),
  })}`,
})}

${section({
  id: 'routing',
  body: html`${sectionHead({
    kicker: 'Routing',
    title: 'Outcomes reach the right worker, as they happen',
    sub: 'A failing check, a drafted spec, a question for a human — each one is routed the moment an agent produces it.',
  })}
  ${featureGrid([
    {
      icon: 'route',
      title: 'Watcher profiles',
      text: 'Profiles declare which outcomes a team or agent receives. Streamed outcomes arrive in order, with the originating receipt attached.',
    },
    {
      icon: 'gate',
      title: 'Human checkpoints',
      text: 'Agents stop and ask when the contract says a person must decide — and the question goes to whoever owns that decision.',
    },
    {
      icon: 'memory',
      title: 'Memory that compounds',
      text: 'What a team learns — decisions, fixes, conventions — is retained and cited back on the next piece of work, for people and agents alike.',
    },
  ])}`,
})}

${section({
  id: 'bring-your-own',
  body: html`${sectionHead({
    kicker: 'Open by design',
    title: 'Bring your own agents',
    sub: 'Use SideFX agents, your own, or both. They all follow the same scopes, receipts and gates.',
  })}
  ${featureGrid([
    { icon: 'code', title: 'Agent API', text: 'Assign work, post progress and attach evidence from any agent runtime.', href: '/integrations' },
    { icon: 'flow', title: 'Webhooks', text: 'Subscribe to routed outcomes and react in your own systems as they happen.', href: '/integrations' },
    { icon: 'plug', title: 'MCP server', text: 'Give MCP-capable agents scoped access to issues, specs and receipts.', href: '/integrations' },
  ])}`,
})}

${stageNav('/agents')}

${ctaBand({
  title: 'Hand your first issue to an agent.',
  sub: 'Start with a narrow scope and a clear contract. Widen it when the receipts earn it.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
