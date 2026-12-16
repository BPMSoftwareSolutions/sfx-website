// @ts-check
/**
 * The inspections of a conversion (data/inspections/<id>.json), put together for the inspection screen (js/inspect.js) and held as they
 * load: the original read where it is kept beside the inspection and matched to its digest; the whole file written as SEJ by the reader's
 * controller rules (data/reader.json, js/controller.js), every circuit with its trace, each step credited to its rule and the exact range
 * it was read from, a hole (a node no rule writes) refused while the writing says converted; each circuit held to the schema sfx-platform
 * holds its SEJ to (as taken); each saved step held to be the very step the rules write at its pointer; each reviewed range held to be one
 * the writer credits (found in the original's own syntax tree by its text, its columns held where it gives them); and every visit of every
 * case run through the frontend kernel with the page's answers mocked, reaching the outcome it declares, so each observation on the SEJ's
 * side is that run's own typed value, never typed in. The relations themselves are not shipped: the page works them out from the trace
 * with the same function (relationsOf). Nothing here calls a model or admits a run.
 *
 *   import { inspectionsOf } from './inspection.mjs'
 *   inspectionsOf(ajv, { hold, schema, cm, options, constructs }) → { [id]: inspection }   throws on the first thing that doesn't hold
 *
 * The reading the screen selects by is put together here too, so the page never parses: the whole file, as its tokens and its constructs (data/inspect.json constructs: the node types a person can
 * select, the names a click lifts to the node that owns them), each construct with the one it is inside and a word for the breadcrumb.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../vendor/acorn/acorn.mjs';
import { fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { DESIGN, mine } from './compose.mjs';
import { writeController, relationsOf, nodesOf, readingOf, writingOf, editsOf } from '../js/controller.js';

/** A value as one side observed it, typed: a number that isn't finite, a missing value and JSON are told apart. @param {any} v */
export function typed(v) {
  if (v === undefined) return { type: 'undefined' };
  if (v === null) return { type: 'null' };
  if (typeof v === 'number') return Number.isNaN(v) ? { type: 'NaN' } : { type: 'number', value: v };
  if (typeof v === 'string') return { type: 'string', value: v };
  if (typeof v === 'boolean') return { type: 'boolean', value: v };
  if (v && typeof v === 'object' && v.absent === true && Object.keys(v).length === 1) return { type: 'absent' };
  return { type: 'json', value: v };
}
/** @param {any} a @param {any} b */
export const sameTyped = (a, b) => !!a && !!b && a.type === b.type && canonical(a.value ?? null) === canonical(b.value ?? null);

/**
 * Where a relation's text is in the original: [start, end) in UTF-16 units, and the node there.
 * @param {string} code @param {number[]} starts each line's first offset @param {{ node: any }[]} all @param {any} at
 */
function resolve(code, starts, all, at) {
  const from = starts[at.line - 1], to = at.line < starts.length ? starts[at.line] - 1 : code.length, line = code.slice(from, to);
  let lo = 0, hi = line.length;
  if (at.in) { const i = line.indexOf(at.in); if (i < 0) return null; lo = i; hi = i + at.in.length; }
  for (let i = line.indexOf(at.text, lo); i >= 0 && i + at.text.length <= hi; i = line.indexOf(at.text, i + 1)) {
    const s = from + i, e = s + at.text.length;
    const hit = at.type ? all.find((x) => x.node.type === at.type && x.node.start === s) : all.filter((x) => x.node.start === s && x.node.end === e).at(-1);
    if (hit) return { start: hit.node.start, end: hit.node.end, node: hit.node.type };
  }
  return null;
}

/**
 * A source as the schema taken from sfx-platform reads it, with the one extension this design proposes (data/needs.json, a scenario run
 * under a condition): the condition of a guarded run is held as an expression in a call of its own beside it, and the run without it.
 * @param {any} src @param {string} provider
 */
