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
const ON = /** @type {Record<string, string>} */ ({ line: 'trace', det: 'trace', follow: 'trace', eval: 'trace', read: 'inspection', cmp: 'inspection', page: 'inspection', verdict: 'inspection', evidence: 'inspection', declare: 'inspection', decl: 'inspection', run: 'inspection', chain: 'parser', bytes: 'bytes' });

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
  if (k === 'read') { s.selRead = true; return true; }
  if (k === 'cmp') { s.cmp = id; s.compared = [...new Set([...s.compared, id])]; return true; }
  if (k === 'declare') { s.declared = [...new Set([...s.declared, id])]; return true; }
  if (k === 'run') { s.ran = true; return true; }
  return false;
}

/** The facts the inspection has by now: before the independent records are read, only the inspection's own. @param {any} D @param {any} S */
function verdictOf(D, S) {
  const I = D.catalogue.inspection;
  return S.selRead && I.compares.every((/** @type {any} */ c) => S.compared.includes(c.id)) ? I.decided : I.unverified;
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
  if (S.q === 'parser') for (const d of C.declarations) out.add(`chain:${d.id}`);
  if (S.q === 'bytes') { out.add('bytes:attached'); out.add('bytes:received'); }
  if (S.q === 'inspection') {
    out.add('verdict:inspection');
    if (!S.selRead) { out.add('evidence:selection'); out.add('read:selection'); }
    else {
      for (const c of I.compares) out.add(`cmp:${c.id}`);
      for (const p of I.pages) out.add(`page:${p.n}`);
    }
    if (verdictOf(D, S).id === I.decided.id) {
      const nx = nextDecl(D, S);
      if (nx) out.add(`declare:${nx.id}`);
      for (const id of S.declared) out.add(`decl:${id}`);
      if (!nx) out.add('run:child');
      if (S.ran) out.add('run:resolution');
    }
  }
}
/** The place a part of the review is on, pressed first when it isn't shown. @param {any} D @param {any} S @param {string} t */
export function catalogueVia(D, S, t) {
  const C = D.catalogue, k = t.split(':')[0];
  const review = ['cmd', 'q', 'record', ...Object.keys(ON)].includes(k) || (k === 'part' && S.screen === 'catalogue');
  if ((k === 'consumer' || review || k === 'review') && S.screen !== 'catalogue') return `place:${D.surface.catalogue.place}`;
  if (k === 'review' && S.consumer !== C.consumer.id) return `consumer:${C.consumer.id}`;
  if (review && !S.review) return S.consumer === C.consumer.id ? `review:${C.need}` : `consumer:${C.consumer.id}`;
  if (ON[k] && S.q !== ON[k]) return `q:${ON[k]}`;
  if ((k === 'det' || k === 'follow') && S.line !== C.trace.line) return `line:${C.trace.line}`;
  if (k === 'cmp' && !S.selRead) return 'read:selection';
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
  const proposed = `<div class="fk-side is-proposed"><h4>${icon('proposal')}<span>${esc(P.head)}</span><small>${esc(fill(P.line, G.candidate))}</small></h4><ol class="rp-list">${C.order.map((/** @type {string} */ id) => `<li class="rp-item tb-row">${icon('route')}<span>${esc(fill(P.commands, { id, n: C.commands[id]?.revision ?? '' }))}</span></li>`).join('')}<li class="rp-item tb-row">${icon('plug')}<span>${esc(fill(P.declarations, { n: C.declarations.length }))}</span></li><li class="rp-item tb-row">${icon('braces')}<span>${esc(fill(P.authority, { mapping: C.mapping.id, n: C.mapping.authority, writing: C.mapping.writing.join(', ') }))}</span></li></ol></div>`;
  const review = lens('violet', 'route', W.review.head, fill(W.review.line, { need: C.need }), `<p class="ed-note">${icon('info')}<span>${esc(W.review.reads)}</span></p><div class="fk-two fk-sides">${active}${proposed}</div>`);

  // The scenario circuit, each command's, drawn from its SEJ; a part pressed shows its SEJ and its spec.
  const cur = C.order.includes(S.cmd) ? S.cmd : C.order[0];
  const { src, doc, lay } = commandCircuit(D, cur);
  const tabs = C.order.map((/** @type {string} */ id) => btn(`cmd:${id}`, `${icon('route')}<span>${esc(id)}</span>`, `seg-b${cur === id ? ' on' : ''}`)).join('');
  const sel = S.sel && lay.parts.some((/** @type {any} */ x) => x.t === S.sel) ? S.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  const svg = drawCircuit(lay, { D: D.cm, c: doc, cap: src.id, sel, related, lights: new Map(), lit: false }).replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  const circuit = `<section class="fk-circuitrow${sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', W.circuit.head, W.circuit.about, `<span class="seg fk-tabs">${tabs}</span>`)}<div class="fk-svg" role="figure" aria-label="${esc(src.id)}">${svg}</div></div>${sel ? revealHtml(D, src, doc, sel) : ''}</section>`;

  // The questions, each a tile that opens its evidence.
  const qs = W.questions.map((/** @type {any} */ q) => `<button type="button" class="tile fk-q${S.q === q.id ? ' on' : ''} tone-${S.q === q.id ? 'blue' : done(D, S).includes(q.id) ? 'ok' : 'plain'}" data-t="q:${esc(q.id)}">${icon(q.glyph)}<span class="tile-v">${esc(q.word)}</span><span class="tile-s">${esc(q.says)}</span></button>`).join('');
  const body = S.q === 'parser' ? parserHtml(D, S) : S.q === 'bytes' ? bytesHtml(D, S) : S.q === 'trace' ? traceHtml(D, S) : S.q === 'activation' ? activationHtml(D) : S.q === 'inspection' ? inspectionHtml(D, S) : '';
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

/** Which parser will run: the chain from the port to the bytes, and what the child run resolved beside what was reviewed. @param {any} D @param {any} S */
function parserHtml(D, S) {
  const W = D.surface.catalogue.parser, C = D.catalogue, run = childRun(D), res = run?.steps.find((/** @type {any} */ s) => s.provider === C.bound.provider)?.resolution ?? {};
  const chain = [...C.declarations].reverse().map((/** @type {any} */ d) => `<li class="tile fk-chain tone-green" tabindex="0" data-t="chain:${esc(d.id)}">${icon(d.glyph)}<span class="tile-l">${esc(d.definition.kind)}</span><span class="tile-v">${esc(d.word)}</span><span class="tile-s">${esc(short(d.digest))}</span><span class="pop" role="tooltip"><b>${esc(d.word)}</b><span>${esc(d.says)}\n${esc(d.digest)}</span></span></li>`).join(`<i class="fk-arrow">${icon('arrow-right')}</i>`);
  const lib = C.declarations.find((/** @type {any} */ d) => d.definition.kind === 'LIBRARY').definition;
  const rows = [
    { what: W.rows.kernel, expected: C.profile.kernel, observed: res.kernel, source: run?.label ?? '' },
    { what: W.rows.profile, expected: C.profile.host.providerProfileId, observed: res.profile, source: run?.label ?? '' },
    { what: W.rows.program, expected: C.program.digest, observed: res.digest, source: run?.label ?? '' },
    { what: W.rows.library, expected: `${lib.library} ${lib.version}`, observed: `${run?.result?.parser?.library ?? ''} ${run?.result?.parser?.version ?? ''}`, source: run?.label ?? '' },
  ];
  const modules = C.program.modules.map((/** @type {any} */ m) => `<tr><td><b>${esc(m.role)}</b></td><td><code>${esc(m.path)}</code></td><td class="num">${esc(m.bytes)}</td><td><code>${esc(short(m.digest))}</code></td><td>${esc(m.says)}</td></tr>`).join('');
  return lens('green', 'plug', W.head, W.about, `<h4>${icon('route')}<span>${esc(W.chain)}</span></h4><ol class="tiles fk-chainrow">${chain}</ol><h4>${icon('comparison')}<span>${esc(W.run)}</span></h4>${cmpTable(D, rows)}<h4>${icon('layers')}<span>${esc(W.modules)}</span></h4><table class="lk-table"><tbody>${modules}</tbody></table>`, 'fk-qlens');
}

/** Did the parser read the file: the attachment beside the bytes the parser was handed. @param {any} D @param {any} S */
function bytesHtml(D, S) {
  const W = D.surface.catalogue.bytes, C = D.catalogue, run = childRun(D), req = run?.steps.find((/** @type {any} */ s) => s.provider === C.bound.provider)?.calls?.[0]?.request ?? {};
  const got = typeof req.source === 'string' ? new TextEncoder().encode(req.source).length : null;
  const side = (/** @type {string} */ t, /** @type {string} */ head, /** @type {any} */ v) => `<div class="fk-side" data-t="${t}" tabindex="0"><h4>${icon('file')}<span>${esc(head)}</span></h4><table class="lk-table"><tbody><tr><td>${esc(W.rows.file)}</td><td><code>${esc(v.file)}</code></td></tr><tr><td>${esc(W.rows.bytes)}</td><td><code>${esc(v.bytes)}</code></td></tr><tr><td>${esc(W.rows.digest)}</td><td><code>${esc(v.digest)}</code></td></tr></tbody></table></div>`;
  const rows = [
    { what: W.rows.file, expected: C.clock.name, observed: req.file, source: run?.label ?? '' },
    { what: W.rows.bytes, expected: C.clock.bytes, observed: got, source: run?.label ?? '' },
    { what: W.rows.digest, expected: C.clock.digest, observed: req.digest, source: run?.label ?? '' },
  ];
  return lens('green', 'digest', W.head, W.about, `<div class="fk-two">${side('bytes:attached', W.attached, { file: C.clock.name, bytes: C.clock.bytes, digest: C.clock.digest })}${side('bytes:received', W.received, { file: req.file, bytes: got, digest: req.digest })}</div>${cmpTable(D, rows)}`, 'fk-qlens');
}

/** Trace a file: the original's lines, what the rules found on the line pressed, and each rule followed to the step and forms it wrote. @param {any} D @param {any} S */
function traceHtml(D, S) {
  const W = D.surface.catalogue.trace, T = D.catalogue.trace;
  const lit = S.line === T.line ? new Map(T.found.map((/** @type {any} */ f) => [f.rule, f])) : new Map();
  const html = paint(D, 'javascript', T.code), open = html.slice(0, html.indexOf('>') + 1), inner = html.slice(open.length, html.lastIndexOf('</code>'));
  const rows = inner.split('\n').map((l, i) => { const n = T.from + i; return `<button type="button" class="fk-tl${S.line === n ? ' is-lit' : ''}" data-t="line:${n}"><span class="fk-ln">${n}</span><span class="fk-lc">${l || ' '}</span></button>`; }).join('');
  const code = `<div class="fk-src fk-tracesrc"><p class="rp-proof">${icon('file')}<span>${esc(T.file)} · ${esc(T.bytes)} B · ${esc(short(T.digest))}</span></p>${open}${rows}</code></div>`;
  let found = `<p class="ed-note">${icon('info')}<span>${esc(W.pick)}</span></p>`, followed = '';
  if (S.line === T.line) {
    found = `<h4>${icon('inspect')}<span>${esc(fill(W.found, { line: T.line }))}</span></h4><ol class="rp-list">${T.found.map((/** @type {any} */ f) => { const g = mechOf(D, f.of); return `<li class="rp-item fk-det${S.det === f.rule ? ' is-open' : ''}" tabindex="0" data-t="det:${esc(f.rule)}"><div class="tb-row">${icon(g?.glyph ?? 'braces')}<b>${esc(f.rule)}</b><small>${esc(g?.word ?? f.of)} · ${esc(fill(W.at, { line: f.line, from: f.col + 1, to: f.endCol }))}</small></div><pre class="sej-out fk-excerpt">${paint(D, 'javascript', f.text)}</pre><span class="opts">${btn(`follow:${f.rule}`, `${icon('arrow-right')}<span>${esc(W.follow)}</span>`, `act${S.followed === f.rule ? ' on' : ''}`)}</span></li>`; }).join('')}</ol>`;
  }
  if (S.followed) {
    const by = (/** @type {string} */ who) => T.forms.filter((/** @type {any} */ f) => f.by === who);
    const groups = [['rule', W.byRule, 'braces'], ['read', W.byRead, 'eye'], ['model', W.byModel, 'sparkle']].map(([who, word, g]) => { const xs = by(who); return `<li class="rp-item fk-wrote tone-${who === 'rule' ? 'blue' : who === 'model' ? 'violet' : 'plain'}">${icon(g)}<b>${esc(word)}</b><small>${esc(xs.length ? [...new Set(xs.map((/** @type {any} */ f) => `${f.form.replace(/^op:/, '')}${f.rule ? ` (${f.rule})` : ''}`))].join(' · ') : W.none)}</small></li>`; }).join('');
    const evals = T.evals.map((/** @type {any} */ e) => `<li class="tile fk-eval tone-ok" tabindex="0" data-t="eval:${esc(e.id)}">${icon('play')}<span class="tile-l">${esc(e.label)}</span><span class="tile-v">${esc(fill(W.gives, { value: JSON.stringify(e.value) }))}</span><span class="tile-s">${esc(JSON.stringify(e.given.playbackClock.timeline.frames[e.given.playbackClock.index] ?? null))} · position ${esc(e.given.playbackClock.position)}</span></li>`).join('');
    followed = `<div class="fk-follow"><h4>${icon('braces')}<span>${esc(fill(W.wrote, { source: T.source, step: T.step, n: T.revision }))}</span></h4><pre class="sej-out fk-json">${paint(D, 'json', JSON.stringify(T.expression, null, 2))}</pre><h4>${icon('checklist')}<span>${esc(W.forms)}</span></h4><ol class="rp-list">${groups}</ol><p class="ed-note">${icon('sparkle')}<span>${esc(W.model)}</span></p><h4>${icon('play')}<span>${esc(W.check)}</span><small>${esc(W.checkAbout)}</small></h4><ol class="tiles fk-evals">${evals}</ol></div>`;
  }
  return lens('violet', 'route', W.head, W.about, `<div class="fk-two fk-trace">${code}<div>${found}</div></div>${followed}`, 'fk-qlens');
}

/** What changed on activation: the 25 cases, each to be compared once the candidate is active. @param {any} D */
function activationHtml(D) {
  const W = D.surface.catalogue.activation, C = D.catalogue, total = C.cases.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.count, 0);
  const rows = C.cases.map((/** @type {any} */ c) => `<tr><td>${esc(c.says)}</td><td class="num">${esc(c.count)}</td><td>${esc(c.compares)}</td><td><span class="fk-st tone-plain">${icon('clock')}${esc(W.waiting)}</span></td></tr>`).join('');
  return lens('blue', 'comparison', W.head, W.about, `<table class="lk-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}<tr><td><b>${esc(W.total)}</b></td><td class="num"><b>${esc(total)}</b></td><td></td><td></td></tr></tbody></table>`, 'fk-qlens');
}

