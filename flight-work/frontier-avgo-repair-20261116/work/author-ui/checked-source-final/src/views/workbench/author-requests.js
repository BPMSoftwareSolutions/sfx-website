// @ts-check
/**
 * The requests part of one capability draft's page (contracts/workbench/author/requests v1; the RQ track's): for each
 * check concern, the form its request is projected with (the grammar's own, or one a retained profile definition
 * declares, with its digest and request contract), the request's digest, characters and bytes, the measured admission
 * against its budget, the members of the document the form leaves out, the projection's diagnostics, the request judged
 * against the form's declared schema, the exact request complete in a disclosure, and the form that proposes it as an
 * OV3 turn (approved in its conversation), or why it cannot be asked now (a kept revision is shown, the form cannot be
 * applied, the request cannot be carried whole, no SideFX session). Its words are content/workbench-author
 * draft.requests; its styles the requests section of public/css/workbench-author.css.
 */
import { html } from '../../lib/html.js';
import { post } from './forms.js';
import { icon } from './icons.js';
import { fill, fillHtml } from './copy.js';
import { au, field, paths } from './author.js';

/** @param {unknown} text */
const code = (text) => html`<code>${text}</code>`;

/**
 * The form a request is projected with.
 * @param {any} R draft.requests words @param {any} f workbench/authoring-check v1 formPin
 */
function formFacts(R, f) {
  const named = f.source === 'profile' ? fillHtml(R.form.profile, { id: code(f.id), revision: f.revision }) : fillHtml(R.form.grammar, { id: code(f.id), revision: f.revision });
  return html`${named}${f.contractId ? html` · ${fillHtml(R.form.contract, { contractId: code(f.contractId) })}` : ''}<br><small class="wb-muted">${R.form.digest} ${code(f.digest)}</small>`;
}

/**
 * The projection's diagnostics: what each is, the rule, the first place and how many places.
 * @param {any} R @param {any[]} diagnostics @param {any} L requestLimits
 */
function diagnosticsOf(R, diagnostics, L) {
  if (!diagnostics.length) return '';
  const D = R.diagnostics;
  const items = diagnostics.map((g) => {
    const stop = g.code !== 'source-missing';
    const what = fill(D.code[g.code], { max: g.code === 'rules-exceeded' ? L.rulesMax : L.outputMaxBytes });
    return html`<li class="wb-au-diag"><span class="wb-au-chip${stop ? ' is-invalid' : ' is-open'}">${stop ? icon('alert', 'wb-i-xs') : ''}${what}</span>${g.rule !== undefined ? html`<small class="wb-muted">${fill(D.rule, { rule: g.rule + 1 })}</small>` : ''}${g.at !== undefined ? html`<small class="wb-muted">${fillHtml(D.at, { pointer: code(g.at === '' ? '/' : g.at) })}</small>` : ''}${g.count ? html`<small class="wb-muted">${fill(D.count, { count: g.count })}</small>` : ''}</li>`;
  });
  return html`<p class="wb-au-request-sub">${D.label}</p><ul class="wb-au-diags">${items}</ul>`;
}

/**
 * The request judged against the form's declared schema.
 * @param {any} R @param {any} c the conformance
 */
function conformanceOf(R, c) {
  if (!c) return '';
  const C = R.conformance;
  if (c.state === 'conforms') return html`<p class="wb-au-request-ok">${icon('check', 'wb-i-xs')}${C.conforms}</p>`;
  if (c.state === 'unavailable') return html`<p class="wb-muted">${C.unavailable}${c.reason ? html` ${C.reasons[c.reason]}` : ''}</p>`;
  return html`<p class="wb-au-err">${icon('alert', 'wb-i-xs')}${C.violates}</p><ul class="wb-au-pointers">${c.errors.map((/** @type {any} */ e) => html`<li>${fillHtml(C.error, { pointer: code(e.at === '' ? '/' : e.at), keyword: code(e.keyword) })}</li>`)}</ul>`;
}

/**
 * @param {any} d ctx.data (workbench/author-view v3 draft) @param {boolean} readOnly a kept revision is shown
 */
