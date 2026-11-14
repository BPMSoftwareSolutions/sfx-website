// @ts-check
/**
 * The profile part of one capability draft's page (contracts/workbench/author/profile v1; the PR track's): the
 * candidate's profile assessment (unresolved until an approved profile check is verified for this candidate; verified or
 * stale with the profile pin, the run and output it was read from and each obligation's state), and the request forms
 * its checks use: the grammar's own, or one retained definition of the document's profile id, each with a form that
 * selects it (author-forms; the one in use says so). Its words are content/workbench-author draft.profile; its styles
 * the profile section of public/css/workbench-author.css.
 */
import { html, cx } from '../../lib/html.js';
import { post } from './forms.js';
import { icon } from './icons.js';
import { fill } from './copy.js';
import { shortDigest } from './format.js';
import { au, paths } from './author.js';

/**
 * @param {any} d ctx.data (workbench/author-view v3 draft) @param {boolean} readOnly a kept revision is shown
 */
export function authorProfile(d, readOnly) {
  const P = au.draft.profile;
  const F = P.forms;
  const v = d.profileVerification;
  const forms = d.forms;
  const resolved = v.state === 'unresolved'
    ? ''
    : html`<dl class="wb-au-dl">
        <dt>${P.facts.profile}</dt><dd><code>${fill(F.profile, { id: v.profile.id, revision: v.profile.revision })}</code> <code title="${v.profile.digest}">${shortDigest(v.profile.digest)}</code></dd>
        <dt>${P.facts.run}</dt><dd><code>${v.evidence.runId}</code></dd>
        <dt>${P.facts.output}</dt><dd><code title="${v.evidence.outputDigest}">${shortDigest(v.evidence.outputDigest)}</code></dd>
      </dl>
      ${v.obligations.length ? html`<h3>${P.facts.obligations}</h3><ul class="wb-au-obligations">${v.obligations.map((/** @type {any} */ o) => html`<li><code>${o.id}</code><span class="${cx('wb-au-chip', `is-${o.state}`)}">${P.facts.obligation[o.state]}</span></li>`)}</ul>` : ''}`;
  /** @param {{source: 'grammar'} | {source: 'profile', profile: {id: string, revision: string, digest: string}}} option */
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
  /** @param {unknown} label @param {boolean} inUse @param {unknown} form */
  const option = (label, inUse, form) => html`<li class="${cx('wb-au-forms-opt', inUse && 'is-current')}"><span>${label}</span>${inUse ? html`<span class="wb-au-tag">${F.inUse}</span>` : ''}${form}</li>`;
  return html`<div class="wb-au-profile">
      <p class="wb-au-profile-h"><span class="${cx('wb-au-chip', `is-${v.state}`)}">${P.state[v.state]}</span></p>
      <p class="wb-muted">${P.lede}</p>
      ${resolved}
      <h3>${F.heading}</h3>
      <p class="wb-muted">${F.lede}</p>
      ${forms.applicable ? '' : html`<p class="wb-au-err">${icon('alert', 'wb-i-xs')}${F.notApplicable}</p>`}
      <ul class="wb-au-forms">
        ${option(F.grammar, current({ source: 'grammar' }), use({ source: 'grammar' }))}
        ${forms.retained.map((/** @type {any} */ p) => option(html`<code>${fill(F.profile, { id: p.id, revision: p.revision })}</code> <code title="${p.digest}">${shortDigest(p.digest)}</code>`, current({ source: 'profile', profile: p }), use({ source: 'profile', profileId: p.id, profileRevision: p.revision, profileDigest: p.digest })))}
      </ul>
      ${forms.retained.length ? '' : html`<p class="wb-muted">${F.none}</p>`}
    </div>`;
}
