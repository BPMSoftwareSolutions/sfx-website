// @ts-check
/**
 * The requests part of one capability draft's page (contracts/workbench/author/requests v1; the RQ track's): for each
 * check concern, the exact request a check would send, complete in a disclosure with its digest, and the form that
 * proposes it as an OV3 turn (approved in its conversation), or why it cannot be asked now (a kept revision is shown,
 * no SideFX session, a request that cannot be carried whole). Its words are content/workbench-author draft.requests; its
 * styles the requests section of public/css/workbench-author.css.
 */
import { html } from '../../lib/html.js';
import { post } from './forms.js';
import { icon } from './icons.js';
import { fill } from './copy.js';
import { au, paths } from './author.js';

/**
 * @param {any} d ctx.data (workbench/author-view v3 draft) @param {boolean} readOnly a kept revision is shown
 */
export function authorRequests(d, readOnly) {
  const R = au.draft.requests;
  const requests = d.requests.map((/** @type {any} */ r) => {
    const concern = au.draft.concerns[r.concern];
    const act = readOnly
      ? html`<small class="wb-muted">${R.readOnly}</small>`
      : !d.run.canRun
        ? html`<small class="wb-muted">${R.noRun}</small>`
        : !r.fits
          ? html`<small class="wb-au-err">${icon('alert', 'wb-i-xs')}${fill(R.tooLarge, { max: d.limits.objectiveMaxChars })}</small>`
          : post({
              cls: 'wb-inline-form',
              action: paths.authorDraft(d.draft.id),
              intent: 'author-check',
              token: d.token,
              fields: { revision: String(d.draft.revision), concern: r.concern },
              body: html`<button class="wb-btn wb-btn-sm" type="submit">${icon('check-ask', 'wb-i-xs')}${fill(R.ask, { concern })}</button>`,
            });
    return html`<li class="wb-au-request"><details class="wb-au-details"><summary>${au.draft.sections[r.concern]} · ${R.request} <small class="wb-muted">${fill(R.chars, { count: r.chars })}</small></summary><pre class="wb-au-pre">${r.text}</pre><p class="wb-muted">${R.requestDigest} <code>${r.digest}</code></p></details>${act}</li>`;
  });
  return html`<p class="wb-muted">${R.lede}</p>
    <ul class="wb-au-requests">${requests}</ul>`;
}
