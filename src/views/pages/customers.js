// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, quote, checklist, steps, icon, ctaBand } from '../components.js';

const USE_CASES = [
  {
    icon: 'layers',
    team: 'Product teams',
    title: 'From scattered requests to a plan everyone trusts',
    text: 'Product teams use SideFX to pull customer feedback, internal asks and bug reports into one intake, then plan from declared intent instead of the loudest thread.',
    points: [
      'Agents triage incoming requests and group them by next action',
      'Specs are drafted from grouped requests, with every source cited',
      'Initiatives and projects stay linked to the intent behind them',
    ],
  },
  {
    icon: 'branch',
    team: 'Platform teams',
    title: 'Delegating real engineering work to agents — safely',
    text: 'Platform and infrastructure teams hand well-scoped issues to agents and keep humans on the decisions that matter, with review gates on every change.',
    points: [
      'Agents work inside declared scopes and capabilities',
      'Review gates block merges until evidence satisfies the contract',
      'Artifact digests make every change verifiable after the fact',
    ],
  },
  {
    icon: 'agent',
    team: 'Agent-first teams',
    title: 'Running a team where agents do most of the typing',
    text: 'Small teams with many agents use SideFX as the shared operating system: who is working on what, which outcomes go where, and what still needs a human.',
    points: [
      'Watcher profiles route each outcome to the right person or agent',
      'Agent outcomes stream to the router as they happen',
      'One timeline shows human and agent work side by side',
    ],
  },
  {
    icon: 'shield',
    team: 'Regulated teams',
    title: 'Audit-ready evidence without the paperwork',
    text: 'Teams that answer to auditors use receipts to show what was intended, what was done, what was observed and who approved it — generated as the work happens.',
    points: [
      'Receipts record intent, contract, evidence and review for every issue',
      'Missing evidence is surfaced as a gap, never assumed',
      'Receipts export cleanly for audits and post-incident reviews',
    ],
  },
];

const PARTNER_STEPS = [
  { title: 'Tell us how you build', text: 'Share your team’s workflow, tools and where agents already help — or don’t yet.' },
  { title: 'Shape the roadmap', text: 'Design partners work directly with the people building SideFX and see changes early.' },
  { title: 'Ship with agents in the loop', text: 'We set up your workspace together and iterate on it as your team adopts it.' },
];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Customers',
  title: 'Teams building with agents in the loop',
  sub: 'Product, platform and regulated teams use SideFX to keep people and agents working from the same intent — and to prove what shipped.',
})}

${section({
  className: 'c-featured-quote',
  label: 'Customer quote',
  body: quote({
    text: 'You’ll probably build a better product, just because of the craft that using SideFX infuses on your brain.',
    who: 'Staff Software Engineer, OpenAI',
  }),
})}

${section({
  className: 'c-usecases-section',
  label: 'How teams use SideFX',
  body: html`
  ${sectionHead({
    kicker: 'How teams use SideFX',
    title: 'One system, shaped to how each team ships',
    sub: 'The same core — intake, planning, agents and build — adapts to very different kinds of teams.',
  })}
  <div class="c-usecases">
    ${USE_CASES.map(
      (u, i) => html`<article class="c-usecase d${(i % 4) + 1}" data-reveal>
      <div class="c-usecase-head">${icon(u.icon)}<span class="c-usecase-team">${u.team}</span></div>
      <h3>${u.title}</h3>
      <p>${u.text}</p>
      ${checklist(u.points)}
    </article>`
    )}
  </div>`,
})}

${section({
  className: 'c-partner',
  label: 'Design partners',
  body: html`
  ${sectionHead({
    kicker: 'Design partners',
    title: 'Build the next version of SideFX with us',
    sub: 'We work closely with a small number of teams who want to shape how people and agents build products together.',
  })}
  ${steps(PARTNER_STEPS)}
  <div class="hero-cta c-partner-cta" data-reveal>
    <a class="btn primary" href="/contact?topic=sales">Become a design partner</a>
    <a class="btn ghost" href="/method">Read the Method</a>
  </div>`,
})}

${ctaBand()}`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
