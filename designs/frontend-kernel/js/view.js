// @ts-check
/**
 * The frontend kernel design's screens, pure: a state and the data (bundle.json) in, HTML out, in circuit maintenance's shell, lenses and
 * dock (styles/circuit.css), so sfx-platform takes them as they are. Three screens in the coding agent's place: Files (the owner's listing of
 * the console's files, by folder, each file's state and the mechanics its rules found), a file (its mechanics, detected by rule in
 * its syntax tree, a mechanic picked lighting every line it was found on with its rules beside them; its code in colour, its SEJ as the scene has
 * written it, the circuit the shared engine draws from that SEJ with the frontend kernel over every host provider, a part's SEJ and spec on
 * a click, the strip of the last step's change, its ports, and parity as the headless browser kept it) and Kernel (its loop, its host
 * providers and their contracts, how mechanics are detected, what code becomes, the operators it adds and its manifest). The dock is the coding
 * agent's: each turn's edits marked by who wrote each form, a rule, a plain read or the model.
 *
 * A scene that opens a project stands in the IDE (js/ide.js): its files, its circuits and its running UI, side by side.
 *
 *   initial(D, scene) · apply(D, S, target) · seek(D, scene, k) · targets(D, S) · shellHtml(D, S) · typeIn(D, S, target, text)
 *   sourcesAt(D, S) the sources the scene has written by its current beat (circuit maintenance's applySejEdits on the scene's edits)
 */
import { applySejEdits, circuitDocOfSej, fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { layoutCircuit } from '../../circuit-maintenance/js/layout.js';
import { namedLayout, captionOf } from './meaning.js';
import { drawCircuit } from '../../circuit-maintenance/js/draw.js';
import { stripOfSources, stripHtmlOf, revealOfDoc, fixtureHtmlOf, linkedRevealHtmlOf } from '../../circuit-maintenance/js/sej-strip.js';
import { specOfPart } from '../../circuit-maintenance/js/feature.js';
import { fill } from '../../circuit-maintenance/js/model.js';
import { icon } from '../../circuit-maintenance/js/lens.js';
import { paintOf } from '../../coding-agent/js/syntax.js';
import './operators.js';
import { catalogueApply, catalogueScreen, catalogueTargets, catalogueVia, catalogueSteps, fixtureBoard } from './catalogue.js';
import { ruled, tiesOfRun, stillOf } from './ties.js';
import { ideInitial, ideApply, ideBegin, ideType, ideTargets, ideVia, ideSteps, ideBar, ideScreen, ideDock } from './ide.js';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';
import { inspectInitial, inspectApply, inspectTargets, inspectVia, inspectScreen } from './inspect.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @param {any} v */
export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));
/** A size as a person reads it. @param {any} D @param {number} n */
const size = (D, n) => (n >= D.look.files.kb * D.look.files.kb ? `${(n / D.look.files.kb / D.look.files.kb).toFixed(2)} MB` : `${(n / D.look.files.kb).toFixed(1)} KB`);
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] */
export const btn = (t, inner, cls = '', label = '') => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${inner}</button>`;
/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] @param {string} [t] */
export const guide = (g, title, about = '', cls = '', t = '') => `<span class="chips fk-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/** A lens: the shared panel with its medal, title and line. @param {string} tone @param {string} g @param {string} title @param {string} line @param {string} body @param {string} [cls] */
export const lens = (tone, g, title, line, body, cls = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div></header>${body}</section>`;
/** A pane's head: its icon and title, what it holds in the guide's popup. @param {string} g @param {string} title @param {string} about @param {string} [extra] */
export const paneHead = (g, title, about, extra = '') => `<h3>${icon(g)}<span>${esc(title)}</span>${extra}${guide(GL.info, title, about, 'icon-only')}</h3>`;
/** Code in colour, by the app's one editor renderer. @param {any} D @param {string} lang @param {string} text */
export const paint = (D, lang, text) => paintOf(D, lang, text);

// ------------------------------------------------------------------ state

/** @param {any} D @param {string} id */
export function initial(D, id) {
  const sc = D.scenes[id];
  return { scene: id, at: 0, screen: sc.start.screen, folder: 'circuit', file: null, dock: false, asked: false, form: {}, member: null, source: null, sel: null, parity: null, diff: false, lives: [], fixture: null, approved: false, mech: null, doc: null, consumer: null, review: null, cmd: null, q: null, seen: [], line: null, det: null, followed: null, tie: null, selRead: false, checked: [], fx: {}, fxAt: null, play: null, fxRan: [], declared: [], ide: ideInitial(D, sc), insp: inspectInitial(D, sc) };
}
/** A scene that loads SEJ documents, not one that moves a file. @param {any} D @param {any} S */
const loading = (D, S) => !!D.scenes[S.scene].loads;
/** The SEJ document open. @param {any} D @param {any} S */
const docOf = (D, S) => D.sejFiles[S.doc] ?? null;
/** The SEJ document that stands for a file of the listing, in a scene that loads them. @param {any} D @param {any} S @param {string} file */
const docOfFile = (D, S, file) => (loading(D, S) ? Object.values(D.sejFiles).find((/** @type {any} */ d) => d.file === file) ?? null : null);
/** The module a scene moves. @param {any} D @param {any} S */
export const moduleOf = (D, S) => Object.values(D.modules).find((/** @type {any} */ m) => m.scene === S.scene);
/** @type {Map<string, any>} */
const memo = new Map();
/** The sources the scene has written by beat k. @param {any} D @param {string} scene @param {number} k */
function sourcesAtBeat(D, scene, k) {
  const key = `${scene}#${k}`;
  if (!memo.has(key)) memo.set(key, applySejEdits({}, beatsOf(D.scenes[scene]).slice(0, k).flatMap((/** @type {any} */ b) => b.sej ?? [])));
  return memo.get(key);
}
/** @param {any} D @param {any} S */
export const sourcesAt = (D, S) => sourcesAtBeat(D, S.scene, S.at);
/** The last beat at or before this one that wrote SEJ, and its index. @param {any} D @param {any} S */
function lastEdit(D, S) {
  const beats = beatsOf(D.scenes[S.scene]);
  for (let i = S.at - 1; i >= 0; i--) if (beats[i].sej?.length) return { beat: beats[i], i };
  return null;
}
/** The revision of the SEJ parity runs at this beat: the last one written by now. @param {any} D @param {any} S */
function revisionNow(D, S) {
  const m = moduleOf(D, S), beats = beatsOf(D.scenes[S.scene]);
  const done = new Set(beats.slice(0, S.at).map((/** @type {any} */ b) => b.id));
  return [...m.revisions].reverse().find((/** @type {any} */ r) => done.has(r.beat)) ?? null;
}
/** The parity kept for a revision. @param {any} D @param {any} S @param {number} n */
const parityOf = (D, S, n) => moduleOf(D, S).parity?.revisions.find((/** @type {any} */ r) => r.n === n) ?? null;
/** Parity holds on the SEJ as it stands. @param {any} D @param {any} S */
const holdsNow = (D, S) => { const r = revisionNow(D, S); return !!(r && S.parity === r.n && parityOf(D, S, r.n)?.holds); };
/** The state of a file in this scene. @param {any} D @param {any} S @param {string} id */
function stateOf(D, S, id) {
  if (docOfFile(D, S, id)) return 'document';
  const m = moduleOf(D, S);
  if (!m) return 'code';
  if (id === m.file) return S.approved ? 'replaced' : holdsNow(D, S) ? 'sej' : 'code';
  if (S.approved && m.imports.includes(id)) return 'staying';
  return 'code';
}

