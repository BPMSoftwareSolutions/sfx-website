// @ts-check
/**
 * Work in the repository: the foundry's IDE page, drawn from circuit maintenance's workspace engine (js/workspace.js) over the workspace
 * document (data/workspace.json) and the project it works on (data/projects). The page decides nothing: what stands, what is ready, what
 * a press does and what it shows are the engine's; this module lays them in circuit maintenance's shell, with the editor field the coding
 * agent's (editOf) and every word data/surface.json's work.
 *
 *   workPage(D, s, h)          the page: the task bar, the editor's tabs and views, the panel under it, the status line
 *   workRecord(D, s, t)        what a workspace press shows in the sidebar, or null when it isn't the workspace's
 *   workEvidence(D, e, h)      an agent's evidence about the project, or null
 *   h: the view's small parts { esc, btn, icon, guide, json, paint, line, edit, languageOf }
 */
import { fill } from '../../circuit-maintenance/js/model.js';
import { argsOf, artifactOf, copyOf, diffOf, doneOf, fieldOf, launchesOf, modesOf, outputOf, pageOf, problemsOf, projectOf, recordOf, stateOf, statusOf, terminalOf, testsOf, textOf } from '../../circuit-maintenance/js/workspace.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @typedef {{ esc: (v: any) => string, btn: (t: string, inner: string, cls?: string, label?: string) => string, icon: (g: string) => string, guide: (g: string, title: string, about?: string, cls?: string, t?: string, extra?: string) => string, json: (D: any, v: any) => string, paint: (D: any, language: string, text: string) => string, line: (D: any, language: string, text: string) => string, lines: (D: any, language: string, text: string) => string[], edit: (D: any, language: string, text: string, attrs?: string) => string, languageOf: (D: any, path: string) => string }} Parts */

/** A word of the work page's, filled. @param {any} D @param {string} k @param {Record<string, any>} [v] */
const w = (D, k, v = {}) => fill(String(k.split('.').reduce((x, p) => x?.[p], D.surface.work) ?? k), v);
/** @param {string} p */
const base = (p) => p.slice(p.lastIndexOf('/') + 1);
/** An argument's field, as the document names it. @param {any} X @param {string} input */
const fieldOfRun = (X, input) => fill(X.run.form, { input });

/**
 * @param {any} D @param {any} s @param {Parts} h
 */
export function workPage(D, s, h) {
  const X = D.workspace.doc, P = projectOf(D, X), W = stateOf(X, s);
  if (!W) return `<section class="lens fy-page"><header class="lens-head tone-info"><span class="medal">${h.icon(GL.work)}</span><div class="lens-title"><h2>${h.esc(w(D, 'empty.title'))}</h2><p>${h.esc(w(D, 'empty.line'))}</p></div></header><div class="empty fy-empty">${h.icon(GL.repository)}<p>${h.esc(w(D, 'empty.about'))}</p><span class="opts">${h.btn('view:estate', `${h.icon(GL.estate)}<span>${h.esc(w(D, 'empty.go'))}</span>`, 'act primary')}</span></div></section>`;
  const C = copyOf(D, X, s), T = X.targets;
  // The task bar: the project's own tasks, what Run runs, and Save while the open file has unsaved changes.
  const tasks = P.tasks.map((/** @type {any} */ k) => h.btn(`${T.task}:${k.id}`, `${h.icon(GL[X.tasks.kinds.find((/** @type {any} */ x) => x.id === k.kind).glyph])}<span>${h.esc(w(D, `tasks.${k.kind}`))}</span>`, 'act', w(D, `tasks.${k.kind}About`, { command: k.command, runs: k.runs }))).join('');
  // Run, beside what it runs: the build that holds launched in its consumer (building first when none holds).
  const run = projectOf(D, X).consumer ? h.btn(T.launch, `${h.icon(GL.run)}<span>${h.esc(w(D, 'run.run'))}</span>`, 'act', w(D, 'run.runAbout')) : '';
  const targets = `${run}<div class="seg fy-wtargets" role="tablist" aria-label="${h.esc(w(D, 'run.label'))}">${X.run.targets.map((/** @type {any} */ x) => h.btn(`${T.target}:${x.id}`, `${h.icon(GL[x.glyph])}<span>${h.esc(w(D, `targets.${x.id}`))}</span>`, `seg-b${W.target === x.id ? ' on' : ''}`, w(D, `targets.${x.id}About`))).join('')}</div>`;
  const save = W.file && C.unsaved.includes(W.file) ? h.btn(T.save, `${h.icon(GL.save)}<span>${h.esc(w(D, 'editor.save'))}</span>`, 'act primary', w(D, 'editor.saveAbout')) : '';
  const bar = `<div class="fy-wbar">${tasks}${targets}${save}</div>`;
  return `<div class="fy-page fy-work">${bar}<div class="fy-wmain">${editor(D, s, h)}${panel(D, s, h)}</div>${status(D, s, h)}</div>`;
}

