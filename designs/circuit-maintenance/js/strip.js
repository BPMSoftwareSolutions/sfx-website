// @ts-check
/**
 * The transformation strip: what one step did to the SEJ of the capabilities it touched, computed from each capability's whole declaration
 * before and after the step (js/declaration.js declarationOf), never written per scene. Each change is the smallest SEJ node that differs, at its
 * JSON pointer, before beside after; a new expression has no before and a removed one no after. Each expression it sits in is previewed on the
 * example the capability keeps (a trial in data/trials, or an authoring agent's session), before and after, by js/sej.js, the kernels' evaluator.
 * A step that changes a declaration but no expression says so. Pure: app.js keeps the strip on the state, the lens draws it, scripts/check.mjs
 * recomputes it at every beat of every scene.
 */
import { declarationOf, selectsOf } from './declaration.js';
import { preview } from './sej.js';
import { live } from './model.js';
import { codeOf, paintOf } from '../../coding-agent/js/syntax.js';
import { esc } from './draw.js';

/** @param {any} x */
const node = (x) => x !== null && typeof x === 'object';
/** @param {any} x @param {any} D */
export const isSej = (x, D) => node(x) && !Array.isArray(x) && typeof x.op === 'string' && D.kernel.sej.operators.some((/** @type {any} */ o) => o.op === x.op);
/** @param {any} a @param {any} b */
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * A declaration with every selection written as the expression it is (a step answer compared with a value is `greater-than` and the like), so the
 * whole of it that is SEJ can be compared. @param {any} d @param {any} D
 */
function sejView(d, D) {
  const out = JSON.parse(JSON.stringify(d));
  for (const s of out.scenarios ?? []) for (const v of s.variants ?? []) if (v.when) v.when = selectsOf(v.when);
  return out;
}

/** A declaration with the named transformations its circuit keeps (its bundle), which the bindings call. @param {any} d @param {any} c */
const withNamed = (d, c) => ((c.bundle?.semanticTransformations ?? []).length ? { ...d, semanticTransformations: JSON.parse(JSON.stringify(c.bundle.semanticTransformations)) } : d);

const KEYS = ['id', 'portId', 'operationId', 'scenarioId'];
/** The key an array's items are told apart by, when each carries a distinct one. @param {any[]} a @param {any[]} b */
function keyOf(a, b) {
  for (const k of KEYS) {
    const all = [...a, ...b];
    if (all.length && all.every((x) => node(x) && typeof x[k] === 'string') && new Set(a.map((x) => x[k])).size === a.length && new Set(b.map((x) => x[k])).size === b.length) return k;
  }
  return null;
}

/** The topmost SEJ nodes inside a value, by pointer. @param {any} x @param {string} at @param {any} D @param {Record<string, any>} [out] */
function nodesIn(x, at, D, out = {}) {
  if (isSej(x, D)) out[at] = x;
  else if (node(x)) for (const [k, v] of Object.entries(x)) nodesIn(v, `${at}/${k}`, D, out);
  return out;
}

/**
 * @typedef {{ at: string, via: string, before: any, after: any, root: { at: string, before: any, after: any } }} Change
 */

/**
 * The SEJ differences between two declarations (as sejView reads them): the smallest nodes that differ. Items of a list that carry an id are
 * told apart by it; the same operator with the same members is walked into; anything else is one change at its pointer.
 * @param {any} before @param {any} after @param {any} D @returns {Change[]}
 */
export function sejChanges(before, after, D) {
  /** @type {Change[]} */
  const out = [];
  /** @param {any} b @param {any} a @param {string} at @param {string} via @param {boolean} inSej @param {any} root */
  const walk = (b, a, at, via, inSej, root) => {
    if (same(b, a) && (b === undefined) === (a === undefined)) return;
    const bs = isSej(b, D), as = isSej(a, D);
    const r = root ?? (bs || as ? { at, before: b, after: a } : null);
    if (bs && as && b.op === a.op && same(Object.keys(b).sort(), Object.keys(a).sort())) {
      let lifted = false;
      for (const k of Object.keys(b)) {
        if (same(b[k], a[k])) continue;
        if (!node(b[k]) && !node(a[k])) { lifted = true; continue; }
        walk(b[k], a[k], `${at}/${k}`, `${via}/${k}`, true, r);
      }
      if (lifted) out.push({ at, via, before: b, after: a, root: r });
      return;
    }
    if (bs || as || (inSej && !(node(b) && node(a)))) { out.push({ at, via, before: b, after: a, root: r ?? { at, before: b, after: a } }); return; }
    if (Array.isArray(b) && Array.isArray(a)) {
      const k = keyOf(b, a);
      if (k) {
        for (const [i, y] of a.entries()) { const j = b.findIndex((x) => x[k] === y[k]); walk(j < 0 ? undefined : b[j], y, `${at}/${i}`, `${via}[${y[k]}]`, inSej, r); }
        for (const [j, x] of b.entries()) if (!a.some((y) => y[k] === x[k])) walk(x, undefined, `${at}/${j}`, `${via}[${x[k]}]`, inSej, r);
      } else for (let i = 0; i < Math.max(a.length, b.length); i += 1) walk(b[i], a[i], `${at}/${i}`, `${via}/${i}`, inSej, r);
      return;
    }
    if (node(b) && node(a) && !Array.isArray(b) && !Array.isArray(a)) {
      for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) walk(b[k], a[k], `${at}/${k}`, `${via}/${k}`, inSej, r);
      return;
    }
    // A value or a container that came or went, or changed its kind: the SEJ nodes in it are the change.
    const nb = nodesIn(b, at, D), na = nodesIn(a, at, D);
    for (const p of new Set([...Object.keys(nb), ...Object.keys(na)])) {
      if (same(nb[p], na[p])) continue;
      out.push({ at: p, via: via + p.slice(at.length), before: nb[p], after: na[p], root: { at: p, before: nb[p], after: na[p] } });
    }
  };
  walk(sejView(before, D), sejView(after, D), '', '', false, null);
  return out;
}

