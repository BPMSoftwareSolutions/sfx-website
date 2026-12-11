// @ts-check
/**
 * Authoring a capability behind a command, on the screens. The editor opens from a need whose command calls a capability the catalogue does
 * not declare yet, and stands on five tabs the person goes through in order: its contract (its id typed, its given fields each with their
 * schema, its outcomes), its steps (each provider bound, every request and value in SEJ, previewed on a fixture with the outcome its SEJ
 * selects), its fixtures, its checks (everything held before anything is staged), and the binding of the command (its circuit before and
 * after, at the pointer that changed). Stage puts the declaration and the pin in the change set; publishing and activating serve them; the
 * command is then run on its fixture again, and a run block shows each step as the kernels' evaluator works it out. Every word is
 * surface.json's, every declaration is the consumer's data, and the engine here names none of them.
 */
import { esc, cut } from '../../circuit-maintenance/js/draw.js';
import { apply } from '../../circuit-maintenance/js/model.js';
import { btn, icon, input } from '../../circuit-maintenance/js/lens.js';
import { codeOf, inlineOf } from '../../coding-agent/js/syntax.js';
import { drawCircuit } from '../../circuit-maintenance/js/draw.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { picHtml } from './art.js';
import { commandOf, edit, short } from './model.js';
import { programOfCircuit, sejOf, trialOfCircuit } from './sej-view.js';
import { fill } from './sql.js';
import { bindingsOf, docOf, providedTo, writtenOf, canonical, writingsOf, bindEdits, declBehind, checksOf, commandRun, declOf, declStatus, digestOf, fixtureRun, pinnedOf, pointersOf, programOf, providersOf } from './declare.js';

/** The tabs of the editor, in the order the person goes through them (data/flow.json). @param {any} D @returns {string[]} */
export const tabsOf = (D) => D.flow.tabs.map((/** @type {any} */ t) => t.id);

/** The editor open on a declaration. @param {any} T @param {string} id @param {any} D */
export const openDeclare = (T, id, D) => ({ ...T, view: 'consumer', panel: null, editor: { id: 'declare', declare: id, tab: tabsOf(D)[0], seen: [tabsOf(D)[0]], fx: 0, wrote: 0 }, form: { cap: '' } });

/**
 * The commands of declaring: open the editor (declare), go to a tab (declTab), resolve what is typed or pasted (declResolve), pick the fixture
 * previewed (declFx), and run the command on its fixture (run). Returns null for any other command. @param {any} T @param {any} c @param {any} D
 */
export function declareStep(T, c, D) {
  const F = D.flow, seen = (/** @type {string} */ t) => [...new Set([...T.editor.seen, t])];
  if (c.declare) return openDeclare(T, c.declare, D);
  if (c.run) return { ...T, view: 'consumer', ran: { id: c.run, n: (T.ran?.n ?? 0) + 1 } };
  if (c.declTab && T.editor?.declare && tabsOf(D).includes(c.declTab)) return { ...T, editor: { ...T.editor, tab: c.declTab, seen: seen(c.declTab) } };
  if (c.declResolve && T.editor?.declare) {
    // Resolve: what is typed or pasted is read as JSON and must be the next expression this capability is written with; it then lands on the circuit.
    const dec = declOf(D, T.editor.declare), next = dec ? writingsOf(F, dec)[T.editor.wrote] : null;
    let said = 'json', got = null;
    try { got = JSON.parse(String(T.form[F.expression.field] ?? '')); said = 'other'; } catch { /* not JSON */ }
    if (!next) said = 'done';
    else if (got !== null && canonical(got) === canonical(writtenOf(F, next))) return { ...T, editor: { ...T.editor, tab: 'write', seen: seen('write'), wrote: T.editor.wrote + 1, said: null }, form: { ...T.form, [F.expression.field]: '' } };
    return { ...T, editor: { ...T.editor, said } };
  }
  if (c.declFx != null && T.editor?.declare) return { ...T, editor: { ...T.editor, fx: c.declFx } };
  return null;
}

/** Whether Stage may be pressed: every requirement data/flow.json `stage` names holds. @param {any} S @param {any} D */
export function stageable(S, D) {
  const dec = declOf(D, S.editor.declare);
  if (!dec) return false;
  /** @type {Record<string, () => boolean>} */
  const holds = {
    written: () => S.editor.wrote >= writingsOf(D.flow, dec).length,
    'providers-staged': () => providedTo(D, dec).every((p) => declStatus(S, p.dec.id) !== 'open'),
    'checks-hold': () => checksOf(D, dec, String(S.form.cap ?? '').trim()).every((c) => c.ok),
  };
  return D.flow.stage.every((/** @type {string} */ r) => (r.startsWith('seen:') ? S.editor.seen.includes(r.slice(5)) : holds[r]()));
}