/** The editor: its tabs, the views of the open file, and the view on. @param {any} D @param {any} s @param {Parts} h */
function editor(D, s, h) {
  const X = D.workspace.doc, W = stateOf(X, s), C = copyOf(D, X, s), T = X.targets;
  const tabs = W.tabs.map((/** @type {string} */ p) => `<span class="fy-wtab${p === W.file ? ' on' : ''}">${h.btn(`${T.tab}:${p}`, `${h.icon(areaGlyph(D, p))}<span>${h.esc(base(p))}</span>${C.unsaved.includes(p) ? `<i class="fy-dirty" title="${h.esc(w(D, 'editor.unsaved'))}"></i>` : C.changed.includes(p) ? `<i class="fy-wm">${h.esc(D.surface.explorer.marks.changed.letter)}</i>` : ''}`, `seg-b${p === W.file ? ' on' : ''}`, p)}${h.btn(`${T.close}:${p}`, h.icon(GL.close), 'tb icon-only', w(D, 'editor.close', { file: base(p) }))}</span>`).join('');
  const modes = `<div class="seg fy-wmodes" role="tablist">${modesOf(D, X, s).map((m) => h.btn(m.target, `${h.icon(GL[m.glyph])}<span>${h.esc(w(D, `modes.${m.id}.label`))}</span>`, `seg-b${m.on ? ' on' : ''}${m.ready ? '' : ' is-wait'}`, w(D, `modes.${m.id}.about`))).join('')}</div>`;
  // A file the working copy changed offers its changes against the commit, the way git shows them.
  const diff = W.file && C.changed.includes(W.file) ? h.btn(`${T.change}:${W.file}`, `${h.icon(GL.diff)}<span>${h.esc(w(D, 'editor.changes'))}</span>`, `tb${W.diff === W.file ? ' on' : ''}`, w(D, 'editor.changesAbout', { commit: C.short })) : '';
  const head = `<div class="fy-wtabs">${tabs ? `<div class="seg fy-wtabset" role="tablist" aria-label="${h.esc(w(D, 'editor.tabs'))}">${tabs}</div>` : ''}${diff}${modes}</div>`;
  return `<section class="fy-ed" aria-label="${h.esc(w(D, 'editor.label'))}">${head}<div class="fy-edbody">${editorBody(D, s, h)}</div></section>`;
}
/** The view of the open file that is on. @param {any} D @param {any} s @param {Parts} h */
function editorBody(D, s, h) {
  const X = D.workspace.doc, P = projectOf(D, X), W = stateOf(X, s), M = modesOf(D, X, s).find((m) => m.on);
  if (!W.file) return `<div class="empty fy-empty">${h.icon(GL.explorer)}<p>${h.esc(w(D, 'editor.none'))}</p></div>`;
  if (!M.ready) return need(D, s, h, M);
  if (M.id === 'preview') return preview(D, s, h);
  const lang = h.languageOf(D, W.file);
  // A changed file pressed in the status line or the changes: its diff against the commit, the way git shows it.
  if (W.diff === W.file) {
    // Each side painted whole, so a line inside a comment keeps the comment's colour, then laid out line by line.
    const kept = P.repository.kept.find((/** @type {any} */ k) => k.path === W.file).text, now = textOf(D, X, s, W.file), rows = diffOf(kept, now), was = h.lines(D, lang, kept), is = h.lines(D, lang, now);
    return `<div class="fy-diffv" aria-label="${h.esc(w(D, 'editor.diff', { commit: copyOf(D, X, s).short }))}"><p class="fy-q">${h.icon(GL.diff)} ${h.esc(w(D, 'editor.diff', { commit: copyOf(D, X, s).short }))} <code>${h.esc(W.file)}</code></p><ol class="fy-drows">${rows.map((r) => `<li class="fy-d ${r.kind}"><i>${r.a ?? ''}</i><i>${r.b ?? ''}</i><b>${r.kind === 'add' ? '+' : r.kind === 'del' ? '−' : ''}</b><code>${r.kind === 'del' ? was[/** @type {number} */ (r.a) - 1] : is[/** @type {number} */ (r.b) - 1]}</code></li>`).join('')}</ol></div>`;
  }
  const text = textOf(D, X, s, W.file), n = text.split('\n').length, field = fieldOf(X, W.file);
  const gutter = Array.from({ length: n }, (_, i) => `<i${W.line === i + 1 ? ' class="on"' : ''}>${i + 1}</i>`).join('');
  const hl = W.line ? `<span class="fy-hl" style="--line: ${W.line}"></span>` : '';
  return `<div class="fy-src" data-line="${W.line ?? ''}"><div class="fy-gut" aria-hidden="true">${gutter}</div><div class="fy-code">${hl}${h.edit(D, lang, text, `data-t="input:${h.esc(field)}" data-form="${h.esc(field)}" data-live="1" aria-label="${h.esc(W.file)}"`)}</div></div>`;
}
/** A view whose need isn't met: what would meet it, and the press that does. @param {any} D @param {any} s @param {Parts} h @param {any} M */
function need(D, s, h, M) {
  const X = D.workspace.doc, P = projectOf(D, X), A = artifactOf(D, X, s);
  const why = M.needs === 'artifact' ? A.why : M.needs;
  const build = P.tasks.find((/** @type {any} */ k) => k.kind === X.tasks.artifact.task);
  const act = M.needs === 'artifact' ? h.btn(`${X.targets.task}:${build.id}`, `${h.icon(GL.build)}<span>${h.esc(w(D, 'tasks.build'))}</span>`, 'act primary', w(D, 'tasks.buildAbout', { command: build.command, runs: build.runs })) : '';
  return `<div class="empty fy-empty">${h.icon(GL[M.glyph])}<p><b>${h.esc(w(D, `needs.${why}.title`))}</b> ${h.esc(w(D, `needs.${why}.line`))}</p>${act ? `<span class="opts">${act}</span>` : ''}</div>`;
}
/**
 * What the build that holds supplies to run, running: for a library, its consumer's page with its host (Stop, Restart), the call Run makes
 * with its arguments, the page as it renders now, and what the last launch observed; else the files the build wrote, by digest.
 * @param {any} D @param {any} s @param {Parts} h
 */