/** The parts of a declaration that changed, other than SEJ: each first two members' names. @param {any} before @param {any} after @param {any} D */
function otherParts(before, after, D) {
  const names = new Set();
  const a = sejView(after, D), b = sejView(before, D);
  /** @param {any} x @param {any} y @param {string} at */
  const walk = (x, y, at) => {
    if (same(x, y)) return;
    if (isSej(x, D) || isSej(y, D)) return;
    if (node(x) && node(y) && Array.isArray(x) === Array.isArray(y) && at.split('/').length < 5) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${at}/${k}`); return; }
    names.add(at.replace(/\/\d+/g, '').replace(/^\//, '') || 'declaration');
  };
  walk(b, a, '');
  return [...names];
}

/**
 * The example a capability keeps: a trial, or an authoring agent's session, for its given and each answering step's answer.
 * @param {any} D @param {string} cap @returns {{ label: string, given: Record<string, any>, answers: Record<string, any> } | null}
 */
export function exampleOf(D, cap) {
  for (const t of Object.values(D.trials ?? {})) { const x = /** @type {any} */ (t); if (x.capability === cap && x.runs?.length) return { label: x.id, given: x.runs[0].given, answers: x.runs[0].answers }; }
  for (const s of Object.values(D.sessions ?? {})) { const x = /** @type {any} */ (s); if (x.drafts?.some((/** @type {any} */ d) => d.specification.capability.id === cap) && x.runs?.length) return { label: x.id ?? cap, given: x.runs[0].given, answers: x.runs[0].answers }; }
  return null;
}

/**
 * What the expression a change sits in answers on the example, in a declaration: the step's own scope (the given and each step before it) for a
 * step's binding, everything for a selection or the result.
 * @param {any} decl a declaration (sejView) @param {string} cap @param {any} ex @param {any} root {at, node} @param {any} D
 */
function answerOf(decl, cap, ex, root, D) {
  const sc = decl.scenarios?.[0];
  if (!sc || !root) return null;
  const named = Object.fromEntries((decl.semanticTransformations ?? []).map((/** @type {any} */ t) => [t.id, t]));
  /** @type {Record<string, any>} */
  const state = { ...ex.given };
  const m = /^\/scenarios\/0\/portBindings\/(\d+)\//.exec(root.at);
  const upTo = m ? Number(m[1]) : Infinity;
  for (const [i, pb] of (sc.portBindings ?? []).entries()) {
    if (i >= upTo) break;
    const name = String(sc.operations?.[i]?.operationId ?? '').replace(`${cap}.`, '');
    if (name && name in ex.answers) { state[name] = ex.answers[name]; continue; }
    const e = pb.configuration?.expression;
    if (!e) continue;
    const r = preview(e, { input: state }, named);
    if (r.refused !== undefined) return { refused: r.refused };
    if (name) state[name] = r.value;
  }
  return preview(root.node, { input: state }, named);
}

/**
 * The strip a step leaves: for each capability it changed, the SEJ changes, and what each expression answers on the example before and after.
 * @param {any} E0 the estate before @param {any} E1 the estate after @param {any} D
 * @returns {{ items: any[] } | null} null when the step changed no declaration
 */
export function stripOf(E0, E1, D) {
  const items = [];
  for (const [cap, c] of Object.entries(E1.circuits)) {
    if (E0.circuits[cap] === c || !live(c)) continue;
    /** @type {any} */ let was = null, now = null;
    try { was = E0.circuits[cap] && live(E0.circuits[cap]) ? withNamed(declarationOf(E0, D, cap), E0.circuits[cap]) : null; } catch { was = null; }
    try { now = withNamed(declarationOf(E1, D, cap), c); } catch { now = null; }
    if (!now || same(was, now)) continue;
    const changes = sejChanges(was ?? {}, now, D);
    const ex = exampleOf(D, cap);
    const sv0 = was ? sejView(was, D) : null, sv1 = sejView(now, D);
    // Each expression a change sits in is previewed once, whole.
    const roots = [...new Map(changes.map((ch) => [ch.root.at, ch.root])).values()].map((r) => ({
      at: r.at,
      before: r.before === undefined ? null : ex && sv0 ? answerOf(sv0, cap, ex, { at: r.at, node: r.before }, D) : null,
      after: r.after === undefined ? null : ex ? answerOf(sv1, cap, ex, { at: r.at, node: r.after }, D) : null,
    }));
    items.push({ cap, changes: changes.map((ch) => ({ at: ch.at, before: ch.before ?? null, after: ch.after ?? null, root: ch.root.at, has: { before: ch.before !== undefined, after: ch.after !== undefined } })), roots, example: ex?.label ?? null, others: otherParts(was ?? {}, now, D), isNew: !was });
  }
  return items.length ? { items } : null;
}

/** A pointer in words: the step, outcome or the result it is in. @param {any} decl @param {string} cap @param {string} at @param {any} W */
function whereOf(decl, cap, at, W) {
  const sc = decl?.scenarios?.[0];
  let m = /^\/scenarios\/0\/portBindings\/(\d+)\//.exec(at);
  if (m) { const id = String(sc?.operations?.[Number(m[1])]?.operationId ?? ''); return id === `${cap}.return` ? W.result : `${W.step} ${id.replace(`${cap}.`, '')}`; }
  m = /^\/scenarios\/0\/variants\/(\d+)\//.exec(at);
  if (m) return `${W.selects} ${sc?.variants?.[Number(m[1])]?.id ?? ''}`;
  return '';
}

/** @param {any} D @param {any} v */
const json = (D, v) => paintOf(D, 'json', JSON.stringify(v, null, 2));
/** What an expression answered, as a word and its value. @param {any} D @param {any} a @param {any} W */
const answered = (D, a, W) => (!a ? `<em>${esc(W.noAnswer)}</em>` : a.refused !== undefined ? `<span class="sev-need">${esc(W.refused)} ${esc(a.refused)}</span>` : `<code class="strip-val">${paintOf(D, 'json', JSON.stringify(a.value))}</code>`);

/**
 * The strip, drawn under the circuit: each changed expression at its pointer, before beside after in colour, what each answers on the example, or
 * the one line that says no expression changed.
 * @param {any} S @param {any} D @returns {string}
 */
export function stripPanelOf(S, D) {
  const W = D.surface.panels.strip;
  const items = (S.strip?.items ?? []).filter((/** @type {any} */ i) => S.view === 'agent' || i.cap === S.cap);
  if (!items.length) return '';
  const body = items.map((/** @type {any} */ it) => {
    let decl = null;
    try { decl = withNamed(declarationOf(S.E, D, it.cap), S.E.circuits[it.cap]); } catch { decl = null; }
    const head = `<h3 data-t="strip-cap">${esc(W.of)} <b>${esc(it.cap)}</b></h3>`;
    if (!it.changes.length) return `<section class="strip-item" data-strip="${esc(it.cap)}">${head}<p class="ed-note" data-t="strip-none">${esc(W.none)}${it.others.length ? ` ${esc(W.changed)} ${esc(it.others.slice(0, 4).join(', '))}.` : ''}</p></section>`;
    const rows = it.changes.map((/** @type {any} */ ch) => {
      const where = whereOf(decl, it.cap, ch.at, W);
      const kind = !ch.has.before || ch.before === null ? W.added : !ch.has.after || ch.after === null ? W.removed : W.changedWord;
      return `<li class="strip-ch" data-at="${esc(ch.at)}"><div class="strip-head"><span class="strip-kind">${esc(kind)}</span>${where ? `<b>${esc(where)}</b>` : ''}<code class="strip-at" data-t="strip-at">${esc(ch.at)}</code></div><div class="strip-cols">${ch.has.before && ch.before !== null ? `<div class="strip-b"><small>${esc(W.before)}</small>${json(D, ch.before)}</div>` : ''}${ch.has.after && ch.after !== null ? `<div class="strip-a"><small>${esc(W.after)}</small>${json(D, ch.after)}</div>` : ''}</div></li>`;
    }).join('');
    const answers = it.example ? `<div class="strip-answers"><small>${esc(W.on)} ${esc(it.example)}</small><ul>${it.roots.map((/** @type {any} */ r) => `<li data-root="${esc(r.at)}"><code class="strip-at">${esc(r.at)}</code>${r.before !== null ? `<span>${esc(W.before)}</span>${answered(D, r.before, W)}` : ''}<span>${esc(W.after)}</span>${answered(D, r.after, W)}</li>`).join('')}</ul></div>` : `<p class="ed-note">${esc(W.noExample)}</p>`;
    return `<section class="strip-item" data-strip="${esc(it.cap)}">${head}<ul class="strip-list" data-t="strip-changes">${rows}</ul>${answers}</section>`;
  }).join('');
  return `<section class="lens panel strip" aria-label="${esc(W.title)}" data-t="strip"><header class="lens-head tone-violet"><div class="lens-title"><h2>${esc(W.title)}</h2></div></header>${body}</section>`;
}

export { codeOf };
