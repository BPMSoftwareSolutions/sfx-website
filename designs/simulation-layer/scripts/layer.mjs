// @ts-check
/**
 * The simulation layer's data, and the read every view takes of a run (designs/simulation-layer). The engine is public/js/simulation-model.js (the application's), the same file a page
 * plays; this module loads the layer's data under its draft contracts, runs a model at a workspace's situation through a binding, and hands each view
 * the same run: the charts their series (a workspace signal's own record, on the workspace's own grid), the report its summary, the coach its evidence,
 * and an experiment both of its runs and what they bear out. The workspace is read through the workspace layer's own engine (records only), where it
 * lives, each time; nothing of it is copied, and nothing here asks the estate for anything.
 *
 *   import { loadLayer, runOf, signalsOf, summaryOf, evidenceOf, experimentOf } from './layer.mjs';
 *   const L = loadLayer();                          the contracts, models, bindings, experiments and words; L.found says what failed
 *   const r = runOf(L, binding, query, model?)      the workspace at the address's situation, the model's params from it (and model's own), the run
 *       -> { binding, records, params, words, R, run, window, found }
 *   signalsOf(L, r)      -> { [signal]: { label, unit, digits, span, end, step, series, hours, totals, rows?, rowHours?, names?, now, min, max, mean, p95, sum, change, change-share,
 *                             observed? } }   a reply's p95 is of every reply in the window (observed: { from, to, count, rows: [{ name, count, p95 }] })
 *   dashboardOf(L, r)    -> { signals, derived, fromRun, readsOf(name), formula: { signals, derived } }   the workspace's derived values worked again over the run
 *   summaryOf(L, r)      -> what stands at the window's end: the states, the answers, the attempts, the oldest unresolved, where the time went
 *   evidenceOf(L, r)     -> where work waited most, the item waiting longest there (whole), and where the time went
 *   experimentOf(L, id)  -> { experiment, before, after, compare, watch: [{ measure, before, after }], holds: [{ is, says, held }] }
 *   windowOf(r)          -> the grid of the window: { from, step, n } (a point a minute, never more than the layer's points)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(DESIGN, '..', '..');
await import(pathToFileURL(path.join(ROOT, 'public/js/simulation-model.js')).href);
/** @type {any} */
export const M = /** @type {any} */ (globalThis).SFXModel;
const ws = {
  layer: await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/layer.mjs')).href),
  render: await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/render.mjs')).href),
  math: await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/math.mjs')).href),
  signals: await import(pathToFileURL(path.join(ROOT, 'designs/workspace-layer/scripts/signals.mjs')).href),
};
export const evaluate = ws.math.evaluate, truthy = ws.math.truthy;

const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const CONTRACTS = ['binding', 'experiments', 'world', 'layer'];
/** A model is the application's content (src/content/simulation/models), held to the application's own contract. */
const MODELS = path.join(ROOT, 'src/content/simulation/models'), MODEL_CONTRACT = path.join(ROOT, 'contracts/content/simulation-model.schema.json');
/** @type {{ ajv: any, v: Record<string, any>, schemas: Record<string, any> } | null} */
let compiled = null;
/** The layer's draft contracts, compiled once. */
export function contracts() {
  if (compiled) return compiled;
  const ajv = new Ajv2020({ allErrors: true, strict: false }), v = {}, schemas = {};
  for (const n of CONTRACTS) { const s = json(path.join(DESIGN, `contracts/${n}.draft.schema.json`)); schemas[n] = s; /** @type {any} */ (v)[n] = ajv.compile(s); }
  const m = json(MODEL_CONTRACT); /** @type {any} */ (schemas).model = m; /** @type {any} */ (v).model = ajv.compile(m);
  compiled = { ajv, v, schemas };
  return compiled;
}
/** What a contract found, as lines. @param {string} file @param {any[] | null | undefined} errors */
const said = (file, errors) => (errors ?? []).map((e) => `${file} ${e.instancePath || '/'} ${e.message}${e.params && Object.keys(e.params).length ? ' ' + JSON.stringify(e.params) : ''}`);
/** The JSON files of a folder of the layer's data, by id. @param {string} dir */
const folder = (dir) => { const at = path.isAbsolute(dir) ? dir : path.join(DESIGN, dir); return Object.fromEntries((fs.existsSync(at) ? fs.readdirSync(at) : []).filter((n) => n.endsWith('.json')).sort().map((n) => [path.basename(n, '.json'), json(path.join(at, n))])); };

