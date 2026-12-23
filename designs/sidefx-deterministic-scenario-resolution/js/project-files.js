// @ts-check
// The import, executable tree and manifest share file identities. Editor-only
// state never becomes part of an SEJ file or its content digest.
import { gherkinOf } from '../../circuit-maintenance/js/feature.js';
import { sha256 } from '../../circuit-maintenance/js/declaration.js';
import { fact } from '../../circuit-maintenance/js/visual.js';
import { preview } from '../../circuit-maintenance/js/sej.js';

/** @param {string} path */
export const basename = path => path.split('/').at(-1) ?? path;
/** @param {any} value */
function pretty(value) {
  // Keep small records on one line, with each executable step on its own.
  /** @param {any} v @param {string} indent */
  function layout(v, indent) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    const array = Array.isArray(v), entries = Object.entries(v);
    const next = indent+'  ', left = array ? '[' : '{', right = array ? ']' : '}';
    const parts = entries.map(([k,x]) => (array ? '' : JSON.stringify(k)+': ')+layout(x,next));
    const inline = left+parts.join(', ')+right;
    if (!inline.includes('\n') && inline.length+indent.length <= 82 && !v.expression) return inline;
    return left+'\n'+next+parts.join(',\n'+next)+'\n'+indent+right;
  }
  return layout(value,'')+'\n';
}
/** @param {string} text @param {number} index */
const numberAt = (text, index) => text.slice(0,index).split('\n').length - 1;

/** @param {any} D @param {string} file */
export function openWorkspace(D, file) {
  return { file, hidden:false, tracked:file, enabled: !!file, tabs: file ? [file] : [], expanded: [...D.surface.workspace.expanded],
    edits: {}, saved: {}, compare: false, suggestions: [], frames: [], points: {}, focus: '', fixture: null, ...SESSION, editing: null };
}
/** A debugging session's own state, cleared whenever the session ends; breakpoints are the editor's and outlive it. */
const SESSION = { cursor: null, queue: [], results: [], skipped: [], hit: null, from: null };

const trees = new WeakMap();
/** Build once per immutable revision and set of declarations.
 * @param {any} D @param {any} api */
export function projectFiles(D, api) {
  // A project the engineer is building holds its own files (js/build.js).
  if (api.files) return api.files;
  const key = api.doc ?? D;
  if (trees.has(key)) return trees.get(key);
  const P = D.surface.workspace.paths;
  const files = /** @type {Record<string,any>} */ ({});
  const entry = (/** @type {string} */ path, /** @type {any} */ attrs) => {
    const text = attrs.text ?? pretty(attrs.value);
    files[path] = { path, name: basename(path), language: 'json', ...attrs, text, digest: sha256(text) };
  };
  for (const f of D.project.from.files) entry(P.repository + '/' + f.path, { language: f.language, kind: 'import', name: f.path, text: D.code[f.path], origin: f });
  const circuit = (/** @type {string} */ id) => P.circuits + '/' + id + P.sej;
  if (api.doc) {
    for (const sc of api.doc.scenarios) {
      const d = api.declaration(sc), feature = P.features + '/' + d.spec.id + '.feature';
      const tests = P.fixtures + '/' + sc.id + '.json';
      const cases = d.evidence.cases.map((/** @type {any} */ c) => ({ ...api.fixture(c.case), variant: c.variant }));
      const calls = sc.operations.filter((/** @type {any} */ op) => op.invokes).map((/** @type {any} */ op) => {
        const dest = api.doc.scenarios.find((/** @type {any} */ x) => x.obligation === op.invokes);
        return { operation: op.id, target: dest && circuit(dest.id) };
      });
      entry(feature, { kind: 'feature', text: gherkinOf(d.spec), language: 'gherkin', forCircuit: circuit(sc.id) });
      entry(tests, { kind: 'cases', value: cases, forCircuit: circuit(sc.id) });
      entry(circuit(sc.id), { kind: 'scenario', sc, cases, calls, feature, tests, value: api.sej(sc), editable: true });
    }
    for (const [id, value] of Object.entries(api.world.sources)) {
      entry(P.bindings + '/' + id + P.sej, { kind: 'binding', value, editable: true });
    }
    // Keep the feature, its circuit and fixtures adjacent. Append shared
    // bindings only once, even when several circuits call the same provider.
    const ordered = Object.values(files).filter(f=>f.sc).sort((a,b)=>a.feature.localeCompare(b.feature))
      .flatMap(f=>[files[f.feature], f, files[f.tests]]);
    const bindings = Object.values(files).filter(f=>f.kind==='binding').sort((a,b)=>a.path.localeCompare(b.path));
    const digests = [...new Set([...ordered, ...bindings])]
      .map(f => ({ path: f.path, digest: f.digest, ...(f.sc ? { feature: f.feature, fixtures: f.tests, calls: f.calls } : {}) }));
    entry(P.manifest, { kind: 'manifest', value: { project: D.project.name, revision: api.world.digest, files: digests } });
  }
  trees.set(key, files);
  return files;
}

