// @ts-check
/**
 * Everything the simulation layer holds, checked in seconds, with no browser and no estate; it prints one line per check and exits 1 when anything is
 * found:
 *
 *   - the layer's data, each file to its draft contract (contracts/*.draft.schema.json), and every reference between them;
 *   - every model at its defaults: it resolves with nothing found; its schedule is exact (each day as many items as its members send, the busiest hour
 *     its share in whole items, nothing lost to rounding); every item's history begins at its arrival and runs forward; every identity is one item's;
 *     two runs are the same run, entry for entry; at every hour of the window every item arrived stands in exactly one state; the views agree (each
 *     count of items in some states, read as a series, ends at the count a moment's picture of the run gives, and the arrivals read as a rate add up
 *     to the items that arrived); every measure is a number at every point;
 *   - every binding, at its workspace's defaults and at every extreme its workspace offers (each number at its least and its most, each choice and each
 *     switch, each candidate of each decision): the workspace draws with nothing found, every param formula comes to a value, the model resolves and
 *     runs with nothing found; every measure it maps is one its model declares and every signal it maps one its workspace declares; and at the
 *     review's situation the anchors hold (data/layer.json: the numbers the design states);
 *   - every experiment: both runs hold every check a run is held to, share every item (the same schedule, the same draws), and bear out each of its
 *     holds; and what it watches is measured;
 *   - every occurrence a world lets a person pick, at the review's situation and at heavy ones: every receipt waiting at its store or carried by
 *     exactly one batch (recorded before it arrived), every batch asked after as many times as the reads, every attempt numbered in order, and the
 *     dashboard's partner reply p95 the p95 of every reply the run recorded, with what is derived from it worked from it;
 *   - every page the server builds, at the review's situation: no script, no style attribute, no template placeholder left in its text, and every
 *     class the stylesheet styles drawn by some page and every class a page draws styled;
 *   - nothing but the layer's contracts, data, tools and runtime sits in the design.
 *
 *   node designs/simulation-layer/scripts/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, ROOT, M, contracts, loadLayer, runOf, experimentOf, windowOf, workspaceLayer, worldOf, signalsOf, dashboardOf, evaluate } from './layer.mjs';
import { reviewOf, runPageOf, experimentPageOf, worldPageOf, refusedOf, ROUTES } from './pages.mjs';
const sceneLayer = await import('../../scene-layer/scripts/layer.mjs');

const t0 = performance.now();
let found = 0;
const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => { found += list.length; console.log(list.length ? `${what}: ${list.length} found\n  ${list.slice(0, 40).join('\n  ')}${list.length > 40 ? `\n  … and ${list.length - 40} more` : ''}` : `${what}: holds (${held})`); };

const { schemas } = contracts();
// The model's contract is the application's (contracts/content/simulation-model.schema.json); the rest are this design's drafts.
report('contracts', Object.entries(schemas).flatMap(([n, s]) => (n === 'model' || s.$id === `https://www.sidefx.io/designs/simulation-layer/${n}.draft.json` ? [] : [`${n}: its $id is ${s.$id}`])), `${Object.keys(schemas).length - 1} draft contracts and the application's model contract`);
const L = loadLayer();
report('data', L.found, `${Object.keys(L.models).length} models, ${Object.keys(L.bindings).length} bindings, ${Object.keys(L.experiments).length} sets of experiments, ${Object.keys(L.worlds).length} worlds`);

/**
 * What a run is held to: its schedule exact, its items' histories forward from their arrivals, one state each at every hour of its window, the views
 * agreeing, and every measure a number. @param {any} run @param {string} name @returns {string[]}
 */
