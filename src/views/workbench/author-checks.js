// @ts-check
/**
 * The checks part of one capability draft's page (contracts/workbench/author/checks v1; the EV track's): the checks the
 * person asked for, newest first, each in its drawn state (workbench/authoring-check v1 state) with the facts of its
 * kept evidence and the estate's own result through the shared outcome card; an empty state of its own. Its words are
 * content/workbench-author draft.checks; its styles the checks section of public/css/workbench-author.css.
 */
import { html, cx } from '../../lib/html.js';
import { fill, fillHtml } from './copy.js';
import { shortDigest, time } from './format.js';
import { outcomeCard } from './outcome/index.js';
import { au, paths } from './author.js';

/** @param {any} d ctx.data (workbench/author-view v3 draft) */
export function authorChecks(d) {
  const K = au.draft.checks;
  const checks = d.checks.map((/** @type {any} */ k, /** @type {number} */ i) => {
    const e = k.evidence;
    const E = K.evidence;
    const facts = e
      ? html`<dl class="wb-au-dl">
          <dt>${E.run}</dt><dd><code>${e.runId}</code></dd>
          <dt>${E.readAt}</dt><dd>${time(e.readAt)}</dd>
          ${e.target ? html`<dt>${E.target}</dt><dd><code>${e.target}</code></dd>` : ''}
          <dt>${E.output}</dt><dd><code title="${e.outputDigest}">${shortDigest(e.outputDigest)}</code></dd>
          ${e.callDigest ? html`<dt>${E.call}</dt><dd><code title="${e.callDigest}">${shortDigest(e.callDigest)}</code></dd>` : ''}
          ${e.resultDigest ? html`<dt>${E.result}</dt><dd><code title="${e.resultDigest}">${shortDigest(e.resultDigest)}</code></dd>` : ''}
        </dl>${e.resultOmitted ? html`<p class="wb-muted">${E.omitted}</p>` : ''}`
      : '';
    return html`<li class="${cx('wb-au-check', `is-${k.state}`)}">
      <p class="wb-au-check-h"><b>${au.draft.sections[k.concern]}</b><span class="${cx('wb-au-chip', `is-${k.state}`)}">${fill(K.state[k.state], { revision: k.revision })}</span><small class="wb-muted">${fillHtml(K.asked, { at: time(k.requestedAt), revision: k.revision })}</small><a href="${paths.conversation(k.conversationId)}">${K.open}</a></p>
      ${facts}
      ${k.outcome ? outcomeCard(k.outcome, { id: `wb-au-out-${i}` }) : ''}
    </li>`;
  });
  return checks.length ? html`<ul class="wb-au-checks">${checks}</ul>` : html`<p class="wb-muted">${K.empty}</p>`;
}
