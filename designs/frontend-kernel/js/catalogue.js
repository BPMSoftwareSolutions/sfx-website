// @ts-check
/**
 * The read-by-rule review, in the API catalogue's place: Consumers › Frontend kernel › Mechanics detected by rule, and the SEJ written by
 * rule. Pure, as js/view.js is: a state and the data (bundle.json's catalogue, put together by scripts/catalogue.mjs) in, HTML out, in
 * circuit maintenance's lenses, tiles and tables. The active catalogue stands beside the proposed change; the scenario circuit of each command
 * is drawn by the shared engine from its SEJ, the Node kernel over every provider and the parser's call through the port its binding names;
 * each question opens its evidence, every comparison as expected, observed, first difference and source; and the review record keeps who
 * checked what, what they did and saw, what they compared it with and what remains open. Nothing here names a command, a provider or a file:
 * it is all the data's.
 *
 *   catalogueScreen(D, S) · catalogueTargets(D, S, out) · catalogueApply(D, s, k, id) · catalogueVia(D, S, t) · commandRuns(D)
 */
import { circuitDocOfSej, fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit } from '../../circuit-maintenance/js/draw.js';
import { revealOfDoc, linkedRevealHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { specOfPart } from '../../circuit-maintenance/js/feature.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { esc, btn, guide, lens, paneHead, paint, mechOf, needsShown } from './view.js';

/** @param {string} d */
const short = (d) => `${String(d).slice(7, 19)}…`;
/** @param {any} v */
const shown = (v) => (typeof v === 'string' && /^sha256:[0-9a-f]{64}$/.test(v) ? short(v) : typeof v === 'object' ? JSON.stringify(v) : String(v));

// ------------------------------------------------------------------ state

/** The question each part of a question's lens is on. */
const ON = /** @type {Record<string, string>} */ ({ stage: 'activation', staged: 'activation', gen: 'activation', import: 'activation', receipt: 'activation', group: 'activation', pair: 'activation', rollback: 'activation', req: 'request', walk: 'request', inside: 'request', same: 'request', line: 'trace', det: 'trace', follow: 'trace', eval: 'trace', read: 'inspection', page: 'inspection', verdict: 'inspection', evidence: 'inspection', declare: 'declare', decl: 'declare', run: 'declare', chain: 'parser', bytes: 'bytes' });

/** A press on the review. @param {any} D @param {any} s @param {string} k @param {string} id @returns {boolean} whether it was the review's */
export function catalogueApply(D, s, k, id) {
  const C = D.catalogue;
  if (k === 'place') { s.screen = id === D.surface.catalogue.place ? 'catalogue' : 'files'; s.sel = null; return true; }
  if (k === 'consumer') { s.screen = 'catalogue'; s.consumer = id; s.review = null; s.sel = null; return true; }
  if (k === 'review') { s.review = id; s.cmd = C.order[0]; s.q = null; s.sel = null; return true; }
  if (k === 'cmd') { s.cmd = id; s.sel = null; return true; }
  if (k === 'q') { s.q = id; s.seen = [...new Set([...s.seen, id])]; return true; }
  if (k === 'line') { s.line = Number(id); s.det = null; s.followed = null; return true; }
  if (k === 'det') { s.det = id; return true; }
  if (k === 'follow') { s.det = id; s.followed = id; return true; }
  // A tie pressed stays pinned, its two ends lit, until another is pressed; a tie pressed is a tie checked.
  if (k === 'tie') { s.tie = id; s.checked = [...new Set([...s.checked, id])]; return true; }
  if (k === 'read') { s.selRead = true; return true; }
  if (k === 'declare') { s.declared = [...new Set([...s.declared, id])]; return true; }
  if (k === 'run') { s.ran = true; return true; }
  // Activation goes one stage at a time, in order; a group of cases opens and closes; roll back takes the active generation back to the child's.
  if (k === 'stage') { if (nextStage(D, s)?.id === id) s.staged = [...s.staged, id]; return true; }
  if (k === 'group') { s.groups = s.groups.includes(id) ? s.groups.filter((/** @type {string} */ x) => x !== id) : [...s.groups, id]; return true; }
  if (k === 'rollback') { s.staged = s.staged.filter((/** @type {string} */ x) => x !== 'activate' && x !== 'verify'); s.groups = []; return true; }
  // A request is one of the reader's fixtures: picked, it stands at its input; each step pressed lights the run up to it, and its last step ends it.
  if (k === 'req') { s.req = Number(id); s.walkAt = -1; s.cmd = C.order[0]; s.sel = null; return true; }
  if (k === 'walk') {
    const steps = C.commands[C.order[0]].steps;
    s.walkAt = id === 'all' ? steps.length - 1 : steps.findIndex((/** @type {any} */ x) => x.name === id);
    if (s.walkAt === steps.length - 1) s.walked = [...new Set([...s.walked, s.req])];
    return true;
  }
  return false;
}

/** The reader's fixture a request is, and its run through the Node kernel. @param {any} D @param {number} n */
function requestOf(D, n) {
  const src = D.catalogue.commands[D.catalogue.order[0]], e = src.examples[n];
  return { src, e, run: commandRuns(D).find((x) => x.source === src.id && x.label === e.label)?.run ?? null };
}
/** Whether the request picked has run to its end. @param {any} D @param {any} S */
const endedOf = (D, S) => S.req != null && S.walkAt >= D.catalogue.commands[D.catalogue.order[0]].steps.length - 1;
/**
 * The reader's circuit lit by a request's run up to a step, as the platform's live circuit lights it: the input and each field it carries, each
 * step passed (its request, its call, its provider and the kernel that resolved it), the step under the dot current, a call its condition kept
 * from being made left unlit, and the outcome the run reached once it ends. Nothing is dimmed.
 * @param {any} D @param {any} doc @param {any} run @param {number} at
 */
function requestLights(D, doc, run, at) { return runLights(D.catalogue.commands[D.catalogue.order[0]], doc, run, at); }
/** A command's circuit lit by one of its runs up to a step, as the live circuit lights it. @param {any} src @param {any} doc @param {any} run @param {number} at */
function runLights(src, doc, run, at) {
  const m = new Map();
  m.set('given', 'lt-in');
  for (const f of Object.keys(run.given ?? {})) m.set(`field:${f}`, 'lt-in-field');
  run.steps.forEach((/** @type {any} */ st, /** @type {number} */ i) => {
    if (i > at || st.skipped) return;
    const op = doc.operations.find((/** @type {any} */ o) => o.name === st.name), here = i === at && at < src.steps.length - 1, cls = run.caught?.step === st.name ? 'lt-fail' : here ? 'lt-current' : 'lt-ok';
    if (op?.kind === 'invocation') {
      m.set(`operation:${op.request}`, 'lt-ok');
      m.set(`provider:${op.provider}`, here ? 'lt-via' : cls);
      if (st.resolution?.kernel) m.set(`kernel:${st.resolution.kernel}`, here ? 'lt-busy' : 'lt-ok');
    }
    m.set(`operation:${st.name}`, cls);
  });
  if (at >= src.steps.length - 1 && run.outcome) {
    const o = src.outcomes.find((/** @type {any} */ x) => x.id === run.outcome), ok = o?.classification === 'success', cls = ok ? 'lt-out-ok' : 'lt-out-fail';
    m.set('then', cls); m.set(`variant:${run.outcome}`, cls); m.set('event', ok ? 'lt-ok' : 'lt-fail');
  } else m.set('event', 'lt-busy');
  return m;
}
/** A step's SEJ in one line: an object's fields, a condition's branches, a path, a value. @param {any} x @returns {string} */
function gist(x) {
  if (!x || typeof x !== 'object') return JSON.stringify(x);
  if (typeof x.$ === 'string') return x.$;
  if (x.op === 'object') return `{ ${Object.keys(x.fields ?? {}).join(', ')} }`;
  if (x.op === 'if') return `if ${gist(x.when)} then ${gist(x.then)} else ${gist(x.else)}`;
  if (x.op === 'path') return x.path;
  if (x.op === 'literal') return JSON.stringify(x.value);
  if (x.op === 'equals') return `${gist(x.left)} = ${gist(x.right)}`;
  if (x.op === 'type') return `type of ${gist(x.value)}`;
  return x.op;
}
/** A value as the table shows it: long text cut to its start and its length, everything else whole. @param {any} v @returns {any} */
const brief = (v) => (typeof v === 'string' ? (v.length > 72 ? `${v.slice(0, 32)}… (${v.length} characters)` : v) : Array.isArray(v) ? v.map(brief) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, brief(x)])) : v);

/** The verdict by now: unverified until the independent records are read and every tie of the four comparisons is checked. @param {any} D @param {any} S */
function verdictOf(D, S) {
  const I = D.catalogue.inspection;
  return S.selRead && D.catalogue.boards.inspection.ties.every((/** @type {any} */ t) => t.after === 'decide' || S.checked.includes(t.id)) ? I.decided : I.unverified;
}
/** The declarations stored by now, in order: each one only after the one before it. @param {any} D @param {any} S */
const nextDecl = (D, S) => D.catalogue.declarations.find((/** @type {any} */ d) => !S.declared.includes(d.id)) ?? null;
/** The checks done by now, in the order the record keeps them. @param {any} D @param {any} S */
function done(D, S) {
  const C = D.catalogue, out = /** @type {string[]} */ ([]);
  if (S.seen.includes('parser')) out.push('parser');
  if (S.seen.includes('bytes')) out.push('bytes');
  if (S.followed) out.push('trace');
  if (S.selRead && verdictOf(D, S).id === C.inspection.decided.id) out.push('inspection');
  if (S.ran) out.push('declare');
  if (S.walked.length) out.push('request');
  if (S.staged.includes('verify')) out.push('activation');
  return out;
}

