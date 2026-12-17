// @ts-check
/**
 * What a line about an attached code file opens onto: the file itself with what the agent read in it marked, each construct and the part of
 * the circuit it becomes, each call and the catalogue capability bound to it, the SEJ written for each step beside the lines it came from, the
 * circuit laid out from the blueprint and that SEJ (circuit maintenance's own drawing, js/layout.js and js/draw.js), the code and the circuit
 * run side by side on every example, and the run played live on the circuit, lit as circuit maintenance's live circuit lights it (js/lights.js)
 * up to the moment the turn has reached. Everything is read from the program (data/programs) and from what scripts/programs.mjs worked out
 * with circuit maintenance's engine and scripts/code-run.mjs observed of the code, under D.programs. Pure: the pages and the checks draw with it.
 *
 *   programOf(ctx, o)               the program a line names, else the one its conversation is about
 *   programFacts(o, ctx)            the values a line's words are filled from
 *   programNode(o, ctx)             { body, more } for kinds code, construct, call, sej, built, parity and live
 *   parityOf(P, observed, run)      the code's answer read as the circuit's (Node: scripts/programs.mjs)
 */
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { drawCircuit } from '../../circuit-maintenance/js/draw.js';
import { routeOf, lightsOf } from '../../circuit-maintenance/js/lights.js';
import { configurationOf, selectsOf, returnOf } from '../../circuit-maintenance/js/declaration.js';
import { run as sejRun } from './sej.js';
import { entriesOf } from './stream.js';
import { esc, icon, fill, pointer, sourceAt, stripHtml, sejChangeOf } from './inspect.js';
import { codeOf, inlineOf, sourceOf, languageOf, paintOf } from './syntax.js';
import { specOfPart, featureFindingsOf, gherkinOf, structureOfGherkin } from '../../circuit-maintenance/js/feature.js';
import { fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { fixtureHtmlOf, linkedRevealHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** The kinds this module answers for. */
export const PROGRAM_KINDS = new Set(['code', 'construct', 'call', 'sej', 'built', 'parity', 'live']);

/** @param {string} id @param {string} word @param {() => any} node */
const rel = (id, word, node) => ({ id, word, node });
const p = (/** @type {string} */ s, cls = '') => `<p class="ca-p${cls ? ` ${cls}` : ''}">${esc(s)}</p>`;
/** Words as they are; a value drawn in colour comes as its markup ({ html }). @param {[string, string | { html: string }][]} rows */
const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${typeof v === 'string' ? esc(v) : v.html}</dd>`).join('')}</dl>`;
/** @param {string[]} items */
const ul = (items, cls = '') => `<ul class="ca-ul${cls ? ` ${cls}` : ''}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** A value as a line shows it: words as they are, anything else as compact JSON. @param {any} v */
const shown = (v) => (v == null ? '—' : typeof v === 'string' ? v : JSON.stringify(v));

/** The program a line names (a repository's conversation is about several), else the one its conversation is about. @param {any} ctx @param {any} [o] */
export function programOf(ctx, o) {
  const from = o?.from ? String(o.from).split('#')[0] : null;
  const id = o?.program ?? (from && ctx.D.programs?.[from] ? from : null) ?? ctx.program ?? (ctx.turn ? ctx.D.conversations[String(ctx.turn.reply).split('#')[0]]?.program : null);
  return id ? ctx.D.programs?.[id] ?? null : null;
}

/** The revision an object names, else the program's last. @param {any} P @param {any} o */
const revisionOf = (P, o) => (typeof o.revision === 'number' ? o.revision : P.revisions[P.revisions.length - 1].n);
/** @param {any} P @param {number} n */
const revOf = (P, n) => P.revisions.find((/** @type {any} */ r) => r.n === n) ?? P.revisions[0];
/** @param {any} P @param {string} id */
const exampleOf = (P, id) => P.examples.find((/** @type {any} */ x) => x.id === id) ?? P.examples.find((/** @type {any} */ x) => x.id === P.run);
/** The file's lines, counted from 1. @param {any} P */
const linesOf = (P) => { const l = String(P.code).split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
/** A span of lines as words. @param {number[]} l */
const spanOf = (l) => (l[0] === l[1] ? `${l[0]}` : `${l[0]}–${l[1]}`);

/** Every node of an SEJ expression, through lets, objects and lists too, each with its pointer. @param {any} x @param {string} [at] @returns {{ ptr: string, node: any }[]} */
function sejNodes(x, at = '') {
  if (!x || typeof x !== 'object') return [];
  if (Array.isArray(x)) return x.flatMap((y, i) => sejNodes(y, `${at}/${i}`));
  const here = typeof x.op === 'string' ? [{ ptr: at || '/', node: x }] : [];
  return [...here, ...Object.entries(x).filter(([k]) => k !== 'op').flatMap(([k, v]) => sejNodes(v, `${at}/${k}`))];
}

/**
 * A value as JSON carries it across the boundary, to compare: an object's members in any order, and a member that is null the same as one
 * that is absent, since the code's undefined and the circuit's null both arrive as nothing (the kernels read an absent member as null).
 * @param {any} v @returns {any}
 */
const boundary = (v) => (Array.isArray(v) ? v.map(boundary) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] != null).map((k) => [k, boundary(v[k])])) : v);

/**
 * The code's answer on an example read as the circuit's, by the program's own reading (parity): each member the code returns beside the
 * member of the circuit's result it is, scaled where the circuit keeps whole numbers and named as the circuit names it where the language
 * names it otherwise (parity.returns values); an error the code raises, by its name and message or its name alone, beside the admission
 * refusal or the outcome it is; and what the code wrote or sent beside what the circuit's step sent (parity.effects), a step that was
 * skipped or never reached sending nothing.
 * @param {any} P @param {any} observed what the code returned or raised on the example @param {any} run the circuit's run on it
 */
export function parityOf(P, observed, run) {
  if (!observed) return { same: false, rows: [], missing: true };
  const effects = effectsOf(P, observed, run);
  if ('raised' in observed) {
    const key = [`${observed.raised}: ${observed.message}`, observed.raised].find((k) => k in P.parity.raises) ?? null;
    const to = key ? P.parity.raises[key] : null;
    const circuit = !run.admitted ? 'admission' : run.outcome?.id ?? null;
    const row = { code: observed.raised, circuit: to ?? '', codeValue: observed.message, circuitValue: circuit, same: to != null && to === circuit };
    return { same: row.same && effects.every((r) => r.same), raised: observed.raised, rows: [row, ...effects] };
  }
  const got = observed.returned ?? {};
  const rows = P.parity.returns.map((/** @type {any} */ m) => {
    // An empty member is the whole of what the code returned: a list, a value or nothing.
    const raw = (m.code === '' ? observed.returned : got[m.code]) ?? null;
    const codeValue = raw != null && m.scale && typeof raw === 'number' ? Math.round(raw * m.scale) : typeof raw === 'string' && m.values ? m.values[raw] ?? raw : raw;
    const circuitValue = !run.admitted ? null : m.circuit === 'status' ? run.result?.status ?? null : run.result?.[m.circuit] ?? null;
    return { code: m.code, circuit: m.circuit, codeValue, circuitValue, same: run.admitted && JSON.stringify(boundary(codeValue)) === JSON.stringify(boundary(circuitValue)) };
  });
  return { same: [...rows, ...effects].every((/** @type {any} */ r) => r.same), rows: [...rows, ...effects] };
}

/**
 * What the code wrote or sent beside what the circuit's steps sent, one row for each effect either side made.
 * @param {any} P @param {any} observed @param {any} run
 */
function effectsOf(P, observed, run) {
  const read = (/** @type {any} */ v) => (typeof v === 'string' ? JSON.parse(v) : v);
  return (P.parity.effects ?? []).map((/** @type {any} */ e) => {
    const [step, ptr] = e.circuit.split('#');
    const sent = run.admitted && run.answers?.[step] && run.answers[step].status !== 'SKIPPED' ? pointer(run.requests?.[step], ptr) ?? null : null;
    let codeValue = pointer(observed, e.code) ?? null, circuitValue = sent;
    if (e.json) { codeValue = codeValue == null ? null : read(codeValue); circuitValue = circuitValue == null ? null : read(circuitValue); }
    if (e.scale && typeof codeValue === 'number') codeValue = Math.round(codeValue * e.scale);
    return { code: e.code, circuit: e.circuit, codeValue, circuitValue, effect: true, same: JSON.stringify(codeValue) === JSON.stringify(circuitValue) };
  }).filter((/** @type {any} */ r) => r.codeValue != null || r.circuitValue != null);
}

// ------------------------------------------------------------------ the circuit, drawn and lit

/**
 * The circuit at a revision as circuit maintenance draws it, a part selected or the run's lights on it. Never faded: a selection and the run's
 * lights mark their parts and leave every other part at full strength (lit: false), so the whole circuit reads while the run plays.
 * @param {any} ctx @param {any} P @param {number} n @param {{ sel?: string | null, lights?: Map<string, string> | null, observed?: string | null }} [o] observed: what the observation strip says of the run
 */
function circuitSvg(ctx, P, n, o = {}) {
  const R = P.built.revisions[n], CM = ctx.D.cm;
  // Every circuit stands the runtime kernel that runs each provider over it: its profile's, else the program's run kernel.
  const lay = layoutCircuit(R.circuit, R.roles, CM.look.layout, { edit: false, kernels: CM.kernels, kernel: kernelAt(ctx, P, n) });
  const sel = o.sel && lay.parts.some((/** @type {any} */ x) => x.t === o.sel) ? o.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // Every part is a button that reveals the expression it holds: its command opens a relation of the node this is drawn in, under the key the
  // node is drawn at (KEY, filled in by drawNode, js/inspect.js).
  const parts = new Map(lay.parts.filter((/** @type {any} */ x) => x.kind !== 'add').map((/** @type {any} */ x) => [esc(x.t), x.t]));
  const svg = drawCircuit(lay, { D: CM, c: R.circuit, cap: P.built.cap, sel, related, lights: o.lights ?? new Map(), lit: false, observed: o.observed ?? null })
    .replace(/data-t="([^"]*)" data-cmd="[^"]*"/g, (/** @type {string} */ m, /** @type {string} */ t) => (parts.has(t) ? `data-t="${t}" data-cmd="${esc(JSON.stringify({ open: `${KEY}/part:${parts.get(t)}` }))}"` : m));
  return `<div class="ca-bp" data-circuit="${esc(P.id)}:${n}" role="figure" aria-label="${esc(fill(ctx.D.surface.program.built.aria, { cap: P.built.cap, n }))}">${svg}</div>`;
}

// ------------------------------------------------------------------ its feature spec, its fixtures and where the two disagree

/** How circuit maintenance's shared pieces are drawn here: its words, the app's colours and icons. @param {any} ctx @param {any} W */
const shared = (ctx, W) => ({ D: ctx.D.cm, W, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(ctx.D, l, t), icon: (/** @type {string} */ g) => icon(g) });
/** The program's SEJ source at a revision, its spec with it (scripts/sej-sources.mjs, kept in the bundle). @param {any} ctx @param {any} P @param {number} n */
const sourceAtRev = (ctx, P, n) => ctx.D.sej.programs[P.id][n] ?? ctx.D.sej.programs[P.id][P.revisions.at(-1).n];
/**
 * The kernel a source's fixtures are resolved through, as a real run is: the one its capability's profile selects (a program's own, by its
 * code), else the one its profiled providers run on, else the first the host keeps (circuit maintenance's data/kernels.json, D.kernels).
 * @param {any} ctx @param {any} src
 */
export const kernelOfSource = (ctx, src) => {
  const K = ctx.D.kernels, own = Object.values(ctx.D.programs).find((/** @type {any} */ Q) => Q.built.cap === src.id)?.id ?? src.id;
  return K.profiles[own]?.kernel ?? (src.steps ?? []).map((/** @type {any} */ s) => K.profiles[s.provider]?.kernel).find(Boolean) ?? K.kernels[0].id;
};
/** A program's run kernel at a revision, which the circuit draws over every provider without a profile of its own. @param {any} ctx @param {any} P @param {number} n */
export const kernelAt = (ctx, P, n) => kernelOfSource(ctx, sourceAtRev(ctx, P, n));
/** Each fixture of a source run virtually through its kernel, every provider mocked, a program a provider is run as its own source. @param {any} ctx @param {any} src */
export const runsOf = (ctx, src) => {
  const world = Object.fromEntries(Object.values(ctx.D.programs).map((/** @type {any} */ Q) => [Q.id, sourceAtRev(ctx, Q, Q.revisions.at(-1).n)]));
  const o = { world, kernels: ctx.D.kernels, kernel: kernelOfSource(ctx, src) };
  // Every fixture is a real execution through the kernel and names the declared outcome it holds at; a caught run never holds.
  return (src.examples ?? []).map((/** @type {any} */ e) => fixtureRunOf(src, e, o));
};
/** @param {any} ctx @param {any} P @param {number} n */
const fixturesOf = (ctx, P, n) => runsOf(ctx, sourceAtRev(ctx, P, n));
/** The words a fixture run is drawn with: circuit maintenance's, and this design's where it keeps none. @param {any} ctx */
const fixtureWords = (ctx) => ({ ...ctx.D.surface.fixture, ...ctx.D.cm.panels.fixture });
/** Each fixture run drawn with the kernel that resolved it and each call, under the word that its values are synthetic. @param {any} ctx @param {any[]} runs */
export const fixturesHtml = (ctx, runs) => `<div class="ca-bp">${p(ctx.D.surface.fixture.synthetic, 'ca-quiet')}${runs.map((r) => fixtureHtmlOf(r, { ...shared(ctx, fixtureWords(ctx)), kernels: ctx.D.kernels.kernels })).join('')}</div>`;
/** Where a source's feature spec and its SEJ disagree (each finding at its level), as wherever a capability is inspected. @param {any} ctx @param {any} src @param {any[]} runs */
export function findingsHtml(ctx, src, runs) {
  const L = ctx.D.cm.sej.feature.rules;
  const specs = Object.fromEntries(Object.values(ctx.D.programs).map((/** @type {any} */ Q) => [Q.built.cap, sourceAtRev(ctx, Q, Q.revisions.at(-1).n).feature]));
  const found = featureFindingsOf(src.feature, src, { runs: Object.fromEntries(runs.map((r) => [r.label, r])), specs });
  const G = ctx.D.surface.spec.finding;
  return ul(found.map((f) => `${icon(G[L[f.rule].level].glyph)} <span class="${L[f.rule].level === 'block' ? 'ca-warn' : 'ca-quiet'}" data-finding="${esc(f.rule)}" data-level="${esc(L[f.rule].level)}">${esc(fill(ctx.D.cm.panels.feature.rules[f.rule], f.vars))}</span>`), 'ca-findings');
}
/** A source's feature spec: the outline, the feature file in colour, and where it and the SEJ disagree. @param {any} ctx @param {any} src @param {any[]} runs */
export function specView(ctx, src, runs) {
  const text = gherkinOf(src.feature);
  const G = ctx.D.surface.spec.outline, indent = ctx.D.look.spec.indent;
  const outline = ul(structureOfGherkin(text).map((x) => `<span style="padding-left:${x.depth * indent}px">${icon(G[x.kind].glyph)} ${esc(x.title)} <span class="ca-quiet">${x.line}</span></span>`), 'ca-outline');
  return `<p class="ca-p"><b>${esc(ctx.D.cm.panels.feature.title)}</b> · <code>${esc(src.feature.id)}</code></p>${outline}${codeOf(ctx.D, text, 'gherkin')}${findingsHtml(ctx, src, runs)}`;
}

/** The place in a command where the key of the node a circuit is drawn in goes: drawNode fills it in. */
export const KEY = '@@KEY@@';

/**
 * What a part of a drawn circuit holds, revealed when it is clicked: the SEJ it holds, in colour, run on the program's example with what it
 * answers; or, where it holds none, that it holds none. Generic for every circuit: a step holds the expression it works out (a composing step,
 * the request it composes), the binding of a step and its provider hold what is sent, an outcome holds what selects it, the result holds what
 * maps every answer onto it, and no other part holds one. Nothing here names a program, a step or a capability.
 * @param {any} ctx @param {any} P @param {number} n @param {string} t the part's target, as the drawing names it (operation:x, slot:x, variant:x, then)
 * @returns {{ word: string, body: string, expressions: number }}
 */
export function revealOf(ctx, P, n, t) {
  const W = ctx.D.surface.program.reveal, CM = ctx.D.cm, cap = P.built.cap, R = P.built.revisions[n], c = R.circuit;
  const ex = exampleOf(P, P.run), run = R.runs[ex.id];
  const E = { circuits: { [cap]: c }, roles: R.roles };
  const [kind, id = ''] = [t.split(':')[0], t.split(':').slice(1).join(':')];
  const ops = c.operations;
  const scope = { input: { ...ex.given, ...(run.answers ?? {}), ...(run.values ?? {}) } };
  /** @type {{ label: string, expr: any, says?: string, value: any, reached: boolean }[]} */
  const held = [];
  /** The expression a step works out. @param {any} op */
  const exprOf = (op) => (op.compose ? configurationOf(E, CM, cap, op).expression : op.configuration?.expression ?? null);
  /** @param {any} op */
  const ofStep = (op) => {
    const q = op.request ? ops.find((/** @type {any} */ x) => x.name === op.request) : null;
    const [from, label] = exprOf(op) ? [op, op.name] : q && exprOf(q) ? [q, fill(W.sends, { step: op.name, request: q.name })] : [null, ''];
    if (!from || held.some((h) => h.label === label)) return;
    const done = run.admitted && from.name in run.values;
    held.push({ label, expr: exprOf(from), value: done ? sejRun(exprOf(from), scope).value ?? run.values[from.name] : null, reached: done });
  };
  if (kind === 'operation') ops.filter((/** @type {any} */ o) => o.name === id).forEach(ofStep);
  else if (kind === 'slot') ops.filter((/** @type {any} */ o) => o.slot === id).forEach(ofStep);
  else if (kind === 'provider') ops.filter((/** @type {any} */ o) => o.provider === id || o.calls === id).forEach(ofStep);
  else if (kind === 'model') (R.roles.find((/** @type {any} */ r) => r.id === id)?.ops ?? []).forEach((/** @type {string} */ name) => ops.filter((/** @type {any} */ o) => o.name === name).forEach(ofStep));
  else if (kind === 'variant') {
    const v = c.then.variants.find((/** @type {any} */ x) => x.id === id);
    if (v?.when) held.push({ label: id, says: W.selects, expr: selectsOf(v.when), value: run.admitted ? sejRun(selectsOf(v.when), scope).value ?? null : null, reached: run.admitted });
  } else if (kind === 'then') held.push({ label: c.then.contract, says: W.result, expr: returnOf(c), value: run.result != null ? sejRun(returnOf(c), scope).value ?? run.result : null, reached: run.result != null });
  const word = fill(W.title, { part: t.replace(':', ' ') });
  const sej = held.length
    ? held.map((h) => `<p class="ca-p"><code>${esc(h.label)}</code>${h.says ? ` <span class="ca-quiet">${esc(h.says)}</span>` : ''}</p>${codeOf(ctx.D, h.expr)}<p class="ca-p ca-quiet">${esc(fill(h.reached ? W.preview : W.notRun, { example: ex.label }))}</p>${h.reached ? codeOf(ctx.D, h.value) : ''}`).join('')
    : `<p class="ca-p ca-quiet">${esc(fill(W.none, { part: t.replace(':', ' ') }))}</p>`;
  // Beside it, linked, the piece of its feature spec the part comes from: a slot or a model is the step it serves.
  const part = kind === 'slot' ? `operation:${ops.find((/** @type {any} */ o) => o.slot === id)?.name}` : kind === 'model' ? `operation:${R.roles.find((/** @type {any} */ r) => r.id === id)?.ops.at(-1)}` : kind === 'given' ? 'event' : t;
  const body = `<div class="ca-bp">${linkedRevealHtmlOf(specOfPart(sourceAtRev(ctx, P, n).feature, part), sej, shared(ctx, CM.panels.feature))}</div>`;
  return { word, body, expressions: held.length };
}

/** The run on an example as circuit maintenance's live circuit reads it. @param {any} P @param {number} n @param {string} ex */
function runOf(P, n, ex) {
  const R = P.built.revisions[n], run = R.runs[ex];
  const E = { circuits: { [P.built.cap]: R.circuit }, roles: R.roles };
  const r = { steps: run.steps.map((/** @type {any} */ s) => ({ op: s.op, result: s.result })), outcome: run.outcome ?? { id: null, classification: 'unmatched' } };
  return { E, r, run };
}

/**
 * How far the live run has gone at the turn's moment: each step the turn has said is done, the next one out at its provider or model, and the
 * whole run once the turn has said where it ended. Read from the turn's own lines, so the circuit lights as the conversation tells it. done: the
 * steps the circuit has lit as done, its own composer steps among them.
 * @param {any} ctx @param {any} P @param {number} n @param {string} ex @returns {{ lights: Map<string, string>, ended: boolean, current: string | null, done: number, said?: number }}
 */
export function liveAt(ctx, P, n, ex) {
  const { E, r } = runOf(P, n, ex), CM = ctx.D.cm, cap = P.built.cap, K = { kernel: kernelAt(ctx, P, n) };
  const all = ctx.turn ? entriesOf(ctx.turn, ctx.D).filter((e) => e.object?.kind === 'live' && (e.object.example ?? P.run) === ex) : [];
  const landed = all.filter((e) => e.at <= ctx.turn.cursor);
  if (!ctx.turn || landed.some((e) => e.kind === 'did' && !e.object.step)) return { lights: lightsOf(E, CM, cap, r, null, K), ended: true, current: null, done: r.steps.length };
  const route = routeOf(E, CM, cap, r, K);
  const said = new Set(landed.filter((e) => e.object.step).map((e) => e.object.step));
  const current = all.filter((e) => e.object.step).map((e) => e.object.step).find((s) => !said.has(s)) ?? null;
  let upTo;
  if (current) {
    const from = route.findIndex((x) => x.t === `operation:${current}` && x.cls === 'lt-current');
    const to = route.findIndex((x, i) => i > from && x.t === `operation:${current}` && (x.cls === 'lt-ok' || x.cls === 'lt-fail'));
    const out = route.slice(from, to).map((x, i) => ({ x, i: from + i })).filter(({ x }) => x.cls === 'lt-via').at(-1);
    upTo = out ? out.i : from;
  } else upTo = route.findLastIndex((x) => x.t.startsWith('operation:') && (x.cls === 'lt-ok' || x.cls === 'lt-fail'));
  const lights = lightsOf(E, CM, cap, r, Math.max(0, upTo), K);
  return { lights, ended: false, current, done: [...lights].filter(([t, c]) => t.startsWith('operation:') && (c === 'lt-ok' || c === 'lt-fail')).length, said: said.size };
}

// ------------------------------------------------------------------ facts: what a line says

/** @param {any} o @param {any} ctx @returns {Record<string, any>} */
export function programFacts(o, ctx) {
  const P = programOf(ctx, o);
  if (!P) return {};
  const W = ctx.D.surface.program;
  const n = revisionOf(P, o);
  switch (o.kind) {
    case 'code':
      return { name: P.file.split('/').pop(), file: P.file, lines: linesOf(P).length, language: W.languages[P.language], entry: P.entry.name, constructs: P.constructs.length, calls: P.calls.length, digest: P.digest, runtime: P.observed?.runtime ?? '' };
    case 'construct': {
      const c = o.from ? sourceAt(ctx.D, o.from) : P.constructs.find((/** @type {any} */ x) => x.id === o.construct);
      return { ...c, span: spanOf(c.lines), part: c.becomes.part, step: c.becomes.step ?? '' };
    }
    case 'call': {
      const c = P.calls.find((/** @type {any} */ x) => x.step === o.step) ?? P.calls[0];
      return { step: c.step, code: c.code, capability: c.capability, match: c.candidates.find((/** @type {any} */ x) => x.capability === c.capability)?.match ?? 0, words: c.words, n: c.candidates.length };
    }
    case 'sej': {
      const r = revOf(P, n), x = r.sej[o.step], before = o.base ? revOf(P, o.base).sej[o.step] : null;
      return { step: o.step, revision: n, base: o.base ?? null, nodes: sejNodes(x).length, changed: before ? sejChangeOf(ctx.D, ctx.D.sej.programs[P.id][o.base], ctx.D.sej.programs[P.id][n]).changes.length : 0, note: r.note };
    }
    case 'built': {
      const R = P.built.revisions[n], c = R.circuit;
      return { cap: P.built.cap, revision: n, fields: c.given.fields.length, steps: c.operations.length, providers: (c.providers ?? []).length, models: R.roles.length, outcomes: c.then.variants.length, edits: P.built.layout.reduce((/** @type {number} */ a, /** @type {any} */ g) => a + g.edits, 0) };
    }
    case 'parity': {
      const runs = P.built.revisions[n].runs, rows = P.examples.map((/** @type {any} */ x) => runs[x.id].parity), differs = rows.filter((/** @type {any} */ x) => !x.same).length;
      const ex = o.example ? exampleOf(P, o.example) : null;
      return { revision: n, n: rows.length, same: rows.length - differs, differs, result: differs ? fill(differs === 1 ? W.parity.oneDiffers : W.parity.someDiffer, { n: differs }) : W.parity.allSame, runtime: P.observed?.runtime ?? '', ...(ex ? { example: ex.label } : {}) };
    }
    case 'live': {
      const ex = exampleOf(P, o.example ?? P.run), run = P.built.revisions[n].runs[ex.id];
      const role = o.step ? P.built.revisions[n].roles.find((/** @type {any} */ x) => x.ops[x.ops.length - 1] === o.step) : null;
      const op = o.step ? P.built.revisions[n].circuit.operations.find((/** @type {any} */ x) => x.name === o.step) : null;
      return { revision: n, cap: P.built.cap, example: ex.label, outcome: run.outcome?.id ?? '', step: o.step ?? '', answer: o.step ? run.answers[o.step] ?? null : null, value: o.step ? run.values[o.step] ?? null : null, provider: role?.selection ?? op?.provider ?? '', same: run.parity.same ? W.live.same : W.live.differs, given: run.admitted ? ex.given : {}, result: run.result ?? {} };
    }
    default: return {};
  }
}

// ------------------------------------------------------------------ the nodes

/**
 * A file of the program in its language, numbered, the lines the agent read marked: the program's own file, or, for a program read from a
 * repository, any file of the repository a construct is on. @param {any} D @param {any} P @param {number[]} [only] a span to show alone @param {string} [file]
 */
export function codeView(D, P, only, file = P.file) {
  /** @type {Map<number, string>} */
  const marked = new Map();
  for (const c of P.constructs.filter((/** @type {any} */ x) => (x.file ?? P.file) === file)) for (let i = c.lines[0]; i <= c.lines[1]; i += 1) if (!marked.has(i)) marked.set(i, c.says);
  const text = file === P.file ? P.code : D.repos?.[P.repo]?.files?.[file] ?? '';
  return sourceOf(D, file, text, { span: only, marked });
}

/** Each construct of a step beside the SEJ it became at a revision. @param {any} ctx @param {any} P @param {string} step @param {number} n */
function besideView(ctx, P, step, n) {
  const W = ctx.D.surface.program.sej, x = revOf(P, n).sej[step];
  const rows = P.constructs.filter((/** @type {any} */ c) => c.becomes.step === step).map((/** @type {any} */ c) => {
    const node = c.becomes.ptr ? pointer(x, c.becomes.ptr) : undefined;
    return `<tr><td>${codeView(ctx.D, P, c.lines, c.file)}</td><td>${node === undefined ? `<span class="ca-quiet">${esc(W.missing)}</span>` : codeOf(ctx.D, node)}<small class="ca-quiet"><code>${esc(c.becomes.ptr ?? '')}</code></small></td></tr>`;
  });
  return `<table class="ca-table ca-beside"><thead><tr><th>${esc(W.code)}</th><th>${esc(fill(W.sej, { n }))}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/**
 * A step's SEJ run on the program's own example the way the kernels evaluate it (the program's own run, worked out by scripts/programs.mjs).
 * @param {any} ctx @param {any} P @param {string} step @param {number} n
 */
function previewView(ctx, P, step, n) {
  const W = ctx.D.surface.program.sej, ex = exampleOf(P, P.run);
  const head = `<p class="ca-p"><b>${esc(fill(W.preview, { example: ex.label }))}</b></p><dl class="ca-kv"><dt>${esc(W.input)}</dt><dd>${inlineOf(ctx.D, ex.given)}</dd></dl>`;
  return `${head}<div class="ca-ba"><div><b>${esc(fill(W.after, { n }))}</b>${codeOf(ctx.D, P.built.revisions[n].runs[ex.id].values[step] ?? null)}</div></div>`;
}

/**
 * Every step of a circuit's SEJ at a revision, whole and in colour, each run on the program's own example the way the kernels evaluate it.
 * @param {any} ctx @param {any} P @param {number} n
 */
export function sejSheet(ctx, P, n) {
  const W = ctx.D.surface.program.sej, r = revOf(P, n), ex = exampleOf(P, P.run), run = P.built.revisions[n].runs[ex.id];
  return `<p class="ca-p"><b>${esc(fill(W.sej, { n }))}</b> · <code>${esc(P.id)}</code></p>${Object.entries(r.sej).map(([step, x]) => `<p class="ca-p"><code>${esc(step)}</code></p>${codeOf(ctx.D, x)}<p class="ca-p ca-quiet">${esc(fill(W.preview, { example: ex.label }))}</p>${codeOf(ctx.D, run.values[step] ?? null)}`).join('')}`;
}

/** The members the code and the circuit returned, as one cell. @param {any} ctx @param {any} par @param {'codeValue' | 'circuitValue'} side @param {any} run */
function cell(ctx, par, side, run) {
  const W = ctx.D.surface.program.parity;
  if (par.raised) return side === 'codeValue' ? par.raised : par.rows[0].circuitValue === 'admission' ? W.admission : shown(par.rows[0].circuitValue);
  if (side === 'circuitValue' && !run.admitted) return W.admission;
  return par.rows.filter((/** @type {any} */ r) => r[side] != null).map((/** @type {any} */ r) => `${side === 'codeValue' ? r.code : r.circuit} ${shown(r[side])}`).join(' · ');
}

/** The examples' table: what the code returned beside what the circuit returned. @param {any} ctx @param {any} P @param {number} n */
function parityTable(ctx, P, n) {
  const W = ctx.D.surface.program.parity, runs = P.built.revisions[n].runs;
  return `<table class="ca-table"><thead><tr><th>${esc(W.example)}</th><th>${esc(W.code)}</th><th>${esc(W.circuit)}</th><th></th></tr></thead><tbody>${P.examples.map((/** @type {any} */ x) => { const r = runs[x.id]; return `<tr class="${r.parity.same ? '' : 'is-bad'}"><td>${esc(x.label)}</td><td>${esc(cell(ctx, r.parity, 'codeValue', r))}</td><td>${esc(cell(ctx, r.parity, 'circuitValue', r))}</td><td>${icon(r.parity.same ? GL.check : GL.close)}</td></tr>`; }).join('')}</tbody></table>`;
}

/** The steps a member of the result is worked out by. @param {any} c @param {string} member */
const stepsFor = (c, member) => (member === 'status' ? [...new Set(c.then.variants.map((/** @type {any} */ v) => v.when?.step).filter(Boolean))] : c.then.members.filter((/** @type {any} */ m) => m.name === member).map((/** @type {any} */ m) => m.from));

/** One example, the code beside the circuit, member by member. @param {any} ctx @param {any} P @param {number} n @param {any} ex */
function exampleNode(ctx, P, n, ex) {
  const W = ctx.D.surface.program.parity, R = P.built.revisions[n], run = R.runs[ex.id], par = run.parity;
  const rows = par.raised ? [[par.raised, W.raises, par.rows[0].circuitValue === 'admission' ? W.admission : shown(par.rows[0].circuitValue), par.same]] : par.rows.map((/** @type {any} */ r) => [`${r.code} ${shown(r.codeValue)}`, r.circuit, shown(r.circuitValue), r.same]);
  const steps = [...new Set(par.rows.filter((/** @type {any} */ r) => !r.same && !par.raised).flatMap((/** @type {any} */ r) => stepsFor(R.circuit, r.circuit)))].filter((s) => revOf(P, n).sej[s]);
  return {
    body: `${kv([[W.args, { html: inlineOf(ctx.D, ex.args) }], [W.input, { html: inlineOf(ctx.D, ex.given) }]])}<table class="ca-table"><thead><tr><th>${esc(W.code)}</th><th>${esc(W.member)}</th><th>${esc(W.circuit)}</th><th></th></tr></thead><tbody>${rows.map(([a, m, b, ok]) => `<tr class="${ok ? '' : 'is-bad'}"><td>${esc(a)}</td><td><code>${esc(m)}</code></td><td>${esc(b)}</td><td>${icon(ok ? GL.check : GL.close)}</td></tr>`).join('')}</tbody></table>`,
    more: [
      ...steps.map((s) => rel(`sej-${s}`, fill(W.where, { step: s, n }), () => ({ body: besideView(ctx, P, s, n), more: [] }))),
      rel('steps', W.steps, () => ({ body: run.admitted ? ul(run.steps.map((/** @type {any} */ s) => `<b>${esc(s.op)}</b> <span class="ca-quiet">${esc(s.state)}</span>${s.op in run.values ? ` ${inlineOf(ctx.D, run.values[s.op])}` : s.op in run.answers ? ` <span class="ca-quiet">${esc(fill(W.answered, {}))}</span>` : ''}`), 'ca-trace') + codeOf(ctx.D, run.result) : p(run.refused.join(' · '), 'ca-warn'), more: [] })),
      rel('observed', fill(W.observed, { runtime: P.observed?.runtime ?? '' }), () => ({ body: codeOf(ctx.D, P.observed?.results?.[ex.id] ?? null), more: [] })),
    ],
  };
}

/** The outcome as the capability's experience says it, with what it shows. @param {any} ctx @param {any} P @param {any} run @param {any} ex */
function resultCard(ctx, P, run, ex) {
  const o = P.specification.experience.outcomes.find((/** @type {any} */ x) => x.outcome === run.outcome?.id);
  const ok = run.outcome?.classification === 'success';
  // A unit that is a word stands a space from its number (216 units); a sign sits against it (87%, 1545¢).
  const unit = (/** @type {string} */ u) => (/^\p{L}/u.test(u) ? ` ${u}` : u);
  const shows = (o?.shows ?? []).map((/** @type {any} */ s) => `<span class="ca-show-v"><small>${esc(s.label)}</small><b>${esc(shown(run.result?.[s.from]))}${esc(unit(s.unit ?? ''))}</b></span>`).join('');
  return `<div class="wb-result ca-message${ok ? '' : ' is-warn'}"><div class="wb-result-ico">${icon(ok ? GL.checkCircle : GL.alert, 'wb-i-sm')}</div><div><div class="wb-result-t">${esc(fill(o?.say ?? run.outcome?.id ?? '', ex.given))}</div><div class="wb-result-m"><code>${esc(run.outcome?.id ?? '')}</code>${shows}</div></div></div>`;
}

/**
 * An object of an attached code file: the first answer, and its relations.
 * @param {any} o @param {any} ctx @returns {{ body: string, more: { id: string, word: string, node: () => any }[] } | null}
 */
export function programNode(o, ctx) {
  const r = programNodeOf(o, ctx);
  const at = /data-circuit="([^":]+):(\d+)"/.exec(r?.body ?? '');
  if (!r || !at) return r;
  const P = ctx.D.programs[at[1]], n = Number(at[2]);
  return { ...r, reveal: (/** @type {string} */ t) => revealOf(ctx, P, n, t) };
}