/** The layer's data as it stands on disk, each file held to its contract, and what loading found. */
export function loadLayer() {
  const { v } = contracts(), found = [];
  const layer = json(path.join(DESIGN, 'data/layer.json'));
  if (!v.layer(layer)) found.push(...said('data/layer.json', v.layer.errors));
  const models = folder(MODELS), bindings = folder('data/bindings'), experiments = folder('data/experiments');
  for (const [id, m] of Object.entries(models)) { if (!v.model(m)) found.push(...said(`src/content/simulation/models/${id}.json`, v.model.errors)); else if (m.id !== id) found.push(`src/content/simulation/models/${id}.json: its id is ${m.id}`); }
  for (const [id, b] of Object.entries(bindings)) {
    if (!v.binding(b)) { found.push(...said(`data/bindings/${id}.json`, v.binding.errors)); continue; }
    if (b.id !== id) found.push(`data/bindings/${id}.json: its id is ${b.id}`);
    if (!models[b.model]) found.push(`data/bindings/${id}.json: no model is named ${b.model}`);
  }
  for (const [id, x] of Object.entries(experiments)) {
    if (!v.experiments(x)) { found.push(...said(`data/experiments/${id}.json`, v.experiments.errors)); continue; }
    if (!bindings[x.binding]) found.push(`data/experiments/${id}.json: no binding is named ${x.binding}`);
  }
  const worlds = folder('data/worlds');
  for (const [id, w] of Object.entries(worlds)) {
    const file = `data/worlds/${id}.json`;
    if (!v.world(w)) { found.push(...said(file, v.world.errors)); continue; }
    if (w.id !== id) found.push(`${file}: its id is ${w.id}`);
    const b = bindings[w.binding];
    if (!b) { found.push(`${file}: no binding is named ${w.binding}`); continue; }
    found.push(...worldProblems(w, models[b.model], b, file));
  }
  return { layer, models, bindings, experiments, worlds, words: layer.words, found };
}

/**
 * What a world names that is not there: a thing its infographic does not have (in every file it lives in), a state, stage, measure, value, param or
 * word the model and binding do not have, a word its words name that no reading is.
 * @param {any} w @param {any} model @param {any} b @param {string} file
 */
function worldProblems(w, model, b, file) {
  const out = [], stages = new Set(model.stages.map((/** @type {any} */ s) => s.id));
  for (const f of w.figure.files) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) { out.push(`${file}: the world's file ${f} is not there`); continue; }
    const ids = new Set((json(p).things ?? []).map((/** @type {any} */ t) => t.id));
    for (const id of Object.keys(w.things)) if (!ids.has(id)) out.push(`${file}: ${id} is no thing of ${f}`);
  }
  for (const [id, t] of Object.entries(/** @type {Record<string, any>} */ (w.things))) {
    if (t.stage && !stages.has(t.stage)) out.push(`${file} ${id}: stage ${t.stage} is no stage of ${model.id}`);
    for (const [name, r] of Object.entries(/** @type {Record<string, any>} */ (t.reads))) {
      const where = `${file} ${id} ${name}`;
      for (const s of r.count ?? []) if (!model.states[s]) out.push(`${where}: ${s} is no state of ${model.id}`);
      if (r.stage && !stages.has(r.stage)) out.push(`${where}: ${r.stage} is no stage of ${model.id}`);
      if (r.units && !stages.has(r.units)) out.push(`${where}: ${r.units} is no stage of ${model.id}`);
      if (r.measure && !model.measures[r.measure]) out.push(`${where}: ${model.id} does not measure ${r.measure}`);
      if (r.value && !(model.values ?? {})[r.value]) out.push(`${where}: ${model.id} has no value ${r.value}`);
      if (r.param && !model.params[r.param]) out.push(`${where}: ${model.id} has no param ${r.param}`);
      if (r.word && !(b.words ?? {})[r.word]) out.push(`${where}: binding ${b.id} has no word ${r.word}`);
    }
    for (const m of String(t.says).matchAll(/\{([a-z][a-z0-9-]*)\}/g)) if (!(m[1] in t.reads)) out.push(`${file} ${id}: its words name ${m[1]}, which is no reading of it`);
  }
  return out;
}