/** Every part the review draws now, as beats name them. @param {any} D @param {any} S @param {Set<string>} out */
export function catalogueTargets(D, S, out) {
  const C = D.catalogue;
  out.add(`place:${D.surface.shell.place}`);
  out.add(`place:${D.surface.catalogue.place}`);
  if (S.screen !== 'catalogue') return;
  for (const c of C.consumers) out.add(`consumer:${c.id}`);
  if (S.consumer === C.consumer.id) out.add(`review:${C.need}`);
  if (!S.review) return;
  for (const id of C.order) out.add(`cmd:${id}`);
  for (const p of commandCircuit(D, C.order.includes(S.cmd) ? S.cmd : C.order[0]).lay.parts) out.add(`part:${p.t}`);
  if (S.sel) out.add('close');
  for (const q of D.surface.catalogue.questions) out.add(`q:${q.id}`);
  for (const r of done(D, S)) out.add(`record:${r}`);
  const T = C.trace, I = C.inspection;
  if (S.q === 'trace') {
    for (let l = T.from; l < T.from + T.code.split('\n').length; l++) out.add(`line:${l}`);
    if (S.line === T.line) for (const f of T.found) { out.add(`det:${f.rule}`); out.add(`follow:${f.rule}`); }
    if (S.followed) for (const e of T.evals) out.add(`eval:${e.id}`);
  }
  if (S.q === 'activation') {
    const A = C.activation, nx = nextStage(D, S);
    for (const g of A.generations) out.add(`gen:${g.n}`);
    if (nx) out.add(`stage:${nx.id}`);
    for (const id of S.staged) out.add(`staged:${id}`);
    if (S.staged.includes('stage')) out.add('import:pairs');
    if (S.staged.includes('activate')) {
      out.add('receipt:activation'); out.add('rollback:activation');
      for (const g of C.cases) out.add(`group:${g.id}`);
      for (const p of A.pairs) if (S.groups.includes(p.group)) out.add(`pair:${p.position}`);
    }
  }
  if (S.q === 'request') {
    C.commands[C.order[0]].examples.forEach((/** @type {any} */ _, /** @type {number} */ n) => out.add(`req:${n}`));
    if (S.req != null) {
      const { run } = requestOf(D, S.req);
      for (const st of run?.steps ?? []) if (!st.skipped) out.add(`walk:${st.name}`);
      out.add('walk:all');
      if (endedOf(D, S)) {
        out.add('outcome:request');
        for (const k of Object.keys(insideOf(run))) out.add(`inside:${k}`);
        if (sameOf(D, S)) out.add('same:sej');
      }
    }
  }
  if (S.q === 'parser') for (const d of C.declarations) out.add(`chain:${d.id}`);
  for (const t of C.boards[S.q]?.ties ?? []) if (tieReached(D, S, t)) out.add(`tie:${t.id}`);
  if (S.q === 'bytes') { out.add('bytes:attached'); out.add('bytes:received'); }
  if (S.q === 'inspection') {
    out.add('verdict:inspection');
    if (!S.selRead) { out.add('evidence:selection'); out.add('read:selection'); }
    else for (const p of I.pages) out.add(`page:${p.n}`);
    if (verdictOf(D, S).id === I.decided.id) out.add('q:declare');
  }
  if (S.q === 'declare') {
    const nx = nextDecl(D, S);
    if (nx) out.add(`declare:${nx.id}`);
    for (const id of S.declared) out.add(`decl:${id}`);
    if (!nx) out.add('run:child');
    if (S.ran) out.add('run:resolution');
  }
}
/** The place a part of the review is on, pressed first when it isn't shown. @param {any} D @param {any} S @param {string} t */
export function catalogueVia(D, S, t) {
  const C = D.catalogue, k = t.split(':')[0];
  const review = ['cmd', 'q', 'record', 'tie', ...Object.keys(ON)].includes(k) || (k === 'part' && S.screen === 'catalogue');
  if ((k === 'consumer' || review || k === 'review') && S.screen !== 'catalogue') return `place:${D.surface.catalogue.place}`;
  if (k === 'review' && S.consumer !== C.consumer.id) return `consumer:${C.consumer.id}`;
  if (review && !S.review) return S.consumer === C.consumer.id ? `review:${C.need}` : `consumer:${C.consumer.id}`;
  if (k === 'tie') { const q = Object.keys(C.boards).find((x) => C.boards[x].ties.some((/** @type {any} */ y) => y.id === t.slice(4))); if (q && S.q !== q) return `q:${q}`; }
  if (ON[k] && S.q !== ON[k]) return `q:${ON[k]}`;
  if ((k === 'det' || k === 'follow') && S.line !== C.trace.line) return `line:${C.trace.line}`;
  return null;
}

// ------------------------------------------------------------------ the circuit, from each command's SEJ

/** @type {Map<string, any>} */
const drawn = new Map();
/** A command's circuit, drawn by the shared engine from its SEJ: the Node kernel over every provider, the bound provider's call through its port. @param {any} D @param {string} id */
export function commandCircuit(D, id) {
  if (drawn.has(id)) return drawn.get(id);
  const C = D.catalogue, src = C.commands[id], B = C.bound;
  const doc = circuitDocOfSej(src, { derives: D.cm.sej.derives, namespace: 'sidefx:capabilities' });
  // The binding says which provider the port's calls go to: the call's slot stands on that port.
  const calls = new Set(doc.operations.filter((/** @type {any} */ o) => o.kind === 'invocation' && o.provider === B.provider).map((/** @type {any} */ o) => o.slot));
  doc.slots = doc.slots.map((/** @type {any} */ x) => (calls.has(x.id) ? { ...x, platform: B.port } : x));
  doc.providers = doc.providers.map((/** @type {any} */ p) => (p.id === B.provider ? { ...p, role: 'platform', declared: true } : p));
  const lay = layoutCircuit(doc, [], D.cm.look.layout, { edit: false, kernels: C.kernels, kernel: B.kernel });
  const out = { src, doc, lay };
  drawn.set(id, out);
  return out;
}
/** @type {any[] | null} */
let runs = null;
/** Every command's fixtures, run through the Node kernel with every provider's answer mocked, the parser's call resolved by its profile. @param {any} D */
export function commandRuns(D) {
  if (runs) return runs;
  const C = D.catalogue;
  runs = Object.values(C.commands).flatMap((/** @type {any} */ src) => src.examples.map((/** @type {any} */ e) => ({ source: src.id, label: e.label, run: fixtureRunOf(src, e, { world: C.commands, kernels: C.kernels, kernel: C.bound.kernel }) })));
  return runs;
}
/** The child run the review reads: the parser's first fixture, through the kernel. @param {any} D */
function childRun(D) {
  const C = D.catalogue, child = C.commands[C.order.at(-1)];
  return commandRuns(D).find((x) => x.source === child.id && x.label === child.examples[0].label)?.run ?? null;
}

// ------------------------------------------------------------------ the screen

/** An expected and observed row, with its source and whether it agrees. @param {any} D @param {string} what @param {any} e @param {any} o @param {string} source @param {string} [t] */
function cmpRow(D, what, e, o, source, t = '') {
  const W = D.surface.catalogue.compare, same = JSON.stringify(e) === JSON.stringify(o);
  return `<tr class="${same ? '' : 'fk-differs'}"${t ? ` data-t="${esc(t)}" tabindex="0"` : ''}><td><b>${esc(what)}</b></td><td><code>${esc(shown(e))}</code></td><td><code>${esc(shown(o))}</code></td><td><span class="fk-st tone-${same ? 'ok' : 'red'}">${icon(same ? 'check' : 'difference')}${esc(same ? W.same : W.differs)}</span> <small class="fk-quiet">${esc(source)}</small></td></tr>`;
}
/** A comparison table: its rows, and its first difference. @param {any} D @param {any[]} rows */
function cmpTable(D, rows) {
  const W = D.surface.catalogue.compare, first = rows.find((r) => JSON.stringify(r.expected) !== JSON.stringify(r.observed));
  return `<table class="lk-table fk-cmp"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => cmpRow(D, r.what, r.expected, r.observed, r.source)).join('')}</tbody></table><p class="rp-proof">${icon(first ? 'difference' : 'check-circle')}<span>${esc(W.first)}: ${esc(first ? first.what : W.none)}</span></p>`;
}

/** @param {any} D @param {any} S */
export function catalogueScreen(D, S) {
  const W = D.surface.catalogue, C = D.catalogue;
  const consumers = C.consumers.map((/** @type {any} */ c) => `<button type="button" class="tile fk-consumer${S.consumer === c.id ? ' on' : ''} tone-${S.consumer === c.id ? 'ok' : 'plain'}" data-t="consumer:${esc(c.id)}">${icon(c.glyph)}<span class="tile-l">${esc(c.word)}</span><span class="tile-s">${esc(c.about)}</span></button>`).join('');
  let needs = '';
  if (S.consumer === C.consumer.id) {
    const list = D.needs.filter((/** @type {any} */ n) => n.where === 'api-catalogue');
    needs = `<h4>${icon('proposal')}<span>${esc(W.consumers.needs)}</span></h4><div class="tiles fk-needlist">${list.map((/** @type {any} */ n) => (n.id === C.need
      ? `<button type="button" class="tile fk-need${S.review === n.id ? ' on' : ''} tone-blue" data-t="review:${esc(n.id)}">${icon('route')}<span class="tile-l">${esc(n.id)}</span><span class="tile-v">${esc(n.title)}</span><span class="tile-s">${esc(W.consumers.open)}</span></button>`
      : `<span class="tile fk-need tone-plain" tabindex="0">${icon('proposal')}<span class="tile-l">${esc(n.id)}</span><span class="tile-v">${esc(n.title)}</span><span class="tile-s">${esc(W.consumers.where[n.where] ?? n.where)}</span><span class="pop" role="tooltip"><b>${esc(n.title)}</b><span>${esc(n.what)}</span></span></span>`)).join('')}</div>`;
  }
  const head = lens('blue', 'catalog', W.consumers.head, W.consumers.about, `<div class="tiles fk-consumers">${consumers}</div>${needs}`);
  if (!S.review) return `<div class="fk-page fk-catpage">${head}</div>`;

  // The active catalogue beside the proposed change.
  const G = C.generations, A = W.active, P = W.candidate;
  const active = `<div class="fk-side"><h4>${icon('verified')}<span>${esc(A.head)}</span><small>${esc(fill(A.line, G.active))}</small></h4><ol class="rp-list"><li class="rp-item tb-row">${icon('route')}<span>${esc(A.reader)}</span></li><li class="rp-item tb-row">${icon('plug')}<span>${esc(A.parser)}</span></li><li class="rp-item tb-row">${icon('braces')}<span>${esc(fill(A.authority, { mapping: C.mapping.id, n: C.mapping.from }))}</span></li></ol></div>`;
  const proposed = `<div class="fk-side is-proposed"><h4>${icon('proposal')}<span>${esc(P.head)}</span><small>${esc(fill(P.line, { ...G.candidate, child: G.child.n }))}</small></h4><ol class="rp-list">${C.order.map((/** @type {string} */ id) => `<li class="rp-item tb-row">${icon('route')}<span>${esc(fill(P.commands, { id, n: C.commands[id]?.revision ?? '' }))}</span></li>`).join('')}<li class="rp-item tb-row">${icon('plug')}<span>${esc(fill(P.declarations, { n: C.declarations.length }))}</span></li><li class="rp-item tb-row">${icon('braces')}<span>${esc(fill(P.authority, { mapping: C.mapping.id, n: C.mapping.authority, writing: C.mapping.writing.join(', ') }))}</span></li></ol></div>`;
  const review = lens('violet', 'route', W.review.head, fill(W.review.line, { need: C.need }), `<p class="ed-note">${icon('info')}<span>${esc(W.review.reads)}</span></p><div class="fk-two fk-sides">${active}${proposed}</div>`);

  // The scenario circuit, each command's, drawn from its SEJ; a part pressed shows its SEJ and its spec.
  const cur = C.order.includes(S.cmd) ? S.cmd : C.order[0];
  const { src, doc, lay } = commandCircuit(D, cur);
  const tabs = C.order.map((/** @type {string} */ id) => btn(`cmd:${id}`, `${icon('route')}<span>${esc(id)}</span>`, `seg-b${cur === id ? ' on' : ''}`)).join('');
  const sel = S.sel && lay.parts.some((/** @type {any} */ x) => x.t === S.sel) ? S.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // A request followed lights the reader's circuit along its run, up to the step pressed.
  const lights = S.q === 'request' && S.req != null && cur === C.order[0] ? requestLights(D, doc, requestOf(D, S.req).run, S.walkAt) : new Map();
  const svg = drawCircuit(lay, { D: D.cm, c: doc, cap: src.id, sel, related, lights }).replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  const walk = !sel && S.q === 'request' && S.req != null && cur === C.order[0] ? walkSideHtml(D, S) : '';
  const circuit = `<section class="fk-circuitrow${sel || walk ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', W.circuit.head, W.circuit.about, `<span class="seg fk-tabs">${tabs}</span>`)}<div class="fk-svg" role="figure" aria-label="${esc(src.id)}">${svg}</div></div>${sel ? revealHtml(D, src, doc, sel) : walk}</section>`;

  // The questions, each a tile that opens its evidence.
  const asked = C.boards[S.q]?.of ?? S.q;
  const qs = W.questions.map((/** @type {any} */ q) => `<button type="button" class="tile fk-q${asked === q.id ? ' on' : ''} tone-${asked === q.id ? 'blue' : done(D, S).includes(q.id) ? 'ok' : 'plain'}" data-t="q:${esc(q.id)}">${icon(q.glyph)}<span class="tile-v">${esc(q.word)}</span><span class="tile-s">${esc(q.says)}</span></button>`).join('');
  const body = S.q === 'request' ? requestHtml(D, S) : S.q === 'parser' ? parserHtml(D, S) : S.q === 'bytes' ? bytesHtml(D, S) : S.q === 'trace' ? traceHtml(D, S) : S.q === 'activation' ? activationHtml(D, S) : S.q === 'inspection' ? inspectionHtml(D, S) : S.q === 'declare' ? declareHtml(D, S) : '';
  // What the backend must add, as each beat that shows it reaches it.
  const N = needsShown(D, S), needs2 = N.length ? lens('violet', 'proposal', W.needs.head, W.needs.about, `<span class="fk-marks fk-catneeds">${N.map((/** @type {any} */ n) => guide('proposal', n.title, `${W.consumers.where[n.where] ?? n.where} · ${n.what}`, 'tone-violet')).join('')}</span>`) : '';
  return `<div class="fk-page fk-catpage">${head}${review}${circuit}<div class="tiles fk-qs">${qs}</div>${body}${recordHtml(D, S)}${needs2}</div>`;
}

