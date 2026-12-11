// @ts-check
/**
 * The SEJ a scene authors, on the screen. A capability's logic is SEJ: how each step's request is composed, every value worked out, and what
 * selects each outcome. Wherever a command or a capability is made, this draws that SEJ as written (in colour, by the app's one code renderer),
 * worked out on an example the way the kernels evaluate it (circuit maintenance's own port of their evaluator: the same operators, the same
 * answers), and, when an edit changed it, before and after at the pointer that changed with the answer it gave each time. Everything it draws
 * is data: a circuit's operations and outcomes (data/kinds.json templates, data/circuits), or a declaration's `sej` (data/consumers), the
 * example from the template's or the make's `trial`, and its words from `surface.editors.sej`. Nothing here names a command or a template.
 * Pure: the same in the browser and in Node.
 */
import { esc, cut } from '../../circuit-maintenance/js/draw.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { clone, fillAll } from '../../circuit-maintenance/js/model.js';
import { preview } from '../../circuit-maintenance/js/sej.js';
import { codeOf, inlineOf, paintOf } from '../../coding-agent/js/syntax.js';
import { fill } from './sql.js';

/** @typedef {{ name: string, kind: string, expr: any, calls: string | null, raw: string | null }} Step */
/** @typedef {{ id: string, classification: string | null, expr: any }} Outcome */

/** The truth the kernels give a value. @param {any} v */
const truthy = (v) => !(v === null || v === undefined || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length));

/** A circuit's SEJ as steps and outcomes: each transformation's expression, each invocation, each outcome's selecting expression. @param {any} c */
export function programOfCircuit(c) {
  /** @type {Step[]} */
  const steps = (c?.operations ?? []).map((/** @type {any} */ o) => {
    let b = null;
    try { b = JSON.parse(o.binding); } catch { /* cut by the estate's reading: shown as written */ }
    return { name: o.name, kind: o.kind, expr: o.kind === 'transformation' ? b?.expression ?? null : null, calls: o.kind === 'invocation' ? o.calls ?? null : null, raw: o.kind === 'transformation' && !b?.expression ? String(o.binding ?? '') : null };
  });
  /** @type {Outcome[]} */
  const outcomes = (c?.then?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification ?? null, expr: v.when?.expression ?? null }));
  return { steps, outcomes };
}

/** A declaration's SEJ (its `sej`), or a source's (data/sej: a step that names a provider calls it), as steps and outcomes. @param {any} d */
export function programOfDeclaration(d) {
  const x = d?.sej?.steps ? d.sej : d;
  /** @type {Step[]} */
  const steps = (x?.steps ?? []).map((/** @type {any} */ s) => ({ name: s.name, kind: s.kind ?? (s.provider ? 'invocation' : 'transformation'), expr: s.expression ?? null, calls: s.calls ?? s.provider ?? null, raw: null }));
  /** @type {Outcome[]} */
  const outcomes = (x?.outcomes ?? []).map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification, expr: o.when ?? null }));
  return { steps, outcomes };
}

/** The template a circuit stands on: the one whose steps carry its step names, in order. @param {any} D @param {any} c */
export const templateOf = (D, c) => D.kinds.templates.find((/** @type {any} */ t) => t.circuit.operations.map((/** @type {any} */ o) => o.name).join() === (c?.operations ?? []).map((/** @type {any} */ o) => o.name).join()) ?? null;

/** A template's trial with the circuit's own id and target filled. @param {any} D @param {any} c */
export function trialOfCircuit(D, c) {
  const t = templateOf(D, c);
  if (!t) return null;
  const call = (c.operations ?? []).find((/** @type {any} */ o) => o.kind === 'invocation');
  return fillAll(clone(t.trial), { id: c.id, target: call?.calls ?? '' });
}

/**
 * Work a program out on an example, step by step, the way a run holds what it has so far: each step's answer joins the request, under the step's name, for the steps
 * after it, an invocation's answer is the trial's (itself SEJ over what the run holds), and the first outcome whose expression holds is
 * selected. A refusal stops it where it was met.
 * @param {{ steps: Step[], outcomes: Outcome[] }} P @param {any} input @param {any} answers
 */