function runProblems(run, name) {
  const out = [], R = run.R, I = run.items, src = R.populations[R.arrivals.from];
  for (const d of run.scheduled) {
    const total = d.perHour.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0), want = src.count * R.arrivals.each;
    if (total !== want) out.push(`${name}: day ${d.day} schedules ${total} items, not ${want}`);
    if (Math.abs(d.perHour[R.arrivals.curve.peak] - want * R.arrivals.curve.share) > 1) out.push(`${name}: day ${d.day}'s busiest hour holds ${d.perHour[R.arrivals.curve.peak]} items, not ${(want * R.arrivals.curve.share).toFixed(1)}`);
  }
  for (let i = 1; i < run.N; i++) if (I.arrive[i] < I.arrive[i - 1]) { out.push(`${name}: items are not in the order they arrive (at ${i})`); break; }
  let backwards = 0, late = 0;
  for (let i = 0; i < run.N; i++) {
    const from = run.logFrom[i], to = run.logFrom[i + 1];
    if (to === from || run.log.t[run.logOrder[from]] !== I.arrive[i]) late++;
    for (let x = from + 1; x < to; x++) if (run.log.t[run.logOrder[x]] < run.log.t[run.logOrder[x - 1]]) backwards++;
  }
  if (late) out.push(`${name}: ${late} items' histories do not begin at their arrival`);
  if (backwards) out.push(`${name}: ${backwards} entries of items' histories run backwards`);
  const ids = new Set();
  for (let i = 0; i < run.N; i++) ids.add(M.idOf(run, i));
  if (ids.size !== run.N) out.push(`${name}: ${run.N - ids.size} identities name more than one item`);
  const [w0, w1] = R.time.window;
  for (let t = w0; t <= w1; t += 3600) {
    const A = M.at(run, t), n = Object.values(A.states).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0);
    if (n !== A.arrived) out.push(`${name}: at ${t} s, ${A.arrived} items arrived and ${n} stand in a state`);
  }
  // The views agree: a count read as a series ends where a picture of the moment stands, and arrivals read as a rate add up.
  const grid = windowOf({ R }, L), end = grid.from + grid.n * grid.step, A = M.at(run, end);
  for (const [mid, m] of Object.entries(R.measures)) {
    const got = M.measure(run, m, grid);
    if (got.found) continue;
    if (got.series.length !== grid.n || !got.series.every((/** @type {number} */ v) => Number.isFinite(v))) { out.push(`${name}: measure ${mid} is not a number at every point`); continue; }
    if (m.of === 'in' && !m.stage) { const want = m.states.reduce((/** @type {number} */ a, /** @type {string} */ s) => a + (A.states[s] ?? 0), 0); if (got.series[grid.n - 1] !== want) out.push(`${name}: measure ${mid} ends at ${got.series[grid.n - 1]}, and the run at its end has ${want} in ${m.states.join(', ')}`); }
    if (m.of === 'arrivals') { const sum = got.series.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0) / ((m.per ?? grid.step) / grid.step), arrived = A.arrived - M.at(run, grid.from).arrived; if (Math.abs(sum - arrived) > 1e-6) out.push(`${name}: measure ${mid} adds up to ${sum} items, and ${arrived} arrived in the window`); }
  }
  return out;
}

// Every model, at its defaults: it resolves, runs the same twice, and holds what a run is held to.
for (const [id, model] of Object.entries(L.models)) {
  const R = M.resolve(model, {}, evaluate), a = M.run(R), b = M.run(M.resolve(model, {}, evaluate));
  const same = a.log.t.length === b.log.t.length && a.log.t.every((/** @type {number} */ x, /** @type {number} */ i) => x === b.log.t[i] && a.log.s[i] === b.log.s[i] && a.log.i[i] === b.log.i[i]);
  report(`model ${id}`, [...R.found, ...(same ? [] : ['two runs of it differ']), ...runProblems(a, `model ${id}`)], `${R.stages.length} stages, ${a.N} items to ${String(R.params['end-hour'] ?? '')}:00, ${a.log.t.length} entries, the same twice`);
}