/** A number written as the layer writes numbers: grouped, to its digits. @param {number} v @param {number} digits */
export const written = (v, digits) => v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** The situation a run stands at, as its workspace says it: each input's name, label, value in words, unit and what it is. @param {any} r */
export function situationOf(r) {
  return r.records.data.controls.map((/** @type {any} */ c) => ({
    name: c.name, label: c.label, unit: c.unit, about: c.about, value: c.value,
    words: c.kind === 'choice' ? String(c.options?.find((/** @type {any} */ o) => o.id === c.value)?.label ?? c.value) : c.kind === 'switch' ? String(c.value ? c.on ?? c.value : c.off ?? c.value) : written(Number(c.value), (String(c.step ?? 1).split('.')[1] ?? '').length),
  }));
}
/** The configuration a run stands at: each decision's name and label, its pick (id, title, short name), and whether the person chose it over the suggestion. @param {any} r */
export function configurationOf(r) {
  const WL = workspaceLayer(r.binding.workspace.design), candidates = Object.assign({}, ...Object.values(/** @type {Record<string, any>} */ (WL.choices)).map((c) => c.candidates));
  return Object.entries(/** @type {Record<string, any>} */ (r.records.data.decisions)).map(([name, d]) => ({
    name, label: d.label, pick: d.pick, title: candidates[d.pick]?.title ?? d.pick, short: candidates[d.pick]?.short ?? candidates[d.pick]?.title ?? d.pick,
    suggested: d.suggested, suggestedTitle: candidates[d.suggested]?.title ?? d.suggested, chosen: !!d.chosen, configurable: !!d.configurable,
  }));
}
/** A world's things as its infographic names them, in the world's order: id, label, the stage it stands for. @param {Layer} L @param {string} worldId */
export function thingsOf(L, worldId) {
  const w = L.worlds[worldId], doc = json(path.join(ROOT, w.figure.files[0]));
  return Object.entries(/** @type {Record<string, any>} */ (w.things)).map(([id, t]) => { const x = (doc.things ?? []).find((/** @type {any} */ y) => y.id === id); return { id, label: x?.label ?? id, stage: t.stage ?? null }; });
}
/**
 * A moment of the run from an address: at=<seconds of the run>, or t=<hh:mm> of its last day; held to the window, and its end when neither is given.
 * @param {any} r @param {URLSearchParams} [params]
 */
export function momentOf(r, params) {
  const [w0, w1] = r.window, hold = (/** @type {number} */ t) => Math.min(w1, Math.max(w0, t));
  const at = Number(params?.get('at'));
  if (params?.has('at') && Number.isFinite(at)) return hold(at);
  const m = /^(\d{1,2}):(\d{2})$/.exec(params?.get('t') ?? '');
  return m ? hold(r.R.time.last + Number(m[1]) * 3600 + Number(m[2]) * 60) : w1;
}
/** A moment written with its seconds (hh:mm:ss), and the day it falls on when it is not the last (its offset in days, negative). @param {any} run @param {number} t */
export const clockOf = (run, t) => { const c = M.clock(run, t); return { day: c.day, time: `${String(c.hh).padStart(2, '0')}:${String(c.mm).padStart(2, '0')}:${String(c.ss).padStart(2, '0')}` }; };
/**
 * One item of a run, whole, in the words of its model: its identity and the members it went to, every state it stood in (with the stage's label), every
 * attempt (with the partner's name), its answer, its status reads, and where it stands at a moment and since when. Null when the run has no such item.
 * @param {any} r @param {string} id @param {number} t
 */
export function itemOf(r, id, t) {
  const run = r.run, R = r.R, i = M.find(run, id);
  if (i < 0) return null;
  const x = M.item(run, i), stage = (/** @type {string} */ s) => R.stages.find((/** @type {any} */ y) => y.id === s), now = M.stateOf(run, i, t);
  const callee = (/** @type {any} */ a) => { const c = R.stages.find((/** @type {any} */ s) => s.callee); return c?.per ? M.nameOf(run, c.per, a.instance) : null; };
  return {
    ...x,
    history: x.history.map((/** @type {any} */ h) => ({ ...h, clock: clockOf(run, h.at), stageLabel: stage(h.stage)?.label, stateLabel: R.states[h.state]?.label, tone: R.states[h.state]?.tone })),
    attempts: x.attempts.map((/** @type {any} */ a) => ({ ...a, startClock: clockOf(run, a.start), endClock: Number.isNaN(a.end) ? null : clockOf(run, a.end), partner: callee(a), seconds: Number.isNaN(a.end) ? null : a.end - a.start })),
    answerClock: x.answer ? clockOf(run, x.answer.at) : null, workDoneClock: x.workDone === null ? null : clockOf(run, x.workDone),
    arriveClock: clockOf(run, x.arrive),
    now: now ? { ...now, clock: clockOf(run, now.since), stageLabel: stage(now.stage)?.label, stateLabel: R.states[now.state]?.label, tone: R.states[now.state]?.tone, about: R.states[now.state]?.about, waitsOn: stage(now.stage)?.label } : null,
  };
}
/** A moment of the run as a time of day, hh:mm. @param {any} run @param {number} t */
export const timeOf = (run, t) => { const c = M.clock(run, t); return `${String(c.hh).padStart(2, '0')}:${String(c.mm).padStart(2, '0')}`; };