/** @param {any} D @param {any} files @param {any} ide @param {string} path */
export function bufferOf(D, files, ide, path) {
  const f = files[path];
  if (!f) return null;
  if (f.kind === 'manifest' && Object.keys(ide.edits).length) {
    const value = { ...f.value, files: f.value.files.map((/** @type {any} */ item) => ide.edits[item.path] == null ? item :
      { ...item, digest: sha256(ide.edits[item.path]) }) };
    const text = pretty(value);
    return { ...f, value, text, digest: sha256(text) };
  }
  const text = ide.edits[path];
  if (text == null) return f;
  const W = D.surface.workspace.words;
  let error = '', value;
  try {
    value = JSON.parse(text);
    const base = f.value;
    if (value?.id !== base.id || !Array.isArray(value.given) || !Array.isArray(value.steps) || !Array.isArray(value.outcomes) ||
        value.steps.length !== base.steps.length || value.steps.some((/** @type {any} */ step, /** @type {number} */ i) => !step || step.name !== base.steps[i].name || !step.expression) ||
        JSON.stringify(value.given) !== JSON.stringify(base.given) ||
        value.outcomes.length !== base.outcomes.length || value.outcomes.some((/** @type {any} */ o, /** @type {number} */ i) => o?.id !== base.outcomes[i].id)) error = W.structure;
    else if (value.steps.some((/** @type {any} */ step, /** @type {number} */ i) =>
        step.provider !== base.steps[i].provider || step.expression.fields?.invokes?.value !== base.steps[i].expression?.fields?.invokes?.value)) error = W.unbound;
  } catch (e) { error = String(e); }
  return { ...f, value, text, digest: sha256(text), error };
}

/** Each step of a circuit file by the line its name stands on. @param {any} file @returns {Record<string, number>} */
export function stepLines(file) {
  if (!file?.value?.steps || !Array.isArray(file.value.steps) || file.error) return {};
  const lines = file.text.split('\n'), start = lines.findIndex((/** @type {string} */ l) => /^\s*"steps"\s*:/.test(l));
  if (start < 0) return {};
  return Object.fromEntries(file.value.steps.map((/** @type {any} */ st) => [st.name, lines.findIndex((/** @type {string} */ l, /** @type {number} */ i) => i > start && l.includes('"name": "' + st.name + '"'))]).filter(([, at]) => at >= 0));
}
/** The step a line of a circuit file belongs to: the last step whose name stands at or above it. @param {any} file @param {number} line */
export function stepAtLine(file, line) {
  let found = null;
  for (const [name, at] of Object.entries(stepLines(file))) if (at <= line) found = name;
  return found;
}

/** What the application shows where execution stands: the page after the last step run, or before the run. @param {any} ide */
export function screenAt(ide, back = 0) {
  const top = ide.frames.at(-1), at = top && top.index - back;
  return top && at >= 0 ? (at > 0 ? top.events[at - 1].screen : top.before) ?? null : null;
}

