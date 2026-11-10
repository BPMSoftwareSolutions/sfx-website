// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, split, ctaBand, mockWindow, agentLine } from '../components.js';
import { stageNav } from '../features/stage-nav.js';

function changeMock() {
  const checks = [
    { state: 'ok', name: 'Unit tests', detail: '128 passed' },
    { state: 'ok', name: 'Contract gates', detail: '3 of 3' },
    { state: 'ok', name: 'Evidence digest', detail: 'sha256:4be1…a07c' },
    { state: 'pending', name: 'Review', detail: 'Platform watcher' },
  ];
  return mockWindow({
    title: 'sidefx / build / SFX-8852',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-mock-head"><span>SFX-8852 · Faster capability launch</span><span class="p-chip prog">In review</span></div>
  <dl class="p-kv">
    <div><dt>branch</dt><dd>sfx-8852-capability-launch</dd></div>
    <div><dt>change</dt><dd>#412 Cache capability manifests at boot <span class="p-diff"><span class="add">+184</span> <span class="del">−62</span></span></dd></div>
  </dl>
  <ul class="p-check p-checks">
    ${checks.map(
      (c) => html`<li class="${c.state}"><span class="p-dot"></span>${c.name}<span class="p-check-note">${c.detail}</span></li>`
    )}
  </ul>
  ${agentLine({ name: 'build-agent', text: 'opened the change, recorded evidence for all three gates and requested review.' })}
</div>`,
  });
}

function flowMock() {
  const flow = [
    { label: 'Issue', state: 'done' },
    { label: 'Branch', state: 'done' },
    { label: 'Change', state: 'done' },
    { label: 'Checks', state: 'done' },
    { label: 'Review', state: 'active' },
    { label: 'Merged', state: 'todo' },
  ];
  return mockWindow({
    title: 'sidefx / build / flow',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <ol class="p-flow">
    ${flow.map((f) => html`<li class="${f.state}"><span class="p-flow-dot"></span><span>${f.label}</span></li>`)}
  </ol>
  <div class="p-mock-foot"><span class="p-chip">Status moved automatically at every step</span></div>
</div>`,
  });
}

function digestMock() {
  const rows = [
    ['capability-manifest.json', 'sha256:4be1…a07c', 'build-agent'],
    ['router/outcome-stream.ts', 'sha256:9f2c…e41a', 'build-agent'],
    ['reports/contract-gates.xml', 'sha256:51ad…0c9e', 'ci'],
    ['release-notes/2026-11.md', 'sha256:c31d…77b0', 'release-agent'],
  ];
  return mockWindow({
    title: 'sidefx / artifacts / SFX-8852',
    className: 'p-mock',
    body: html`<div class="p-mock-body">
  <div class="p-cap-row p-cap-head"><span>Artifact</span><span>Digest</span><span>Written by</span></div>
  ${rows.map(
    ([a, d, w]) => html`<div class="p-cap-row"><span class="p-mono">${a}</span><span class="p-mono p-muted">${d}</span><span class="p-muted">${w}</span></div>`
  )}
  <div class="p-mock-foot"><span class="p-chip ok">Matches reviewed output</span></div>
</div>`,
  });
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Build',
  title: 'From issue to merged change, with the evidence attached',
  sub: 'Branches, pull requests and checks stay linked to the intent behind them. Status updates itself, reviews route to the right people, and every write keeps its digest.',
  actions: [
    { href: '/get-started', label: 'Get started' },
    { href: '#end-to-end', label: 'See the flow', variant: 'ghost' },
  ],
  visual: changeMock(),
})}

${section({
  id: 'linked',
  body: html`${sectionHead({
    kicker: 'Linked end to end',
    title: 'The work and the record of the work, in one place',
    sub: 'Every branch, change and check knows which issue — and which intent — it belongs to.',
  })}
  ${featureGrid([
    {
      icon: 'branch',
      fig: 'Fig 5.1',
      title: 'Issue ↔ branch ↔ change',
      text: 'Start a branch from an issue and SideFX links everything that follows: commits, pull requests, checks and deploys.',
    },
    {
      icon: 'bolt',
      fig: 'Fig 5.2',
      title: 'Status that updates itself',
      text: 'Open a change and the issue moves to in progress. Merge it and the issue closes. Nobody drags cards to keep the board honest.',
    },
    {
      icon: 'eye',
      fig: 'Fig 5.3',
      title: 'Reviews routed by scope',
      text: 'Watcher profiles request reviews from the people who own the code being changed — whether a person or an agent wrote it.',
    },
  ])}`,
})}

${section({
  id: 'end-to-end',
  body: html`${sectionHead({
    kicker: 'Agents in the build',
    title: 'Agents can take it all the way',
    sub: 'From an approved spec to a reviewed change, without anyone copying context between tools.',
  })}
  ${split({
    title: 'Plan, branch, change, check — then ask for review',
    text: 'A delegated issue gives an agent everything it needs: the intent, the spec and the gates it must pass. It opens the branch, makes the change, runs the checks and records the evidence. Your job is the part only you can do — deciding whether it should ship.',
    bullets: [
      'Agents work only inside the repositories their scope allows',
      'Failing checks route back to the agent with the logs attached',
      'Merges wait for every review gate to pass',
    ],
    visual: flowMock(),
  })}
  ${split({
    reverse: true,
    title: 'Artifacts you can verify later',
    text: 'Every artifact written during the work — patches, test reports, exports, release notes — is stored with a content digest on write. Months later you can prove that what shipped is exactly what was reviewed.',
    bullets: [
      'SHA-256 digests recorded the moment an artifact is written',
      'Re-verify any receipt to catch artifacts that changed after review',
      'Digests travel with the receipt into audits and incident reviews',
    ],
    visual: digestMock(),
  })}`,
})}

${section({
  id: 'ship',
  body: html`${sectionHead({
    kicker: 'Ship',
    title: 'Releases that explain themselves',
  })}
  ${featureGrid([
    {
      icon: 'receipt',
      title: 'Release notes from evidence',
      text: html`Notes are assembled from the receipts of the work that shipped — what changed, why, and what proved it. Ours power the <a href="/changelog">changelog</a>.`,
    },
    {
      icon: 'shield',
      title: 'Gates before production',
      text: 'Declare which checks, reviews and evidence a release needs. Nothing reaches production with a gate still open.',
    },
    {
      icon: 'plug',
      title: 'Your pipeline, connected',
      text: html`Bring the source control and CI you already run. See <a href="/integrations">Integrations</a> for what connects today.`,
    },
  ])}`,
})}

${stageNav('/build')}

${ctaBand({
  title: 'Ship with the evidence attached.',
  sub: 'Connect a repository, delegate one issue, and review the receipt it comes back with.',
})}
`;
  return layout(ctx, { body, styles: ['/css/product.css'] });
}
