// @ts-check
/**
 * The inspection of a conversion (Coding agent › Frontend kernel › Console files › a file): the original, its circuit and its saved SEJ as
 * one selection, and the original and its SEJ run on the same input, observed side by side. Pure: a state in, the screen's HTML out, every
 * word from data/inspect.json and every fact from the inspection the bundle put together (scripts/inspection.mjs): the original found in
 * its own syntax tree, each relation at its node, each visit run through the frontend kernel. Three questions stand apart for whatever is
 * selected: is there a saved conversion, where did the selected logic go (and how precisely), and did it agree, in this case and on this
 * visit only. Opening, selecting and reloading only read: nothing here starts a reader job, a comparison or a conversion.
 *
 *   inspectInitial(D, scene) → the inspection's state, or null for a scene that inspects nothing
 *   inspectApply(D, s, k, id, t) → true when the press was the inspection's (s changed in place)
 *   inspectTargets(D, S, out) · inspectVia(D, S, t) · inspectScreen(D, S) · inspectBar(D, S) · addressOf(D, S)
 */
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { drawCircuit } from '../../circuit-maintenance/js/draw.js';
import { paintOf, lineOf, inlineOf } from '../../coding-agent/js/syntax.js';
import { esc, btn, guide, circuitOf } from './view.js';
import { namedLayout } from './meaning.js';
import { runLights } from './catalogue.js';

// ------------------------------------------------------------------ reading the inspection

/** @param {any} D @param {any} S */
const insOf = (D, S) => D.inspections[S.insp.id];
/** The circuit the inspection draws, and the one its visits are calls in. @param {any} I */
const mainOf = (I) => I.circuits.find((/** @type {any} */ c) => c.id === I.inspect.circuit);
const visitsOf = (/** @type {any} */ I) => I.circuits.find((/** @type {any} */ c) => c.id === I.inspect.visits);
/** A circuit's steps by name, in its order. @param {any} c */
const namesOf = (c) => (c.source ? c.source.steps.map((/** @type {any} */ s) => s.name) : c.excerpt.map((/** @type {any} */ s) => s.name));
/** @type {Map<string, any>} */
const memo = new Map();
/** The original's lines: their first offsets, their text, and each in colour, the whole file painted once. @param {any} D @param {any} I */
function linesOf(D, I) {
  const key = `${I.id}|${I.original.full}`;
  if (memo.has(key)) return memo.get(key);
  const text = I.code.endsWith('\n') ? I.code.slice(0, -1) : I.code, raw = text.split('\n');
  const starts = raw.reduce((/** @type {number[]} */ a, /** @type {string} */ l, /** @type {number} */ i) => (a.push(i ? a[i - 1] + raw[i - 1].length + 1 : 0), a), []);
  const html = paintOf(D, 'javascript', text), open = /** @type {string} */ (/^<code[^>]*>/.exec(html)?.[0]);
  const out = { raw, starts, open, painted: html.slice(open.length).replace(/<\/code>$/, '').split('\n') };
  memo.set(key, out);
  return out;
}
/** Evaluation order: the visits' circuit (it binds the function and calls it) before the one it calls, each in its own step order. @param {any} I */
function rankOf(I) {
  const key = `rank|${I.id}`;
  if (!memo.has(key)) {
    const order = [visitsOf(I), mainOf(I), ...I.circuits.filter((/** @type {any} */ c) => c.id !== I.inspect.circuit && c.id !== I.inspect.visits)];
    memo.set(key, new Map(order.flatMap((c, ci) => namesOf(c).map((/** @type {string} */ n, /** @type {number} */ i) => [`${c.id}|${n}`, ci * 1000 + i]))));
  }
  return memo.get(key);
}
const ordered = (/** @type {any} */ I, /** @type {any[]} */ rs) => [...rs].sort((a, b) => rankOf(I).get(`${a.circuit}|${a.step}`) - rankOf(I).get(`${b.circuit}|${b.step}`) || a.i - b.i);
/** The step as the circuit holds it, and where. @param {any} I @param {string} circuit @param {string} step */
function stepOf(I, circuit, step) {
  const c = I.circuits.find((/** @type {any} */ x) => x.id === circuit), i = namesOf(c).indexOf(step);
  return { c, i, step: c.source ? c.source.steps[i] : null, trace: c.source ? c.trace.find((/** @type {any} */ t) => t.at === step) : c.excerpt[i] };
}

/** @param {any} D @param {any} I @param {string} circuit @param {string} step */
const labelOf = (D, I, circuit, step) => D.meaning.inspections[I.id].circuits[circuit].steps[step][0];

/** Saved model turns replayed from data. The code, each edge and its target come from the actual reading.
 * @param {any} D @param {any} I @param {any} X @param {any} d */
function reasoningHtml(D, I, X, d) {
  const m = D.meaning.inspections[I.id], rev = m.revision, W = D.meaning.words;
  const head = `<header>${icon(W.glyph)}<b>${esc(W.basis)}</b><small>${esc(fill(W.revision, { n: I.writing.reader.rules }))}</small></header>`;
  const stepNames = rev ? [...Object.keys(rev.draft), ...Object.values(rev.consumers)] : [];
  if (X.precision === 'line') return `<p class="ed-note">${icon('rows')}${esc(D.inspect.selection.lineAgree)}</p>`;
  if (d && (!rev || d.circuit !== rev.circuit || !stepNames.includes(d.step))) {
    const c = m.circuits[d.circuit], [label, why] = c.steps[d.step];
    const uses = new Set((I.readers[d.circuit]?.[d.step] ?? []).map((/** @type {any} */ r) => r.step));
    const refs = d.circuit === mainOf(I).id ? refsOf(I, d.step) : [];
    const links = (/** @type {string} */ title, /** @type {any[]} */ keys) => keys.length ? `<div class="fk-sem-pair"><b>${esc(title)}</b>${keys.map(key => btn('meaning:' + key, esc(c.steps[key][0]), 'fk-sem-link', c.steps[key][1])).join('')}</div>` : '';
    return `<section class="fk-inference">${head}<p><b>${esc(label)}</b> ${esc(why)}</p>`
      + `<p><b>${esc(fill(D.inspect.selection.lineAt, { line: d.line }))}</b> <code class="ca-paint" data-language="javascript">${lineOf(D, 'javascript', I.code.slice(d.start, d.end))}</code></p>`
      + `${links(W.reads, refs)}${links(W.feeds, [...uses])}<small>${esc(W.kept)}</small></section>`;
  }
  if (!rev) return `<section class="fk-inference">${head}<p>${esc(m.circuits[mainOf(I).id].purpose)}</p><small>${esc(W.kept)}</small></section>`;
  const labels = m.circuits[rev.circuit].steps;
  const pair = Object.keys(rev.draft).map((key) => {
    const reader = rev.consumers[key], part = selectStep(I, key);
    const step = (/** @type {string} */ name) => btn('meaning:' + name, esc(labels[name][0]), 'fk-sem-link' + (X.step === name ? ' on' : ''), labels[name][1]);
    return `<div class="fk-sem-pair"><code class="ca-paint" data-language="javascript">${lineOf(D, 'javascript', I.code.slice(part.s, part.e))}</code>${step(key)}${icon('arrow-right')}${step(reader)}</div>`;
  }).join('');
  return `<section class="fk-inference">${head}`
    + `<p><b>${esc(W.first)}</b> <s>${esc(Object.values(rev.draft).join(' · '))}</s></p>`
    + `<p><b>${esc(W.finding)}</b> ${esc(rev.finding)}</p><h4>${esc(W.revised)} ${icon('arrow-right')} ${esc(W.feeds)}</h4>${pair}<small>${esc(W.kept)}</small></section>`;
}

// ------------------------------------------------------------------ selecting

