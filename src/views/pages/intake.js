// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, steps, split, ctaBand, mockWindow, agentLine } from '../components.js';
import { stageNav } from '../features/stage-nav.js';

function triageMock() {
  const rows = [
    { src: 'Chat', title: 'Export fails for workspaces over 10k issues', meta: 'Bug · 3 merged', to: 'Platform' },
    { src: 'Support', title: 'Guests can’t join from an SSO domain', meta: 'Bug', to: 'Identity' },
    { src: 'Email', title: 'Quarterly roadmap export for customer reviews', meta: 'Request · 2 merged', to: 'Planning' },
    { src: 'Agent', title: 'Flaky contract gate on the build pipeline', meta: 'Finding · 5 runs', to: 'Build agent' },
    { src: 'Web form', title: 'Offline mode for field teams', meta: 'Idea', to: 'Product' },
  ];
  return mockWindow({
    title: 'sidefx / intake / triage',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-mock-head"><span>Triage</span><span class="p-chip">5 next actions</span></div>
  ${rows.map(
    (r) => html`<div class="p-tri-row"><span class="p-src">${r.src}</span><span class="p-tri-title">${r.title}</span><span class="p-tri-meta">${r.meta}</span><span class="p-tri-to">→ ${r.to}</span></div>`
  )}
  ${agentLine({ text: 'merged 6 duplicates, grouped 14 new requests into 5 next actions and routed 3 to Platform.' })}
</div>`,
  });
}

function watcherMock() {
  const rows = [
    ['scope', 'billing/*, invoices/*'],
    ['owners', 'Payments team'],
    ['agents', 'triage-agent (read) · fix-agent (draft changes)'],
    ['review', 'Payments lead on every merge'],
    ['escalate', 'unaccepted after 4h → payments on-call'],
  ];
  return mockWindow({
    title: 'watcher profile · payments',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <dl class="p-kv">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  <div class="p-route-preview"><span class="p-chip ok">Matches 3 open requests</span><span class="p-chip">Preview before saving</span></div>
</div>`,
  });
}

function contractMock() {
  return mockWindow({
    title: 'intake contract · bug-report',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <ul class="p-check">
    <li class="ok"><span class="p-dot"></span>Steps to reproduce</li>
    <li class="ok"><span class="p-dot"></span>Affected workspace</li>
    <li class="ok"><span class="p-dot"></span>Severity</li>
    <li class="pending"><span class="p-dot"></span>Expected behavior<span class="p-check-note">Agent asked the requester · 2m ago</span></li>
  </ul>
  <div class="p-mock-foot"><span class="p-chip warn">Waiting on requester</span><span>Accepted once all fields are satisfied</span></div>
</div>`,
  });
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Intake',
  title: 'Every request, captured and routed to its next action',
  sub: 'One triage inbox for every source. Agents de-duplicate, group and summarize; watcher profiles send the work to the right owner — person or agent.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '#routing', label: 'See how routing works', variant: 'ghost' },
  ],
  visual: triageMock(),
})}

${section({
  id: 'triage',
  body: html`${sectionHead({
    kicker: 'Triage',
    title: 'One inbox for every source',
    sub: 'Requests arrive from everywhere. Triage should start from a decision, not a pile.',
  })}
  ${featureGrid([
    {
      icon: 'inbox',
      fig: 'Fig 2.1',
      title: 'Every source, one queue',
      text: 'Chat threads, email, support tickets, web forms and agent findings land in the same inbox, with their original context attached.',
    },
    {
      icon: 'agent',
      fig: 'Fig 2.2',
      title: 'Agent-assisted triage',
      text: 'Agents fold duplicates together, cluster related requests and draft a summary that cites every request it was built from.',
    },
    {
      icon: 'layers',
      fig: 'Fig 2.3',
      title: 'Grouped by next action',
      text: 'Requests are grouped by what happens next — decide, clarify, build or close — instead of by who happened to report them.',
    },
  ])}`,
})}

${section({
  id: 'routing',
  body: html`${sectionHead({
    kicker: 'Routing & contracts',
    title: 'The right owner, with everything they need',
    sub: 'Routing is declared, not tribal knowledge. Requests are accepted only when they are complete.',
  })}
  ${split({
    title: 'Watcher profiles route work to the right owner',
    text: 'A watcher profile declares the scope a team or agent cares about — areas, labels, outcome types — and who reviews what comes out of it. Routing follows the profile, so it is explicit, versioned and easy to audit.',
    bullets: [
      'Route to people, agents or both',
      'Preview which profiles a request will reach before saving a change',
      'Unmatched requests land in a visible queue — nothing silently disappears',
    ],
    visual: watcherMock(),
  })}
  ${split({
    reverse: true,
    title: 'Intake contracts, not free-form tickets',
    text: 'Each request type declares the fields it needs. Until the contract is satisfied, the request stays with intake — and an agent asks the requester the follow-up questions so your team doesn’t have to.',
    bullets: [
      'Templates per request type, owned by the team that receives them',
      'Agents chase missing details in the requester’s own channel',
      'Accepted requests arrive complete, with sources linked',
    ],
    visual: contractMock(),
  })}`,
})}

${section({
  id: 'commitments',
  body: html`${sectionHead({
    kicker: 'Commitments',
    title: 'Close the loop with every requester',
  })}
  ${featureGrid([
    {
      icon: 'clock',
      title: 'Response targets & escalation',
      text: 'Set response targets per profile. Requests that sit too long escalate to the next owner automatically, with the reason recorded.',
    },
    {
      icon: 'check',
      title: 'Accept or decline, with reasons',
      text: 'Declining is a decision, not a void. Requesters see why, and the reasoning stays searchable for the next time it comes up.',
    },
    {
      icon: 'message',
      title: 'Updates where they asked',
      text: html`Requesters follow progress from the channel they asked in, and hear it first when the work ships — see <a href="/asks">Asks</a>.`,
    },
  ])}`,
})}

${section({
  id: 'how-it-works',
  body: html`${sectionHead({
    kicker: 'How it works',
    title: 'Capture → Triage → Route → Accept',
    sub: 'Four steps between “someone asked” and “someone owns it”.',
  })}
  ${steps([
    { title: 'Capture', text: 'Requests arrive from chat, email, support, forms and agent findings, with the original thread attached.' },
    { title: 'Triage', text: 'An agent de-duplicates, groups by next action and drafts a summary with sources for a person to confirm.' },
    { title: 'Route', text: 'Watcher profiles match the request to the owners and agents whose scope it falls in.' },
    { title: 'Accept', text: 'Once its intake contract is satisfied, the request becomes planned work — ready for Plan.' },
  ])}
  <p class="p-inline-links" data-reveal>Related: <a href="/asks">Asks</a> · <a href="/integrations">Integrations</a> · <a href="/method">The SideFX Method</a></p>`,
})}

${stageNav('/intake')}

${ctaBand({
  title: 'Give every request a next action.',
  sub: 'Point SideFX at the places requests already arrive and let the first agent start triaging today.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
