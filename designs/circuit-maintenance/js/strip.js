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
import { fill } from './model.js';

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
export function sejView(d, D) {
  const out = JSON.parse(JSON.stringify(d));
  for (const s of out.scenarios ?? []) for (const v of s.variants ?? []) if (v.when) v.when = selectsOf(v.when);
  return out;
}

/** A declaration with the named transformations its circuit keeps (its bundle), which the bindings call. @param {any} d @param {any} c */
export const withNamed = (d, c) => ((c.bundle?.semanticTransformations ?? []).length ? { ...d, semanticTransformations: JSON.parse(JSON.stringify(c.bundle.semanticTransformations)) } : d);

const KEYS = ['id', 'portId', 'operationId', 'scenarioId'];
/** The key an array's items are told apart by, when each carries a distinct one. @param {any[]} a @param {any[]} b */
function keyOf(a, b) {
  for (const k of KEYS) {
    const all = [...a, ...b];
    if (all.length && all.every((x) => node(x) && typeof x[k] === 'string') && new Set(a.map((x) => x[k])).size === a.length && new Set(b.map((x) => x[k])).size === b.length) return k;
  }
  return null;
}

/** The topmost SEJ nodes inside a value, each by its pointer and by the path that tells list items apart by identity. @param {any} x @param {string} at @param {string} via @param {any} D @param {Record<string, {via: string, node: any}>} [out] */
function nodesIn(x, at, via, D, out = {}) {
  if (isSej(x, D)) out[at] = { via, node: x };
  else if (Array.isArray(x)) { const k = KEYS.find((n) => x.length && x.every((y) => node(y) && typeof y[n] === 'string')); x.forEach((v, i) => nodesIn(v, `${at}/${i}`, k ? `${via}[${v[k]}]` : `${via}/${i}`, D, out)); }
  else if (node(x)) for (const [k, v] of Object.entries(x)) nodesIn(v, `${at}/${k}`, `${via}/${k}`, D, out);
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
    const nb = nodesIn(b, at, via, D), na = nodesIn(a, at, via, D);
    for (const p of new Set([...Object.keys(nb), ...Object.keys(na)])) {
      if (same(nb[p]?.node, na[p]?.node)) continue;
      out.push({ at: p, via: (na[p] ?? nb[p]).via, before: nb[p]?.node, after: na[p]?.node, root: { at: p, before: nb[p]?.node, after: na[p]?.node } });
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
 * The example a capability keeps: a trial, or an authoring agent's session, each run with its given and each answering step's answer.
 * @param {any} D @param {string} cap @returns {{ label: string, runs: { given: Record<string, any>, answers: Record<string, any> }[] } | null}
 */
export function exampleOf(D, cap) {
  for (const t of Object.values(D.trials ?? {})) { const x = /** @type {any} */ (t); if (x.capability === cap && x.runs?.length) return { label: x.id, runs: x.runs }; }
  for (const s of Object.values(D.sessions ?? {})) { const x = /** @type {any} */ (s); if (x.drafts?.some((/** @type {any} */ d) => d.specification.capability.id === cap) && x.runs?.length) return { label: x.id ?? cap, runs: x.runs }; }
  return null;
}

/**
 * What the expression a change sits in answers on the example, in a declaration: the step's own scope (the given and each step before it) for a
 * step's binding, everything for a selection or the result.
 * @param {any} decl a declaration (sejView) @param {string} cap @param {any} ex @param {any} root {at, node} @param {any} D
 */
function answerOf(decl, cap, ex, root, D) {
  const r = answerRaw(decl, cap, ex, root, D);
  return r && r.value !== undefined ? { value: JSON.parse(JSON.stringify(r.value ?? null)) } : r;
}

/** @param {any} decl @param {string} cap @param {any} ex one run @param {any} root @param {any} D */
function answerRaw(decl, cap, ex, root, D) {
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
    if (name) state[name] = JSON.parse(JSON.stringify(r.value ?? null));
  }
  // A named transformation is previewed on what the first call to it hands it.
  const tx = /^\/semanticTransformations\/(\d+)\//.exec(root.at);
  if (tx) {
    const id = decl.semanticTransformations?.[Number(tx[1])]?.id;
    /** @type {any} */ let call = null;
    const find = (/** @type {any} */ x) => { if (call || !node(x)) return; if (x.op === 'call' && x.target === id) { call = x; return; } for (const v of Object.values(x)) find(v); };
    find((sc.portBindings ?? []).map((/** @type {any} */ p) => p.configuration));
    if (!call) return { none: true };
    const handed = preview(call.value, { input: state }, named);
    if (handed.refused !== undefined) return { refused: handed.refused };
    return preview(root.node, { input: handed.value }, named);
  }
  return preview(root.node, { input: state }, named);
}

/**
 * The strip a step leaves: for each capability it changed, the SEJ changes, and what each expression answers on the example before and after.
 * @param {any} E0 the estate before @param {any} E1 the estate after @param {any} D
 * @returns {{ items: any[] } | null} null when the step changed no declaration
 */
/**
 * What a step added to a circuit, as the circuit draws it: each new step on its slot (and the port that slot is on), each new provider, each new
 * outcome, and each call bound to the capability it calls through that capability's request contract, the port. The same words bindAsProvider
 * (js/from-sej.js) gives a binding.
 * @param {any} E0 @param {any} E1 @param {any} D @param {string} cap
 */
export function drawnOf(E0, E1, D, cap) {
  const was = E0.circuits[cap], now = E1.circuits[cap];
  const ids = (/** @type {any[] | undefined} */ l, /** @type {string} */ k) => new Set((l ?? []).filter(live).map((/** @type {any} */ x) => x[k]));
  const w = { ops: ids(was?.operations, 'name'), slots: ids(was?.slots, 'id'), providers: ids(was?.providers, 'id'), variants: ids(was?.then?.variants, 'id') };
  const slots = (now.slots ?? []).filter(live);
  const ops = (now.operations ?? []).filter(live).filter((/** @type {any} */ o) => !w.ops.has(o.name));
  return {
    steps: ops.map((/** @type {any} */ o) => ({ name: o.name, slot: o.slot, platform: slots.find((/** @type {any} */ s) => s.id === o.slot)?.platform ?? null })),
    providers: (now.providers ?? []).filter(live).filter((/** @type {any} */ p) => !w.providers.has(p.id)).map((/** @type {any} */ p) => p.id),
    outcomes: (now.then?.variants ?? []).filter(live).filter((/** @type {any} */ v) => !w.variants.has(v.id)).map((/** @type {any} */ v) => v.id),
    bindings: ops.filter((/** @type {any} */ o) => o.dispatch && o.calls).map((/** @type {any} */ o) => ({ step: o.name, slot: o.slot, platform: slots.find((/** @type {any} */ s) => s.id === o.slot)?.platform ?? null, port: E1.circuits[o.calls]?.given?.contract ?? `${o.calls}-request.v1`, provider: o.calls })),
  };
}

export function stripOf(E0, E1, D) {
  const items = [];
  // A capability's declaration is also read from the model roles the estate keeps for it.
  const viaRoles = E0.roles === E1.roles ? new Set() : new Set([...(E0.roles ?? []), ...(E1.roles ?? [])].map((/** @type {any} */ r) => r.capability));
  for (const [cap, c] of Object.entries(E1.circuits)) {
    if ((E0.circuits[cap] === c && !viaRoles.has(cap)) || !live(c)) continue;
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
      runs: (ex?.runs ?? []).map((run) => ({
        given: run.given,
        before: r.before === undefined || !sv0 ? null : answerOf(sv0, cap, run, { at: r.at, node: r.before }, D),
        after: r.after === undefined ? null : answerOf(sv1, cap, run, { at: r.at, node: r.after }, D),
      })),
    }));
    items.push({ cap, changes: changes.map((ch) => ({ at: ch.at, via: ch.via, before: ch.before ?? null, after: ch.after ?? null, root: ch.root.at, has: { before: ch.before !== undefined, after: ch.after !== undefined } })), roots, example: ex?.label ?? null, others: otherParts(was ?? {}, now, D), isNew: !was, drawn: drawnOf(E0, E1, D, cap) });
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
const answered = (D, a, W) => (!a ? `<em>${esc(W.noAnswer)}</em>` : a.none ? `<em>${esc(W.uncalled)}</em>` : a.refused !== undefined ? `<span class="sev-need">${esc(W.refused)} ${esc(a.refused)}</span>` : `<code class="strip-val">${paintOf(D, 'json', JSON.stringify(a.value))}</code>`);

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
    const answers = it.example ? `<div class="strip-answers"><small>${esc(W.on)} ${esc(it.example)}</small><ul>${it.roots.map((/** @type {any} */ r) => `<li data-root="${esc(r.at)}"><code class="strip-at">${esc(r.at)}</code><ul>${r.runs.map((/** @type {any} */ x) => `<li><span>${esc(Object.entries(x.given).map(([k, v]) => `${k} ${v}`).join(', '))}</span>${x.before !== null ? `<span>${esc(W.before)}</span>${answered(D, x.before, W)}` : ''}<span>${esc(W.after)}</span>${answered(D, x.after, W)}</li>`).join('')}</ul></li>`).join('')}</ul></div>` : `<p class="ed-note">${esc(W.noExample)}</p>`;
    const d = it.drawn, drawn = d && (d.steps.length || d.providers.length || d.outcomes.length) ? `<div class="strip-drawn" data-t="strip-drawn"><small>${esc(W.drawn)}</small><ul>${d.steps.map((/** @type {any} */ s) => `<li>${esc(W.newStep)} <b>${esc(s.name)}</b> ${esc(W.on2)} <code>${esc(s.slot)}</code> ${esc(W.of2)} <code>${esc(s.platform ?? '')}</code></li>`).join('')}${d.bindings.map((/** @type {any} */ b) => `<li data-t="strip-binding">${esc(W.binds)} <b>${esc(b.provider)}</b> ${esc(W.through)} <code>${esc(b.port)}</code> ${esc(W.on2)} <code>${esc(b.slot)}</code></li>`).join('')}${d.providers.map((/** @type {any} */ p) => `<li>${esc(W.newProvider)} <b>${esc(p)}</b></li>`).join('')}${d.outcomes.map((/** @type {any} */ o) => `<li>${esc(W.newOutcome)} <b>${esc(o)}</b></li>`).join('')}</ul></div>` : '';
    return `<section class="strip-item" data-strip="${esc(it.cap)}">${head}<ul class="strip-list" data-t="strip-changes">${rows}</ul>${drawn}${answers}</section>`;
  }).join('');
  return `<section class="lens panel strip" aria-label="${esc(W.title)}" data-t="strip"><header class="lens-head tone-violet"><div class="lens-title"><h2>${esc(W.title)}</h2></div></header>${body}</section>`;
}