/** The construct a caret at a column of a line selects: the smallest that holds it, lifted to the node a name only points into. @param {any} D @param {any} I @param {number} L @param {number} C */
function selectAt(D, I, L, C) {
  const R = I.reading, off = linesOf(D, I).starts[L - 1] + C - 1;
  const tok = R.tokens.find((/** @type {any} */ t) => t.s <= off && off < t.e);
  if (!tok || tok.k === 'comment') return { s: off, e: off + 1, line: L, none: true };
  let best = -1;
  R.nodes.forEach((/** @type {any} */ n, /** @type {number} */ i) => { if (n.s <= tok.s && tok.e <= n.e && (best < 0 || n.e - n.s < R.nodes[best].e - R.nodes[best].s)) best = i; });
  if (best >= 0 && R.nodes[best].lift >= 0) best = R.nodes[best].lift;
  return best < 0 ? { s: tok.s, e: tok.e, line: L, none: true } : { s: R.nodes[best].s, e: R.nodes[best].e, line: L, node: best };
}
/** A line, whole. @param {any} D @param {any} I @param {number} L */
const selectLine = (D, I, L) => { const X = linesOf(D, I); return { s: X.starts[L - 1], e: X.starts[L - 1] + X.raw[L - 1].length, line: L, whole: true }; };
/** The code a step was read from: its first relation. @param {any} I @param {string} step */
function selectStep(I, step) {
  const r = I.relations.find((/** @type {any} */ x) => x.step === step);
  const node = I.reading.nodes.findIndex((/** @type {any} */ n) => n.s === r.start && n.e === r.end);
  return { s: r.start, e: r.end, line: r.line, ...(node >= 0 ? { node } : {}) };
}
/** Where the selection went: every relation inside it, in evaluation order. @param {any} I @param {any} sel */
const destinationsOf = (I, sel) => (!sel || sel.none ? [] : ordered(I, I.relations.filter((/** @type {any} */ r) => r.start >= sel.s && r.end <= sel.e)));
/** The steps the saved trace credits to a line, by circuit. @param {any} I @param {number} L */
const creditedOf = (I, L) => I.circuits.map((/** @type {any} */ c) => ({ c, steps: (c.source ? c.trace : c.excerpt).filter((/** @type {any} */ t) => t.line === L).map((/** @type {any} */ t) => t.at ?? t.name) })).filter((/** @type {any} */ x) => x.steps.length);

/** The three answers for what is selected. @param {any} D @param {any} S */
function answersOf(D, S) {
  const I = insOf(D, S), X = S.insp, sel = X.sel, Q = D.inspect.questions;
  const saved = { q: Q.saved, id: I.writing.state, says: fill(Q.saved.states[I.writing.state].says, { rules: I.writing.reader.rules, run: I.writing.reader.run.slice(0, 8) }) };
  const dests = X.precision === 'line' ? [] : destinationsOf(I, sel);
  let where = null;
  if (sel) {
    if (sel.none) where = 'none';
    else if (X.precision === 'line') where = creditedOf(I, sel.line).length ? 'line' : 'unmapped';
    else {
      const ex = I.reading.tokens.filter((/** @type {any} */ t) => t.s >= sel.s && t.e <= sel.e && !D.inspect.constructs.inert.includes(t.k));
      const tied = ex.filter((/** @type {any} */ t) => dests.some((/** @type {any} */ r) => r.start <= t.s && t.e <= r.end));
      where = !ex.length ? 'none' : tied.length === ex.length ? 'exact' : tied.length ? 'partly' : 'unmapped';
    }
  }
  return { saved: { ...saved, key: 'saved' }, where: where && { q: Q.where, id: where, key: 'where', says: Q.where.states[where].says }, agree: sel && !sel.none ? { ...agreeOf(D, S, dests), key: 'agree' } : null, dests };
}
/** Did the selected behavior agree: only this case's observations, on this visit, of the steps the selection went to. @param {any} D @param {any} S @param {any[]} dests */
function agreeOf(D, S, dests) {
  const I = insOf(D, S), X = S.insp, Q = D.inspect.questions.agree, k = caseOf(D, S), main = mainOf(I);
  const words = (/** @type {string} */ id, /** @type {string} */ says) => ({ q: Q, id, says });
  if (X.precision === 'line') return words('unobserved', D.inspect.selection.lineAgree);
  if (!k) return words('unobserved', D.inspect.selection.noCaseYet);
  const v = { case: k.word, visit: D.inspect.compare.visitWords[X.visit] };
  const steps = new Set(dests.filter((r) => r.circuit === main.id).map((r) => r.step));
  const seen = k.observations.filter((/** @type {any} */ o) => o.step && steps.has(o.step) && o.visit === X.visit);
  if (seen.some((/** @type {any} */ o) => !o.same)) return words('differs', fill(Q.states.differs.says, v));
  if (seen.length) return words('matched', fill(Q.states.matched.says, v));
  const run = k.runs[X.visit], calls = run.steps.filter((/** @type {any} */ s) => steps.has(s.name) && s.kind === 'call');
  if (calls.length && calls.every((/** @type {any} */ s) => s.skipped)) return words('skipped', fill(Q.states.skipped.says, v));
  return words('unobserved', fill(Q.states.unobserved.says, v));
}
/** The case applied, if one is. @param {any} D @param {any} S */
const caseOf = (D, S) => (S.insp.applied ? insOf(D, S).cases.find((/** @type {any} */ c) => c.id === S.insp.applied) ?? null : null);

// ------------------------------------------------------------------ the address

/** The address of what is open: the file, the pair, the selection, the step, the case and the visit, by reference. @param {any} D @param {any} S */
export function addressOf(D, S) {
  const I = insOf(D, S), X = S.insp, A = D.inspect.address, sel = X.sel, line = sel ? linesOf(D, I).starts[sel.line - 1] : 0;
  const q = [[A.frontend, encodeURIComponent(I.listing)], ['pair', `${I.original.full.slice(7, 19)}.${I.writing.digest.slice(7, 19)}`]];
  if (sel) q.push(['at', sel.whole ? `${sel.line}` : `${sel.line}:${sel.s - line + 1}-${sel.e - line}`]);
  if (X.step) q.push(['step', X.step]);
  if (X.applied) q.push(['case', X.applied], ['visit', X.visit]);
  if (X.precision !== 'exact') q.push(['positions', X.precision]);
  return `${A.base}?${q.map(([k, v]) => `${k}=${v}`).join('&')}`;
}
/** The state an address names, on the inspection it names. @param {any} D @param {any} X @param {string} addr */
function fromAddress(D, X, addr) {
  const I = D.inspections[X.id], q = new URLSearchParams(addr.split('?')[1] ?? ''), at = q.get('at');
  const out = { ...X, sel: null, step: null, dest: 0, why: false, meaning: false, raw: false, applied: null, obs: null, changed: false, precision: q.get('positions') ?? 'exact', hist: [], fwd: [] };
  if (at) {
    const [L, cols] = at.split(':'), line = Number(L);
    if (!cols) out.sel = selectLine(D, I, line);
    else { const [a, b] = cols.split('-').map(Number), base = linesOf(D, I).starts[line - 1], s = base + a - 1, e = base + b, node = I.reading.nodes.findIndex((/** @type {any} */ n) => n.s === s && n.e === e); out.sel = { s, e, line, ...(node >= 0 ? { node } : {}) }; }
  }
  if (q.get('step')) { out.step = q.get('step'); out.dest = Math.max(0, destinationsOf(I, out.sel).findIndex((r) => r.step === out.step)); }
  const k = I.cases.find((/** @type {any} */ c) => c.id === q.get('case'));
  if (k) { out.applied = k.id; out.pick = k.id; out.visit = q.get('visit') ?? 'from'; out.from = k.from; out.to = k.to; }
  return out;
}

// ------------------------------------------------------------------ state and presses