/** @param {any} D @param {any} s @param {any} api */
export function editorData(D, s, api) {
  const ide = s.ide, files = projectFiles(D, api), P = D.surface.workspace.paths;
  const file = bufferOf(D, files, ide, ide.file);
  if (!file) return {};
  const all = Object.values(files), frame = ide.frames.at(-1), spec = s.issue?.spec;
  const step = file.value?.steps?.find?.((/** @type {any} */ x) => x?.name === ide.focus);
  const current = ide.frames.length ? frame : ide.result;
  const span = ide.span;
  return { file: file.name, lines: file.text.split('\n').length, path: file.path, readonly: !file.editable,
    circuits: all.filter(f => f.sc).length, features: all.filter(f => f.kind === 'feature').length,
    count: files[P.manifest]?.value.files.length, verified: s.verified.includes(s.rev) && !Object.keys(ide.edits).length,
    digest: file.digest.slice(7,19), feature: file.feature && basename(file.feature), steps: file.value?.steps?.length,
    calls: file.calls?.length, via: ide.via, caller: ide.frames.length > 1 ? basename(ide.frames.at(-2).path) : ide.caller && basename(ide.caller),
    compare: ide.compare, source: span?.path, range: span?.lines.join('–'), commit: span?.commit?.slice(0,10), operation: span?.operation,
    value: spec && step ? fact(step, spec.value) : null, focus: ide.focus, dirty: ide.edits[file.path] != null,
    problems: file.error ? 1 : 0, suggestion: ide.suggestions[0]?.value, suggestionSource: ide.suggestions[0]?.from,
    runDigest: current?.digest, outcome: current?.outcome, fixture: current?.fixture, holds: current?.holds,
    depth: ide.frames.length, provider: frame?.events[frame.index]?.provider, input: frame?.input,
    returned: ide.last?.value, last: ide.last?.name, ...debugData(D, ide, files) };
}

/** What the debugger shows: its breakpoints and their conditions, where it stopped and why, what it passed, and the application's screen.
 * @param {any} D @param {any} ide @param {any} files */
function debugData(D, ide, files) {
  const all = Object.entries(ide.points).flatMap(([path, steps]) => Object.entries(/** @type {any} */ (steps)).map(([step, p]) => ({ path, step, ...p })));
  const kept = all.find((p) => p.condition), file = kept && bufferOf(D, files, ide, kept.path);
  const reads = kept && conditionOf(D, file, kept.step, kept.condition).reads;
  const editing = ide.editing && conditionOf(D, bufferOf(D, files, ide, ide.editing.path), ide.editing.step, ide.editing.text);
  const screen = screenAt(ide), facts = screen?.facts, prior = screenAt(ide, 1)?.facts, runs = ide.frames.length ? ide.results.length + 1 : ide.results.length;
  return { points: all.length, pointSteps: all.map((p) => p.step).join(' · '), conditional: all.filter((p) => p.condition).length,
    condition: kept?.condition, conditionOp: kept && JSON.parse(kept.condition).op, conditionReads: reads?.join(' · '), editing: !!ide.editing, conditionError: editing && ide.editing.text.trim() ? editing.error : undefined,
    hit: ide.hit?.step, debugCase: ide.frames[0]?.fixture, from: ide.from, conditionValue: ide.hit?.value, refused: ide.hit?.refused,
    skipped: ide.skipped.length, skippedCases: ide.skipped.map((/** @type {any} */ k) => k.label).join(' · '), skippedValue: ide.skipped[0]?.value,
    cursor: ide.cursor, fixtures: runs + ide.queue.length, fixtureAt: runs,
    screenItems: facts?.items?.length, screenSelection: facts?.selection, screenCaption: facts?.caption, screenDigest: screen?.ref?.slice(7, 19),
    priorItems: prior?.items?.length, priorSelection: prior?.selection };
}

/** Keep tab history and files independent of which circuit is on the canvas.
 * @param {any} ide @param {any} f @param {string} [focus] */