/** A part's SEJ and its spec, linked; the bound provider with its port, profile and kernel. @param {any} D @param {any} src @param {any} doc @param {string} sel */
function revealHtml(D, src, doc, sel) {
  const W = D.surface.catalogue.circuit, C = D.catalogue, [kind, ...rest] = sel.split(':'), id = rest.join(':');
  const json = (/** @type {any} */ v) => `<pre class="sej-out">${paint(D, 'json', JSON.stringify(v, null, 2))}</pre>`;
  const r = revealOfDoc(doc, sel), step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === id), outcome = (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === id);
  let body = r?.expression ? json(r.expression) : step ? json({ ...(step.when ? { when: step.when } : {}), ...(step.provider ? { provider: step.provider } : {}), expression: step.expression }) : outcome ? json(outcome.when) : kind === 'provider' || kind === 'kernel' ? '' : json(src.given ?? []);
  if (kind === 'provider' && id === C.bound.provider) {
    const p = C.profile;
    body += `<p class="ed-note">${icon('plug')}<span>${esc(fill(W.bound, { port: C.bound.port, profile: p.host.providerProfileId, digest: p.host.providerProfileDigest.slice(7, 19) }))}</span></p>${json({ binding: C.declarations.find((/** @type {any} */ d) => d.id === C.bound.binding).definition, profile: p })}`;
  } else if (kind === 'provider') body += json((src.providers ?? []).find((/** @type {any} */ p) => p.id === id) ?? C.commands[id]?.feature ?? { id });
  if (kind === 'kernel' || kind === 'provider') { const k = C.kernels.kernels.find((/** @type {any} */ x) => x.id === (kind === 'kernel' ? id : C.bound.kernel)); body += `<p class="rp-proof">${icon('braces')}<span>${esc(fill(W.kernel, { kernel: k?.word ?? id, runtime: k?.runtime ?? '' }))}</span></p>`; }
  const spec = kind === 'kernel' ? null : specOfPart(src.feature ?? null, sel);
  const linked = linkedRevealHtmlOf(spec, `<div class="fk-sejof">${body}</div>`, { D: D.cm, W: D.cm.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon });
  return `<aside class="fk-reveal">${lens('blue', 'inspect', W.reveal, `${src.id} · ${sel}`, `<span class="opts">${btn('close', `${icon('x')}<span>${esc(W.close)}</span>`, 'act')}</span>${linked}`)}</aside>`;
}

/**
 * A check drawn on its scenario circuit: the whole circuit as the shared engine draws it from its SEJ, lit by its run; every part a tie ends on
 * carries the tie's number; and the tie pressed opens in the band above the circuit, its expected end over the one part and its observed end
 * over the other, a line down to each and the verdict between them, so the check reads on the circuit, never in panes beside it. A tie whose
 * two ends are one part opens both over it. Nothing on it is pressed but the ties: the circuit above is the one that opens a part's SEJ.
 * @param {any} D @param {any} S @param {string} q @param {string} id the command whose circuit it is @param {Map<string, string>} lights
 */
function tiedCircuit(D, S, q, id, lights) {
  const W = D.surface.catalogue[q], Bw = D.surface.catalogue.board, Cw = D.surface.catalogue.compare, { doc, lay } = commandCircuit(D, id);
  const ties = D.catalogue.boards[q].ties.filter((/** @type {any} */ t) => tieReached(D, S, t)), pin = ties.find((/** @type {any} */ t) => t.id === S.tie);
  const box = Object.fromEntries(lay.parts.map((/** @type {any} */ x) => [x.t, x])), ends = new Set(ties.flatMap((/** @type {any} */ t) => t.at));
  const band = 112, cw = 480, gap = 70, fz = 14, lh = 18, full = (/** @type {any} */ v) => (typeof v === 'string' ? v : inline(v));
  const rows = (/** @type {any} */ v) => Math.max(1, Math.ceil(full(v).length * fz * 0.6 / (cw - 26)));
  // Each part a tie ends on carries the tie's number, on its top edge.
  const per = new Map();
  for (const t of ties) for (const x of new Set(/** @type {string[]} */ (t.at))) per.set(x, [...(per.get(x) ?? []), t]);
  const marks = [...per].map(([x, ts]) => { const r = box[x]; return r ? ts.map((/** @type {any} */ t, /** @type {number} */ j) => { const cx = r.x + r.w - 12 - j * 21, cy = r.y; return `<g class="fk-cbadge${t.same ? '' : ' is-red'}" data-tie="part:${esc(x)}"><circle cx="${cx}" cy="${cy}" r="10"/><text x="${cx}" y="${cy + 4}">${t.n}</text></g>`; }).join('') : ''; }).join('');
  let open = `<text class="fk-bandhint" x="${lay.w / 2}" y="${-band / 2 + 5}">${esc(Bw.pick)}</text>`;
  if (pin) {
    const words = W.at?.[pin.id] ?? ['', ''], tone = pin.same ? 'ok' : 'red';
    const card = (/** @type {number} */ x, /** @type {number} */ h, /** @type {string} */ body) => `<foreignObject x="${x}" y="${-band + 8}" width="${cw}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-callout is-${tone}">${body}</div></foreignObject>`;
    const end = (/** @type {number} */ i, /** @type {any} */ v) => `<span class="fk-ck"><i class="fk-tn">${pin.n}</i><b>${esc(words[i])}</b><small>${esc(Cw.cols[i + 1])}</small></span><code>${esc(full(v))}</code>`;
    const leader = (/** @type {number} */ x, /** @type {number} */ y0, /** @type {any} */ r) => `<path class="fk-leader" d="M${x} ${y0} C${x} ${(y0 + r.y) / 2} ${r.x + r.w / 2} ${(y0 + r.y) / 2} ${r.x + r.w / 2} ${r.y - 10}"/>`;
    const [ea, eb] = pin.at, A = box[ea], B = box[eb];
    if (ea === eb) {
      const h = 22 + (lh + rows(pin.expected) * lh) + (lh + rows(pin.observed) * lh), x = Math.min(Math.max(A.x + A.w / 2 - cw / 2, 6), lay.w - cw - 6);
      open = `${card(x, h, `${end(0, pin.expected)}${end(1, pin.observed)}`)}${leader(x + cw / 2, -band + 8 + h, A)}`;
    } else {
      // The two ends side by side, each over its part as near as the band lets it, the verdict on the bridge between them.
      const ca = A.x + A.w / 2, cb = B.x + B.w / 2, la = ca <= cb, mid = (ca + cb) / 2;
      let xl = Math.min(Math.max(Math.min(ca, cb) - cw / 2, 6), mid - gap / 2 - cw), xr = Math.max(Math.max(ca, cb) - cw / 2, xl + cw + gap);
      xl = Math.max(xl, 6); xr = Math.max(xr, xl + cw + gap);
      if (xr + cw > lay.w - 6) { const d = xr + cw - (lay.w - 6); xr -= d; xl = Math.max(6, xl - d); }
      const ha = lh + rows(pin.expected) * lh + 18, hb = lh + rows(pin.observed) * lh + 18, h = Math.max(ha, hb), y = -band + 8 + h / 2;
      const [xa, xb] = la ? [xl, xr] : [xr, xl], vx = xl + cw + gap / 2;
      open = `${card(xa, h, end(0, pin.expected))}${card(xb, h, end(1, pin.observed))}`
        + `<path class="fk-bridge is-${tone}" d="M${xl + cw} ${y} H${xr}"/><g class="fk-vmark is-${tone}"><circle cx="${vx}" cy="${y}" r="15"/><text x="${vx}" y="${y + 6}">${pin.same ? '✓' : '✗'}</text></g>`
        + `${leader(xa + cw / 2, -band + 8 + h, A)}${leader(xb + cw / 2, -band + 8 + h, B)}`;
    }
  }
  return drawCircuit(lay, { D: D.cm, c: doc, cap: id, sel: null, related: new Set(), lights })
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 ${-band} ${lay.w} ${lay.h + band}" preserveAspectRatio="xMidYMid meet"`)
    .replace(/data-t="([^"]+)"/g, (_, t) => (ends.has(t) ? `data-part="${t}" data-tie="part:${t}"` : `data-part="${t}"`))
    .replace(/<\/svg>\s*$/, `<g class="fk-tlayer"><rect class="fk-band" x="2" y="${-band + 2}" width="${lay.w - 4}" height="${band - 8}" rx="12"/>${open}${marks}</g></svg>`);
}