/** @param {any} D @param {any} s0 @param {string} t */
export function apply(D, s0, t) {
  // A run started on a board plays once, from the press that started it.
  const s = { ...s0, play: null };
  const [k, ...rest] = t.split(':'), id = rest.join(':');
  // The inspection of a conversion (js/inspect.js), where a scene inspects one.
  if (inspectApply(D, s, k, id, t)) return s;
  // A project in the IDE (js/ide.js), where one is open.
  if (ideApply(D, s, k, id, t)) return s;
  // The read-by-rule review, in the API catalogue's place (js/catalogue.js).
  if (catalogueApply(D, s, k, id)) return s;
  if (t === 'agent') s.dock = !s.dock;
  else if (t === 'ask:go') s.asked = true;
  else if (t === 'view:files') { s.screen = 'files'; s.sel = null; }
  else if (t === 'view:kernel') { s.screen = 'kernel'; s.sel = null; }
  else if (k === 'folder') { s.screen = 'files'; s.folder = id; }
  else if (k === 'file') { s.screen = 'file'; s.file = id; s.sel = null; }
  else if (k === 'doc') { s.screen = 'doc'; s.doc = id; s.source = null; s.sel = null; s.fixture = null; }
  else if (k === 'member') s.member = id;
  else if (k === 'source') { s.source = id; s.sel = null; }
  else if (k === 'part') s.sel = id;
  else if (t === 'close') s.sel = null;
  else if (t === 'parity:run') { s.parity = revisionNow(D, s)?.n ?? null; s.diff = false; s.lives = []; }
  else if (t === 'parity:diff') s.diff = true;
  else if (k === 'fixture') s.fixture = id;
  else if (k === 'mech') s.mech = id;
  else if (k === 'live') s.lives = [...s.lives, id];
  else if (t === 'approve:replace') s.approved = true;
  return s;
}
/** Words typed into a field, or into a project's source. @param {any} D @param {any} s @param {string} t @param {string} text @param {{ append?: boolean, typing?: boolean }} [o] put in after the line named; still being typed */
export const typeIn = (D, s, t, text, o = {}) => (s.ide && ideType(D, s, t, text, o)) || { ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } };
/** The state after the scene's first k beats, each beat's actions applied as it played them. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  const beats = beatsOf(D.scenes[id]);
  for (let i = 0; i < Math.min(k, beats.length); i++) {
    s = { ...s, at: i + 1 };
    // A source the beat writes is the one the SEJ pane shows next.
    const wrote = beats[i].sej?.at(-1)?.source;
    if (wrote) s.source = wrote;
    if (s.ide) s = ideBegin(D, s, beats[i]);
    for (const a of beats[i].do) {
      // A press (or a line typed into) not drawn where the scene stands goes its way first, as the player's cursor does (viaOf).
      const t = a.click ?? a.type;
      if (t) for (let n = 0, v; n < 6 && !targets(D, s).has(t) && (v = viaOf(D, s, t)); n++) s = apply(D, s, v);
      if (a.type) s = typeIn(D, s, a.type, a.text, a);
      else if (a.click) s = apply(D, s, a.click);
    }
  }
  return s;
}

/** Every target the screen draws now, as beats name them. @param {any} D @param {any} S */
export function targets(D, S) {
  const out = new Set(['agent', 'view:files', 'view:kernel']);
  const m = moduleOf(D, S);
  catalogueTargets(D, S, out);
  ideTargets(D, S, out);
  if (S.ide) return out;
  inspectTargets(D, S, out);
  if (S.screen === 'inspect') return out;
  if (S.screen === 'files') {
    for (const f of D.inventory.folders) out.add(`folder:${f.id}`);
    if (m) for (const x of Object.values(D.modules)) out.add(`file:${/** @type {any} */ (x).file}`);
    for (const f of D.inventory.files.filter((/** @type {any} */ x) => x.folder === S.folder)) { const d = docOfFile(D, S, f.id); if (d && !d.summary) out.add(`doc:${d.id}`); }
  }
  if (S.screen === 'doc') {
    const d = docOf(D, S), src = docSource(D, S);
    for (const id of d.order) out.add(`source:${id}`);
    for (const c of Object.keys(d.callers)) out.add(`caller:${c}`);
    for (const p of circuitOf(D, src).lay.parts) out.add(`part:${p.t}`);
    if (S.sel) out.add('close');
  }
  const bs = boardSource(D, S);
  if (bs) { const M = sourceBoard(D, S, bs); (M.runs ?? []).forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`fx:${bs.id}:${i}`)); for (const t of M.ties) if (t.reached) out.add(`tie:${t.id}`); }
  if (S.screen === 'file') {
    for (const x of m.members) out.add(`member:${x.name}`);
    for (const g of mechTiles(D, m)) out.add(`mech:${g.id}`);
    const src = sourcesAt(D, S);
    for (const id of Object.keys(src)) out.add(`source:${id}`);
    const cur = currentSource(D, S);
    if (cur) for (const p of circuitOf(D, cur).lay.parts) out.add(`part:${p.t}`);
    if (S.sel) out.add('close');
    if (revisionNow(D, S) && S.parity !== revisionNow(D, S).n) out.add('parity:run');
    if (S.parity && S.parity === revisionNow(D, S)?.n && !parityOf(D, S, S.parity)?.holds && !S.diff) out.add('parity:diff');
    if (holdsNow(D, S)) for (const c of m.live.controls) out.add(`live:${c.id}`);
  }
  if (S.screen === 'kernel') for (const h of D.kernel.hosts) out.add(`host:${h.id}`);
  if (S.dock) {
    if (!S.asked) { out.add('input:ask'); out.add('ask:go'); }
    for (const n of needsShown(D, S)) out.add(`need:${n.id}`);
    if (S.asked && holdsNow(D, S) && !S.approved) out.add('approve:replace');
  }
  return out;
}
/** The place a part is on, pressed first when the part isn't shown yet: the dock opened, the file opened, Files or Kernel. @param {any} D @param {any} S @param {string} t */
export function viaOf(D, S, t) {
  const k = t.split(':')[0];
  if (S.ide) return ideVia(D, S, t);
  const inspecting = inspectVia(D, S, t);
  if (inspecting) return inspecting;
  const review = catalogueVia(D, S, t);
  if (review) return review;
  if (!S.dock && /^(input:ask|ask:go|need|approve)(:|$)/.test(t)) return 'agent';
  if (loading(D, S) && /^(source|part|caller|fx|tie)$/.test(k) && S.screen !== 'doc') return `doc:${S.doc ?? D.scenes[S.scene].loads[0]}`;
  if (/^(member|source|part|parity|live|mech|fx|tie)$/.test(k) && S.screen !== 'file' && moduleOf(D, S)) return `file:${moduleOf(D, S).file}`;
  // A source's fixture runs on that source's board: its circuit is opened first.
  if (k === 'fx' && boardSource(D, S) && boardSource(D, S).id !== t.split(':')[1]) return `source:${t.split(':')[1]}`;
  if ((k === 'folder' || k === 'file' || k === 'doc') && S.screen !== 'files') return 'view:files';
  if (k === 'host' && S.screen !== 'kernel') return 'view:kernel';
  return null;
}
/** The needs a scene has reached by now. @param {any} D @param {any} S */
export const needsShown = (D, S) => {
  const done = new Set(beatsOf(D.scenes[S.scene]).slice(0, S.at).map((/** @type {any} */ b) => `${S.scene}#${b.id}`));
  return D.needs.filter((/** @type {any} */ n) => n.beats.some((/** @type {string} */ b) => done.has(b)));
};

// ------------------------------------------------------------------ fixtures, through the kernel

/** A fixture's given, each member an example composes by reference composed again from the module's examples. @param {any} m @param {any} f */
export function givenOf(m, f) {
  return Object.fromEntries(Object.entries(f.given).map(([k, v]) => {
    const x = /** @type {any} */ (v);
    if (!x || typeof x !== 'object' || x.$example === undefined) return [k, v];
    const ex = m.examples[x.$example];
    return [k, x.at === 'timeline' ? ex.timeline : ex.data?.[x.at] ?? null];
  }));
}
/** The sources as a fixture runs them: each with its host providers' contracts, the kernel's. @param {any} D @param {Record<string, any>} sources */
export const runnable = (D, sources) => Object.fromEntries(Object.entries(sources).map(([id, src]) => [id, { ...src, providers: [...new Set((src.steps ?? []).filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))].map((p) => ({ id: p, ...D.kernel.contracts[p] })) }]));
/** @type {Map<string, any[]>} */
const fxMemo = new Map();
/** Every fixture of the module run on the sources as they stand, with every host's answer mocked, resolved by the frontend kernel. @param {any} D @param {any} S */
export function fixtureRuns(D, S) {
  const m = moduleOf(D, S), key = `${m.id}#${S.at}`;
  if (!fxMemo.has(key)) {
    const world = runnable(D, sourcesAt(D, S));
    fxMemo.set(key, m.fixtures.map((/** @type {any} */ f) => ({ key: `${f.source}#${f.expect.outcome}`, f, run: world[f.source] ? fixtureRunOf(world[f.source], { label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect }, { world, kernels: D.cm.kernels, kernel: D.kernel.kernel.id }) : null })));
  }
  return /** @type {any[]} */ (fxMemo.get(key));
}

// ------------------------------------------------------------------ a source verified on its own circuit

/** The source a board stands on, on the screen open: a converted file's as the scene has written it, a loaded document's. @param {any} D @param {any} S */
export const boardSource = (D, S) => (S.screen === 'doc' ? docSource(D, S) : S.screen === 'file' ? currentSource(D, S) : null);
/** A source's fixtures that run here, through the kernel, every host's answer mocked: a module's on its sources by now, a document's. @param {any} D @param {any} S @param {any} src */
const fixturesOf = (D, S, src) => (S.screen === 'doc' ? docFixtures(D, docOf(D, S)) : fixtureRuns(D, S)).filter((/** @type {any} */ x) => x.f.source === src.id && x.run);
/** A parity step as each side drew it, short: what it drew and what it handed out. @param {any} s @param {'a' | 'b'} side */
const drawnBy = (s, side) => sha256(canonical({ drew: s.drew?.[side] ?? null, out: s.out?.[side] ?? null, faults: (s.faults ?? []).map((/** @type {any} */ x) => x[side] ?? x) })).slice(7, 15);
/**
 * What a source keeps that its ties read beside the run (data/ties.json): a document's pins beside what is worked out again, what was approved
 * beside what it holds, the schema's findings, the inputs its fixtures name by digest beside those retained, and parity's examples, the
 * original's step digests beside the writing's; a module's writing as it stands beside the one parity ran, and each example the file's
 * drawing beside the kernel's, once parity has run. A record a source doesn't keep is null, and a tie reading it waits.
 * @param {any} D @param {any} S @param {any} src @param {any[]} fx
 */
function recordsOf(D, S, src, fx) {
  const none = { pin: null, boundary: null, original: null, approval: null, findings: null, retained: null };
  if (S.screen === 'doc') {
    const d = docOf(D, S), c = d.checked[src.id], named = d.fixtures.filter((/** @type {any} */ f) => f.source === src.id).flatMap((/** @type {any} */ f) => JSON.stringify(f.given).match(/sha256:[0-9a-f]{64}/g) ?? []);
    const kept = new Set(d.retained.map((/** @type {any} */ r) => r.hash));
    return { ...none, pin: c.pin, boundary: c.boundary, written: c.written, original: c.original, approval: d.approval,
      findings: d.findings.filter((/** @type {any} */ x) => x.source === src.id || !d.order.includes(x.source)).map((/** @type {any} */ x) => `${x.at} ${x.says}`),
      retained: named.length ? { named: [...new Set(named)].map((h) => h.slice(7, 19)), kept: [...new Set(named)].filter((h) => kept.has(h)).map((h) => h.slice(7, 19)) } : null,
      parity: d.examples.map((/** @type {any} */ e) => ({ file: e.steps.map((/** @type {any} */ x) => String(x.original).slice(7, 15)), kernel: e.steps.map((/** @type {any} */ x) => String(x.generated).slice(7, 15)) })),
      runs: fx.length ? true : null };
  }
  const r = revisionNow(D, S), ran = S.parity ? parityOf(D, S, S.parity) : null;
  return { ...none, written: ran ? { now: r?.digest ?? null, ran: ran.digest } : null,
    parity: ran ? ran.examples.map((/** @type {any} */ e) => ({ file: e.steps.map((/** @type {any} */ x) => drawnBy(x, 'a')), kernel: e.steps.map((/** @type {any} */ x) => drawnBy(x, 'b')) })) : null,
    runs: fx.length ? true : null };
}
/** A loaded document's parity example, as its tie names it: the functions it ran, on what it ran them. @param {any} e @param {string} module */
const docExample = (e, module) => { const on = String(e.from ?? '').split(' ').at(-1) || module, ran = [...new Set((e.steps ?? []).map((/** @type {any} */ x) => x.action).filter(Boolean))]; return ran.length ? `${ran.join(', ')} on ${on}` : on; };
/** The labels of the parity examples a source's board ties, known before parity runs. @param {any} D @param {any} S */
const examplesOf = (D, S) => (S.screen === 'doc' ? docOf(D, S).examples.map((/** @type {any} */ e) => docExample(e, docOf(D, S).module)) : (parityOf(D, S, S.parity ?? revisionNow(D, S)?.n ?? 0) ?? moduleOf(D, S).parity?.revisions[0])?.examples.map((/** @type {any} */ e) => e.label) ?? []);
/** @type {Map<string, any>} */
const boards = new Map();
/**
 * A source's verification board, as the catalogue's boards are drawn (js/catalogue.js fixtureBoard): its circuit, its fixtures that run here,
 * each a press that runs it there through the kernel, and the ties the tie rules write for it, each read off the run of the fixture shown
 * (js/ties.js), its records' ties standing before any run. @param {any} D @param {any} S @param {any} src
 */
