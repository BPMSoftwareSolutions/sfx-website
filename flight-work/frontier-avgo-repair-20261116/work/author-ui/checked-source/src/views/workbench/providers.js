// @ts-check
/**
 * The Providers tab (docs/gcp-integration-plan.md M1, screen 14, GD10, section 6.9): every declared provider as its
 * latest stored inspection shows it, always with its provenance (whose read it is, when, the answer's digest; "you"
 * when the read was the viewer's own, W3), or "not read yet" before the first read (X8). "Read from the registry"
 * is a post, offered when the viewer can read (their own SideFX session, sign-in on); otherwise the tab says why.
 * Viewing the tab reads nothing: the reads are the posts.
 *
 * The result sets render generically, as rows of what the registry answered, under the name it answered them by:
 * this view names no section and no field (X1). The verifications (scenario verdicts, the first experiment, the
 * access checks) come from the retained outputs of runs the viewer approved, and no conversation links them yet, so
 * each says no retained verification is readable here (X8).
 * ctx.data: contracts/workbench/view.schema.json#/$defs/networkProviders.
 *
 * Forms (test/helpers/workbench-forms.js finds them by these): inspect, posting to the Providers tab with a hidden
 * provider field, one per declared provider (./forms.js post()).
 */
import { html } from '../../lib/html.js';
import { machineryCopy } from '../../content/workbench.js';
import { fill, fillHtml } from './copy.js';
import { icon } from './icons.js';
import { post } from './forms.js';
import { emptyState } from './lists.js';
import { time, shortDigest } from './format.js';
import { paths } from './shell.js';

/** The anchor of a provider's section. @param {string} id */
const anchor = (id) => `wbm-provider-${id}`;

/** A provider's state as a tag. @param {'read'|'not-read'} state */
const stateTag = (state) => html`<span class="${state === 'read' ? 'wbm-tag' : 'wbm-tag wbm-tag-muted'}">${machineryCopy.providers.state[state]}</span>`;

/** Whose read it is, and when (GD10). @param {any} i the view's inspection */
const provenance = (i) => fillHtml(i.own ? machineryCopy.providers.readByYou : machineryCopy.providers.readBy, { time: time(i.readAt), name: i.capturedBy });

/** One declared provider in the list at the top: a link to its section. @param {any} item */
function card(item) {
  const m = machineryCopy.providers;
  return html`<li><a class="wbm-prov-card" href="#${anchor(item.id)}">
    <span class="wb-pc-ico">${icon('layers', 'wb-i-sm')}</span>
    <b><code>${item.providerId}</code></b>
    <small>${item.inspection ? provenance(item.inspection) : m.state['not-read']}</small>
    ${stateTag(item.state)}
  </a></li>`;
}

/** The read post for one provider. @param {any} d ctx.data @param {any} item */
function readForm(d, item) {
  const m = machineryCopy.providers;
  return html`<div class="wbm-prov-act">
    ${post({
      action: paths.networkProviders(),
      intent: 'inspect',
      token: d.token,
      fields: { provider: item.id },
      body: html`<button class="wb-btn wb-btn-ghost wb-btn-sm" type="submit">${icon('refresh', 'wb-i-sm')}${item.inspection ? m.readAgain : m.read}</button>`,
    })}
    <p class="wbm-hint">${m.readHint}</p>
  </div>`;
}

/** One result set, as answered: its name and its rows (X1). @param {any} s */
function resultSet(s) {
  const m = machineryCopy.providers;
  return html`<div class="wbm-sec">
    <h3>${s.label ?? s.key}</h3>
    ${s.rows.length ? html`<dl class="wbm-dl">${s.rows.map((/** @type {any} */ r) => html`<div><dt>${r.name}</dt><dd>${r.value}</dd></div>`)}</dl>` : html`<p class="wbm-quiet">${m.noRows}</p>`}
    ${s.truncated ? html`<p class="wbm-cut">${icon('info', 'wb-i-xs')}<span>${m.sectionTruncated}</span></p>` : ''}
  </div>`;
}

/** What only retained verification runs can show, and that none is linked (X8). */
function verifications() {
  const m = machineryCopy.providers;
  return html`<div class="wbm-verif">
    <h3>${m.verifications}</h3>
    <p class="wbm-quiet">${m.verificationsLede}</p>
    <ul class="wbm-verif-list">${[m.scenarios, m.experiment, m.access].map((label) => html`<li>${icon('shield', 'wb-i-sm')}<b>${label}</b><span>${m.noVerification}</span></li>`)}</ul>
  </div>`;
}

/** One declared provider: its provenance, the read post, what its latest inspection answered. @param {any} d @param {any} item */
function providerSection(d, item) {
  const m = machineryCopy.providers;
  const i = item.inspection;
  const id = anchor(item.id);
  return html`<section class="wbm-prov" id="${id}" aria-labelledby="${id}-h">
    <div class="wbm-prov-head">
      <span class="wb-pc-ico">${icon('layers', 'wb-i-sm')}</span>
      <div class="wbm-prov-name">
        <h2 id="${id}-h"><code>${item.providerId}</code></h2>
        <p class="wbm-prov-meta">${i ? provenance(i) : m.state['not-read']}</p>
      </div>
      ${stateTag(item.state)}
    </div>
    ${i
      ? html`<div class="wb-receipts">
          <span class="wb-rc" title="${i.digest}">${icon('shield', 'wb-i-xs')}${m.digest} <code>${shortDigest(i.digest)}</code><button class="wb-copy" type="button" data-copy="${i.digest}" hidden aria-label="${m.copyDigest}">${icon('copy', 'wb-i-xs wb-copy-i')}${icon('check', 'wb-i-xs wb-copied-i')}</button></span>
          ${i.own ? '' : html`<span class="wb-rc">${icon('user', 'wb-i-xs')}${fill(m.theirs, { name: i.capturedBy })}</span>`}
        </div>`
      : html`<p class="wbm-unread">${icon('info', 'wb-i-sm')}<span>${m.notRead}</span></p>`}
    ${d.providers.canRead ? readForm(d, item) : ''}
    ${i?.truncated ? html`<div class="wb-note wb-note-warn wbm-gap">${icon('alert', 'wb-i-sm')}<div class="wb-note-body"><p>${m.truncated}</p></div></div>` : ''}
    ${i ? (i.sections.length ? html`<div class="wbm-secs">${i.sections.map(resultSet)}</div>` : html`<p class="wbm-quiet wbm-gap">${m.noSections}</p>`) : ''}
    ${verifications()}
  </section>`;
}

/**
 * The Providers tab's body, below the network's head and tabs.
 * @param {any} d ctx.data (token, providers)
 */
export function providersBody(d) {
  const m = machineryCopy.providers;
  const p = d.providers;
  return html`<p class="wbm-tab-lede">${m.lede}</p>
    ${p.canRead ? '' : html`<div class="wb-note wb-note-warn wbm-gap">${icon('lock', 'wb-i-sm')}<div class="wb-note-body"><p>${m.cannot[p.reason ?? 'needs-identity']}</p></div></div>`}
    ${p.items.length
      ? html`<ul class="wbm-prov-list" aria-label="${m.listLabel}">${p.items.map(card)}</ul>${p.items.map((/** @type {any} */ item) => providerSection(d, item))}`
      : html`<div class="wbm-gap">${emptyState('layers', m.emptyTitle, m.emptyText)}</div>`}`;
}