const asTaken = (src, provider) => ({ ...src, steps: src.steps.flatMap((/** @type {any} */ s) => {
  if (!s.runs || s.when === undefined) return [s];
  const { when, ...run } = s;
  return [run, { name: `${s.name}.when`, provider, expression: when }];
}) });

/** What a visit's run observed at a step: a call's answer, a value step's value, the answer's value. @param {any} run @param {string} name */
function observedAt(run, name) {
  const st = run.steps.find((/** @type {any} */ x) => x.name === name);
  if (!st || st.skipped) return { type: 'absent' };
  if (name === 'answer') return typed(st.value?.value);
  if (st.kind === 'call') return typed(st.calls?.[0]?.answer?.value?.item);
  return typed(st.value);
}

/**
 * @param {any} ajv
 * @param {{ hold: (ajv: any, name: string, doc: any, where: string) => void, schema: any, cm: any, options: any, constructs: any, reader: any }} o
 */
export function inspectionsOf(ajv, o) {
  /** @type {Record<string, any>} */
  const out = {};
  const base = path.join(DESIGN, 'data/inspections');
  for (const f of fs.readdirSync(base).filter((x) => x.endsWith('.json')).sort()) {
    const where = `data/inspections/${f}`, I = mine(where);
    o.hold(ajv, 'inspection', I, where);
    if (`${I.id}.json` !== f) throw new Error(`${where} holds ${I.id}`);
    const code = fs.readFileSync(path.join(base, I.original.text), 'utf8');
    const full = sha256(code);
    if (!full.startsWith(I.original.digest)) throw new Error(`${where}: ${I.original.text} is ${full.slice(0, 19)}…, the inspection pins ${I.original.digest}`);
    const tree = parse(code, o.options), all = nodesOf(tree);
    const starts = [0];
    for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i + 1);

    // The file written by the reader's controller rules: every circuit, each step credited to its rule and exact range.
    const w = writeController(code, o.reader, { file: I.id, options: o.options });
    if (I.writing.state === 'converted' && w.holes.length) throw new Error(`${where}: the writing is converted, and the rules leave ${w.holes.length} holes: ${w.holes.slice(0, 4).map((/** @type {any} */ h) => `${h.circuit} line ${h.line} (${h.node})`).join(', ')}`);
    for (const r of Object.keys(I.writing.rules)) if (!o.reader.rules[r]) throw new Error(`${where}: the writing names rule ${r}, which the reader doesn't hold`);
    /** @type {Map<string, any>} */
    const circuits = new Map(writingOf(w).circuits.map((/** @type {any} */ c) => [c.id, c]));
    // What the writing measures is what the inspection pins, so a document quoting it reads it from here.
    const ms = I.written.measures, got = { revision: o.reader.revision, circuits: circuits.size, steps: [...circuits.values()].reduce((n, x) => n + x.source.steps.length, 0), holes: w.holes.length };
    for (const k of /** @type {const} */ (['revision', 'circuits', 'steps', 'holes'])) if (ms[k] !== got[k]) throw new Error(`${where}: written.measures.${k} is ${ms[k]}, and the writing gives ${got[k]}`);
    for (const c of circuits.values()) if (!o.schema.source(asTaken(c.source, o.reader.provider))) throw new Error(`${where}: ${c.id} breaks the SEJ source schema as taken: ${JSON.stringify(o.schema.source.errors?.slice(0, 2))}`);
    // What the brief pins: each saved step is the step written at its pointer, and each reviewed range is one the writer credits to its step.
    for (const [name, x] of Object.entries(I.written.saved)) {
      const [, , id, , at] = String(x.pointer).split('/'), c = circuits.get(id);
      if (!c || canonical(c.source.steps[Number(at)]) !== canonical(x.step) || x.step.name !== name) throw new Error(`${where}: the writer doesn't write the saved ${name} at ${x.pointer}`);
    }
    const relations = relationsOf(o.reader, [...circuits.values()]);
    for (const r of I.written.reviewed) {
      const hit = resolve(code, starts, all, r);
      if (!hit) throw new Error(`${where}: the reviewed ${r.step} finds no node for ${JSON.stringify(r.text)} on line ${r.line}`);
      const cols = [hit.start - starts[r.line - 1] + 1, hit.end - starts[r.line - 1]];
      if (r.cols && (r.cols[0] !== cols[0] || r.cols[1] !== cols[1])) throw new Error(`${where}: the reviewed ${r.step} holds columns ${r.cols.join('–')}, and its node is at ${cols.join('–')}`);
      if (!relations.some((x) => x.circuit === r.circuit && x.step === r.step && x.start === hit.start && x.end === hit.end && (!r.field || x.field === r.field))) throw new Error(`${where}: the writer credits ${r.circuit} › ${r.step} to no range at ${r.line}:${cols.join('–')}${r.field ? ` with ${r.field}` : ''}`);
    }
    const stepsOf = (/** @type {any} */ c) => c.source.steps.map((/** @type {any} */ s) => s.name);

    const main = circuits.get(I.inspect.circuit), visits = circuits.get(I.inspect.visits);
    if (!main?.source) throw new Error(`${where}: inspects ${I.inspect.circuit}, which has no source`);
    if (!visits) throw new Error(`${where}: its visits are in ${I.inspect.visits}, which it doesn't hold`);

    // Every visit of every case, through the kernel with the page's answers mocked; each observation on the SEJ's side read off that run.
    const cases = I.cases.map((/** @type {any} */ k) => {
      if (!I.zones[k.zone]) throw new Error(`${where}: ${k.id} is in zone ${k.zone}, which the inspection doesn't hold`);
      /** @type {Record<string, any>} */
      const runs = {};
      for (const v of k.visits) {
        if (!stepsOf(visits).includes(v.call)) throw new Error(`${where}: ${k.id}'s visit ${v.id} is the call ${v.call}, which ${visits.id} doesn't have`);
        const run = fixtureRunOf(main.source, { label: `${k.id} · ${v.id}`, given: v.given, answers: v.answers, expect: { outcome: 'RETURNED' } }, { kernels: o.cm.kernels, kernel: o.cm.kernels.profiles.embody?.kernel ?? 'node-page' });
        if (!run.holds) throw new Error(`${where}: ${k.id}'s visit ${v.id} doesn't reach RETURNED (${JSON.stringify(run.caught)})`);
        runs[v.id] = run;
      }
      const observations = k.observations.map((/** @type {any} */ x) => {
        if (x.visit && !runs[x.visit]) throw new Error(`${where}: ${k.id}'s ${x.id} is on visit ${x.visit}, which the case doesn't have`);
        if (x.step && !stepsOf(main).includes(x.step)) throw new Error(`${where}: ${k.id}'s ${x.id} is at ${x.step}, which ${main.id} doesn't have`);
        if (x.source && !I.sources.some((/** @type {any} */ s) => s.id === x.source)) throw new Error(`${where}: ${k.id}'s ${x.id} reads ${x.source}, which the inspection doesn't hold`);
        const sej = x.step ? observedAt(runs[x.visit], x.step) : x.sej;
        return { ...x, sej, same: sameTyped(x.original, sej), run: !!x.step };
      });
      const first = observations.findIndex((/** @type {any} */ x) => !x.same);
      const last = first < 0 ? observations.length - 1 : observations.slice(0, first).map((/** @type {any} */ x) => x.same).lastIndexOf(true);
      // What each visit's run did, step by step, kept small: whether it ran, what a call answered, what a value came to.
      const kept = Object.fromEntries(Object.entries(runs).map(([id, r]) => [id, {
        outcome: r.outcome, holds: r.holds, kernel: r.kernel, given: r.given,
        steps: r.steps.map((/** @type {any} */ s) => ({ name: s.name, kind: s.kind, ...(s.skipped ? { skipped: true } : {}), ...(s.kind === 'call' && !s.skipped ? { request: s.calls?.[0]?.request ?? null, answer: s.calls?.[0]?.answer ?? null, resolution: s.resolution ?? null } : {}), ...(s.kind === 'value' ? { value: s.value ?? null } : {}) })),
      }]));
      return { ...k, observations, first, last, runs: kept };
    });
    for (const d of I.evidence.differs) if (d.case && !cases.some((/** @type {any} */ k) => k.id === d.case && k.first >= 0)) throw new Error(`${where}: the evidence says ${d.case} differs, and its observations all match`);

    // What is shipped: the original and what the reader is told (its options), the cases' runs; the page writes the circuits and reads the
    // file again by the same rules (js/controller.js writingOf, readingOf), so no copy of the writing travels with it.
    readingOf(code, o.options, o.constructs);

    // The files a call can be followed into, each held to its digest and written by the same rules.
    const helpers = (I.helpers ?? []).map((/** @type {any} */ h) => {
      const text = fs.readFileSync(path.join(base, h.text), 'utf8'), d = sha256(text);
      if (!d.startsWith(h.digest)) throw new Error(`${where}: ${h.text} is ${d.slice(0, 19)}…, the inspection pins ${h.digest}`);
      if (!all.some((x) => x.node.type === 'ImportDeclaration' && x.node.source.value === h.from)) throw new Error(`${where}: the original imports nothing from ${h.from}`);
      const hw = writeController(text, o.reader, { file: `${I.id.replace(/-app$/, '')}-${h.id}`, options: o.options });
      if (hw.holes.length) throw new Error(`${where}: ${h.text} leaves ${hw.holes.length} holes`);
      return { ...h, code: text, full: d };
    });
    // Each newer pair is its edits: each found once on its line, and the edited files written by the same rules, with no holes.
    const files = { original: code, ...Object.fromEntries(helpers.map((/** @type {any} */ h) => [h.id, h.code])) };
    for (const p of I.pairs ?? []) {
      if (!p.edits) continue;
      const after = editsOf(files, p.edits, `${where} ${p.id}`);
      for (const [k, text] of Object.entries(after)) if (text !== /** @type {any} */ (files)[k] && writeController(text, o.reader, { file: I.id, options: o.options }).holes.length) throw new Error(`${where}: ${p.id} edits ${k} into something the rules leave holes in`);
    }
    // Each boundary pair: the same original written again at the module's boundary revision, every run it extracts the same code at each
    // site (the writer refuses one that isn't), no holes, and every circuit it writes holding sfx-platform's SEJ schema as taken.
    for (const p of I.pairs ?? []) {
      if (!p.boundary) continue;
      const bw = writeController(code, o.reader, { file: I.id, options: o.options, boundary: p.boundary });
      if (bw.holes.length) throw new Error(`${where}: ${p.id} leaves ${bw.holes.length} holes`);
      for (const [id, src] of Object.entries(bw.sources)) if (!o.schema.source(asTaken(src, o.reader.provider))) throw new Error(`${where}: ${p.id} writes ${id} against the SEJ source schema as taken: ${JSON.stringify(o.schema.source.errors?.slice(0, 2))}`);
    }
    // A design case: what it leaves out found by its text, and each untraced step one its writing writes.
    const variants = (I.variants ?? []).map((/** @type {any} */ v) => {
      const omit = (v.omit ?? []).map((/** @type {any} */ x) => { const hit = resolve(code, starts, all, x); if (!hit) throw new Error(`${where}: ${v.id} leaves out ${JSON.stringify(x.text)}, which isn't on line ${x.line}`); return [hit.start, hit.end]; });
      const vw = writeController(code, o.reader, { file: I.id, options: o.options, omit });
      for (const u of v.untraced ?? []) if (!vw.sources[u.circuit]?.steps.some((/** @type {any} */ st) => st.name === u.step)) throw new Error(`${where}: ${v.id} untraces ${u.circuit} › ${u.step}, which its writing doesn't write`);
      return { ...v, ranges: omit };
    });
    out[I.id] = { ...I, code, options: o.options, original: { ...I.original, full, bytes: Buffer.byteLength(code), lines: starts.length }, cases, helpers, variants };
  }
  return out;
}