export function sourceBoard(D, S, src) {
  const fx = fixturesOf(D, S, src), records = recordsOf(D, S, src, fx), examples = examplesOf(D, S);
  const key = `${S.screen}|${src.id}|${S.doc ?? ''}|${S.at}|${S.parity ?? ''}`;
  if (!boards.has(key)) {
    const designated = (/** @type {string} */ p) => D.kernel.profiles[p]?.kernel ?? null;
    const rules = ruled(D.ties, src, { kernelOf: (p) => D.kernel.profiles[p]?.kernel ?? D.kernel.kernel.id, examples, records });
    const o = { designated, board: src.id };
    const runs = fx.map((/** @type {any} */ x) => ({ label: x.f.label ?? x.key, expect: x.f.expect.outcome, outcome: x.run.outcome, holds: x.run.holds, steps: src.steps.length, run: x.run, ok: (src.outcomes ?? []).find((/** @type {any} */ y) => y.id === x.f.expect.outcome)?.classification === 'success', ties: tiesOfRun(src, x.run, rules, records, o) }));
    const base = rules.map((/** @type {any} */ t, /** @type {number} */ i) => ({ id: t.id, word: t.word, group: t.group, say: t.say, n: i + 1, on: t.at, ends: [...new Set(t.at.map((/** @type {string} */ x) => `part:${x}`))] }));
    boards.set(key, { runs, base, still: stillOf(rules, records, o) });
  }
  const B = boards.get(key), { doc, lay } = circuitOf(D, src), n = S.fx?.[src.id] ?? null, r = n == null ? null : B.runs[n] ?? null, at = S.fxAt ?? Infinity;
  const ties = B.base.map((/** @type {any} */ t) => { const v = r?.ties[t.id] ?? B.still[t.id]; return v ? { ...t, ...v, source: r?.label ?? '', reached: v.reached && v.step <= at, off: !!r && !v.reached && v.step <= at } : { ...t, reached: false }; });
  return { q: src.id, W: D.surface.source, id: src.id, src, doc, lay, runs: B.runs, n: r ? n : null, r, run: r?.run ?? null, ties, open: true, kernel: D.kernel.kernel.id };
}
/** The steps a run on a board plays: the review's, or a source's. @param {any} D @param {any} S @param {string} q */
export const runSteps = (D, S, q) => (q === 'ide' ? ideSteps(D, S) : 0) || catalogueSteps(D, S, q) || (boardSource(D, S)?.id === q ? boardSource(D, S).steps.length : 0);
/**
 * The source verified on its circuit, as a board that fits the view: its fixtures above it, each run there; its proof, parity, calls and outcome
 * tied on its parts; the parity run and its first difference in the head, the difference standing beside the circuit when it is opened.
 * @param {any} D @param {any} S @param {any} src
 */
function verifyHtml(D, S, src) {
  const M = sourceBoard(D, S, src), W = D.surface.source, reached = M.ties.filter((/** @type {any} */ t) => t.reached);
  const tone = reached.some((/** @type {any} */ t) => !t.same) ? 'red' : reached.length && reached.length === M.ties.filter((/** @type {any} */ t) => !t.off).length ? 'green' : 'blue';
  // A difference is read off parity's run on the writing as it stands: once the file is written again, its written tie says the run is old.
  const m = S.screen === 'file' ? moduleOf(D, S) : null, rev = m && S.parity && S.parity === revisionNow(D, S)?.n ? parityOf(D, S, S.parity) : null;
  const acts = m ? `${runBtn(D, S)}${rev && !rev.holds && !S.diff ? btn('parity:diff', `${icon(GL.showDiff)}<span>${esc(D.surface.parity.showDiff)}</span>`, 'act') : ''}` : '';
  const beside = m && S.diff && rev && !rev.holds ? `<div class="fk-bp fk-diffpane" style="grid-area:diff">${diffHtml(D, S, m, rev)}</div>` : '';
  const idle = `<div class="rp-item fk-missing"><div class="tb-row">${icon(GL.runs)}<b>${esc(M.runs?.length ? fill(W.idle, { kernel: D.kernel.kernel.word }) : W.runsNone)}</b></div><small>${esc(M.runs?.length ? W.idleRun : W.idleNone)}</small></div>`;
  return fixtureBoard(D, S, { ...M, lay: namedLayout(D, src, M.lay) }, tone, GL.verified, acts, idle, beside, beside ? 'srcdiff' : 'src');
}

// ------------------------------------------------------------------ the circuit, from the SEJ

/** The source the SEJ pane shows: the one picked, else the one written last, else the first. @param {any} D @param {any} S */
function currentSource(D, S) {
  const src = sourcesAt(D, S);
  return src[S.source] ?? Object.values(src)[0] ?? null;
}
/** @type {Map<string, any>} */
const drawn = new Map();
/** A source's circuit as the shared engine draws it, its host providers named and run by the frontend kernel. @param {any} D @param {any} src */
export function circuitOf(D, src) {
  const key = JSON.stringify(src);
  if (drawn.has(key)) return drawn.get(key);
  const doc = circuitDocOfSej(src, { derives: D.cm.sej.derives, namespace: 'sidefx:frontend' });
  const hosts = Object.fromEntries(D.kernel.hosts.map((/** @type {any} */ h) => [h.id, h]));
  doc.providers = doc.providers.map((/** @type {any} */ p) => (hosts[p.id] ? { ...p, name: hosts[p.id].word, role: 'platform', declared: true } : p));
  const lay = layoutCircuit(doc, [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: D.kernel.kernel.id });
  const out = { doc, lay };
  drawn.set(key, out);
  return out;
}
/** @param {any} D @param {any} S @param {any} src */
function circuitHtml(D, S, src) {
  const { doc, lay } = circuitOf(D, src);
  const sel = S.sel && lay.parts.some((/** @type {any} */ x) => x.t === S.sel) ? S.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // Every part is a target that reveals its SEJ: its data-t is the part's, under part:.
  const svg = drawCircuit(namedLayout(D, src, lay), { D: D.cm, c: doc, cap: src.id, sel, related, lights: new Map(), lit: false }).replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  const W = D.meaning.words, reading = captionOf(D, src);
  return `<div class="fk-purpose" title="${esc(W.kept)}">${icon(W.glyph)}<div><b>${esc(reading ? W.inferred : W.unresolved)}</b> ${esc(reading?.purpose ?? W.unknown)}</div></div><div class="fk-svg" role="figure" aria-label="${esc(src.id)}">${svg}</div>`;
}
/** What a clicked part holds: its expression, the host it calls with its contract and the kernel over it, or the kernel itself. @param {any} D @param {any} S @param {any} src */
function revealHtml(D, S, src) {
  if (!S.sel) return '';
  const W = D.surface.file, { doc } = circuitOf(D, src), [kind, ...rest] = S.sel.split(':'), id = rest.join(':');
  const json = (/** @type {any} */ v) => `<pre class="sej-out">${paint(D, 'json', JSON.stringify(v, null, 2))}</pre>`;
  let body = '';
  const host = D.kernel.hosts.find((/** @type {any} */ h) => h.id === id);
  if (kind === 'provider' && host) {
    const steps = (src.steps ?? []).filter((/** @type {any} */ s) => s.provider === id);
    body = `<p class="ed-note">${icon(host.glyph)}<span><b>${esc(host.word)}</b> ${esc(host.says)}</span></p>`
      + steps.map((/** @type {any} */ s) => `<h4>${icon(GL.braces)}<span>${esc(captionOf(D, src)?.labels[s.name] ?? D.meaning.words.unresolved)}</span><small>${esc(s.name)}</small></h4>${s.when ? `<p class="fk-q">when</p>${json(s.when)}` : ''}${json(s.expression)}`).join('')
      + `<h4>${icon(GL.request)}<span>${esc(D.surface.kernel.request)}</span></h4>${json(host.request)}<h4>${icon(GL.contract)}<span>${esc(D.surface.kernel.answer)}</span></h4>${json(host.answer)}`
      + kernelNote(D, id);
  } else if (kind === 'kernel') {
    body = `<p class="ed-note">${icon(D.kernel.kernel.glyph)}<span><b>${esc(D.kernel.kernel.word)}</b> ${esc(D.kernel.kernel.runtime)}</span></p>${json({ kernel: D.kernel.kernel, profiles: Object.fromEntries((src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => [s.provider, D.kernel.profiles[s.provider]])) })}`;
  } else {
    const r = revealOfDoc(doc, S.sel);
    const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === id);
    const outcome = (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === id);
    body = r?.expression ? json(r.expression) : step ? json(step.expression ?? { runs: step.runs }) : outcome ? json(outcome.when) : json(src.given ?? []);
  }
  if (S.screen === 'doc') body += creditHtml(D, creditOf(docOf(D, S), src, S.sel)) + (src.feature ? '' : `<p class="ed-note">${icon(GL.noSpec)}<span>${esc(D.surface.sejFile.noSpec)}</span></p>`);
  const spec = kind === 'kernel' ? null : specOfPart(src.feature ?? null, S.sel);
  const label = kind === 'operation' && captionOf(D, src)?.labels[id.replace(/-request$/, '')];
  if (label) body = `<p class="fk-purpose">${icon(D.meaning.words.glyph)}<b>${esc(label)}</b></p>` + body;
  const linked = linkedRevealHtmlOf(spec, `<div class="fk-sejof">${body}</div>`, { D: D.cm, W: D.cm.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon });
  return `<aside class="fk-reveal">${lens('blue', GL.reveal, W.reveal, `${src.id} · ${S.sel}`, `<span class="opts">${btn('close', `${icon(GL.close)}<span>${esc(W.close)}</span>`, 'act')}</span>${linked}`)}</aside>`;
}
/** The kernel that resolves a host provider, by its profile. @param {any} D @param {string} id */
const kernelNote = (D, id) => { const p = D.kernel.profiles[id]; return p ? `<p class="rp-proof">${icon(GL.kernelSays)}<span>${esc(fill(D.surface.dock.kernelSays, { kernel: D.kernel.kernel.word }))} · ${esc(p.profile)} · ${esc(p.entry)} · ${esc(p.digest.slice(0, 19))}…</span></p>` : ''; };