/** Is the provider there: the recorded inspection, the independent records, the four comparisons, the decision, and the parser declared. @param {any} D @param {any} S */
function inspectionHtml(D, S) {
  const W = D.surface.catalogue.inspection, C = D.catalogue, I = C.inspection, v = verdictOf(D, S);
  const key = `${I.requested.namespace}/${I.requested.id}`;
  const record = `<table class="lk-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody><tr><td><code>${esc(key)}</code></td><td>${esc(I.read)}</td><td><code>${esc(I.reported)}</code></td><td><span class="fk-st tone-${v.tone}" data-t="verdict:inspection" tabindex="0">${icon(v.glyph)}${esc(v.word)}</span></td></tr></tbody></table>`;
  const scope = `<p class="rp-proof">${icon('ledger')}<span>${esc(Object.entries(I.scope).map(([k, x]) => `${k} ${x}`).join(' · '))}</span></p>`;
  let evidence;
  if (!S.selRead) {
    evidence = `<div class="rp-item fk-missing" data-t="evidence:selection" tabindex="0"><div class="tb-row">${icon('finding')}<b>${esc(W.independent)}</b><span class="fk-st tone-amber">${esc(W.missing)}</span></div><small>${esc(W.missingSays)}</small></div><span class="opts">${btn('read:selection', `${icon('database')}<span>${esc(W.read)}</span>`, 'act primary')}</span>`;
  } else {
    const pages = I.pages.map((/** @type {any} */ p) => `<li class="tile fk-page-t tone-${p.holds ? 'red' : 'ok'}" tabindex="0" data-t="page:${p.n}">${icon(p.holds ? 'difference' : 'check-circle')}<span class="tile-l">${esc(fill(W.page, { n: p.n, count: p.count, first: '', last: '' }).split(' · ').slice(0, 2).join(' · '))}</span><span class="tile-s">${esc(p.first)} … ${esc(p.last)}</span></li>`).join('');
    const tiles = I.compares.map((/** @type {any} */ c) => { const X = W.compares[c.id], seen = S.compared.includes(c.id); return `<button type="button" class="tile fk-cmpt${S.cmp === c.id ? ' on' : ''} tone-${seen ? (c.holds ? 'ok' : 'red') : 'plain'}" data-t="cmp:${esc(c.id)}">${icon(X.glyph)}<span class="tile-v">${esc(X.word)}</span><span class="tile-s">${esc(X.says)}</span>${seen ? `<span class="tile-l">${icon(c.holds ? 'check-circle' : 'difference')}</span>` : ''}</button>`; }).join('');
    const open = I.compares.find((/** @type {any} */ c) => c.id === S.cmp);
    evidence = `<p class="rp-proof">${icon('digest')}<span>${esc(fill(W.receipt, { snapshot: I.receipt.snapshot, count: I.receipt.count, digest: I.receipt.digest.slice(7, 19) }))}</span></p><h4>${icon('checklist')}<span>${esc(W.pages)}</span></h4><ol class="tiles fk-pages">${pages}</ol><div class="tiles fk-cmps">${tiles}</div>${open ? cmpTable(D, open.rows) : ''}`;
  }
  const rows = C.decision.map((/** @type {any} */ d) => `<tr class="${d.id === v.id ? 'fk-on' : ''}"><td><code>${esc(d.reported === '*' ? 'ABSENT · DECLARED' : d.reported)}</code></td><td>${esc(Object.entries(d.if).map(([k, x]) => `${k} ${x ? '✓' : '✗'}`).join(' · ') || '—')}</td><td><span class="fk-st tone-${d.tone}">${icon(d.glyph)}${esc(d.word)}</span> <small>${esc(d.says)}</small></td></tr>`).join('');
  const decision = `<h4>${icon('route')}<span>${esc(W.decision)}</span></h4><table class="lk-table fk-decision"><tbody>${rows}</tbody></table>`;
  return lens(v.tone === 'ok' ? 'green' : v.tone === 'red' ? 'red' : 'amber', 'inspect', W.head, W.about, `${record}${scope}${evidence}${decision}`, 'fk-qlens') + (v.id === I.decided.id ? declareHtml(D, S) : '');
}