/**
 * Which parser will run, on the child's circuit: the slot on the parser's port, the provider bound to it, the Node kernel that runs its
 * program and the outcome its run reached, lit by the run; each declaration's digest, the profile and what the run resolved tied between the
 * parts that hold them.
 * @param {any} D @param {any} S
 */
function parserHtml(D, S) {
  const W = D.surface.catalogue.parser, child = D.catalogue.order.at(-1), { src, doc } = commandCircuit(D, child), run = childRun(D);
  const pane = `<div class="fk-bp fk-cpane" style="grid-area:circuit"><h4>${icon('route')}<span>${esc(W.circuit)}</span><small>${esc(child)} · ${esc(D.catalogue.boards.parser.run.label)}</small></h4><div class="fk-svg fk-csvg" role="figure" aria-label="${esc(child)}">${tiedCircuit(D, S, 'parser', child, runLights(src, doc, run, src.steps.length - 1))}</div></div>`;
  return boardLens(D, S, 'parser', 'green', 'plug', pane);
}

/**
 * Did the parser read the file, on the child's circuit, lit up to the read step: the request it was given, the read step that sent the bytes
 * and the provider that received them; the file, its bytes and its digest tied from the request to where they were sent and received, the
 * digest computed again from the source, so a digest the request only claims can't pass for one that was read.
 * @param {any} D @param {any} S
 */
function bytesHtml(D, S) {
  const W = D.surface.catalogue.bytes, C = D.catalogue, child = C.order.at(-1), { src, doc } = commandCircuit(D, child), run = childRun(D), at = src.steps.findIndex((/** @type {any} */ x) => x.provider === C.bound.provider);
  const pane = `<div class="fk-bp fk-cpane" style="grid-area:circuit"><h4>${icon('route')}<span>${esc(W.circuit)}</span><small>${esc(child)} › ${esc(src.steps[at].name)}</small></h4><div class="fk-svg fk-csvg" role="figure" aria-label="${esc(child)}">${tiedCircuit(D, S, 'bytes', child, runLights(src, doc, run, at))}</div></div>`;
  return boardLens(D, S, 'bytes', 'green', 'digest', pane);
}

/** A value inline, as JSON reads with a space after each colon and comma. @param {any} v @returns {string} */
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : JSON.stringify(v));
/**
 * JSON folded to a width, so a step stands whole in its pane: a value inline where it fits, else one member to a line, an operation's op kept on
 * the line that opens it and each closing brace on the line it closes. Still JSON, painted by the one renderer.
 * @param {any} v @param {number} width @param {string} [ind] @param {string} [lead] @returns {string[]}
 */
function fold(v, width, ind = '', lead = '') {
  const one = `${ind}${lead}${inline(v)}`;
  if (one.length <= width || !v || typeof v !== 'object') return [one];
  const arr = Array.isArray(v), xs = arr ? v.map((x) => ['', x]) : Object.entries(v).map(([k, x]) => [`${JSON.stringify(k)}: `, x]);
  // An object of one member that isn't an operation opens its member on its own line, so a binding reads as one.
  if (!arr && xs.length === 1 && typeof v.op !== 'string') { const sub = fold(xs[0][1], width, ind, `${lead}{ ${xs[0][0]}`); sub[sub.length - 1] += ' }'; return sub; }
  const head = !arr && typeof v.op === 'string' ? xs.shift() : null;
  if (!xs.length) return [one];
  const lines = [`${ind}${lead}${arr ? '[' : '{'}${head ? ` ${head[0]}${JSON.stringify(head[1])},` : ''}`];
  xs.forEach(([k, x], i) => { const sub = fold(x, width, `${ind}  `, k); sub[sub.length - 1] += i < xs.length - 1 ? ',' : ` ${arr ? ']' : '}'}`; lines.push(...sub); });
  return lines;
}
/** A board's ties: each tie's two ends light when it is pointed at, and the tie lights when an end is, by rules written from the data. @param {string} board @param {any[]} ties */
function tieStyle(board, ties) {
  const b = `.fk-board.fk-b-${board}`;
  const lit = 'outline:2px solid var(--gold);outline-offset:1px;background-color:color-mix(in srgb,var(--gold) 14%,transparent)', glow = 'filter:drop-shadow(0 0 3px var(--gold)) drop-shadow(0 0 6px var(--gold))';
  const on = (/** @type {any} */ t) => t.ends.map((/** @type {string} */ e) => `[data-tie~="${e}"]`).join(',');
  return `<style>${ties.map((t) => [
    `${b}.pin-${t.id} :is(${on(t)}){${lit}}${b}.pin-${t.id} svg :is(${on(t)}){${glow}}`,
    `${b}:has([data-t="tie:${t.id}"]:is(:hover,.is-hover,:focus-visible)) :is(${on(t)}){${lit}}${b}:has([data-t="tie:${t.id}"]:is(:hover,.is-hover,:focus-visible)) svg :is(${on(t)}){${glow}}`,
    `${b}:has(${t.ends.map((/** @type {string} */ e) => `[data-tie~="${e}"]:is(:hover,.is-hover)`).join(',')}) [data-t="tie:${t.id}"]{outline:2px solid var(--gold);outline-offset:-2px}`,
  ].join('')).join('')}</style>`;
}
/** The numbers of the ties a part of a board is an end of, each a badge. @param {any[]} ties @param {string} end */
const badges = (ties, end) => { const xs = ties.filter((t) => t.ends.includes(end)); return xs.length ? `<span class="fk-tns">${xs.map((t) => `<i class="fk-tn">${t.n}</i>`).join('')}</span>` : ''; };
/**
 * What a tie waits for, by the name its data gives: nothing, the traced line pressed, a rule followed to its step, the independent records read,
 * the review decided, a declaration stored (named after the colon), or the child run.
 */
const AFTER = /** @type {Record<string, (D: any, S: any, arg: string) => boolean>} */ ({ open: () => true, line: (D, S) => S.line === D.catalogue.trace.line, follow: (D, S) => !!S.followed, read: (D, S) => !!S.selRead, decide: (D, S) => verdictOf(D, S).id === D.catalogue.inspection.decided.id, stored: (D, S, id) => S.declared.includes(id), ran: (D, S) => !!S.ran });
/** Where a tie stands: waiting for the part it needs, else holding or differing. @param {any} D @param {any} S @param {any} t */
const tieReached = (D, S, t) => { const [a, arg] = String(t.after).split(/:(.*)/); return (AFTER[a] ?? AFTER.open)(D, S, arg); };
/**
 * A board's tie-out: every tie numbered, expected beside observed with its source, its verdict an icon that guides; a tie still waiting says so;
 * the tie pressed opens in place, its expected and observed whole, never cut, with its source.
 * @param {any} D @param {any} S @param {string} q
 */
function tieoutHtml(D, S, q) {
  const Bw = D.surface.catalogue.board, Cw = D.surface.catalogue.compare, W = D.surface.catalogue[q], R = D.catalogue.reviewer, all = D.catalogue.boards[q].ties;
  const ties = all.filter((/** @type {any} */ t) => tieReached(D, S, t)), full = (/** @type {any} */ v) => (typeof v === 'string' ? v : inline(v)), what = (/** @type {any} */ t) => fill(W.ties[t.word], t.vars ?? {});
  const G = W.groups ?? {};
  const rows = all.map((/** @type {any} */ t, /** @type {number} */ i) => { const on = tieReached(D, S, t), g = t.group && t.group !== all[i - 1]?.group ? G[t.group] : null, gh = g ? `<li class="fk-tiegroup">${guide(g.glyph, g.word, g.says, 'icon-only')}<span>${esc(g.word)}</span></li>` : '', word = on ? (t.same ? Cw.same : Cw.differs) : Bw.waits; return `${gh}<li class="fk-tie${on ? (t.same ? ' is-ok' : ' is-red') : ' is-wait'}${on && S.tie === t.id ? ' is-pinned' : ''}" data-t="tie:${esc(t.id)}" tabindex="0"><i class="fk-tn">${t.n}</i><div><b>${esc(what(t))}</b>${on ? `<small><code>${esc(shown(t.expected))}</code> ${icon('arrow-right')} <code>${esc(shown(t.observed))}</code><span>${esc(t.source)}</span></small>` : ''}${on && S.tie === t.id ? `<dl><dt>${esc(Cw.cols[1])}</dt><dd><code>${esc(full(t.expected))}</code></dd><dt>${esc(Cw.cols[2])}</dt><dd><code>${esc(full(t.observed))}</code></dd></dl>` : ''}</div>${guide(on ? (t.same ? 'check' : 'difference') : 'clock', word, on ? `${Cw.cols[1]}: ${full(t.expected)}\n${Cw.cols[2]}: ${full(t.observed)}\n${Cw.cols[3]}: ${t.source}` : '', 'icon-only')}</li>`; }).join('');
  const held = ties.filter((/** @type {any} */ t) => t.same).length;
  return `<div class="fk-bp fk-tieout" style="grid-area:ties"><h4>${icon('checklist')}<span>${esc(Bw.tieHead)}</span><small class="fk-tiesum">${icon(held === all.length ? 'check-circle' : 'clock')}${esc(fill(Bw.holds, { n: held, all: all.length }))}</small>${guide('info', Bw.tieHead, `${Bw.tieAbout} ${R.who} · ${R.client}`, 'icon-only')}</h4><ol class="fk-ties">${rows}</ol></div>`;
}
/**
 * A verification board: its panes and its tie-out on one grid that fits the view, the tie pressed pinned with its two ends lit.
 * @param {any} D @param {any} S @param {string} q @param {string} tone @param {string} g @param {string} panes
 */
function boardLens(D, S, q, tone, g, panes) {
  const W = D.surface.catalogue[q], ties = D.catalogue.boards[q].ties, pinned = ties.some((/** @type {any} */ t) => t.id === S.tie && tieReached(D, S, t));
  return lens(tone, g, W.head, W.about, `${tieStyle(q, ties)}<div class="fk-bgrid fk-${q}grid">${panes}${tieoutHtml(D, S, q)}</div>`, `fk-qlens fk-board fk-b-${q}${pinned ? ` pin-${S.tie}` : ''}`);
}
/**
 * JSON in colour, folded to a width, each line whose first member is an end of a tie marked as that end, with the tie's number.
 * @param {any} D @param {any} v @param {number} width @param {Record<string, string>} endOf a member's name → the end it is @param {any[]} ties
 */