/** Every situation a workspace offers at its extremes: each number at its least and its most, each choice and switch, each candidate. @param {string} design @param {string} wsId */
function extremesOf(design, wsId) {
  const WL = workspaceLayer(design), decl = /** @type {any} */ (WL).workspaces[wsId], inputs = effectiveInputs(WL, decl), out = [''];
  for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (inputs))) {
    // A count with no most is tried as far as its range reaches.
    if (d.kind === 'number') out.push(`${name}=${d.min}`, `${name}=${d.max ?? d.reach}`);
    else if (d.kind === 'choice') for (const o of d.options) out.push(`${name}=${o.id}`);
    else if (d.kind === 'switch') out.push(`${name}=on`, `${name}=off`);
  }
  return { situations: out, WL };
}
/** A workspace's inputs with the situation it takes from another laid under them. @param {any} WL @param {any} decl @returns {Record<string, any>} */
function effectiveInputs(WL, decl) {
  if (!decl.situation) return decl.inputs ?? {};
  const base = WL.read(decl.situation.file);
  return { ...effectiveInputs(WL, base), ...(decl.inputs ?? {}) };
}

// Every binding, at its workspace's defaults and extremes, and the anchors at the review's situation.
for (const [id, b] of Object.entries(L.bindings)) {
  const out = [], model = L.models[b.model];
  for (const name of Object.keys(b.params)) if (!(name in model.params)) out.push(`binding ${id}: it sets ${name}, which ${b.model} has no param of`);
  for (const [sig, map] of Object.entries(/** @type {Record<string, any>} */ (b.signals))) if (!model.measures[map.measure]) out.push(`binding ${id}: signal ${sig} maps to ${map.measure}, which ${b.model} does not measure`);
  const { situations } = extremesOf(b.workspace.design, b.workspace.id);
  const first = runOf(L, id, '');
  const declared = new Set(Object.keys(first.records?.data.decl ?? {}));
  for (const sig of Object.keys(b.signals)) if (!declared.has(sig)) out.push(`binding ${id}: signal ${sig} is no signal of ${b.workspace.id}`);
  // Each candidate of each decision, chosen.
  for (const [name, d] of Object.entries(/** @type {Record<string, any>} */ (first.records?.data.decisions ?? {}))) if (d.configurable) for (const c of d.candidates) situations.push(`choose-${name}=${c.id}`);
  let runs = 0;
  for (const q of situations) {
    const r = runOf(L, id, q);
    runs++;
    out.push(...(r.found ?? []).map((f) => `at ${q || 'the defaults'}: ${f}`));
    if (r.run) out.push(...runProblems(r.run, `${id} at ${q || 'the defaults'}`));
  }
  if (L.layer.review.binding === id) {
    const r = runOf(L, id, L.layer.review.situation);
    for (const a of L.layer.anchors) { const v = r.R?.values[a.value]; if (v === undefined || Number(v.toFixed(a.digits)) !== a.is) out.push(`anchor ${a.value}: ${v} at the review's situation, not ${a.is} (${a.says})`); }
    // Each signal the model supplies comes on the grid the workspace draws that signal on: as many points, the same span, step and end.
    const sig = /** @type {Record<string, any>} */ (signalsOf(L, r)), drawn = r.records.data.signals;
    for (const [name, s] of Object.entries(/** @type {Record<string, any>} */ (sig))) {
      const w = drawn[name];
      if (s.series.length !== w.series.length || s.span !== w.span || s.step !== w.step || s.end !== w.end) out.push(`signal ${name}: the model's comes as ${s.series.length} points over ${s.span} h a ${s.step} min to ${s.end}, the workspace's as ${w.series.length} over ${w.span} h a ${w.step} min to ${w.end}`);
      if (!s.series.every((/** @type {number} */ v) => Number.isFinite(v))) out.push(`signal ${name}: the model's is not a number at every point`);
    }
    for (const name of Object.keys(b.signals)) if (drawn[name] && !sig[name]) out.push(`signal ${name}: the workspace draws it at the review's situation and the model supplies none`);
  }
  report(`binding ${id}`, out, `${runs} situations of ${b.workspace.id} run, ${Object.keys(b.signals).length} signals mapped, ${L.layer.anchors.length} anchors at the review's situation`);
}

