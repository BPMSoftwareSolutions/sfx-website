// @ts-check
/**
 * Lead-form page sections. Fields render from the lead-form contracts (src/content/forms.js);
 * every word around them (hints, buttons, legal line, asides, per-topic heroes) comes from the
 * page content. Contracts: contracts/content/features/{get-started-form,contact-form}.schema.json
 */
import { html, raw } from '../../lib/html.js';
import { pageHero, icon } from '../components.js';
import { forms, topics } from '../../content/forms.js';
import { findRole } from '../../content/careers.js';
import { formState, renderField, hiddenField, honeypot, tokenField, errorSummary, formNotice } from '../forms.js';
import { rich } from '../blocks/rich.js';

/** Field presentation (not copy): autocomplete hints, grid placement, textarea rows. */
const GET_STARTED_FIELDS = /** @type {Record<string, import('../forms.js').FieldOptions>} */ ({
  name: { autocomplete: 'name', className: 'c-half' },
  email: { autocomplete: 'email', className: 'c-half' },
  company: { autocomplete: 'organization', className: 'c-half' },
  role: { className: 'c-half' },
  teamSize: { className: 'c-half' },
  useCase: { rows: 4 },
  updates: {},
});

const CONTACT_FIELDS = /** @type {Record<string, import('../forms.js').FieldOptions>} */ ({
  name: { autocomplete: 'name', className: 'c-half' },
  email: { autocomplete: 'email', className: 'c-half' },
  company: { autocomplete: 'organization', className: 'c-half' },
  topic: { labels: /** @type {Record<string, string>} */ ({ ...topics }), className: 'c-half' },
  teamSize: { className: 'c-half' },
  message: { rows: 6 },
});

/**
 * @typedef {import('../blocks/rich.js').Rich} Rich
 * @param {{label: string, hints: Record<string, string>, submit: string, legal: Rich, asideTitle: string, nextSteps: {title: string, text: string}[], asideNote: Rich}} p
 * @param {import('../blocks/index.js').Env} env
 */
export function getStartedForm(p, env) {
  const form = formState(env.ctx.form);
  const defs = forms.getStarted;
  /** @param {string} name */
  const opts = (name) => ({ ...(GET_STARTED_FIELDS[name] ?? {}), ...(p.hints[name] ? { hint: p.hints[name] } : {}) });
  return html`<section class="section c-form-section" aria-label="${p.label}">
  <div class="wrap">
    <div class="form-layout">
      <form class="form" method="post" action="${env.ctx.path}" novalidate>
        ${formNotice(form.notice)}
        ${errorSummary(form.errors, defs)}
        <div class="c-fields">
          ${Object.entries(defs).map(([name, def]) => renderField(name, def, form, opts(name)))}
        </div>
        ${honeypot()}
        ${tokenField(form.token)}
        <div class="form-actions">
          <button class="btn primary" type="submit">${p.submit}</button>
        </div>
        <p class="form-legal">${rich(p.legal)}</p>
      </form>
      <aside class="form-aside" aria-labelledby="next-title">
        <h2 id="next-title" class="c-aside-title">${p.asideTitle}</h2>
        <ol class="c-next">
          ${p.nextSteps.map(
            (s, i) => html`<li>
            <span class="c-next-n" aria-hidden="true">${i + 1}</span>
            <div><h3>${s.title}</h3><p>${s.text}</p></div>
          </li>`
          )}
        </ol>
        <div class="c-aside-note">
          ${icon('message')}
          <p>${rich(p.asideNote)}</p>
        </div>
      </aside>
    </div>
  </div>
</section>`;
}

/** @param {unknown[]} items @param {string} sep whitespace between items (formatting only) */
const joined = (items, sep) => items.flatMap((it, i) => (i ? [raw(sep), it] : [it]));

/**
 * The server decides the form state, including the /contact?topic=&role= prefill (src/app.js);
 * this feature only renders it and never reads the query string.
 * @param {{label: string, heroes: Record<string, {kicker: string, title: string, sub: string}>, messageHints: Record<string, string>, applyingLabel: string, submit: string, legal: Rich, expectTitle: string, expect: {icon: string, title: string, text: string}[], linksTitle: string, links: {href: string, label: string}[]}} p
 * @param {import('../blocks/index.js').Env} env
 */
export function contactForm(p, env) {
  const form = formState(env.ctx.form);
  const defs = forms.contact;

  const topic = Object.hasOwn(topics, form.values.topic ?? '') ? /** @type {string} */ (form.values.topic) : 'sales';
  form.values.topic = topic;
  const hero = p.heroes[topic] ?? p.heroes.sales;
  const role = topic === 'careers' ? findRole(form.values.position ?? '') : undefined;
  const messageOpts = { ...CONTACT_FIELDS.message, hint: p.messageHints[topic] };

  return html`${pageHero({ kicker: hero.kicker, title: hero.title, sub: hero.sub })}
<section class="section c-form-section" aria-label="${p.label}">
  <div class="wrap">
    <div class="form-layout">
      <form class="form" method="post" action="${env.ctx.path}" novalidate>
        ${formNotice(form.notice)}
        ${errorSummary(form.errors, defs)}
        ${role &&
        html`<div class="c-applying">
          ${icon('users')}
          <p>${p.applyingLabel} <strong>${role.title}</strong> <span class="c-applying-meta">${role.team} · ${role.location}</span></p>
        </div>`}
        <div class="c-fields">
          ${Object.entries(defs).map(([name, def]) => {
            if (def.type === 'hidden') return form.values[name] ? hiddenField(name, form.values[name]) : '';
            return renderField(name, def, form, name === 'message' ? messageOpts : CONTACT_FIELDS[name] ?? {});
          })}
        </div>
        ${honeypot()}
        ${tokenField(form.token)}
        <div class="form-actions">
          <button class="btn primary" type="submit">${p.submit}</button>
        </div>
        <p class="form-legal">${rich(p.legal)}</p>
      </form>
      <aside class="form-aside" aria-labelledby="expect-title">
        <h2 id="expect-title" class="c-aside-title">${p.expectTitle}</h2>
        <ul class="c-expect">
          ${joined(
            p.expect.map((e) => html`<li>${icon(e.icon)}<div><h3>${e.title}</h3><p>${e.text}</p></div></li>`),
            '\n          '
          )}
        </ul>
        <div class="c-aside-links">
          <h3>${p.linksTitle}</h3>
          ${joined(
            p.links.map((l) => html`<a href="${l.href}">${l.label} ${icon('arrow')}</a>`),
            '\n          '
          )}
        </div>
      </aside>
    </div>
  </div>
</section>`;
}