function tiedJson(D, v, width, endOf, ties) {
  const raw = fold(v, width), html = paint(D, 'json', raw.join('\n')), open = html.slice(0, html.indexOf('>') + 1), inner = html.slice(open.length, html.lastIndexOf('</code>'));
  let carry = /** @type {string | null} */ (null), depth = -1;
  const lines = inner.split('\n').map((l, i) => {
    const r = raw[i] ?? '', ind = r.length - r.trimStart().length, k = /"([^"]+)":/.exec(r)?.[1], own = k ? endOf[k] : null;
    if (carry && ind <= depth) carry = null;
    const end = own ?? carry;
    if (own && /[{[]$/.test(r.trimEnd())) { carry = own; depth = ind; }
    return `<span class="fk-jl"${end ? ` data-tie="${esc(end)}"` : ''}>${l || ' '}${own ? badges(ties, own) : ''}</span>`;
  }).join('');
  return `<pre class="sej-out fk-json fk-tj">${open}${lines}</code></pre>`;
}
/**
 * A command's circuit on a board, drawn by the shared engine from its SEJ and lit by its run, framed on the parts the check is about; a part
 * that is a tie's end is marked as one. Nothing on it is pressed: the circuit above is the one that opens a part's SEJ.
 * @param {any} D @param {string} id @param {Map<string, string>} lights @param {any[]} ties @param {string[]} frame the parts to frame
 */
function boardCircuit(D, id, lights, ties, frame) {
  const { src, doc, lay } = commandCircuit(D, id), pad = 14;
  const ends = new Set(ties.flatMap((t) => t.ends).filter((/** @type {string} */ e) => e.startsWith('part:')).map((/** @type {string} */ e) => e.slice(5)));
  const xs = lay.parts.filter((/** @type {any} */ p) => frame.includes(p.t));
  const x0 = Math.min(...xs.map((/** @type {any} */ p) => p.x)) - pad, y0 = Math.min(...xs.map((/** @type {any} */ p) => p.y)) - pad, x1 = Math.max(...xs.map((/** @type {any} */ p) => p.x + p.w)) + pad, y1 = Math.max(...xs.map((/** @type {any} */ p) => p.y + p.h)) + pad;
  // Clipped to the frame, so nothing beyond it shows when the pane is wider or taller than the frame.
  const clip = `fk-frame-${id}-${frame.length}-${Math.round(x0)}-${Math.round(y0)}`;
  return drawCircuit(lay, { D: D.cm, c: doc, cap: src.id, sel: null, related: new Set(), lights })
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"([^>]*)>/, `viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" preserveAspectRatio="xMidYMid meet"$1><clipPath id="${clip}"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="10"/></clipPath><g clip-path="url(#${clip})">`)
    .replace(/<\/svg>\s*$/, '</g></svg>')
    .replace(/data-t="([^"]+)"/g, (_, t) => (ends.has(t) ? `data-part="${t}" data-tie="part:${t}"` : `data-part="${t}"`));
}

/**
 * Trace a file, on one board that fits the screen: everything the trace is verified by stands in view at once, so nobody scrolls to follow it.
 * The code, its line lit and each detection's columns underlined; what the rules found, each with its template; the step it wrote, its forms
 * marked by who wrote them; the examples, the line run as JavaScript beside the step, its left and the rival's test; and the tie-out, each tie
 * numbered on its two ends, which light when it is pointed at.
 * @param {any} D @param {any} S
 */
function traceHtml(D, S) {
  const W = D.surface.catalogue.trace, T = D.catalogue.trace, onLine = S.line === T.line, all = D.catalogue.boards.trace.ties;
  const ties = all.filter((/** @type {any} */ t) => tieReached(D, S, t)), tb = (/** @type {string} */ end) => badges(ties, end);
  const tones = ['gold', 'cyan', 'violet'];
  // The code: each line a button; the line pressed lit, each detection on it underlined over its own columns.
  const html = paint(D, 'javascript', T.code), open = html.slice(0, html.indexOf('>') + 1), inner = html.slice(open.length, html.lastIndexOf('</code>'));
  const spans = onLine ? T.found.map((/** @type {any} */ f, /** @type {number} */ k) => `<i class="fk-span tone-${tones[k % tones.length]}" data-tie="span:${esc(f.rule)}" style="left:${f.col}ch;width:${f.endCol - f.col}ch;--k:${k}">${tb(`span:${f.rule}`)}</i>`).join('') : '';
  const rows = inner.split('\n').map((l, i) => { const n = T.from + i; return `<button type="button" class="fk-tl${S.line === n ? ' is-lit' : ''}" data-t="line:${n}"><span class="fk-ln">${n}</span><span class="fk-lc">${l || ' '}${n === T.line ? spans : ''}</span></button>`; }).join('');
  const code = `<div class="fk-bp" style="grid-area:code"><h4 data-tie="code">${icon('file')}<span>${esc(W.code)}</span><small>${esc(T.file)} · ${esc(T.bytes)} B · ${esc(short(T.digest))}</small>${tb('code')}</h4><div class="fk-src fk-tracesrc">${open}${rows}</code></div></div>`;
  // What the rules found: each detection, its columns, its template or the rule it's the left of, and the way to the step it wrote.
  const found = `<div class="fk-bp" style="grid-area:found"><h4>${icon('inspect')}<span>${esc(fill(W.found, { line: T.line }))}</span></h4>${onLine ? `<ol class="fk-dets">${T.found.map((/** @type {any} */ f, /** @type {number} */ k) => { const g = mechOf(D, f.of); return `<li class="fk-det tone-${tones[k % tones.length]}${S.det === f.rule ? ' is-open' : ''}" tabindex="0" data-t="det:${esc(f.rule)}" data-tie="det:${esc(f.rule)}"><div class="tb-row">${icon(g?.glyph ?? 'braces')}<b>${esc(f.rule)}</b><small>${esc(g?.word ?? f.of)} · ${esc(fill(W.at, { line: f.line, from: f.col + 1, to: f.endCol }))}</small>${tb(`det:${f.rule}`)}</div><code class="fk-tpl">${f.template ? `${esc(W.template)}: ${esc(gist(f.template))}` : esc(fill(W.plain, { rule: T.outer }))}</code>${f.template ? `<span class="opts">${btn(`follow:${f.rule}`, `${icon('arrow-right')}<span>${esc(W.follow)}</span>`, `act${S.followed === f.rule ? ' on' : ''}`)}</span>` : ''}</li>`; }).join('')}</ol>` : `<p class="ed-note">${icon('info')}<span>${esc(W.pick)}</span></p>`}</div>`;
  // The step it wrote, folded to stand whole; each operation marked by who wrote it, the legend tying each kind of credit to the tie-out.
  const byOp = new Map(T.all.map((/** @type {any} */ f) => [f.form.replace(/^op:/, ''), f.by]));
  const json = paint(D, 'json', fold(T.expression, 74).join('\n')).replace(/(<span class="wb-ls-syn-property">&quot;op&quot;<\/span><span class="wb-ls-syn-punctuation">:<\/span> )(<span class="wb-ls-syn-string">&quot;([\w-]+)&quot;<\/span>)/g, (_, a, s, op) => `${a}<mark class="fk-by is-${esc(byOp.get(op) ?? 'read')}" data-tie="by:${esc(byOp.get(op) ?? 'read')}">${s}</mark>`);
  const legend = [['rule', W.byRule, 'braces'], ['read', W.byRead, 'eye'], ['model', W.byModel, 'sparkle']].map(([who, word, g]) => { const xs = T.all.filter((/** @type {any} */ f) => f.by === who); return `<li class="fk-wrote is-${who}" data-tie="by:${who}">${icon(g)}<b>${esc(word)}</b><small>${esc(xs.length ? [...new Set(xs.map((/** @type {any} */ f) => `${f.form.replace(/^op:/, '')}${f.rule ? ` (${f.rule} r${f.n})` : ''}`))].join(' · ') : W.none)} · line ${esc([...new Set(xs.map((/** @type {any} */ f) => f.line))].join(', ') || '–')}</small>${tb(`by:${who}`)}</li>`; }).join('');
  const strip = T.steps.map((/** @type {string} */ s) => `<span class="fk-sstep${s === T.step ? ' on' : ''}">${esc(s)}</span>`).join(`<i class="fk-arrow">${icon('arrow-right')}</i>`);
  const step = `<div class="fk-bp" style="grid-area:step"><h4>${icon('braces')}<span>${esc(W.wrote)}</span><small>${esc(fill(W.wroteAbout, { source: T.source, step: T.step, n: T.revision }))}</small></h4>${S.followed ? `<div class="fk-sstrip">${strip}</div><pre class="sej-out fk-json">${json}</pre><ol class="fk-legend">${legend}</ol>` : `<p class="ed-note">${icon('info')}<span>${esc(onLine ? W.waitFollow : fill(W.waitLine, { line: T.line }))}</span></p>`}</div>`;
  // The examples: the line as JavaScript, the step, its left and the rival's test, each column an end of the ties it holds.
  const tells = T.tells, said = (/** @type {any} */ v) => (v == null ? W.nothing : JSON.stringify(v));
  const th = W.cols.map((/** @type {string} */ c, /** @type {number} */ i) => { const end = [null, null, 'col:js', 'col:step', 'col:left', 'col:rival'][i]; return `<th${end ? ` data-tie="${end}"` : ''}>${esc(c)}${end ? tb(end) : ''}</th>`; }).join('');
  const tr = T.evals.map((/** @type {any} */ e) => { const m = e.given[T.this], fr = m.timeline.frames[m.index]; return `<tr data-t="eval:${esc(e.id)}" data-tie="eval:${esc(e.id)}" tabindex="0"><td><b>${esc(e.label)}</b>${tb(`eval:${e.id}`)}</td><td><small>${esc(fill(W.given, { index: m.index, frame: fr ? inline(fr) : W.nothing, position: m.position }))}</small></td><td data-tie="col:js"><code>${esc(said(e.js))}</code></td><td data-tie="col:step"><code>${esc(said(e.value))}</code></td><td data-tie="col:left"><code>${esc(said(e.left.sej))}</code></td><td data-tie="col:rival" class="${e.id === tells ? 'fk-rival' : ''}"><code>${esc(said(e.rival))}</code></td></tr>`; }).join('');
  const evals = `<div class="fk-bp" style="grid-area:evals"><h4>${icon('play')}<span>${esc(W.check)}</span><small>${esc(W.checkAbout)}</small></h4>${S.followed ? `<table class="lk-table fk-evaltable"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>` : `<p class="ed-note">${icon('info')}<span>${esc(W.waitFollow)}</span></p>`}</div>`;
  return boardLens(D, S, 'trace', 'violet', 'route', `${code}${found}${step}${evals}`);
}

/** What the answer holds beyond its status and file: the reading, the writing, the parser and the authority, as the run returned them. @param {any} run */
const insideOf = (run) => Object.fromEntries(Object.entries(run?.result ?? {}).filter(([k, v]) => !['status', 'reason', 'file', 'digest'].includes(k) && v != null));
/** A request that names its writing revision, beside the request that's the same without it: the SEJ it writes must be the default's. @param {any} D @param {any} S */
function sameOf(D, S) {
  if (S.req == null) return null;
  const { src, e, run } = requestOf(D, S.req), f = e.given.frontend;
  if (!f || f.revision == null || !run?.result?.writing) return null;
  const { revision, ...rest } = f, n = src.examples.findIndex((/** @type {any} */ x) => x.given.frontend && x.given.frontend.revision == null && JSON.stringify(x.given.frontend) === JSON.stringify(rest) && x.given.file?.name === e.given.file?.name);
  const base = n < 0 ? null : requestOf(D, n);
  if (!base?.run?.result?.writing) return null;
  const a = base.run.result.writing, b = run.result.writing;
  return { against: base.e.label, rows: Object.keys(a).map((k) => ({ what: k, expected: a[k], observed: b[k], source: base.e.label })) };
}
/** Each step of the request picked: whether it ran, is under the dot, was not called, is next or was not reached, and what it passed on. @param {any} D @param {any} S */
function stepsOf(D, S) {
  const { src, run } = requestOf(D, S.req), ended = endedOf(D, S);
  return src.steps.map((/** @type {any} */ st, /** @type {number} */ i) => {
    const r = run?.steps[i] ?? null, call = !!st.provider;
    const state = !r ? 'unreached' : r.skipped ? 'skipped' : i === S.walkAt && !ended ? 'current' : i <= S.walkAt ? 'ran' : 'waiting';
    const passed = state === 'ran' || state === 'current' ? (call ? r.calls?.[0]?.answer : r.value) : undefined;
    return { st, i, r, call, state, passed, press: !!r && !r.skipped };
  });
}
const TONE = /** @type {Record<string, string>} */ ({ ran: 'ok', current: 'blue', skipped: 'plain', waiting: 'plain', unreached: 'plain' }), MARK = /** @type {Record<string, string>} */ ({ ran: 'check', current: 'play', skipped: 'minus', waiting: 'clock', unreached: 'minus' });
/** The steps beside the circuit, so each press lights the circuit in view: each step, its provider, its state and the status it passed on. @param {any} D @param {any} S */
function walkSideHtml(D, S) {
  const W = D.surface.catalogue.request, { e, run } = requestOf(D, S.req), ended = endedOf(D, S);
  const items = stepsOf(D, S).map((x) => `<li class="rp-item fk-wstep is-${x.state}"${x.press ? ` data-t="walk:${esc(x.st.name)}" tabindex="0"` : ''}><span class="fk-wn">${x.i + 1}</span><b>${esc(x.st.name)}</b>${x.call ? `<small>${esc(x.st.provider)}</small>` : ''}<span class="fk-st tone-${TONE[x.state]}">${icon(MARK[x.state])}${esc(x.passed?.status ?? W.states[x.state])}</span></li>`).join('');
  const end = ended && run ? `<p class="rp-proof">${icon(run.holds ? 'check-circle' : 'difference')}<span>${esc(fill(W.ends, { outcome: run.outcome, expect: e.expect.outcome, kernel: run.kernel ?? '' }))}</span></p>` : `<span class="opts">${btn('walk:all', `${icon('play')}<span>${esc(W.runAll)}</span>`, 'act primary')}</span>`;
  return `<aside class="fk-reveal fk-walkside">${lens('blue', 'walkthrough', W.side, e.label, `<ol class="rp-list fk-wsteps">${items}</ol>${end}`)}</aside>`;
}
/** One request through the reader: the fixtures as requests, the picked one's input, each step with what it does and what it passed on, and its end. @param {any} D @param {any} S */
function requestHtml(D, S) {
  const W = D.surface.catalogue.request, C = D.catalogue, src = C.commands[C.order[0]], spec = src.feature?.providers ?? [];
  const tiles = src.examples.map((/** @type {any} */ e, /** @type {number} */ n) => {
    const o = src.outcomes.find((/** @type {any} */ x) => x.id === e.expect.outcome), ok = o?.classification === 'success';
    return `<button type="button" class="tile fk-req${S.req === n ? ' on' : ''} tone-${S.walked.includes(n) ? (ok ? 'ok' : 'amber') : S.req === n ? 'blue' : 'plain'}" data-t="req:${n}">${icon(ok ? 'play' : 'finding')}<span class="tile-l">${esc(e.expect.outcome)}</span><span class="tile-v">${esc(e.label)}</span><span class="tile-s">${esc(e.given.frontend ? Object.keys(e.given.frontend).join(' · ') : W.ordinary)}</span></button>`;
  }).join('');
  let body = `<p class="ed-note">${icon('info')}<span>${esc(W.pick)}</span></p>`;
  if (S.req != null) {
    const { e, run } = requestOf(D, S.req), ended = endedOf(D, S);
    const rows = stepsOf(D, S).map(({ st, i, call, state, passed, press }) => {
      const what = call ? `<b>${esc(st.provider)}</b> · ${esc(spec.find((/** @type {any} */ p) => p.step === st.name)?.says ?? '')}` : `<code>${esc(gist(st.expression))}</code>`;
      return `<tr class="fk-walk is-${state}"${press ? ` data-t="walk:${esc(st.name)}" tabindex="0"` : ''}><td class="num">${i + 1}</td><td><b>${esc(st.name)}</b></td><td>${what}</td><td>${passed === undefined ? '' : `<code class="fk-passed">${paint(D, 'json', JSON.stringify(brief(passed)))}</code>`}</td><td><span class="fk-st tone-${TONE[state]}">${icon(MARK[state])}${esc(W.states[state])}</span></td></tr>`;
    }).join('');
    const steps = `<table class="lk-table fk-walks"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
    const input = `<div class="fk-side"><h4>${icon('file')}<span>${esc(W.input)}</span><small>${esc(e.label)}</small></h4><pre class="sej-out">${paint(D, 'json', JSON.stringify(brief(run?.given ?? {}), null, 2))}</pre></div>`;
    let end = '';
    if (ended && run) {
      const o = src.outcomes.find((/** @type {any} */ x) => x.id === run.outcome), ok = o?.classification === 'success';
      end = `<div class="rp-item fk-outcome tone-${ok ? 'ok' : 'amber'}" data-t="outcome:request" tabindex="0"><div class="tb-row">${icon(ok ? 'check-circle' : 'finding')}<b>${esc(run.outcome)}</b><span class="fk-st tone-${run.holds ? 'ok' : 'red'}">${icon(run.holds ? 'check' : 'difference')}${esc(run.holds ? W.holds : W.breaks)}</span></div><small>${esc(fill(W.ends, { outcome: run.outcome, expect: e.expect.outcome, kernel: run.kernel ?? '' }))}</small></div>`;
      const inside = Object.entries(insideOf(run)).map(([k, v]) => `<li class="tile fk-inside tone-blue" tabindex="0" data-t="inside:${esc(k)}">${icon(W.inside[k]?.glyph ?? 'braces')}<span class="tile-l">${esc(W.inside[k]?.word ?? k)}</span><span class="tile-v">${esc(typeof v === 'object' ? Object.entries(v).filter(([x]) => x !== 'digest').map(([x, y]) => `${x} ${typeof y === 'object' ? Object.entries(y).map(([p, q]) => `${p} ${q}`).join(', ') : y}`).join(' · ') : String(v))}</span><span class="pop" role="tooltip"><b>${esc(W.inside[k]?.word ?? k)}</b><span>${esc(W.inside[k]?.says ?? '')}\n${esc(JSON.stringify(v))}</span></span></li>`).join('');
      if (inside) end += `<h4>${icon('inspect')}<span>${esc(W.insideHead)}</span></h4><ol class="tiles fk-insides">${inside}</ol>`;
      if (!ok || run.outcome !== e.expect.outcome) end += `<h4>${icon('comparison')}<span>${esc(W.kept)}</span></h4>${cmpTable(D, [
        { what: W.keptRows.outcome, expected: e.expect.outcome, observed: run.outcome, source: e.label },
        { what: W.keptRows.earlier, expected: false, observed: ['READ', 'WRITTEN'].includes(run.result?.status) && !ok, source: e.label },
        { what: W.keptRows.ordinary, expected: false, observed: run.outcome === 'ORDINARY' && !!e.given.frontend, source: e.label },
      ])}`;
      const same = sameOf(D, S);
      if (same) end += `<div data-t="same:sej" tabindex="0"><h4>${icon('comparison')}<span>${esc(fill(W.same, { against: same.against }))}</span></h4>${cmpTable(D, same.rows)}</div>`;
    }
    body = `<div class="fk-reqrow">${input}${steps}${end}</div>`;
  }
  return lens('blue', 'walkthrough', W.head, fill(W.about, { id: src.id, n: src.revision ?? '' }), `<ol class="tiles fk-reqs">${tiles}</ol>${body}`, 'fk-qlens');
}