/** @param {any} D @param {any} sc */
export function inspectInitial(D, sc) {
  if (!sc.inspects) return null;
  const X = { id: sc.inspects, sel: null, step: null, dest: 0, why: false, meaning: false, raw: false, hist: [], fwd: [], pick: null, from: '', to: '', applied: null, visit: 'from', obs: null, changed: false, precision: 'exact', link: null, acked: [], wide: null, focus: null };
  return sc.opens ? { ...fromAddress(D, X, sc.opens), link: 'reopened' } : X;
}
/** The selection moves, the one before kept for Back. @param {any} X @param {any} sel @param {string | null} step @param {any} I */
function moveTo(X, sel, step, I) {
  if (X.sel && X.sel.s === sel.s && X.sel.e === sel.e && !!X.sel.whole === !!sel.whole && X.step === step) { X.focus = null; return; }
  if (X.sel) X.hist = [...X.hist, { sel: X.sel, step: X.step, dest: X.dest }];
  X.fwd = [];
  X.sel = sel; X.step = step; X.focus = null; X.obs = null;
  X.dest = step ? Math.max(0, destinationsOf(I, sel).findIndex((r) => r.step === step)) : 0;
}
/** @param {any} D @param {any} s @param {string} k @param {string} id @param {string} t */
export function inspectApply(D, s, k, id, t) {
  if (k === 'insp') { s.screen = 'inspect'; s.insp = { ...s.insp, id }; return true; }
  if (!s.insp || s.screen !== 'inspect') return false;
  const X = (s.insp = { ...s.insp, link: s.insp.link === 'copied' && t !== 'link:open' ? null : s.insp.link }), I = insOf(D, s);
  if (t !== 'link:open' && t !== 'link:copy' && X.link === 'reopened') X.link = null;
  if (['at', 'line', 'part', 'crumb', 'ref', 'first', 'precision'].includes(k)) X.meaning = false;
  if (k === 'at') { const [L, C] = id.split(':').map(Number), sel = selectAt(D, I, L, C); moveTo(X, X.precision === 'line' && !sel.none ? selectLine(D, I, L) : sel, null, I); }
  else if (k === 'line') moveTo(X, selectLine(D, I, Number(id)), null, I);
  else if (t === 'goto') { const L = Number(s.form['insp-goto']); if (L >= 1 && L <= linesOf(D, I).raw.length) X.focus = L; }
  else if (t === 'return') X.focus = null;
  else if (k === 'crumb') { const n = I.reading.nodes[Number(id)]; moveTo(X, { s: n.s, e: n.e, line: X.sel?.line ?? 1, node: Number(id) }, null, I); }
  else if (k === 'part' && id.startsWith('operation:')) { const step = id.slice(10).replace(/-request$/, ''); if (I.relations.some((/** @type {any} */ r) => r.step === step)) moveTo(X, selectStep(I, step), step, I); }
  else if (k === 'ref') moveTo(X, selectStep(I, id), id, I);
  else if (k === 'dest') { const n = destinationsOf(I, X.sel).length; X.dest = id === 'prev' ? (X.dest + n - 1) % n : id === 'next' ? (X.dest + 1) % n : Number(id) - 1; X.step = destinationsOf(I, X.sel)[X.dest]?.step ?? null; }
  else if (t === 'why') X.why = !X.why;
  else if (t === 'names') X.raw = !X.raw;
  else if (t === 'meaning') X.meaning = !X.meaning;
  else if (k === 'meaning') moveTo(X, selectStep(I, id), id, I);
  else if (t === 'back' && X.hist.length) { X.fwd = [{ sel: X.sel, step: X.step, dest: X.dest }, ...X.fwd]; Object.assign(X, X.hist.at(-1)); X.hist = X.hist.slice(0, -1); X.focus = null; }
  else if (t === 'forward' && X.fwd.length) { X.hist = [...X.hist, { sel: X.sel, step: X.step, dest: X.dest }]; Object.assign(X, X.fwd[0]); X.fwd = X.fwd.slice(1); X.focus = null; }
  else if (k === 'case') { const c = I.cases.find((/** @type {any} */ x) => x.id === id); X.pick = id; X.from = c.from; X.to = c.to; s.form = { ...s.form, 'insp-from': c.from, 'insp-to': c.to }; }
  else if (t === 'apply') {
    const from = s.form['insp-from'] ?? X.from, to = s.form['insp-to'] ?? X.to, c = I.cases.find((/** @type {any} */ x) => x.from === from && x.to === to);
    X.from = from; X.to = to; X.applied = c?.id ?? null; X.pick = c?.id ?? X.pick; X.visit = 'from'; X.obs = null; X.changed = false;
  }
  else if (k === 'visit') { X.visit = id; X.obs = null; }
  else if (k === 'obs') { X.obs = X.obs === id ? null : id; const o = caseOf(D, s)?.observations.find((/** @type {any} */ x) => x.id === id); if (o?.visit) X.visit = o.visit; }
  else if (t === 'first') {
    const c = caseOf(D, s), o = c?.observations[c.first];
    if (o) { X.obs = o.id; if (o.visit) X.visit = o.visit; if (o.step) moveTo(X, selectStep(I, o.step), o.step, I); X.obs = o.id; }
  }
  else if (t === 'changed') X.changed = !X.changed;
  else if (t === 'ack') { const c = caseOf(D, s); if (c) X.acked = [...new Set([...X.acked, `${c.id}:${c.observations[c.first]?.id}`])]; }
  else if (t === 'link:copy') X.link = 'copied';
  else if (t === 'link:open') { const kept = { hist: X.hist, fwd: X.fwd, acked: X.acked }; Object.assign(X, fromAddress(D, X, addressOf(D, s)), kept, { link: 'reopened' }); }
  else if (k === 'precision') { X.precision = id; if (X.sel && !X.sel.none && id === 'line') { X.hist = [...X.hist, { sel: X.sel, step: X.step, dest: X.dest }]; X.sel = selectLine(D, I, X.sel.line); X.step = null; X.dest = 0; } }
  else if (k === 'wide') X.wide = X.wide === id ? null : id;
  else return false;
  return true;
}
/** Every press the inspection draws now. @param {any} D @param {any} S @param {Set<string>} out */
export function inspectTargets(D, S, out) {
  if (!S.insp) return;
  const I = insOf(D, S);
  if (S.screen === 'files' && S.folder === folderOf(D, I)) out.add(`insp:${I.id}`);
  if (S.screen !== 'inspect') return;
  const X = S.insp, R = I.reading, [a, b] = R.lines;
  for (const t of R.tokens) out.add(`at:${t.l}:${t.c}`);
  for (let L = a; L <= b; L++) out.add(`line:${L}`);
  for (const x of ['input:insp-goto', 'goto', 'back', 'forward', 'link:copy', 'link:open', 'precision:exact', 'precision:line', 'apply', 'input:insp-from', 'input:insp-to', 'zoom:in', 'zoom:out', 'zoom:fit', 'wide:src', 'wide:board', 'wide:sel', 'wide:cmp']) out.add(x);
  if (X.focus && X.sel) out.add('return');
  for (const v of ['saved', 'incomplete', ...(I.evidence.differs.length ? ['differs'] : [])]) out.add(`fv:${v}`);
  for (const v of (caseOf(D, S) ?? I.cases[0]).visits) out.add(`visit:${v.id}`);
  for (const c of I.cases) out.add(`case:${c.id}`);
  const A = answersOf(D, S);
  out.add('qa:saved');
  out.add('names');
  out.add('meaning');
  if (X.meaning) for (const step of namesOf(mainOf(I))) out.add('meaning:' + step);
  if (X.sel) out.add('qa:where');
  if (X.sel && !X.sel.none) { out.add('qa:agree'); out.add('why'); A.dests.forEach((_, i) => out.add(`dest:${i + 1}`)); if (A.dests.length > 1) { out.add('dest:prev'); out.add('dest:next'); } }
  for (const c of crumbsOf(D, S)) if (c.i >= 0) out.add(`crumb:${c.i}`);
  for (const n of namesOf(mainOf(I))) out.add(`part:operation:${n}`);
  const d = A.dests[X.dest];
  if (d && d.circuit === mainOf(I).id) for (const r of refsOf(I, d.step)) out.add(`ref:${r}`);
  if (d) for (const x of I.readers[d.circuit]?.[d.step] ?? []) out.add(`ref:${x.step}`);
  const k = caseOf(D, S);
  if (k) { for (const v of k.visits) out.add(`visit:${v.id}`); for (const o of k.observations) out.add(`obs:${o.id}`); if (k.first >= 0) { out.add('first'); out.add('changed'); out.add('ack'); } }
}
/** A press that needs the inspection open first: the file's row on Files opens it. @param {any} D @param {any} S @param {string} t */
export function inspectVia(D, S, t) {
  if (!S.insp || S.screen === 'inspect') return null;
  const k = t.split(':')[0], I = insOf(D, S);
  if (k === 'insp') return S.screen !== 'files' ? 'view:files' : S.folder !== folderOf(D, I) ? `folder:${folderOf(D, I)}` : null;
  if (/^(at|line|goto|crumb|ref|dest|why|case|apply|visit|obs|first|changed|ack|back|forward|link|precision|return)$/.test(k) || t.startsWith('input:insp-')) return S.screen === 'files' ? `insp:${S.insp.id}` : 'view:files';
  return null;
}
/** The folder of the listing the inspected file is in. @param {any} D @param {any} I */
const folderOf = (D, I) => D.inventory.files.find((/** @type {any} */ f) => f.id === I.listing)?.folder;
/** The steps a step reads, by name. @param {any} I @param {string} step */
const refsOf = (I, step) => [...new Set(Object.entries(I.readers[mainOf(I).id] ?? {}).filter(([, xs]) => /** @type {any[]} */ (xs).some((x) => x.step === step)).map(([p]) => p))];

