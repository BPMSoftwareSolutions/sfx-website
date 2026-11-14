// @ts-check
/**
 * The checks part of one capability draft's page (contracts/workbench/author/checks v1; the EV track's): the checks the
 * person asked for, newest first, each in its drawn state (workbench/authoring-check v1 state) with the facts of its
 * kept evidence: the run and the final call it was read from, what the run executed under (the producer contract and
 * the execution profile it named), the contract as pinned (its schema in a disclosure), the result against it and the
 * consumer minimum, each with why when it is not met, the findings and problems, and the verification record's
 * obligations; then the estate's own result through the shared outcome card. An empty state of its own. Its words are
 * content/workbench-author draft.checks; its styles the checks section of public/css/workbench-author.css.
 */
import { html, cx } from '../../lib/html.js';
import { fill, fillHtml } from './copy.js';
import { shortDigest, time } from './format.js';
import { outcomeCard } from './outcome/index.js';
import { au, paths } from './author.js';

/** @param {string} digest */
const digest = (digest) => html`<code title="${digest}">${shortDigest(digest)}</code>`;

/** @param {any} d ctx.data (workbench/author-view v3 draft) */
export function authorChecks(d) {
  const K = au.draft.checks;
  const E = K.evidence;
  /** @param {{id: string, revision: string, digest: string}} pin */
  const pinned = (pin) => html`<code>${fill(E.pin, { id: pin.id, revision: pin.revision })}</code> ${digest(pin.digest)}`;
  /** @param {string} label @param {{at: string, keyword: string}[]} findings */
  const findings = (label, findings) => html`<details class="wb-au-details"><summary>${fill(label, { count: findings.length })}</summary><ul class="wb-au-check-findings">${findings.map((f) => html`<li><code>${f.at || '/'}</code> <span class="wb-muted">${f.keyword}</span></li>`)}</ul></details>`;

  const checks = d.checks.map((/** @type {any} */ k, /** @type {number} */ i) => {
    const e = k.evidence;
    if (!e) return item(k, i, '');
    const x = e.execution ?? {};
    const c = e.conformance;
    const m = e.minimum;
    const obligations = e.verification?.obligations ?? [];
    const facts = html`<dl class="wb-au-dl">
        <dt>${E.run}</dt><dd><code>${e.runId}</code></dd>
        <dt>${E.readAt}</dt><dd>${time(e.readAt)}</dd>
        ${e.target ? html`<dt>${E.target}</dt><dd><code>${e.target}</code></dd>` : ''}
        <dt>${E.output}</dt><dd>${digest(e.outputDigest)}</dd>
        ${e.callDigest ? html`<dt>${E.call}</dt><dd>${digest(e.callDigest)}</dd>` : ''}
        ${e.resultDigest ? html`<dt>${E.result}</dt><dd>${digest(e.resultDigest)}</dd>` : ''}
        ${x.resultContract ? html`<dt>${E.contract}</dt><dd>${pinned(x.resultContract)}</dd>` : ''}
        ${x.profile ? html`<dt>${E.profile}</dt><dd>${pinned(x.profile)}</dd>` : ''}
        ${c ? html`<dt>${K.conformance.label}</dt><dd><span class="${cx('wb-au-chip', `is-${c.state}`)}">${K.conformance.state[c.state]}</span>${c.reason ? html` <span class="wb-au-check-why">${K.conformance.reason[c.reason]}</span>` : ''}</dd>` : ''}
        ${m ? html`<dt>${K.minimum.label}</dt><dd><span class="${cx('wb-au-chip', `is-${m.state}`)}">${K.minimum.state[m.state]}</span>${m.reason ? html` <span class="wb-au-check-why">${K.minimum.reason[m.reason]}</span>` : ''}</dd>` : ''}
      </dl>`;
    const detail = html`${e.resultOmitted ? html`<p class="wb-muted">${E.omitted}</p>` : ''}
      ${e.binding === 'exact' && !e.resultOmitted && !c ? html`<p class="wb-muted">${E.unverified}</p>` : ''}
      ${e.snapshot ? html`<details class="wb-au-details"><summary>${fill(E.schema, { id: e.snapshot.id, revision: e.snapshot.revision })}</summary><pre class="wb-au-pre">${JSON.stringify(e.snapshot.schema, null, 2)}</pre></details>` : ''}
      ${c?.errors?.length ? findings(K.conformance.findings, c.errors) : ''}
      ${m?.problems?.length ? findings(K.minimum.problems, m.problems) : ''}
      ${obligations.length
        ? html`<h4 class="wb-au-check-sub">${E.obligations}</h4><ul class="wb-au-check-obligations">${obligations.map((/** @type {any} */ o) => html`<li><code>${o.id}</code><span class="${cx('wb-au-chip', `is-${o.state}`)}">${E.obligation[o.state]}</span>${o.evidence.map((/** @type {any} */ r) => html`<small class="wb-muted">${fill(E.claim, { pointer: r.pointer })}</small>`)}</li>`)}</ul>`
        : ''}`;
    return item(k, i, html`${facts}${detail}`);
  });
  return checks.length ? html`<ul class="wb-au-checks">${checks}</ul>` : html`<p class="wb-muted">${K.empty}</p>`;

  /** @param {any} k @param {number} i @param {unknown} body */
  function item(k, i, body) {
    return html`<li class="${cx('wb-au-check', `is-${k.state}`)}">
      <p class="wb-au-check-h"><b>${au.draft.sections[k.concern]}</b><span class="${cx('wb-au-chip', `is-${k.state}`)}">${fill(K.state[k.state], { revision: k.revision })}</span><small class="wb-muted">${fillHtml(K.asked, { at: time(k.requestedAt), revision: k.revision })}</small><a href="${paths.conversation(k.conversationId)}">${K.open}</a></p>
      ${body}
      ${k.outcome ? outcomeCard(k.outcome, { id: `wb-au-out-${i}` }) : ''}
    </li>`;
  }
}