/** The stage activation can take next: each waits for the one before it, and a roll back takes the active generation back to the child's. @param {any} D @param {any} S */
const nextStage = (D, S) => D.catalogue.activation.stages.find((/** @type {any} */ s) => !S.staged.includes(s.id)) ?? null;
/** Which generation is active now. @param {any} D @param {any} S */
function activeNow(D, S) {
  const G = D.catalogue.generations;
  return S.staged.includes('activate') ? G.candidate.n : S.staged.includes('child') ? G.child.n : G.active.n;
}
/** What changed on activation: the generations, the order of work one stage at a time, each with what it compared, the consumer's cases paired with their observations, and roll back. @param {any} D @param {any} S */
function activationHtml(D, S) {
  const W = D.surface.catalogue.activation, C = D.catalogue, A = C.activation, nx = nextStage(D, S), live = activeNow(D, S);
  const gens = A.generations.map((/** @type {any} */ g) => {
    const state = g.n === live ? 'active' : g.n < live ? 'before' : S.staged.includes(g.n === C.generations.candidate.n ? 'publish' : 'child') ? 'stored' : 'proposed';
    const adds = g.adds.map((/** @type {any} */ x) => `${x.kind} ${x.id}${x.revision ? ` r${x.revision}` : ''}`).join('\n');
    return `<li class="tile fk-gen tone-${state === 'active' ? 'ok' : state === 'proposed' ? 'plain' : 'blue'}" tabindex="0" data-t="gen:${g.n}">${icon(state === 'active' ? 'verified' : 'layers')}<span class="tile-l">${esc(fill(W.gen, { n: g.n }))}</span><span class="tile-v">${esc(W.genStates[state])}</span><span class="tile-s">${esc(short(g.digest))} · ${esc(fill(W.adds, { n: g.adds.length }))}</span><span class="pop" role="tooltip"><b>${esc(fill(W.gen, { n: g.n }))}</b><span>${esc(g.digest)}\n${esc(adds || W.selection)}</span></span></li>`;
  }).join(`<i class="fk-arrow">${icon('arrow-right')}</i>`);
  const stages = A.stages.map((/** @type {any} */ st) => {
    const X = W.stages[st.id], done = S.staged.includes(st.id);
    const act = done ? `<span class="fk-st tone-${st.holds ? 'ok' : 'red'}" data-t="staged:${esc(st.id)}" tabindex="0">${icon(st.holds ? 'check-circle' : 'difference')}${esc(st.holds ? W.holds : W.differs)}</span>` : nx === st ? btn(`stage:${st.id}`, `${icon(X.glyph)}<span>${esc(X.act)}</span>`, 'act primary') : `<span class="fk-quiet">${esc(W.waits)}</span>`;
    let more = '';
    if (done && st.id === 'stage') {
      more = `<p class="rp-proof">${icon('route')}<span>${esc(A.calls.map((/** @type {any} */ c) => `${c.step} › ${c.provider}${c.added ? ` (${W.added})` : ''}`).join(' · '))}</span></p><p class="rp-proof" data-t="import:pairs" tabindex="0">${icon('checklist')}<span>${esc(fill(W.imported, { n: A.pairs.length, fresh: A.pairs.length, stale: 0 }))}</span></p>`;
    }
    if (done && st.id === 'child') {
      const r = childRun(D);
      more = `<p class="rp-proof">${icon('play')}<span>${esc(fill(W.childRan, { label: r?.label ?? '', outcome: r?.outcome ?? '', n: C.generations.child.n }))}</span></p>`;
    }
    if (done && st.id === 'activate') {
      const R = A.receipt;
      more = `<div class="fk-side" data-t="receipt:activation" tabindex="0"><h4>${icon('receipt')}<span>${esc(W.receipt)}</span><small>${esc(R.run)}</small></h4><pre class="sej-out">${paint(D, 'json', JSON.stringify(R, null, 2))}</pre></div>`;
    }
    return `<li class="rp-item fk-stage${done ? ' is-done' : ''}"><div class="tb-row">${icon(X.glyph)}<b>${esc(X.word)}</b><small>${esc(X.says)}</small><span class="opts">${act}</span></div>${done ? `${more}${cmpTable(D, st.rows.map((/** @type {any} */ r) => ({ ...r, what: W.rows[r.what] ?? r.what })))}` : ''}</li>`;
  }).join('');
  // The consumer's cases, once activation has a result: each group, and each case paired with its own observation by command and position.
  let cases = '';
  if (S.staged.includes('activate')) {
    const groups = C.cases.map((/** @type {any} */ g) => {
      const ps = A.pairs.filter((/** @type {any} */ p) => p.group === g.id), same = ps.filter((/** @type {any} */ p) => p.same).length, open = S.groups.includes(g.id);
      const list = open ? `<tr class="fk-pairs"><td colspan="5"><table class="lk-table fk-cmp"><thead><tr>${W.pairCols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${ps.map((/** @type {any} */ p) => `<tr data-t="pair:${p.position}" tabindex="0"><td class="num">${p.position}</td><td><code>${esc(p.file)}</code>${p.revision ? ` <small>r${p.revision}</small>` : ''}</td><td><code>${esc(short(p.answer))}</code></td><td><code>${esc(short(p.observed?.answer ?? ''))}</code> <small class="fk-quiet">${esc(p.observed?.run ?? W.missing)}</small></td><td><span class="fk-st tone-${p.same ? 'ok' : 'red'}">${icon(p.same ? 'check' : 'difference')}${esc(p.same ? D.surface.catalogue.compare.same : D.surface.catalogue.compare.differs)}</span> <small>${esc(p.status)}${p.writing ? ` · ${p.writing.sources} sources` : ` · ${p.reading.nodes} nodes`}</small></td></tr>`).join('')}</tbody></table></td></tr>` : '';
      return `<tr data-t="group:${esc(g.id)}" tabindex="0" class="fk-group${open ? ' on' : ''}"><td>${icon(open ? 'chev-down' : 'chev-right')} ${esc(g.says)}</td><td class="num">${g.count}</td><td>${esc(g.compares)}</td><td><span class="fk-st tone-${same === ps.length ? 'ok' : 'red'}">${icon(same === ps.length ? 'check-circle' : 'difference')}${esc(fill(W.matched, { same, n: ps.length }))}</span></td></tr>${list}`;
    }).join('');
    cases = `<h4>${icon('comparison')}<span>${esc(W.casesHead)}</span><small>${esc(fill(W.casesAbout, { n: C.generations.candidate.n }))}</small></h4><table class="lk-table fk-groups"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${groups}</tbody></table>`;
  }
  const back = S.staged.includes('activate') ? `<span class="opts">${btn('rollback:activation', `${icon('undo')}<span>${esc(fill(W.rollback, { n: C.generations.child.n }))}</span>`, 'act')}</span><p class="ed-note">${icon('info')}<span>${esc(fill(W.rollbackSays, { n: C.generations.child.n }))}</span></p>` : '';
  return lens('blue', 'comparison', W.head, W.about, `<h4>${icon('layers')}<span>${esc(W.gensHead)}</span></h4><ol class="tiles fk-chainrow fk-gens">${gens}</ol><h4>${icon('stages')}<span>${esc(W.stagesHead)}</span></h4><ol class="rp-list fk-decls fk-stages">${stages}</ol>${cases}${back}`, 'fk-qlens');
}

