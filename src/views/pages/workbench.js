// @ts-check
/**
 * The workbench's public front door, /workbench (docs/workbench-plan.md, WD1): state an objective, and the
 * signed-in workbench (/admin/workbench) takes it from there, through sign-in when needed.
 *
 * The same for every visitor (plan H6, W8): it never reads the session, never calls the API and never shows a
 * viewer. Its only inputs are configuration (ctx.signIn, where Sign in goes) and declared data: the copy
 * (src/content/workbench-front-door.json, contracts/content/workbench-front-door.schema.json), the OV3 entry and
 * the objective bound (src/policy/workbench.json). It claims nothing a run hasn't answered (WD6).
 *
 * The composer is a GET form to the signed-in workbench whose field has no name, so an objective never reaches
 * a URL or a log. Without a script, sending opens the workbench through sign-in. With one
 * (public/js/workbench-door.js), the text is kept in this browser's sessionStorage for the workbench to pick up,
 * the starters fill the composer, and Enter sends. No inline styles or scripts (the CSP forbids them).
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { icon } from '../icons.js';
import { endpoints } from '../../policy/endpoints.js';
import { workbenchPolicy } from '../../policy/workbench.js';
import { frontDoorCopy } from '../../content/workbench.js';

/**
 * The front door's copy (contracts/content/workbench-front-door.schema.json).
 * @typedef {{label: string, href: string}} Link
 * @typedef {{
 *   hero: {title: string, sub: string},
 *   composer: {label: string, placeholder: string, hint: string, send: string},
 *   starters: {label: string, items: {icon: string, title: string, text: string, objective: string}[]},
 *   strip: {name: string, link: string},
 *   note: {text: string, terms: Link, privacy: Link},
 *   how: {kicker: string, title: string, sub: string, steps: {icon: string, title: string, text: string}[]},
 *   cta: {title: string, sub: string, signIn: string, getStarted: Link},
 * }} FrontDoorCopy
 */

/** @type {FrontDoorCopy} */
const t = frontDoorCopy;

/** The in-page anchor of the How it works section. */
const HOW = 'how';

/**
 * The OV3 emblem: rings, a drawing arc, a breathing core and four orbiting satellites. Colors come from the
 * stylesheet (tokens); motion stops under prefers-reduced-motion.
 */
function emblem() {
  return html`<svg class="door-emblem" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="door-core" cx="50%" cy="42%" r="58%"><stop class="door-stop-light" offset="0%"/><stop class="door-stop-accent" offset="55%"/><stop class="door-stop-dark" offset="100%"/></radialGradient>
    <radialGradient id="door-halo" cx="50%" cy="50%" r="50%"><stop class="door-halo-in" offset="0%"/><stop class="door-halo-mid" offset="60%"/><stop class="door-halo-out" offset="100%"/></radialGradient>
  </defs>
  <circle cx="60" cy="60" r="59" fill="url(#door-halo)"/>
  <circle class="door-e-ring" cx="60" cy="60" r="24"/>
  <circle class="door-e-ring" cx="60" cy="60" r="38"/>
  <circle class="door-e-ring door-e-dash" cx="60" cy="60" r="52"/>
  <circle class="door-e-draw" cx="60" cy="60" r="45" transform="rotate(-90 60 60)"/>
  <g class="door-e-core"><circle cx="60" cy="60" r="14" fill="url(#door-core)"/><circle cx="55.5" cy="54.5" r="4.2" fill="#fff" opacity=".22"/></g>
  <g class="door-e-spin door-e-s1"><circle cx="84" cy="60" r="8" fill="currentColor" opacity=".16"/><circle cx="84" cy="60" r="4.2" fill="currentColor"/></g>
  <g class="door-e-spin door-e-s2"><circle cx="60" cy="22" r="7" fill="currentColor" opacity=".14"/><circle cx="60" cy="22" r="3.6" fill="currentColor"/></g>
  <g class="door-e-spin door-e-s3"><circle cx="8" cy="60" r="6.5" fill="currentColor" opacity=".14"/><circle cx="8" cy="60" r="3.2" fill="currentColor"/></g>
  <g class="door-e-spin door-e-s4"><circle cx="60" cy="98" r="7" fill="currentColor" opacity=".14"/><circle cx="60" cy="98" r="3.6" fill="currentColor"/></g>
</svg>`;
}

