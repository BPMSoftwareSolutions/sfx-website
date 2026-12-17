// @ts-check
/**
 * What a compact line opens onto: the named object behind it, at the exact revision the message pinned, one level at a time. Each kind of
 * object answers the most immediate question first and offers its relations beneath, each a disclosure of its own that opens only when the
 * person asks, so nothing below a closed one is drawn. Everything shown is read from the object's own declarative data: the design's subject
 * (data/subjects), the circuit maintenance session (read where that design keeps it) or Run Analysis's record, and every result is worked out
 * by the circuit maintenance design's SEJ evaluator (js/sej.js), so a later edit can never change what an earlier line shows. Pure.
 *
 *   nodeOf(object, ctx)   -> { body, more: [{ id, word, node: () => node }] }   a node and its relations, unrendered until opened
 *   factsOf(object, ctx)  -> the values a compact line's words are filled from
 */
import { sha256 } from '../../circuit-maintenance/js/declaration.js';
import { run, traceOf, nodeAt, rulesOf } from './sej.js';
import { stripOfSources, stripHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { icon as wbIcon } from '../../../src/views/workbench/icons.js';
import { PROGRAM_KINDS, programFacts, programNode, specView, runsOf, fixturesHtml } from './program.js';
import { REPO_KINDS, repoFacts, repoNode } from './repo.js';
import { REUSE_KINDS, reuseFacts, reuseNode } from './reuse.js';
import { codeOf, inlineOf, lineOf, paintOf } from './syntax.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/**
 * What a step did to a capability's SEJ, drawn by circuit maintenance's shared strip (js/sej-strip.js), the only strip: each strip view it is
 * handed (stripOfWorld, or stripOfSources of two versions of a source the bundle keeps, D.sej). @param {any} D @param {any[]} items
 */
export const stripHtml = (D, items) => `<div class="ca-bp"><section class="sej-strip" data-t="strip" aria-label="${esc(D.cm.strip.title)}">${items.map((it) => stripHtmlOf(it, { D: D.cm, W: D.cm.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D, l, t) })).join('')}</section></div>`;
/** Two versions of a source compared by the shared strip. @param {any} D @param {any} before @param {any} after */
export const sejChangeOf = (D, before, after) => stripOfSources(before, after, { D: D.cm });

/** @param {any} s */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** An icon of the app's sprite, as text. @param {string} n @param {string} [cls] */
export const icon = (n, cls = 'wb-i-xs') => String(wbIcon(n, cls));
/** A value at a dotted path. @param {any} v @param {string} k */
const get = (v, k) => k.split('.').reduce((/** @type {any} */ o, p) => o?.[p], v);
/**
 * Fill {name}, {name:8} (the first 8 characters) and {name|words} (the words when there is no value) from values. A list is its items
 * joined with commas; a slot without a value or words stays as it is. @param {string} s @param {any} v
 */
export const fill = (s, v) => String(s ?? '').replace(/\{([\w.]+)(?::(\d+))?(?:\|([^}]*))?\}/g, (m, k, n, d) => { const x = get(v, k); if (x == null) return d ?? m; const t = Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : String(x); return n ? t.slice(0, Number(n)) : t; });
/** The value a JSON pointer names. @param {any} doc @param {string} p */
export const pointer = (doc, p) => (!p || p === '/' ? doc : p.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o?.[k], doc));
/** A reference into a source the design reads by reference, or into one of its programs by the program's id: name#/pointer. @param {any} D @param {string} ref */
export function sourceAt(D, ref) {
  const [name, p] = String(ref).split('#');
  const src = D.sources[name] ?? (D.programs?.[name] ? { doc: D.programs[name] } : null);
  if (!src) throw new Error(`no source ${name}`);
  return pointer(src.doc, p ?? '');
}

