// @ts-check
import { html, raw, cx } from '../../lib/html.js';
import { layout } from '../layout.js';
import { section, sectionHead, featureGrid, issueRow, agentLine, quote, ctaBand, mockWindow } from '../components.js';
import { demoTabs } from '../../content/demo.js';

/** @typedef {import('../../content/demo.js').DemoItem} DemoItem */

/** @param {DemoItem} item */
function demoItem(item) {
  switch (item.type) {
    case 'issue':
      return issueRow(item);
    case 'agent':
      return agentLine({ name: item.name, text: item.text });
    case 'review':
      return html`<div class="demo-row">
        <div class="demo-title"><span class="demo-id">${item.id}</span>${item.title}</div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <div class="demo-meta">${item.gates}</div>
      </div>`;
    case 'initiative':
      return html`<div class="demo-row">
        <div class="demo-title">${item.name}</div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <progress max="100" value="${item.progress}" aria-label="${`${item.name} progress`}">${item.progress}%</progress>
        <div class="demo-meta"><span>${item.progress}% complete</span><span>${item.meta}</span></div>
      </div>`;
    case 'project':
      return html`<div class="demo-row">
        <div class="demo-title">${item.name}</div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <progress max="100" value="${item.progress}" aria-label="${`${item.name} progress`}">${item.progress}%</progress>
        <div class="demo-meta"><span class="pill">${item.team}</span><span>${item.progress}%</span></div>
      </div>`;
    case 'agentStatus':
      return html`<div class="demo-row">
        <div class="demo-who"><span class="${cx('av', item.avatar)}"></span><span class="demo-title"><strong>${item.name}</strong></span></div>
        <span class="${cx('status', item.tone)}">${item.status}</span>
        <div class="demo-meta"><span class="pill">${item.scope}</span><span>${item.activity}</span></div>
      </div>`;
    default:
      return '';
  }
}

/** Interactive product preview: sidebar tabs switch server-rendered panels. */
function productPreview() {
  return html`<div class="mock hero-mock reveal d4" role="region" aria-label="Product preview">
  <div class="mock-bar"><i></i><i></i><i></i><span class="title" id="demo-title">${demoTabs[0].path}</span></div>
  <div class="mock-body">
    <div class="mock-side" role="tablist" aria-label="Workspace views" data-title-target="demo-title">
      ${demoTabs.map(
        (t, i) => html`<button type="button" class="mock-tab" role="tab" id="${`demo-tab-${t.id}`}" aria-controls="${`demo-panel-${t.id}`}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}" data-title="${t.path}"><span class="sq"></span>${t.label}</button>`
      )}
    </div>
    <div class="mock-main">
      ${demoTabs.map(
        (t, i) => html`<div class="mock-panel" role="tabpanel" id="${`demo-panel-${t.id}`}" aria-labelledby="${`demo-tab-${t.id}`}" tabindex="0"${i === 0 ? '' : raw(' hidden')}>
        <div class="panel-head"><span>${t.heading}</span><span>${t.count}</span></div>
        ${t.items.map(demoItem)}
      </div>`
      )}
    </div>
  </div>
</div>`;
}

const STAGES = [
  { href: '/intake', name: 'Intake', text: 'Capture every request and route it to the right owner.' },
  { href: '/plan', name: 'Plan', text: 'Turn declared intent into initiatives, projects and specs.' },
  { href: '/agents', name: 'Agents', text: 'Delegate whole issues to scoped agent teammates.' },
  { href: '/build', name: 'Build', text: 'Ship changes with review gates and evidence on every write.' },
];

function stagesStrip() {
  return html`<ol class="stages" aria-label="From intent to shipped outcome">
  ${STAGES.map(
    (s, i) => html`<li class="${`d${i + 1}`}" data-reveal><a class="stage" href="${s.href}">
      <span class="stage-n">${String(i + 1).padStart(2, '0')}</span>
      <span class="stage-name">${s.name}</span>
      <span class="stage-text">${s.text}</span>
    </a></li>`
  )}
</ol>`;
}

const RECEIPT = [
  { key: 'intent', val: 'declared', note: 'intents/artifact-digests.md' },
  { key: 'contract', val: 'satisfied', note: '3/3 gates' },
  { key: 'evidence', val: 'observed', note: 'sha256:9f2c…e41a' },
  { key: 'review', val: 'approved', note: '1 person · 1 agent' },
  { key: 'outcome', val: 'shipped', note: 'cycle-144' },
];

function receiptMock() {
  return mockWindow({
    title: 'receipt · SFX-8819 · retain-artifact-digests',
    body: html`<div class="receipt">
      ${RECEIPT.map(
        (r) => html`<div class="receipt-row"><span class="receipt-key">${r.key}</span><span class="receipt-ok">✓</span><span class="receipt-val">${r.val}<span class="muted">${r.note}</span></span></div>`
      )}
      <div class="receipt-foot"><span>5/5 checks observed</span><span>retained · digest verified</span></div>
    </div>`,
  });
}

