// @ts-check
/**
 * The capability drafts (/admin/workbench/author; docs/capability-authoring-port-assessment.md): the person's drafts,
 * newest change first, each with its capability, profile, revision, candidate digest and state; a form that starts an
 * empty draft, and one that imports a delivered authoring document as JSON (refused whole, with the members the grammar
 * does not declare named, never cut to fit). The empty state and the identity a draft needs are stated, never blank.
 * ctx.data: contracts/workbench/author-view.schema.json#/$defs/list.
 */
import { html } from '../../lib/html.js';
import { post } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';
import { fill, fillHtml } from '../workbench/copy.js';
import { shortDigest, time } from '../workbench/format.js';
import { pageTitle } from '../workbench/shell.js';
import { au, authorPage, field, paths, refused, stateChip, valueOf } from '../workbench/author.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const L = au.list;
  const identity = d.run.reason !== 'needs-identity';
  const full = d.drafts.length >= d.limits.drafts;
  const off = identity && !full ? '' : html` disabled`;
  const create = post({
    cls: 'wb-au-form',
    action: paths.author(),
    intent: 'author-new',
    token: d.token,
    body: html`${field({ id: 'wb-au-new-title', name: 'title', label: L.titleLabel, value: valueOf(d, 'new', 'title', ''), invalid: refused(d, 'new', 'title'), max: d.limits.titleMaxChars, required: true, disabled: !identity || full })}
      <div class="wb-row"><button class="wb-btn wb-btn-primary" type="submit"${off}>${icon('plus', 'wb-i-sm')}${L.create}</button></div>`,
  });
  const imported = post({
    cls: 'wb-au-form',
    action: paths.author(),
    intent: 'author-import',
    token: d.token,
    body: html`${field({ id: 'wb-au-import-title', name: 'title', label: L.titleLabel, value: valueOf(d, 'import', 'title', ''), invalid: refused(d, 'import', 'title'), max: d.limits.titleMaxChars, required: true, disabled: !identity || full })}
      ${field({ id: 'wb-au-import-doc', name: 'document', label: L.importLabel, hint: L.importHint, value: valueOf(d, 'import', 'document', ''), invalid: refused(d, 'import', 'document'), area: true, rows: 8, mono: true, max: d.limits.importMaxChars, required: true, disabled: !identity || full, json: true })}
      ${d.error?.problems?.length ? html`<ul class="wb-au-problems">${d.error.problems.map((/** @type {string} */ p) => html`<li><code>${p}</code></li>`)}</ul>` : ''}
      <div class="wb-row"><button class="wb-btn" type="submit"${off}>${icon('braces', 'wb-i-sm')}${L.import}</button></div>`,
  });
  return authorPage(ctx, {
    title: L.heading,
    top: pageTitle('pencil', L.heading),
    body: html`<div class="wb-page">
      <div class="wb-page-head"><div><p class="wb-kicker">${icon('pencil', 'wb-i-xs')}${au.nav.side}</p><h1>${L.heading}</h1><p class="wb-lede">${L.lede}</p></div></div>
      <div class="wb-au-starts">
        <section class="wb-au-card" aria-labelledby="wb-au-new-h"><h2 id="wb-au-new-h">${L.newHeading}</h2>${create}</section>
        <section class="wb-au-card" aria-labelledby="wb-au-import-h"><h2 id="wb-au-import-h">${L.importHeading}</h2>${imported}</section>
      </div>
      <div class="wb-section-h"><h2>${L.heading}</h2><span class="wb-muted">${fill(L.limit, { count: d.drafts.length, max: d.limits.drafts })}</span></div>
      ${d.drafts.length
        ? html`<div class="wb-au-table-wrap"><table class="wb-au-table">
            <thead><tr><th scope="col">${L.columns.title}</th><th scope="col">${L.columns.capability}</th><th scope="col">${L.columns.revision}</th><th scope="col">${L.columns.updated}</th><th scope="col">${L.columns.state}</th></tr></thead>
            <tbody>${d.drafts.map((/** @type {any} */ s) => html`<tr>
              <th scope="row"><a class="wb-au-link" href="${paths.authorDraft(s.id)}">${s.title}</a>${s.origin ? html`<span class="wb-au-tag">${L.origin[s.origin]}</span>` : ''}</th>
              <td>${s.capabilityId ? html`<code>${s.capabilityId}</code>` : html`<span class="wb-muted">${L.noCapability}</span>`}${s.profile ? html`<small class="wb-au-sub"><code>${s.profile}</code></small>` : ''}</td>
              <td><span title="${s.digest}">${s.revision} <code>${shortDigest(s.digest)}</code></span></td>
              <td>${fillHtml('{time}', { time: time(s.updatedAt) })}</td>
              <td>${stateChip(s.complete, s.diagnostics)}</td>
            </tr>`)}</tbody>
          </table></div>`
        : html`<div class="wb-empty">${icon('pencil', 'wb-i-lg')}<b>${L.empty}</b></div>`}
    </div>`,
  });
}