const p = (/** @type {string} */ s, cls = '') => `<p class="ca-p${cls ? ` ${cls}` : ''}">${esc(s)}</p>`;
/** Words as they are; a value drawn in colour comes as its markup ({ html }). @param {[string, string | { html: string }][]} rows */
const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${typeof v === 'string' ? esc(v) : v.html}</dd>`).join('')}</dl>`;
/** A sentence with a value in it drawn in colour, where its template names it. @param {any} D @param {string} s @param {Record<string, any>} v @param {string} key the value's name */
const pWith = (D, s, v, key) => { const [a, b] = fill(s, { ...v, [key]: '\u0000' }).split('\u0000'); return `<p class="ca-p">${esc(a)}${inlineOf(D, v[key])}${esc(b ?? '')}</p>`; };
/** @param {string[]} items */
const ul = (items, cls = '') => `<ul class="ca-ul${cls ? ` ${cls}` : ''}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** A link out to another destination, which the conversation keeps its place for. @param {string} t @param {any} away @param {string} word */
const out = (t, away, word) => `<button type="button" class="wb-btn wb-btn-ghost wb-btn-sm ca-out" data-t="${esc(t)}" data-cmd="${esc(JSON.stringify({ away }))}">${icon(GL.external)}<span>${esc(word)}</span></button>`;
/** A relation, its node made only when it opens. @param {string} id @param {string} word @param {() => any} node */
const rel = (id, word, node) => ({ id, word, node });

// ------------------------------------------------------------------ the pickup subject

/** @param {any} D @param {string} id */
const subjectOf = (D, id) => D.subjects[id];
/** @param {any} s @param {number} n */
export const revOf = (s, n) => s.revisions.find((/** @type {any} */ r) => r.n === n) ?? s.revisions[0];
/** @param {any} ex */
export const scopeOf = (ex) => ({ input: ex.given, inventory: ex.inventory });
/** An example's outcome at a revision, as the evaluator works it out. @param {any} s @param {number} n @param {any} ex */
export const outcomeOf = (s, n, ex) => { const r = run(revOf(s, n).selection, scopeOf(ex)); return r.refused ? `REFUSED ${r.refused}` : r.value; };
/** Every example at a revision, against what a requirement expects. @param {any} s @param {number} n @param {string} [req] */
export function examplesOf(s, n, req) {
  const q = req ?? revOf(s, n).requirement;
  return s.examples.map((/** @type {any} */ ex) => { const observed = outcomeOf(s, n, ex); return { ex, expected: ex.expect[q], observed, ok: observed === ex.expect[q] }; });
}
/** The whole declaration at a revision: what its digest is of. @param {any} s @param {number} n */
export const declarationOf = (s, n) => ({ capability: s.id, revision: n, obligation: s.obligation, given: s.given, event: { step: s.event.step, reuse: s.event.reuse, binding: s.event.binding, passes: s.event.passes, returns: s.event.returns }, selection: revOf(s, n).selection, outcomes: s.outcomes.map((/** @type {any} */ o) => o.id), experience: s.experience });
/** @param {any} s @param {number} n */
export const digestOf = (s, n) => sha256(JSON.stringify(declarationOf(s, n)));
/** The pickup message's fields on an example at a revision. @param {any} s @param {number} n @param {any} ex */
export function messageOf(s, n, ex) {
  const outcome = outcomeOf(s, n, ex);
  return Object.fromEntries(s.experience.fields.map((/** @type {any} */ f) => [f.id, f.from === 'outcome' ? f.map[outcome] ?? outcome : fill(f.template, ex.given)]));
}

/**
 * Where a failing example's evaluation turns away from what it should give: the first branch whose taken side can't reach the expected
 * outcome while the other side can. @param {any} x @param {any} scope @param {string} expected
 */
function divergenceOf(x, scope, expected) {
  const reaches = (/** @type {any} */ n) => (!n || typeof n !== 'object' ? false : n.op === 'literal' ? n.value === expected : n.op === 'if' ? reaches(n.then) || reaches(n.else) : false);
  /** @param {any} n @param {string} at @returns {any} */
  const walk = (n, at) => {
    if (!n || n.op !== 'if') return null;
    const w = run(n.when, scope);
    const yes = !w.refused && !!w.value;
    const taken = yes ? n.then : n.else, other = yes ? n.else : n.then;
    if (!reaches(taken) && reaches(other)) return { ptr: `${at}/when`, node: n.when, value: w.value, taken: yes ? 'then' : 'else' };
    return walk(taken, `${at}/${yes ? 'then' : 'else'}`);
  };
  return walk(x, '');
}

/** The pickup lane: the given, the inventory read, the outcome selection and the outcomes, an outcome lit when one was reached. @param {any} D @param {any} s @param {number} n @param {string | null} lit */
function laneOf(D, s, n, lit) {
  const L = D.look.lane, W = D.surface.inspect.lane;
  const boxes = [
    { t: W.given, sub: s.given.map((/** @type {any} */ g) => g.name).join(' · '), tone: 'gold' },
    { t: s.event.reuse, sub: s.event.binding, tone: 'accent' },
    { t: fill(W.selection, { n }), sub: W.selectionSub, tone: 'accent' },
  ];
  const x = (/** @type {number} */ i) => L.pad + i * (L.w + L.gap);
  const outsX = x(boxes.length), h = Math.max(L.h, s.outcomes.length * (L.out + L.outGap) - L.outGap);
  const H = h + L.pad * 2, Wd = outsX + L.outW + L.pad, mid = L.pad + h / 2;
  const box = boxes.map((b, i) => `<g class="ca-lane-box ca-tone-${b.tone}"><rect x="${x(i)}" y="${mid - L.h / 2}" width="${L.w}" height="${L.h}" rx="10"/><text x="${x(i) + L.w / 2}" y="${mid - 4}" text-anchor="middle" class="ca-lane-t">${esc(b.t)}</text><text x="${x(i) + L.w / 2}" y="${mid + 14}" text-anchor="middle" class="ca-lane-s">${esc(b.sub)}</text></g>`).join('');
  const wires = boxes.slice(1).map((_, i) => `<path class="ca-lane-w${lit ? ' is-lit' : ''}" d="M${x(i) + L.w} ${mid}H${x(i + 1)}"/>`).join('');
  const outs = s.outcomes.map((/** @type {any} */ o, /** @type {number} */ i) => {
    const y = L.pad + i * (L.out + L.outGap), on = o.id === lit;
    return `<path class="ca-lane-w${on ? ' is-lit' : ''}" d="M${x(2) + L.w} ${mid}C${outsX - L.gap / 2} ${mid} ${outsX - L.gap / 2} ${y + L.out / 2} ${outsX} ${y + L.out / 2}"/><g class="ca-lane-out${on ? ' is-lit' : ''}"><rect x="${outsX}" y="${y}" width="${L.outW}" height="${L.out}" rx="8"/><text x="${outsX + L.outW / 2}" y="${y + L.out / 2 + 4}" text-anchor="middle" class="ca-lane-s">${esc(o.id)}</text></g>`;
  }).join('');
  return `<svg class="ca-lane" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(fill(W.aria, { id: s.id, n }))}">${wires}${outs}${box}</svg>`;
}

/** Two revisions of the pickup check compared: circuit maintenance's shared strip, from the sources the bundle keeps (D.sej.subject). @param {any} D @param {any} a @param {any} b */
const beforeAfter = (D, a, b) => stripHtml(D, [sejChangeOf(D, D.sej.subject[a.n], D.sej.subject[b.n])]);

/** An example's trace at a revision: each node, what it came to, branches not taken marked. @param {any} D @param {any} s @param {number} n @param {any} ex */
function traceList(D, s, n, ex) {
  const W = D.surface.inspect.examples, Wsej = D.surface.sej;
  const rows = traceOf(revOf(s, n).selection, scopeOf(ex)).filter((t) => t.op !== 'literal' || !t.skipped);
  return ul(rows.map((t) => `<code>${esc(t.ptr)}</code> <span class="ca-quiet">${esc(t.op)}</span> ${t.skipped ? `<span class="ca-quiet">${esc(W.skipped)}</span>` : t.refused ? `<span class="ca-del">${esc(t.refused)}</span>` : inlineOf(D, t.value)}${t.op === 'greater-than' || t.op === 'subtract' ? ` <code class="ca-json" data-language="sej-decisions">${lineOf(D, 'sej-decisions', rulesOf(nodeAt(revOf(s, n).selection, t.ptr), Wsej)[0].text.replace(/^→ /, ''))}</code>` : ''}`), 'ca-trace');
}