function preview(D, s, h) {
  const X = D.workspace.doc, A = artifactOf(D, X, s), d = /** @type {any} */ (A.done), C = projectOf(D, X).consumer, T = X.targets;
  if (C) {
    const a = /** @type {any} */ (argsOf(D, X, s)), pg = /** @type {any} */ (pageOf(D, X, s)), entry = d.run.emitted.find((/** @type {any} */ e) => e.path === C.entry);
    const host = `<div class="fy-host"><span class="chip tone-${pg.host === 'running' ? 'green' : 'info'}">${h.icon(GL.preview)}<span class="chip-w">${h.esc(w(D, `run.host.${pg.host}`))}</span></span>${h.btn(`${T.ran}:${d.i}`, `<code>${h.esc(C.entry)}</code><small>${h.esc(entry.digest.slice(0, 19))}…</small>`, 'fy-link', w(D, 'terminal.record'))}<small>${h.esc(w(D, 'run.page', { page: C.id, isolation: C.host.isolation }))}</small><span class="opts">${pg.host === 'running' ? h.btn(`${T.host}:stop`, `${h.icon(GL.exit)}<span>${h.esc(w(D, 'run.stop'))}</span>`, 'act', w(D, 'run.stopAbout')) : ''}${pg.restartable ? h.btn(`${T.host}:restart`, `${h.icon(GL.restart)}<span>${h.esc(w(D, 'run.restart'))}</span>`, 'act', w(D, 'run.restartAbout')) : ''}</span></div>`;
    const input = (/** @type {any} */ i) => i.kind === 'number'
      ? `<label class="fy-arg"><span>${h.esc(i.name)}</span><input class="fy-num" type="number" data-t="input:${h.esc(`${fieldOfRun(X, i.name)}`)}" data-form="${h.esc(fieldOfRun(X, i.name))}" value="${h.esc(a.args[i.name] ?? '')}" aria-label="${h.esc(i.name)}"></label>`
      : i.kind === 'target' ? `<span class="fy-arg"><span>${h.esc(i.name)}</span><span class="seg">${C.targets.map((/** @type {any} */ x) => h.btn(`${T.arg}:${i.name}:${x.id}`, `<code>${h.esc(x.id)}</code>`, `seg-b${a.args[i.name] === x.id ? ' on' : ''}`, w(D, x.finds ? 'run.finds' : 'run.findsNone', { target: x.id }))).join('')}</span></span>`
      : `<span class="fy-arg"><span>${h.esc(i.name)}</span><code>${h.esc(JSON.stringify(a.args[i.name]))}</code></span>`;
    const call = `<div class="fy-callbar"><code class="fy-op">${h.esc(a.op.export)}(</code>${a.op.inputs.map(input).join('<code>,</code>')}<code>)</code></div>`;
    const svg = `<svg class="fy-pagev" viewBox="${h.esc(pg.viewBox)}" role="img" aria-label="${h.esc(w(D, 'run.pageLabel', { page: C.id }))}">${[...pg.marks, pg.element].map((/** @type {any} */ m) => `<${m.tag} ${m.attributes.map((/** @type {string[]} */ [k, v]) => `${h.esc(k)}="${h.esc(v)}"`).join(' ')}/>`).join('')}</svg>`;
    const L = pg.last;
    const seen = !L ? `<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, 'run.none'))}</span></p>`
      : !L.launch ? `<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, 'run.notRecorded'))}</span></p>`
      : `<div class="fy-seen">${h.btn(`${T.launched}:${L.i}`, `${h.icon(GL.done)}<span>${h.esc(w(D, 'run.returned'))}</span><code>${h.esc(JSON.stringify(L.launch.observed.result))}</code>`, 'fy-link', w(D, 'run.record'))}<span class="fy-sk">${h.esc(w(D, 'run.changed'))}</span><code>${h.esc(L.launch.observed.changes.join(', ') || '—')}</code><span class="fy-sk">${h.esc(w(D, 'run.after'))}</span><code>${L.launch.observed.attributes.map((/** @type {string[]} */ [k, v]) => `${h.esc(k)}="${h.esc(v)}"`).join(' ')}</code><span class="fy-sk">${h.esc(w(D, 'run.logs'))}</span><span>${h.esc(L.launch.observed.logs.join(' ') || w(D, 'run.noLogs'))}</span></div>`;
    return `<div class="fy-wrun">${host}${call}<div class="fy-pageframe" style="--fy-page: ${h.esc(C.page.background)}">${svg}</div>${seen}</div>`;
  }
  return `<div class="fy-wart"><p class="fy-q">${h.icon(GL.artifact)} ${h.esc(w(D, 'needs.held.title'))} ${h.btn(`${X.targets.ran}:${d.i}`, `<code>${h.esc(d.task.command)}</code>`, 'fy-link', w(D, 'terminal.record'))}</p><p>${h.esc(w(D, 'needs.held.line'))}</p><ul class="fy-emit">${d.run.emitted.map((/** @type {any} */ e) => `<li>${h.icon(GL.emitted)}<code>${h.esc(e.path)}</code><small>${h.esc(e.digest.slice(0, 19))}… · ${e.bytes} B</small></li>`).join('')}</ul></div>`;
}