// ------------------------------------------------------------------ mechanics, detected by rule

/** A mechanic or an effect as the screens draw it: its word, glyph and what it becomes, the effect's from the kernel's shapes. @param {any} D @param {string} id */
export function mechOf(D, id) {
  const g = D.mechanics.mechanics.find((/** @type {any} */ x) => x.id === id);
  if (g) return { id, family: 'mechanic', word: g.word, glyph: g.glyph, says: g.says, becomes: g.becomes, rules: g.rules };
  const e = D.mechanics.effects.find((/** @type {any} */ x) => x.id === id), sh = D.kernel.shapes.find((/** @type {any} */ x) => x.effect === id);
  return e ? { id, family: 'effect', word: id, glyph: sh?.glyph ?? GL.info, says: sh?.becomes ?? '', becomes: sh?.becomes ?? '', rules: e.rules } : null;
}
/** Every mechanic, found here or not, then each effect found here. @param {any} D @param {any} m */
const mechTiles = (D, m) => [...D.mechanics.mechanics.map((/** @type {any} */ g) => g.id), ...D.mechanics.effects.map((/** @type {any} */ e) => e.id).filter((/** @type {string} */ id) => m.reading.found.some((/** @type {any} */ f) => f.of === id))].map((id) => mechOf(D, id));
/** Marks for what a reading found, as guides: each mechanic and effect, its count in the popup. @param {any} D @param {Record<string, number>} counts */
const markGuides = (D, counts) => [...D.mechanics.mechanics.map((/** @type {any} */ g) => g.id), ...D.mechanics.effects.map((/** @type {any} */ e) => e.id)].filter((id) => counts[id]).map((id) => { const g = mechOf(D, id); return guide(g.glyph, g.word, `${fill(D.surface.mechanics.foundN, { n: counts[id] })} · ${g.says}`, 'icon-only'); }).join('');
/** What the rules found in a file, by mechanic and effect. @param {any[]} found */
const countsOf = (found) => found.reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ x) => ({ ...a, [x.of]: (a[x.of] ?? 0) + 1 }), {});
/** Who wrote a module's forms, over every edit the scene has made by now. @param {any} D @param {any} S */
function tallyOf(D, S) {
  const m = moduleOf(D, S), t = { rule: 0, read: 0, model: 0 };
  for (const b of beatsOf(D.scenes[S.scene]).slice(0, S.at)) for (const e of m.authored[b.id] ?? []) for (const f of e.forms) t[/** @type {'rule' | 'read' | 'model'} */ (f.by)]++;
  return t;
}
/** The lens over the file: the parser's count, a tile for each mechanic and effect, and the one picked with its rules and every place it was found. @param {any} D @param {any} S @param {any} m */
function mechanicsHtml(D, S, m) {
  const W = D.surface.mechanics, M = D.mechanics, R = m.reading, counts = countsOf(R.found);
  const tiles = mechTiles(D, m).map((g) => {
    const n = counts[g.id] ?? 0, rules = [...new Set(R.found.filter((/** @type {any} */ f) => f.of === g.id).map((/** @type {any} */ f) => f.rule))];
    return `<button type="button" class="tile fk-mech${S.mech === g.id ? ' on' : ''} tone-${n ? (g.family === 'effect' ? 'green' : 'blue') : 'plain'}" data-t="mech:${esc(g.id)}">${icon(g.glyph)}<span class="tile-l">${esc(g.word)}</span><span class="tile-v">${n}</span><span class="tile-s">${esc(rules.join(' · ') || W.none)}</span><span class="pop" role="tooltip"><b>${esc(g.word)}</b><span>${esc(g.says)}\n${esc(W.becomes)}: ${esc(g.becomes)}</span></span></button>`;
  }).join('');
  let detail = `<p class="ed-note">${icon(GL.pick)}<span>${esc(W.pick)}</span></p>`;
  const g = S.mech ? mechOf(D, S.mech) : null;
  if (g) {
    const here = R.found.filter((/** @type {any} */ f) => f.of === g.id);
    const rules = g.rules.map((/** @type {any} */ r) => { const n = here.filter((/** @type {any} */ f) => f.rule === r.id).length; return `<div class="fk-rule${n ? ' is-found' : ''}"><h5>${icon(GL.braces)}<b>${esc(r.id)}</b><small>${esc(n ? fill(W.foundN, { n }) : W.none)}</small></h5><pre class="sej-out">${paint(D, 'json', JSON.stringify(r, null, 2))}</pre></div>`; }).join('');
    // Where each detection was written: the forms a scene's edits trace to this rule at this line, by the edits made so far.
    const made = beatsOf(D.scenes[S.scene]).slice(0, S.at).flatMap((/** @type {any} */ b) => m.authored[b.id] ?? []);
    const dets = here.map((/** @type {any} */ d) => {
      const r = g.rules.find((/** @type {any} */ x) => x.id === d.rule), into = [...new Set(made.flatMap((/** @type {any} */ e) => e.forms.filter((/** @type {any} */ f) => f.by === 'rule' && f.line === d.line).map((/** @type {any} */ f) => `${e.source} › ${f.at}`)))];
      const forms = [...(r?.sej?.op ?? []), ...(r?.sej?.provider ?? []).map((/** @type {string} */ x) => `provider ${x}`), ...(r?.sej?.field ?? []).map((/** @type {string} */ x) => `field ${x}`), ...(r?.sej?.when ? ['when'] : []), ...(r?.sej?.failure ? ['failure'] : []), ...(r?.sej?.commit ? ['commit'] : []), ...(r?.sej?.out ? ['out port'] : [])];
      return `<li class="rp-item fk-det"><div class="tb-row">${icon(g.glyph)}<b>${esc(d.rule)}</b><small>${esc(fill(W.at, { line: d.line, col: d.col + 1 }))}${d.in ? ` · ${esc(d.in)}` : ''}</small></div><pre class="sej-out fk-excerpt">${paint(D, 'javascript', d.text)}</pre><small class="fk-became">${icon(GL.arrowRight)}<span>${esc(forms.join(', '))}</span>${into.length ? `<span class="fk-into">${icon(GL.braces)}${esc(into.join(' · '))}</span>` : ''}</small></li>`;
    }).join('');
    detail = `<div class="fk-two fk-mechdetail"><div><h4>${icon(GL.rules)}<span>${esc(W.rules)}</span><small>${esc(g.becomes)}</small></h4>${rules}</div><div><h4>${icon(GL.found)}<span>${esc(W.found)}</span><small>${esc(fill(W.foundN, { n: here.length }))}</small></h4>${here.length ? `<ol class="rp-list fk-dets">${dets}</ol>` : `<p class="ed-note">${icon(GL.none)}<span>${esc(W.none)}</span></p>`}</div></div>`;
  }
  const line = fill(W.parsed, { parser: M.parser.word, version: M.parser.version, nodes: R.nodes, found: R.found.length, plain: R.plain, model: R.model.length });
  return `<section class="fk-mechanics">${lens('violet', GL.inspect, W.head, W.about, `<p class="rp-proof">${icon(GL.digest)}<span>${esc(line)}</span>${guide(GL.info, M.parser.word, M.parser.says, 'icon-only')}</p><div class="tiles fk-mechs">${tiles}</div>${detail}`)}</section>`;
}
/** A file's code in colour, each line its own row, the lines a picked mechanic was found on lit. @param {any} D @param {string} text @param {number} from @param {Map<number, string>} lit */
function paintLines(D, text, from, lit) {
  const html = paint(D, 'javascript', text), open = html.slice(0, html.indexOf('>') + 1), body = html.slice(open.length, html.lastIndexOf('</code>'));
  return `${open}${body.split('\n').map((l, i) => { const t = lit.get(from + i); return `<span class="fk-l${t ? ' is-lit' : ''}"${t ? ` title="${esc(t)}"` : ''}>${l || ' '}</span>`; }).join('')}</code>`;
}
/** A turn's SEJ edits, one line for each source they land in: how many edits, the parts they land, and who wrote their forms. @param {any} D @param {any} b @param {any} m */
function editsHtml(D, b, m) {
  /** @type {Map<string, { n: number, parts: string[], a: any }>} */
  const by = new Map();
  (b.sej ?? []).forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    const a = m.authored[b.id]?.[i] ?? { source: e.source, names: [], spec: false, forms: [] }, x = by.get(e.source) ?? { n: 0, parts: [], a: { ...a, names: [], forms: [], spec: false } };
    x.n++;
    for (const p of e.create ? ['create'] : e.feature ? ['spec'] : [e.step?.name ?? (e.named ? `named:${e.named.id}` : e.outcome ? `outcome:${e.outcome.id}` : (e.change ?? '').split('/').slice(1, 3).join(':'))]) if (p && !x.parts.includes(p)) x.parts.push(p);
    x.a = { ...x.a, names: [...new Set([...x.a.names, ...a.names])], spec: x.a.spec || a.spec, forms: [...x.a.forms, ...a.forms] };
    by.set(e.source, x);
  });
  const W = D.surface.mechanics;
  return [...by].map(([src, x]) => `<small class="fk-edit">${icon(GL.edits)} ${esc(src)} · ${esc(fill(W.edits, { n: x.n }))}${x.parts.length ? ` · ${esc(x.parts.slice(0, 6).join(', '))}${x.parts.length > 6 ? ' …' : ''}` : ''}</small>${byHtml(D, x.a)}`).join('');
}
/** Who wrote an edit's forms, as guides: each rule that wrote some, the plain reads, and the model's names and forms. @param {any} D @param {any} a */
function byHtml(D, a) {
  const W = D.surface.mechanics, rules = new Map();
  for (const f of a.forms.filter((/** @type {any} */ x) => x.by === 'rule')) { const k = `${f.of}/${f.rule}`; rules.set(k, [...(rules.get(k) ?? []), f]); }
  const chips = [...rules.values()].map((fs) => { const g = mechOf(D, fs[0].of); return guide(g?.glyph ?? GL.info, `${g?.word ?? fs[0].of} · ${fs[0].rule}`, fill(W.byRule, { line: fs[0].line, forms: fs.map((/** @type {any} */ f) => f.form).join(', ') }), 'icon-only'); });
  const read = a.forms.filter((/** @type {any} */ x) => x.by === 'read'), model = a.forms.filter((/** @type {any} */ x) => x.by === 'model');
  if (read.length) chips.push(guide(GL.eye, W.read, read.map((/** @type {any} */ f) => f.form).join(', '), 'icon-only'));
  const modelSays = [...a.names, ...model.map((/** @type {any} */ f) => f.form), ...(a.spec ? [W.spec] : [])];
  if (modelSays.length) chips.push(guide(GL.model, W.model, modelSays.join(', '), `icon-only${model.length ? ' tone-violet' : ''}`));
  return `<span class="fk-marks fk-by">${chips.join('')}</span>`;
}

