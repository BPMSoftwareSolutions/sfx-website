// @ts-check
/**
 * Working in a repository, from its contract (contracts/workspace.draft.schema.json): the one engine every design and sfx-platform play
 * an engineering workspace with. It names no repository, file, task, tool or glyph: what the workspace draws and does is the workspace
 * document's (X), and the project it works on is the page's data (D, at X.project, held to the contract's project). Pure: a page draws
 * the models it gives with its own parts, and applies the state it gives. Its own state is one member of the page's (X.state); a file's
 * draft is the page's form, at X.form, as typed.
 *
 *   projectOf(D, X) · stateOf(X, s) · opened(X, P)          the project, the workspace's state, the state it opens with
 *   textOf(D, X, s, path)                                    a file as the editor holds it: its draft, else as saved, else as the commit has it
 *   copyOf(D, X, s)                                          the working copy: remote or the working tree, its branch, commit and revision, and
 *                                                            the files unsaved, changed against the commit and untracked
 *   runFor(P, task, attached) · doneOf(D, X, s)              the recorded run a task plays with what is attached; every run done, in order
 *   artifactOf(D, X, s)                                      what Run would run: the last build, if it held on the working revision as it stands
 *   problemsOf(D, X, s) · testsOf(D, X, s)                   the last build's diagnostics on this revision, each with the fix the project
 *                                                            holds for it; the last test run's cases
 *   terminalOf(D, X, s) · outputOf(D, X, s)                  each task's command, folder, environment and output; the working copy's own log
 *   statusOf(D, X, s) · modesOf(D, X, s)                     the status line; the editor's views of the selection, each with whether its need is met
 *   diffOf(a, b)                                             two texts, line by line: { kind: same | add | del, a?, b?, text }
 *   pressOf(D, X, s, t)                                      a press → { state, select? } (select: the target whose record shows), else null
 *   targetsOf(D, X, s) · keyOf(D, X, ev)                     every target the workspace draws; the target a key event presses
 *   recordOf(D, X, s, t)                                     what a press shows: its title, pointer and members
 *   workspaceFindings(D, X, o)                               the document held to its contract over the project: o { panels, roles }
 */

/** @param {any} o @param {string} p */
const at = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
/** @param {string} s @param {Record<string, any>} v */
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : String(v[k])));
/** @param {string} t */
const split = (t) => { const i = t.indexOf(':'); return i < 0 ? { kind: t, key: '' } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };

/** The project the workspace works on. @param {any} D @param {any} X */
export const projectOf = (D, X) => at(D, X.project);
/** The workspace's own state, absent until the repository is opened for work. @param {any} X @param {any} s */
export const stateOf = (X, s) => s?.[X.state] ?? null;
/** A file's editor field. @param {any} X @param {string} path */
export const fieldOf = (X, path) => fill(X.form, { path });
/** The state the workspace opens with: the provider's snapshot, nothing made, nothing run. @param {any} X @param {any} P */
export const opened = (X, P) => ({ repo: P.repository.id, tabs: /** @type {string[]} */ ([]), file: /** @type {string | null} */ (null), line: /** @type {number | null} */ (null), mode: X.editor.first, panel: X.panel.first, shown: true, made: false, installed: false, saved: /** @type {Record<string, string>} */ ({}), attached: /** @type {string[]} */ ([]), rev: 0, ran: /** @type {{ run: string, rev: number }[]} */ ([]), target: X.run.first, diff: /** @type {string | null} */ (null) });

/** A file as the commit has it (the page's data keeps each kept file's text). @param {any} P @param {string} path */
const committed = (P, path) => P.repository.kept.find((/** @type {any} */ k) => k.path === path)?.text ?? null;
/** A file as saved in the working tree, else as the commit has it. @param {any} P @param {any} W @param {string} path */
const savedText = (P, W, path) => W?.saved?.[path] ?? committed(P, path);
/** @param {any} D @param {any} X @param {any} s @param {string} path */
export function textOf(D, X, s, path) {
  const P = projectOf(D, X), W = stateOf(X, s), f = s.form?.[fieldOf(X, path)];
  return f ?? savedText(P, W, path);
}