function orbit() {
  return raw(`<svg class="orbit-svg d2" data-reveal viewBox="0 0 400 400" role="img" aria-label="Agents orbiting a shared core">
  <defs>
    <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#b9bfff"/>
      <stop offset="60%" stop-color="#5e6ad2"/>
      <stop offset="100%" stop-color="#2a2f6b"/>
    </radialGradient>
  </defs>
  <circle class="ring" cx="200" cy="200" r="70"/>
  <circle class="ring" cx="200" cy="200" r="120"/>
  <circle class="ring" cx="200" cy="200" r="170"/>
  <circle class="draw" cx="200" cy="200" r="145"/>
  <g class="pulse-core"><circle class="core" cx="200" cy="200" r="34"/></g>
  <g class="spin"><circle class="sat" cx="270" cy="200" r="7"/></g>
  <g class="spin rev"><circle class="sat2" cx="200" cy="80" r="6"/></g>
  <g class="spin slow"><circle class="sat3" cx="30" cy="200" r="5"/></g>
</svg>`);
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
<header class="hero">
  <div class="wrap">
    <span class="eyebrow reveal"><span class="dot"></span>Now with agent-native workflows</span>
    <h1 class="reveal d1">The product development<br><span class="grad">system for teams and agents</span></h1>
    <p class="sub reveal d2">Purpose-built for planning and building products. SideFX gives humans and agents one shared system — from intent to shipped outcome.</p>
    <div class="hero-cta reveal d3">
      <a class="btn primary" href="/get-started">Start building</a>
      <a class="btn ghost" href="/product">See the system</a>
    </div>
    ${productPreview()}
  </div>
</header>

${section({
  id: 'system',
  body: html`
    ${sectionHead({
      kicker: 'The system',
      title: 'One system, from intent to shipped outcome',
      sub: 'SideFX is shaped by the practices of world-class product teams — and designed for workflows shared by humans and agents.',
    })}
    ${featureGrid([
      { icon: 'lines', fig: 'Fig 0.1', title: 'Purpose-built', text: 'Opinionated structure for planning and building — shaped by the principles of teams that ship relentlessly.' },
      { icon: 'orbit', fig: 'Fig 0.2', title: 'Powered by agents', text: 'Designed for workflows shared by humans and agents — from drafting specs to pushing changes end-to-end.' },
      { icon: 'bolt', fig: 'Fig 0.3', title: 'Designed for speed', text: 'Reduces noise and restores momentum, so teams and agents ship with high velocity and focus.' },
    ])}
    ${stagesStrip()}
  `,
})}

${section({
  id: 'agents',
  body: html`<div class="orbit-wrap">
    <div class="copy" data-reveal>
      <div class="kicker">Agents in the loop</div>
      <h3>Humans and agents, one shared system</h3>
      <p>Agents work alongside you as teammates. Delegate entire issues, or work on complex tasks together — every outcome routed, evidenced and retained.</p>
      <ul>
        <li>Watcher profiles route outcomes to the right worker</li>
        <li>Every capability resolves to a declared document</li>
        <li>Evidence is observed, not assumed</li>
      </ul>
      <a class="text-link" href="/agents">Meet your agent teammates</a>
    </div>
    ${orbit()}
  </div>`,
})}

${section({
  id: 'evidence',
  body: html`<div class="split reverse">
    <div class="split-copy" data-reveal>
      <div class="kicker">Evidence</div>
      <h3>Evidence is observed, not assumed</h3>
      <p>Every issue carries a receipt: the intent it came from, the contract it had to satisfy, the evidence that was actually observed and who approved it — whether a person or an agent did the work.</p>
      <ul class="checklist">
        <li>Gates pass on observed evidence, never on a status change</li>
        <li>Artifact digests are retained on every write</li>
        <li>Gaps are shown as gaps, so reviews focus where they matter</li>
      </ul>
      <a class="text-link" href="/method">Read the SideFX Method</a>
    </div>
    <div class="split-visual d2" data-reveal>${receiptMock()}</div>
  </div>`,
})}

${section({
  id: 'craft',
  body: html`<div class="stats" data-reveal>
    <div class="stat"><div class="n">50k+</div><div class="l">product teams</div></div>
    <div class="stat"><div class="n">1</div><div class="l">shared system</div></div>
    <div class="stat"><div class="n">∞</div><div class="l">agents in the loop</div></div>
    <div class="stat"><div class="n">0</div><div class="l">context lost</div></div>
  </div>`,
})}

${section({
  id: 'customers',
  body: quote({
    text: 'You’ll probably build a better product, just because of the craft that using SideFX infuses on your brain.',
    who: 'Staff Software Engineer, OpenAI',
  }),
})}

${ctaBand()}
`;

  return layout(ctx, { body, bodyClass: 'page-home' });
}