export function worked(P, input, answers) {
  /** @type {any} */
  let held = { ...(input && typeof input === 'object' ? input : {}) };
  /** @type {any[]} */
  const steps = [];
  let stopped = false;
  for (const s of P.steps) {
    if (stopped) { steps.push({ ...s, skipped: true }); continue; }
    const x = s.kind === 'transformation' ? s.expr : answers?.[s.name] ?? null;
    // An invocation written with its request: the request is worked out first, and a refusal in it stops the run there.
    const q = s.kind === 'invocation' && s.expr ? preview(s.expr, { input: held }) : null;
    const r = q?.refused ? q : x ? preview(x, { input: held }) : { value: {} };
    steps.push({ ...s, answerExpr: s.kind === 'invocation' ? x : null, request: q && !q.refused ? q.value : undefined, ...r });
    if (r.refused) { stopped = true; continue; }
    held = { ...held, [s.name]: r.value ?? null };
  }
  let selected = null;
  const outcomes = P.outcomes.map((o) => {
    const r = o.expr && !stopped ? preview(o.expr, { input: held }) : { value: null, refused: undefined };
    const holds = !!o.expr && !r.refused && truthy(r.value);
    if (holds && selected === null) selected = o.id;
    return { ...o, ...r, holds };
  });
  return { steps, outcomes, selected, held, stopped };
}

/** The leaves of a value by their pointer. @param {any} v @param {string} [at] @param {Map<string, any>} [out] */
function leaves(v, at = '', out = new Map()) {
  if (v && typeof v === 'object') for (const k of Array.isArray(v) ? v.keys() : Object.keys(v)) leaves(v[k], `${at}/${k}`, out);
  else out.set(at, v);
  return out;
}

/** Where two programs differ: each leaf of a step's expression or an outcome's, by its pointer, with what it was and what it is. @param {{ steps: Step[], outcomes: Outcome[] }} a @param {{ steps: Step[], outcomes: Outcome[] }} b */
export function changesOfProgram(a, b) {
  /** @type {{ at: string, step: string | null, outcome: string | null, was: any, now: any }[]} */
  const out = [];
  /** @param {any} x @param {any} y @param {string} at @param {string | null} step @param {string | null} outcome */
  const diff = (x, y, at, step, outcome) => {
    const lx = leaves(x ?? null), ly = leaves(y ?? null);
    for (const k of new Set([...lx.keys(), ...ly.keys()])) if (JSON.stringify(lx.get(k)) !== JSON.stringify(ly.get(k)) || lx.has(k) !== ly.has(k)) out.push({ at: `${at}${k}`, step, outcome, was: lx.has(k) ? lx.get(k) : null, now: ly.has(k) ? ly.get(k) : null });
  };
  for (const s of b.steps) diff(a.steps.find((x) => x.name === s.name)?.expr, s.expr, s.name, s.name, null);
  for (const o of b.outcomes) diff(a.outcomes.find((x) => x.id === o.id)?.expr, o.expr, `outcome ${o.id}`, null, o.id);
  return out;
}

// ------------------------------------------------------------------ the form's edits

/** The form's values that change a new command's SEJ. */
const SEJ_FIELDS = ['template', 'id', 'target'];

/**
 * The form after a change, remembering what the SEJ was before the last edit of what it is written from: a typed field is one edit however many
 * characters it takes, and a choice is an edit of its own. The editor draws the change between that and now.
 * @param {Record<string, any>} before @param {Record<string, any>} change @param {boolean} chosen the change is a choice, not typing
 */
export function trackOf(before, change, chosen) {
  const next = { ...before, ...change }, name = Object.keys(change).find((k) => SEJ_FIELDS.includes(k));
  if (!name) return next;
  const run = chosen ? `${name}*${Object.keys(next).length}${JSON.stringify(change)}` : name;
  if (before['#run'] === run && !chosen) return next;
  return { ...next, '#was': JSON.stringify({ template: before.template, id: before.id, target: before.target }), '#run': run };
}

// ------------------------------------------------------------------ drawing

/** @param {any} D @param {any} v */
const shown = (D, v) => (v === undefined ? '' : inlineOf(D, v));

/**
 * The SEJ block: each step's expression in colour with what it answers on the example, what selects each outcome and which one the example
 * selects, the change between before and after when there is one, and what the SEJ is handed to.
 * @param {any} D @param {{ program: { steps: Step[], outcomes: Outcome[] }, input: any, answers: any, was?: { steps: Step[], outcomes: Outcome[] } | null, handed: string, title?: string }} o
 */
