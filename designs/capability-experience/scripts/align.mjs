// @ts-check
/**
 * Holds every capability's UI/UX contract (data/experiences) to what it must align with:
 *   - the capability's contract, as its document keeps it: the experience, authority (id, version, digest), scenario digest, input and
 *     outcome contracts it names; every input field it names; an end for every variant the outcome contract declares, and for unmatched;
 *   - its scenario circuit, which is all its scenarios (data/graphs, read with no run; the scenarios the contract names, else every one): a beat
 *     for every operation of them, none for an operation they lack (unless a kept run executed it, and the step says ran), every scenario it
 *     names one of its graph's by digest, every finding a step carries one of the vocabulary's (so it has its route), every folded step folding into a beat of its own contract, every stage and region it names its component's;
 *   - every kept run of it (data/timelines): a step for every operation that ran, a child for every call the run's graph made and none for a
 *     step that called nothing;
 *   - the vocabulary (data/kinds): every component and beat kind, and every glyph one of the app's, every emblem an artwork asset the
 *     infographic layer retains.
 * A problem fails the check. A note is what the estate or a run says that the contract draws truthfully (a run's outcome its contract does
 * not declare, an operation the declaration no longer has), shown on the capability's alignment page beside its circuit.
 * Every value a contract shows is a pointer into its own output, held to the run's output when a page reads it (pointers()).
 *
 *   import { align, pointers } from './align.mjs';
 *   const A = align(load());   // { problems: string[], notes: Map<capability, string[]>, steps: Map<capability, Map<operation, status>> }
 */
import { circuitOf, executionsOf } from './model.mjs';