/**
 * What a run says about each thing of a world at a moment: each reading's value (a count, a measure's point at the moment, a value, a param, a word,
 * the units standing, the items sent and scheduled, the batch waiting longest), and the thing's words filled from them.
 * @param {Layer} L @param {string} worldId @param {any} r @param {number} t
 */
export function worldOf(L, worldId, r, t) {
  const w = L.worlds[worldId], run = r.run, R = r.R, A = M.at(run, t), grid = windowOf(r, L), point = Math.min(grid.n - 1, Math.max(0, Math.ceil((t - grid.from) / grid.step) - 1));
  const measured = new Map(), W = L.words;
  const ev = M.evidence(run, r.window[0], Math.max(r.window[0] + 60, t));
  const things = {};
  for (const [id, thing] of Object.entries(/** @type {Record<string, any>} */ (w.things))) {
    const values = {};
    for (const [name, rd] of Object.entries(/** @type {Record<string, any>} */ (thing.reads))) {
      let v;
      if (rd.count) v = A.piles.filter((/** @type {any} */ p) => rd.count.includes(p.state) && (!rd.stage || p.stage === rd.stage)).reduce((/** @type {number} */ n, /** @type {any} */ p) => n + p.count, 0);
      else if (rd.measure) { if (!measured.has(rd.measure)) measured.set(rd.measure, M.measure(run, R.measures[rd.measure], grid)); const got = measured.get(rd.measure); v = got.found ? 0 : got.series[point]; }
      else if (rd.value) v = R.values[rd.value];
      else if (rd.param) v = R.params[rd.param];
      else if (rd.word) v = r.words[rd.word];
      else if (rd.units) v = A.units.filter((/** @type {any} */ u) => u.stage === rd.units).length;
      else if (rd.sent) v = A.arrived - run.scheduled.slice(0, -1).reduce((/** @type {number} */ n, /** @type {any} */ d) => n + d.arrived, 0);
      else if (rd.scheduled) v = run.scheduled[run.scheduled.length - 1].total;
      else if (rd.waiting) { const x = ev.unresolved; v = x ? String(W.waitingBatch).replace('{id}', M.idOf(run, x.item)).replace('{state}', R.states[x.state].label.toLowerCase()).replace('{since}', timeOf(run, x.since)) : W.noneWaiting; }
      /** @type {any} */ (values)[name] = typeof v === 'number' ? written(v, rd.digits ?? (Number.isInteger(v) ? 0 : 1)) : String(v);
    }
    /** @type {any} */ (things)[id] = { stage: thing.stage ?? null, values, says: String(thing.says).replace(/\{([a-z][a-z0-9-]*)\}/g, (/** @type {string} */ m, /** @type {string} */ k) => (k in values ? /** @type {any} */ (values)[k] : m)) };
  }
  return { id: worldId, at: t, time: timeOf(run, t), things };
}
/** @typedef {ReturnType<typeof loadLayer>} Layer */

/** The workspace layers of the designs bindings read, loaded once each while this process runs. @type {Map<string, any>} */
const workspaceLayers = new Map();
/** A design's workspace layer, loaded once (a server that wants what is on disk now passes fresh). @param {string} design @param {boolean} [fresh] */
export function workspaceLayer(design, fresh = false) {
  if (fresh || !workspaceLayers.has(design)) workspaceLayers.set(design, ws.layer.loadLayer(path.join(ROOT, 'designs', design)));
  return workspaceLayers.get(design);
}

/**
 * What a formula of a binding may name in a workspace drawn at a situation: an input as set, a result of its math or a derived value, a decision (its
 * pick) and a decision's own value ({<decision>-<value>}, as the workspace's formulas name it).
 * @param {any} records
 */
export const lookupOf = (records) => (/** @type {string} */ name) => {
  if (name in records.values) return records.values[name];
  const f = records.data.facts[name];
  if (f) return f.value;
  const d = records.data.decisions;
  if (d[name]) return d[name].pick;
  for (const k of Object.keys(d)) if (name.startsWith(`${k}-`)) { const v = d[k][name.slice(k.length + 1)]; if (['number', 'string', 'boolean'].includes(typeof v)) return v; }
  return undefined;
};

/**
 * The model run at a workspace's situation: the workspace drawn at the address (records only), each of the model's params a formula of the binding
 * over it, the params the model takes of its own (an experiment's) over those, the model resolved and run.
 * @param {Layer} L @param {string} bindingId @param {string | Record<string, string>} query @param {Record<string, any>} [own] @param {{ fresh?: boolean }} [options]
 */