/** The examples' table at a revision. @param {any} D @param {any[]} rows */
function exampleTable(D, rows) {
  const W = D.surface.inspect.examples;
  return `<table class="ca-table"><thead><tr><th>${esc(W.example)}</th><th>${esc(W.expected)}</th><th>${esc(W.observed)}</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.ok ? '' : 'is-bad'}"><td>${esc(r.ex.label)}</td><td>${esc(r.expected)}</td><td>${esc(r.observed)}</td><td>${icon(r.ok ? GL.check : GL.close)}</td></tr>`).join('')}</tbody></table>`;
}

/** An outcome as the subject declares it: its glyph and the Workbench result's tone. @param {any} s @param {string} outcome */
const outcomeLook = (s, outcome) => s.outcomes.find((/** @type {any} */ o) => o.id === outcome) ?? { glyph: GL.question, tone: 'off' };
/** The Workbench result's class for an outcome's tone. @param {any} s @param {string} outcome */
const tone = (s, outcome) => { const t = outcomeLook(s, outcome).tone; return t === 'ok' ? '' : ` is-${t}`; };

/** The pickup message, each value it shows a link to where it comes from. @param {any} D @param {any} s @param {number} n @param {any} ex @param {string} key the disclosure this message is drawn in */
function messageCard(D, s, n, ex, key) {
  const m = messageOf(s, n, ex), outcome = outcomeOf(s, n, ex), W = D.surface.inspect.experience;
  const v = (/** @type {string} */ f) => `<button type="button" class="ca-value" data-t="value:${esc(key)}/${f}" data-cmd="${esc(JSON.stringify({ open: `${key}/${f}` }))}" title="${esc(W.follow)}">${esc(m[f])}</button>`;
  return `<div class="wb-result ca-message${tone(s, outcome)}"><div class="wb-result-ico">${icon(outcomeLook(s, outcome).glyph, 'wb-i-sm')}</div><div><div class="wb-result-t">${v('headline')}</div><div class="wb-result-m">${v('detail')}</div></div></div>`;
}

/** @param {any} D @param {any} o @param {any} ctx */
function revisionIn(D, o, ctx) {
  if (typeof o.revision === 'number') return o.revision;
  const s = subjectOf(D, ctx.subject);
  if (o.revision === 'anchor' && ctx.turn?.about?.revision) return ctx.turn.about.revision;
  return ctx.turn?.pins?.[ctx.subject] ?? s?.revisions[0].n ?? 1;
}

// ------------------------------------------------------------------ facts: what a compact line says

/**
 * The values a compact line's words are filled from: what the object is and what it came to, worked out, never typed into the line.
 * @param {any} o @param {any} ctx { D, subject, turn } @returns {Record<string, any>}
 */
export function factsOf(o, ctx) {
  if (!o) return {};
  const { D } = ctx, R = D.surface.results;
  const at = o.from ? sourceAt(D, o.from) : null;
  const base = at && typeof at === 'object' && !Array.isArray(at) ? { ...at } : { value: at };
  if (Array.isArray(at)) base.n = at.length;
  const s = ctx.subject ? subjectOf(D, ctx.subject) : null;
  if (s) {
    const n = revisionIn(D, o, ctx), ex = s.examples.find((/** @type {any} */ x) => x.id === (o.example ?? s.experience.example));
    Object.assign(base, { id: s.id, revision: n, reuse: s.event.reuse });
    if (o.kind === 'examples') {
      const rows = examplesOf(s, n, o.requirement), failed = rows.filter((r) => !r.ok).length;
      Object.assign(base, { n: rows.length, failed, passed: rows.length - failed, result: failed ? fill(R.failed, { n: failed }) : R.passed });
    }
    if (o.kind === 'kernels') {
      const k = s.kernels.filter((/** @type {any} */ x) => !x.planned).map((/** @type {any} */ x) => x.word);
      Object.assign(base, { targets: k.length > 1 ? `${k.slice(0, -1).join(', ')}${R.and}${k[k.length - 1]}` : k[0] });
    }
    if (ex) Object.assign(base, { outcome: outcomeOf(s, n, ex), store: ex.given.store, requested: ex.given.requested, example: ex.label, headline: messageOf(s, n, ex).headline });
    if (o.kind === 'selection') Object.assign(base, { note: revOf(s, n).note, base: o.base ?? n - 1 });
  }
  if (o.kind === 'run' && ctx.D.sources.dividend && o.from) Object.assign(base, dividendRun(D, o.from));
  if (o.kind === 'selection' && o.from) { const r = dividendTry(D, o.from); Object.assign(base, { step: r.step, k: r.k + 1 }); }
  if (o.kind === 'claim') Object.assign(base, { propositions: new Set((o.findings ?? []).map((/** @type {any} */ f) => f.proposition)).size });
  if (PROGRAM_KINDS.has(o.kind)) Object.assign(base, programFacts(o, ctx));
  if (REPO_KINDS.has(o.kind)) Object.assign(base, repoFacts(o, ctx));
  if (REUSE_KINDS.has(o.kind)) Object.assign(base, reuseFacts(o, ctx));
  return base;
}

// ------------------------------------------------------------------ the dividend session, read by reference

/** A try of one of the session's expressions, and what it works out on the example's state before its step. @param {any} D @param {string} ref */
function dividendTry(D, ref) {
  const m = /#\/build\/expressions\/(\d+)\/tries\/(\d+)$/.exec(ref);
  const i = Number(m?.[1] ?? 0), k = Number(m?.[2] ?? 0);
  const e = sourceAt(D, ref.replace(/\/tries\/\d+$/, '')), t = e.tries[k];
  return { step: e.step, k, t, prev: k > 0 ? e.tries[k - 1] : null, on: e.on, result: run(t.expression, { input: e.on }), i };
}

/**
 * An expression step's SEJ as written, run on the example the way the kernels evaluate it: the expression in colour, what it is given, and its
 * answer. What changed from the try before it is the shared strip's (the selection's `changed` relation).
 * @param {any} D @param {string} ref a pointer to the session's expressions, or to one of them @param {string} step @param {number} k the try
 */
function sejSheet(D, ref, step, k) {
  const list = sourceAt(D, ref.replace(/\/\d+(\/tries\/\d+)?$/, '').replace(/\/build\/expressions$/, '') + '/build/expressions');
  const e = list.find((/** @type {any} */ x) => x.step === step);
  if (!e) return '';
  const W = D.surface.inspect.selection, t = e.tries[k], res = run(t.expression, { input: e.on });
  return `${p(fill(W.written, { step }))}${codeOf(D, t.expression)}<p class="ca-p"><b>${esc(W.on)}</b></p>${codeOf(D, e.on)}<p class="ca-p"><b>${esc(fill(W.worked, { step }))}</b></p>${res.refused ? p(res.refused, 'ca-warn') : codeOf(D, res.value)}`;
}

/** A run the session keeps, worked out: each step answered as the session says, the ratios and the verdict by the session's own final expressions. @param {any} D @param {string} ref */
export function dividendRun(D, ref) {
  const r = sourceAt(D, ref), s = D.sources.dividend.doc;
  const [ratios, verdict] = s.build.expressions;
  const unwrap = (/** @type {any} */ a) => a?.normalizedResponse?.structuredValue ?? a;
  const statements = unwrap(r.answers['fetch-statements']);
  const worked = run(ratios.tries[ratios.tries.length - 1].expression, { input: { [ratios.on && Object.keys(ratios.on)[0]]: statements } });
  const v = run(verdict.tries[verdict.tries.length - 1].expression, { input: { [Object.keys(verdict.on)[0]]: worked.value } });
  const explained = unwrap(r.answers['explain-verdict']);
  return { ticker: r.given.ticker, company: statements?.companyName, ratios: worked.value ?? {}, verdict: v.value?.verdict ?? v.refused, payoutRatio: worked.value?.payoutRatio, fcfCoverage: worked.value?.fcfCoverage, explanation: explained?.explanation ?? '', grounded: r.answers['grounding-check'] };
}

/** The circuit maintenance scene, open at a beat, as a destination. @param {any} D @param {string} beat */
function circuitAt(D, beat) {
  const src = D.sources.dividendScene, i = src.beats.indexOf(beat);
  return { dest: 'circuit-maintenance', title: D.surface.away.circuit, href: `${src.href}?scene=${src.scene}&at=${i + 1}&play=0` };
}

// ------------------------------------------------------------------ the nodes

/**
 * An object's node: the first answer, and its relations.
 * @param {any} o the entry's object @param {any} ctx { D, subject, turn, key, beat } @returns {{ body: string, more: { id: string, word: string, node: () => any }[] }}
 */
export function nodeOf(o, ctx) {
  const { D } = ctx, W = D.surface.inspect;
  const s = ctx.subject ? subjectOf(D, ctx.subject) : null;
  const n = s ? revisionIn(D, o, ctx) : 0;
  const cm = ctx.beat ? [rel('circuit', W.openCircuit, () => ({ body: `${p(W.circuitNote)}${out(`go:${ctx.key}`, circuitAt(D, ctx.beat), W.openCircuit)}`, more: [] }))] : [];
  if (PROGRAM_KINDS.has(o.kind)) { const r = programNode(o, ctx); if (r) return r; }
  if (REPO_KINDS.has(o.kind)) { const r = repoNode(o, ctx); if (r) return r; }
  if (REUSE_KINDS.has(o.kind)) { const r = reuseNode(o, ctx); if (r) return r; }
  switch (o.kind) {
    case 'answer': {
      const cites = (o.cites ?? []).map((/** @type {any} */ c) => ({ ...c, text: sourceAt(D, c.from) }));
      return {
        body: cites.map((/** @type {any} */ c) => `<blockquote class="ca-quote">${esc(c.text)}<cite>${esc(c.word)}</cite></blockquote>`).join(''),
        more: [
          rel('source', W.answer.source, () => ({ body: ul(cites.map((/** @type {any} */ c) => `<code>${esc(D.sources[c.from.split('#')[0]].path)}</code> <code>${esc(c.from.split('#')[1])}</code>`)), more: [] })),
          ...(o.interpretation ? [rel('reading', W.answer.interpretation, () => ({ body: p(o.interpretation), more: [] }))] : []),
          ...(o.alternatives ? [rel('alternatives', W.answer.alternatives, () => ({ body: ul(o.alternatives.map(esc)), more: [] }))] : []),
          ...(o.evidence ? [rel('evidence', W.answer.evidence, () => ({ body: o.evidence.map((/** @type {any} */ e) => `<p class="ca-p"><b>${esc(e.word)}</b></p>${codeOf(D, sourceAt(D, e.from))}`).join(''), more: [] }))] : []),
        ],
      };
    }
    case 'search': {
      if (s) {
        const c = s.event.candidates;
        return {
          body: `${p(fill(W.search.query, { words: o.words.join(', ') }))}${ul(c.map((/** @type {any} */ x) => `<b>${esc(x.capability)}</b> <span class="ca-quiet">${esc(fill(W.search.match, { n: x.match }))}</span><br><span>${esc(x.gives)}</span>${x.capability === s.event.reuse ? '' : `<br><span class="ca-quiet">${esc(x.lacks)}</span>`}`), 'ca-cands')}`,
          more: [
            rel('contract', fill(W.search.contract, { id: s.event.reuse }), () => ({ body: codeOf(D, s.event.returns), more: [] })),
            rel('why', W.search.why, () => ({ body: p(s.event.matched), more: [] })),
            rel('gaps', W.search.gaps, () => ({ body: ul(c.filter((/** @type {any} */ x) => x.capability !== s.event.reuse).map((/** @type {any} */ x) => `<b>${esc(x.capability)}</b> ${esc(x.lacks)}`)), more: [] })),
          ],
        };
      }
      const q = sourceAt(D, o.from);
      return {
        body: `${p(fill(W.search.looked, { n: q.looked, words: q.words.join(', ') }))}${ul(q.nearest.map((/** @type {any} */ x) => `<b>${esc(x.capability)}</b> <span class="ca-quiet">${esc(fill(W.search.match, { n: x.match }))}</span><br><span>${esc(x.gives)}</span><br><span class="ca-quiet">${esc(x.lacks)}</span>`), 'ca-cands')}`,
        more: cm,
      };
    }
    case 'capability': {
      if (s) {
        const r = revOf(s, n);
        return {
          body: `${p(s.obligation)}${kv([[W.capability.input, s.given.map((/** @type {any} */ g) => `${g.name} (${g.type})`).join(', ')], [W.capability.event, fill(W.capability.reuses, { step: s.event.step, id: s.event.reuse })], [W.capability.selection, fill(W.capability.revision, { n: r.n })], [W.capability.outcomes, s.outcomes.map((/** @type {any} */ x) => x.id).join(', ')], [W.capability.digest, digestOf(s, n).slice(0, 19)]])}`,
          more: [
            rel('feature', W.capability.feature, () => ({ body: specView(ctx, D.sej.subject[n], runsOf(ctx, D.sej.subject[n])), more: [] })),
            rel('scenarios', W.capability.scenarios, () => ({ body: ul(s.examples.map((/** @type {any} */ x) => `<b>${esc(x.label)}</b> ${esc(fill(W.capability.scenario, { ...x.given, ...x.inventory, expect: x.expect[r.requirement] }))}`)), more: [] })),
            rel('circuit', W.capability.circuit, () => ({ body: laneOf(D, s, n, null), more: [] })),
            rel('whole', W.capability.whole, () => ({ body: codeOf(D, declarationOf(s, n)), more: [] })),
          ],
        };
      }
      const c = sourceAt(D, o.from);
      return { body: `${p(c.promise)}${kv([[W.capability.intent, c.intent], [W.capability.outcome, c.outcome], [W.capability.domain, c.domain]])}`, more: [rel('inquiries', W.capability.inquiries, () => ({ body: ul(c.inquiries.map(esc)), more: [] })), ...cm] };
    }
    case 'selection': {
      if (s) {
        const after = revOf(s, n), before = revOf(s, o.base ?? n - 1);
        const changed = sejChangeOf(D, D.sej.subject[before.n], D.sej.subject[after.n]);
        const failing = s.examples.find((/** @type {any} */ x) => x.id === (o.example ?? s.experience.example));
        const affected = s.examples.filter((/** @type {any} */ x) => outcomeOf(s, before.n, x) !== outcomeOf(s, after.n, x));
        return {
          body: `${p(after.note)}${beforeAfter(D, before, after)}`,
          more: [
            rel('pointer', fill(W.selection.pointer, { ptr: changed.changes.map((/** @type {any} */ c) => c.at).join(', ') }), () => ({ body: stripHtml(D, [changed]), more: [] })),
            rel('tree', fill(W.selection.tree, { n: after.n }), () => ({ body: codeOf(D, after.selection), more: [] })),
            rel('operands', fill(W.selection.operands, { example: failing.label }), () => ({ body: traceList(D, s, after.n, failing), more: [rel('was', fill(W.selection.was, { n: before.n }), () => ({ body: traceList(D, s, before.n, failing), more: [] }))] })),
            rel('affected', fill(W.selection.affected, { n: affected.length }), () => ({ body: affected.length ? ul(affected.map((/** @type {any} */ x) => `<b>${esc(x.label)}</b> ${esc(outcomeOf(s, before.n, x))} → ${esc(outcomeOf(s, after.n, x))}`)) : p(W.selection.none), more: [] })),
            rel('revisions', W.selection.revisions, () => ({
              body: ul(s.revisions.filter((/** @type {any} */ r) => r.n <= Math.max(n, ctx.turn?.pins?.[ctx.subject] ?? n)).map((/** @type {any} */ r) => `<b>${esc(fill(W.capability.revision, { n: r.n }))}</b> ${esc(r.note)} <code>${esc(digestOf(s, r.n).slice(0, 19))}</code>`)),
              more: s.revisions.filter((/** @type {any} */ r) => r.n !== after.n && r.n <= Math.max(n, ctx.turn?.pins?.[ctx.subject] ?? n)).map((/** @type {any} */ r) => rel(`r${r.n}`, fill(W.selection.compare, { a: r.n, b: after.n }), () => ({ body: beforeAfter(D, r.n < after.n ? r : after, r.n < after.n ? after : r), more: [] }))),
            })),
          ],
        };
      }
      const t = dividendTry(D, o.from);
      return {
        body: `${t.t.finds ? p(t.t.finds, 'ca-warn') : ''}${sejSheet(D, o.from, t.step, t.k)}`,
        more: [
          rel('sej', W.selection.sej, () => ({ body: codeOf(D, t.t.expression), more: [] })),
          ...(t.prev ? [rel('changed', fill(W.selection.changedFrom, { k: t.k }), () => ({ body: stripHtml(D, [sejChangeOf(D, D.sej.dividend[t.i][t.k - 1], D.sej.dividend[t.i][t.k])]), more: [] }))] : []),
          rel('on', W.selection.on, () => ({ body: codeOf(D, t.on), more: [] })),
          ...cm,
        ],
      };
    }
    case 'examples': {
      if (!s) break;
      const rows = examplesOf(s, n, o.requirement);
      const next = s.revisions.find((/** @type {any} */ r) => r.n > n && r.requirement === revOf(s, n).requirement);
      return {
        body: `${p(fill(W.examples.against, { n, req: (s.requirements.find((/** @type {any} */ q) => q.id === (o.requirement ?? revOf(s, n).requirement)) ?? {}).text }))}${exampleTable(D, rows)}`,
        more: [rel('fixtures', D.cm.panels.fixture.title, () => ({ body: fixturesHtml(ctx, runsOf(ctx, D.sej.subject[n])), more: [] }))].concat(rows.map((r) => rel(r.ex.id, fill(r.ok ? W.examples.passed : W.examples.failing, { label: r.ex.label }), () => {
          const dv = r.ok ? null : divergenceOf(revOf(s, n).selection, scopeOf(r.ex), r.expected);
          return {
            body: `${kv([[W.examples.given, { html: inlineOf(D, r.ex.given) }], [W.examples.inventory, { html: inlineOf(D, r.ex.inventory) }], [W.examples.expected, r.expected], [W.examples.observed, r.observed]])}`,
            more: [
              rel('trace', W.examples.trace, () => ({ body: traceList(D, s, n, r.ex), more: [] })),
              ...(dv ? [rel('divergence', W.examples.divergence, () => ({ body: `${pWith(D, W.examples.diverged, { ptr: dv.ptr, value: dv.value, taken: dv.taken }, 'value')}${codeOf(D, dv.node)}`, more: [] }))] : []),
              ...(!r.ok && next ? [rel('repair', fill(W.examples.repair, { n: next.n }), () => ({ body: `${beforeAfter(D, revOf(s, n), next)}${p(fill(W.examples.rerun, { label: r.ex.label, n: next.n, outcome: outcomeOf(s, next.n, r.ex) }))}`, more: [] }))] : []),
            ],
          };
        }))),
      };
    }
    case 'experience': {
      if (!s) break;
      const ex = s.examples.find((/** @type {any} */ x) => x.id === (o.example ?? s.experience.example)), outcome = outcomeOf(s, n, ex);
      const field = (/** @type {any} */ f) => rel(f.id, fill(W.experience.binding, { word: f.word, value: messageOf(s, n, ex)[f.id] }), () => (f.from === 'outcome'
        ? { body: `${kv([[W.experience.from, W.experience.outcome], [W.experience.map, Object.entries(f.map).map(([k, v]) => `${k} → ${v}`).join(' · ')]])}`, more: [rel('source', fill(W.experience.recorded, { outcome }), () => ({ body: `${p(fill(W.experience.worked, { label: ex.label, n, outcome }))}${traceList(D, s, n, ex)}`, more: [rel('inputs', W.experience.inputs, () => ({ body: codeOf(D, { given: ex.given, inventory: ex.inventory }), more: [] }))] }))] }
        : { body: kv([[W.experience.template, f.template], ...f.from.map((/** @type {string} */ k) => /** @type {[string, string]} */ ([k, fill(W.experience.given, { k, v: ex.given[k] })]))]), more: [rel('source', W.experience.request, () => ({ body: codeOf(D, ex.given), more: [] }))] }));
      return {
        body: messageCard(D, s, n, ex, ctx.key),
        more: [
          ...s.experience.fields.map(field),
          rel('whole', W.experience.whole, () => ({ body: `<div class="ca-variants">${s.outcomes.map((/** @type {any} */ x) => { const e2 = s.examples.find((/** @type {any} */ y) => outcomeOf(s, n, y) === x.id); return e2 ? `<div><small class="ca-quiet">${esc(x.id)}</small>${messageCardStatic(s, n, e2)}</div>` : ''; }).join('')}</div>${codeOf(D, s.experience)}`, more: [] })),
        ],
      };
    }
    case 'kernels': {
      if (!s) break;
      const rows = examplesOf(s, n, o.requirement), k = rows.filter((r) => r.ok).length;
      return {
        body: `${p(W.kernels.simulated, 'ca-quiet')}${ul(s.kernels.map((/** @type {any} */ x) => `<b>${esc(x.word)}</b> ${x.planned ? `<span class="ca-quiet">${esc(W.kernels.planned)}</span>` : esc(fill(D.surface.results.match, { k, n: rows.length }))}`))}`,
        more: [
          rel('digest', W.kernels.digest, () => ({ body: `<code class="ca-digest">${esc(digestOf(s, n))}</code>`, more: [] })),
          rel('profile', W.kernels.profile, () => ({ body: kv([[W.kernels.targets, s.kernels.filter((/** @type {any} */ x) => !x.planned).map((/** @type {any} */ x) => x.word).join(', ')], [W.kernels.plannedWord, s.kernels.filter((/** @type {any} */ x) => x.planned).map((/** @type {any} */ x) => x.word).join(', ')], [W.kernels.evaluator, W.kernels.evaluatorIs]]), more: [] })),
          rel('vectors', fill(W.kernels.vectors, { n: rows.length }), () => ({ body: codeOf(D, rows.map((r) => ({ id: r.ex.id, input: scopeOf(r.ex), expect: r.expected }))), more: [] })),
          rel('effects', W.kernels.effects, () => ({ body: `${kv([[W.kernels.effect, s.event.effect], [W.kernels.authority, s.event.authority]])}${codeOf(D, s.event.receipt)}`, more: [] })),
        ],
      };
    }
    case 'run': {
      if (s) {
        const ex = s.examples.find((/** @type {any} */ x) => x.id === (o.example ?? s.experience.example)), outcome = outcomeOf(s, n, ex);
        const id = `sim-${digestOf(s, n).slice(7, 15)}-${ex.id}`;
        return {
          body: kv([[W.run.outcome, outcome], [W.run.identity, id], [W.run.revision, fill(W.capability.revision, { n })], [W.run.input, { html: inlineOf(D, ex.given) }]]),
          more: [
            rel('circuit', W.run.circuit, () => ({ body: laneOf(D, s, n, outcome), more: [] })),
            rel('events', W.run.events, () => ({ body: `${pWith(D, W.run.read, { id: s.event.reuse, answer: ex.inventory }, 'answer')}${traceList(D, s, n, ex)}`, more: [] })),
            rel('analysis', W.run.analysis, () => ({ body: p(W.run.noRecord, 'ca-quiet'), more: [] })),
          ],
        };
      }
      const r = dividendRun(D, o.from);
      return {
        body: `${kv([[W.run.outcome, r.verdict], [W.run.company, `${r.company} (${r.ticker})`], [W.run.payout, r.payoutRatio], [W.run.cover, r.fcfCoverage]])}${p(r.explanation)}`,
        more: [
          rel('worked', W.run.worked, () => ({ body: codeOf(D, r.ratios), more: [] })),
          rel('answers', W.run.answers, () => ({ body: codeOf(D, sourceAt(D, o.from).answers), more: [] })),
          rel('grounding', W.run.grounding, () => ({ body: codeOf(D, r.grounded), more: [] })),
          rel('fixtures', D.cm.panels.fixture.title, () => ({ body: fixturesHtml(ctx, runsOf(ctx, D.sej.dividend.at(-1).at(-1))), more: [] })),
          ...cm,
        ],
      };
    }
    case 'bind': {
      if (!s) break;
      const e = s.event, B = W.bind;
      return {
        body: kv([[B.step, e.step], [B.provider, e.reuse], [B.binding, e.binding], [B.passes, Object.entries(e.passes).map(([k, v]) => fill(B.pass, { k, v })).join(', ')], [B.pin, `${fill(W.capability.revision, { n })} · ${digestOf(s, n).slice(0, 19)}`]]),
        more: [
          rel('contract', fill(B.contract, { id: e.reuse }), () => ({ body: codeOf(D, e.returns), more: [] })),
          rel('authority', B.authority, () => ({ body: `${kv([[B.effect, e.effect]])}${p(e.authority)}`, more: [] })),
          rel('receipt', B.receipt, () => ({ body: `<div class="ca-ba"><div><b>${esc(B.request)}</b>${codeOf(D, e.receipt.request)}</div><div><b>${esc(B.answer)}</b>${codeOf(D, e.receipt.answer)}</div></div>`, more: [] })),
        ],
      };
    }
    case 'lane': {
      if (!s) break;
      return { body: laneOf(D, s, n, null), more: [rel('whole', W.capability.whole, () => ({ body: codeOf(D, declarationOf(s, n)), more: [] }))] };
    }
    case 'binding': {
      const b = sourceAt(D, o.from);
      return { body: `${kv([[W.binding.step, b.step], [W.binding.provider, b.provider ?? W.binding.expression]])}${p(b.why)}${b.provider ? '' : sejSheet(D, `${String(o.from).split('#')[0]}#/build/expressions`, b.step, 0)}`, more: [...(b.others?.length ? [rel('others', fill(W.binding.others, { n: b.others.length }), () => ({ body: ul(b.others.map((/** @type {any} */ x) => `<b>${esc(x.capability)}</b> ${esc(x.why)}`)), more: [] }))] : []), ...cm] };
    }
    case 'reading': {
      const t = sourceAt(D, o.from);
      return { body: `<blockquote class="ca-quote">${esc(t.quote)}</blockquote>${kv([[W.reading.becomes, t.becomes], [W.reading.part, t.part]])}`, more: cm };
    }
    case 'settled': {
      const q = sourceAt(D, o.from), chosen = q.options.find((/** @type {any} */ x) => x.id === q.chosen);
      return { body: `${p(q.asks)}${kv([[W.settled.chosen, chosen?.word ?? q.chosen], [W.settled.because, q.because]])}`, more: [rel('alternatives', W.settled.alternatives, () => ({ body: ul(q.options.filter((/** @type {any} */ x) => x.id !== q.chosen).map((/** @type {any} */ x) => esc(x.word))), more: [] })), ...cm] };
    }
    case 'blueprint': {
      const sp = sourceAt(D, o.from), name = String(o.from).split('#')[0];
      // The canonical feature spec the capability begins from, beside the blueprint it was read from.
      const src = D.programs[name] ? D.sej.programs[name][D.programs[name].revisions[0].n] : name === 'dividend' ? D.sej.dividendStart : null;
      return {
        body: `${p(sp.capability.promise)}${ul(sp.scenarios.map((/** @type {any} */ sc) => `<b>${esc(sc.id)}</b> ${esc(sc.event.steps.map((/** @type {any} */ st) => st.name).join(' → '))} <span class="ca-quiet">${esc(fill(W.blueprint.outcomes, { n: sc.then.outcomes.length }))}</span>`))}`,
        more: [
          ...(src?.feature ? [rel('spec', D.cm.panels.feature.title, () => ({ body: specView(ctx, src, runsOf(ctx, src)), more: [] }))] : []),
          rel('feature', W.blueprint.feature, () => ({ body: codeOf(D, [fill(W.blueprint.featureLine, sp.feature), ...sp.feature.narrative.map((/** @type {string} */ y) => `  ${y}`), '', ...sp.feature.scenarios.flatMap((/** @type {any} */ x) => [`  ${fill(W.blueprint.scenarioLine, x)}`, ...x.steps.map((/** @type {string} */ y) => `    ${y}`), ''])].join('\n').trimEnd(), 'gherkin'), more: [] })),
          rel('providers', fill(W.blueprint.providers, { n: sp.providers.length }), () => ({ body: ul(sp.providers.map((/** @type {any} */ x) => `<b>${esc(x.id)}</b> <span class="ca-quiet">${esc(x.use)}</span> ${esc(x.for)}`)), more: [] })),
          rel('experience', W.blueprint.experience, () => ({ body: codeOf(D, sp.experience), more: [] })),
          rel('whole', W.blueprint.whole, () => ({ body: codeOf(D, sp), more: [] })),
          ...cm,
        ],
      };
    }
    case 'component': {
      const r = sourceAt(D, o.from);
      return {
        body: `${p(r.component.about)}${kv([[W.component.places, r.places.join(', ')], [W.component.replaces, r.replaces], [W.component.made, r.component.made]])}`,
        more: [rel('thoughts', fill(W.component.thoughts, { n: r.thoughts.length }), () => ({ body: ul(r.thoughts.map(esc)), more: [] })), rel('carries', W.component.carries, () => {
          // Each value the component carries is a path SEJ reads out of the step's answer, run on the example the way the kernels evaluate it.
          const input = Object.fromEntries(sourceAt(D, `${String(o.from).split('#')[0]}#/build/expressions`).map((/** @type {any} */ e) => [e.step, run(e.tries[e.tries.length - 1].expression, { input: e.on }).value]));
          return { body: r.carries.map((/** @type {any} */ c) => { const x = { op: 'path', path: `${c.from}.${c.path}` }; return `<p class="ca-p"><code>${esc(c.name)}</code></p>${codeOf(D, x)}${codeOf(D, run(x, { input }).value)}`; }).join(''), more: [] };
        }), rel('whole', W.component.whole, () => ({ body: codeOf(D, r.component), more: [] })), ...cm],
      };
    }
    case 'source': {
      const m = sourceAt(D, o.from);
      return { body: `${m.finds ? p(m.finds, 'ca-warn') : ''}${p(fill(W.source.member, { member: m.member }))}`, more: [rel('value', W.source.value, () => ({ body: codeOf(D, m.value), more: [] })), ...cm] };
    }
    case 'offer': {
      const obj = sourceAt(D, o.from);
      return { body: p(fill(W.offer.body, { objective: obj })), more: cm };
    }
    case 'authored': {
      const ids = (o.needs ?? []).map((/** @type {string} */ id) => D.needs.needs.find((/** @type {any} */ x) => x.id === id) ?? D.needs.shared[id]).filter(Boolean);
      const steps = o.from ? sourceAt(D, o.from).map((/** @type {any} */ e) => e.step) : [];
      return { body: `${p(W.authored.body)}${ids.length ? ul(ids.map((/** @type {any} */ x) => `<b>${esc(x.word ?? x.id)}</b> ${esc(x.what)}`)) : ''}${steps.map((/** @type {string} */ st) => sejSheet(D, o.from, st, sourceAt(D, o.from).find((/** @type {any} */ e) => e.step === st).tries.length - 1)).join('')}`, more: cm };
    }
    case 'claim': {
      const c = sourceAt(D, o.from), story = D.sources.blocker.doc;
      const runOf = (/** @type {string} */ key) => story.runs.find((/** @type {any} */ r) => r.key === key);
      return {
        body: `<blockquote class="ca-quote">${esc(c.text)}<cite>${esc(fill(W.claim.by, c))}</cite></blockquote>${ul((o.findings ?? []).map((/** @type {any} */ f) => `<span class="ca-finding ca-f-${esc(f.finding)}">${esc(D.surface.findings[f.finding])}</span> ${esc(f.proposition)} <span class="ca-quiet">${esc(fill(W.claim.run, { id: runOf(f.run)?.id ?? f.run }))}</span>`))}`,
        more: [
          ...(o.findings ?? []).map((/** @type {any} */ f, /** @type {number} */ i) => rel(`f${i}`, fill(W.claim.finding, { proposition: f.proposition, run: (runOf(f.run)?.id ?? f.run).slice(0, 8), finding: D.surface.findings[f.finding] }), () => ({
            body: `${p(f.why)}${f.evidence?.length ? f.evidence.map((/** @type {string} */ e) => codeOf(D, sourceAt(D, e))).join('') : ''}${f.missing ? p(f.missing, 'ca-warn') : ''}`,
            more: [],
          }))),
          rel('analysis', W.claim.analysis, () => ({ body: `${p(W.claim.analysisNote)}${out(`go:${ctx.key}`, { dest: 'run-analysis', title: D.surface.away.analysis, href: `${D.sources.blocker.href}?doc=${encodeURIComponent(JSON.stringify({ kind: 'claim', claim: c.id }))}` }, W.claim.open)}`, more: [] })),
        ],
      };
    }
    case 'runs': {
      const r = sourceAt(D, o.from);
      return { body: kv([[W.runs.id, r.id], [W.runs.by, r.by], [W.runs.at, r.at], [W.runs.input, { html: inlineOf(D, r.input) }], [W.runs.ended, r.outcome ?? (r.denied ? fill(W.runs.denied, r.denied) : r.issue ? r.issue.code : W.runs.unknown)]]), more: [] };
    }
    case 'blocking': {
      const b = sourceAt(D, o.from);
      return { body: kv([[W.blocking.waiter, fill(W.blocking.waits, b.waiter)], [W.blocking.holder, fill(W.blocking.holds, b.holder)], [W.blocking.at, b.at]]), more: [rel('whole', W.blocking.whole, () => ({ body: codeOf(D, b), more: [] }))] };
    }
    case 'circuit': {
      const at = circuitAt(D, ctx.beat ?? o.beat);
      return { body: `${p(W.circuitNote)}${out(`go:${ctx.key}`, at, W.openCircuit)}`, more: [] };
    }
    case 'thought': return { body: p(sourceAt(D, o.from)), more: [] };
    case 'field': { const f = sourceAt(D, o.from); return { body: kv(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v : { html: inlineOf(D, v) }])), more: cm }; }
    case 'step': { const st = sourceAt(D, o.from); return { body: `${p(st.does ?? '')}${kv([[W.binding.provider, st.provider ?? W.binding.expression], [W.step.kind, st.kind]])}${st.provider ? '' : sejSheet(D, `${String(o.from).split('#')[0]}#/build/expressions`, st.name, 0)}`, more: [rel('whole', W.step.whole, () => ({ body: codeOf(D, st), more: [] })), ...cm] }; }
    case 'outcome': { const x = sourceAt(D, o.from); return { body: kv([[W.outcome.id, x.id], [W.outcome.classification, x.classification], [W.outcome.when, x.when]]), more: cm }; }
    case 'json': return { body: codeOf(D, sourceAt(D, o.from)), more: cm };
    default: break;
  }
  return { body: p(fill(W.unknown, o)), more: [] };
}