export function sejOf(D, o) {
  const W = D.surface.editors.sej, R = worked(o.program, o.input, o.answers);
  const was = o.was ? worked(o.was, o.input, o.answers) : null, changes = o.was ? changesOfProgram(o.was, o.program) : [];
  const steps = R.steps.map((/** @type {any} */ s) => {
    const head = `<h5>${icon(s.kind === 'invocation' ? 'connect' : 'braces')}<b>${esc(s.name)}</b><i>${esc(s.kind === 'invocation' ? fill(W.invocation, { calls: s.calls ?? '' }) : W.transformation)}</i></h5>`;
    const sent = s.kind === 'invocation' && s.expr ? `<p class="sej-k">${esc(W.sends)}</p>${codeOf(D, s.expr)}<p class="sej-ans">${icon('arrow-right')}<span>${esc(W.request)}</span>${shown(D, s.request)}</p>` : '';
    const src = s.kind === 'invocation' ? sent + (s.answerExpr ? `<p class="sej-k">${esc(W.simulated)}</p>${codeOf(D, s.answerExpr)}` : '') : s.expr ? codeOf(D, s.expr) : `<p>${paintOf(D, 'json', cut(s.raw ?? '', 600, 1))}</p>`;
    const ans = s.skipped ? `<p class="sej-ans">${esc(W.notRun)}</p>` : s.refused ? `<p class="sej-ans sej-refused">${icon('alert')}<span>${esc(fill(W.refused, { code: s.refused }))}</span></p>` : s.expr || s.answerExpr ? `<p class="sej-ans">${icon('arrow-right')}<span>${esc(W.answers)}</span>${shown(D, s.value)}</p>` : '';
    return `<li class="sej-step" data-step="${esc(s.name)}">${head}${src}${ans}</li>`;
  }).join('');
  const outs = R.outcomes.length ? `<div class="sej-outs"><p class="sej-k">${esc(W.selects)}</p><ol>${R.outcomes.map((/** @type {any} */ x) => `<li class="sej-out${x.id === R.selected ? ' is-selected' : ''}${x.holds ? ' holds' : ''}" data-outcome="${esc(x.id)}">${icon(x.id === R.selected ? 'check-circle' : x.holds ? 'check' : 'minus', x.id === R.selected ? 'tone-ok' : '')}<b>${esc(x.id)}</b>${x.expr ? `<span class="sej-x">${shown(D, x.expr)}</span><em>${esc(x.refused ? fill(W.refused, { code: x.refused }) : x.holds ? W.holds : W.fails)}${x.id === R.selected ? ` · ${esc(W.selected)}` : ''}</em>` : `<em>${esc(W.unselected)}</em>`}</li>`).join('')}</ol></div>` : '';
  const edit = o.was ? (changes.length ? `<div class="sej-edit"><p class="sej-k">${icon('pencil')}${esc(W.edit)}</p><ul>${changes.map((c) => {
    const a = c.step ? was?.steps.find((/** @type {any} */ s) => s.name === c.step) : null, b = c.step ? R.steps.find((/** @type {any} */ s) => s.name === c.step) : null;
    const a2 = c.outcome ? was?.outcomes.find((/** @type {any} */ s) => s.id === c.outcome) : null, b2 = c.outcome ? R.outcomes.find((/** @type {any} */ s) => s.id === c.outcome) : null;
    const before = a ? a.value : a2 ? a2.value : null, after = b ? b.value : b2 ? b2.value : null;
    return `<li><code class="sej-at">${esc(c.at)}</code><span class="sej-was"><i>${esc(W.before)}</i><s>${shown(D, c.was)}</s></span><span class="sej-now"><i>${esc(W.after)}</i>${shown(D, c.now)}</span><span class="sej-then"><i>${esc(W.onExample)}</i><s>${shown(D, before)}</s>${icon('arrow-right')}${shown(D, after)}</span></li>`;
  }).join('')}</ul></div>` : `<p class="ed-note sej-same">${icon('info')}${esc(W.unchanged)}</p>`) : '';
  const input = `<p class="sej-k">${esc(W.on)}</p><div class="sej-in">${shown(D, o.input ?? null)}</div>`;
  return `<div class="fld sej" data-sej><span>${esc(o.title ?? W.title)}</span><p class="ed-note">${icon('braces')}${esc(W.note)}</p>${input}<ol class="sej-steps">${steps}</ol>${outs}${edit}<p class="ed-note sej-handed">${icon('arrow-right')}${esc(W.handed[o.handed] ?? o.handed)}</p></div>`;
}