// Every experiment: both runs hold, share every item, and bear out what it claims.
for (const [file, set] of Object.entries(L.experiments)) {
  for (const x of set.experiments) {
    const r = experimentOf(L, file, x.id), out = [...(r.found ?? [])];
    if (r.before?.run && r.after?.run) {
      out.push(...runProblems(r.before.run, `${x.id} before`), ...runProblems(r.after.run, `${x.id} after`));
      if (r.compare.other) out.push(`${x.id}: ${r.compare.other} items are not the same in both runs`);
      for (const h of r.holds) if (!h.held) out.push(`${x.id}: "${h.says}" does not hold (${h.is}${h.why ? `: ${h.why}` : ''})`);
      for (const m of x.watch) if (!r.before.R.measures[m]) out.push(`${x.id}: it watches ${m}, which is not measured`);
    }
    report(`experiment ${x.id}`, out, `${r.compare?.same ?? 0} items in both runs, ${r.compare?.differs.length ?? 0} in another state at the end, ${r.holds?.length ?? 0} holds borne out${r.held?.length ? `, ${r.held.length} decisions held at their starting pick` : ''}`);
  }
}

// Every world: at the review's situation, and under each scenario of its model, every thing's words are filled at every hour of the window.
for (const [id, w] of Object.entries(L.worlds)) {
  const out = [], b = L.bindings[w.binding], model = L.models[b.model];
  let filled = 0;
  for (const scenario of ['none', ...Object.keys(model.scenarios ?? {})]) {
    const r = runOf(L, w.binding, L.layer.review.binding === w.binding ? L.layer.review.situation : '', { scenario });
    if (!r.run) { out.push(...(r.found ?? [])); continue; }
    for (let t = r.window[0] + 3600; t <= r.window[1]; t += 3600) {
      const got = worldOf(L, id, r, t);
      for (const [thing, x] of Object.entries(/** @type {Record<string, any>} */ (got.things))) { filled++; if (/\{[a-z][a-z0-9-]*\}/.test(x.says) || /NaN|undefined/.test(x.says)) out.push(`world ${id} ${thing} under ${scenario} at ${got.time}: ${x.says}`); }
    }
  }
  report(`world ${id}`, out, `${Object.keys(w.things).length} things of ${w.figure.infographic}, ${filled} readings filled`);
}