/** The recorded run a task plays: the one whose environment is what is attached, else the most of it that holds. @param {any} P @param {string} task @param {string[]} attached */
export function runFor(P, task, attached) {
  const has = new Set(attached), of = P.runs.filter((/** @type {any} */ r) => r.task === task && r.with.every((/** @type {string} */ e) => has.has(e)));
  return of.sort((/** @type {any} */ a, /** @type {any} */ b) => b.with.length - a.with.length)[0] ?? null;
}
/** Every run done, in order, each with its task and the revision it ran on. @param {any} D @param {any} X @param {any} s */
export function doneOf(D, X, s) {
  const P = projectOf(D, X), W = stateOf(X, s);
  return (W?.ran ?? []).map((/** @type {any} */ r, /** @type {number} */ i) => { const run = P.runs.find((/** @type {any} */ x) => x.id === r.run); return { i, run, rev: r.rev, task: P.tasks.find((/** @type {any} */ t) => t.id === run.task) }; });
}
/** The last run done of a task kind. @param {any} D @param {any} X @param {any} s @param {string} kind */
const lastOf = (D, X, s, kind) => doneOf(D, X, s).filter((d) => d.task.kind === kind).at(-1) ?? null;

/** The working copy as it stands. @param {any} D @param {any} X @param {any} s */
export function copyOf(D, X, s) {
  const P = projectOf(D, X), W = stateOf(X, s);
  const files = P.repository.files;
  const unsaved = files.filter((/** @type {string} */ p) => { const f = s.form?.[fieldOf(X, p)]; return f != null && f !== savedText(P, W, p); });
  const changed = files.filter((/** @type {string} */ p) => W?.saved?.[p] != null && W.saved[p] !== committed(P, p));
  const made = !!W && (W.made || unsaved.length > 0);
  const emitted = [...new Set(doneOf(D, X, s).flatMap((d) => d.run.emitted.map((/** @type {any} */ e) => e.path)))];
  const untracked = made && W.installed ? [...P.dependencies.untracked, ...emitted] : [];
  return { kind: made ? 'worktree' : 'remote', made, installed: !!W?.installed, branch: P.repository.ref, commit: P.repository.commit, short: P.repository.commit.slice(0, X.look.commit), unsaved, changed, untracked, rev: W?.rev ?? 0, attached: W?.attached ?? [] };
}

/** What Run would run: the last build, when it held, on the working revision as it stands. @param {any} D @param {any} X @param {any} s */
export function artifactOf(D, X, s) {
  const A = X.tasks.artifact, last = lastOf(D, X, s, A.task), W = stateOf(X, s);
  if (!last) return { done: null, why: 'none' };
  if (last.run.exit !== A.exit) return { done: last, why: 'failed' };
  if (last.rev !== W.rev) return { done: last, why: 'stale' };
  return { done: last, why: 'held' };
}

/** The diagnostics of the last build on this revision, each with what the project holds that would fix it. @param {any} D @param {any} X @param {any} s */
export function problemsOf(D, X, s) {
  const P = projectOf(D, X), last = lastOf(D, X, s, X.tasks.artifact.task), W = stateOf(X, s);
  if (!last || last.rev !== W.rev) return [];
  return last.run.diagnostics.map((/** @type {any} */ d, /** @type {number} */ i) => ({ ...d, i, ran: last.i, fix: P.environment.find((/** @type {any} */ e) => e.named.file === d.file && e.named.line === d.line && !W.attached.includes(e.id)) ?? null }));
}
/** The last test run's cases. @param {any} D @param {any} X @param {any} s */
export function testsOf(D, X, s) {
  const last = lastOf(D, X, s, 'test');
  return last ? { done: last, cases: last.run.tests ?? [] } : null;
}