export function runOf(L, bindingId, query, own = {}, options = {}) {
  const b = L.bindings[bindingId], found = [];
  if (!b) return { found: [`no binding is named ${bindingId}`] };
  const WL = workspaceLayer(b.workspace.design, options.fresh), inputs = Object.fromEntries(new URLSearchParams(typeof query === 'string' ? query : new URLSearchParams(query)));
  const records = ws.render.renderWorkspace(WL, b.workspace.id, { inputs, recordsOnly: true });
  found.push(...WL.found.map((/** @type {string} */ f) => `workspace layer: ${f}`), ...records.findings.map((/** @type {string} */ f) => `workspace ${b.workspace.id}: ${f}`));
  const at = lookupOf(records), params = {}, words = {};
  for (const [name, f] of Object.entries(b.params)) { try { /** @type {any} */ (params)[name] = evaluate(f, at); } catch (e) { found.push(`binding ${bindingId} param ${name}: ${/** @type {Error} */ (e).message}`); } }
  for (const [name, f] of Object.entries(b.words ?? {})) { try { /** @type {any} */ (words)[name] = String(evaluate(f, at)); } catch (e) { found.push(`binding ${bindingId} words ${name}: ${/** @type {Error} */ (e).message}`); } }
  const model = L.models[b.model];
  const R = M.resolve(model, { ...params, ...own }, evaluate);
  found.push(...R.found.map((/** @type {string} */ f) => `model ${b.model}: ${f}`));
  const run = M.run(R);
  return { binding: b, query: new URLSearchParams(inputs).toString(), records, params: { ...params, ...own }, words, R, run, window: R.time.window, found };
}

/** The grid of a run's window: a point a minute, never more than the layer's points (the step grows by whole minutes). @param {any} r @param {any} [L] */
export function windowOf(r, L) {
  const [from, to] = r.R.time.window, most = L?.layer.points ?? 600, minutes = Math.max(1, Math.ceil((to - from) / 60 / most)), step = minutes * 60;
  return { from, step, n: Math.max(1, Math.round((to - from) / step)) };
}

/** @param {number} n @param {number} digits */
const round = (n, digits) => Number(n.toFixed(digits));
/**
 * A series as the workspace layer writes a signal's record: each point rounded to its digits, the hourly means and sums, the rows' hourly means, and
 * the statistics a formula may name (now, min, max, mean, p95, sum, and the change from the first hour's mean), exactly as its signals are written.
 * @param {number[]} xs @param {{ label: string, unit: string, digits: number, span: number, end: number, step: number, rows?: number[][], names?: string[] }} o
 */
export function recordOf(xs, o) {
  const digits = o.digits, series = xs.map((v) => round(v, digits)), perHour = Math.max(1, Math.round(60 / o.step));
  const byHour = (/** @type {number[]} */ ys) => { const means = [], sums = []; for (let h = 0; h < Math.ceil(ys.length / perHour); h += 1) { const slice = ys.slice(h * perHour, (h + 1) * perHour), sum = slice.reduce((a, b) => a + b, 0); means.push(round(sum / slice.length, digits)); sums.push(round(sum, digits)); } return { means, sums }; };
  const sorted = [...series].sort((a, b) => a - b), sum = series.reduce((a, b) => a + b, 0), first = series.slice(0, perHour), start = first.reduce((a, b) => a + b, 0) / first.length, now = series[series.length - 1];
  const { means: hours, sums: totals } = byHour(series);
  const rows = o.rows?.map((r) => r.map((v) => round(v, digits)));
  return {
    label: o.label, unit: o.unit, digits, span: o.span, end: o.end, step: o.step, series, hours, totals,
    ...(rows ? { rows, rowHours: rows.map((r) => byHour(r).means), names: o.names ?? rows.map((_, i) => String(i + 1)) } : {}),
    now: round(now, digits), min: round(sorted[0], digits), max: round(sorted[sorted.length - 1], digits), mean: round(sum / series.length, digits),
    p95: round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))], digits), sum: round(sum, digits),
    change: round(now - start, digits), 'change-share': start ? round(((now - start) / start) * 100, 1) : 0,
  };
}

/**
 * The signals the model supplies to the workspace it is bound to: for each signal the binding maps that the workspace draws in this situation, the
 * model's measure on that signal's own grid (its span, step and end), written as the workspace writes a signal, under its own words.
 * @param {Layer} L @param {any} r
 */
