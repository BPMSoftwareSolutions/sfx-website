// @ts-check
/**
 * Declare a capability (/admin/workbench/declare; docs/authoring-flight-foundation.md): a signed-in person writes or
 * pastes a capability's DSL source and either checks it (the estate database compiles it, nothing is written) or
 * declares it there through the estate's own writer. One form, two submit buttons, no client script. The page draws
 * every state the estate database module answers: not configured, ready, and one panel per disposition (compiled,
 * refused, declared, uncertain, unavailable, not-configured), each with its fields. A refusal shows the source again.
 * ctx.data: contracts/workbench/declare-view.schema.json. Words: content/workbench-declare.
 */
import { html, cx } from '../../lib/html.js';
import { declareCopy as W } from '../../content/workbench.js';
import { hidden } from '../workbench/forms.js';
import { icon } from '../workbench/icons.js';
import { fill, fillHtml, ui } from '../workbench/copy.js';
import { crumb, pageTitle, paths, workbenchPage } from '../workbench/shell.js';

const FORM_ID = 'wb-dc-form';

/** @param {string} text the words with {server} and {database} placeholders */
const envNames = (text) => fillHtml(text, { server: html`<code>ESTATE_DATABASE_SERVER</code>`, database: html`<code>ESTATE_DATABASE_NAME</code>` });

/** A labelled value list; an absent value is a dash. @param {Array<[string, unknown]>} rows */
const list = (rows) => html`<dl class="wb-au-dl">${rows.map(([k, v]) => html`<dt>${k}</dt><dd>${v === undefined || v === null || v === '' ? html`<span class="wb-muted">—</span>` : v}</dd>`)}</dl>`;

/** @param {any[]} items the compiler's diagnostics */
function diagnostics(items) {
  const D = W.diagnostics;
  return html`<h3 class="wb-au-check-sub">${D.heading}</h3>${items.length
    ? html`<ul class="wb-au-diags">${items.map((g) => html`<li class="wb-au-diag">${g.code ? html`<code>${g.code}</code>` : ''}<span>${g.message}</span>${g.line !== undefined ? html`<code>${fill(D.line, { line: g.line })}</code>` : ''}</li>`)}</ul>`
    : html`<p class="wb-muted">${D.none}</p>`}`;
}

/**
 * A result panel: tone, icon, its words, the sentence and what the estate database answered.
 * @param {'ok'|'warn'|'bad'} tone @param {string} ic @param {{heading: string}} words @param {unknown} text @param {unknown} body
 */
const panel = (tone, ic, words, text, body) => html`<section class="${cx('wb-au-card', 'wb-dc-result', `is-${tone}`)}" id="wb-dc-result" aria-labelledby="wb-dc-result-h" role="${tone === 'bad' ? 'alert' : 'status'}" tabindex="-1">
  <h2 id="wb-dc-result-h">${icon(ic, 'wb-i-sm')} ${words.heading}</h2><p>${text}</p>${body}</section>`;