/** The terminal: before the first task, the dependencies resolved; then each task as run, its command in its folder, and what it printed. @param {any} D @param {any} X @param {any} s */
export function terminalOf(D, X, s) {
  const P = projectOf(D, X), W = stateOf(X, s), out = [];
  if (!W?.installed) return [];
  out.push({ kind: 'command', folder: P.worktree.folder, text: P.dependencies.command }, ...P.dependencies.output.map((/** @type {string} */ t) => ({ kind: 'out', text: t })));
  for (const d of doneOf(D, X, s)) out.push({ kind: 'command', folder: P.worktree.folder, text: d.task.command, ran: d.i, exit: d.run.exit }, ...d.run.output.map((/** @type {string} */ t) => ({ kind: 'out', text: t, ran: d.i })), { kind: 'exit', exit: d.run.exit, ran: d.i });
  return out;
}
/** The working copy's own log: the working tree made, and each environment file attached. @param {any} D @param {any} X @param {any} s */
export function outputOf(D, X, s) {
  const P = projectOf(D, X), W = stateOf(X, s), C = copyOf(D, X, s), out = [];
  if (!C.made) return [];
  out.push(...P.worktree.commands.map((/** @type {string} */ t) => ({ kind: 'command', text: t })), ...P.worktree.output.map((/** @type {string} */ t) => ({ kind: 'out', text: t })));
  for (const id of W.attached) { const e = P.environment.find((/** @type {any} */ x) => x.id === id); out.push({ kind: 'attach', text: e.path, digest: e.digest }); }
  return out;
}

/** The status line, in the document's order. @param {any} D @param {any} X @param {any} s */
export function statusOf(D, X, s) {
  const P = projectOf(D, X), W = stateOf(X, s), C = copyOf(D, X, s), A = artifactOf(D, X, s);
  /** @type {Record<string, any>} */ const v = {
    copy: { value: C.kind, glyph: X.copies[C.kind].glyph },
    branch: { value: C.branch },
    commit: { value: C.short },
    changes: { value: { unsaved: C.unsaved.length, changed: C.changed.length, untracked: C.untracked.length }, tone: C.unsaved.length ? 'gold' : C.changed.length ? 'blue' : '' },
    location: { value: C.made ? P.worktree.location : null },
    artifact: { value: A.why, tone: A.why === 'held' ? 'green' : A.why === 'failed' ? 'red' : A.why === 'stale' ? 'gold' : '' },
    target: { value: W?.target ?? X.run.first },
  };
  return X.status.map((/** @type {any} */ x) => ({ id: x.id, glyph: v[x.id].glyph ?? x.glyph, value: v[x.id].value, tone: v[x.id].tone ?? '', target: `${X.targets.status}:${x.id}` }));
}
/** The editor's views of the selection, each with whether its need is met. @param {any} D @param {any} X @param {any} s */
export function modesOf(D, X, s) {
  const W = stateOf(X, s), held = artifactOf(D, X, s).why === 'held';
  return X.editor.modes.map((/** @type {any} */ m) => ({ ...m, on: W?.mode === m.id, ready: m.needs === 'nothing' || (m.needs === 'artifact' ? held : !!W?.transformed?.[W.file ?? '']), target: `${X.targets.mode}:${m.id}` }));
}

/**
 * Two texts, line by line, as a diff draws them: the lines both keep, and what was taken out and put in.
 * @param {string} a @param {string} b @returns {{ kind: 'same' | 'add' | 'del', a?: number, b?: number, text: string }[]}
 */
export function diffOf(a, b) {
  const x = a.split('\n'), y = b.split('\n'), n = x.length, m = y.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  /** @type {{ kind: 'same' | 'add' | 'del', a?: number, b?: number, text: string }[]} */ const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) { out.push({ kind: 'same', a: i + 1, b: j + 1, text: x[i] }); i++; j++; }
    else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { out.push({ kind: 'add', b: j + 1, text: y[j] }); j++; }
    else { out.push({ kind: 'del', a: i + 1, text: x[i] }); i++; }
  }
  return out;
}

/** The state with a file open in the editor. @param {any} W @param {string} path @param {number | null} [line] */
const opening = (W, path, line = null) => ({ ...W, tabs: W.tabs.includes(path) ? W.tabs : [...W.tabs, path], file: path, line, diff: W.diff === path ? path : null });
/** The working tree made, once, and the dependencies resolved before a task first runs. @param {any} W @param {boolean} task */
const making = (W, task) => ({ ...W, made: true, installed: W.installed || task });

/**
 * A press of the workspace's target → { state: the page state's members that change, select?: the target whose record the sidebar shows
 * (null lets go) }, else null when it isn't the workspace's.
 * @param {any} D @param {any} X @param {any} s @param {string} t
 * @returns {{ state: Record<string, any>, select?: string | null } | null}
 */