export function selectFile(ide, f, focus = '') {
  const dir = f.path.split('/')[0];
  return { ...ide, enabled: true, file: f.path, tabs: [...new Set([...ide.tabs, f.path])],
    expanded: [...new Set([...ide.expanded, dir])], focus, compare: false, span: null, caller: null, via: null,
    highlight:null, suggestions: [], message: '', fixture: null, result: null, frames: [], last: null, ...SESSION, editing: null };
}

/** @param {any} s @param {string} text */
export function editBuffer(s, text) {
  const ide = s.ide;
  return { ...s, showing: false, ide: { ...ide, edits: { ...ide.edits, [ide.file]: text },
    result: null, last: null, frames: [], highlight:null, suggestions: [], message: '', ...SESSION } };
}

/** IntelliSense uses the selected binding, the actual provider and the schema
 * keys. A completion edits exactly the token at the caret.
 * @param {any} D @param {any} s @param {any} api @param {any} file @param {number} [pos] */
export function completions(D, s, api, file, pos) {
  const W = D.surface.workspace.words, text = file.text, spec = s.issue?.spec;
  const suggestions = [];
  if (spec && file.value?.id === spec.source) {
    const target = file.value.steps?.find?.((/** @type {any} */ x) => x?.name === spec.step);
    const value = target && fact(target, spec.value), issue = api.issue;
    const from = text.indexOf('"name": "' + spec.step + '"');
    const start = from>=0 ? text.indexOf(String(value),from) : -1;
    if (from >= 0 && start >= from && value === issue.bad && (pos == null || (pos>=start && pos<=start+String(value).length))) {
      suggestions.push({ value: issue.good, from: issue.path + ' L' + issue.line, start, end: start + String(value).length, insert: String(issue.good) });
    }
  }
  if (pos == null && suggestions.length) return suggestions;
  const cursor = pos ?? text.indexOf('"steps"') + 2;
  const left = text.slice(0, cursor), prefix = left.match(/[a-zA-Z0-9_.-]*$/)?.[0] ?? '';
  const start = cursor - prefix.length, end = cursor + (text.slice(cursor).match(/^[a-zA-Z0-9_.-]*/)?.[0].length ?? 0);
  const provider = /"provider"\s*:\s*"$/.test(text.slice(0,start));
  const declared = projectFiles(D,api)[file.path].value.steps;
  const keys = provider ? [...new Set(declared.map((/** @type {any} */ x) => x.provider).filter(Boolean))] : D.surface.workspace.keys;
  for (const key of keys) if (key.startsWith(prefix)) suggestions.push({ value:key, from:provider ? W.why : W.key,
    insert:text[start-1] === '"' ? key : JSON.stringify(key), start, end });
  return suggestions.slice(0, 8);
}

/** A step's answer, as the run's scope holds it for the steps after it. @param {any} step */
const answerOf = (step) => step.skipped ? null : step.kind === 'value' ? step.value : step.kind === 'scenario' ? step.run?.result ?? null : step.calls?.[0]?.answer ?? null;

/** A file run executes the parsed buffer, with the source and answers tied to
 * this visit. Index calls by parent plus operation, never by provider alone.
 * Each event keeps the scope the kernel evaluates at it (the given, then every
 * earlier step's answer) and the screen the run's capture holds after it; a
 * called circuit shows the page as its call began, and the calling step the
 * page after the call.
 * @param {any} D @param {any} api @param {any} ide @param {any} file @param {string} id @param {any} [visit] @param {any} [before] */