// Every page the server builds, at the review's situation: no script, no style attribute, no placeholder; the stylesheet and the pages agree on every class.
{
  const out = [], review = L.layer.review, sit = new URLSearchParams(review.situation), pages = /** @type {Record<string, string>} */ ({});
  const run = (/** @type {Record<string, string>} */ more) => { const p = new URLSearchParams(sit); for (const [k, v] of Object.entries(more)) p.set(k, v); return runPageOf(L, review.binding, p, { theme: 'dark' }); };
  /** @param {string} name @param {{ html: string, found: string[] }} got */
  const take = (name, got) => { out.push(...got.found.map((f) => `${name}: ${f}`)); pages[name] = got.html; };
  const firstStage = (/** @type {(s: any) => boolean} */ pick) => Object.values(runOf(L, review.binding, review.situation).R.stages).find(pick)?.id ?? '';
  pages.review = reviewOf(L, { theme: 'dark' });
  take('run', run({}));
  const r0 = runOf(L, review.binding, review.situation), ev0 = r0.run ? M.at(r0.run, r0.window[1]) : null;
  const withUnits = ev0 ? ev0.units[0]?.stage : '';
  const mid = r0.window[1] - 600;
  take('run with an item and a stage', run({ at: String(mid), item: M.idOf(r0.run, M.at(r0.run, mid).arrived - 1), stage: withUnits ?? firstStage(() => true) }));
  take('run with a choice made', run({ 'choose-retries': 'no-retry' }));
  take('run in light', runPageOf(L, review.binding, sit, { theme: 'light' }));
  for (const [file, set] of Object.entries(L.experiments)) for (const x of set.experiments) take(`experiment ${x.id}`, experimentPageOf(L, file, x.id, new URLSearchParams(''), { theme: 'dark' }));
  pages.refused = refusedOf(L, L.words.title, ['x'], { theme: 'dark' });
  const drawn = new Set(), styled = new Set(), css = fs.readFileSync(path.join(DESIGN, 'styles/simulation.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [name, html] of Object.entries(pages)) {
    if (/<script/i.test(html)) out.push(`${name}: it carries a script`);
    if (/\sstyle\s*=/i.test(html)) out.push(`${name}: it carries a style attribute`);
    const text = html.replace(/<[^>]*>/g, ' ');
    const holes = text.match(/\{[^}]*\}/g);
    if (holes) out.push(`${name}: a template placeholder is left in its text: ${holes.slice(0, 3).join(' ')}`);
    for (const m of html.matchAll(/class="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) drawn.add(c);
  }
  for (const m of css.matchAll(/\.([a-zA-Z][\w-]*)/g)) styled.add(m[1]);
  for (const c of drawn) if (!styled.has(c)) out.push(`class ${c} is drawn by a page and styled by no rule`);
  // A world's page draws classes too (its form, and the scene's figure this stylesheet sizes); the worlds' own check holds every class it draws.
  const SLw = sceneLayer.loadLayer(), worldIds = Object.keys(SLw.scenes).filter((id) => SLw.scenes[id].model);
  for (const id of worldIds) for (const m of worldPageOf(L, id, sit, { theme: 'dark' }).html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/class="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) drawn.add(c);
  for (const c of styled) if (!drawn.has(c)) out.push(`class ${c} is styled and drawn by no page`);
  report('pages', out, `${Object.keys(pages).length} pages built, ${drawn.size} classes drawn and styled, no script, no style attribute, no placeholder`);
}

// Every world in 3D (a scene of the scene layer that plays a model a binding runs), at the review's situation and with the situation's counts changed:
// it builds with nothing found; the object counts are the situation's (every population the model counts by a param stands exactly that many members,
// so 100 stores stand 100 storefronts); its only scripts are its runtime's files and its data; every class it draws is styled by its stylesheets.
{
  const out = [], review = L.layer.review, styledBy = new Set();
  for (const sheet of [...L.layer.pages.worldStyles, ROUTES.styles]) for (const m of fs.readFileSync(path.join(ROOT, sheet.slice(1)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.([a-zA-Z][\w-]*)/g)) styledBy.add(m[1]);
  const SL = sceneLayer.loadLayer();
  let built = 0, members = 0;
  for (const [id, scene] of Object.entries(/** @type {Record<string, any>} */ (SL.scenes))) {
    if (!scene.model) continue;
    const model = L.models[scene.model.file.split('/').pop().replace(/\.json$/, '')];
    if (!model) continue;
    for (const more of [{}, { stores: '100', partners: '3', regions: '2' }]) {
      const p = new URLSearchParams(review.situation);
      for (const [k, v] of Object.entries(more)) p.set(k, v);
      const got = worldPageOf(L, id, p, { theme: 'dark' }), name = `world ${id} at ${p}`;
      built++;
      out.push(...got.found.map((f) => `${name}: ${f}`));
      if (got.found.length) continue;
      const R = JSON.parse(/<script type="application\/json" data-sl-model>([\s\S]*?)<\/script>/.exec(got.html)?.[1] ?? 'null');
      if (!R) { out.push(`${name}: it carries no model`); continue; }
      for (const pop of scene.populations ?? []) {
        if (!pop.count.population) continue;
        const declared = model.populations[pop.count.population].count, param = /^\{([a-z][a-z0-9-]*)\}$/.exec(String(declared))?.[1], count = R.populations[pop.count.population].count;
        members += count;
        if (param && count !== R.params[param]) out.push(`${name}: population ${pop.id} stands ${count} members, and the situation says ${R.params[param]}`);
        if (param && more[/** @type {keyof typeof more} */ (param)] !== undefined && count !== Number(more[/** @type {keyof typeof more} */ (param)])) out.push(`${name}: population ${pop.id} stands ${count} members, not the ${more[/** @type {keyof typeof more} */ (param)]} the address asks for`);
      }
      for (const m of got.html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) if (!/\bsrc="/.test(m[1]) && !/type="application\/json"/.test(m[1])) out.push(`${name}: it carries code of its own in a script`);
      if (/\sstyle\s*=/i.test(got.html.replace(/<script[\s\S]*?<\/script>/g, ''))) out.push(`${name}: it carries a style attribute`);
      for (const m of got.html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/class="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c && !styledBy.has(c)) out.push(`${name}: class ${c} is styled by none of its stylesheets`);
    }
  }
  report('worlds', [...new Set(out)], `${built} world pages built, ${members} members stood, each count the situation's`);
}

// Every occurrence a world lets a person pick is its own, with the identity, time and parent the run gives it (the SRE spatial simulation product
// specification: every batch, attempt and transaction individually addressable), at the review's situation and at a heavy one (100 stores, 6,000
// transactions a day each, 24 too): every receipt a store records is waiting at its store or carried by exactly one of its batches, each batch
// carrying exactly what its store recorded since its previous one, its last receipt recorded before it arrived and the next one after, so a receipt
// keeps its name and its time when its batch carries it away; every batch is asked after as many times as the situation's reads, every read after the
// batch arrived; every batch's attempts are numbered 1, 2, … in the order they start, none before the batch arrived, none ending before it started;
// and the dashboard's partner reply p95 is the p95 of every reply the run recorded in its window (counted here from the run's own requests), with each
// derived value that reads it worked from that p95, not the formula's.
{
  const out = [], review = L.layer.review;
  let receipts = 0, batches = 0, reads = 0, attempts = 0, replies = 0, situations = 0;
  for (const more of [{}, { stores: '100', transactions: '6000' }, { stores: '100', transactions: '24' }]) {
    const p = new URLSearchParams(review.situation);
    for (const [k, v] of Object.entries(more)) p.set(k, v);
    const r = runOf(L, review.binding, p.toString()), name = `at ${p}`;
    if (!r.run) { out.push(...(r.found ?? []).map((f) => `${name}: ${f}`)); continue; }
    situations++;
    const run = r.run, I = run.items, R = run.R, C = R.arrivals.carries, src = R.populations[R.arrivals.from], end = R.time.end;
    if (more.transactions !== undefined && C.each !== Number(more.transactions)) out.push(`${name}: each store records ${C.each} transactions a day, not the ${more.transactions} the address asks for`);
    for (let m = 0; m < src.count; m++) {
      let next = M.pending(run, m, 0).from;
      const first = next;
      for (let x = run.memberFrom[m]; x < run.memberFrom[m + 1]; x++) {
        const i = run.memberOrder[x], at = I.arrive[i], before = M.pending(run, m, at - 1e-6), carried = I.carried[i];
        batches++;
        if (before.from !== next) { out.push(`${name}: ${M.idOf(run, i)} carries from receipt ${before.from} of its store, and its previous batch carried up to ${next}`); break; }
        if (before.count !== carried) { out.push(`${name}: ${M.idOf(run, i)} carries ${carried} receipts, and its store had ${before.count} waiting when it arrived`); break; }
        if (carried > 0 && M.recordOf(run, m, next + carried - 1).at > at) out.push(`${name}: ${M.idOf(run, i)}'s last receipt was recorded after it arrived`);
        if (M.recordOf(run, m, next + carried).at <= at) out.push(`${name}: the receipt after ${M.idOf(run, i)}'s last was recorded before it arrived, and it does not carry it`);
        next += carried;
      }
      const left = M.pending(run, m, end);
      if (left.from !== next) out.push(`${name}: store ${m}'s receipts waiting at the end start at ${left.from}, and its last batch carried up to ${next}`);
      receipts += next - first + left.count;
    }
    const P = R.arrivals.polls, want = Number(r.params.reads);
    if (P.count !== want) out.push(`${name}: every batch is asked after ${P.count} times, and the situation says ${want}`);
    for (let i = 0; i < run.N; i++) {
      const x = M.item(run, i).polls;
      reads += x.count;
      if (!(x.first > I.arrive[i]) || !(x.every > 0)) { out.push(`${name}: ${M.idOf(run, i)} is asked after before it arrived`); break; }
      const from = run.attemptsFrom[i], to = run.attemptsFrom[i + 1];
      for (let y = from; y < to; y++) {
        const a = run.attemptsOrder[y];
        attempts++;
        if (run.attempts.item[a] !== i || run.attempts.no[a] !== y - from + 1) { out.push(`${name}: ${M.idOf(run, i)}'s attempt ${y - from + 1} is numbered ${run.attempts.no[a]}`); break; }
        if (run.attempts.start[a] < I.arrive[i] || (y > from && run.attempts.start[a] < run.attempts.start[run.attemptsOrder[y - 1]])) out.push(`${name}: ${M.idOf(run, i)}'s attempt ${run.attempts.no[a]} starts out of order`);
        if (run.attempts.out[a] !== 0 && !(run.attempts.end[a] >= run.attempts.start[a])) out.push(`${name}: ${M.idOf(run, i)}'s attempt ${run.attempts.no[a]} ends before it starts`);
      }
    }
    // The partner reply p95, counted here from the run's own requests.
    const D = dashboardOf(L, r), lat = D.signals.latency;
    out.push(...D.found.map((f) => `${name}: dashboard: ${f}`));
    if (!lat?.observed) { out.push(`${name}: the dashboard's partner reply is not the run's replies`); continue; }
    const Q = run.requests, xs = [];
    for (let q = 0; q < Q.item.length; q++) { const t = Q.reply[q]; if (!Number.isNaN(t) && t >= lat.observed.from && t < lat.observed.to) xs.push((t - Q.enq[q]) * 1000); }
    xs.sort((a, b) => a - b);
    replies += xs.length;
    const p95 = xs.length ? Number(xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.95))].toFixed(lat.digits)) : 0;
    if (lat.observed.count !== xs.length) out.push(`${name}: the dashboard counts ${lat.observed.count} replies in its window, and the run recorded ${xs.length}`);
    if (lat.p95 !== p95) out.push(`${name}: the dashboard's partner reply p95 is ${lat.p95} ms, and the p95 of the run's ${xs.length} replies is ${p95} ms`);
    for (const [dname, dm] of Object.entries(/** @type {Record<string, any>} */ (D.decl.derived ?? {}))) {
      if (!String(dm.is).includes('{latency-p95}')) continue;
      const v = evaluate(dm.is, (/** @type {string} */ n) => (n === 'latency-p95' ? p95 : D.at(n)));
      if (Math.abs(Number(v) - D.derived[dname]) > 1e-9) out.push(`${name}: the dashboard's ${dname} is ${D.derived[dname]}, and from the run's p95 it is ${v}`);
    }
  }
  report('occurrences', out, `${situations} situations: ${receipts} receipts each waiting or in one batch, ${batches} batches, ${reads} status reads, ${attempts} attempts numbered in order, ${replies} partner replies behind the dashboard's p95`);
}

// Nothing but the layer's contracts, data, tools, runtime and stylesheet sits in the design.
// Its documents are its README and the owner's controlling product specification (2026-11-25); neither is a page.
const kept = new Set(['README.md', 'SRE-Spatial-Simulation-Product-Specification.md', 'contracts', 'data', 'scripts', 'styles']), files = [];
for (const name of fs.readdirSync(DESIGN)) if (!kept.has(name)) files.push(`${name}: the design keeps no page or page data; every page is built when it is asked for`);
for (const name of fs.readdirSync(path.join(DESIGN, 'scripts'))) if (!/\.(mjs|js)$/.test(name)) files.push(`scripts/${name}: not a tool or the runtime`);
report('files', files, 'nothing but contracts, data, tools and the runtime');

console.log(`${found ? `${found} found` : 'everything holds'} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(found ? 1 : 0);