export function pressOf(D, X, s, t) {
  const T = X.targets, P = projectOf(D, X), { kind, key } = split(t), W = stateOf(X, s);
  const set = (/** @type {any} */ w, /** @type {any} */ more = {}) => ({ state: { [X.state]: w, ...more } });
  if (kind === T.open) return key === P.repository.id ? set(W ?? opened(X, P)) : null;
  if (!W) return null;
  if (kind === T.tab) return P.repository.files.includes(key) ? set(opening(W, key)) : null;
  if (kind === T.close) { const tabs = W.tabs.filter((/** @type {string} */ p) => p !== key); return set({ ...W, tabs, file: W.file === key ? tabs.at(-1) ?? null : W.file, diff: W.diff === key ? null : W.diff, line: null }); }
  if (kind === T.mode) return X.editor.modes.some((/** @type {any} */ m) => m.id === key) ? set({ ...W, mode: key }) : null;
  if (kind === T.panel) return X.panel.tabs.some((/** @type {any} */ p) => p.id === key) ? set({ ...W, panel: key, shown: true }) : key === '' ? set({ ...W, shown: !W.shown }) : null;
  if (kind === T.task) {
    const task = P.tasks.find((/** @type {any} */ x) => x.id === key), run = task ? runFor(P, task.id, W.attached) : null;
    if (!run) return null;
    const w = making(W, true), held = run.exit === 0;
    return set({ ...w, ran: [...w.ran, { run: run.id, rev: w.rev }], panel: X.panel.shows?.[held ? 'held' : 'failed'] ?? w.panel, shown: true });
  }
  if (kind === T.problem) { const d = problemsOf(D, X, s)[Number(key)]; return d ? { ...set({ ...opening(W, d.file, d.line), mode: X.editor.first }), select: s.focus === t ? null : t } : null; }
  if (kind === T.save) {
    const path = W.file, draft = path ? s.form?.[fieldOf(X, path)] : null;
    if (!path) return null;
    const form = { ...s.form }; delete form[fieldOf(X, path)];
    if (draft == null) return set(making(W, false), { form });
    const moved = draft !== savedText(P, W, path);
    return set({ ...making(W, false), saved: { ...W.saved, [path]: draft }, rev: W.rev + (moved ? 1 : 0) }, { form });
  }
  if (kind === T.attach) { const e = P.environment.find((/** @type {any} */ x) => x.id === key); return e && !W.attached.includes(key) ? { ...set({ ...making(W, false), attached: [...W.attached, key], rev: W.rev + 1 }), select: t } : e ? { state: {}, select: s.focus === t ? null : t } : null; }
  if (kind === T.target) return X.run.targets.some((/** @type {any} */ x) => x.id === key) ? set({ ...W, target: key }) : null;
  if (kind === T.change) return P.repository.files.includes(key) ? set({ ...opening(W, key), diff: W.diff === key && W.file === key ? null : key, mode: X.editor.first }) : null;
  if (kind === T.status || kind === T.ran) return { state: {}, select: s.focus === t ? null : t };
  return null;
}

/** Every target the workspace draws. @param {any} D @param {any} X @param {any} s */
export function targetsOf(D, X, s) {
  const T = X.targets, P = projectOf(D, X), W = stateOf(X, s), out = new Set();
  if (!W) return out;
  const C = copyOf(D, X, s);
  for (const p of P.repository.files) out.add(`${T.tab}:${p}`);
  for (const p of W.tabs) out.add(`${T.close}:${p}`);
  for (const m of X.editor.modes) out.add(`${T.mode}:${m.id}`);
  for (const p of X.panel.tabs) out.add(`${T.panel}:${p.id}`);
  out.add(`${T.panel}:`);
  for (const k of P.tasks) out.add(`${T.task}:${k.id}`);
  problemsOf(D, X, s).forEach((d, i) => { out.add(`${T.problem}:${i}`); if (d.fix) out.add(`${T.attach}:${d.fix.id}`); });
  if (W.file) out.add(T.save);
  for (const x of X.status) out.add(`${T.status}:${x.id}`);
  for (const x of X.run.targets) out.add(`${T.target}:${x.id}`);
  for (const d of doneOf(D, X, s)) out.add(`${T.ran}:${d.i}`);
  for (const p of C.changed) out.add(`${T.change}:${p}`);
  return out;
}