function frameFor(D, api, ide, file, id, visit = null, before = undefined) {
  const W = D.surface.workspace.words, files = projectFiles(D, api);
  if (file.error) throw Error(file.error);
  const trace = api.trace(id), key = file.sc.id;
  const capture = visit ? null : api.capture(key, id);
  const start = visit ? before : capture && api.screen(capture.before);
  const here = visit ?? trace?.visits.find((/** @type {any} */ v) => v.sc.id === key);
  const children = trace?.visits.filter((/** @type {any} */ v) => here && v.parent === here.id) ?? [];
  const nested = new Map();
  const at = (/** @type {string} */ name) => capture ? api.screen(capture.after[name]) : start;
  let shown = start;
  const order = file.value.steps.map((/** @type {any} */ x) => x.name);
  for (const child of [...children].sort((p, q) => order.indexOf(p.via) - order.indexOf(q.via))) {
    const path = file.calls.find((/** @type {any} */ c) => c.operation === child.via)?.target;
    const target = bufferOf(D, files, ide, path);
    if (!target || target.sc.id !== child.sc.id) throw Error(W.unbound);
    const before = capture ? api.screen(order.slice(0, order.indexOf(child.via)).reduce((/** @type {any} */ x, /** @type {string} */ n) => capture.after[n] ?? x, capture.before)) : shown;
    nested.set(child.via, frameFor(D, api, ide, target, id, child, before));
  }
  const returned = Object.fromEntries([...nested].map(([op, x]) => [op, x.outcome]));
  const given = capture?.given ?? {};
  const run = api.run(file.sc, id, file.value, here, returned, given);
  if (run.caught || !run.outcome) throw Error([W.invalid,run.caught?.step,run.caught?.errors?.[0]?.message].filter(Boolean).join(' · '));
  const fixture = api.fixture(id);
  let scope = { ...given };
  const events = [];
  for (const step of run.steps) {
    if (!step.skipped) {
      const call = step.calls?.[0], answer = call?.answer ?? step.value;
      const child = nested.get(step.name);
      shown = at(step.name);
      events.push({ name: step.name, provider: step.provider ?? run.kernel, input: call?.request, scope,
        value: child?.outcome ?? answer?.change ?? JSON.stringify(answer ?? null), child, screen: shown });
    }
    scope = { ...scope, [step.name]: answerOf(step) };
  }
  const holds = (here ? run.outcome===here.variant.outcome : run.holds) && [...nested].every(([op, child]) => events.some((/** @type {any} */ e) => e.name === op)
    && child.holds && child.outcome === child.expected);
  return { path:file.path, id, fixture:fixture.label, input:fixture.given, given, kernel:run.kernel, index:0, events, before:start,
    digest:file.digest.slice(7,19), expected:here?.variant.outcome ?? run.expect?.outcome, outcome:run.outcome, holds };
}

/** @param {any} ide @param {any[]} frames @param {any} last */
function pausedAt(ide, frames, last) {
  const top = frames.at(-1);
  if (!top) return { ...ide, frames, last, result:ide.frames[0], focus: ide.frames[0].events.at(-1)?.name ?? '', file:ide.frames[0].path, cursor:null };
  return { ...ide, frames, last, focus:top.events[top.index].name, file:top.path, cursor: ide.cursor === top.events[top.index].name ? null : ide.cursor,
    tabs:[...new Set([...ide.tabs,top.path])], result:null, compare:false, suggestions:[], message:'' };
}

/** One move of execution, in the order the kernel runs it: into a call, else on to the next step, returning from every finished frame.
 * Over runs a call whole. Out runs the rest of the frame. @param {any[]} frames @param {string} command */
function tick(frames, command) {
  const fs = frames.map((/** @type {any} */ f) => ({...f}));
  const top = fs.at(-1), event = top.events[top.index];
  if (command === 'into' && event.child) return { frames: [...fs, event.child], last: null };
  let last = {name:event.name, value:event.value};
  if (command === 'out') top.index = top.events.length;
  else top.index++;
  while (fs.length && fs.at(-1).index >= fs.at(-1).events.length) {
    const done = fs.pop();
    last = {name:basename(done.path),value:done.outcome};
    if (fs.length) fs.at(-1).index++;
  }
  return { frames: fs, last };
}

/** @param {any} ide @param {string} command */
function advance(ide, command) {
  const { frames, last } = tick(ide.frames, command);
  return frames.length ? pausedAt(ide, frames, last) : finish(ide, last);
}

/** A breakpoint's condition, read by rule: an SEJ expression of the kernel's operators, reading only the circuit's given and the steps
 * before the breakpoint's. @param {any} D @param {any} file @param {string} step @param {string} text */