export function signalsOf(L, r) {
  /** @type {Record<string, any>} */
  const out = {};
  const drawn = r.records.data.signals, end = r.R.time.end;
  for (const [name, map] of Object.entries(/** @type {Record<string, any>} */ (r.binding.signals))) {
    const s = drawn[name], m = r.R.measures[map.measure];
    if (!s || !m) continue;
    const step = s.step * 60, n = Math.max(1, Math.round((s.span * 60) / s.step)), got = M.measure(r.run, m, { from: end - n * step, step, n });
    if (got.found) continue;
    const rec = { ...recordOf(got.series, { label: s.label, unit: s.unit, digits: s.digits ?? m.digits ?? 1, span: s.span, end: s.end, step: s.step, rows: s.rows ? got.rows : undefined, names: s.names }), measure: map.measure };
    // A signal that is a quantile of observations (each reply a partner gave) says its window's p95 from the observations themselves: every reply
    // in the window, not the p95 of each point's own quantile. Its rows say each partner's the same way, each with how many replies it is of.
    if (m.of === 'reply') Object.assign(rec, observedOf(r.run, m, { from: end - n * step, to: end }, rec.digits));
    /** @type {any} */ (out)[name] = rec;
  }
  return out;
}

/**
 * The p95 of every reply a run recorded in a window (from its start, up to its end), by the engine's own measure over one point that spans the
 * window, with how many replies there were, and the same for each instance the dependency is per (each partner): its name, its replies, its p95.
 * @param {any} run @param {any} m a measure of replies @param {{ from: number, to: number }} w @param {number} digits
 */
export function observedOf(run, m, w, digits) {
  const got = M.measure(run, { ...m, q: 0.95, rows: true }, { from: w.from, step: w.to - w.from, n: 1 });
  const Q = run.requests, k = run.stageIndex.get(m.stage), callee = run.stages[k], counts = new Array(run.instances[k] || 1).fill(0);
  let count = 0;
  for (let q = 0; q < Q.item.length; q++) {
    const t = Q.reply[q];
    if (Number.isNaN(t) || t < w.from || t >= w.to) continue;
    count++;
    counts[callee.per ? run.memberOf(callee.per, run.items.member[Q.item[q]]) : 0]++;
  }
  return {
    p95: round(count ? got.series[0] : 0, digits),
    observed: { from: w.from, to: w.to, count, rows: counts.map((c, i) => ({ name: callee.per ? M.nameOf(run, callee.per, i) : null, count: c, p95: round(c ? got.rows[i][0] : 0, digits) })) },
  };
}

/** The statistics a formula may name of a signal, longest first: {<signal>-change-share} is not {<signal>-change}. */
const STATS = /-(change-share|now|min|max|mean|p95|sum|change)$/;
/**
 * The dashboard as this run says it: every signal the binding maps to a measure is the run's (signalsOf: a reply's p95 from every reply in the
 * window), every signal combined from those is combined again from them, point by point, as the workspace combines it; and every derived value of
 * the workspace is worked again, in its declared order, over them. A tile so describes the run the person inspects, never a formula's estimate of
 * it. A signal the run does not model (no measure is bound to it) stays the situation's formula, and readsOf says, for each derived value, which of
 * the run's signals it reads and which of the formula's. The situation's own values stand beside each (formula) for reference.
 * @param {Layer} L @param {any} r
 */