// ------------------------------------------------------------------ the shell

/** @param {any} D @param {string} id */
const placeOf = (D, id) => D.shell.places.find((/** @type {any} */ p) => p.id === id);
/** @param {any} D @param {any} S */
function top(D, S) {
  const B = Object.fromEntries(D.shell.bar.map((/** @type {any} */ b) => [b.id, b])), p = placeOf(D, S.screen === 'catalogue' ? D.surface.catalogue.place : D.surface.shell.place), H = D.surface.shell.here;
  const m = S.screen === 'file' ? moduleOf(D, S) : null, d = S.screen === 'doc' ? docOf(D, S) : null, ins = S.screen === 'inspect' ? D.inspections[S.insp.id] : null;
  const v = [D.ide.view, ...D.surface.shell.views].find((/** @type {any} */ x) => x.id === S.screen), pj = S.ide ? D.projects[S.ide.project] : null;
  const Cw = D.surface.catalogue, cc = D.catalogue.consumers.find((/** @type {any} */ x) => x.id === S.consumer);
  const crumbs = S.screen === 'catalogue' ? [`<span class="crumb">${icon(p.glyph)}<span>${esc(p.label)}</span></span>`, ...Cw.crumbs.map((/** @type {string} */ c) => `<span class="crumb${cc ? '' : ' here'}">${icon(GL.catalog)}<span>${esc(c)}</span></span>`), ...(cc ? [`<span class="crumb${S.review ? '' : ' here'}">${icon(cc.glyph)}<span>${esc(cc.word)}</span></span>`] : []), ...(S.review ? [`<span class="crumb here">${icon(GL.route)}<span>${esc(S.review)}</span></span>`] : [])] : [`<span class="crumb">${icon(p.glyph)}<span>${esc(p.label)}</span></span>`, `<span class="crumb">${icon(pj && S.screen === 'ide' ? pj.glyph : H.glyph)}<span>${esc(pj && S.screen === 'ide' ? pj.name : H.label)}</span></span>`, pj && S.screen === 'ide' ? `<span class="crumb here">${icon(GL.file)}<span>${esc(S.ide.tab)}</span></span>` : m ? `<span class="crumb here">${icon(GL.file)}<span>${esc(m.file)}</span></span>` : ins ? `<span class="crumb here">${icon(GL.file)}<span>${esc(ins.file)}</span></span>` : d ? `<span class="crumb here">${icon(GL.braces)}<span>${esc(d.path)}</span></span>` : `<span class="crumb here">${icon(v.glyph)}<span>${esc(v.label)}</span></span>`];
  return `<header class="top"><span class="brand">${icon(B.brand.glyph)}<b>${esc(B.brand.label)}</b><span>${esc(D.surface.shell.client)}</span></span>`
    + `<nav class="crumbs" aria-label="${esc(p.label)}">${crumbs.join(`<i class="sep">${icon(GL.onward)}</i>`)}</nav>`
    + `<div class="top-acts">${guide(B.environment.glyph, B.environment.label, B.environment.about)}`
    + btn('agent', `${icon(B.agent.glyph)}<span>${esc(B.agent.label)}</span>`, `tb${S.dock ? ' on' : ''}`, B.agent.about)
    + btn('theme', `${icon(B.theme.glyph)}<span class="sr">${esc(B.theme.label)}</span>`, 'tb icon-only', B.theme.label)
    + `</div></header>`;
}
/** @param {any} D @param {any} S */
function viewbar(D, S) {
  const here = S.screen === 'catalogue' ? D.surface.catalogue.place : D.surface.shell.place;
  const seg = D.shell.places.map((/** @type {any} */ x) => { const inner = `${icon(x.glyph)}${x.id === here ? `<span>${esc(x.label)}</span>` : `<span class="sr">${esc(x.label)}</span>`}`; return [D.surface.shell.place, D.surface.catalogue.place].includes(x.id) ? btn(`place:${x.id}`, inner, `seg-b${x.id === here ? ' on' : ''}`, x.title) : `<span class="seg-b" title="${esc(x.title)}">${inner}</span>`; }).join('');
  if (S.screen === 'catalogue') return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div><div class="seg"><span class="seg-b on">${icon(GL.crumbs)}<span>${esc(D.surface.catalogue.crumbs[0])}</span></span></div><p class="hint">${esc(D.surface.catalogue.consumers.about)}</p></div>`;
  const views = [...(S.ide ? [D.ide.view] : []), ...D.surface.shell.views].map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${S.screen === v.id ? ' on' : ''}`, v.about)).join('');
  const m = moduleOf(D, S), d = docOf(D, S);
  if (S.screen === 'inspect') return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div><div class="seg">${views}<span class="seg-b on">${icon(D.inspect.view.glyph)}<span>${esc(D.inspections[S.insp.id].file.split('/').at(-1))}</span></span></div><p class="hint">${esc(D.inspect.view.about)}</p></div>`;
  const file = S.screen === 'file' ? `<span class="seg-b on">${icon(GL.file)}<span>${esc(m.file.split('/').at(-1))}</span></span>` : S.screen === 'doc' && d ? `<span class="seg-b on">${icon(GL.braces)}<span>${esc(d.path.split('/').at(-1))}</span></span>` : '';
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(D.shell.rail.label)}">${seg}</div><div class="seg">${views}${file}</div>${S.ide && S.screen === 'ide' ? ideBar(D, S) : `<p class="hint">${esc(D.surface.shell.here.about)}</p>`}</div>`;
}

// ------------------------------------------------------------------ Files