export function authorRequests(d, readOnly) {
  const R = au.draft.requests;
  const L = d.requestLimits;
  const requests = d.requests.map((/** @type {any} */ r) => {
    const concern = au.draft.concerns[r.concern];
    const has = r.text !== undefined;
    const act = readOnly
      ? html`<small class="wb-muted">${R.readOnly}</small>`
      : !has
        ? html`<p class="wb-au-err">${icon('alert', 'wb-i-xs')}${R.notProjected} <a href="#wb-au-profile">${R.otherForms}</a></p>`
        : !r.fits
          ? html`<small class="wb-au-err">${icon('alert', 'wb-i-xs')}${r.admissionBytes !== undefined ? fill(R.overBudget, { bytes: r.admissionBytes, max: L.admissionMaxBytes }) : fill(R.tooLarge, { max: d.limits.objectiveMaxChars })}</small>`
          : !d.run.canRun
            ? html`<small class="wb-muted">${R.noRun}</small>`
            : post({
                cls: 'wb-inline-form',
                action: paths.authorDraft(d.draft.id),
                intent: 'author-check',
                token: d.token,
                fields: { revision: String(d.draft.revision), concern: r.concern },
                body: html`<button class="wb-btn wb-btn-sm" type="submit">${icon('check-ask', 'wb-i-xs')}${fill(R.ask, { concern })}</button>`,
              });
    const omitted = has
      ? r.omitted.length
        ? html`<ul class="wb-au-pointers">${r.omitted.map((/** @type {string} */ p) => html`<li>${code(p)}</li>`)}${r.omittedMore ? html`<li class="wb-muted">${fill(R.omitted.more, { count: r.omittedMore })}</li>` : ''}</ul>`
        : html`<span class="wb-muted">${R.omitted.none}</span>`
      : '';
    const facts = html`<dl class="wb-au-dl">
      <dt>${R.form.label}</dt><dd>${formFacts(R, r.form)}</dd>
      ${has ? html`<dt>${R.requestDigest}</dt><dd>${code(r.digest)}</dd>
      <dt>${R.size}</dt><dd>${fill(R.chars, { count: r.chars })} · ${fill(R.bytes, { count: r.bytes })}</dd>` : ''}
      ${r.admissionBytes !== undefined ? html`<dt>${R.admission.label}</dt><dd>${fill(R.admission.value, { bytes: r.admissionBytes, max: L.admissionMaxBytes })}</dd>` : ''}
      ${has ? html`<dt>${R.omitted.label}</dt><dd>${omitted}</dd>` : ''}
    </dl>`;
    const text = has
      ? html`<details class="wb-au-details"><summary>${R.request} <small class="wb-muted">${fill(R.chars, { count: r.chars })}</small></summary><pre class="wb-au-pre">${r.text}</pre></details>`
      : '';
    return html`<li class="wb-au-request${has ? '' : ' is-refused'}"><p class="wb-au-request-h"><b>${au.draft.sections[r.concern]}</b></p>${facts}${diagnosticsOf(R, r.diagnostics, L)}${conformanceOf(R, r.conformance)}${text}${act}</li>`;
  });
  return html`<p class="wb-muted">${R.lede}</p>
    <ul class="wb-au-requests">${requests}</ul>${directForm(d, readOnly)}`;
}

/** One declaration-driven invocation form for every concern and target.
 * @param {any} d @param {boolean} readOnly
 */
function directForm(d, readOnly) {
  const I = au.draft.invocation;
  if (readOnly) return '';
  const targets = d.invocationTargets;
  if (targets?.state !== 'available' || !targets.items.length || !d.run.canRun) return html`<p class="wb-muted">${I.unavailable}</p>`;
  return html`<h3>${I.heading}</h3><p class="wb-muted">${I.lede}</p>${post({
    cls: 'wb-au-form', action: paths.authorDraft(d.draft.id), intent: 'author-invoke', token: d.token,
    fields: { revision: String(d.draft.revision) },
    body: html`<div class="wb-au-field"><label for="wb-au-invoke-target">${I.target}</label><select class="wb-au-input" id="wb-au-invoke-target" name="target" required>${targets.items.map((/** @type {any} */ t) => html`<option value="${t.target}">${t.label} · ${t.target}</option>`)}</select></div>
      <div class="wb-au-field"><label for="wb-au-invoke-concern">${I.concern}</label><select class="wb-au-input" id="wb-au-invoke-concern" name="concern">${d.requests.map((/** @type {any} */ r) => html`<option value="${r.concern}">${au.draft.concerns[r.concern]}</option>`)}</select></div>
      ${field({ id: 'wb-au-invoke-contract', name: 'inputContract', label: I.contract, hint: I.contractHint, value: '', mono: true })}
      <div class="wb-au-field"><label for="wb-au-invoke-encoding">${I.encoding}</label><select class="wb-au-input" id="wb-au-invoke-encoding" name="encoding"><option value="json">${I.json}</option><option value="text">${I.text}</option></select></div>
      ${field({ id: 'wb-au-invoke-pointer', name: 'pointer', label: I.pointer, hint: I.pointerHint, value: '', mono: true })}
      <button class="wb-btn" type="submit">${I.prepare}</button>`,
  })}`;
}