export function dashboardOf(L, r) {
  const WL = workspaceLayer(r.binding.workspace.design), eff = ws.render.effective(WL, WL.workspaces[r.binding.workspace.id]), decl = eff.ws, found = [...eff.found];
  const data = r.records.data, formula = /** @type {Record<string, any>} */ (data.signals), measured = signalsOf(L, r), values = r.records.values, math = new Set(data.mathNames), decisions = data.decisions;
  /** @type {Record<string, any>} */
  const signals = {};
  /** @type {Record<string, number>} */
  const derived = {};
  /** @type {Set<string>} */
  const fromRun = new Set();
  /** A decision's own value, as the workspace's formulas name it ({<decision>-<member>}). @param {string} n */
  const extra = (n) => { for (const d of Object.keys(decisions)) if (n.startsWith(`${d}-`)) { const v = decisions[d][n.slice(d.length + 1)]; if (['number', 'string', 'boolean'].includes(typeof v)) return v; } return undefined; };
  // What a formula names, in the workspace's own order: an input, a result, a decision's pick, a derived value worked here, a signal's statistic.
  const at = (/** @type {string} */ n) => (n in values ? values[n] : math.has(n) ? data.facts[n].value : decisions[n] ? decisions[n].pick : n in derived ? derived[n] : ws.signals.statOf(signals, n) ?? extra(n));
  for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (decl.signals ?? {}))) {
    if (measured[name]) { signals[name] = measured[name]; fromRun.add(name); continue; }
    const from = Object.entries(/** @type {Record<string, string>} */ (d.from ?? {}));
    if (!from.length || !from.some(([, src]) => fromRun.has(src))) { signals[name] = formula[name]; continue; }
    const sources = Object.fromEntries(from.map(([alias, src]) => [alias, signals[src]])), first = sources[from[0][0]];
    if (from.some(([alias]) => !sources[alias])) { signals[name] = undefined; continue; }
    if (from.some(([alias]) => sources[alias].series.length !== first.series.length)) { found.push(`signal ${name}: its sources do not have the same number of points`); signals[name] = formula[name]; continue; }
    const floor = d.floor ?? 0;
    const series = first.series.map((/** @type {number} */ _, /** @type {number} */ i) => { const v = Number(evaluate(String(d.is), (n) => (n in sources ? sources[n].series[i] : at(n)))); return Number.isFinite(v) ? Math.max(floor, v) : floor; });
    signals[name] = recordOf(series, { label: formula[name]?.label ?? d.label, unit: formula[name]?.unit ?? d.unit, digits: d.digits ?? 1, span: first.span, end: first.end, step: first.step });
    fromRun.add(name);
  }
  for (const [name, m] of Object.entries(/** @type {Record<string, any>} */ (decl.derived ?? {}))) {
    try { const v = evaluate(m.is, at); if (typeof v !== 'number' || !Number.isFinite(v)) { found.push(`derived ${name}: ${m.is} comes to ${JSON.stringify(v)}, not a number`); derived[name] = 0; } else derived[name] = v; }
    catch (e) { found.push(`derived ${name}: ${/** @type {Error} */ (e).message}`); derived[name] = 0; }
  }
  /** The signals a derived value reads, through the derived values and the combined signals it names: { run: [...], formula: [...] }. @param {string} name */
  const readsOf = (name) => {
    const seen = new Set(), sigs = new Set();
    const signal = (/** @type {string} */ s) => { if (seen.has(`s:${s}`)) return; seen.add(`s:${s}`); const d = decl.signals?.[s]; if (d?.from) for (const src of Object.values(/** @type {Record<string, string>} */ (d.from))) signal(src); else sigs.add(s); };
    const visit = (/** @type {string} */ f) => {
      for (const [, n] of String(f).matchAll(/\{([a-z][a-z0-9-]*)\}/g)) {
        if (seen.has(n)) continue;
        seen.add(n);
        if (decl.derived?.[n]) visit(decl.derived[n].is);
        else if (STATS.test(n) && n.replace(STATS, '') in signals) signal(n.replace(STATS, ''));
      }
    };
    visit(decl.derived?.[name]?.is ?? '');
    const all = [...sigs].filter((s) => signals[s]);
    return { run: all.filter((s) => fromRun.has(s)), formula: all.filter((s) => !fromRun.has(s)) };
  };
  return { signals, derived, fromRun, at, readsOf, decl, formula: { signals: formula, derived: data.derived }, found };
}

/**
 * What the report says of the run, at the window's end (now): the items sent today and those scheduled, the count in every state, the answers the
 * senders were given (and the share that failed), the attempts and those that expired, the unresolved and the oldest of them, and where the time went.
 * @param {Layer} L @param {any} r
 */
export function summaryOf(L, r) {
  const run = r.run, R = r.R, end = R.time.end, now = M.at(run, end), last = run.scheduled[run.scheduled.length - 1];
  const I = run.items, A = run.attempts, from = r.window[0];
  let ok = 0, failed = 0, attempts = 0, expired = 0, retried = 0;
  for (let i = 0; i < run.N; i++) { if (I.arrive[i] < from || Number.isNaN(I.answerAt[i])) continue; if (I.answerOk[i]) ok++; else failed++; }
  for (let a = 0; a < A.item.length; a++) { if (A.start[a] < from) continue; attempts++; if (A.out[a] === 2) expired++; if (A.no[a] > 1) retried++; }
  const unknown = new Set(Object.entries(R.states).filter(([, s]) => ['waiting', 'active', 'uncertain'].includes(/** @type {any} */ (s).kind)).map(([id]) => id));
  let oldest = -1;
  for (let i = 0; i < now.arrived; i++) { const s = M.stateOf(run, i, end); if (s && unknown.has(s.state)) { oldest = i; break; } }
  const ev = M.evidence(run, from, end);
  return {
    at: end, clock: M.clock(run, end), scheduled: last.total, arrived: last.arrived, inWindow: run.N - M.at(run, from).arrived, states: now.states,
    answers: { ok, failed, share: ok + failed ? (100 * failed) / (ok + failed) : 0 }, attempts: { total: attempts, expired, retried },
    unresolved: [...unknown].reduce((n, s) => n + (now.states[s] ?? 0), 0), oldest: oldest < 0 ? null : { ...M.stateOf(run, oldest, end), id: M.idOf(run, oldest), index: oldest, age: end - I.arrive[oldest] },
    where: ev.where.slice(0, 6).map((/** @type {any} */ w) => ({ ...w, label: R.stages.find((/** @type {any} */ s) => s.id === w.stage)?.label })),
    scenario: R.scenario ? { id: R.scenario.id, label: R.scenario.label, about: R.scenario.about } : null,
  };
}