/** The panel under the editor: its tabs, and the tab on. @param {any} D @param {any} s @param {Parts} h */
function panel(D, s, h) {
  const X = D.workspace.doc, W = stateOf(X, s), T = X.targets, probs = problemsOf(D, X, s), tests = testsOf(D, X, s);
  const count = /** @type {Record<string, number>} */ ({ problems: probs.length, tests: tests?.cases.length ?? 0 });
  const tabs = X.panel.tabs.map((/** @type {any} */ x) => h.btn(`${T.panel}:${x.id}`, `${h.icon(GL[x.glyph])}<span>${h.esc(w(D, `panel.${x.id}`))}</span>${count[x.id] ? `<i class="fy-pc${x.id === 'problems' ? ' bad' : ''}">${count[x.id]}</i>` : ''}`, `seg-b${W.shown && W.panel === x.id ? ' on' : ''}`)).join('');
  const toggle = h.btn(`${T.panel}:`, h.icon(W.shown ? GL.collapsed : GL.expanded), 'tb icon-only', w(D, W.shown ? 'panel.hide' : 'panel.show'));
  const body = !W.shown ? '' : W.panel === 'terminal' ? terminal(D, s, h) : W.panel === 'problems' ? problems(D, s, h) : W.panel === 'output' ? output(D, s, h) : testsHtml(D, s, h);
  return `<section class="fy-bottom${W.shown ? '' : ' is-shut'}" aria-label="${h.esc(w(D, 'panel.label'))}"><header class="fy-ptabs"><div class="seg" role="tablist">${tabs}</div>${toggle}</header>${W.shown ? `<div class="fy-pbody">${body}</div>` : ''}</section>`;
}
/** @param {any} D @param {string} id @param {Parts} h */
const none = (D, id, h) => `<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, `panel.empty.${id}`))}</span></p>`;
/** The terminal: the environment the tasks run in, then each command in its folder and what it printed. @param {any} D @param {any} s @param {Parts} h */
function terminal(D, s, h) {
  const X = D.workspace.doc, P = projectOf(D, X), lines = terminalOf(D, X, s);
  if (!lines.length) return none(D, 'terminal', h);
  const id = `<p class="fy-tid">${h.icon(GL.toolchain)}${P.toolchain.map((/** @type {any} */ t) => `<code>${h.esc(t.id)} ${h.esc(t.version)}</code>`).join('')}</p>`;
  const rows = lines.map((l) => l.kind === 'command' ? `<li class="fy-tcmd"><span class="fy-prompt">${h.esc(l.folder)}&gt;</span> <b>${h.esc(l.text)}</b> <small class="fy-trev">${h.esc(w(D, 'terminal.rev', { rev: l.rev }))}</small></li>` : l.kind === 'unrecorded' ? `<li class="fy-texit">${h.btn(`${X.targets.ran}:${l.ran}`, `${h.icon(GL.note)}<span>${h.esc(w(D, 'terminal.unrecorded'))}</span>`, 'fy-link', w(D, 'terminal.record'))}</li>` : l.kind === 'exit' ? `<li class="fy-texit ${l.exit === 0 ? 'ok' : 'bad'}">${h.btn(`${X.targets.ran}:${l.ran}`, `${h.icon(l.exit === 0 ? GL.done : GL.failed)}<span>${h.esc(w(D, 'terminal.exit', { code: l.exit }))}</span>`, 'fy-link', w(D, 'terminal.record'))}</li>` : `<li><code>${h.esc(l.text)}</code></li>`).join('');
  return `${id}<ol class="fy-term">${rows}</ol>`;
}
/** The problems of the last build on this revision, each a link to its line, with the fix the project holds for it. @param {any} D @param {any} s @param {Parts} h */
function problems(D, s, h) {
  const X = D.workspace.doc, list = problemsOf(D, X, s);
  if (!list.length) return none(D, 'problems', h);
  return `<ol class="fy-probs">${list.map((d, i) => `<li class="fy-prob ${d.severity}">${h.btn(`${X.targets.problem}:${i}`, `${h.icon(GL.problems)}<b>${h.esc(d.code)}</b><span>${h.esc(d.says)}</span><small>${h.esc(d.file)}:${d.line}${d.reported ? '' : ` · ${h.esc(w(D, 'problems.placed', { file: d.file }))}`}</small>`, 'fy-pline', w(D, 'problems.open', { file: d.file, line: d.line }))}${d.fix ? h.btn(`${X.targets.attach}:${d.fix.id}`, `${h.icon(GL.attach)}<span>${h.esc(w(D, 'problems.fix'))}</span>`, 'act', w(D, 'problems.fixAbout', { path: d.fix.path, as: d.fix.named.as, file: d.fix.named.file, line: d.fix.named.line })) : ''}</li>`).join('')}</ol>`;
}
/** The working copy's own log. @param {any} D @param {any} s @param {Parts} h */
function output(D, s, h) {
  const X = D.workspace.doc, lines = outputOf(D, X, s);
  if (!lines.length) return none(D, 'output', h);
  return `<ol class="fy-term">${lines.map((l) => l.kind === 'command' ? `<li class="fy-tcmd"><b>${h.esc(l.text)}</b></li>` : l.kind === 'attach' ? `<li class="fy-tattach">${h.icon(GL.attach)}<span>${h.esc(w(D, 'output.attached', { path: l.text }))}</span><small>${h.esc(String(l.digest).slice(0, 19))}…</small></li>` : `<li><code>${h.esc(l.text)}</code></li>`).join('')}</ol>`;
}
/** The last test run's cases. @param {any} D @param {any} s @param {Parts} h */
function testsHtml(D, s, h) {
  const X = D.workspace.doc, t = testsOf(D, X, s);
  if (!t) return none(D, 'tests', h);
  const passed = t.cases.filter((/** @type {any} */ c) => c.passed).length;
  return `<p class="fy-tsum">${h.btn(`${X.targets.ran}:${t.done.i}`, `${h.icon(passed === t.cases.length ? GL.done : GL.failed)}<span>${h.esc(w(D, 'tests.summary', { passed, n: t.cases.length }))}</span>`, 'fy-link', w(D, 'terminal.record'))}</p><ol class="fy-tests">${t.cases.map((/** @type {any} */ c) => `<li class="${c.passed ? 'ok' : 'bad'}">${h.icon(c.passed ? GL.done : GL.failed)}<span>${h.esc(c.name)}</span><small>${h.esc(c.file)}:${c.line}</small></li>`).join('')}</ol>`;
}