/** @param {any} D @param {any} S */
function files(D, S) {
  const W = D.surface.files, I = D.inventory;
  const states = I.files.map((/** @type {any} */ f) => stateOf(D, S, f.id));
  const done = I.files.filter((/** @type {any} */ f, /** @type {number} */ i) => states[i] === 'replaced' || states[i] === 'sej' || states[i] === 'document');
  const replacedBytes = I.files.filter((/** @type {any} */ f, /** @type {number} */ i) => states[i] === 'replaced' || states[i] === 'document').reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0);
  const tiles = I.folders.map((/** @type {any} */ f) => {
    const n = I.files.filter((/** @type {any} */ x, /** @type {number} */ i) => x.folder === f.id && states[i] !== 'code').length;
    return `<button type="button" class="tile fk-folder${S.folder === f.id ? ' on' : ''} tone-${n ? 'ok' : 'plain'}" data-t="folder:${esc(f.id)}">${icon(f.glyph)}<span class="tile-l">${esc(f.word)}</span><span class="tile-v">${esc(f.total.files)}</span><span class="tile-s">${esc(fill(W.folder, { files: f.total.files, bytes: size(D, f.total.bytes) }))}${n ? ` · ${n} ✓` : ''}</span></button>`;
  }).join('');
  const folder = I.folders.find((/** @type {any} */ f) => f.id === S.folder) ?? I.folders[0];
  const modFiles = new Set(moduleOf(D, S) ? Object.values(D.modules).map((/** @type {any} */ m) => m.file) : []);
  const rows = I.files.filter((/** @type {any} */ f) => f.folder === folder.id).map((/** @type {any} */ f) => {
    const st = W.states[stateOf(D, S, f.id)], read = D.read[f.id];
    const doc = docOfFile(D, S, f.id), ins = S.insp && D.inspections[S.insp.id].listing === f.id ? D.inspections[S.insp.id] : null;
    const name = ins ? btn(`insp:${ins.id}`, `${icon(GL.inspect)}<span>${esc(f.name)}</span>`, 'fk-link', D.inspect.files.open) : doc && !doc.summary ? btn(`doc:${doc.id}`, `${icon(GL.braces)}<span>${esc(doc.path.split('/').at(-1))}</span>`, 'fk-link', W.openDoc) : doc ? `<span class="fk-name">${icon(GL.braces)}<span>${esc(doc.path.split('/').at(-1))}</span></span>` : modFiles.has(f.id) ? btn(`file:${f.id}`, `${icon(GL.file)}<span>${esc(f.name)}</span>`, 'fk-link') : `<span class="fk-name">${icon(GL.file)}<span>${esc(f.name)}</span></span>`;
    const marks = read ? markGuides(D, read.found) : `<span class="fk-quiet" title="${esc(W.unreadAbout)}">${esc(W.unread)}</span>`;
    const sst = ins ? D.inspect.questions.saved.states[ins.writing.state] : null;
    if (sst) return `<tr data-file="${esc(f.id)}"><td>${name}</td><td class="num">${esc(size(D, f.bytes))}</td><td class="fk-quiet">${esc(f.listed)}</td><td><span class="fk-marks">${marks}</span></td><td><span class="fk-st tone-${sst.tone}" title="${esc(fill(sst.says, { rules: ins.writing.reader.rules, run: ins.writing.reader.run.slice(0, 8) }))}">${icon(sst.glyph)}<span>${esc(D.inspect.files.states[ins.writing.state])}</span></span></td></tr>`;
    return `<tr data-file="${esc(f.id)}"><td>${name}</td><td class="num">${esc(size(D, f.bytes))}</td><td class="fk-quiet">${esc(f.listed)}</td><td><span class="fk-marks">${marks}</span></td><td><span class="fk-st tone-${st.tone}" title="${esc(st.about)}">${icon(st.glyph)}<span>${esc(st.label)}</span></span></td></tr>`;
  }).join('');
  const plan = D.uses.map((/** @type {any} */ u, /** @type {number} */ i) => `<li class="tile fk-use tone-${u.scene === S.scene ? 'ok' : u.scene ? 'blue' : 'plain'}" tabindex="0">${icon(u.glyph)}<span class="tile-l">${i + 1}. ${esc(u.title)}</span><span class="tile-v">${esc(u.files.length)}</span><span class="tile-s">${esc(u.hosts.join(' · ') || '—')}</span><span class="pop" role="tooltip"><b>${esc(u.title)}</b><span>${esc(u.teaches)}</span></span></li>`).join('');
  return `<div class="fk-page">`
    + lens('blue', GL.folders, W.head, fill(W.line, { files: I.total.files, bytes: size(D, I.total.bytes), listed: I.given }), `<p class="rp-proof">${icon(GL.progress)}<span>${esc(fill(W.progress, { done: done.length, files: I.total.files, bytes: size(D, replacedBytes) }))}</span></p>${loading(D, S) ? `<p class="rp-proof">${icon(GL.documents)}<span>${esc(fill(W.documents, { n: Object.keys(D.sejFiles).length, commit: D.sejTaken.commit.slice(0, 7) }))}</span></p>` : ''}<div class="tiles fk-folders">${tiles}</div>`)
    + lens('plain', folder.glyph, folder.word, `${folder.path || I.root} · ${fill(W.folder, { files: folder.total.files, bytes: size(D, folder.total.bytes) })}`, `<table class="lk-table fk-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`)
    + lens('violet', GL.plan, W.plan, W.planAbout, `<ol class="tiles fk-plan">${plan}</ol>`)
    + `</div>`;
}

// ------------------------------------------------------------------ a file

/** @param {any} D @param {any} S */
function fileScreen(D, S) {
  const W = D.surface.file, m = moduleOf(D, S), src = sourcesAt(D, S), cur = currentSource(D, S);
  const st = D.surface.files.states[stateOf(D, S, m.file)];
  // The code, each member the reader found marked by what it does, the one picked lit.
  const lines = m.code.split('\n');
  const segs = [];
  let at = 1;
  for (const x of [...m.members].sort((a, b) => a.line - b.line)) {
    if (x.line > at) segs.push({ from: at, to: x.line - 1, member: null });
    segs.push({ from: x.line, to: x.end, member: x });
    at = x.end + 1;
  }
  if (at <= lines.length) segs.push({ from: at, to: lines.length, member: null });
  const pick = S.mech ? mechOf(D, S.mech) : null, lit = new Map();
  if (pick) for (const d of m.reading.found.filter((/** @type {any} */ f) => f.of === pick.id)) for (let l = d.line; l <= d.end; l++) lit.set(l, `${pick.word} · ${d.rule}`);
  const code = segs.map((g) => `<div class="fk-seg${g.member && g.member.name === S.member ? ' on' : ''}"${g.member ? ` data-member="${esc(g.member.name)}"` : ''}><span class="fk-ln">${g.from}</span>${paintLines(D, lines.slice(g.from - 1, g.to).join('\n'), g.from, lit)}</div>`).join('');
  const members = m.members.map((/** @type {any} */ x) => `<li class="fk-member${x.name === S.member ? ' is-open' : ''}" tabindex="0" data-t="member:${esc(x.name)}"><b>${esc(x.name)}</b><small>${esc(fill(W.member, { from: x.line, to: x.end }))}</small><span class="fk-marks">${markGuides(D, countsOf(m.reading.found.filter((/** @type {any} */ f) => f.member === x.name)))}</span></li>`).join('');
  const codePane = `<section class="fk-code fk-pane">${paneHead(GL.code, W.code, W.codeAbout, `<small>${esc(size(D, m.bytes))}</small>`)}<ol class="fk-members">${members}</ol><div class="fk-src">${code}</div></section>`;

  // The SEJ, as the scene has written it by now: the sources, the one shown in colour, and the strip of the last step's change.
  const tabs = Object.keys(src).map((id) => btn(`source:${id}`, `${icon(GL.braces)}<span>${esc(id)}</span>`, `seg-b${cur?.id === id ? ' on' : ''}`)).join('');
  const le = lastEdit(D, S);
  let strip = '';
  if (le) {
    const before = sourcesAtBeat(D, S.scene, le.i), after = sourcesAtBeat(D, S.scene, le.i + 1);
    const ids = [...new Set(le.beat.sej.map((/** @type {any} */ e) => e.source))];
    const withExample = (/** @type {any} */ x) => { const f = x && m.fixtures.find((/** @type {any} */ y) => y.source === x.id); return x && f ? { ...x, examples: [{ label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect }] } : x; };
    strip = `<section class="sej-strip fk-strip" aria-label="${esc(W.edited)}">${ids.map((id) => stripHtmlOf(stripOfSources(withExample(before[id] ?? null), withExample(after[id] ?? null), { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t) })).join('')}</section>`;
  }
  const { examples, feature, ...shown } = cur ?? {};
  const sejPane = `<section class="fk-sej fk-pane">${paneHead(GL.sej, W.sej, W.sejAbout)}${cur ? `<div class="seg fk-tabs">${tabs}</div>${strip}<pre class="sej-out fk-json">${paint(D, 'json', JSON.stringify(shown, null, 2))}</pre>` : `<p class="ed-note">${icon(GL.noSej)}<span>${esc(W.noSej)}</span></p>`}</section>`;
  // The circuit across the top, as circuit maintenance stands its canvas over the SEJ; a clicked part's SEJ and spec beside it.
  const circuitRow = `<section class="fk-circuitrow${cur && S.sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead(GL.circuit, W.circuit, W.circuitAbout, cur ? `<small>${esc(cur.id)}</small>` : '')}${cur ? circuitHtml(D, S, cur) : `<p class="ed-note">${icon(GL.noCircuit)}<span>${esc(W.noCircuit)}</span></p>`}</div>${cur ? revealHtml(D, S, cur) : ''}</section>`;

  const head = lens(st.tone === 'plain' ? 'blue' : 'green', GL.file, m.file, `${size(D, m.bytes)} · ${m.digest.slice(0, 19)}… · ${st.label}`, '');
  return `<div class="fk-page fk-filepage">${head}${mechanicsHtml(D, S, m)}${circuitRow}<div class="fk-panes">${codePane}${sejPane}</div>${cur ? verifyHtml(D, S, cur) : ''}${lower(D, S)}</div>`;
}

/** Under the board: the file's ports, and once parity holds, the live panes. @param {any} D @param {any} S */
function lower(D, S) {
  const P = D.surface.file, m = moduleOf(D, S);
  const rows = Object.entries(m.app.ports).map(([id, p]) => `<tr><td>${icon(/** @type {any} */ (p).out ? GL.arrowRight : GL.signal)} <b>${esc(id)}</b></td><td>${esc(/** @type {any} */ (p).says)}</td><td>${esc(/** @type {any} */ (p).source ?? '')}</td><td>${esc(/** @type {any} */ (p).out ? '' : /** @type {any} */ (p).commit === '' ? 'state' : /** @type {any} */ (p).commit)}</td></tr>`).join('');
  return `${holdsNow(D, S) ? liveHtml(D, S) : ''}${lens('cyan', GL.ports, P.ports, P.portsAbout, `<table class="lk-table"><tbody>${rows}</tbody></table>`)}`;
}
/**
 * Parity's first difference, the file's drawing beside the kernel's where they part, and the fault the kernel met: it stands beside the circuit
 * on the board once it is opened. @param {any} D @param {any} S @param {any} m @param {any} rev
 */
