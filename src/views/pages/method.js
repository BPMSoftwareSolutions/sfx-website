// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, mockWindow, ctaBand, icon } from '../components.js';

const PIPELINE = [
  { name: 'Intent', icon: 'target', text: 'What should change, and why it matters.' },
  { name: 'Contract', icon: 'doc', text: 'How we’ll know it’s done — checkable, not aspirational.' },
  { name: 'Execution', icon: 'agent', text: 'People and agents do the work inside declared scopes.' },
  { name: 'Evidence', icon: 'receipt', text: 'What actually happened, observed and recorded.' },
  { name: 'Gates', icon: 'gate', text: 'Evidence is checked against the contract.' },
  { name: 'Reviewable output', icon: 'check', text: 'A shipped outcome anyone can verify later.' },
];

const PRINCIPLES = [
  {
    title: 'Start from intent',
    text: 'Write down what should change and why before anyone — person or agent — starts. Intent is the shortest document in the system and the most important one. Work that can’t point to an intent is noise.',
    inSideFX: 'Every issue, project and initiative links to a declared intent.',
  },
  {
    title: 'Contracts make work checkable',
    text: 'Turn “done” into something you can check: acceptance criteria, required evidence, the gates a change must pass. A contract is a promise that can be verified, not a mood.',
    inSideFX: 'Every capability resolves to a declared document, so agents and reviewers work from the same contract.',
  },
  {
    title: 'Delegate with scope',
    text: 'Agents are teammates, and teammates have boundaries. Give each one the access, context and authority the work needs — and nothing more. Clear scope is what makes delegation safe enough to do often.',
    inSideFX: 'Watcher profiles declare which outcomes each person or agent receives; nothing is routed by accident.',
  },
  {
    title: 'Evidence is observed, not assumed',
    text: 'A green checkmark is a claim. Evidence is the artifact behind it: the test run, the diff, the review, the digest. If it wasn’t observed, it isn’t evidence — it’s a gap, and gaps should be visible.',
    inSideFX: 'Receipts record what was observed on every issue, and artifact digests are retained on write.',
  },
  {
    title: 'Review is a gate, not a ceremony',
    text: 'Review exists to decide whether the evidence satisfies the contract. Make it explicit, make it fast and make it count — for agent-authored work and human work alike.',
    inSideFX: 'Projects declare their gates; work can’t be marked done while a gate is open.',
  },
  {
    title: 'Retain what you learn',
    text: 'Every cycle teaches the team something: a decision, a constraint, a better way to phrase a spec. Capture it where the next person — or agent — will find it, instead of letting it evaporate in chat.',
    inSideFX: 'Decisions and outcomes stay attached to the work, so context is never lost between cycles.',
  },
  {
    title: 'Momentum over ceremony',
    text: 'Small batches, short cycles, clear owners. Process should remove friction, not add rituals. When the system carries the bookkeeping, the team can spend its attention on the product.',
    inSideFX: 'Agents handle triage, drafting and status so people can focus on judgment and craft.',
  },
];

const RECEIPT = html`<div class="c-receipt">
  <div class="c-receipt-row"><span class="k">receipt</span><span class="v">SFX-8819 · retain-artifact-digests</span></div>
  <div class="c-receipt-row"><span class="k">intent</span><span class="ok">✓ declared</span><span class="v">intents/artifact-digests.md</span></div>
  <div class="c-receipt-row"><span class="k">contract</span><span class="ok">✓ satisfied</span><span class="v">3 / 3 criteria</span></div>
  <div class="c-receipt-row"><span class="k">execution</span><span class="ok">✓ complete</span><span class="v">agent:sidefx · 2 commits</span></div>
  <div class="c-receipt-row"><span class="k">evidence</span><span class="ok">✓ observed</span><span class="v">sha256:9f2c…e41a</span></div>
  <div class="c-receipt-row"><span class="k">gates</span><span class="ok">✓ passed</span><span class="v">tests · review · digest</span></div>
  <div class="c-receipt-row"><span class="k">review</span><span class="ok">✓ approved</span><span class="v">platform-team</span></div>
</div>`;

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Method',
  title: 'The SideFX Method',
  sub: 'Principles for building products with people and agents — so that every outcome can be traced back to the intent that asked for it.',
})}

${section({
  className: 'c-pipeline-section',
  label: 'From intent to reviewable output',
  body: html`
  ${sectionHead({
    kicker: 'The loop',
    title: 'From intent to reviewable output',
    sub: 'Every piece of work in SideFX moves through the same six stages, whether a person or an agent does it.',
  })}
  <ol class="c-pipeline">
    ${PIPELINE.map(
      (p, i) => html`<li class="c-stage d${(i % 4) + 1}" data-reveal>
      <span class="c-stage-icon">${icon(p.icon)}</span>
      <span class="c-stage-n">${String(i + 1).padStart(2, '0')}</span>
      <h3>${p.name}</h3>
      <p>${p.text}</p>
    </li>`
    )}
  </ol>`,
})}

${section({
  className: 'c-principles-section',
  label: 'Principles',
  body: html`
  ${sectionHead({ kicker: 'Principles', title: 'Seven principles we build by' })}
  <ol class="c-principles">
    ${PRINCIPLES.map(
      (p, i) => html`<li class="c-principle" id="principle-${i + 1}" data-reveal>
      <span class="c-principle-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <div>
        <h3>${p.title}</h3>
        <p>${p.text}</p>
        <p class="c-in-sidefx"><span>In SideFX</span>${p.inSideFX}</p>
      </div>
    </li>`
    )}
  </ol>`,
})}

${section({
  className: 'c-receipt-section',
  label: 'A receipt',
  body: html`<div class="split">
    <div class="split-copy" data-reveal>
      <div class="kicker">What it looks like</div>
      <h3>One receipt per outcome</h3>
      <p>The method isn’t a poster on the wall. Each stage leaves a record, and the records add up to a receipt that anyone can read — today, or during an audit next year.</p>
      <ul class="checklist">
        <li>Missing evidence shows up as a gap, never as a pass</li>
        <li>Receipts read the same for human and agent work</li>
        <li>Digests make every artifact verifiable after the fact</li>
      </ul>
    </div>
    <div class="split-visual d2" data-reveal>${mockWindow({ title: 'sidefx / receipts / SFX-8819', body: RECEIPT })}</div>
  </div>`,
})}

${ctaBand({ title: 'Put the method to work.', sub: 'SideFX carries the bookkeeping, so your team can carry the craft.' })}`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