/** The target a key event presses, by the document's keys. @param {any} D @param {any} X @param {{ key: string, ctrlKey: boolean, metaKey?: boolean, shiftKey: boolean }} ev */
export function keyOf(D, X, ev) {
  const k = X.keys.find((/** @type {any} */ x) => x.chord.key.toLowerCase() === ev.key.toLowerCase() && !!x.chord.ctrl === (ev.ctrlKey || !!ev.metaKey) && !!x.chord.shift === ev.shiftKey);
  if (!k) return null;
  if (k.press === 'save') return X.targets.save;
  if (k.press === 'panel') return `${X.targets.panel}:`;
  const task = projectOf(D, X).tasks.find((/** @type {any} */ t) => t.kind === k.press);
  return task ? `${X.targets.task}:${task.id}` : null;
}

/** What a press shows in the sidebar: its title, the pointer it is read at and its members. @param {any} D @param {any} X @param {any} s @param {string} t */
export function recordOf(D, X, s, t) {
  const T = X.targets, P = projectOf(D, X), { kind, key } = split(t), doc = fill(X.record.project, { id: P.id }), C = copyOf(D, X, s);
  if (kind === T.ran) {
    const d = doneOf(D, X, s)[Number(key)];
    if (!d) return null;
    const ri = P.runs.indexOf(d.run);
    return { kind: 'ran', title: d.task.command, pointer: `${doc} /runs/${ri}`, members: { command: d.task.command, runs: d.task.runs, folder: P.worktree.folder, environment: Object.fromEntries(P.toolchain.map((/** @type {any} */ x) => [x.id, x.version])), attached: d.run.with, lock: P.dependencies.lock.digest, exit: d.run.exit, diagnostics: d.run.diagnostics, emitted: d.run.emitted, revision: d.rev, from: d.run.from } };
  }
  if (kind === T.problem) {
    const d = problemsOf(D, X, s)[Number(key)];
    if (!d) return null;
    const run = doneOf(D, X, s)[d.ran].run;
    return { kind: 'problem', title: `${d.code} ${d.file}:${d.line}`, pointer: `${doc} /runs/${P.runs.indexOf(run)}/diagnostics/${d.i}`, members: { code: d.code, severity: d.severity, says: d.says, file: d.file, line: d.line, reported: d.reported, ...(d.fix ? { fix: { path: d.fix.path, named: d.fix.named, digest: d.fix.digest, text: JSON.parse(d.fix.text) } } : {}) } };
  }
  if (kind === T.attach) {
    const e = P.environment.find((/** @type {any} */ x) => x.id === key);
    return e ? { kind: 'attach', title: e.path, pointer: `${doc} /environment/${P.environment.indexOf(e)}`, members: { path: e.path, named: e.named, digest: e.digest, text: JSON.parse(e.text), from: e.from } } : null;
  }
  if (kind === T.status) {
    const by = /** @type {Record<string, () => any>} */ ({
      copy: () => ({ pointer: `${doc} /worktree`, members: { kind: C.kind, ...(C.made ? { folder: P.worktree.folder, commands: P.worktree.commands, from: P.worktree.from } : { provider: P.repository.provider, capability: P.repository.capability, taken: P.repository.taken, by: P.repository.by }) } }),
      branch: () => ({ pointer: `${doc} /repository/ref`, members: { ref: P.repository.ref, commit: P.repository.commit, pinned: C.made } }),
      commit: () => ({ pointer: `${doc} /repository/commit`, members: { commit: P.repository.commit, message: P.repository.message, author: P.repository.author, committed: P.repository.committed } }),
      changes: () => ({ pointer: `${doc} /repository/files`, members: { unsaved: C.unsaved, changed: C.changed, untracked: C.untracked, revision: C.rev } }),
      location: () => ({ pointer: `${doc} /toolchain`, members: { location: C.made ? P.worktree.location : null, toolchain: P.toolchain } }),
      artifact: () => { const A = artifactOf(D, X, s); return { pointer: A.done ? `${doc} /runs/${P.runs.indexOf(A.done.run)}/emitted` : `${doc} /runs`, members: { held: A.why, ...(A.done ? { run: A.done.run.id, exit: A.done.run.exit, revision: A.done.rev, emitted: A.done.run.emitted } : {}) } }; },
      target: () => ({ pointer: `${doc}`, members: { target: stateOf(X, s)?.target ?? X.run.first } }),
    });
    const r = by[key]?.();
    return r ? { kind: 'status', title: key, ...r } : null;
  }
  return null;
}