function diffHtml(D, S, m, rev) {
  const W = D.surface.parity, name = (/** @type {any} */ a) => W.actions[a.do ?? a.method ?? a.get] ?? a.method ?? a.get ?? a.do;
  const e = rev.examples.find((/** @type {any} */ x) => !x.holds), st = e.steps.find((/** @type {any} */ x) => !x.same), n = rev.examples.indexOf(e) + 1;
  const lang = m.original.kind === 'machine' ? 'json' : 'xml', part = st.drew?.parting ?? st.out?.parting, fault = st.faults?.[0];
  return `<h4 data-tie="part:event part:then">${icon(GL.diff)}<span>${esc(W.diff)}</span><small>${esc(fill(W.diffAt, { n, step: e.steps.indexOf(st) + 1, action: name(st.action) }))}</small></h4>`
    + (part ? `<div class="fk-dside"><h5>${icon(GL.file)}<span>${esc(W.file)}</span></h5><pre class="sej-out">${paint(D, D.languages[lang] ? lang : 'json', part.a)}</pre></div><div class="fk-dside"><h5>${icon(GL.kernel)}<span>${esc(W.kernel)}</span></h5><pre class="sej-out">${paint(D, D.languages[lang] ? lang : 'json', part.b)}</pre></div>` : '')
    + (fault ? `<p class="ed-note">${icon(GL.fault)}<span><b>${esc(W.fault)}</b> ${esc(fault.source ?? '')} · ${esc(fault.caught?.step ?? '')} · ${esc(fault.caught?.errors?.[0]?.message ?? fault.outcome ?? '')}</span></p>` : '');
}
/** Run parity on the SEJ as it stands, offered once there is a revision to run and it hasn't run. @param {any} D @param {any} S */
const runBtn = (D, S) => { const r = revisionNow(D, S); return r && S.parity !== r.n ? btn('parity:run', `${icon(GL.runRevision)}<span>${esc(fill(D.surface.parity.runRevision, { n: r.n }))}</span>`, 'act primary') : ''; };
/** The live panes: the file and the kernel side by side, in a frame of their own the page keeps (js/live.js). @param {any} D @param {any} S */
function liveHtml(D, S) {
  const W = D.surface.parity, m = moduleOf(D, S);
  return `<div class="fk-livebox"><h4>${icon(GL.play)}<span>${esc(W.live)}</span><small>${esc(m.original.kind === 'machine' ? W.liveClock : W.liveAbout)}</small></h4><span class="opts">${m.live.controls.map((/** @type {any} */ c) => btn(`live:${c.id}`, `${icon(c.glyph)}<span>${esc(W.controls[c.id])}</span>`, 'act')).join('')}</span><div class="fk-live fk-live-${esc(m.original.kind)}" data-live="${esc(m.id)}"></div></div>`;
}

// ------------------------------------------------------------------ an SEJ document, loaded

/** The source of the document open that the circuit shows: the one picked, else the first. @param {any} D @param {any} S */
function docSource(D, S) { const d = docOf(D, S); return d.sources[S.source] ?? d.sources[d.order[0]]; }
/**
 * The forms a part of a document's circuit holds, as the document credits them: a step's (its request's too), a host provider's steps, the
 * given, an outcome, or what the source answers. @param {any} d @param {any} src @param {string} sel
 */
function creditOf(d, src, sel) {
  const [kind, ...rest] = sel.split(':'), key = rest.join(':');
  const at = kind === 'operation' ? [key, key.replace(/-request$/, '')] : kind === 'provider' ? (src.steps ?? []).filter((/** @type {any} */ s) => s.provider === key).map((/** @type {any} */ s) => s.name) : kind === 'given' || kind === 'field' ? ['given'] : kind === 'variant' ? [`outcome:${key}`] : kind === 'then' ? ['answer'] : [];
  return (d.trace[src.id] ?? []).filter((/** @type {any} */ x) => at.includes(x.at));
}
/** Who wrote a part's forms: each rule (its mechanic, its revision, the lines it read), the plain reads, the model. @param {any} D @param {any[]} forms */
function creditHtml(D, forms) {
  const W = D.surface.sejFile.credit;
  if (!forms.length) return `<h4>${icon(GL.checklist)}<span>${esc(W.head)}</span></h4><p class="ed-note">${icon(GL.none)}<span>${esc(W.none)}</span></p>`;
  /** @type {Map<string, any[]>} */
  const by = new Map();
  for (const x of forms) { const k = `${x.by}|${x.rule ?? ''}|${x.of ?? ''}`; by.set(k, [...(by.get(k) ?? []), x]); }
  const glyph = { rule: GL.byRule, plain: GL.byRead, model: GL.byModel };
  const rows = [...by.values()].map((xs) => {
    const x = xs[0], g = x.of ? mechOf(D, x.of) : null, lines = [...new Set(xs.map((y) => y.line).filter((l) => l != null))].sort((a, b) => a - b);
    const who = x.by === 'rule' ? `${x.rule}${x.n ? ` · r${x.n}` : ''}` : W[x.by];
    return `<li class="rp-item fk-credit tone-${x.by === 'model' ? 'violet' : x.by === 'rule' ? 'blue' : 'plain'}"><div class="tb-row">${icon(/** @type {any} */ (glyph)[x.by])}<b>${esc(who)}</b>${g ? guide(g.glyph, g.word, g.says, 'icon-only') : x.of ? `<small>${esc(x.of)}</small>` : ''}<small>${esc(fill(W.forms, { n: xs.length }))}${lines.length ? ` · ${esc(fill(W.line, { lines: lines.join(', ') }))}` : ''}</small></div><small class="fk-quiet">${esc([...new Set(xs.map((y) => y.form))].join(' · '))}</small></li>`;
  }).join('');
  return `<h4>${icon(GL.checklist)}<span>${esc(W.head)}</span>${guide(GL.info, W.head, W.about, 'icon-only')}</h4><ol class="rp-list fk-credits">${rows}</ol>`;
}
/** @type {Map<string, any[]>} */
const docFx = new Map();
/** A document's fixtures: each that carries its inputs run here through the frontend kernel, every host's answer mocked; each that names them by digest shown by reference. @param {any} D @param {any} d */
export function docFixtures(D, d) {
  if (!docFx.has(d.id)) {
    const world = runnable(D, d.sources), seen = /** @type {Record<string, number>} */ ({});
    docFx.set(d.id, d.fixtures.map((/** @type {any} */ f) => {
      const base = f.label ?? `${f.source}#${f.expect.outcome}`, k = (seen[base] = (seen[base] ?? 0) + 1), key = k > 1 ? `${base}~${k}` : base;
      const retained = JSON.stringify(f.given).includes('"$retainedInput"');
      const run = retained || !world[f.source] ? null : fixtureRunOf(world[f.source], { label: base, given: f.given, answers: f.answers ?? {}, expect: f.expect }, { world, kernels: D.cm.kernels, kernel: D.kernel.kernel.id });
      return { key, f, retained, run };
    }));
  }
  return /** @type {any[]} */ (docFx.get(d.id));
}
/**
 * A loaded SEJ document: checked as it loads and proven on its circuit (the board: each source's pins, boundary, writing, original, approval and
 * schema tied on its parts, parity's examples, its fixtures run there), its module, its circuit with who wrote each part, and the original it
 * replaced beside its SEJ. @param {any} D @param {any} S
 */
function docScreen(D, S) {
  const W = D.surface.sejFile, d = docOf(D, S), src = docSource(D, S), K = W.kinds[d.kind];
  const head = lens('green', GL.braces, d.path, fill(W.line, { bytes: size(D, d.bytes), seal: d.loads[0].value.slice(7, 19), file: d.file, kind: K.label, n: d.revision.n }), '');

  // The module: its shape, a port for each thing its callers use, and the files that call it.
  const B = W.boundary;
  const ports = Object.entries(d.ports).map(([id, p]) => btn(`source:${/** @type {any} */ (p).source}`, `${icon(GL.signal)}<span>${esc(id)}</span>`, `act${src.id === /** @type {any} */ (p).source ? ' on' : ''}`, /** @type {any} */ (p).says)).join('');
  const callers = Object.entries(d.callers).map(([file, names]) => guide(GL.link, file, fill(B.callerNames, { names: /** @type {string[]} */ (names).join(', ') }), '', `caller:${file}`)).join('');
  const proved = d.checks.map((/** @type {string} */ c) => `<span class="fk-st tone-ok">${icon(GL.check)}${esc(c)}</span>`).join('');
  const module = lens('cyan', K.glyph, `${B.head} · ${d.module}`, B.about, `<div class="tiles fk-kind"><span class="tile tone-blue" tabindex="0">${icon(K.glyph)}<span class="tile-l">${esc(K.label)}</span><span class="tile-v">${esc(d.order.length)}</span><span class="tile-s">${esc(d.original.call ?? d.module)}</span><span class="pop" role="tooltip"><b>${esc(K.label)}</b><span>${esc(K.about)}</span></span></span></div><h4>${icon(GL.signal)}<span>${esc(B.ports)}</span></h4><span class="opts fk-ports">${ports}</span><h4>${icon(GL.callers)}<span>${esc(B.callers)}</span></h4><span class="fk-marks fk-callers">${callers}</span><h4>${icon(GL.checks)}<span>${esc(B.checks)}</span></h4><span class="fk-marks">${proved}</span>`);

  // The circuit, as the shared engine draws it from the source; a part clicked shows its SEJ and who wrote it.
  const F = D.surface.file;
  const circuitRow = `<section class="fk-circuitrow${S.sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead(GL.circuit, F.circuit, F.circuitAbout, `<small>${esc(src.id)}</small>`)}${circuitHtml(D, S, src)}</div>${revealHtml(D, S, src)}</section>`;

  // The original, the lines the part picked was read from lit; and the source as SEJ.
  const lit = new Map();
  if (S.sel) for (const x of creditOf(d, src, S.sel)) if (x.line != null) lit.set(x.line, x.rule ?? W.credit[x.by]);
  const codePane = `<section class="fk-code fk-pane">${paneHead(GL.code, W.code, W.codeAbout, `<small>${esc(d.retired)} · ${esc(d.digest.slice(7, 19))}…</small>`)}<div class="fk-src"><div class="fk-seg"><span class="fk-ln">1</span>${paintLines(D, d.code, 1, lit)}</div></div></section>`;
  const tabs = d.order.map((/** @type {string} */ id) => btn(`source:${id}`, `${icon(GL.braces)}<span>${esc(id)}</span>`, `seg-b${src.id === id ? ' on' : ''}`)).join('');
  const sejPane = `<section class="fk-sej fk-pane">${paneHead(GL.sej, F.sej, F.sejAbout)}<div class="seg fk-tabs">${tabs}</div><pre class="sej-out fk-json">${paint(D, 'json', JSON.stringify(src, null, 2))}</pre></section>`;

  return `<div class="fk-page fk-filepage fk-docpage">${head}${verifyHtml(D, S, src)}${module}${circuitRow}<div class="fk-panes">${codePane}${sejPane}</div></div>`;
}

