// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, section, sectionHead, featureGrid, checklist, ctaBand, icon } from '../components.js';
import { roles } from '../../content/careers.js';

const HOW_WE_WORK = [
  { icon: 'doc', fig: '01', title: 'Write it down', text: 'We plan from written intent and make decisions in documents, so context survives time zones and handoffs.' },
  { icon: 'users', fig: '02', title: 'Own the outcome', text: 'Everyone owns problems end to end — from the first sketch of intent to the evidence that it shipped.' },
  { icon: 'agent', fig: '03', title: 'Agents on the team', text: 'We build with agents in the loop every day, which keeps us close to the problems our customers have.' },
  { icon: 'spark', fig: '04', title: 'Craft over ceremony', text: 'Fewer meetings, smaller changes, higher standards. We protect time for deep work.' },
];

const LOOK_FOR = [
  'You care about the details people feel but rarely notice',
  'You write clearly and think in systems',
  'You ship in small, reviewable steps',
  'You’re curious about how agents change the way software gets built',
  'You leave things better than you found them',
];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`
${pageHero({
  kicker: 'Careers',
  title: 'Help build the system that builds products',
  sub: 'We’re a small team building how people and agents will plan and ship software together. If that problem keeps you up at night, we should talk.',
  actions: [{ href: '#open-roles', label: 'See open roles' }],
})}

${section({
  className: 'c-work',
  label: 'How we work',
  body: html`
  ${sectionHead({ kicker: 'How we work', title: 'A small team with a big system' })}
  ${featureGrid(HOW_WE_WORK, { cols: 4 })}`,
})}

${section({
  className: 'c-lookfor',
  label: 'What we look for',
  body: html`<div class="split">
    <div class="split-copy" data-reveal>
      <div class="kicker">What we look for</div>
      <h3>People who build with care</h3>
      <p>Titles matter less than taste, judgment and follow-through. These are the traits we see in people who thrive here.</p>
    </div>
    <div class="split-visual d2" data-reveal><div class="c-note-card">${checklist(LOOK_FOR)}</div></div>
  </div>`,
})}

<section id="open-roles" class="section c-roles-section" aria-labelledby="open-roles-title">
  <div class="wrap">
    <div class="sec-head" data-reveal>
      <div class="kicker">Open roles</div>
      <h2 id="open-roles-title">${roles.length === 1 ? 'One open role' : `${roles.length} open roles`}</h2>
      <p>All roles are remote-friendly. Select a role to read more.</p>
    </div>
    <div class="c-roles">
      ${roles.map(
        (r) => html`<details class="c-role" id="role-${r.slug}" data-reveal>
        <summary>
          <span class="c-role-title">${r.title}</span>
          <span class="c-role-meta">${r.team} · ${r.location} · ${r.type}</span>
          <span class="c-role-chevron" aria-hidden="true">${icon('arrow')}</span>
        </summary>
        <div class="c-role-body">
          <p class="c-role-summary">${r.summary}</p>
          <div class="c-role-cols">
            <div><h3>What you’ll do</h3>${checklist(r.responsibilities)}</div>
            <div><h3>What you’ll bring</h3>${checklist(r.requirements)}</div>
          </div>
          <a class="btn primary" href="/contact?topic=careers&amp;role=${r.slug}">Apply for this role</a>
        </div>
      </details>`
      )}
    </div>
  </div>
</section>

${ctaBand({
  title: 'Don’t see your role?',
  sub: 'We’re always glad to meet people who care about craft. Tell us what you’d like to work on.',
  primary: { href: '/contact?topic=careers', label: 'Introduce yourself' },
  secondary: { href: '/about', label: 'About SideFX' },
})}`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