/** The one panel of the post just made. @param {any} r */
function resultPanel(r) {
  const R = W.results;
  const L = W.labels;
  const code = (/** @type {unknown} */ v) => (v ? html`<code>${v}</code>` : undefined);
  if (r.disposition === 'compiled') {
    return panel('ok', 'check-circle', R.compiled, R.compiled.text, html`${list([[L.capabilityId, code(r.capabilityId)], [L.sourceDigest, code(r.sourceDigest)], [L.documentDigest, code(r.documentDigest)]])}${diagnostics(r.diagnostics)}`);
  }
  if (r.disposition === 'declared') {
    return panel('ok', 'check-circle', R.declared, R.declared.text, list([
      [L.capabilityId, code(r.capabilityId)], [L.capabilityVersion, String(r.capabilityVersion)], [L.isMcpTooling, r.isMcpTooling ? L.yes : L.no],
      [L.sourceDigest, code(r.sourceDigest)], [L.documentDigest, code(r.documentDigest)], [L.changeId, code(r.changeId) ?? L.none], [L.receipt, code(r.receipt) ?? L.none],
    ]));
  }
  if (r.disposition === 'refused') {
    return panel('bad', 'alert', R.refused, R.refused.text, html`${list([[L.capabilityId, code(r.capabilityId)], [L.status, r.status], [L.code, code(r.code)], [L.message, r.message]])}${diagnostics(r.diagnostics)}`);
  }
  if (r.disposition === 'uncertain') {
    const U = R.uncertain;
    // Looks the capability up (mode status): the form carries its id. Nothing is written.
    return panel('warn', 'info', U, U.text, html`${list([[L.capabilityId, code(r.capabilityId)], [L.reason, U.reasons[r.reason] ?? r.reason]])}
      <div class="wb-row"><button class="wb-btn" type="submit" form="${FORM_ID}" name="mode" value="status">${icon('search', 'wb-i-sm')}${U.again}</button></div>`);
  }
  if (r.disposition === 'found') {
    const c = r.change;
    return panel('ok', 'check-circle', R.found, R.found.text, list([
      [L.capabilityId, code(r.capabilityId)], [L.capabilityVersion, String(r.capabilityVersion)], [L.isMcpTooling, r.isMcpTooling === null ? L.none : r.isMcpTooling ? L.yes : L.no],
      [L.changeId, code(c?.changeId) ?? L.none], [L.status, c?.disposition], [L.changedAt, c?.changedAt], [L.sourceDigest, code(c?.sourceDigest)], [L.documentDigest, code(c?.documentDigest)],
    ]));
  }
  if (r.disposition === 'not-found') {
    return panel('warn', 'info', R.notFound, R.notFound.text, list([[L.capabilityId, code(r.capabilityId)]]));
  }
  if (r.disposition === 'unavailable') {
    return panel('bad', 'alert', R.unavailable, R.unavailable.text, list([[L.reason, code(r.reason)], [L.message, r.message]]));
  }
  return panel('bad', 'alert', R.notConfigured, envNames(R.notConfigured.text), '');
}

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  const F = W.form;
  const T = W.target;
  const max = d.limits.sourceMaxChars;
  const target = d.estate.target;
  const expired = d.expired ? html`<div class="wb-note wb-note-warn" role="status">${icon('info', 'wb-i-sm')}<div class="wb-note-body"><p>${F.expired}</p></div></div>` : '';
  const targetCard = target
    ? html`<section class="wb-au-card" aria-labelledby="wb-dc-target-h"><h2 id="wb-dc-target-h">${T.heading}</h2>${list([[T.server, html`<code>${target.server}</code>`], [T.database, html`<code>${target.database}</code>`], [T.signIn, T.signInKinds[target.signIn]]])}</section>`
    : '';
  const describedBy = d.invalid ? 'wb-dc-source-hint wb-dc-source-err' : 'wb-dc-source-hint';
  // After an uncertain declaration the form carries the capability's id for the panel's lookup.
  const lookup = d.result?.disposition === 'uncertain' && d.result.capabilityId ? hidden('capabilityId', d.result.capabilityId) : '';
  const form = html`<form class="wb-form wb-au-form" id="${FORM_ID}" method="post" action="${paths.declare()}" data-intent="declare">${hidden('_token', d.token)}${hidden('intent', 'declare')}${lookup}
      <div class="${cx('wb-au-field', d.invalid && 'is-invalid')}">
        <label for="wb-dc-source">${F.sourceLabel}</label>
        <textarea class="wb-au-input wb-au-mono" id="wb-dc-source" name="source" rows="18" maxlength="${max}" required spellcheck="false" autocomplete="off" aria-describedby="${describedBy}"${d.invalid ? html` aria-invalid="true"` : ''}>${d.form.source}</textarea>
        <small class="wb-au-hint" id="wb-dc-source-hint">${fill(F.sourceHint, { max })}</small>
        ${d.invalid ? html`<small class="wb-au-err" id="wb-dc-source-err">${icon('alert', 'wb-i-xs')}${fill(F.sourceError, { max })}</small>` : ''}
      </div>
      <div class="wb-au-field"><label for="wb-dc-mcp"><input type="checkbox" id="wb-dc-mcp" name="isMcpTooling" value="on" aria-describedby="wb-dc-mcp-hint"${d.form.isMcpTooling ? html` checked` : ''}> ${F.mcpLabel}</label><small class="wb-au-hint" id="wb-dc-mcp-hint">${F.mcpHint}</small></div>
      <div class="wb-row"><button class="wb-btn" type="submit" name="mode" value="check">${icon('search', 'wb-i-sm')}${F.check}</button><button class="wb-btn wb-btn-primary" type="submit" name="mode" value="declare">${icon('braces', 'wb-i-sm')}${F.declare}</button></div>
    </form>`;
  const content = d.estate.configured
    ? html`${expired}${d.result ? resultPanel(d.result) : ''}${targetCard}<section class="wb-au-card" aria-labelledby="wb-dc-form-h"><h2 id="wb-dc-form-h">${F.heading}</h2>${form}</section>${d.result ? '' : html`<div class="wb-empty">${icon('braces', 'wb-i-lg')}<b>${W.empty.heading}</b><p>${W.empty.text}</p></div>`}`
    : panel('warn', 'info', W.notConfigured, envNames(W.notConfigured.text), '');
  return workbenchPage(ctx, {
    title: W.page.title,
    where: { kind: 'declare' },
    top: html`${crumb(paths.home(), 'home', ui.rail.home)}${pageTitle('braces', W.heading)}`,
    body: html`<div class="wb-page wb-au-page">
      <div class="wb-page-head"><div><p class="wb-kicker">${icon('braces', 'wb-i-xs')}${W.nav.side}</p><h1>${W.heading}</h1><p class="wb-lede">${W.lede}</p></div></div>
      ${content}
    </div>`,
    styles: ['/css/workbench-author.css'],
  });
}