export function conditionOf(D, file, step, text) {
  const W = D.surface.workspace.words;
  /** @type {any} */ let x;
  try { x = JSON.parse(text); } catch { return { error: W.conditionInvalid, reads: [] }; }
  if (!x || typeof x !== 'object' || Array.isArray(x) || typeof x.op !== 'string') return { error: W.conditionInvalid, reads: [] };
  const known = new Set(D.cm.kernel.sej.operators.map((/** @type {any} */ o) => o.op)), reads = new Set(), bound = new Set(), unknown = new Set();
  const walk = (/** @type {any} */ n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    if (typeof n.op === 'string' && !known.has(n.op)) unknown.add(n.op);
    if (n.as) bound.add(n.as);
    if (n.op === 'path' && !n.from) reads.add(String(n.path).split('.')[0]);
    Object.values(n).forEach(walk);
  };
  walk(x);
  const names = [...file.value.given.map((/** @type {any} */ g) => g.name), ...file.value.steps.slice(0, file.value.steps.findIndex((/** @type {any} */ t) => t.name === step)).map((/** @type {any} */ t) => t.name)];
  const unread = [...reads].filter((r) => !bound.has(r) && !names.includes(r));
  const error = unknown.size ? `${W.conditionOperator} ${[...unknown].join(', ')}` : unread.length ? `${W.conditionUnread} ${unread.join(', ')}` : '';
  return { expression: x, reads: [...reads].filter((r) => !bound.has(r)), error };
}

/** Where execution stands: the file and step it is paused before, and whether a breakpoint there stops it. A condition is evaluated by the
 * kernel's own evaluator on the frame's scope; one the kernel refuses stops it, with the refusal shown. @param {any} ide @param {any[]} frames */
function stopOf(ide, frames) {
  const top = frames.at(-1), event = top.events[top.index], point = ide.points[top.path]?.[event.name];
  if (!point) return null;
  if (!point.condition) return { path: top.path, step: event.name, fixture: frames[0].id, stops: true };
  const r = preview(JSON.parse(point.condition), { input: event.scope });
  return { path: top.path, step: event.name, fixture: frames[0].id, condition: point.condition, ...(r.refused !== undefined ? { refused: r.refused, stops: true } : { value: r.value, stops: r.value === true }) };
}

/** Every file a run reaches. @param {any} frame @returns {string[]} */
const reached = (frame) => [frame.path, ...frame.events.flatMap((/** @type {any} */ e) => e.child ? reached(e.child) : [])];

/** The session ends: every fixture it ran kept with its result. @param {any} ide @param {any} last */
function finish(ide, last) {
  const done = ide.frames[0], results = [...ide.results, { fixture: done.id, label: done.fixture, outcome: done.outcome, expected: done.expected, holds: done.holds }];
  return { ...pausedAt(ide, [], last), results, queue: [], hit: null };
}

/** Run on until a breakpoint whose condition holds, the step under the cursor, or the end; in a session over every fixture, the next
 * fixture's run starts where the last ends. @param {any} D @param {any} api @param {any} ide @param {any} file @param {any[]} frames @param {boolean} entered */
function walk(D, api, ide, file, frames, entered) {
  let x = ide, fs = frames, last = null, check = entered;
  for (;;) {
    if (check) {
      const top = fs.at(-1), stop = stopOf(x, fs);
      if (stop?.stops) return { ...pausedAt({ ...x, frames: fs }, fs, last), hit: stop };
      if (stop) x = { ...x, skipped: [...x.skipped, { ...stop, label: fs[0].fixture }] };
      if (x.cursor && top.path === x.file && top.events[top.index].name === x.cursor) return { ...pausedAt({ ...x, frames: fs }, fs, last), hit: null };
    }
    check = true;
    const next = tick(fs, 'into');
    last = next.last;
    if (next.frames.length) { fs = next.frames; continue; }
    const done = fs[0];
    x = { ...x, results: [...x.results, { fixture: done.id, label: done.fixture, outcome: done.outcome, expected: done.expected, holds: done.holds }] };
    if (!x.queue.length) return { ...pausedAt({ ...x, frames: [done] }, [], last), queue: [], hit: null, cursor: null };
    const [id, ...queue] = x.queue;
    x = { ...x, queue };
    fs = [frameFor(D, api, x, file, id)];
  }
}