/** The status line: what will run and where. @param {any} D @param {any} s @param {Parts} h */
function status(D, s, h) {
  const X = D.workspace.doc;
  const word = (/** @type {any} */ x) => {
    if (x.id === 'copy') return w(D, `copies.${x.value}`);
    if (x.id === 'changes') return x.value.unsaved || x.value.changed ? w(D, 'status.changes', x.value) : w(D, 'status.clean');
    if (x.id === 'location') return w(D, `status.location.${x.value ?? 'none'}`);
    if (x.id === 'artifact') return w(D, `status.artifact.${x.value}`);
    if (x.id === 'target') return w(D, `targets.${x.value}`);
    return String(x.value);
  };
  return `<footer class="fy-wstatus">${statusOf(D, X, s).map((x) => h.btn(x.target, `${h.icon(GL[x.glyph])}<span>${h.esc(word(x))}</span>`, `fy-sitem${x.tone ? ` tone-${x.tone}` : ''}${s.focus === x.target ? ' on' : ''}`, w(D, `status.about.${x.id}`))).join('')}</footer>`;
}

/** The glyph of the area a file is placed in, as the explorer draws it. @param {any} D @param {string} p */
const areaGlyph = (D, p) => projectOf(D, D.workspace.doc).areas.find((/** @type {any} */ a) => new RegExp(a.match).test(p))?.glyph ?? GL.folder;

