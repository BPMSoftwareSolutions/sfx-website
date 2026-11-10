// @ts-check
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero, icon } from '../components.js';
import { forms } from '../../content/forms.js';
import { formState, renderField, honeypot, tokenField, errorSummary, formNotice } from '../forms.js';

/** Per-field presentation; every field in forms.getStarted is rendered, in definition order. */
const FIELD_OPTS = /** @type {Record<string, import('../forms.js').FieldOptions>} */ ({
  name: { autocomplete: 'name', className: 'c-half' },
  email: { autocomplete: 'email', className: 'c-half' },
  company: { autocomplete: 'organization', className: 'c-half' },
  role: { className: 'c-half' },
  teamSize: { className: 'c-half' },
  useCase: {
    rows: 4,
    hint: 'Optional — a workflow, a backlog, a recurring chore. It helps us tailor your onboarding.',
  },
  updates: {},
});

const NEXT_STEPS = [
  { title: 'We read your request', text: 'A person on the team reviews every request — no automated scoring.' },
  { title: 'A short onboarding call', text: 'We learn how your team plans and ships today, and where agents could help first.' },
  { title: 'Your workspace, ready to use', text: 'We set up SideFX with your projects, intake channels and a first agent in the loop.' },
];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const form = formState(ctx.form);
  const defs = forms.getStarted;

  const body = html`
${pageHero({
  kicker: 'Early access',
  title: 'Bring your team into SideFX',
  sub: 'We’re opening SideFX to teams in waves. Tell us a little about how you build, and we’ll get you set up with your teams and your agents in one system.',
})}
<section class="section c-form-section" aria-label="Request early access">
  <div class="wrap">
    <div class="form-layout">
      <form class="form" method="post" action="/get-started" novalidate>
        ${formNotice(form.notice)}
        ${errorSummary(form.errors, defs)}
        <div class="c-fields">
          ${Object.entries(defs).map(([name, def]) => renderField(name, def, form, FIELD_OPTS[name] ?? {}))}
        </div>
        ${honeypot()}
        ${tokenField(form.token)}
        <div class="form-actions">
          <button class="btn primary" type="submit">Request early access</button>
        </div>
        <p class="form-legal">By submitting this form you agree to our <a href="/privacy">Privacy policy</a>. We only use your details to respond to your request and, if you opt in, to send occasional product updates.</p>
      </form>
      <aside class="form-aside" aria-labelledby="next-title">
        <h2 id="next-title" class="c-aside-title">What happens next</h2>
        <ol class="c-next">
          ${NEXT_STEPS.map(
            (s, i) => html`<li>
            <span class="c-next-n" aria-hidden="true">${i + 1}</span>
            <div><h3>${s.title}</h3><p>${s.text}</p></div>
          </li>`
          )}
        </ol>
        <div class="c-aside-note">
          ${icon('message')}
          <p>Have a bigger rollout in mind? <a href="/contact?topic=sales">Talk to our team</a>.</p>
        </div>
      </aside>
    </div>
  </div>
</section>`;

  return layout(ctx, { body, styles: ['/css/company.css'] });
}