/**
 * Rows of names and values on a board, each row that is a tie's end marked as that end, with the tie's number the first time the end shows;
 * in pairs (is-two), a row marked wide stands across the pair beside it, and stacked (is-stack), each name stands over its value.
 * @param {any[]} ties @param {[string, any, string | null | undefined, boolean?][]} rows @param {string} [cls]
 */
function kv(ties, rows, cls = '') {
  const seen = new Set();
  return `<dl class="fk-measured fk-kv${cls ? ` ${cls}` : ''}">${rows.map(([label, value, end, wide]) => { const tag = end ? ` data-tie="${esc(end)}"` : '', n = end && !seen.has(end) ? badges(ties, end) : ''; if (end) seen.add(end); return `<dt${tag}>${esc(label)}${n}</dt><dd${tag}${wide ? ' class="is-wide"' : ''}><code>${esc(value)}</code></dd>`; }).join('')}</dl>`;
}

/**
 * Is the provider there, on one board: what the inspection recorded; the selection read independently, its receipt, its pages and the count
 * and digest worked out over them; a provider you know, found by the same lookup; what points to it; and how the review decides, the facts
 * the comparisons gave beside the row they meet. Each comparison is its ties in the tie-out, and the verdict waits for every one.
 * @param {any} D @param {any} S
 */
function inspectionHtml(D, S) {
  const W = D.surface.catalogue.inspection, F = W.fields, C = D.catalogue, I = C.inspection, Bd = C.boards.inspection, v = verdictOf(D, S);
  const ties = Bd.ties.filter((/** @type {any} */ t) => tieReached(D, S, t)), tb = (/** @type {string} */ e) => badges(ties, e), decided = v.id === I.decided.id;
  const keyOf = (/** @type {any} */ k) => `${k.kind} ${k.namespace}/${k.id}`, scoped = Object.keys(Bd.ties.find((/** @type {any} */ t) => t.word === 'scope').expected);
  const scope = (/** @type {any} */ x, /** @type {string} */ end, /** @type {string[]} */ order = Object.keys(x)) => order.map((k) => /** @type {[string, any, string | null, boolean]} */ ([F[k] ?? k, x[k], scoped.includes(k) ? end : null, k === 'snapshot']));
  const record = `<div class="fk-bp" style="grid-area:record"><h4>${icon('inspect')}<span>${esc(W.recorded)}</span></h4>${kv(ties, [[F.requested, keyOf(I.requested), 'ins:requested'], [F.returned, keyOf(I.returned), 'ins:returned'], [F.read, I.read, null], [F.reported, I.reported, 'ins:reported'], ...scope(I.scope, 'ins:scope')])}<p class="fk-verdict"><span>${esc(W.verdict)}</span><span class="fk-st tone-${v.tone}" data-t="verdict:inspection" tabindex="0">${icon(v.glyph)}${esc(v.word)}</span></p></div>`;
  const X = I.selection;
  let selection;
  if (!S.selRead) selection = `<div class="rp-item fk-missing" data-t="evidence:selection" tabindex="0"><div class="tb-row">${icon('finding')}<b>${esc(W.independent)}</b><span class="fk-st tone-amber">${esc(W.missing)}</span></div><small>${esc(W.missingSays)}</small></div><span class="opts">${btn('read:selection', `${icon('database')}<span>${esc(W.read)}</span>`, 'act primary')}</span>`;
  else {
    const pages = I.pages.map((/** @type {any} */ p) => `<tr data-t="page:${p.n}" tabindex="0" data-tie="sel:pages"><td><b>${esc(fill(W.page, { n: p.n }))}</b></td><td>${esc(fill(W.keys, { count: p.count }))}</td><td><code>${esc(p.first)} … ${esc(p.last)}</code></td><td>${guide(p.holds ? 'difference' : 'check', p.holds ? W.here : W.notHere, keyOf(I.requested), `icon-only ${p.holds ? 'tone-red' : 'tone-ok'}`)}</td></tr>`).join('');
    selection = `${kv(ties, scope(X.scope, 'sel:scope', ['environment', 'generation', 'access', 'readAt', 'snapshot']), 'is-two')}<h4>${icon('digest')}<span>${esc(W.receipt)}</span></h4>${kv(ties, [[F.snapshot, I.receipt.snapshot, null, true], [F.recorded, I.receipt.recorded, null], [F.count, I.receipt.count, 'rcpt:count'], [F.digest, I.receipt.digest, 'rcpt:digest', true]], 'is-two')}<h4>${icon('checklist')}<span>${esc(W.pages)}</span>${tb('sel:pages')}</h4><table class="lk-table fk-pagest"><tbody>${pages}</tbody></table>${kv(ties, [[W.counted, I.observed.count, 'sel:count'], [W.computed, I.observed.digest, 'sel:digest']], 'is-stack')}`;
  }
  const selPane = `<div class="fk-bp" style="grid-area:selection"><h4>${icon('database')}<span>${esc(W.selection)}</span><small>${esc(fill(W.from, { from: X.from, page: X.page }))}</small></h4>${selection}</div>`;
  const kt = Bd.ties.find((/** @type {any} */ t) => t.word === 'known');
  const known = `<div class="fk-bp" style="grid-area:known"><h4>${icon('search')}<span>${esc(W.known)}</span></h4>${S.selRead ? kv(ties, [[F.requested, Bd.known.key, null], [fill(W.inSelection, { page: Bd.known.page }), `${kt.expected.state} · ${kt.expected.digest}`, 'known:selection'], [W.lookup, `${kt.observed.state} · ${kt.observed.digest}`, 'known:lookup']], 'is-stack') : `<p class="fk-quiet">${esc(W.missing)}</p>`}</div>`;
  const refs = `<div class="fk-bp" style="grid-area:refs"><h4>${icon('link')}<span>${esc(W.refs)}</span>${tb('refs:kinds')}</h4>${S.selRead ? `<ul class="fk-refs" data-tie="refs:kinds">${Bd.kinds.map((/** @type {string} */ k) => `<li>${icon(Bd.refs[k] ? 'difference' : 'check')}<b>${esc(k)}</b><code>${esc(Bd.refs[k] || W.none)}</code></li>`).join('')}</ul>` : `<p class="fk-quiet">${esc(W.missing)}</p>`}</div>`;
  const fw = W.factWords, fs = Object.keys(fw), mark = (/** @type {boolean} */ x) => (x ? '✓' : '✗');
  // A fact stands once every tie it comes from is checked, with their numbers.
  const fact = (/** @type {string} */ f) => { const from = Bd.facts[f] ?? []; return from.every((/** @type {string} */ id) => S.checked.includes(id)) ? `<b>${mark(I.facts[f])}</b>${from.map((/** @type {string} */ id) => `<i class="fk-tn">${Bd.ties.find((/** @type {any} */ t) => t.id === id).n}</i>`).join('')}` : icon('clock'); };
  const head = `<tr><th>${esc(F.reported)}</th>${fs.map((f) => `<th>${esc(fw[f])}</th>`).join('')}<th>${esc(W.verdict)}</th></tr>`;
  const gave = `<tr class="fk-gave" data-tie="facts"><td><b>${esc(W.facts)}</b>${tb('facts')}</td>${fs.map((f) => `<td>${S.selRead ? fact(f) : ''}</td>`).join('')}<td>${decided ? '' : `<small>${esc(W.factsWait)}</small>`}</td></tr>`;
  const rows = C.decision.map((/** @type {any} */ d) => `<tr class="${d.id === v.id ? 'fk-on' : ''}"${d.id === I.decided.id ? ' data-tie="decision:row"' : ''}><td><code>${esc(d.reported === '*' ? 'ABSENT · DECLARED' : d.reported)}</code>${d.id === I.decided.id ? tb('decision:row') : ''}</td>${fs.map((f) => `<td>${f in d.if ? mark(d.if[f]) : ''}</td>`).join('')}<td>${guide(d.glyph, d.word, d.says, `tone-${d.tone}`)}</td></tr>`).join('');
  const decision = `<div class="fk-bp" style="grid-area:decision"><h4>${icon('route')}<span>${esc(W.decision)}</span>${decided ? `<span class="opts">${btn('q:declare', `${icon('publish')}<span>${esc(W.declare)}</span>`, 'act primary')}</span>` : ''}</h4><table class="lk-table fk-decision fk-facttable"><thead>${head}</thead><tbody>${gave}${rows}</tbody></table></div>`;
  return boardLens(D, S, 'inspection', v.tone === 'ok' ? 'green' : v.tone === 'red' ? 'red' : 'amber', 'inspect', `${record}${selPane}${known}${refs}${decision}`);
}

