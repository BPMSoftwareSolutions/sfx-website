// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, steps, split, ctaBand, mockWindow } from '../components.js';

function threadMock() {
  return mockWindow({
    title: 'chat · #ask-product',
    className: 'p-mock',
    body: html`<div class="p-mock-body p-thread">
  <div class="p-msg">
    <span class="p-avatar">AT</span>
    <div><div class="p-msg-who">Account team <span class="p-time">2:14 PM</span></div>
    <p>Can we export the Q4 roadmap for a customer review next week? Ideally as a PDF.</p></div>
  </div>
  <div class="p-msg agent">
    <span class="av"></span>
    <div><div class="p-msg-who">SideFX Agent <span class="p-time">2:14 PM</span></div>
    <p>Yes — roadmap exports are available for any initiative you can view (Roadmap → Export). PDF isn’t supported yet, so I’ve opened a request for it and routed it to Planning.</p>
    <div class="p-msg-refs"><span class="p-chip">Source · intents/roadmap-export.md</span><span class="p-chip ok">Opened SFX-8907</span></div></div>
  </div>
  <div class="p-msg system">
    <span class="p-sys-dot"></span>
    <p>SFX-8907 moved to <strong>In progress</strong> · You’ll get an update here when it ships.</p>
  </div>
</div>`,
  });
}

function routedMock() {
  const rows = [
    { from: 'Chat', ask: 'PDF roadmap export', state: 'prog', status: 'In progress', owner: 'Planning' },
    { from: 'Email', ask: 'Data retention for EU workspaces', state: 'ok', status: 'Answered', owner: 'SideFX Agent' },
    { from: 'Web', ask: 'Seat count for the design team', state: 'ok', status: 'Answered', owner: 'SideFX Agent' },
    { from: 'Chat', ask: 'SSO for the contractor domain', state: 'pending', status: 'Needs decision', owner: 'Identity' },
  ];
  return mockWindow({
    title: 'sidefx / asks',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  ${rows.map(
    (r) => html`<div class="p-tri-row"><span class="p-src">${r.from}</span><span class="p-tri-title">${r.ask}</span><span class="p-status ${r.state}"><span class="p-dot"></span>${r.status}</span><span class="p-tri-to">${r.owner}</span></div>`
  )}
</div>`,
  });
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Asks',
  title: 'Ask once. Get an answer, not a ticket number.',
  sub: 'Anyone in the company can ask from chat, email or the web. SideFX answers what it can with sources, turns the rest into routed, tracked work — and keeps the person who asked in the loop.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '#how-it-works', label: 'How asks work', variant: 'ghost' },
  ],
  visual: threadMock(),
})}

${section({
  id: 'anyone',
  body: html`${sectionHead({
    kicker: 'For the whole company',
    title: 'The front door to your product team',
    sub: 'Sales, support, finance and leadership ask where they already work. Your team sees one queue.',
  })}
  ${featureGrid([
    {
      icon: 'message',
      fig: 'Fig 6.1',
      title: 'Ask from anywhere',
      text: 'Post in a chat channel, forward an email or use a simple web form. No accounts, no fields to decode, no tool to learn.',
    },
    {
      icon: 'doc',
      fig: 'Fig 6.2',
      title: 'Answers with sources',
      text: 'Agents answer common questions from your declared documents and past decisions, and cite exactly where each answer came from.',
    },
    {
      icon: 'route',
      fig: 'Fig 6.3',
      title: 'Routed like any request',
      text: html`Anything that needs real work flows into <a href="/intake">Intake</a>, where watcher profiles route it to the right owner.`,
    },
  ])}`,
})}

${section({
  id: 'loop',
  body: html`${sectionHead({
    kicker: 'Close the loop',
    title: 'Requesters never have to chase',
  })}
  ${split({
    title: 'Every ask has a visible status and an owner',
    text: 'Asks stay linked to the work they create. When the issue moves, the person who asked hears about it in the same thread — and when it ships, they’re the first to know.',
    bullets: [
      'Status updates posted back to the original channel',
      'Answered asks are searchable, so the next person finds the answer first',
      'Unanswered asks escalate on a schedule you set',
    ],
    visual: routedMock(),
  })}`,
})}

${section({
  id: 'how-it-works',
  body: html`${sectionHead({
    kicker: 'How it works',
    title: 'From question to closed loop',
  })}
  ${steps([
    { title: 'Ask', text: 'Someone asks in chat, email or the web form — in their own words.' },
    { title: 'Answer or route', text: 'An agent answers with sources, or turns the ask into a request and routes it through Intake.' },
    { title: 'Track', text: 'The ask is linked to the issue it created, with a status anyone can check.' },
    { title: 'Close the loop', text: 'When the work ships, the requester is told where they asked — with what changed.' },
  ])}`,
})}

${ctaBand({
  title: 'Give the rest of the company a front door.',
  sub: 'Connect one channel, and let SideFX answer, route and follow up.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