/**
 * Click a component of a circuit and it reveals what it holds as SEJ, in colour, previewed on the example the capability keeps: a step's
 * expression, what selects an outcome, what the result carries. A component that holds no expression says so and why.
 * @param {any} S @param {any} D @returns {string}
 */
export function revealOf(S, D) {
  const W = D.surface.panels.reveal;
  if (!S.sel || !S.cap || !S.E.circuits[S.cap]) return '';
  const i0 = S.sel.indexOf(':');
  const kind = i0 < 0 ? S.sel : S.sel.slice(0, i0), key = i0 < 0 ? '' : S.sel.slice(i0 + 1);
  const part = D.kinds.kinds[['named', 'unmatched'].includes(kind) ? 'then' : kind];
  if (!part) return '';
  const word = `${part.label}${key ? ` ${key}` : ''}`;
  /** @type {any} */ let decl = null;
  try { decl = sejView(withNamed(declarationOf(S.E, D, S.cap), S.E.circuits[S.cap]), D); } catch { return ''; }
  const sc = decl.scenarios[0];
  /** @type {string | null} */ let at = null;
  /** @type {any} */ let expr = null;
  if (kind === 'operation') {
    const i = sc.operations.findIndex((/** @type {any} */ o) => o.operationId === `${S.cap}.${key}`);
    if (i >= 0) { at = `/scenarios/0/portBindings/${i}/configuration/expression`; expr = sc.portBindings[i]?.configuration?.expression ?? null; }
  } else if (kind === 'variant') {
    const j = sc.variants.findIndex((/** @type {any} */ v) => v.id === key);
    if (j >= 0) { at = `/scenarios/0/variants/${j}/when`; expr = sc.variants[j].when; }
  } else if (kind === 'then' || kind === 'named' || kind === 'unmatched') {
    const i = sc.portBindings.length - 1;
    at = `/scenarios/0/portBindings/${i}/configuration/expression`; expr = sc.portBindings[i]?.configuration?.expression ?? null;
  }
  const head = `<h3>${esc(fill(expr ? W.title : W.none, { part: word }))}</h3>`;
  if (!at || !expr) return `<section class="lens reveal" data-t="reveal" data-reveal="none">${head}<p class="ed-note">${esc(W.why[kind] ?? W.why.other)}</p></section>`;
  const ex = exampleOf(D, S.cap);
  const answers = ex ? `<div class="strip-answers"><small>${esc(W.on)} ${esc(ex.label)}</small><ul>${ex.runs.map((/** @type {any} */ run) => `<li><span>${esc(Object.entries(run.given).map(([k, v]) => `${k} ${v}`).join(', '))}</span>${answered(D, answerOf(decl, S.cap, run, { at, node: expr }, D), D.surface.panels.strip)}</li>`).join('')}</ul></div>` : `<p class="ed-note">${esc(W.noExample)}</p>`;
  return `<section class="lens reveal" data-t="reveal" data-reveal="${esc(at)}">${head}<div data-t="reveal-sej">${json(D, expr)}</div>${answers}</section>`;
}