/**
 * The workspace held to its contract over the project, with no browser: every kept file is a tracked file, read whole; every task's runs
 * name tasks and environment files the project holds; a task can run with nothing attached; every diagnostic and every environment file
 * names a tracked file and a line it has; every run of the artifact's task says what it emitted; the panel is one the look declares; and
 * every role is the design's.
 * @param {any} D @param {any} X @param {{ panels: string[], roles: Record<string, string> }} o
 * @returns {string[]}
 */
export function workspaceFindings(D, X, o) {
  const P = projectOf(D, X), found = [], files = new Set(P.repository.files);
  for (const k of P.repository.kept) { if (!files.has(k.path)) found.push(`kept ${k.path} is no tracked file`); if (typeof k.text !== 'string') found.push(`kept ${k.path} has no text`); }
  const lines = (/** @type {string} */ p) => (committed(P, p) ?? '').split('\n').length;
  const envs = new Set(P.environment.map((/** @type {any} */ e) => e.id));
  for (const r of P.runs) {
    if (!P.tasks.some((/** @type {any} */ t) => t.id === r.task)) found.push(`run ${r.id}: no task ${r.task}`);
    for (const e of r.with) if (!envs.has(e)) found.push(`run ${r.id}: no environment file ${e}`);
    for (const d of r.diagnostics) if (!files.has(d.file) || d.line > lines(d.file)) found.push(`run ${r.id}: ${d.code} names ${d.file}:${d.line}, which the repository doesn't have`);
    if (P.tasks.find((/** @type {any} */ t) => t.id === r.task)?.kind === X.tasks.artifact.task && r.exit === X.tasks.artifact.exit && !r.emitted.length) found.push(`run ${r.id}: holds and emits nothing`);
  }
  for (const t of P.tasks) { if (!runFor(P, t.id, [])) found.push(`task ${t.id}: no run with nothing attached`); if (!X.tasks.kinds.some((/** @type {any} */ k) => k.id === t.kind)) found.push(`task ${t.id}: its kind ${t.kind} is none the document draws`); }
  for (const e of P.environment) if (!files.has(e.named.file) || e.named.line > lines(e.named.file) || !String(committed(P, e.named.file)).split('\n')[e.named.line - 1].includes(e.named.as)) found.push(`environment ${e.id}: ${e.named.file}:${e.named.line} doesn't name ${e.named.as}`);
  if (!o.panels.includes(X.panel.id)) found.push(`the panel ${X.panel.id} is none the look declares`);
  if (!X.panel.tabs.some((/** @type {any} */ p) => p.id === X.panel.first)) found.push(`the panel opens on ${X.panel.first}, none of its tabs`);
  if (!X.editor.modes.some((/** @type {any} */ m) => m.id === X.editor.first)) found.push(`the editor opens on ${X.editor.first}, none of its modes`);
  if (!X.run.targets.some((/** @type {any} */ m) => m.id === X.run.first)) found.push(`Run starts on ${X.run.first}, none of its targets`);
  const roles = [X.copies.remote.glyph, X.copies.worktree.glyph, X.editor.diff.glyph, ...X.status.map((/** @type {any} */ x) => x.glyph), ...X.editor.modes.map((/** @type {any} */ x) => x.glyph), ...X.panel.tabs.map((/** @type {any} */ x) => x.glyph), ...X.tasks.kinds.map((/** @type {any} */ x) => x.glyph), ...X.run.targets.map((/** @type {any} */ x) => x.glyph)];
  for (const r of roles) if (!(r in o.roles)) found.push(`the role ${r} is none of data/glyphs.json`);
  const names = Object.values(X.targets);
  if (new Set(names).size !== names.length) found.push('two of the workspace\'s press targets share a name');
  for (const id of ['status', 'modes', 'tabs']) { const ids = (id === 'status' ? X.status : id === 'modes' ? X.editor.modes : X.panel.tabs).map((/** @type {any} */ x) => x.id); if (new Set(ids).size !== ids.length) found.push(`two ${id} share an id`); }
  return found;
}
