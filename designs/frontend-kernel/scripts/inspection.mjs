// @ts-check
/**
 * The inspections of a conversion (data/inspections/<id>.json), put together for the inspection screen (js/inspect.js) and held as they
 * load: the original read where it is kept beside the inspection and matched to its digest; every relation found in the original's own
 * syntax tree (acorn, with the reading's options), by the node that spans its text, or the node of its type that starts there, inside
 * the text it names (in), its columns held where it gives them; every step it names held to the circuit that has it; each saved step held
 * to be the very step its pointer reaches; each source held to the schema sfx-platform holds its SEJ to (as taken); and every visit of
 * every case run through the frontend kernel with the page's answers mocked, reaching the outcome it declares, so each observation on the
 * SEJ's side is that run's own typed value, never typed in. Nothing here calls a model or admits a run.
 *
 *   import { inspectionsOf } from './inspection.mjs'
 *   inspectionsOf(ajv, { hold, schema, cm, options, constructs }) → { [id]: inspection }   throws on the first thing that doesn't hold
 *
 * The reading the screen selects by is put together here too, so the page never parses: the functions the relations are in (and a few
 * lines either side, constructs.reach), as their tokens and their constructs (data/inspect.json constructs: the node types a person can
 * select, the names a click lifts to the node that owns them), each construct with the one it is inside and a word for the breadcrumb.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../vendor/acorn/acorn.mjs';
import { fixtureRunOf } from '../../circuit-maintenance/js/from-sej.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { DESIGN, mine } from './compose.mjs';

/** Every node of a syntax tree, in source order, each with its parent and the member of the parent it is. @param {any} root */
export function nodesOf(root) {
  /** @type {{ node: any, parent: any, key: string }[]} */
  const out = [];
  const walk = (/** @type {any} */ n, /** @type {any} */ parent, /** @type {string} */ key) => {
    out.push({ node: n, parent, key });
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc') continue;
      if (Array.isArray(v)) { for (const x of v) if (x && typeof x.type === 'string') walk(x, n, k); }
      else if (v && typeof v === 'object' && typeof v.type === 'string') walk(v, n, k);
    }
  };
  walk(root, null, '');
  return out;
}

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

/** The steps of a source that read another step: for each producer, who reads it and where (a JSON pointer in the reader). @param {any} src */
function readersOf(src) {
  /** @type {Record<string, { step: string, pointer: string, path: string }[]>} */
  const out = {};
  const names = new Set(src.steps.map((/** @type {any} */ s) => s.name));
  const walk = (/** @type {any} */ v, /** @type {string} */ ptr, /** @type {string} */ step) => {
    if (!v || typeof v !== 'object') return;
    if (v.op === 'path' && typeof v.path === 'string') { const head = v.path.split('.')[0]; if (names.has(head)) (out[head] ??= []).push({ step, pointer: ptr, path: v.path }); return; }
    for (const [k, x] of Object.entries(v)) walk(x, `${ptr}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`, step);
  };
  for (const s of src.steps) for (const k of ['expression', 'when']) walk(s[k], `/${k}`, s.name);
  return out;
}

/**
 * The reading of the lines a person can select in: each token (acorn's label, kw:<keyword> for a keyword, comment for a comment), each
 * construct (its type, kind, the construct it is inside, the one a click on it lifts to, a word for the breadcrumb).
 * @param {string} code @param {any} options @param {any} C data/inspect.json constructs @param {{ start: number, end: number }[]} spans what the relations hold
 */