/**
 * Where the run's work waited from the window's start to a moment (its end, unless one is given), the item waiting longest there, whole, and where the
 * time went. @param {Layer} L @param {any} r @param {number} [to]
 */
export function evidenceOf(L, r, to) {
  const ev = M.evidence(r.run, r.window[0], Math.max(r.window[0] + 60, to ?? r.window[1]));
  const whole = (/** @type {any} */ x) => (x ? { ...x, label: r.R.stages.find((/** @type {any} */ s) => s.id === x.stage)?.label, stateLabel: r.R.states[x.state]?.label, item: M.item(r.run, x.item) } : null);
  return { waiting: whole(ev.waiting), unresolved: whole(ev.unresolved), where: ev.where.map((/** @type {any} */ w) => ({ ...w, label: r.R.stages.find((/** @type {any} */ s) => s.id === w.stage)?.label })) };
}

/** A measure's statistics over a run's window, as a hold names them (<measure>-now, -max, -mean, -min, -sum). @param {any} r @param {Layer} L */
const statsOf = (r, L) => {
  const grid = windowOf(r, L), out = {};
  for (const [name, m] of Object.entries(r.R.measures)) {
    const got = M.measure(r.run, m, grid);
    if (got.found) continue;
    const xs = got.series, sum = xs.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0);
    Object.assign(out, { [`${name}-now`]: xs[xs.length - 1], [`${name}-max`]: Math.max(...xs), [`${name}-min`]: Math.min(...xs), [`${name}-mean`]: sum / xs.length, [`${name}-sum`]: sum });
  }
  return out;
};

/**
 * An experiment: its starting situation and its change, each run through its binding (the same schedule, the same draws), compared at the window's
 * end, the measures it watches before and after, and each of its holds evaluated over both runs. Everything but the declared change is held: every
 * decision of the workspace that can be chosen stands at its pick in the starting run unless the change names it, so a suggestion that would follow
 * the changed situation (a timeout of 60 seconds suggests queued calls) does not change the configuration behind the learner's back; each decision so
 * held whose suggestion moved is said (held).
 * @param {Layer} L @param {string} file @param {string} id
 */
export function experimentOf(L, file, id) {
  const set = L.experiments[file], x = set?.experiments.find((/** @type {any} */ e) => e.id === id);
  if (!x) return { found: [`no experiment ${file}/${id}`] };
  const before = runOf(L, set.binding, x.from.situation, x.from.model);
  if (!before.run) return { experiment: x, found: before.found };
  const pins = Object.fromEntries(Object.entries(/** @type {Record<string, any>} */ (before.records.data.decisions)).filter(([name, d]) => d.configurable && !(`choose-${name}` in x.change.situation)).map(([name, d]) => [`choose-${name}`, d.pick]));
  const after = runOf(L, set.binding, { ...x.from.situation, ...pins, ...x.change.situation }, { ...x.from.model, ...x.change.model });
  const found = [...(before.found ?? []), ...(after.found ?? [])];
  if (!after.run) return { experiment: x, found };
  const held = Object.entries(/** @type {Record<string, any>} */ (after.records.data.decisions)).filter(([name, d]) => `choose-${name}` in pins && d.suggested !== d.pick).map(([name, d]) => ({ decision: name, label: d.label, pick: d.pick, suggested: d.suggested }));
  const compare = M.compare(before.run, after.run, before.R.time.end), grid = windowOf(before, L);
  const watch = x.watch.map((/** @type {string} */ name) => {
    const m = before.R.measures[name];
    if (!m) { found.push(`experiment ${id}: it watches ${name}, which the model does not measure`); return null; }
    return { measure: name, label: m.label, unit: m.unit, digits: m.digits ?? 1, before: M.measure(before.run, m, grid).series, after: M.measure(after.run, after.R.measures[name], grid).series };
  }).filter(Boolean);
  const sb = statsOf(before, L), sa = statsOf(after, L);
  const look = (/** @type {string} */ name) => {
    if (name === 'same') return compare.same;
    if (name === 'differs') return compare.differs.length;
    const [side, ...rest] = name.split('-'), key = rest.join('-'), r = side === 'before' ? before : side === 'after' ? after : null, s = side === 'before' ? sb : sa;
    if (!r) return undefined;
    if (key in r.R.values) return r.R.values[key];
    return /** @type {any} */ (s)[key];
  };
  const holds = x.holds.map((/** @type {any} */ h) => { let ok = false, why; try { ok = truthy(evaluate(h.is, look)); } catch (e) { why = /** @type {Error} */ (e).message; } return { ...h, held: ok, why }; });
  return { experiment: x, before, after, compare, watch, holds, held, found };
}