/** The small OV3 mark of the strip (it shares the emblem's core gradient). */
function miniEmblem() {
  return html`<svg class="door-mini" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle class="door-m-ring" cx="16" cy="16" r="11"/><g class="door-m-core"><circle cx="16" cy="16" r="5.6" fill="url(#door-core)"/></g><g class="door-m-spin"><circle class="door-m-a" cx="27" cy="16" r="2.3"/><circle class="door-m-b" cx="5" cy="16" r="1.9"/></g></svg>`;
}

/** The note under the composer, its {terms} and {privacy} placeholders made links (the contract fixes their order). */
function note() {
  const [before, rest] = t.note.text.split('{terms}');
  const [middle, after] = rest.split('{privacy}');
  return html`${before}<a href="${t.note.terms.href}">${t.note.terms.label}</a>${middle}<a href="${t.note.privacy.href}">${t.note.privacy.label}</a>${after}`;
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const body = html`<section class="door" aria-labelledby="door-title">
  <div class="door-hero">
    ${emblem()}
    <h1 class="door-title" id="door-title">${t.hero.title}</h1>
    <p class="door-sub">${t.hero.sub}</p>
    <form class="door-composer" method="get" action="${endpoints.adminWorkbench}">
      <label class="visually-hidden" for="door-objective">${t.composer.label}</label>
      <textarea class="door-input" id="door-objective" rows="2" maxlength="${workbenchPolicy.limits.objectiveMaxChars}" placeholder="${t.composer.placeholder}" enterkeyhint="send" aria-describedby="door-hint"></textarea>
      <div class="door-bar">
        <span class="door-hint" id="door-hint">${icon('lock', { className: 'door-hint-icon' })}${t.composer.hint}</span>
        <button class="door-send" type="submit" aria-label="${t.composer.send}">${icon('arrow', { className: 'door-send-icon' })}</button>
      </div>
    </form>
    <div class="door-starters" role="group" aria-label="${t.starters.label}">
      ${t.starters.items.map(
        (s) => html`<button class="door-starter" type="button" data-objective="${s.objective}">
        <span class="door-starter-icon">${icon(s.icon, { className: 'door-icon' })}</span>
        <span class="door-starter-title">${s.title}</span>
        <span class="door-starter-text">${s.text}</span>
      </button>`
      )}
    </div>
    <p class="door-strip">${miniEmblem()}<b class="door-strip-name">${t.strip.name}</b><code class="door-strip-entry">${workbenchPolicy.ov3.capability}</code><a class="door-strip-link" href="#${HOW}">${t.strip.link}${icon('arrow', { className: 'door-go-icon' })}</a></p>
    <p class="door-note">${note()}</p>
  </div>
</section>
<section class="section door-how" id="${HOW}" aria-labelledby="door-how-title">
  <div class="wrap">
    <div class="sec-head center" data-reveal>
      <div class="kicker">${t.how.kicker}</div>
      <h2 id="door-how-title">${t.how.title}</h2>
      <p>${t.how.sub}</p>
    </div>
    <ol class="door-steps">
      ${t.how.steps.map(
        (s, i) => html`<li class="door-step d${i + 1}" data-reveal>
        <span class="door-step-head"><span class="door-step-icon">${icon(s.icon, { className: 'door-icon' })}</span><span class="door-step-n">${String(i + 1).padStart(2, '0')}</span></span>
        <h3>${s.title}</h3>
        <p>${s.text}</p>
      </li>`
      )}
    </ol>
  </div>
</section>
<section class="section cta-band door-cta" aria-labelledby="door-cta-title">
  <div class="wrap">
    <div class="sec-head center" data-reveal>
      <h2 id="door-cta-title">${t.cta.title}</h2>
      <p>${t.cta.sub}</p>
    </div>
    <div class="hero-cta" data-reveal>
      ${ctx.signIn ? html`<a class="btn primary" href="${ctx.signIn.href}">${t.cta.signIn}</a>` : ''}
      <a class="btn ${ctx.signIn ? 'ghost' : 'primary'}" href="${t.cta.getStarted.href}">${t.cta.getStarted.label}</a>
    </div>
  </div>
</section>`;
  return layout(ctx, { body, styles: ['/css/workbench-door.css'], scripts: ['/js/workbench-door.js'] });
}