function readingOf(code, options, C, spans) {
  /** @type {any[]} */ const toks = [], notes = [];
  const tree = parse(code, { ...options, onToken: toks, onComment: notes }), all = nodesOf(tree);
  const lineAt = (/** @type {number} */ o) => code.slice(0, o).split('\n').length;
  // The top-level declarations the relations are in, with the lines either side.
  const tops = all.filter((x) => x.parent?.type === 'Program' && spans.some((r) => x.node.start <= r.start && r.end <= x.node.end));
  const from = Math.max(1, Math.min(...tops.map((x) => x.node.loc.start.line)) - C.reach), to = Math.max(...tops.map((x) => x.node.loc.end.line)) + C.reach;
  const starts = [0];
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i + 1);
  const lo = starts[from - 1], hi = to < starts.length ? starts[to] - 1 : code.length;
  const tokens = [...toks.filter((t) => t.type.label !== 'eof').map((t) => ({ s: t.start, e: t.end, k: t.type.keyword ? `kw:${t.type.keyword}` : t.type.label })), ...notes.map((c) => ({ s: c.start, e: c.end, k: 'comment' }))]
    .filter((t) => t.s >= lo && t.e <= hi).sort((a, b) => a.s - b.s).map((t) => { const l = lineAt(t.s); return { ...t, l, c: t.s - starts[l - 1] + 1 }; });
  // The constructs: every node of a kind a person can select that holds a token here, or holds one that does.
  const kept = all.filter((x) => C.kinds[x.node.type] && x.node.end > lo && x.node.start < hi);
  const index = new Map(kept.map((x, i) => [x.node, i]));
  const parentOf = new Map(all.map((x) => [x.node, x]));
  const upOf = (/** @type {any} */ n) => { for (let p = parentOf.get(n)?.parent; p; p = parentOf.get(p)?.parent) if (index.has(p)) return /** @type {number} */ (index.get(p)); return -1; };
  const text = (/** @type {any} */ n, /** @type {number} */ most) => { const t = code.slice(n.start, n.end).replace(/\s+/g, ' '); return t.length > most ? `${t.slice(0, most - 1)}…` : t; };
  const nameOf = (/** @type {any} */ x) => {
    const n = x.node, kind = C.kinds[n.type];
    if (kind === 'function') return n.id?.name ?? (x.parent?.type === 'VariableDeclarator' ? x.parent.id.name : x.parent?.type === 'Property' ? x.parent.key.name ?? text(x.parent.key, 20) : kind);
    if (n.type === 'IfStatement') return `if (${text(n.test, 24)})`;
    return text(n, 28);
  };
  const nodes = kept.map((x) => {
    const n = x.node, lift = n.type === 'Identifier' ? C.lift.find((/** @type {any} */ r) => r.node === n.type && r.as === x.key && (r.computed === undefined || x.parent?.computed === r.computed)) : null;
    return { s: n.start, e: n.end, t: n.type, k: C.kinds[n.type], up: upOf(n), lift: lift ? (index.get(x.parent) ?? upOf(n)) : -1, name: nameOf(x) };
  });
  return { lines: [from, to], tokens, nodes };
}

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
 * @param {{ hold: (ajv: any, name: string, doc: any, where: string) => void, schema: any, cm: any, options: any, constructs: any }} o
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

    // Each circuit's steps by name, and its source held to the schema sfx-platform holds a source to.
    /** @type {Map<string, any>} */
    const circuits = new Map(I.circuits.map((/** @type {any} */ c) => [c.id, c]));
    const stepsOf = (/** @type {any} */ c) => (c.source ? c.source.steps.map((/** @type {any} */ s) => s.name) : c.excerpt.map((/** @type {any} */ s) => s.name));
    /** @type {Record<string, Record<number, Record<string, number>>>} */
    const credits = {};
    for (const c of I.circuits) {
      const names = stepsOf(c);
      if (new Set(names).size !== names.length) throw new Error(`${where}: ${c.id} names a step twice`);
      if (c.source) {
        if (c.source.id !== c.id) throw new Error(`${where}: the source of ${c.id} is ${c.source.id}`);
        if (!o.schema.source(c.source)) throw new Error(`${where}: ${c.id} breaks the SEJ source schema as taken: ${JSON.stringify(o.schema.source.errors?.slice(0, 2))}`);
        for (const [name, s] of Object.entries(c.saved ?? {})) {
          const i = Number(String(s.pointer).split('/').at(-1));
          if (s.pointer !== `/sources/${c.id}/steps/${i}` || canonical(c.source.steps[i]) !== canonical(s.step) || s.step.name !== name) throw new Error(`${where}: ${c.id}'s ${name} is not the saved step at ${s.pointer}`);
        }
        for (const t of c.trace) if (!names.includes(t.at)) throw new Error(`${where}: the trace of ${c.id} credits ${t.at}, which it doesn't have`);
        for (const s of names) if (!c.trace.some((/** @type {any} */ t) => t.at === s)) throw new Error(`${where}: the trace of ${c.id} credits nothing to ${s}`);
      }
      for (const t of c.source ? c.trace : c.excerpt) { const L = t.line; ((credits[L] ??= {})[c.id] = (credits[L][c.id] ?? 0) + 1); }
    }

    // Each relation, found in the original's own tree.
    const relations = I.relations.map((/** @type {any} */ r, /** @type {number} */ i) => {
      const c = circuits.get(r.circuit);
      if (!c) throw new Error(`${where}: relation ${i} is in ${r.circuit}, which the inspection doesn't hold`);
      if (!stepsOf(c).includes(r.step)) throw new Error(`${where}: relation ${i} names ${r.step}, which ${r.circuit} doesn't have`);
      const hit = resolve(code, starts, all, r.at);
      if (!hit) throw new Error(`${where}: relation ${i} (${r.step}) finds no node for ${JSON.stringify(r.at.text)} on line ${r.at.line}`);
      const line = code.slice(0, hit.start).split('\n').length, cols = [hit.start - starts[line - 1] + 1, hit.end - starts[line - 1]];
      if (r.at.cols && (r.at.cols[0] !== cols[0] || r.at.cols[1] !== cols[1])) throw new Error(`${where}: relation ${i} (${r.step}) holds columns ${r.at.cols.join('–')}, and its node is at ${cols.join('–')}`);
      return { ...r, i, start: hit.start, end: hit.end, node: hit.node, line, cols };
    });
    for (const c of I.circuits) for (const s of stepsOf(c)) if (!relations.some((/** @type {any} */ r) => r.circuit === c.id && r.step === s)) throw new Error(`${where}: ${c.id}'s ${s} is tied to no code`);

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

    out[I.id] = {
      ...I, code, reading: readingOf(code, o.options, o.constructs, relations), original: { ...I.original, full, bytes: Buffer.byteLength(code), lines: starts.length },
      relations, credits, readers: Object.fromEntries(I.circuits.filter((/** @type {any} */ c) => c.source).map((/** @type {any} */ c) => [c.id, readersOf(c.source)])), cases,
    };
  }
  return out;
}
