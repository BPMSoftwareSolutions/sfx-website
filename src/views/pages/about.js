// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, checklist, ctaBand } from '../components.js';

const BEFORE = [
  'Requests scattered across chat, email and hallway conversations',
  'Specs in one tool, status in another, decisions in someone’s head',
  'Agents running in browser tabs with no shared context',
  '“Done” means whatever the last person said it meant',
];

const AFTER = [
  'One intake that captures every request and routes it',
  'Intent, plans and specs declared where the work happens',
  'Agents working as scoped teammates in the same system',
  'Every outcome backed by evidence and a receipt',
];

const PRINCIPLES = [
  { icon: 'target', fig: 'Value 01', title: 'Intent before activity', text: 'We write down what should change and why before we build. It keeps us honest about what matters.' },
  { icon: 'receipt', fig: 'Value 02', title: 'Evidence over assertion', text: 'We trust what we can observe. Claims are welcome; receipts are better.' },
  { icon: 'agent', fig: 'Value 03', title: 'Agents are teammates', text: 'Agents deserve clear scope, good context and real review — the same things people need to do great work.' },
  { icon: 'spark', fig: 'Value 04', title: 'Craft compounds', text: 'Small details, done well and done consistently, add up to software people love to use every day.' },
  { icon: 'clock', fig: 'Value 05', title: 'Calm by design', text: 'Good tools reduce noise. We design for focus, momentum and fewer interruptions.' },
  { icon: 'users', fig: 'Value 06', title: 'Small teams, high leverage', text: 'We believe a focused team with the right system can outbuild organisations many times its size.' },
];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'About',
  title: 'Building the system that builds products',
  sub: 'Product development is becoming a collaboration between people and agents. SideFX exists to keep that collaboration coherent — from intent to shipped outcome.',
})}

${section({
  className: 'c-mission',
  label: 'Mission',
  body: html`<p class="c-mission-text" data-reveal>Our mission is to give every product team — <span class="c-hl">people and agents alike</span> — one shared system for turning intent into outcomes they can stand behind.</p>`,
})}

${section({
  className: 'c-why',
  label: 'Why now',
  body: html`
  ${sectionHead({
    kicker: 'Why now',
    title: 'More hands on the work. Less shared context.',
    sub: 'Agents can draft specs, triage requests and push changes end to end. But most teams bolt them onto tools that were built for a different era — and the result is more activity with less clarity. We think the system itself has to change.',
  })}
  <div class="c-compare">
    <div class="c-compare-col" data-reveal>
      <h3>Without a shared system</h3>
      <ul class="c-compare-list c-minus">${BEFORE.map((b) => html`<li>${b}</li>`)}</ul>
    </div>
    <div class="c-compare-col c-compare-after d2" data-reveal>
      <h3>With SideFX</h3>
      ${checklist(AFTER)}
    </div>
  </div>`,
})}

${section({
  className: 'c-values',
  label: 'What we believe',
  body: html`
  ${sectionHead({ kicker: 'What we believe', title: 'Principles that shape the product — and the company' })}
  ${featureGrid(PRINCIPLES, { cols: 3 })}`,
})}

${section({
  className: 'c-how',
  label: 'How we work',
  body: html`<div class="split">
    <div class="split-copy" data-reveal>
      <div class="kicker">How we work</div>
      <h3>We build SideFX the way we hope you’ll use it</h3>
      <p>Written intent before code. Small, reviewable changes. Agents in the loop with clear scope. Evidence attached to every release. If a practice doesn’t help us ship better work, we drop it.</p>
      <p><a class="c-text-link" href="/method">Read the SideFX Method →</a></p>
    </div>
    <div class="split-visual d2" data-reveal>
      <div class="c-note-card">
        <div class="c-note-head"><span class="kicker">Working agreements</span></div>
        <ol class="c-note-list">
          <li><span>01</span>Decisions are written down where the work lives.</li>
          <li><span>02</span>Every change can be traced to an intent.</li>
          <li><span>03</span>Review is for evidence, not opinions.</li>
          <li><span>04</span>We remove process that no longer earns its keep.</li>
        </ol>
      </div>
    </div>
  </div>`,
})}

${section({
  className: 'c-join',
  label: 'Join us',
  body: html`<div class="c-banner" data-reveal>
    <div>
      <h2>Want to help build it?</h2>
      <p>We’re a small team looking for people who care about craft and want to shape how products get built next.</p>
    </div>
    <a class="btn ghost" href="/careers">See open roles</a>
  </div>`,
})}

${ctaBand()}`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