/** A session starts on one fixture, or on each in turn: at the first breakpoint whose condition holds, or, where no file the runs reach
 * holds a breakpoint, on entry. @param {any} D @param {any} api @param {any} ide @param {any} file @param {string[]} ids */
function start(D, api, ide, file, ids) {
  const runs = ids.map((id) => frameFor(D, api, ide, file, id));
  const x = { ...ide, ...SESSION, editing: null, queue: ids.slice(1) };
  if (!runs.some((r) => reached(r).some((p) => Object.keys(x.points[p] ?? {}).length))) return { ...pausedAt(x, [runs[0]], null), queue: x.queue };
  return walk(D, api, x, file, [runs[0]], true);
}

/** @param {any} D @param {any} s @param {any} api @param {string} target */
export function workspaceAction(D, s, api, target) {
  const [command,...items] = target.split(':'), arg = items.join(':'), files = projectFiles(D, api);
  const P = D.surface.workspace.paths, W = D.surface.workspace.words;
  const ide = s.ide, file = bufferOf(D, files, ide, ide.enabled ? ide.file : ide.tracked);
  const change = (/** @type {any} */ part) => ({ ...s, ide: { ...ide, enabled:true, ...part } });
  const toggle = (/** @type {string[]} */ list, /** @type {string} */ x) => list.includes(x) ? list.filter(k=>k!==x) : [...list,x];
  switch(command) {
    case 'explorer': {
      const dir=(ide.enabled ? ide.file : ide.tracked).split('/')[0];
      const expanded=ide.hidden && dir && files[ide.enabled ? ide.file : ide.tracked]?.kind!=='manifest'
        ? [...new Set([...ide.expanded,dir])] : ide.expanded;
      return {...s,ide:{...ide,hidden:!ide.hidden,expanded}};
    }
    case 'open': return change(arg===ide.file && !ide.enabled ? {compare:false} : selectFile(ide, files[arg]));
    case 'folder': return {...s,ide:{...ide,expanded:toggle(ide.expanded,arg)}};
    case 'close': {
      const tabs = ide.tabs.filter((/** @type {string} */ t)=>t!==arg);
      if (arg !== ide.file) return change({tabs});
      const next = tabs.at(-1) ?? Object.keys(files)[0];
      return change(selectFile({...ide,tabs}, files[next]));
    }
    case 'follow': {
      const edge = file.calls.find((/** @type {any} */ c) => c.operation === arg);
      return change({ ...selectFile(ide,files[edge.target]), caller:file.path, via:arg });
    }
    case 'compare': {
      const span = api.span(file.sc, ide.focus);
      return change({compare:!ide.compare,span,focus:span?.step ?? ide.focus});
    }
    case 'binding': {
      const spec = s.issue.spec;
      return change(selectFile(ide,files[P.bindings+'/'+spec.source+P.sej],spec.step));
    }
    case 'suggest': return change({suggestions:ide.suggestions.length && !arg ? [] : completions(D,s,api,file,arg ? Number(arg) : undefined),pick:0});
    case 'dismiss': return change({suggestions:[]});
    case 'next': case 'previous': return change({pick:(ide.pick+(command==='next'?1:-1)+ide.suggestions.length)%ide.suggestions.length});
    case 'accept': {
      const opt = ide.suggestions[Number(arg)];
      if (!opt) return s;
      const next = file.text.slice(0,opt.start)+opt.insert+file.text.slice(opt.end);
      const edited = editBuffer(s,next);
      return {...edited, ide:{...edited.ide, highlight:numberAt(next,opt.start)}};
    }
    case 'revert': {
      const edits={...ide.edits},saved={...ide.saved};
      delete edits[file.path];delete saved[file.path];
      return change({edits,saved,highlight:null,result:null,frames:[],message:'',suggestions:[]});
    }
    case 'save': return change({saved:{...ide.saved,[file.path]:file.digest},message:W.stored});
    case 'fixture': return change({fixture:arg,compare:false,suggestions:[],highlight:null,result:null,frames:[],focus:'',last:null});
    case 'line': return change({focus:arg,highlight:null,compare:false,span:null,suggestions:[],frames:[],last:null});
    case 'run':
    case 'debug':
    case 'every': {
      const ids = command === 'every' ? file.cases.map((/** @type {any} */ c) => c.id) : [ide.fixture ?? file.cases[0].id];
      try {
        for (const path of Object.keys(ide.edits)) {
          const edited = bufferOf(D,files,ide,path);
          if (edited.error) throw Error(edited.error);
          if (edited.kind === 'binding' && edited.text !== files[path].text) throw Error(W.unsupported);
        }
        if (command !== 'run') return change(start(D, api, { ...ide, root: file.path }, file, ids));
        const frame=frameFor(D,api,ide,file,ids[0]);
        return change({result:frame,runNumber:(ide.runNumber??0)+1,frames:[],last:null,message:'',suggestions:[],compare:false,focus:frame.events.at(-1)?.name, ...SESSION});
      } catch (err) { return change({result:null,frames:[],message:String(err)}); }
    }
    case 'into': case 'over': case 'out': {
      const x = { ...advance(ide,command), from: ide.focus };
      if (x.frames.length || !ide.queue.length) return change(x);
      // The run ended with fixtures still to run: the next one starts and runs to its first breakpoint.
      const root = bufferOf(D,files,ide,ide.root), [id, ...queue] = ide.queue;
      return change(walk(D, api, { ...x, queue }, root, [frameFor(D, api, x, root, id)], true));
    }
    case 'resume': case 'to-cursor': return change(walk(D, api, { ...ide, from: ide.focus, cursor: command === 'resume' ? null : ide.cursor }, bufferOf(D,files,ide,ide.root), ide.frames, false));
    case 'stop': return change({frames:[],focus:'',result:null,last:null,...SESSION});
    case 'cursor': return change({cursor: arg});
    case 'caret': return change({cursor: stepAtLine(file, Number(arg)) ?? ide.cursor});
    case 'point': {
      // A breakpoint is the editor's: set or cleared on a step of the open file, never written into the SEJ or its digest.
      const step = arg.startsWith('@') ? stepAtLine(file, Number(arg.slice(1))) : arg;
      if (!step) return s;
      const mine = { ...(ide.points[file.path] ?? {}) };
      if (mine[step]) delete mine[step]; else mine[step] = {};
      const points = { ...ide.points, [file.path]: mine };
      if (!Object.keys(mine).length) delete points[file.path];
      // Not paused, the line the breakpoint stands on comes into view.
      return change({ points, editing: ide.editing && !points[ide.editing.path]?.[ide.editing.step] ? null : ide.editing, ...(ide.frames.length ? {} : { focus: step, highlight: null }) });
    }
    case 'unpoint': {
      const [path, step] = arg.split('#'), mine = { ...(ide.points[path] ?? {}) };
      delete mine[step];
      const points = { ...ide.points, [path]: mine };
      if (!Object.keys(mine).length) delete points[path];
      return change({ points, editing: ide.editing?.path === path && ide.editing.step === step ? null : ide.editing });
    }
    case 'condition': {
      const [path, step] = arg.includes('#') ? arg.split('#') : [file.path, arg];
      const point = ide.points[path]?.[step] ?? {};
      return change({ points: { ...ide.points, [path]: { ...(ide.points[path] ?? {}), [step]: point } }, editing: { path, step, text: point.condition ?? '' } });
    }
    case 'keep': {
      const e = ide.editing;
      if (!e) return s;
      const c = conditionOf(D, bufferOf(D,files,ide,e.path), e.step, e.text);
      if (e.text.trim() && c.error) return s;
      return change({ points: { ...ide.points, [e.path]: { ...ide.points[e.path], [e.step]: e.text.trim() ? { condition: JSON.stringify(c.expression) } : {} } }, editing: null });
    }
    case 'cancel': return change({ editing: null });
    default: throw Error('Unknown editor action '+command);
  }
}