/** @param {any} o @param {any} ctx */
function programNodeOf(o, ctx) {
  const P = programOf(ctx, o);
  if (!P) return null;
  const W = ctx.D.surface.program, f = programFacts(o, ctx), n = revisionOf(P, o);
  switch (o.kind) {
    case 'code':
      return {
        body: `${kv([[W.code.file, f.name], [W.code.language, f.language], [W.code.function, f.entry], [W.code.lines, String(f.lines)], [W.code.digest, P.digest.slice(0, 19)]])}${P.observed && !P.observed.current ? p(W.code.stale, 'ca-warn') : ''}${codeView(ctx.D, P)}`,
        more: [
          rel('spec', ctx.D.cm.panels.feature.title, () => ({ body: specView(ctx, sourceAtRev(ctx, P, 1), fixturesOf(ctx, P, 1)), more: [] })),
          rel('constructs', fill(W.code.constructs, { n: P.constructs.length }), () => ({ body: ul(P.constructs.map((/** @type {any} */ c) => `<code>${esc(spanOf(c.lines))}</code> <span class="ca-quiet">${esc(c.kind)}</span> ${esc(c.says)} <span class="ca-quiet">→ ${esc(c.becomes.part)}</span>`)), more: [] })),
          rel('ran', fill(W.code.ran, { runtime: P.observed?.runtime ?? '', n: P.examples.length }), () => ({ body: `<table class="ca-table"><thead><tr><th>${esc(W.code.example)}</th><th>${esc(W.code.returned)}</th></tr></thead><tbody>${P.examples.map((/** @type {any} */ x) => { const r = P.observed?.results?.[x.id]; return `<tr><td>${esc(x.label)}</td><td>${!r ? '' : 'raised' in r ? esc(fill(W.code.raised, r)) : inlineOf(ctx.D, r.returned)}</td></tr>`; }).join('')}</tbody></table>`, more: [] })),
        ],
      };
    case 'construct': {
      const last = P.revisions[P.revisions.length - 1].n;
      return {
        body: `${codeView(ctx.D, P, f.lines, f.file ?? P.file)}${p(f.says)}${kv([[W.construct.becomes, f.part], ...(f.step ? /** @type {[string, string][]} */ ([[W.construct.step, f.step]]) : [])])}`,
        more: [
          rel('part', W.construct.part, () => ({ body: circuitSvg(ctx, P, last, { sel: f.part }), more: [] })),
          ...(f.becomes.ptr ? [rel('sej', fill(W.construct.sej, { n: last }), () => ({ body: codeOf(ctx.D, pointer(revOf(P, last).sej[f.step], f.becomes.ptr)), more: [] }))] : []),
        ],
      };
    }
    case 'call': {
      const c = P.calls.find((/** @type {any} */ x) => x.step === f.step), ex = exampleOf(P, P.run), last = P.revisions[P.revisions.length - 1].n;
      const run = P.built.revisions[last].runs[ex.id];
      return {
        body: `${codeOf(ctx.D, c.code, languageOf(ctx.D, P.file))}${p(fill(W.call.searched, { words: c.words.join(', ') }))}${ul(c.candidates.map((/** @type {any} */ x) => `<b>${esc(x.capability)}</b> <span class="ca-quiet">${esc(fill(W.call.match, { n: x.match }))}</span>${x.capability === c.capability ? ` ${icon(GL.check)}` : ''}<br><span>${esc(x.gives)}</span>${x.capability === c.capability ? '' : `<br><span class="ca-quiet">${esc(x.lacks)}</span>`}`), 'ca-cands')}`,
        more: [
          rel('reads', W.call.reads, () => ({ body: kv([[W.call.gives, c.gives ?? W.call.whole], [W.call.raisesWord, c.raises ? fill(W.call.raises, { path: c.raises.path, unless: c.raises.unless.join(', ') }) : W.call.never]]), more: [] })),
          rel('part', W.call.part, () => ({ body: circuitSvg(ctx, P, last, { sel: `operation:${c.step}` }), more: [] })),
          rel('answer', fill(W.call.answer, { example: ex.label }), () => ({ body: codeOf(ctx.D, run.answers[c.step] ?? null), more: [] })),
        ],
      };
    }
    case 'sej': {
      const r = revOf(P, n), x = r.sej[o.step], ex = exampleOf(P, P.run), run = P.built.revisions[n].runs[ex.id];
      const before = o.base ? revOf(P, o.base).sej[o.step] : null;
      // A later revision is what changed, at its pointers, previewed on every example: circuit maintenance's shared strip, from the sources the bundle keeps.
      return {
        body: before
          ? `${p(r.note)}${stripHtml(ctx.D, [sejChangeOf(ctx.D, ctx.D.sej.programs[P.id][o.base], ctx.D.sej.programs[P.id][n])])}`
          : `${p(r.note)}${besideView(ctx, P, o.step, n)}${previewView(ctx, P, o.step, n)}`,
        more: [
          ...(before ? [rel('beside', fill(W.sej.besideWord, { n }), () => ({ body: besideView(ctx, P, o.step, n), more: [] }))] : []),
          rel('whole', fill(W.sej.whole, { n }), () => ({ body: codeOf(ctx.D, x), more: [] })),
          rel('worked', fill(W.sej.worked, { example: ex.label }), () => ({ body: codeOf(ctx.D, run.values[o.step] ?? null), more: [] })),
        ],
      };
    }
    case 'built': {
      const R = P.built.revisions[n];
      return {
        body: `${circuitSvg(ctx, P, n)}${kv([[W.built.fields, R.circuit.given.fields.map((/** @type {any} */ x) => x.name).join(', ')], [W.built.steps, R.circuit.operations.map((/** @type {any} */ x) => x.name).join(' → ')], [W.built.providers, (R.circuit.providers ?? []).map((/** @type {any} */ x) => x.id).join(', ') || '—'], [W.built.models, R.roles.map((/** @type {any} */ x) => `${x.id} · ${x.selection}`).join(', ') || '—'], [W.built.outcomes, R.circuit.then.variants.map((/** @type {any} */ x) => x.id).join(', ')]])}${findingsHtml(ctx, sourceAtRev(ctx, P, n), fixturesOf(ctx, P, n))}`,
        more: [
          rel('spec', ctx.D.cm.panels.feature.title, () => ({ body: specView(ctx, sourceAtRev(ctx, P, n), fixturesOf(ctx, P, n)), more: [] })),
          rel('edits', fill(W.built.edits, { n: f.edits }), () => ({ body: ul(P.built.layout.filter((/** @type {any} */ g) => g.edits).map((/** @type {any} */ g) => esc(fill(W.built.edit, { where: g.where, n: g.edits })))), more: [] })),
          rel('request', W.built.request, () => ({ body: codeOf(ctx.D, P.built.request), more: [] })),
          rel('result', W.built.result, () => ({ body: codeOf(ctx.D, P.built.result), more: [] })),
        ],
      };
    }
    case 'parity': {
      if (o.example) return exampleNode(ctx, P, n, exampleOf(P, o.example));
      return {
        body: `${p(fill(W.parity.against, { runtime: P.observed?.runtime ?? '', n }))}${parityTable(ctx, P, n)}`,
        more: [rel('fixtures', ctx.D.cm.panels.fixture.title, () => ({ body: fixturesHtml(ctx, fixturesOf(ctx, P, n)), more: [] }))].concat(P.examples.map((/** @type {any} */ x) => rel(x.id, fill(P.built.revisions[n].runs[x.id].parity.same ? W.parity.sameWord : W.parity.differsWord, { label: x.label }), () => exampleNode(ctx, P, n, x)))),
      };
    }
    case 'live': {
      const ex = exampleOf(P, o.example ?? P.run), { run } = runOf(P, n, ex.id), L = W.live;
      if (o.step) {
        const op = P.built.revisions[n].circuit.operations.find((/** @type {any} */ x) => x.name === o.step);
        const sent = op?.request ? run.values[op.request] ?? null : null;
        return {
          body: `${kv([[L.step, o.step], ...(f.provider ? /** @type {[string, string][]} */ ([[L.provider, f.provider]]) : [])])}${codeOf(ctx.D, f.answer ?? f.value)}`,
          more: [...(sent != null ? [rel('request', L.request, () => ({ body: codeOf(ctx.D, sent), more: [] }))] : []), rel('part', L.part, () => ({ body: circuitSvg(ctx, P, n, { sel: `operation:${o.step}` }), more: [] }))],
        };
      }
      const at = liveAt(ctx, P, n, ex.id), id = `sim-${P.digest.slice(7, 15)}-r${n}-${ex.id}`, of = P.built.revisions[n].circuit.operations.length;
      const observed = at.ended ? fill(ctx.D.cm.surface.circuit.observed, { id: run.outcome?.id ?? '', n: run.steps.length, of }) : fill(L.observing, { id, n: at.done, of });
      return {
        body: `${kv([[L.run, id], [L.input, { html: inlineOf(ctx.D, ex.given) }], [L.revision, `r${n}`], [L.state, at.ended ? run.outcome?.id ?? '' : at.current ? fill(L.at, { step: at.current }) : at.said ? L.returning : L.running]])}${circuitSvg(ctx, P, n, { lights: at.lights, observed })}${at.ended ? resultCard(ctx, P, run, ex) : ''}`,
        more: at.ended
          ? [rel('result', L.result, () => ({ body: codeOf(ctx.D, run.result), more: [] })), rel('code', fill(L.code, { runtime: P.observed?.runtime ?? '' }), () => exampleNode(ctx, P, n, ex))]
          : [],
      };
    }
    default: return null;
  }
}