/** Stage what the editor wrote: the declaration, and the command's circuit pinned to it by digest. @param {any} T the state after the command's bookkeeping @param {any} D @param {any} S the state before it @param {string} need the need it serves */
export function declareCommit(T, D, S, need) {
  const dec = declOf(D, S.editor.declare);
  if (!dec || !stageable(S, D)) return T;
  const next = edit(T, bindEdits(S, D, dec), D);
  const W = D.surface.consumer.declare;
  return { ...next, E: { ...next.E, declared: [...(next.E.declared ?? []), dec.id] }, decl: [...S.decl, dec.id], editor: null, form: {}, sel: `need:${need}`, toast: fill(W.toast, { id: dec.id, digest: short(digestOf(dec)), staged: next.changes.length + next.found.length + S.decl.length + 1 }) };
}

// ------------------------------------------------------------------ the editor

/** A line of chips naming the provider each step binds. @param {any} D @param {any} W @param {any} dec */
function providersTile(D, W, dec) {
  const rows = providersOf(D, dec).map((p) => `<li class="${p.known ? 'ok' : 'no'}">${icon(p.known ? 'check-circle' : 'alert')}<b>${esc(p.step)}</b><span>${esc(W.provider[p.kind])}</span><code>${esc(p.id)}</code>${p.digest ? `<small>${esc(short(p.digest))}</small>` : ''}</li>`).join('');
  return `<div class="fld"><span>${esc(W.providers)}</span><ul class="cn-proves">${rows}</ul></div>`;
}

/**
 * What each panel of a tab draws, by the name data/flow.json gives it. A panel reads the state and the declaration and draws what it is
 * called for; which panels a tab has, and in what order, is the flow's.
 * @type {Record<string, (x: { S: any, D: any, W: any, ed: any, dec: any, d: any, checks: any[], k: number, all: any[], f: any, last: any }) => string | string[]>}
 */
