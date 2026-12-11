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
import { commandOf, edit, short } from './model.js';
import { programOfCircuit, sejOf, trialOfCircuit } from './sej-view.js';
import { fill } from './sql.js';
import { circuitOfDecl, writingsOf, bindEdits, declBehind, checksOf, commandRun, declOf, declStatus, digestOf, fixtureRun, pinnedOf, pointersOf, programOf, providersOf } from './declare.js';

/** The tabs of the editor, in the order the person goes through them. */
export const TABS = ['contract', 'write', 'fixtures', 'checks', 'bind'];

/** The editor open on a declaration. @param {any} T @param {string} id */
export const openDeclare = (T, id) => ({ ...T, view: 'consumer', panel: null, editor: { id: 'declare', declare: id, tab: TABS[0], seen: [TABS[0]], fx: 0, wrote: 0 }, form: { cap: '' } });

/**
 * The commands of declaring: open the editor (declare), go to a tab (declTab), pick the fixture previewed (declFx), and run the command on its
 * fixture (run). Returns null for any other command. @param {any} T @param {any} c
 */
export function declareStep(T, c) {
  if (c.declare) return openDeclare(T, c.declare);
  if (c.run) return { ...T, view: 'consumer', ran: { id: c.run, n: (T.ran?.n ?? 0) + 1 } };
  if (c.declTab && T.editor?.declare && TABS.includes(c.declTab)) return { ...T, editor: { ...T.editor, tab: c.declTab, seen: [...new Set([...T.editor.seen, c.declTab])] } };
  if (c.declWrite && T.editor?.declare) return { ...T, editor: { ...T.editor, tab: 'write', seen: [...new Set([...T.editor.seen, 'write'])], wrote: Math.min(T.editor.wrote + 1, 1e6) } };
  if (c.declFx != null && T.editor?.declare) return { ...T, editor: { ...T.editor, fx: c.declFx } };
  return null;
}