/** The pickup message drawn still, for the whole experience's variants. @param {any} s @param {number} n @param {any} ex */
function messageCardStatic(s, n, ex) {
  const m = messageOf(s, n, ex), outcome = outcomeOf(s, n, ex);
  return `<div class="wb-result ca-message${tone(s, outcome)}"><div class="wb-result-ico">${icon(outcomeLook(s, outcome).glyph, 'wb-i-sm')}</div><div><div class="wb-result-t">${esc(m.headline)}</div><div class="wb-result-m">${esc(m.detail)}</div></div></div>`;
}

/**
 * A node drawn with the relations the person has opened, and only those: each closed relation is its summary alone.
 * @param {any} node @param {string} key @param {Set<string>} open @param {(key: string, word: string, inner: string, isOpen: boolean) => string} disclose
 * @returns {string}
 */
export function drawNode(node, key, open, disclose) {
  // A circuit drawn in the node: each part opens, under the node, the expression it holds (js/program.js revealOf).
  const reveals = node.reveal ? [...open].filter((/** @type {string} */ k) => k.startsWith(`${key}/part:`) && !k.slice(key.length + 6).includes('/')).map((/** @type {string} */ k) => { const r = node.reveal(k.slice(key.length + 6)); return disclose(k, r.word, r.body, true); }).join('') : '';
  return `${node.body.split('@@KEY@@').join(key)}${reveals}${node.more.map((/** @type {any} */ r) => { const k = `${key}/${r.id}`, on = open.has(k); return disclose(k, r.word, on ? drawNode(r.node(), k, open, disclose) : '', on); }).join('')}`;
}

/** Every key a node offers below it, opened or not, to the depth given: what a check walks. @param {any} node @param {string} key @param {number} depth @returns {string[]} */
export function keysOf(node, key, depth) {
  if (depth <= 0) return [];
  return node.more.flatMap((/** @type {any} */ r) => [`${key}/${r.id}`, ...keysOf(r.node(), `${key}/${r.id}`, depth - 1)]);
}