const PANELS = {
  'note-contract': ({ W }) => `<p class="ed-note">${esc(W.contract.note)}</p>`,
  'field-id': ({ S, W }) => input(S, 'cap', W.contract.id, { mono: true, hint: W.contract.idHint }),
  intent: ({ W, d }) => `<div class="fld"><span>${esc(W.contract.intent)}</span><p class="ed-note">${esc(d.intent)}</p></div>`,
  given: ({ D, W, d }) => `<div class="fld"><span>${esc(fill(W.contract.given, { contract: d.given.contract }))}</span><ul class="cn-proves">${d.given.fields.map((/** @type {any} */ f) => `<li>${icon('braces')}<b>${esc(f.name)}</b><span>${esc(f.type)} · ${esc(f.required ? W.contract.required : W.contract.optional)}</span>${inlineOf(D, f.schema)}</li>`).join('')}</ul></div>`,
  then: ({ D, W, d }) => `<div class="fld"><span>${esc(fill(W.contract.then, { contract: d.then.contract }))}</span><ul class="cn-proves">${d.then.variants.map((/** @type {any} */ v) => `<li>${icon(D.engine.kinds.outcomes[v.classification])}<b>${esc(v.id)}</b><span>${esc(v.about)}</span></li>`).join('')}</ul></div>`,
  circuit: ({ D, W, dec, k }) => circuitPanel(D, W, dec, k),
  'note-write': ({ W }) => `<p class="ed-note">${esc(W.write.note)}</p>`,
  providers: ({ D, W, dec }) => providersTile(D, W, dec),
  'field-expression': ({ S, D, W, k, all }) => input(S, D.flow.expression.field, k >= all.length ? W.write.done : W.write.field, { area: true, lang: D.flow.expression.language, D, rows: D.flow.expression.rows, hint: W.write.hint }),
  resolve: ({ W, k, all }) => `<div class="fld">${btn('decl:resolve', { declResolve: true }, `${icon('braces')}<span>${esc(W.write.resolve)}</span>`, 'act primary', k >= all.length)}</div>`,
  said: ({ W, ed }) => (ed.said ? `<p class="ed-note">${icon('alert')}${esc(W.write.said[ed.said])}</p>` : ''),
  resolved: ({ W, last, k }) => (last ? `<p class="ed-note" data-resolved="${k}">${icon('check-circle')}${esc(last.step ? fill(last.step.kind === 'invocation' ? W.write.request : W.write.value, { name: last.step.name, provider: last.step.provider?.id ?? '' }) : fill(W.write.selection, { id: last.outcome.id }))}</p>` : ''),
  languages: ({ D, W, k, f }) => (k ? languageRow(D, W, [f.input, f.answers]) : ''),
  'fixture-pick': ({ W, ed, dec, k }) => (k ? `<div class="fld"><span>${esc(W.write.previewOn)}</span><div class="opts">${dec.fixtures.map((/** @type {any} */ x, /** @type {number} */ n) => btn(`decl:fx:${n}`, { declFx: n }, `<span>${esc(fill(W.write.fixture, { n: n + 1, outcome: x.outcome }))}</span>`, `opt${ed.fx === n ? ' on' : ''}`)).join('')}</div></div>` : ''),
  preview: ({ D, W, dec, k, f }) => (k ? sejOf(D, { program: programOf(D.flow, dec, k), input: f.input, answers: f.answers, handed: 'author', title: fill(W.write.sej, { id: dec.id }) }) : ''),
  fixtures: ({ D, W, dec }) => `<p class="ed-note">${esc(W.fixtures.note)}</p><ol class="cn-fixtures">${dec.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => {
    const r = fixtureRun(dec, i);
    return `<li>${languageRow(D, W, [f.input, f.answers])}<span class="cn-from">${icon('external')}<span>${esc(fill(W.fixtures.from, { at: f.from }))}</span></span><div class="fld"><span>${esc(W.fixtures.input)}</span>${inlineOf(D, f.input)}</div>${Object.entries(f.answers).map(([k, v]) => `<div class="fld"><span>${esc(fill(W.fixtures.answer, { step: k }))}</span>${inlineOf(D, v)}</div>`).join('')}<b class="cn-out">${icon(r.ok ? 'check-circle' : 'alert')}<span>${esc(fill(r.ok ? W.fixtures.ends : W.fixtures.differs, { outcome: f.outcome, got: r.selected ?? '' }))}</span></b></li>`;
  }).join('')}</ol>`,
  checks: ({ W, checks }) => `<p class="ed-note">${esc(W.checks.note)}</p><ul class="cn-proves">${checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}">${icon(c.ok ? 'check-circle' : 'alert', c.ok ? 'tone-ok' : 'tone-warn')}<span>${esc(fill(W.checks[c.id][c.ok ? 'ok' : 'no'], c.found))}</span></li>`).join('')}</ul>`,
  'note-bind': ({ W, dec }) => `<p class="ed-note">${esc(dec.bind ? fill(W.bind.note, { command: dec.command, id: dec.id }) : fill(W.bind.noteProvider, { id: dec.id, by: dec.providerOf.declaration, step: dec.providerOf.step }))}</p>`,
  digest: ({ D, W, dec }) => `<div class="fld"><span>${esc(W.bind.digest)}</span>${inlineOf(D, digestOf(dec))}</div>`,
  fractal: ({ S, D, W, dec }) => {
    const fr = bindingsOf(S, D, dec);
    return [...(fr.length ? [] : [`<div class="fld ac-fractal" data-fractal="ready"><span>${icon('connect')}${esc(fill(W.bind.fractal.ready, { id: dec.id, by: dec.providerOf?.declaration ?? '', step: dec.providerOf?.step ?? '' }))}</span><div class="ac-pair"><figure>${engineSvg(D, docOf(D.flow, dec))}</figure></div></div>`]), ...fr.map((x) => fractalOf(D, W, x))];
  },
  pointers: ({ S, D, W, dec }) => {
    if (!dec.bind) return '';
    const before = S.E.circuits[dec.command], after = pinnedOf(S, D, dec, apply), moved = pointersOf(before, after), added = bindEdits(S, D, dec).some((e) => e.kind === 'command');
    return `<div class="fld sej-edit"><span>${icon('pencil')}${esc(fill(W.bind.pointers, { command: dec.command }))}</span><ul>${moved.map((m) => `<li><code class="sej-at">${esc(m.at)}</code><span class="sej-was"><i>${esc(D.surface.editors.sej.before)}</i><s>${inlineOf(D, m.was)}</s></span><span class="sej-now"><i>${esc(D.surface.editors.sej.after)}</i>${inlineOf(D, m.now)}</span></li>`).join('')}</ul></div>${added ? `<p class="ed-note">${icon('info')}${esc(fill(W.bind.fixture, { command: dec.command, outcome: dec.run.outcome }))}</p>` : ''}`;
  },
  'bind-sej': ({ S, D, W, dec }) => {
    if (!dec.bind) return '';
    const before = S.E.circuits[dec.command], after = pinnedOf(S, D, dec, apply);
    return sejOf(D, { program: programOfCircuit(after), was: programOfCircuit(before), input: dec.run.input, answers: commandRun(D, after, dec, true).answers, handed: 'bind', title: fill(W.bind.sej, { command: dec.command }) });
  },
};

/** The editor open on a declaration: the tabs and, for the open one, the panels data/flow.json gives it. @param {any} S @param {any} D */
export function declareEditorOf(S, D) {
  const W = D.surface.consumer.declare, ed = S.editor, dec = declOf(D, ed.declare), F = D.flow;
  const all = writingsOf(F, dec), k = Math.min(ed.wrote, all.length);
  const x = { S, D, W, ed, dec, d: dec.declaration, checks: checksOf(D, dec, String(S.form.cap ?? '').trim()), k, all, f: dec.fixtures[ed.fx] ?? dec.fixtures[0], last: all[k - 1] };
  const tabs = `<div class="opts" role="tablist">${tabsOf(D).map((t) => btn(`decl:tab:${t}`, { declTab: t }, `${icon(W.tabs[t].glyph)}<span>${esc(W.tabs[t].word)}</span>`, `opt${ed.tab === t ? ' on' : ''}`)).join('')}</div>`;
  const body = F.tabs.find((/** @type {any} */ t) => t.id === ed.tab).panels.flatMap((/** @type {string} */ p) => PANELS[p](x));
  const off = !stageable(S, D);
  const foot = `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${btn('ok', { commit: true }, `${icon('check')}<span>${esc(W.ok)}</span>`, 'act primary', off)}</div>`;
  return `<div class="editor" data-editor="declare"><h3>${icon('compose')}${esc(fill(W.title, { id: dec.id, command: dec.command }))}</h3>${tabs}${body.join('')}${off ? `<p class="ed-note">${icon('info')}${esc(W.wait)}</p>` : ''}${foot}</div>`;
}

// ------------------------------------------------------------------ the run

/** The command run on its fixture, each step as the kernels' evaluator works it out. @param {any} S @param {any} D @param {any} dec */
export function runBlockOf(S, D, dec) {
  const W = D.surface.consumer.declare.run, served = declStatus(S, dec.id) === 'served';
  const R = commandRun(D, S.E.circuits[dec.command], dec, served);
  const say = R.holds ? fill(W.holds, { step: R.at, id: dec.id, code: R.code }) : fill(W.ends, { outcome: R.selected ?? '', command: dec.command });
  return `<div class="ac-run" data-run="${esc(dec.command)}" data-held="${R.holds}"><p class="ac-run-h">${icon(R.holds ? 'alert' : 'check-circle')}<b>${esc(fill(W.title, { command: dec.command }))}</b><span>${esc(say)}</span></p>${sejOf(D, { program: R.program, input: dec.run.input, answers: R.answers, handed: 'run', title: fill(W.sej, { command: dec.command }) })}<p class="ed-note">${icon('info')}${esc(cut(W.simulated, 300, 10))}</p></div>`;
}


// ------------------------------------------------------------------ a component of a circuit, opened

/**
 * The SEJ of the circuit component the person clicked (a step, with the steps before it that its preview needs, or an outcome, with its
 * selection), in colour, worked out on the command's fixture the way the kernels evaluate it.
 * @param {any} S @param {any} D @param {string} kind @param {string | null} key
 */
export function componentSejOf(S, D, kind, key) {
  const c = S.E.circuits[S.cap], dec = declBehind(D, S.cap), P = programOfCircuit(c), W = D.surface.consumer.declare.component;
  const trial = trialOfCircuit(D, c);
  const R = dec ? commandRun(D, c, dec, declStatus(S, dec.id) === 'served') : null;
  const input = dec ? dec.run.input : commandOf(S.E, S.cap)?.fixtures[0]?.input ?? trial?.input ?? {};
  const answers = R ? R.answers : trial?.answers ?? {};
  const at = P.steps.findIndex((s) => s.name === key);
  const program = kind === 'operation' ? { steps: P.steps.slice(0, at + 1), outcomes: [] } : { steps: P.steps, outcomes: P.outcomes.filter((o) => o.id === key) };
  return sejOf(D, { program, input, answers, handed: 'run', title: fill(W.title, { part: key ?? '', command: S.cap }) });
}

// ------------------------------------------------------------------ the circuit the expressions resolve into

/** The keys of the parts of a laid-out circuit. @param {any} D @param {any} doc */
export const partsOf = (D, doc) => layoutCircuit(doc, [], D.engine.look.layout, { edit: false }).parts.map((/** @type {any} */ p) => p.t);

/**
 * A circuit document drawn by the circuit engine, as every circuit is (inputs and fields, the event, each operation on its slot, the provider
 * bound there, each outcome), the parts in `lit` lit. Inert here: a part opens nothing from an editor.
 * @param {any} D @param {any} doc @param {Iterable<string>} [lit]
 */
export function engineSvg(D, doc, lit = []) {
  const lay = layoutCircuit(doc, [], D.engine.look.layout, { edit: false });
  const lights = new Map([...lit].map((t) => [t, D.flow.lit]));
  return drawCircuit(lay, { D: D.engine, c: doc, cap: doc.id, sel: null, related: new Set(), findings: new Map(), lights }).replace(/ data-cmd="[^"]*"/g, '').replace(/ role="button"/g, '').replace(/ tabindex="0"/g, '');
}

/** The circuit the first k expressions resolve into, drawn, the parts the last one created lit. @param {any} D @param {any} W @param {any} dec @param {number} k */
export function circuitPanel(D, W, dec, k) {
  const F = D.flow, now = docOf(F, dec, k), was = new Set(partsOf(D, docOf(F, dec, Math.max(0, k - 1)))), lit = k ? partsOf(D, now).filter((t) => !was.has(t)) : [];
  return `<div class="fld ac-circuit" data-circuit-of="${esc(dec.id)}" data-written="${k}"><span>${esc(W.write.circuit)}</span>${k ? '' : `<p class="ed-note">${icon('info')}${esc(W.write.empty)}</p>`}${engineSvg(D, now, lit)}</div>`;
}

/** What a binding looks like drawn: the circuit before and after, the capability arrived in the slot of the call step through its port. @param {any} D @param {any} W any binding of bindingsOf */
function fractalOf(D, W, b) {
  const lit = [`operation:${b.step}`, `slot:${b.binding.slot}`, `provider:${b.binding.provider}`];
  return `<div class="fld ac-fractal" data-fractal="${esc(b.kind)}" data-step="${esc(b.step)}" data-provider="${esc(b.binding.provider)}" data-slot="${esc(b.binding.slot)}" data-platform="${esc(b.binding.platform)}" data-port="${esc(b.binding.port)}"><span>${icon('connect')}${esc(fill(W.bind.fractal[b.kind], { provider: b.provider, of: b.of, step: b.step }))}</span><p class="ed-note">${esc(fill(W.bind.arrives, b.binding))}</p><div class="ac-pair"><figure data-before>${engineSvg(D, b.before)}<figcaption>${esc(D.surface.editors.sej.before)}</figcaption></figure><figure data-after>${engineSvg(D, b.after, lit)}<figcaption>${esc(D.surface.editors.sej.after)}</figcaption></figure></div></div>`;
}

/** The languages a value names, each with its mark. @param {any} D @param {any} v @returns {string[]} */
export function languagesIn(D, v) {
  const L = D.scale.languages, out = new Set();
  /** @param {any} x */
  const walk = (x) => { if (typeof x === 'string') { for (const [k, g] of Object.entries(L)) { const w = String(/** @type {any} */ (g).word).replace(/\.js$/, ''); if (x.toLowerCase() === k || x.startsWith(`${w} `) || x === /** @type {any} */ (g).word) out.add(k); } } else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  walk(v);
  return [...out];
}

/** A row of language marks, each drawn with the language's own mark. @param {any} D @param {any} W @param {any} v */
export function languageRow(D, W, v) {
  const ks = languagesIn(D, v);
  return ks.length ? `<div class="fld"><span>${esc(W.languages)}</span><span class="cn-ks">${ks.map((k) => { const Lg = D.scale.languages[k]; return `<span class="cn-k" data-language="${esc(k)}" title="${esc(Lg.word)}">${picHtml(D, Lg.art, 'braces')}<b>${esc(Lg.word)}</b></span>`; }).join('')}</span></div>` : '';
}