/** Whether Stage may be pressed: every check holds and the person has seen the checks and the binding. @param {any} S @param {any} D */
export function stageable(S, D) {
  const dec = declOf(D, S.editor.declare);
  return !!dec && S.editor.wrote >= writingsOf(dec).length && S.editor.seen.includes('checks') && S.editor.seen.includes('bind') && checksOf(D, dec, String(S.form.cap ?? '').trim()).every((c) => c.ok);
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

/** The editor open on a declaration. @param {any} S @param {any} D */
export function declareEditorOf(S, D) {
  const W = D.surface.consumer.declare, ed = S.editor, dec = declOf(D, ed.declare), d = dec.declaration;
  const typed = String(S.form.cap ?? '').trim(), checks = checksOf(D, dec, typed);
  const tabs = `<div class="opts" role="tablist">${TABS.map((t) => btn(`decl:tab:${t}`, { declTab: t }, `${icon(W.tabs[t].glyph)}<span>${esc(W.tabs[t].word)}</span>`, `opt${ed.tab === t ? ' on' : ''}`)).join('')}</div>`;
  /** @type {string[]} */
  const body = [];
  if (ed.tab === 'contract') {
    body.push(`<p class="ed-note">${esc(W.contract.note)}</p>`, input(S, 'cap', W.contract.id, { mono: true, hint: W.contract.idHint }));
    body.push(`<div class="fld"><span>${esc(W.contract.intent)}</span><p class="ed-note">${esc(d.intent)}</p></div>`);
    body.push(`<div class="fld"><span>${esc(fill(W.contract.given, { contract: d.given.contract }))}</span><ul class="cn-proves">${d.given.fields.map((/** @type {any} */ f) => `<li>${icon('braces')}<b>${esc(f.name)}</b><span>${esc(f.type)} · ${esc(f.required ? W.contract.required : W.contract.optional)}</span>${inlineOf(D, f.schema)}</li>`).join('')}</ul></div>`);
    body.push(`<div class="fld"><span>${esc(fill(W.contract.then, { contract: d.then.contract }))}</span><ul class="cn-proves">${d.then.variants.map((/** @type {any} */ v) => `<li>${icon(D.engine.kinds.outcomes[v.classification])}<b>${esc(v.id)}</b><span>${esc(v.about)}</span></li>`).join('')}</ul></div>`);
  } else if (ed.tab === 'write') {
    const all = writingsOf(dec), k = Math.min(ed.wrote, all.length), f = dec.fixtures[ed.fx] ?? dec.fixtures[0], last = all[k - 1];
    body.push(`<p class="ed-note">${esc(W.write.note)}</p>`, providersTile(D, W, dec));
    body.push(`<div class="fld"><span>${esc(W.write.button)}</span>${btn('decl:write', { declWrite: true }, `${icon('braces')}<span>${esc(k >= all.length ? W.write.done : W.write.button)}</span>`, 'act primary', k >= all.length)}</div>`);
    if (last) body.push(`<div class="fld"><span>${esc(W.write.just)}: ${esc(last.step ? fill(last.step.kind === 'invocation' ? W.write.request : W.write.value, { name: last.step.name, provider: last.step.provider?.id ?? '' }) : fill(W.write.selection, { id: last.outcome.id }))}</span>${codeOf(D, last.step ? last.step.expression : last.outcome.when)}</div>`);
    if (k) {
      body.push(`<div class="fld"><span>${esc(W.write.previewOn)}</span><div class="opts">${dec.fixtures.map((/** @type {any} */ x, /** @type {number} */ n) => btn(`decl:fx:${n}`, { declFx: n }, `<span>${esc(fill(W.write.fixture, { n: n + 1, outcome: x.outcome }))}</span>`, `opt${ed.fx === n ? ' on' : ''}`)).join('')}</div></div>`);
      body.push(sejOf(D, { program: programOf(dec, k), input: f.input, answers: f.answers, handed: 'author', title: fill(W.write.sej, { id: dec.id }) }));
    }
  } else if (ed.tab === 'fixtures') {
    body.push(`<p class="ed-note">${esc(W.fixtures.note)}</p><ol class="cn-fixtures">${dec.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => {
      const r = fixtureRun(dec, i);
      return `<li><span class="cn-from">${icon('external')}<span>${esc(fill(W.fixtures.from, { at: f.from }))}</span></span><div class="fld"><span>${esc(W.fixtures.input)}</span>${inlineOf(D, f.input)}</div>${Object.entries(f.answers).map(([k, v]) => `<div class="fld"><span>${esc(fill(W.fixtures.answer, { step: k }))}</span>${inlineOf(D, v)}</div>`).join('')}<b class="cn-out">${icon(r.ok ? 'check-circle' : 'alert')}<span>${esc(fill(r.ok ? W.fixtures.ends : W.fixtures.differs, { outcome: f.outcome, got: r.selected ?? '' }))}</span></b></li>`;
    }).join('')}</ol>`);
  } else if (ed.tab === 'checks') {
    body.push(`<p class="ed-note">${esc(W.checks.note)}</p><ul class="cn-proves">${checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}">${icon(c.ok ? 'check-circle' : 'alert', c.ok ? 'tone-ok' : 'tone-warn')}<span>${esc(fill(W.checks[c.id][c.ok ? 'ok' : 'no'], c.found))}</span></li>`).join('')}</ul>`);
  } else {
    const before = S.E.circuits[dec.command], after = pinnedOf(S, D, dec, apply), moved = pointersOf(before, after);
    const added = bindEdits(S, D, dec).some((e) => e.kind === 'command');
    body.push(`<p class="ed-note">${esc(fill(W.bind.note, { command: dec.command, id: dec.id }))}</p><div class="fld"><span>${esc(W.bind.digest)}</span>${inlineOf(D, digestOf(dec))}</div>`);
    body.push(`<div class="fld sej-edit"><span>${icon('pencil')}${esc(fill(W.bind.pointers, { command: dec.command }))}</span><ul>${moved.map((m) => `<li><code class="sej-at">${esc(m.at)}</code><span class="sej-was"><i>${esc(D.surface.editors.sej.before)}</i><s>${inlineOf(D, m.was)}</s></span><span class="sej-now"><i>${esc(D.surface.editors.sej.after)}</i>${inlineOf(D, m.now)}</span></li>`).join('')}</ul></div>`);
    if (added) body.push(`<p class="ed-note">${icon('info')}${esc(fill(W.bind.fixture, { command: dec.command, outcome: dec.run.outcome }))}</p>`);
    body.push(sejOf(D, { program: programOfCircuit(after), was: programOfCircuit(before), input: dec.run.input, answers: commandRun(D, after, dec, true).answers, handed: 'bind', title: fill(W.bind.sej, { command: dec.command }) }));
  }
  if (ed.tab === 'contract' || ed.tab === 'write') body.push(circuitPanel(D, W, dec, Math.min(ed.wrote, writingsOf(dec).length)));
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

// ------------------------------------------------------------------ the circuit the expressions draw

/** The circuit the first k expressions of a declaration create, drawn: the given fields, a step for each expression handed to a provider or worked out, a wire for each answer an expression reads, an outcome for each selection. @param {any} D @param {any} W @param {any} dec @param {number} k */
export function circuitPanel(D, W, dec, k) {
  const c = circuitOfDecl(dec, k), gv = dec.declaration.given.fields.map((/** @type {any} */ f) => f.name);
  /** @type {Map<string, number>} */
  const depth = new Map(gv.map((/** @type {string} */ n) => [`given:${n}`, 0]));
  const dOf = (/** @type {string} */ r) => depth.get(gv.includes(r) ? `given:${r}` : `operation:${r}`) ?? 0;
  for (const s of c.steps) depth.set(`operation:${s.name}`, 1 + Math.max(0, ...s.reads.map(dOf)));
  for (const o of c.outcomes) depth.set(`variant:${o.id}`, 1 + Math.max(0, ...o.reads.map(dOf)));
  const nodes = [...gv.map((/** @type {string} */ n) => ({ t: `given:${n}`, word: n, sub: '' })), ...c.steps.map((s) => ({ t: `operation:${s.name}`, word: s.name, sub: s.provider ?? '' })), ...c.outcomes.map((o) => ({ t: `variant:${o.id}`, word: o.id, sub: '' }))];
  /** @type {Map<number, number>} */
  const rows = new Map();
  const at = new Map(nodes.map((n) => { const d = depth.get(n.t) ?? 0, r = rows.get(d) ?? 0; rows.set(d, r + 1); return [n.t, { x: 16 + d * 200, y: 16 + r * 54 }]; }));
  const w = 168, h = 40, width = 32 + (Math.max(...depth.values(), 0) + 1) * 200, height = 32 + Math.max(...rows.values(), 1) * 54;
  const wires = c.wires.map((x) => { const a = /** @type {any} */ (at.get(x.from)), b = /** @type {any} */ (at.get(x.to)); const x1 = a.x + w, y1 = a.y + h / 2, x2 = b.x, y2 = b.y + h / 2; return `<path data-wire="${esc(x.from)}>${esc(x.to)}" d="M${x1} ${y1} C${x1 + 24} ${y1} ${x2 - 24} ${y2} ${x2} ${y2}" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".7"/>`; });
  const boxes = nodes.map((n) => { const p = /** @type {any} */ (at.get(n.t)); return `<g data-node="${esc(n.t)}"><rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="9" fill="none" stroke="currentColor" stroke-width="${n.t.startsWith('variant:') ? 2.5 : 1.5}" ${n.t.startsWith('given:') ? 'stroke-dasharray="4 3"' : ''}/><text x="${p.x + 10}" y="${p.y + (n.sub ? 17 : 25)}" fill="currentColor" font-size="13" font-weight="600">${esc(cut(n.word, 22, 13))}</text>${n.sub ? `<text x="${p.x + 10}" y="${p.y + 32}" fill="currentColor" font-size="10" opacity=".75">${esc(cut(n.sub, 30, 10))}</text>` : ''}</g>`; });
  return `<div class="fld" data-circuit-of="${esc(dec.id)}" data-written="${k}"><span>${esc(W.write.circuit)}</span>${k ? '' : `<p class="ed-note">${icon('info')}${esc(W.write.empty)}</p>`}<svg class="ac-cap" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(W.write.circuit)}">${wires.join('')}${boxes.join('')}</svg></div>`;
}