/**
 * The parser declared, on one board: the definitions in order, each with the digest reviewed and, once stored, the estate's receipt; the
 * definition the check is about, whole, sent expecting the confirmed absence; the child's circuit framed on the read step, lit when it runs,
 * the profile bound beside the one its run resolved; and the tie-out. Each is declared only after the one before it.
 * @param {any} D @param {any} S
 */
function declareHtml(D, S) {
  const W = D.surface.catalogue.declare, C = D.catalogue, I = C.inspection, Bd = C.boards.declare, B = C.bound, nx = nextDecl(D, S);
  const ties = Bd.ties.filter((/** @type {any} */ t) => tieReached(D, S, t)), tb = (/** @type {string} */ e) => badges(ties, e);
  const kindOf = (/** @type {any} */ d) => d.definition.kind.toLowerCase(), storedOf = (/** @type {any} */ d) => Bd.ties.find((/** @type {any} */ t) => t.id === `stored-${kindOf(d)}`);
  const pin = Bd.ties.find((/** @type {any} */ t) => t.id === S.tie && t.decl);
  const shown = C.declarations.find((/** @type {any} */ d) => d.id === (pin?.decl ?? S.declared.at(-1) ?? nx?.id)) ?? C.declarations[0];
  const confirmed = `<p class="fk-confirmed" data-tie="confirmed">${icon(I.decided.glyph)}<span>${esc(W.confirmed)}</span><b>${esc(I.decided.word)}</b><code>${esc(short(I.receipt.digest))}</code>${tb('confirmed')}</p>`;
  const items = C.declarations.map((/** @type {any} */ d) => {
    const k = kindOf(d), stored = S.declared.includes(d.id);
    const act = stored ? `<span class="fk-st tone-ok" data-t="decl:${esc(d.id)}" tabindex="0">${icon('check-circle')}${esc(W.stored)}</span>` : nx === d ? btn(`declare:${d.id}`, `${icon('publish')}<span>${esc(W.act)}</span>`, 'act primary') : '';
    const last = stored ? [W.receipt, storedOf(d).observed, `decl:${k}:stored`] : [W.sentWith, d.expects, 'sent:expect'];
    return `<li class="fk-decltile${stored ? ' is-done' : ''}${shown === d ? ' is-shown' : ''}"><div class="tb-row">${icon(d.glyph)}<span class="fk-kind">${esc(d.definition.kind)}</span><b>${esc(d.word)}</b>${act}</div>${kv(ties, [[W.reviewed, short(d.digest), `decl:${k}:reviewed`], /** @type {[string, any, string]} */ ([last[0], last[2] === 'sent:expect' ? last[1] : short(last[1]), last[2]])])}</li>`;
  }).join('');
  const chain = `<div class="fk-bp" style="grid-area:chain"><h4>${icon('plug')}<span>${esc(W.chain)}</span></h4>${confirmed}<ol class="fk-decltiles">${items}</ol></div>`;
  const k = kindOf(shown), stored = S.declared.includes(shown.id);
  const endOf = Object.fromEntries(Bd.ties.filter((/** @type {any} */ t) => t.decl === shown.id).flatMap((/** @type {any} */ t) => t.ends).filter((/** @type {string} */ e) => e.startsWith('def:')).map((/** @type {string} */ e) => [e.slice(4), e]));
  const def = `<div class="fk-bp" style="grid-area:def"><h4>${icon(shown.glyph)}<span>${esc(W.definition)}</span><small>${esc(shown.definition.kind)} · ${esc(shown.word)}</small></h4>${tiedJson(D, shown.definition, 64, endOf, ties)}${kv(ties, [[W.sentWith, shown.expects, 'sent:expect'], [W.digest, shown.digest, `decl:${k}:reviewed`], [W.receipt, stored ? storedOf(shown).observed : W.waiting, stored ? `decl:${k}:stored` : null]], 'is-stack')}</div>`;
  const child = C.order.at(-1), { src, doc, lay } = commandCircuit(D, child), run = childRun(D), read = src.steps.find((/** @type {any} */ x) => x.provider === B.provider);
  const frame = lay.parts.filter((/** @type {any} */ x) => x.kind === 'kernel' || x.t === `provider:${B.provider}` || x.t === `operation:${read.name}` || (x.kind === 'slot' && x.t.endsWith(`-${read.name}`))).map((/** @type {any} */ x) => x.t);
  const rt = Bd.ties.find((/** @type {any} */ t) => t.id === 'ran'), val = (/** @type {any} */ x) => (typeof x === 'string' && x.startsWith('sha256:') ? short(x) : x ?? '—');
  const rows = Object.keys(rt.expected).flatMap((r) => [/** @type {[string, any, string]} */ ([fill(W.bound, { row: W.rows[r] }), val(rt.expected[r]), 'run:bound']), /** @type {[string, any, string]} */ ([fill(W.resolved, { row: W.rows[r] }), S.ran ? val(rt.observed[r]) : '—', 'run:resolved'])]);
  const act = nx ? `<p class="fk-quiet">${esc(W.runWaits)}</p>` : S.ran ? `<div data-t="run:resolution" tabindex="0">${kv(ties, rows)}</div>` : `<span class="opts">${btn('run:child', `${icon('play')}<span>${esc(W.run)}</span>`, 'act primary')}</span>`;
  const runPane = `<div class="fk-bp" style="grid-area:run"><h4>${icon('route')}<span>${esc(W.ran)}</span><small>${esc(child)} › ${esc(read.name)}</small>${tb(`part:provider:${B.provider}`)}</h4><div class="fk-svg fk-bsvg" role="figure" aria-label="${esc(child)}">${boardCircuit(D, child, S.ran ? runLights(src, doc, run, src.steps.length - 1) : new Map(), Bd.ties, frame)}</div>${act}</div>`;
  return boardLens(D, S, 'declare', 'green', 'plug', `${chain}${def}${runPane}`);
}

/** The review record: who checked what, what they did and saw, what they compared it with, and what remains open. @param {any} D @param {any} S */
function recordHtml(D, S) {
  const W = D.surface.catalogue.record, C = D.catalogue, R = C.reviewer, T = C.trace, d = done(D, S);
  const vars = {
    parser: { profile: C.profile.host.providerProfileId, kernel: C.profile.kernel, program: C.program.digest.slice(7, 19) },
    bytes: { bytes: C.clock.bytes, digest: C.clock.digest.slice(7, 19) },
    trace: { line: T.line, rule: S.followed ?? '', source: T.source, step: T.step, held: C.boards.trace.ties.filter((/** @type {any} */ t) => t.same).length, ties: C.boards.trace.ties.length, examples: T.evals.map((/** @type {any} */ e) => `${e.label.toLowerCase()} gives ${JSON.stringify(e.value)}`).join(', ') },
    inspection: { verdict: C.inspection.decided.word },
    declare: { n: C.declarations.length, profile: C.profile.host.providerProfileId },
    activation: { n: C.generations.candidate.n, same: C.activation.pairs.filter((/** @type {any} */ p) => p.same).length, cases: C.activation.pairs.length },
    request: { n: S.walked.length, outcomes: S.walked.map((/** @type {number} */ n) => requestOf(D, n).run?.outcome ?? '').join(', ') },
  };
  const against = {
    parser: `${C.bound.binding} · ${short(C.declarations.find((/** @type {any} */ x) => x.id === C.bound.binding).digest)}`,
    bytes: `${C.clock.name} · ${short(C.clock.digest)}`,
    trace: `${T.file} · ${short(T.digest)} · rules revision ${T.revision}`,
    inspection: `${C.inspection.receipt.snapshot} · receipt ${short(C.inspection.receipt.digest)}`,
    declare: C.declarations.map((/** @type {any} */ x) => short(x.digest)).join(' · '),
    activation: `${C.activation.receipt.run} · ${short(C.activation.receipt.digest)} · ${C.activation.together.id}`,
    request: S.walked.map((/** @type {number} */ n) => `${requestOf(D, n).e.label} › ${requestOf(D, n).e.expect.outcome}`).join(' · '),
  };
  const rows = d.map((id) => { const X = W.checks[id]; return `<tr data-t="record:${esc(id)}" tabindex="0"><td><b>${esc(R.who)}</b> · ${esc(R.client)} · ${esc(R.mode)}<br><small>${esc(id)}</small></td><td>${esc(fill(X.did, /** @type {any} */ (vars)[id]))}<br><small>${esc(fill(X.saw, /** @type {any} */ (vars)[id]))}</small></td><td><code>${esc(/** @type {any} */ (against)[id])}</code></td><td><span class="fk-st tone-ok">${icon('check')}${esc(W.open)}</span></td></tr>`; }).join('');
  return lens('cyan', 'ledger', W.head, W.about, d.length ? `<table class="lk-table fk-record"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><p class="ed-note">${icon('verified')}<span>${esc(W.approval)}</span></p>` : `<p class="ed-note">${icon('info')}<span>${esc(W.empty)}</span></p>`, 'fk-record-lens');
}