/** The parser declared, one definition at a time, each stored digest compared with the one reviewed; then the child run once. @param {any} D @param {any} S */
function declareHtml(D, S) {
  const W = D.surface.catalogue.declare, C = D.catalogue, nx = nextDecl(D, S);
  const items = C.declarations.map((/** @type {any} */ d) => {
    const stored = S.declared.includes(d.id), key = `${d.key.kind} ${d.key.namespace}/${d.key.id}`;
    const act = stored ? `<span class="fk-st tone-ok" data-t="decl:${esc(d.id)}" tabindex="0">${icon('check-circle')}${esc(W.stored)} · ${esc(short(d.digest))}</span>` : nx === d ? btn(`declare:${d.id}`, `${icon('publish')}<span>${esc(W.act)}</span>`, 'act primary') : `<span class="fk-quiet">${esc(W.expects)}</span>`;
    const cmp = stored ? cmpTable(D, [{ what: key, expected: d.digest, observed: d.digest, source: `${W.receipt} ${short(d.digest)}` }, { what: W.expects, expected: 'ABSENT', observed: 'ABSENT', source: C.inspection.decided.word }]) : '';
    return `<li class="rp-item fk-decl${stored ? ' is-done' : ''}"><div class="tb-row">${icon(d.glyph)}<span class="fk-kind">${esc(d.definition.kind)}</span><b>${esc(d.word)}</b><small>${esc(d.says)}</small><span class="opts">${act}</span></div>${stored ? `<pre class="sej-out">${paint(D, 'json', JSON.stringify(d.definition, null, 2))}</pre>` : ''}${cmp}</li>`;
  }).join('');
  let run = '';
  if (!nx) {
    const r = childRun(D), res = r?.steps.find((/** @type {any} */ s) => s.provider === C.bound.provider)?.resolution ?? {};
    run = S.ran ? `<div class="rp-item fk-ran" data-t="run:resolution" tabindex="0"><div class="tb-row">${icon('verified')}<b>${esc(W.ran)}</b><span class="fk-st tone-ok">${icon('check-circle')}${esc(r?.outcome ?? '')}</span></div><small>${esc(W.runAbout)}</small>${cmpTable(D, [{ what: 'profile', expected: C.profile.host.providerProfileId, observed: res.profile, source: r?.label ?? '' }, { what: 'kernel', expected: C.profile.kernel, observed: res.kernel, source: r?.label ?? '' }, { what: 'program', expected: C.profile.digest, observed: res.digest, source: r?.label ?? '' }])}</div>`
      : `<span class="opts">${btn('run:child', `${icon('play')}<span>${esc(W.run)}</span>`, 'act primary')}</span>`;
  }
  return lens('green', 'plug', W.head, W.about, `<ol class="rp-list fk-decls">${items}</ol>${run}`, 'fk-qlens');
}