/**
 * What a workspace press shows in the sidebar: the record it is drawn from, at its pointer, whole → { glyph, label, title, pointer,
 * members }, or null when the press isn't the workspace's. @param {any} D @param {any} s @param {string} t
 */
export function workRecord(D, s, t) {
  const X = D.workspace.doc, r = recordOf(D, X, s, t);
  if (!r) return null;
  const K = D.surface.work.records[r.kind];
  return { glyph: K.glyph, label: K.label, title: r.title, pointer: r.pointer, members: r.members };
}

/**
 * An agent's evidence about the project: a file's lines in colour, the commit, a build's emitted file, the environment file it holds.
 * @param {any} D @param {any} e @param {Parts} h
 */
export function workEvidence(D, e, h) {
  const X = D.workspace?.doc;
  if (!X || !String(e.kind).startsWith('work-')) return null;
  const P = projectOf(D, X), K = D.surface.evidence.kinds[e.kind], doc = fill(X.record.project, { id: P.id });
  const head = (/** @type {Record<string, any>} */ v, /** @type {string} */ at) => `<p class="fy-q">${h.icon(K.glyph)} ${h.esc(fill(K.label, v))} <code>${h.esc(`${doc} ${at}`)}</code></p>`;
  if (e.kind === 'work-lines') {
    const k = P.repository.kept.find((/** @type {any} */ x) => x.path === e.file), lines = k.text.split('\n').slice(e.first - 1, e.last);
    return `<div class="fy-ev">${head(e, `/repository/kept/${P.repository.kept.indexOf(k)}`)}<pre class="sej-out fy-evlines">${lines.map((/** @type {string} */ l, /** @type {number} */ i) => `<i>${e.first + i}</i>${h.line(D, h.languageOf(D, e.file), l)}`).join('\n')}</pre></div>`;
  }
  if (e.kind === 'work-commit') return `<div class="fy-ev">${head(e, '/repository')}${h.json(D, { commit: P.repository.commit, message: P.repository.message, author: P.repository.author, committed: P.repository.committed })}</div>`;
  if (e.kind === 'work-emitted') {
    const run = P.runs.find((/** @type {any} */ r) => r.id === e.run), f = run.emitted.find((/** @type {any} */ x) => x.path === e.path), text = D.workspace.emitted[f.kept] ?? '';
    return `<div class="fy-ev">${head({ ...e, exit: run.exit }, `/runs/${P.runs.indexOf(run)}/emitted/${run.emitted.indexOf(f)}`)}<pre class="sej-out fy-evlines">${text.split('\n').slice(0, e.lines).map((/** @type {string} */ l, /** @type {number} */ i) => `<i>${i + 1}</i>${h.line(D, h.languageOf(D, e.path), l)}`).join('\n')}</pre></div>`;
  }
  if (e.kind === 'work-environment') {
    const x = P.environment.find((/** @type {any} */ v) => v.id === e.id);
    return `<div class="fy-ev">${head({ ...e, path: x.path }, `/environment/${P.environment.indexOf(x)}`)}${h.json(D, { path: x.path, named: x.named, digest: x.digest, text: JSON.parse(x.text) })}</div>`;
  }
  return null;
}

/** The runs done, for a scene's checks. @param {any} D @param {any} s */
export const workDone = (D, s) => doneOf(D, D.workspace.doc, s);