// ------------------------------------------------------------------ the original

/** The breadcrumb of the selection: the file, then each function, branch, conditional and logical it is in, then what it is. @param {any} D @param {any} S */
function crumbsOf(D, S) {
  const I = insOf(D, S), X = S.insp, R = I.reading, K = D.inspect.constructs.crumbs, Ws = D.inspect.source;
  if (!X.sel || X.sel.node === undefined) return [];
  const chain = [];
  for (let i = R.nodes[X.sel.node].up; i >= 0; i = R.nodes[i].up) if (K.includes(R.nodes[i].k)) chain.unshift(i);
  const word = (/** @type {number} */ i) => { const n = R.nodes[i]; return n.k === 'function' || n.k === 'branch' ? n.name : Ws.kinds[n.k] ?? n.k; };
  return [...chain.map((i) => ({ i, word: word(i), kind: R.nodes[i].k })), { i: -1, word: R.nodes[X.sel.node].name, kind: R.nodes[X.sel.node].k }];
}
const unesc = (/** @type {string} */ s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/**
 * A line a person can select in: each token a press of its own (at:line:column), the selection lit, the code a destination is tied to
 * underlined, and each destination's number after the last token of its code, as an editor shows a hint inline.
 * @param {any} D @param {any} I @param {number} L @param {any} X @param {any[]} dests
 */
function tokenLine(D, I, L, X, dests) {
  const Lx = linesOf(D, I), base = Lx.starts[L - 1], text = Lx.raw[L - 1], sel = X.sel;
  const paint = new Array(text.length).fill('');
  let at = 0;
  for (const m of Lx.painted[L - 1].matchAll(/<span class="([^"]+)">([^<]*)<\/span>|([^<]+)/g)) { const t = unesc(m[2] ?? m[3]); for (let j = 0; j < t.length; j++) paint[at + j] = m[1] ?? ''; at += t.length; }
  const run = (/** @type {number} */ a, /** @type {number} */ b) => { let out = ''; for (let i = a; i < b;) { let j = i; while (j < b && paint[j] === paint[i]) j++; out += paint[i] ? `<span class="${paint[i]}">${esc(text.slice(i, j))}</span>` : esc(text.slice(i, j)); i = j; } return out; };
  const inSel = (/** @type {number} */ s, /** @type {number} */ e) => !!sel && !sel.none && s >= sel.s && e <= sel.e;
  const ends = new Map();
  dests.forEach((r, i) => { if (r.line === L) ends.set(r.end, [...(ends.get(r.end) ?? []), i + 1]); });
  let out = '', pos = 0;
  for (const t of I.reading.tokens.filter((/** @type {any} */ x) => x.l === L)) {
    const s = t.s - base, e = Math.min(t.e - base, text.length);
    if (s > pos) out += inSel(base + pos, base + s) ? `<span class="is-sel">${run(pos, s)}</span>` : run(pos, s);
    const tied = dests.some((r) => r.start <= t.s && t.e <= r.end), here = sel?.none && sel.s >= t.s && sel.s < t.e;
    out += `<i class="fk-tok${inSel(t.s, t.e) ? ' is-sel' : ''}${tied ? ' is-tied' : ''}${here ? ' is-none' : ''}" data-t="at:${L}:${t.c}">${run(s, e)}</i>`;
    const ns = ends.get(t.e);
    if (ns) out += `<span class="fk-rns" aria-hidden="true">${ns.map((/** @type {number} */ n) => `<b class="${n - 1 === X.dest ? 'on' : ''}">${n}</b>`).join('')}</span>`;
    pos = e;
  }
  return out + run(pos, text.length);
}
/** @param {any} D @param {any} S @param {any} A */
function sourceHtml(D, S, A) {
  const I = insOf(D, S), X = S.insp, Ws = D.inspect.source, Lx = linesOf(D, I), [a, b] = I.reading.lines;
  const sel = X.sel, focus = X.focus ?? sel?.line ?? I.relations[0].line, line = X.precision === 'line';
  const credited = new Set(line ? Object.keys(I.credits).map(Number) : []);
  const rows = Lx.raw.map((/** @type {string} */ _, /** @type {number} */ i) => {
    const L = i + 1, live = L >= a && L <= b, whole = sel?.whole && sel.line === L;
    const gutter = live ? `<button type="button" class="fk-ln" data-t="line:${L}" tabindex="-1">${L}</button>` : `<span class="fk-ln">${L}</span>`;
    return `<div class="fk-inl${L === focus ? ' is-hit' : ''}${whole ? ' is-whole' : ''}${credited.has(L) ? ' is-credit' : ''}">${gutter}${Lx.open}${live ? tokenLine(D, I, L, X, A.dests) : Lx.painted[i]}</code></div>`;
  }).join('');
  const crumbs = crumbsOf(D, S), sep = `<i class="sep">${icon('chev-right')}</i>`;
  const trail = `<nav class="fk-incrumbs" aria-label="${esc(Ws.crumbs)}"><span class="crumb">${icon('file')}<span>${esc(I.file.split('/').at(-1))}</span></span>${crumbs.map((c) => `${sep}${c.i >= 0 ? btn(`crumb:${c.i}`, `${icon(c.kind === 'function' ? 'braces' : c.kind === 'branch' ? 'funnel' : 'route')}<span>${esc(c.word)}</span>`, 'crumb', fill(Ws.crumbSays, { what: c.word })) : `<span class="crumb here">${esc(c.word)}</span>`}`).join('')}${sel?.whole ? `${sep}<span class="crumb here">${esc(fill(Ws.lineWord, { line: sel.line }))}</span>` : ''}${sel?.none ? `${sep}<span class="crumb here is-none">${esc(Ws.noExec)}</span>` : ''}</nav>`;
  const head = `<header class="fk-idh"><span class="fk-tab on">${icon('file')}<span>${esc(I.file.split('/').at(-1))}</span></span>${guide('pin', D.inspect.pair.original, fill(Ws.pinned, { path: I.original.path, digest: I.original.full }), 'icon-only')}<span class="fk-tools"><label class="fk-goto">${icon('rows')}<span class="sr">${esc(Ws.gotoSays)}</span><input data-t="input:insp-goto" data-form="insp-goto" inputmode="numeric" placeholder="${esc(Ws.goto)}" value="${esc(S.form['insp-goto'] ?? '')}" aria-label="${esc(Ws.gotoSays)}"></label>${btn('goto', `<span>${esc(Ws.go)}</span>`, 'act')}${X.focus && sel ? btn('return', `${icon('target')}<span>${esc(Ws.return)}</span>`, 'act') : ''}${wideBtn(D, S, 'src')}</span></header>`;
  return `<section class="fk-idp fk-insrc" aria-label="${esc(Ws.head)}">${head}<div class="fk-ed fk-ined" data-hit="${focus}" tabindex="0" aria-label="${esc(Ws.about)}"><div class="fk-inlines">${rows}</div></div>${trail}</section>`;
}

// ------------------------------------------------------------------ the circuit

/** @param {any} D @param {any} S @param {string} id */
const wideBtn = (D, S, id) => { const W = D.inspect.wide, on = S.insp.wide === id; return btn(`wide:${id}`, icon(on ? 'collapse' : 'expand'), 'tb icon-only fk-widen', fill(on ? W.close : W.open, { what: W.what[id] })); };
/** @param {any} D @param {any} S @param {any} A */
function boardHtml(D, S, A) {
  const I = insOf(D, S), X = S.insp, Wc = D.inspect.circuit, Wk = D.inspect.compare, main = mainOf(I), src = main.source, { doc, lay } = circuitOf(D, src);
  // The camera frames what is open, so marks keep one size against the parts they sit on.
  const k = D.look.inspect.mark, box = Object.fromEntries(lay.parts.map((/** @type {any} */ p) => [p.t, p]));
  const c = caseOf(D, S), run = c ? c.runs[X.visit] : null;
  const lights = run ? runLights(src, doc, run, src.steps.length - 1) : new Map();
  const mine = A.dests.filter((/** @type {any} */ r) => r.circuit === main.id);
  const open = A.dests[X.dest], sel = open && open.circuit === main.id ? `operation:${open.step}` : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // Each destination's number on the step it went to; in line-only positions, every step the trace credits to the line, ringed.
  const per = new Map();
  A.dests.forEach((/** @type {any} */ r, /** @type {number} */ i) => { if (r.circuit === main.id) per.set(r.step, [...(per.get(r.step) ?? []), i + 1]); });
  const badges = [...per].map(([step, ns]) => { const r = box[`operation:${step}`]; return r ? ns.map((/** @type {number} */ n, /** @type {number} */ j) => `<g class="fk-cbadge fk-dbadge${n - 1 === X.dest ? ' on' : ''}" transform="translate(${r.x + 14 * k + j * 22 * k} ${r.y}) scale(${k})"><circle r="10"/><text y="4">${n}</text></g>`).join('') : ''; }).join('');
  const credited = X.precision === 'line' && X.sel ? creditedOf(I, X.sel.line).find((x) => x.c.id === main.id)?.steps ?? [] : [];
  const rings = [...credited.map((s) => ({ part: `operation:${s}`, tone: 'amber' })), ...(X.step && open ? [] : [])].map((m) => { const r = box[m.part]; return r ? `<rect class="fk-ring is-${m.tone}" x="${r.x - 5 * k}" y="${r.y - 5 * k}" width="${r.w + 10 * k}" height="${r.h + 10 * k}" rx="${12 * k}" style="stroke-width:${2.5 * k}"/>` : ''; }).join('');
  // Each observation of this visit made at a step, lettered on that step; the one pressed opens its two sides over it.
  const obs = c ? c.observations.map((/** @type {any} */ o, /** @type {number} */ i) => ({ ...o, letter: String.fromCharCode(65 + i) })).filter((/** @type {any} */ o) => o.step && o.visit === X.visit) : [];
  const letters = obs.map((/** @type {any} */ o) => { const r = box[`operation:${o.step}`]; return r ? `<g class="fk-cbadge fk-obadge${o.same ? '' : ' is-red'}" transform="translate(${r.x + r.w - 12 * k} ${r.y + r.h}) scale(${k})"><circle r="10"/><text y="4">${o.letter}</text></g>` : ''; }).join('');
  const pin = obs.find((/** @type {any} */ o) => o.id === X.obs);
  // The two sides open just over the step they were observed at, so the camera frames them together.
  const band = 0;
  let over = '';
  if (pin && box[`operation:${pin.step}`]) {
    const r = box[`operation:${pin.step}`], cw = 300 * k, h = 84 * k, gap = 44 * k, mid = r.x + r.w / 2, xl = Math.max(6, mid - cw - gap / 2), xr = xl + cw + gap, tone = pin.same ? 'ok' : 'red';
    const top = r.y - h - 30 * k;
    const card = (/** @type {number} */ x, /** @type {string} */ side, /** @type {any} */ v) => `<foreignObject x="${x}" y="${top}" width="${cw}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-callout is-${tone}" style="zoom:${k}"><span class="fk-ck"><i class="fk-tn">${pin.letter}</i><b>${esc(Wk.sides[side])}</b><small>${esc(D.inspect.types[v.type] ?? v.type)}</small></span>${valueHtml(D, v)}</div></foreignObject>`;
    const y = top + h / 2, leader = `<path class="fk-leader" style="stroke-width:${2 * k};stroke-dasharray:${6 * k} ${5 * k}" d="M${mid} ${y} V${r.y - 4 * k}"/>`;
    over = `${leader}${card(xl, 'original', pin.original)}${card(xr, 'sej', pin.sej)}<path class="fk-bridge is-${tone}" style="stroke-width:${3 * k}" d="M${xl + cw} ${y} H${xr}"/><g class="fk-vmark is-${tone}" transform="translate(${xl + cw + gap / 2} ${y}) scale(${k})"><circle r="15"/><text y="6">${pin.same ? '✓' : '✗'}</text></g>`;
  }
  const m = D.meaning.inspections[I.id], reading = m.circuits[main.id], W = D.meaning.words;
  const selected = open && m.circuits[open.circuit].steps[open.step];
  const purpose = `<div class="fk-purpose">${icon(W.glyph)}<div><b>${esc(selected?.[0] ?? W.inferred)}</b> ${esc(selected?.[1] ?? reading.purpose)}</div></div>`;
  const svg = drawCircuit(X.raw ? lay : namedLayout(D, src, lay, reading), { D: D.cm, c: doc, cap: main.id, sel, related, lights })
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 ${-band} ${lay.w} ${lay.h + band}" data-whole="0 ${-band} ${lay.w} ${lay.h + band}" preserveAspectRatio="xMidYMid meet"`)
    .replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}" data-part="${t}"`)
    .replace(/<\/svg>\s*$/, `<g class="fk-tlayer">${rings}${over}${badges}${letters}</g></svg>`);
  // The camera frames what is open: the observation pressed, else the steps the selection went to, else the whole circuit.
  const parts = pin ? [`operation:${pin.step}`] : X.precision === 'line' ? credited.map((s) => `operation:${s}`) : mine.map((/** @type {any} */ r) => `operation:${r.step}`);
  const frame = pin ? `obs:${pin.id}:${X.visit}` : parts.length ? `${X.precision}:${X.sel?.s}-${X.sel?.e}` : 'whole';
  const tool = (/** @type {string} */ id, /** @type {string} */ g, /** @type {string} */ word) => btn(`zoom:${id}`, icon(g), 'tb icon-only', word);
  const kernel = D.kernel.kernel, there = run ? `<small class="fk-on">${icon('replay')}<span>${esc(fill(Wk.visit, { n: c.visits.findIndex((/** @type {any} */ v) => v.id === X.visit) + 1, word: Wk.visitWords[X.visit] }))} · ${esc(c.word)}</span></small>` : '';
  return `<section class="fk-idp fk-idboard fk-inboard" aria-label="${esc(Wc.head)}"><header class="fk-idh">${icon('route')}<b>${esc(reading.title)}</b>${btn('names', icon('braces'), 'tb icon-only' + (X.raw ? ' on' : ''), X.raw ? W.show : W.raw)}${guide(W.glyph, W.inferred, W.kept, 'icon-only tone-violet')}${guide(kernel.glyph, kernel.word, fill(Wc.kernelSays, { kernel: kernel.word, runtime: kernel.runtime }), 'icon-only')}${there}<span class="fk-tools">${tool('out', 'zoom-out', Wc.zoom.out)}${tool('in', 'zoom-in', Wc.zoom.in)}${tool('fit', 'fit', Wc.zoom.fit)}${wideBtn(D, S, 'board')}</span></header>${purpose}`
    + `<div class="fk-svg fk-csvg fk-cam" data-cam="${esc(`insp|${main.id}`)}" data-frame="${esc(frame)}" data-parts="${esc([...new Set(parts)].join(' '))}" data-band="${pin ? '1' : ''}" role="figure" aria-label="${esc(main.id)}">${svg}</div></section>`;
}

