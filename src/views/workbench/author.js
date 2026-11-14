// @ts-check
/**
 * The capability drafts' frame and parts (docs/capability-authoring-port-assessment.md): the workbench's shell with the
 * drafts as its destination, a labelled field that shows what was typed again after a refusal, a candidate's state
 * chip, and the diagnostics list. Every word is content/workbench-author's; every value about a capability is the
 * draft's own data. ctx.data: contracts/workbench/author-view.schema.json.
 */
import { html, cx } from '../../lib/html.js';
import { authorCopy } from '../../content/workbench.js';
import { workbenchPage, paths } from './shell.js';
import { icon } from './icons.js';
import { fill } from './copy.js';

/** @typedef {import('../layout.js').PageContext} PageContext */

export const au = authorCopy;
export { paths };

/**
 * A capability drafts page in the workbench's shell.
 * @param {PageContext} ctx @param {{title: string, top: unknown, body: unknown}} p
 */
export function authorPage(ctx, p) {
  return workbenchPage(ctx, { title: p.title, where: { kind: 'author' }, top: p.top, body: p.body, styles: ['/css/workbench-author.css'] });
}

/**
 * The value a field shows: what was typed when the page shows a refused form again, else the stored value.
 * @param {any} d ctx.data @param {string} form @param {string} name @param {string} stored @param {number} [caseIndex]
 */
export function valueOf(d, form, name, stored, caseIndex) {
  const e = d.error;
  if (e && e.form === form && (caseIndex === undefined || e.case === caseIndex) && e.values && typeof e.values[name] === 'string') return e.values[name];
  return stored;
}

/** Whether a refused form names this field. @param {any} d @param {string} form @param {string} name @param {number} [caseIndex] */
export const refused = (d, form, name, caseIndex) => !!d.error && d.error.form === form && (caseIndex === undefined || d.error.case === caseIndex) && d.error.fields.includes(name);

/**
 * A labelled field: a line or a text area, with its hint and, when the refused form names it, the reason.
 * @param {{id: string, name: string, label: string, value: string, hint?: string, invalid?: boolean, area?: boolean, rows?: number, max?: number, mono?: boolean, required?: boolean, disabled?: boolean, json?: boolean}} f
 */
export function field(f) {
  const hintId = `${f.id}-hint`;
  const errId = `${f.id}-err`;
  const described = [f.hint ? hintId : '', f.invalid ? errId : ''].filter(Boolean).join(' ');
  const attrs = html`${f.max ? html` maxlength="${f.max}"` : ''}${f.required ? html` required` : ''}${f.disabled ? html` disabled` : ''}${f.invalid ? html` aria-invalid="true"` : ''}${described ? html` aria-describedby="${described}"` : ''}`;
  const control = f.area
    ? html`<textarea class="${cx('wb-au-input', f.mono && 'wb-au-mono')}" id="${f.id}" name="${f.name}" rows="${f.rows ?? 4}" spellcheck="${f.mono ? 'false' : 'true'}"${attrs}>${f.value}</textarea>`
    : html`<input class="${cx('wb-au-input', f.mono && 'wb-au-mono')}" id="${f.id}" name="${f.name}" value="${f.value}" autocomplete="off"${attrs}>`;
  return html`<div class="${cx('wb-au-field', f.invalid && 'is-invalid')}"><label for="${f.id}">${f.label}</label>${control}${f.hint ? html`<small class="wb-au-hint" id="${hintId}">${f.hint}</small>` : ''}${f.invalid ? html`<small class="wb-au-err" id="${errId}">${icon('alert', 'wb-i-xs')}${f.json ? au.draft.jsonError : au.draft.fieldError}</small>` : ''}</div>`;
}

/** A candidate's state as a chip: complete under grammar v1, or how much is left to resolve. @param {boolean} complete @param {number} count */
export function stateChip(complete, count) {
  return complete
    ? html`<span class="wb-au-chip is-complete">${icon('check-circle', 'wb-i-xs')}${au.list.complete}</span>`
    : html`<span class="wb-au-chip is-open">${icon('info', 'wb-i-xs')}${fill(au.list.incomplete, { count })}</span>`;
}

/**
 * The diagnostics, in the candidate's order, each in its concern's words with where it points.
 * @param {any[]} diagnostics
 */
export function diagnosticsList(diagnostics) {
  if (!diagnostics.length) return html`<p class="wb-muted">${au.draft.candidate.noDiagnostics}</p>`;
  const C = au.draft.candidate;
  return html`<ul class="wb-au-diags">${diagnostics.map(
    (/** @type {any} */ g) => html`<li class="wb-au-diag"><span class="wb-au-concern">${au.draft.sections[g.concern] ?? g.concern}</span><span>${au.diagnostics[g.code] ?? g.code}</span><code>${fill(C.at, { pointer: g.pointer || '/' })}</code>${g.keyword ? html`<code>${fill(C.keyword, { keyword: g.keyword })}</code>` : ''}${g.at !== undefined ? html`<code>${fill(C.at, { pointer: g.at || '/' })}</code>` : ''}</li>`
  )}</ul>`;
}