/** @param {ReturnType<typeof import('./model.mjs').load>} M */
export function align(M) {
  /** @type {string[]} */
  const problems = [];
  /** @type {Map<string, string[]>} */
  const notes = new Map();
  /** @type {Map<string, Map<string, { status: 'holds' | 'ran' | 'missing', says: string }>>} */
  const steps = new Map();
  const emblems = M.emblems;
  const beats = new Set(M.kinds.beats.map((/** @type {any} */ b) => b.id));
  const components = new Set(M.kinds.components.map((/** @type {any} */ c) => c.id));
  const note = (/** @type {string} */ c, /** @type {string} */ s) => { if (!notes.get(c)?.includes(s)) notes.set(c, [...(notes.get(c) ?? []), s]); };
  const glyph = (/** @type {string} */ c, /** @type {string} */ where, /** @type {string | undefined} */ g) => { if (g && !M.icons.has(g)) problems.push(`${c} ${where}: ${g} is none of the app's glyphs`); };
  const kinds = new Map(M.kinds.shows.map((/** @type {any} */ k) => [k.id, k]));
  const charts = new Map(M.kinds.charts.map((/** @type {any} */ k) => [k.id, k]));
  const tones = new Set(M.kinds.statuses.map((/** @type {any} */ t) => t.id));
  /**
   * A chart: one of the vocabulary's, naming what its form reads and nothing else (items, each a value or a document's cell, a step only where the
   * form has steps; or the show's own table, with the columns of its rows or its count), its tones the vocabulary's and its glyphs the app's.
   * @param {string} c @param {string} where @param {any} v
   */
  const chartOf = (c, where, v) => {
    const C = v.chart, f = charts.get(C.form);
    if (!f) { problems.push(`${c} ${where}: a chart of ${C.form}, which is none of the vocabulary's charts`); return; }
    for (const r of ['items', 'rows', 'count']) {
      if (r === f.reads && !C[r]) problems.push(`${c} ${where}: a chart of ${f.id} reads ${r}, and names none`);
      if (r !== f.reads && C[r]) problems.push(`${c} ${where}: a chart of ${f.id} reads ${f.reads}, and names ${r}`);
    }
    for (const need of f.needs ?? []) if (C.rows && !C.rows[need]) problems.push(`${c} ${where}: a chart of ${f.id} needs the column of each row's ${need}, and names none`);
    if (f.reads === 'items' && (v.value || v.from)) problems.push(`${c} ${where}: a chart of ${f.id} reads its items, and the show names a value of its own`);
    if (f.reads !== 'items' && !v.from) problems.push(`${c} ${where}: a chart of ${f.id} reads the rows of a table, and selects no part of a document`);
    for (const it of C.items ?? []) {
      if (!!it.role !== !!f.roles) problems.push(`${c} ${where} item ${it.label}: ${f.roles ? 'a role of a chart of ' + f.id + ' names none' : 'names a role, and a chart of ' + f.id + ' has none'}`);
      if (it.from && !it.from.cell) problems.push(`${c} ${where} item ${it.label}: selects a part of a document and no cell of it`);
      if (!!it.step !== !!f.steps) problems.push(`${c} ${where} item ${it.label}: ${f.steps ? 'a step of a chart of ' + f.id + ' names none' : 'names a step, and a chart of ' + f.id + ' has none'}`);
    }
    for (const t of C.tones ?? []) { if (!tones.has(t.tone)) problems.push(`${c} ${where}: tone ${t.tone} is none of the vocabulary's statuses`); glyph(c, `${where} tone ${t.is}`, t.glyph); }
  };
  /**
   * A value it shows: a kind of the vocabulary's, standing where that kind stands (a panel under a stage or in a region that waits for one of
   * the capabilities it gathers), a document's part selected only where a part is drawn (a cell only for a fact), and its glyphs the app's.
   * @param {string} c @param {string} where @param {any} v @param {{ stage?: string, gathers?: string[] }} at
   */
  const show = (c, where, v, at) => {
    const k = kinds.get(v.as ?? 'words');
    glyph(c, where, v.glyph);
    for (const f of v.facts ?? []) { glyph(c, `${where} fact ${f.label}`, f.glyph); if (f.from && !f.from.cell) problems.push(`${c} ${where} fact ${f.label}: selects a part of a document and no cell of it`); }
    if (!k) { problems.push(`${c} ${where}: as ${v.as}, which is none of the vocabulary's shows`); return; }
    if (v.facts && v.as !== 'facts') problems.push(`${c} ${where}: has facts and is drawn as ${k.id}`);
    if (v.chart && v.as !== 'chart') problems.push(`${c} ${where}: has a chart and is drawn as ${k.id}`);
    if (v.as === 'chart' && v.chart) chartOf(c, where, v);
    if (v.from?.cell) problems.push(`${c} ${where}: a cell is a fact's, and it is drawn as ${k.id}`);
    if ((k.id === 'sections' || k.id === 'table') && !v.from) problems.push(`${c} ${where}: as ${k.id} selects no part of a document`);
    if (v.from && k.stands !== 'panel') problems.push(`${c} ${where}: selects a part of a document, and ${k.id} is drawn whole`);
    if (v.wide && k.stands !== 'panel') problems.push(`${c} ${where}: wide, and ${k.id} is no panel`);
    if (at.gathers) {
      if (k.stands !== 'panel') problems.push(`${c} ${where}: a region shows panels, and ${k.id} is none`);
      if (!v.after || !at.gathers.includes(v.after)) problems.push(`${c} ${where}: waits for ${v.after ?? 'nothing'}, which the region does not gather`);
      else if (v.by && !executionsOf(M, v.after).some(({ x }) => x.by === v.by)) problems.push(`${c} ${where}: waits for ${v.after} invoked by ${v.by}, which no kept run did`);
      if (v.cell && v.after && !executionsOf(M, v.after).some(({ x }) => (x.operations ?? []).some((/** @type {any} */ o) => o.id === v.cell))) problems.push(`${c} ${where}: reads the kept outcome of ${v.after}'s ${v.cell}, an operation no kept run of it ran`);
    } else if (v.after || v.by || v.cell) problems.push(`${c} ${where}: waits for ${v.after}, and only a region's panel waits`);
    if (k.stands === 'panel' && !at.gathers && !at.stage) problems.push(`${c} ${where}: a panel stands under a step's stage or in a region, and this stands in neither`);
  };
  for (const [file, E] of M.experiences) {
    const c = E.capability;
    if (file !== c) problems.push(`${M.folders.experiences}/${file}.json: it draws ${c}, not its file's name`);
    const cap = M.capabilities.get(c);
    if (!cap) { problems.push(`${c}: no capability document of the console's holds it`); continue; }
    // The capability's contract, by identity and digest.
    const want = { experience: cap.words?.experience?.id ?? null, 'authority id': cap.authority.id, 'authority version': cap.authority.version, 'authority digest': cap.authority.digest, scenario: cap.scenario.digest, input: cap.contracts.input, output: cap.contracts.output };
    const has = { experience: E.aligns.experience, 'authority id': E.aligns.authority.id, 'authority version': E.aligns.authority.version, 'authority digest': E.aligns.authority.digest, scenario: E.aligns.scenario, input: E.aligns.input, output: E.aligns.output };
    for (const [k, v] of Object.entries(want)) if (/** @type {any} */ (has)[k] !== v) problems.push(`${c}: aligns ${k} names ${/** @type {any} */ (has)[k]}, and the capability's document says ${v}`);
    const fields = new Set(cap.given.fields.map((/** @type {any} */ f) => f.name));
    for (const g of E.component.given ?? []) { if (!fields.has(g.field)) problems.push(`${c}: given ${g.field} is no field of ${cap.given.contract}`); glyph(c, `given ${g.field}`, g.glyph); }
    if (!components.has(E.component.kind)) problems.push(`${c}: component ${E.component.kind} is none of the vocabulary's`);
    glyph(c, 'component', E.component.glyph);
    if (E.component.emblem && !emblems.has(E.component.emblem)) problems.push(`${c}: emblem ${E.component.emblem} is no artwork the infographic layer retains`);
    if (E.component.headline) show(c, 'headline', E.component.headline, {});
    const stages = new Set((E.component.stages ?? []).map((/** @type {any} */ s) => s.id));
    for (const s of E.component.stages ?? []) glyph(c, `stage ${s.id}`, s.glyph);
    for (const r of E.component.regions ?? []) {
      glyph(c, `region ${r.id}`, r.glyph);
      for (const g of r.gathers) if (!M.capabilities.has(g)) problems.push(`${c}: region ${r.id} gathers ${g}, which no capability document holds`);
      for (const v of r.shows ?? []) show(c, `region ${r.id} shows ${v.label}`, v, { gathers: r.gathers });
    }
    // Its scenario circuit and every kept run of it.
    const graph = M.graphs.get(c), spans = E.aligns.scenarios?.map((/** @type {any} */ s) => s.id);
    for (const s of E.aligns.scenarios ?? []) if (graph?.scenarios.find((/** @type {any} */ g) => g.id === s.id)?.digest !== s.digest) problems.push(`${c}: aligns scenario ${s.id} ${s.digest.slice(7, 19)}, which is no scenario of its graph by that digest`);
    for (const g of graph?.scenarios ?? []) if (spans && !spans.includes(g.id)) note(c, M.kinds.words.otherScenario.replace('{scenario}', g.id).replace('{n}', String(g.operations.length)));
    const ops = new Map(circuitOf(M, cap, spans).map((/** @type {any} */ o) => [o.name, o]));
    const runs = executionsOf(M, c);
    const ran = new Map(runs.flatMap(({ run, x }) => x.operations.map((/** @type {any} */ o) => [o.id, { run, role: o.role }])));
    const calls = new Set(runs.flatMap(({ x }) => x.operations.filter((/** @type {any} */ o) => o.role === 'call').map((/** @type {any} */ o) => o.id)));
    /** @type {Map<string, { status: 'holds' | 'ran' | 'missing', says: string }>} */
    const status = new Map();
    const named = new Map(E.steps.map((/** @type {any} */ s) => [s.operation, s]));
    if (named.size !== E.steps.length) problems.push(`${c}: a step names an operation twice`);
    for (const s of E.steps) {
      if (s.finding) { const F = M.kinds.derive.findings[s.finding]; if (F) note(c, `${s.operation}: ${F.says} ${F.route}`); else problems.push(`${c} ${s.operation}: finding ${s.finding} is none of the vocabulary's, so it has no route`); }
      if (!beats.has(s.beat)) problems.push(`${c} ${s.operation}: beat ${s.beat} is none of the vocabulary's`);
      if (ops.has(s.operation)) { if (s.ran) problems.push(`${c} ${s.operation}: says ran, and the declaration has it`); status.set(s.operation, { status: 'holds', says: 'declared' }); }
      else if (s.ran && ran.has(s.operation)) { status.set(s.operation, { status: 'ran', says: `run ${ran.get(s.operation)?.run.short}` }); note(c, `Run ${ran.get(s.operation)?.run.short} executed ${s.operation}, which the current declaration (version ${cap.authority.version}) no longer has. Its beat stands for the run as it ran.`); }
      else problems.push(`${c} ${s.operation}: no operation of its circuit${s.ran ? ' or of a kept run' : ''} is named so`);
      if (s.presents === 'folded') {
        const host = named.get(s.into);
        if (!host) problems.push(`${c} ${s.operation}: folds into ${s.into}, which is no step of it`);
        else if (host.presents !== 'beat') problems.push(`${c} ${s.operation}: folds into ${s.into}, which folds itself`);
        else if (s.stage && host.stage !== s.stage) problems.push(`${c} ${s.operation}: stands in ${s.stage}, and the beat it folds into in ${host.stage}`);
      }
      if (stages.size && !s.stage) problems.push(`${c} ${s.operation}: its component has stages and it names none`);
      if (s.stage && !stages.has(s.stage)) problems.push(`${c} ${s.operation}: stage ${s.stage} is none of its component's`);
      if (s.child?.input && s.child.as !== 'card') problems.push(`${c} ${s.operation}: names where its child's input stands, and only a card shows it`);
      if (s.child && runs.length && !calls.has(s.operation)) problems.push(`${c} ${s.operation}: says how its child appears, and no kept run's graph made it a call`);
      if (!s.child && calls.has(s.operation)) problems.push(`${c} ${s.operation}: a kept run's graph made it a call, and it says not how the capability it invokes appears`);
      glyph(c, `${s.operation} beat`, M.kinds.beats.find((/** @type {any} */ b) => b.id === s.beat)?.glyph);
      for (const v of s.shows ?? []) show(c, `${s.operation} shows ${v.label}`, v, { stage: s.stage });
    }
    for (const name of ops.keys()) if (!named.has(name)) { problems.push(`${c}: operation ${name} of its circuit has no step`); status.set(name, { status: 'missing', says: 'no step' }); }
    for (const [name, r] of ran) if (!named.has(name)) problems.push(`${c}: run ${r.run.short} executed ${name}, which has no step`);
    // An end for every declared variant and for unmatched; a run's outcome no variant declares is drawn as unmatched.
    const variants = new Set([...cap.then.variants.map((/** @type {any} */ v) => v.id), 'unmatched']);
    const ends = E.ends.map((/** @type {any} */ e) => e.variant);
    for (const v of variants) if (!ends.includes(v)) problems.push(`${c}: variant ${v} has no end`);
    for (const v of ends) if (!variants.has(v)) problems.push(`${c}: an end for ${v}, which its outcome contract does not declare`);
    if (new Set(ends).size !== ends.length) problems.push(`${c}: a variant has two ends`);
    for (const e of E.ends) glyph(c, `end ${e.variant}`, e.glyph);
    for (const { run, x } of runs) if (x.variant && !variants.has(x.variant)) note(c, `Run ${run.short} returned ${x.variant}, which ${cap.then.contract} does not declare: it is drawn as the unmatched end.`);
    for (const v of E.result?.shows ?? []) show(c, `result ${v.label}`, v, {});
    if (E.origin === 'derived') note(c, 'Derived from its declared operations alone. Author it to give each beat the person\'s words, fold what the person need not follow, and show what it returns.');
    steps.set(c, status);
  }
  return { problems, notes, steps };
}

/**
 * Every value a contract shows, with where it stands in the run's output: a capability's own output stands where its caller's child says
 * (child.output), from the run's own capability down. Returns [{ capability, label, pointer }] for the stage and the page to read.
 * @param {ReturnType<typeof import('./model.mjs').load>} M @param {string} capability @param {string} base the pointer to its output
 */
export function pointers(M, capability, base) {
  const E = M.experiences.get(capability);
  if (!E) return [];
  const all = [E.component.headline, ...E.steps.flatMap((/** @type {any} */ s) => s.shows ?? []), ...(E.component.regions ?? []).flatMap((/** @type {any} */ r) => r.shows ?? []), ...(E.result?.shows ?? [])].filter(Boolean);
  return all.flatMap((/** @type {any} */ v) => v.facts ?? (v.chart?.items ? v.chart.items : [v])).map((/** @type {any} */ v) => ({ capability, label: v.label, pointer: base + v.value, ...(v.from ? { from: v.from } : {}) }));
}
