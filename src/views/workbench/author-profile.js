// @ts-check
/**
 * The profile part of one capability draft's page (contracts/workbench/author/profile v1; the PR track's): the
 * candidate's profile assessment (unresolved until an approved profile check is verified for this candidate; verified or
 * stale, and why stale, with the profile pin, the candidate and request it was made for, the run and output it was read
 * from and each obligation's state), every earlier assessment as it was made, what became of each answered profile
 * check's delivered definition (kept, or why not), and the request forms its checks use: the grammar's own, or one
 * retained definition of the document's profile id, each with a form that selects it (author-forms; the one in use says
 * so, and a selection that does not apply says why). Its words are content/workbench-author draft.profile; its styles
 * the profile section of public/css/workbench-author.css.
 */
import { html, cx } from '../../lib/html.js';
import { post } from './forms.js';
import { icon } from './icons.js';
import { fill } from './copy.js';
import { shortDigest, time } from './format.js';
import { au, paths } from './author.js';

/** @typedef {{id: string, revision: string, digest: string}} Pin */

/** A digest, short, the whole of it on hover. @param {string} digest */
const digestCode = (digest) => html`<code title="${digest}">${shortDigest(digest)}</code>`;

/** A profile pin: its id and revision, and its digest. @param {Pin} p */
const pinText = (p) => html`<code>${fill(au.draft.profile.forms.profile, { id: p.id, revision: p.revision })}</code> ${digestCode(p.digest)}`;

/**
 * One resolved assessment's facts: what it is about and what it was read from, why it is stale, and its obligations.
 * @param {any} v a resolved profileState @param {string} current the candidate's digest now
 */
function assessed(v, current) {
  const P = au.draft.profile;
  return html`<dl class="wb-au-dl">
      <dt>${P.facts.profile}</dt><dd>${pinText(v.profile)}</dd>
      <dt>${P.facts.candidate}</dt><dd>${digestCode(v.subject.candidateDigest)}</dd>
      <dt>${P.facts.request}</dt><dd>${digestCode(v.subject.requestDigest)}</dd>
      <dt>${P.facts.run}</dt><dd><code>${v.evidence.runId}</code></dd>
      <dt>${P.facts.output}</dt><dd>${digestCode(v.evidence.outputDigest)}</dd>
    </dl>
    ${v.state === 'stale' ? html`<p class="wb-muted">${v.subject.candidateDigest === current ? P.staleWhy.profile : P.staleWhy.candidate}</p>` : ''}
    <h3>${P.facts.obligations}</h3>
    ${v.obligations.length
      ? html`<ul class="wb-au-obligations">${v.obligations.map((/** @type {any} */ o) => html`<li><code>${o.id}</code><span class="${cx('wb-au-chip', `is-${o.state}`)}">${P.facts.obligation[o.state]}</span>${o.evidence.map((/** @type {any} */ e) => html`<code title="${e.outputDigest}">${e.pointer}</code>`)}</li>`)}</ul>`
      : html`<p class="wb-muted">${P.facts.noObligations}</p>`}`;
}

/**
 * @param {any} d ctx.data (workbench/author-view v3 draft) @param {boolean} readOnly a kept revision is shown
 */
export function authorProfile(d, readOnly) {
  const P = au.draft.profile;
  const F = P.forms;
  const D = P.deliveries;
  const v = d.profileVerification;
  const forms = d.forms;
  // The first assessment is the one drawn above (profileVerification); the rest are kept as they were made.
  const earlier = d.profileAssessments.slice(1);
  /** @param {{source: 'grammar'} | {source: 'profile', profile: Pin}} option */
  const current = (option) => (option.source === 'grammar' ? forms.selected.source === 'grammar' : forms.selected.source === 'profile' && forms.selected.profile.id === option.profile.id && forms.selected.profile.revision === option.profile.revision && forms.selected.profile.digest === option.profile.digest);
  /** @param {Record<string, string>} fields */
  const use = (fields) =>
    readOnly
      ? ''
      : post({
          cls: 'wb-inline-form',
          action: paths.authorDraft(d.draft.id),
          intent: 'author-forms',
          token: d.token,
          fields,
          body: html`<button class="wb-btn wb-btn-sm" type="submit">${icon('check', 'wb-i-xs')}${F.use}</button>`,
        });
  /** @param {unknown} label @param {boolean} inUse @param {unknown} form @param {unknown} [detail] */
  const option = (label, inUse, form, detail = '') => html`<li class="${cx('wb-au-forms-opt', inUse && 'is-current')}"><span>${label}</span>${inUse ? html`<span class="wb-au-tag">${F.inUse}</span>` : ''}${detail}${form}</li>`;
  /** @param {string[]} concerns */
  const declares = (concerns) => html`<span class="wb-muted">${concerns.length ? fill(F.concerns, { concerns: concerns.map((c) => au.draft.concerns[/** @type {keyof typeof au.draft.concerns} */ (c)]).join(', ') }) : F.noConcerns}</span>`;
  return html`<div class="wb-au-profile">
      <p class="wb-au-profile-h"><span class="${cx('wb-au-chip', `is-${v.state}`)}">${P.state[v.state]}</span></p>
      <p class="wb-muted">${P.lede}</p>
      ${v.state === 'unresolved' ? '' : assessed(v, d.draft.digest)}
      ${earlier.length
        ? html`<h3>${P.earlier.heading}</h3>
          <p class="wb-muted">${P.earlier.lede}</p>
          <ul class="wb-au-assessments">${earlier.map((/** @type {any} */ a) => html`<li><span class="${cx('wb-au-chip', `is-${a.state}`)}">${P.state[a.state]}</span>${pinText(a.profile)}<span>${P.facts.candidate} ${digestCode(a.subject.candidateDigest)}</span><span>${P.facts.run} <code>${a.evidence.runId}</code></span></li>`)}</ul>`
        : ''}
      ${d.profileDeliveries.length
        ? html`<h3>${D.heading}</h3>
          <p class="wb-muted">${D.lede}</p>
          <ul class="wb-au-deliveries">${d.profileDeliveries.map((/** @type {any} */ x) => html`<li><code>${fill(D.check, { checkId: x.checkId })}</code><span class="${cx('wb-au-chip', `is-${x.outcome}`)}">${D.outcome[x.outcome]}</span>${x.profile ? pinText(x.profile) : ''}${x.outcome === 'retained' ? '' : html`<span class="wb-au-why">${D.why[x.reason ?? x.outcome]}</span>`}</li>`)}</ul>`
        : ''}
      <h3>${F.heading}</h3>
      <p class="wb-muted">${F.lede}</p>
      ${forms.applicable ? '' : html`<p class="wb-au-err">${icon('alert', 'wb-i-xs')}${forms.why === 'not-kept' ? F.notKept : F.notApplicable}</p>`}
      <ul class="wb-au-forms">
        ${option(F.grammar, current({ source: 'grammar' }), use({ source: 'grammar' }))}
        ${forms.retained.map((/** @type {any} */ o) => option(pinText(o.profile), current({ source: 'profile', profile: o.profile }), use({ source: 'profile', profileId: o.profile.id, profileRevision: o.profile.revision, profileDigest: o.profile.digest }), html`${declares(o.concerns)}<span class="wb-muted">${time(o.retainedAt)}</span>`))}
      </ul>
      ${forms.retained.length ? '' : html`<p class="wb-muted">${d.document.profile ? F.none : F.noProfile}</p>`}
    </div>`;
}