// ------------------------------------------------------------------ Kernel

/** @param {any} D @param {any} S */
function kernelScreen(D, S) {
  const W = D.surface.kernel, K = D.kernel, m = moduleOf(D, S);
  const loop = K.loop.map((/** @type {any} */ x, /** @type {number} */ i) => `<li class="tile tone-blue" tabindex="0">${icon(x.glyph)}<span class="tile-l">${i + 1}</span><span class="tile-v">${esc(x.word)}</span><span class="pop" role="tooltip"><b>${esc(x.word)}</b><span>${esc(x.says)}</span></span></li>`).join('');
  const hosts = K.hosts.map((/** @type {any} */ h) => `<li class="tile tone-green fk-host" tabindex="0" data-t="host:${esc(h.id)}">${icon(h.glyph)}<span class="tile-l">${esc(h.id)}</span><span class="tile-v">${esc(h.word)}</span><span class="tile-s">${esc(h.effect)}</span><span class="pop" role="tooltip"><b>${esc(h.word)}</b><span>${esc(h.says)}${h.api ? `\n${W.api}: ${h.api}` : ''}\n${W.request}: ${Object.keys(h.request.properties ?? {}).join(', ')}\n${W.answer}: ${Object.keys(h.answer.properties ?? {}).join(', ')}</span></span></li>`).join('');
  const shapes = K.shapes.map((/** @type {any} */ s) => `<tr><td>${icon(s.glyph)} <b>${esc(s.effect)}</b></td><td>${esc(s.becomes)}</td></tr>`).join('');
  const ops = K.operators.map((/** @type {any} */ o) => `<tr><td><code>${esc(o.op)}</code></td><td>${esc(o.says)}</td><td>${guide(GL.proposal, o.need, D.needs.find((/** @type {any} */ n) => n.id === o.need)?.what ?? '', 'icon-only')}</td></tr>`).join('');
  const src = m ? sourcesAt(D, S) : {};
  const manifest = S.approved && m ? Object.entries(src).map(([id, s]) => `<tr><td>${icon(GL.braces)} ${esc(id)}</td><td class="fk-quiet">${esc(D.modules[m.id].revisions.at(-1).digest.slice(0, 19))}…</td><td>${esc(m.file)}</td></tr>`).join('') : '';
  return `<div class="fk-page">`
    + lens('green', K.kernel.glyph, `${W.head} · ${K.kernel.word}`, W.line, `<p class="rp-proof">${icon(GL.evaluator)}<span>${esc(K.evaluator.says)} · kernel.js ${esc(K.digests.kernel.slice(7, 19))} · hosts.js ${esc(K.digests.hosts.slice(7, 19))}</span></p><h4>${icon(GL.loop)}<span>${esc(W.loop)}</span></h4><ol class="tiles fk-loop">${loop}</ol>`)
    + lens('green', GL.hosts, W.hosts, W.hostsAbout, `<ol class="tiles fk-hosts">${hosts}</ol>`)
    + detectHtml(D)
    + lens('violet', GL.shapes, W.shapes, W.shapesAbout, `<table class="lk-table"><tbody>${shapes}</tbody></table><h4>${icon(GL.operators)}<span>${esc(W.operators)}</span></h4><table class="lk-table"><tbody>${ops}</tbody></table>`)
    + lens('blue', GL.manifest, W.manifest, W.manifestAbout, manifest ? `<table class="lk-table"><tbody>${manifest}</tbody></table>` : `<p class="ed-note">${icon(GL.info)}<span>—</span></p>`)
    + `</div>`;
}

/** How mechanics are detected: the parser, each mechanic with what it becomes and its rules, the kinds read plainly, and what the model does. @param {any} D */
export function detectHtml(D) {
  const W = D.surface.mechanics, M = D.mechanics;
  const rows = M.mechanics.map((/** @type {any} */ g) => `<tr><td>${icon(g.glyph)} <b>${esc(g.word)}</b></td><td>${esc(g.says)}</td><td>${esc(g.becomes)}</td><td><span class="fk-marks">${g.rules.map((/** @type {any} */ r) => guide(GL.braces, r.id, `${r.says}\n${r.node.join(', ')}`)).join('')}</span></td></tr>`).join('');
  const reads = M.reads.map((/** @type {any} */ r) => `<tr><td><code>${esc(r.node.join(', '))}</code></td><td>${esc(r.becomes)}</td></tr>`).join('');
  return lens('violet', GL.detect, W.detect, fill(W.detectLine, { parser: M.parser.word, version: M.parser.version }),
    `<p class="rp-proof">${icon(GL.digest)}<span>${esc(M.parser.says)}</span></p><table class="lk-table fk-mtable"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
    + `<h4>${icon(GL.plain)}<span>${esc(W.plain)}</span></h4><table class="lk-table"><tbody>${reads}</tbody></table>`
    + `<h4>${icon(GL.modelDoes)}<span>${esc(W.modelDoes)}</span></h4><ol class="rp-list">${M.model.map((/** @type {string} */ x) => `<li class="rp-item tb-row">${icon(GL.sparkle)}<span>${esc(x)}</span></li>`).join('')}</ol>`);
}

// ------------------------------------------------------------------ the dock: the coding agent's

/** @param {any} D @param {any} S */
function dock(D, S) {
  const W = D.surface.dock, m = moduleOf(D, S);
  const head = `<header>${icon(GL.sparkle)}<div><b>${esc(W.title)}</b><small>${esc(W.ask)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  if (!S.asked || !m) return `<aside class="ag-dock fk-dock" aria-label="${esc(D.shell.dock.label)}">${head}<p class="ed-note">${icon(GL.info)}<span>${esc(W.about)}</span></p><textarea class="fk-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(S.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span></aside>`;
  const beats = beatsOf(D.scenes[S.scene]).slice(0, S.at);
  const rev = revisionNow(D, S), held = holdsNow(D, S);
  const t = tallyOf(D, S);
  const step = (/** @type {string} */ id, /** @type {boolean} */ done, /** @type {string} */ g) => `<li class="rp-item tb-row${done ? ' is-done' : ''}">${icon(done ? GL.steps : g)}<span>${esc(fill(W.steps[id], { found: m.reading.found.length, model: m.reading.model.length, rule: t.rule, read: t.read, byModel: t.model }))}</span></li>`;
  const plan = `<ol class="rp-list">${step('read', true, 'eye')}${step('sej', !!rev, 'braces')}${step('parity', held, 'comparison')}${step('replace', S.approved, 'verified')}</ol>`;
  const turns = beats.filter((/** @type {any} */ b) => b.by === 'agent').map((/** @type {any} */ b) => `<li class="rp-item fk-turn">${icon(b.sej?.length ? GL.braces : GL.sparkle)}<div><span>${esc(b.say)}</span>${editsHtml(D, b, m)}</div></li>`).join('');
  const needs = needsShown(D, S).map((/** @type {any} */ n) => `<span class="chips fk-g"><span class="chip tone-violet" tabindex="0" data-t="need:${esc(n.id)}">${icon(GL.need)}<span class="chip-w">${esc(W.need)}: ${esc(n.title)}</span><span class="pop" role="tooltip"><b>${esc(n.title)}</b><span>${esc(n.what)}</span></span></span></span>`).join('');
  const R = D.surface.replace;
  const replace = held ? `<div class="rp-item fk-replace">${icon(GL.verified)}<div><b>${esc(R.head)}</b><small>${esc(fill(R.says, { sources: m.sources.length }))}</small></div>${S.approved ? `<span class="rp-done">${icon(GL.replaced)}${esc(R.replaced)}</span>` : `<span class="opts">${btn('approve:replace', `${icon(GL.approve)}<span>${esc(R.approve)}</span>`, 'act primary')}</span>`}</div>` : '';
  return `<aside class="ag-dock fk-dock" aria-label="${esc(D.shell.dock.label)}">${head}<div class="rp-item tb-row">${icon(GL.chat)}<div><b>${esc(S.form.ask ?? '')}</b></div></div><h4>${icon(GL.checklist)}<span>${esc(W.plan)}</span></h4>${plan}<ol class="rp-list fk-turns">${turns}</ol>${needs ? `<div class="fk-needs">${needs}</div>` : ''}${replace}</aside>`;
}

/** The whole page: circuit maintenance's app, its top bar, view bar and stage, the dock in the stage. @param {any} D @param {any} S */
export function shellHtml(D, S) {
  const page = S.screen === 'inspect' ? inspectScreen(D, S) : S.screen === 'ide' ? ideScreen(D, S) : S.screen === 'catalogue' ? catalogueScreen(D, S) : S.screen === 'file' ? fileScreen(D, S) : S.screen === 'doc' ? docScreen(D, S) : S.screen === 'kernel' ? kernelScreen(D, S) : files(D, S);
  return `<div id="fk" class="app fk-app">${top(D, S)}${viewbar(D, S)}<main class="stage fk-stage${S.dock ? ' has-dock' : ''}">${page}${S.dock ? (S.ide ? ideDock(D, S) : dock(D, S)) : ''}</main></div>`;
}

/** A beat begins: what it writes lands, and the SEJ pane turns to the source it wrote. @param {any} D @param {any} S @param {number} k */
export function begin(D, S, k) {
  const b = beatsOf(D.scenes[S.scene])[k];
  const wrote = b?.sej?.at(-1)?.source, s = { ...S, at: k + 1, ...(wrote ? { source: wrote } : {}) };
  return s.ide ? ideBegin(D, s, b) : s;
}
