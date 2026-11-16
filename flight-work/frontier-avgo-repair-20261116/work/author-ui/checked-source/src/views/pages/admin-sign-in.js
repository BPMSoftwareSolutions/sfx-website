// @ts-check
/**
 * The admin sign-in page (docs/sfx-api-integration-plan.md, Phase 1): sign in with a SideFX identity, or take
 * the break-glass link while ADMIN_PASSWORD is set. ctx.data: contracts/identity/view.schema.json#/$defs/signIn.
 * The password field is never filled in: only the identifier is kept after a refusal (H5). Copy comes from
 * src/content/identity.json. No inline styles or scripts (the CSP forbids them), and no JavaScript is needed.
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { loadContent } from '../../content/load.js';

/** Sign-in copy (contracts/content/identity.schema.json). */
const copy = loadContent('identity.json');

/** Dispositions that report a state rather than a refusal. */
const INFO = new Set(['signed-out']);

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { action, token, identifier = '', notice, breakGlass } = ctx.data ?? {};
  const back = ctx.data?.return;
  const t = copy.signIn;
  const text = notice ? copy.notices[notice] : undefined;

  const body = html`<div class="sign-in wrap">
  <section class="sign-in-card" aria-labelledby="sign-in-heading">
    <h1 id="sign-in-heading">${t.heading}</h1>
    <p class="sign-in-intro">${t.intro}</p>
    ${text ? html`<p class="form-notice ${INFO.has(notice) ? 'info' : 'error'}" role="${INFO.has(notice) ? 'status' : 'alert'}">${text}</p>` : ''}
    <form class="sign-in-form" method="post" action="${action}">
      <input type="hidden" name="_token" value="${token}">
      ${back ? html`<input type="hidden" name="return" value="${back}">` : ''}
      <div class="field">
        <label for="f-identifier">${t.identifierLabel}</label>
        <input id="f-identifier" name="identifier" type="text" value="${identifier}" maxlength="254" autocomplete="username" required>
      </div>
      <div class="field">
        <label for="f-password">${t.passwordLabel}</label>
        <input id="f-password" name="password" type="password" maxlength="1024" autocomplete="current-password" required>
      </div>
      <button class="btn primary" type="submit">${t.submit}</button>
    </form>
    <p class="sign-in-help"><a href="${t.forgotPassword.href}">${t.forgotPassword.label}</a></p>
    ${breakGlass ? html`<p class="sign-in-alt"><a href="${breakGlass}">${t.breakGlassLink}</a></p>` : ''}
  </section>
  <p class="sign-in-signup">${t.noAccount.text} <a href="${t.noAccount.href}">${t.noAccount.label}</a></p>
</div>`;
  return layout(ctx, { body, noindex: true, styles: ['/css/admin-sign-in.css'] });
}