// ------------------------------------------------------------------ the selection

/** A typed value as a person reads it. @param {any} v */
const shown = (v) => (v.type === 'NaN' ? 'NaN' : v.type === 'null' ? 'null' : v.type === 'absent' ? '—' : v.type === 'undefined' ? 'undefined' : v.type === 'string' ? JSON.stringify(v.value) : JSON.stringify(v.value));
/** @param {any} D @param {any} v */
const typedHtml = (D, v) => `<span class="fk-ty is-${esc(v.type)}"><small>${esc(D.inspect.types[v.type] ?? v.type)}</small>${v.type === 'json' ? inlineOf(D, v.value) : valueHtml(D, v)}</span>`;
/** A value in colour, as the JavaScript profile reads it; absent is no value, so it's the dash alone. @param {any} D @param {any} v */
const valueHtml = (D, v) => (v.type === 'absent' ? `<code>${esc(shown(v))}</code>` : `<code class="ca-paint" data-language="javascript">${lineOf(D, 'javascript', shown(v))}</code>`);
/** A value's lines as the SEJ pane shows them, each with its JSON pointer, folded where it fits. @param {any} v @param {number} width */
function sejLines(v, width) {
  /** @type {{ text: string, ptr: string, leaf: boolean }[]} */
  const out = [];
  const one = (/** @type {any} */ x) => (Array.isArray(x) ? `[${x.map(one).join(', ')}]` : x && typeof x === 'object' ? `{ ${Object.entries(x).map(([k, y]) => `${JSON.stringify(k)}: ${one(y)}`).join(', ')} }` : JSON.stringify(x));
  const walk = (/** @type {any} */ x, /** @type {string} */ ind, /** @type {string} */ lead, /** @type {string} */ ptr, /** @type {string} */ tail) => {
    const line = `${ind}${lead}${one(x)}${tail}`;
    if (line.length <= width || !x || typeof x !== 'object') { out.push({ text: line, ptr, leaf: true }); return; }
    const arr = Array.isArray(x), xs = arr ? x.map((y, i) => [String(i), '', y]) : Object.entries(x).map(([k, y]) => [k, `${JSON.stringify(k)}: `, y]);
    out.push({ text: `${ind}${lead}${arr ? '[' : '{'}`, ptr, leaf: false });
    xs.forEach(([k, l, y], i) => walk(y, `${ind}  `, l, `${ptr}/${String(k).replace(/~/g, '~0').replace(/\//g, '~1')}`, i < xs.length - 1 ? ',' : ''));
    out.push({ text: `${ind}${arr ? ']' : '}'}${tail}`, ptr, leaf: false });
  };
  walk(v, '', '', '', '');
  return out;
}
/** A step's SEJ in colour, the field its code went to marked, every step it reads a press to that step. @param {any} D @param {any} I @param {any} st @param {string} [field] */
function stepSejHtml(D, I, st, field = '') {
  const names = new Set(namesOf(mainOf(I))), Ws = D.inspect.selection;
  const rows = sejLines(st, 58).map((l) => {
    const marked = !!field && (l.ptr === field || (l.leaf && field.startsWith(`${l.ptr}/`)));
    const refs = [...l.text.matchAll(/"path": "([a-z][a-z0-9-]*)/g)].map((m) => m[1]).filter((n) => names.has(n));
    return `<div class="fk-sejl${marked ? ' is-field' : ''}"><code class="ca-paint" data-language="json">${lineOf(D, 'json', l.text)}</code>${[...new Set(refs)].map((n) => btn(`ref:${n}`, `${icon('arrow-up')}<span>${esc(labelOf(D, I, mainOf(I).id, n))}</span>`, 'fk-ref', fill(Ws.refSays, { step: n }))).join('')}</div>`;
  }).join('');
  return `<div class="fk-sej">${rows}</div>`;
}
/** @param {any} D @param {any} S @param {any} A */
function selectionHtml(D, S, A) {
  const I = insOf(D, S), X = S.insp, W = D.inspect.selection, R = D.inspect.roles, main = mainOf(I);
  const chip = (/** @type {any} */ a) => { const st = a.q.states[a.id]; return `<span class="chips fk-g fk-q"><span class="chip tone-${st.tone}" tabindex="0" data-t="qa:${a.key}" aria-label="${esc(`${a.q.word}: ${st.word}`)}">${icon(st.glyph)}<span class="chip-w"><small>${esc(a.q.word)}</small>${esc(st.word)}</span><span class="pop" role="tooltip"><b>${esc(a.q.word)} · ${esc(st.word)}</b><span>${esc(a.says)}</span><span class="fk-qs">${esc(a.q.says)}</span></span></span></span>`; };
  const qs = `<div class="fk-qrow">${chip(A.saved)}${A.where ? chip(A.where) : ''}${A.agree ? chip(A.agree) : ''}</div>`;
  let body = '';
  if (!X.sel) body = `<p class="ed-note">${icon('pointer')}<span>${esc(W.none)}</span></p>`;
  else if (X.sel.none) body = `<p class="ed-note">${icon('minus')}<span>${esc(D.inspect.source.noExec)}</span></p>`;
  else if (X.precision === 'line') {
    const cr = creditedOf(I, X.sel.line), n = cr.reduce((a, x) => a + x.steps.length, 0);
    body = `<p class="ed-note fk-lineonly">${icon('rows')}<span>${esc(fill(W.lineOnly, { n, line: X.sel.line, list: cr.map((x) => fill(W.lineCircuit, { n: x.steps.length, circuit: x.c.says })).join(', ') }))}</span></p>`
      + cr.map((x) => `<h4>${icon('route')}<span>${esc(x.c.id)}</span><small>${x.steps.length}</small></h4><div class="fk-credits">${x.steps.map((s) => `<span class="fk-credit" title="${esc(s)}">${esc(labelOf(D, I, x.c.id, s))}</span>`).join('')}</div>`).join('');
  } else {
    const d = A.dests[X.dest];
    const list = A.dests.map((r, i) => { const role = R[r.role]; return btn(`dest:${i + 1}`, `<i class="fk-tn">${i + 1}</i>${icon(role.glyph)}<span class="fk-dw"><b>${esc(labelOf(D, I, r.circuit, r.step))}</b><small>${esc(role.word)}${r.field ? ` · ${esc(r.field.split('/').slice(2).join('/'))}` : ''}</small></span>`, `fk-dest${i === X.dest ? ' on' : ''}${r.circuit === main.id ? '' : ' is-other'}`, `${role.says}`); }).join('');
    const nav = A.dests.length > 1 ? `<span class="fk-dnav">${btn('dest:prev', icon('step-back'), 'tb icon-only', W.previous)}<small>${esc(fill(W.of, { n: X.dest + 1, total: A.dests.length }))}</small>${btn('dest:next', icon('step-fwd'), 'tb icon-only', W.next)}</span>` : '';
    body = `<h4>${icon('route')}<span>${esc(W.destinations)}</span>${nav}</h4><div class="fk-dests">${list || `<span class="fk-quiet">${esc(W.uncovered)}</span>`}</div>`;
    if (d) {
      const at = stepOf(I, d.circuit, d.step), saved = at.c.saved?.[d.step], role = R[d.role];
      const pointer = `/sources/${d.circuit}/steps/${at.i}${d.field ?? ''}`;
      const badge = saved ? guide('lock', W.saved, W.savedSays, 'tone-green') : at.step ? guide('flask', W.design, W.designSays, 'tone-violet') : '';
      const sej = at.step ? stepSejHtml(D, I, at.step, d.field) : `<p class="ed-note">${icon('braces')}<span>${esc(fill(W.excerpt, { step: d.step, form: at.trace.form, line: at.trace.line }))}</span></p>`;
      const tr = at.trace, rule = I.writing.rules[tr.rule];
      const readers = I.readers[d.circuit]?.[d.step] ?? [];
      const why = X.why ? `<div class="fk-why"><dl>`
        + `<dt>${esc(W.rule)}</dt><dd><b>${esc(tr.rule)}</b> · ${esc(fill(W.revision, { n: tr.n ?? I.writing.reader.rules }))}<small>${esc(rule?.says ?? '')}</small></dd>`
        + `<dt>${esc(W.form)}</dt><dd><code>${esc(tr.form)}</code> · ${esc(fill(W.lineAt, { line: tr.line }))}</dd>`
        + (at.step?.when !== undefined ? `<dt>${esc(W.when)}</dt><dd>${inlineOf(D, at.step.when)}</dd>` : '')
        + (at.step?.provider ? `<dt>${esc(W.provider)}</dt><dd>${icon('plug')}<b>${esc(at.step.provider)}</b></dd><dt>${esc(W.kernel)}</dt><dd>${icon(D.kernel.kernel.glyph)}<b>${esc(D.kernel.kernel.word)}</b><small>${esc(D.kernel.kernel.runtime)}</small></dd>` : '')
        + `<dt>${esc(W.consumers)}</dt><dd>${readers.length ? readers.map((x) => btn(`ref:${x.step}`, `${icon('arrow-right')}<span>${esc(fill(W.consumerSays, { step: labelOf(D, I, d.circuit, x.step), pointer: x.pointer }))}</span>`, 'fk-ref')).join('') : '—'}</dd>`
        + `</dl></div>` : '';
      const visits = d.circuit === main.id ? `<h4>${icon('replay')}<span>${esc(W.visits)}</span></h4><div class="fk-visits">${(caseOf(D, S) ?? I.cases[0]).visits.map((/** @type {any} */ v, /** @type {number} */ i) => btn(`visit:${v.id}`, `<i class="fk-tn">${i + 1}</i><span>${esc(fill(W.visitSays, { call: labelOf(D, I, visitsOf(I).id, v.call), line: stepOf(I, visitsOf(I).id, v.call).trace.line }))}</span><small>${esc(D.inspect.compare.visitWords[v.id])}</small>`, `fk-visit${X.visit === v.id ? ' on' : ''}`)).join('')}</div>` : '';
      body += `<div class="fk-dopen"><header><i class="fk-tn">${X.dest + 1}</i>${icon(role.glyph)}<b>${esc(labelOf(D, I, d.circuit, d.step))}</b><small>${esc(d.step)} · ${esc(role.word)}</small>${badge}${btn('why', `${icon('question')}<span>${esc(W.why)}</span>`, `act${X.why ? ' on' : ''}`)}</header>`
        + `<p class="fk-ptr">${icon('link')}<span>${esc(fill(W.resolved, { pointer }))}</span></p>${sej}${why}${visits}</div>`;
    }
  }
  const words = D.meaning.words;
  const explain = btn('meaning', icon(words.glyph) + '<span>' + esc(X.meaning ? words.return : words.title) + '</span>', 'act' + (X.meaning ? ' on' : ''), X.meaning ? words.return : words.inspect);
  return `<section class="fk-idp fk-insel" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('inspect')}<b>${esc(W.head)}</b>${guide('info', W.head, W.about, 'icon-only')}<span class="fk-tools">${explain}${wideBtn(D, S, 'sel')}</span></header><div class="fk-idbody">${qs}${X.meaning ? reasoningHtml(D, I, X, A.dests[X.dest]) : body}</div></section>`;
}

// ------------------------------------------------------------------ the comparison

/** @param {any} D @param {any} S */
function compareHtml(D, S) {
  const I = insOf(D, S), X = S.insp, W = D.inspect.compare, c = caseOf(D, S);
  const cases = I.cases.map((/** @type {any} */ k) => btn(`case:${k.id}`, `${icon(k.id === X.applied ? 'check' : 'fixture')}<span>${esc(k.word)}</span>`, `seg-b${k.id === X.pick ? ' on' : ''}`, k.says)).join('');
  const zone = I.zones[(I.cases.find((/** @type {any} */ k) => k.id === X.pick) ?? I.cases[0]).zone];
  const field = (/** @type {string} */ id, /** @type {string} */ word) => `<label class="fk-tf"><small>${esc(word)}</small><input data-t="input:insp-${id}" data-form="insp-${id}" value="${esc(S.form[`insp-${id}`] ?? X[id] ?? '')}" placeholder="${esc(W.empty)}" spellcheck="false"></label>`;
  const form = `<div class="fk-cform"><span class="seg fk-cases">${cases}</span><span class="fk-zone">${icon('clock')}<small>${esc(W.zone)}</small><b>${esc(zone.label)}</b></span>${field('from', W.from)}${field('to', W.to)}${btn('apply', `${icon('play')}<span>${esc(W.apply)}</span>`, 'act primary', W.applySays)}${guide('flask', W.design, W.designSays, 'icon-only tone-violet')}</div>`;
  if (!c) return wrap(D, S, `${form}<p class="ed-note">${icon('info')}<span>${esc(W.waits)}</span></p>`);
  const visits = `<span class="seg fk-vsw">${c.visits.map((/** @type {any} */ v, /** @type {number} */ i) => btn(`visit:${v.id}`, `${icon('replay')}<span>${esc(fill(W.visit, { n: i + 1, word: W.visitWords[v.id] }))}</span><small>${esc(labelOf(D, I, visitsOf(I).id, v.call))}</small>`, `seg-b${X.visit === v.id ? ' on' : ''}`)).join('')}</span>`;
  const first = c.first >= 0 ? c.observations[c.first] : null, acked = first && X.acked.includes(`${c.id}:${first.id}`);
  const rows = c.observations.map((/** @type {any} */ o, /** @type {number} */ i) => {
    const mark = i === c.first ? `<span class="fk-omark is-red">${esc(W.firstMark)}</span>` : i === c.last && c.first >= 0 ? `<span class="fk-omark">${esc(W.lastMatching)}</span>` : '';
    const where = o.visit ? `${esc(W.visitWords[o.visit])}${o.step ? ` · ${esc(labelOf(D, I, mainOf(I).id, o.step))}` : ''}` : esc(W.kinds[o.kind]);
    const row = btn(`obs:${o.id}`, `<i class="fk-tn${o.same ? '' : ' is-red'}">${String.fromCharCode(65 + i)}</i><span class="fk-ow"><b>${esc(o.says)}</b><small>${esc(W.kinds[o.kind])} · ${where}</small>${mark}</span>${typedHtml(D, o.original)}${typedHtml(D, o.sej)}<span class="fk-ov ${o.same ? 'is-ok' : 'is-red'}">${icon(o.same ? 'check' : 'x')}</span>`, `fk-obs${X.obs === o.id ? ' on' : ''}${o.visit && o.visit !== X.visit ? ' is-other' : ''}${i === c.first ? ' is-first' : ''}`);
    // The observation open stands in its pane's view once, as a line picked in the editor does.
    return X.obs === o.id ? row.replace('<button ', `<button data-stand="obs:${esc(c.id)}:${esc(o.id)}" `) : row;
  }).join('');
  const headRow = `<div class="fk-obs fk-obshead" aria-hidden="true"><i></i><span></span><b>${esc(W.sides.original)}</b><b>${esc(W.sides.sej)}</b><span></span></div>`;
  const tools = first ? `<span class="fk-ctools">${btn('first', `${icon('difference')}<span>${esc(W.first)}</span>`, 'act', W.firstSays)}${btn('changed', `${icon('question')}<span>${esc(W.changed)}</span>`, `act${X.changed ? ' on' : ''}`, W.changedAbout)}${btn('ack', `${icon(acked ? 'check' : 'eye')}<span>${esc(acked ? W.acked : W.ack)}</span>`, `act${acked ? ' on' : ''}`, W.ackSays)}${acked ? `<span class="fk-still">${icon('difference')}<span>${esc(W.open)}</span></span>` : ''}</span>` : `<span class="fk-ctools"><span class="fk-still is-ok">${icon('check-circle')}<span>${esc(fill(W.allMatched, { case: c.word }))}</span></span></span>`;
  return wrap(D, S, `${form}<div class="fk-vrow">${visits}${tools}</div><div class="fk-obslist">${headRow}${rows}</div>${X.changed && first ? changedHtml(D, S, c, first) : ''}`);
}
/** What changed at the first difference: the typed values, what each side drew, the reads each sent, and where the SEJ's value came from. @param {any} D @param {any} S @param {any} c @param {any} o */
function changedHtml(D, S, c, o) {
  const I = insOf(D, S), W = D.inspect.compare;
  const chip = c.observations.find((/** @type {any} */ x) => x.kind === 'rendered'), read = c.observations.find((/** @type {any} */ x) => x.kind === 'outbound');
  const src = (/** @type {string} */ id) => { const x = I.sources.find((/** @type {any} */ s) => s.id === id); return x ? `<div class="fk-srcx"><small>${icon('file')}${esc(x.path)} · ${esc(fill(W.fromLine, { line: x.line }))}</small><pre class="ca-paint" data-language="javascript">${x.lines.map((/** @type {string} */ l, /** @type {number} */ i) => `<span class="${x.from + i === x.line ? 'is-hit' : ''}"><i>${x.from + i}</i>${lineOf(D, 'javascript', l)}</span>`).join('\n')}</pre></div>` : ''; };
  const answer = o.step ? c.runs[o.visit].steps.find((/** @type {any} */ s) => s.name === o.step) : null;
  const visitN = c.visits.findIndex((/** @type {any} */ v) => v.id === o.visit) + 1;
  return `<div class="fk-changed"><h4>${icon('question')}<span>${esc(W.changed)}</span></h4>`
    + `<div class="fk-cg"><section><h5>${esc(fill(W.typed, { at: o.step ? labelOf(D, I, mainOf(I).id, o.step) : o.says }))}</h5><div class="fk-two"><span><small>${esc(W.sides.original)}</small>${typedHtml(D, o.original)}</span><span><small>${esc(W.sides.sej)}</small>${typedHtml(D, o.sej)}</span></div></section>`
    + (chip ? `<section><h5>${esc(W.chip)}</h5><div class="fk-two"><span><small>${esc(W.sides.original)}</small><b class="fk-pa">${esc(chip.original.type === 'absent' ? W.absent : W.present)}</b>${chip.original.type === 'string' ? `<code>${esc(chip.original.value)}</code>` : ''}</span><span><small>${esc(W.sides.sej)}</small><b class="fk-pa">${esc(chip.sej.type === 'absent' ? W.absent : W.present)}</b>${chip.sej.type === 'string' ? `<code>${esc(chip.sej.value)}</code>` : ''}</span></div>${src(chip.source)}</section>` : '')
    + (read ? `<section><h5>${esc(W.reads)}</h5><p class="fk-quiet">${esc(W.readsSays)}</p><div class="fk-two"><span><small>${esc(W.sides.original)}</small>${typedHtml(D, read.original)}</span><span><small>${esc(W.sides.sej)}</small>${typedHtml(D, read.sej)}</span></div></section>` : '')
    + `<section><h5>${esc(W.inspection)}</h5><p class="fk-quiet">${esc(W.inspectionSays)}</p>${src('adapter')}</section>`
    + (answer ? `<section><h5>${esc(W.event)}</h5><p>${esc(fill(W.eventSays, { provider: answer.request ? 'embody' : '', step: o.step, answer: JSON.stringify(answer.answer), visit: visitN }))}</p>${answer.request ? `<div class="fk-two"><span><small>${esc(W.request)}</small>${inlineOf(D, answer.request)}</span><span><small>${esc(W.answered)}</small>${inlineOf(D, answer.answer)}</span></div>` : ''}</section>` : '')
    + `</div></div>`;
}
/** @param {any} D @param {any} S @param {string} body */
const wrap = (D, S, body) => `<section class="fk-idp fk-idpane fk-incmp" aria-label="${esc(D.inspect.compare.head)}"><header class="fk-idh">${icon('comparison')}<b>${esc(D.inspect.compare.head)}</b>${guide('info', D.inspect.compare.head, D.inspect.compare.about, 'icon-only')}<span class="fk-tools">${wideBtn(D, S, 'cmp')}</span></header><div class="fk-idbody">${body}</div></section>`;

// ------------------------------------------------------------------ the bar and the screen

/** The file's own verdicts, the pair, the history, the link and the positions, in the view bar. @param {any} D @param {any} S */
export function inspectBar(D, S) {
  const I = insOf(D, S), X = S.insp, W = D.inspect, B = W.bar, E = I.evidence;
  const st = W.questions.saved.states[I.writing.state];
  const chip = (/** @type {any} */ x, /** @type {string} */ says, /** @type {string} */ key) => `<span class="chips fk-g"><span class="chip tone-${x.tone}" tabindex="0" data-t="fv:${key}" aria-label="${esc(x.word)}">${icon(x.glyph)}<span class="chip-w">${esc(x.word)}</span><span class="pop" role="tooltip"><b>${esc(x.word)}</b><span>${esc(says)}</span></span></span></span>`;
  const verdicts = chip(st, fill(st.says, { rules: I.writing.reader.rules, run: I.writing.reader.run.slice(0, 8) }), 'saved')
    + (E.differs.length ? chip(W.file.differs, fill(W.file.differs.says, { list: E.differs.map((/** @type {any} */ d) => d.says ? `${d.word} (${d.says})` : d.word).join('; ') }), 'differs') : '')
    + chip(W.file.incomplete, fill(W.file.incomplete.says, { ...E.retained, list: E.unobserved.map((/** @type {any} */ u) => `${u.word}: ${u.says}`).join(' ') }), 'incomplete');
  const pair = guide(W.pair.glyph, W.pair.word, fill(W.pair.says, { path: I.original.path, bytes: `${I.original.bytes} bytes`, original: I.original.full, writing: I.writing.digest, run: I.writing.reader.run, rules: I.writing.reader.rules }), 'icon-only');
  const pos = `<span class="seg fk-pos" role="radiogroup" aria-label="${esc(B.precision)}"><small>${esc(B.precision)}</small>${['exact', 'line'].map((p) => btn(`precision:${p}`, `${icon(p === 'exact' ? 'target' : 'rows')}<span>${esc(B[p])}</span>`, `seg-b${X.precision === p ? ' on' : ''}`, B[`${p}Says`])).join('')}</span>`;
  const link = X.link === 'copied' ? `<span class="fk-link is-copied">${icon('check')}<span>${esc(B.copied)}</span><code>${esc(addressOf(D, S))}</code>${btn('link:open', `${icon('replay')}<span>${esc(B.reload)}</span>`, 'act', B.linkSays)}</span>` : X.link === 'reopened' ? `<span class="fk-link is-reopened">${icon('replay')}<span>${esc(B.reopened)}</span></span>` : '';
  return `<div class="fk-inbar">${verdicts}${pair}<span class="fk-hist">${btn('back', icon('undo'), `tb icon-only${X.hist.length ? '' : ' is-off'}`, B.back)}${btn('forward', icon('redo'), `tb icon-only${X.fwd.length ? '' : ' is-off'}`, B.forward)}</span>${btn('link:copy', `${icon('link')}<span>${esc(B.copy)}</span>`, 'act', B.linkSays)}${link}${pos}</div>`;
}
/** @param {any} D @param {any} S */
export function inspectScreen(D, S) {
  const A = answersOf(D, S), X = S.insp, on = X.wide;
  const lay = (/** @type {string} */ id, /** @type {string} */ html) => (on ? html.replace('<section class="', on === id ? '<section class="is-wide ' : '<section inert class="') : html);
  return `<div class="fk-page fk-idpage"><div class="fk-board fk-ins${on ? ' has-wide' : ''}"><div class="fk-instrip">${inspectBar(D, S)}</div><div class="fk-inleft">${lay('src', sourceHtml(D, S, A))}</div><div class="fk-inright">${lay('board', boardHtml(D, S, A))}<div class="fk-inlow">${lay('sel', selectionHtml(D, S, A))}${lay('cmp', compareHtml(D, S))}</div></div></div></div>`;
}
/** The file's link on Files: its inspection, and the three answers the file holds. @param {any} D @param {any} S @param {string} file */
export function inspectionOfFile(D, S, file) {
  if (!S.insp) return null;
  const I = insOf(D, S);
  return I.listing === file ? I : null;
}
export { answersOf };