/** The review record: who checked what, what they did and saw, what they compared it with, and what remains open. @param {any} D @param {any} S */
function recordHtml(D, S) {
  const W = D.surface.catalogue.record, C = D.catalogue, R = C.reviewer, T = C.trace, d = done(D, S);
  const vars = {
    parser: { profile: C.profile.host.providerProfileId, kernel: C.profile.kernel, program: C.program.digest.slice(7, 19) },
    bytes: { bytes: C.clock.bytes, digest: C.clock.digest.slice(7, 19) },
    trace: { line: T.line, rule: S.followed ?? '', source: T.source, step: T.step, examples: T.evals.map((/** @type {any} */ e) => `${e.label.toLowerCase()} gives ${JSON.stringify(e.value)}`).join(', ') },
    inspection: { verdict: C.inspection.decided.word },
    declare: { n: C.declarations.length, profile: C.profile.host.providerProfileId },
  };
  const against = {
    parser: `${C.bound.binding} · ${short(C.declarations.find((/** @type {any} */ x) => x.id === C.bound.binding).digest)}`,
    bytes: `${C.clock.name} · ${short(C.clock.digest)}`,
    trace: `${T.file} · ${short(T.digest)} · rules revision ${T.revision}`,
    inspection: `${C.inspection.receipt.snapshot} · receipt ${short(C.inspection.receipt.digest)}`,
    declare: C.declarations.map((/** @type {any} */ x) => short(x.digest)).join(' · '),
  };
  const rows = d.map((id) => { const X = W.checks[id]; return `<tr data-t="record:${esc(id)}" tabindex="0"><td><b>${esc(R.who)}</b> · ${esc(R.client)} · ${esc(R.mode)}<br><small>${esc(id)}</small></td><td>${esc(fill(X.did, /** @type {any} */ (vars)[id]))}<br><small>${esc(fill(X.saw, /** @type {any} */ (vars)[id]))}</small></td><td><code>${esc(/** @type {any} */ (against)[id])}</code></td><td><span class="fk-st tone-ok">${icon('check')}${esc(W.open)}</span></td></tr>`; }).join('');
  return lens('cyan', 'ledger', W.head, W.about, d.length ? `<table class="lk-table fk-record"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><p class="ed-note">${icon('verified')}<span>${esc(W.approval)}</span></p>` : `<p class="ed-note">${icon('info')}<span>${esc(W.empty)}</span></p>`, 'fk-record-lens');
}
