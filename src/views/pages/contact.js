// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, icon } from '../components.js';
import { forms, topics } from '../../content/forms.js';
import { findRole } from '../../content/careers.js';
import { formState, renderField, hiddenField, honeypot, tokenField, errorSummary, formNotice } from '../forms.js';

/** Hero copy per topic; "sales" is the default ("Contact sales"). */
const HERO = /** @type {Record<string, {kicker: string, title: string, sub: string}>} */ ({
  sales: {
    kicker: 'Contact sales',
    title: 'Talk to the SideFX team',
    sub: 'Tell us about your teams, your agents and how you ship today. We’ll show you how SideFX brings them into one system.',
  },
  partnerships: {
    kicker: 'Partnerships',
    title: 'Build with SideFX',
    sub: 'Integrations, agent providers and service partners — tell us what you have in mind.',
  },
  careers: {
    kicker: 'Careers',
    title: 'Introduce yourself',
    sub: 'Tell us about the work you’re proudest of and what you want to build next.',
  },
  press: {
    kicker: 'Press',
    title: 'Press inquiries',
    sub: 'Working on a story about how people and agents build products together? We’d like to hear from you.',
  },
  support: {
    kicker: 'Support',
    title: 'Get help with SideFX',
    sub: 'Describe what you’re seeing and what you expected, and we’ll follow up.',
  },
  other: {
    kicker: 'Contact',
    title: 'Get in touch',
    sub: 'Questions, ideas or feedback — send us a note.',
  },
});

const MESSAGE_HINT = /** @type {Record<string, string>} */ ({
  sales: 'How many teams and agents would use SideFX, and what would you like to improve first?',
  careers: 'A few lines about your experience. Links to your work or portfolio are welcome.',
  support: 'Include what you were doing, what happened and what you expected.',
});

const FIELD_OPTS = /** @type {Record<string, import('../forms.js').FieldOptions>} */ ({
  name: { autocomplete: 'name', className: 'c-half' },
  email: { autocomplete: 'email', className: 'c-half' },
  company: { autocomplete: 'organization', className: 'c-half' },
  topic: { labels: /** @type {Record<string, string>} */ ({ ...topics }), className: 'c-half' },
  teamSize: { className: 'c-half' },
  message: { rows: 6 },
});

/** Accept only well-formed slugs from the query string. @param {unknown} v */
const slugish = (v) => (typeof v === 'string' && /^[a-z0-9-]{1,80}$/.test(v) ? v : '');

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const form = formState(ctx.form);
  const defs = forms.contact;
  const query = ctx.query ?? {};

  // Prefill from the query string (e.g. /contact?topic=careers&role=product-designer) unless already submitted.
  if (form.values.topic === undefined) {
    const qTopic = slugish(query.topic);
    form.values.topic = qTopic && qTopic in topics ? qTopic : 'sales';
  }
  if (form.values.role === undefined) {
    const qRole = slugish(query.role);
    form.values.role = findRole(qRole) ? qRole : '';
  }

  const topic = form.values.topic in topics ? form.values.topic : 'sales';
  const hero = HERO[topic] ?? HERO.sales;
  const role = topic === 'careers' ? findRole(form.values.role) : undefined;
  const messageOpts = { ...FIELD_OPTS.message, hint: MESSAGE_HINT[topic] };

  const body = html`
${pageHero({ kicker: hero.kicker, title: hero.title, sub: hero.sub })}
<section class="section c-form-section" aria-label="Contact form">
  <div class="wrap">
    <div class="form-layout">
      <form class="form" method="post" action="/contact" novalidate>
        ${formNotice(form.notice)}
        ${errorSummary(form.errors, defs)}
        ${role &&
        html`<div class="c-applying">
          ${icon('users')}
          <p>Applying for: <strong>${role.title}</strong> <span class="c-applying-meta">${role.team} · ${role.location}</span></p>
        </div>`}
        <div class="c-fields">
          ${Object.entries(defs).map(([name, def]) => {
            if (def.type === 'hidden') return form.values[name] ? hiddenField(name, form.values[name]) : '';
            return renderField(name, def, form, name === 'message' ? messageOpts : FIELD_OPTS[name] ?? {});
          })}
        </div>
        ${honeypot()}
        ${tokenField(form.token)}
        <div class="form-actions">
          <button class="btn primary" type="submit">Send message</button>
        </div>
        <p class="form-legal">By submitting this form you agree to our <a href="/privacy">Privacy policy</a>. We use your details only to respond to your message.</p>
      </form>
      <aside class="form-aside" aria-labelledby="expect-title">
        <h2 id="expect-title" class="c-aside-title">What to expect</h2>
        <ul class="c-expect">
          <li>${icon('message')}<div><h3>A reply from a person</h3><p>Your message goes to the team, not an autoresponder.</p></div></li>
          <li>${icon('target')}<div><h3>A conversation about your workflow</h3><p>How you take in requests, plan, delegate to agents and review today.</p></div></li>
          <li>${icon('eye')}<div><h3>A walkthrough that fits</h3><p>We’ll show SideFX working on the kind of work your team actually does.</p></div></li>
        </ul>
        <div class="c-aside-links">
          <h3>While you wait</h3>
          <a href="/customers">How teams use SideFX ${icon('arrow')}</a>
          <a href="/method">The SideFX Method ${icon('arrow')}</a>
          <a href="/changelog">What we shipped recently ${icon('arrow')}</a>
        </div>
      </aside>
    </div>
  </div>
</section>`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
