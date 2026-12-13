// @ts-check
/**
 * What the frontend kernel design composes from the data it keeps and the data its siblings keep, by reference, never copied. Each
 * converted file's SEJ is written by rule (js/writer.js over data/mechanics.json), never by hand: its scene's beats pick what of the
 * writer's output each lands, a mend lands the difference a revision of the rules makes, and a source the scene has written whole carries
 * its spec, its structure projected from the source and its sentences the model's (the module's model share). The sources at any beat
 * are those edits applied by circuit maintenance's applySejEdits. And the example decks a view is drawn on (circuit maintenance's kept
 * circuit declarations, read as the console reads a deck). The bundle (scripts/bundle.mjs) and the parity run (scripts/parity.mjs) both
 * read it, so the two can't disagree.
 *
 *   import { DESIGN, read, mine, scene, writtenOf, moduleOf, sejOf, sourcesAt, revisionsOf, deckOf } from './compose.mjs'
 *   writtenOf(moduleId, n?)       what the writer writes for a converted file at a revision of the rules (the last with no n)
 *   moduleOf(moduleId)            its module data, with the app, the shape and the source ids the writer wrote at the revision its scene
 *                                 ends at (lastRevisionOf(sceneId))
 *   sejOf(sceneId)                each beat's SEJ edits, by beat id, computed from the writer
 *   sourcesAt(sceneId, beatId?)   the sources as the scene has written them up to and including that beat (all of them with no beat)
 *   revisionsOf(sceneId)          each revision of the rules the scene writes at, and the sources it stands at, with their digests: the
 *                                 revisions parity runs
 *   againOf(moduleId)             the file written again by the last revision of the rules, when its scene ends at an earlier one
 *   deckOf({ circuit, detail })   a deck and one detail, from a kept circuit: its providers and the kept circuits that call it
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { writeModule } from '../js/writer.js';
import '../js/operators.js';

export const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DESIGNS = path.resolve(DESIGN, '..');
/** @param {string} p a path under the designs folder */
export const read = (p) => JSON.parse(fs.readFileSync(path.join(DESIGNS, p), 'utf8'));
/** @param {string} p a path in this design */
export const mine = (p) => read('frontend-kernel/' + p);
/** @param {string} id */
export const scene = (id) => mine(`data/scenes/${id}.json`);
/** @param {any} s */
const beatsOf = (s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);

/** The module data a scene converts. @param {string} sceneId */
const moduleFor = (sceneId) => {
  const id = fs.readdirSync(path.join(DESIGN, 'data/modules')).map((f) => f.replace(/\.json$/, '')).find((x) => mine(`data/modules/${x}.json`).scene === sceneId);
  if (!id) throw new Error(`no module has the scene ${sceneId}`);
  return id;
};

/** @type {Map<string, any>} what the writer wrote, by what it read: the file, the rules and the model's share */
const written = new Map();
/**
 * What the writer writes for a converted file at a revision of the rules, with the model's share: the names it gives, the failures it
 * declares that the code met only by crashing, and the type of each input the code reads (JavaScript says none), from its spec. Each type
 * the model gives is traced to it, at the given.
 * @param {string} id @param {number} [n]
 */
export function writtenOf(id, n) {
  const m = mine(`data/modules/${id}.json`), M = mine('data/mechanics.json'), text = fs.readFileSync(path.join(DESIGNS, m.copy), 'utf8');
  const at = n ?? M.writes.revisions.at(-1).n;
  const key = sha256(canonical({ text, writes: M.writes, model: m.model, at }));
  if (!written.has(key)) {
    const w = writeModule(text, M, { id, n: at, names: m.model.names, failures: m.model.failures });
    for (const [sid, src] of Object.entries(/** @type {Record<string, any>} */ (w.sources))) for (const g of src.given) {
      const type = m.model.specs[sid]?.input?.[g.name]?.type;
      if (g.type || !type) continue;
      g.type = type;
      w.trace[sid].push({ form: `type:${g.name}`, by: 'model', at: 'given' });
    }
    written.set(key, w);
  }
  return structuredClone(written.get(key));
}

/** The revision of the rules a scene ends at: its last mend's, or the one it starts at. @param {string} sceneId */
export const lastRevisionOf = (sceneId) => { const sc = scene(sceneId); return beatsOf(sc).reduce((n, /** @type {any} */ b) => b.mend?.n ?? n, sc.rules); };

/** A converted file's module data, with what the writer wrote at the revision its scene ends at: its app, its shape and its sources' ids. @param {string} id */
export function moduleOf(id) {
  const m = mine(`data/modules/${id}.json`), n = lastRevisionOf(m.scene), w = writtenOf(id, n);
  return { ...m, rules: n, sources: Object.keys(w.sources), app: w.app, original: w.shape };
}

/**
 * A source's feature spec: its structure projected from the source (its inputs from what it is given, its outcomes, its providers from the
 * steps that call one), its sentences the model's (the module's model share). A scenario is the spec's and names the fixture that proves it.
 * @param {any} m the module data @param {any} src the source as the writer wrote it
 */
export function specOf(m, src) {
  const s = m.model.specs[src.id];
  if (!s) throw new Error(`${m.id}: the model wrote no spec for ${src.id}`);
  const said = (/** @type {Record<string, any>} */ x, /** @type {string} */ k, /** @type {string} */ what) => { if (x?.[k] === undefined) throw new Error(`${m.id}: ${src.id}'s spec says nothing of ${what} ${k}`); return x[k]; };
  const hostOf = (/** @type {any} */ st) => { const keys = st.expression?.op === 'object' ? Object.keys(st.expression.fields) : []; const one = m.model.providers[`${st.provider}.${keys[0]}`] ? `${st.provider}.${keys[0]}` : st.provider; return { said: said(m.model.providers, one, 'the provider'), takes: keys }; };
  return {
    id: src.id, title: s.title, status: m.model.status, story: s.story, purpose: s.purpose,
    input: { contract: `${src.id}-request.v1`, fields: src.given.map((/** @type {any} */ g) => { const x = said(s.input, g.name, 'the input'); return { name: g.name, type: x.type, says: x.says }; }) },
    event: { id: `${src.id}-requested`, responsibility: s.responsibility },
    outcomes: src.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification, says: said(s.outcomes, o.id, 'the outcome') })),
    outcomeContract: `${src.id}-result.v1`,
    providers: src.steps.filter((/** @type {any} */ st) => st.provider).map((/** @type {any} */ st) => { const h = hostOf(st); return { ...(h.said.spec ? { spec: h.said.spec } : {}), id: st.provider, step: st.name, kind: h.said.kind, says: h.said.says, takes: h.takes }; }),
    scenarios: s.scenarios.map((/** @type {any} */ x) => ({ id: x.id, title: x.title, given: x.given, when: x.when, then: [`it ends ${x.ends}`, ...(x.then ?? [])], fixtures: [x.title] })),
    levels: s.levels.map((/** @type {any} */ l) => ({ ...l, baseline: m.model.baseline })),
  };
}

/** A JSON pointer's part. @param {string} k */
const part = (k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
/** The changes that make one value the other, each at the deepest place they differ: an expression whose operator changed is changed whole. @param {string} at @param {any} a @param {any} b @returns {{ change: string, to: any }[]} */
function changesOf(at, a, b) {
  if (canonical(a) === canonical(b)) return [];
  const obj = (/** @type {any} */ x) => x && typeof x === 'object' && !Array.isArray(x);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.flatMap((x, i) => changesOf(`${at}/${i}`, x, b[i]));
  if (obj(a) && obj(b) && a.op === b.op && canonical(Object.keys(a).sort()) === canonical(Object.keys(b).sort())) return Object.keys(a).flatMap((k) => changesOf(`${at}/${part(k)}`, a[k], b[k]));
  return [{ change: at, to: b }];
}
/** What a revision of the rules changes in what the writer wrote: each step and named transformation it writes otherwise. @param {any} a @param {any} b */
function mendOf(a, b) {
  /** @type {any[]} */ const edits = [];
  for (const [id, y] of Object.entries(/** @type {Record<string, any>} */ (b.sources))) {
    const x = a.sources[id];
    const same = (/** @type {any[]} */ p, /** @type {any[]} */ q, /** @type {string} */ k) => canonical((p ?? []).map((v) => v[k])) === canonical((q ?? []).map((v) => v[k]));
    if (!x || !same(x.steps, y.steps, 'name') || !same(x.named, y.named, 'id') || !same(x.outcomes, y.outcomes, 'id') || canonical(x.given) !== canonical(y.given)) throw new Error(`${id}: the revision changes which parts the writer writes; a mend lands changes to parts, never new parts`);
    for (const st of y.steps) edits.push(...changesOf(`/steps/${part(st.name)}`, x.steps.find((/** @type {any} */ v) => v.name === st.name), st).map((c) => ({ source: id, ...c })));
    for (const nm of y.named ?? []) edits.push(...changesOf(`/named/${part(nm.id)}`, x.named.find((/** @type {any} */ v) => v.id === nm.id), nm).map((c) => ({ source: id, ...c })));
    for (const o of y.outcomes) edits.push(...changesOf(`/outcomes/${part(o.id)}`, x.outcomes.find((/** @type {any} */ v) => v.id === o.id), o).map((c) => ({ source: id, ...c })));
  }
  return edits;
}

/**
 * Each beat's SEJ edits, computed from the writer. A beat's write picks what of the writer's output it lands, at the revision of the rules
 * the scene writes at (its rules): a source whole, or its steps and named transformations by name (rest: every step not yet landed) and its
 * outcomes. The first pick of a source creates it; a source whose outcomes land carries its spec. A beat's mend lands what the next
 * revision of the rules writes otherwise, and the scene writes at that revision from then on. The parts of a source land in the writer's
 * order, so what the scene lands is exactly what the writer wrote.
 * @param {string} sceneId
 * @returns {Record<string, any[]>}
 */
export function sejOf(sceneId) {
  const sc = scene(sceneId), id = moduleFor(sceneId), m = mine(`data/modules/${id}.json`);
  let w = writtenOf(id, sc.rules);
  /** @type {Record<string, { steps: Set<string>, named: Set<string>, created: boolean }>} */ const landed = {};
  /** @type {Record<string, any[]>} */ const out = {};
  for (const b of beatsOf(sc)) {
    /** @type {any[]} */ const edits = [];
    for (const p of b.write ?? []) {
      const src = w.sources[p.source];
      if (!src) throw new Error(`${sceneId} beat ${b.id}: the writer wrote no ${p.source}`);
      const d = (landed[p.source] ??= { steps: new Set(), named: new Set(), created: false });
      const whole = p.steps === undefined && p.named === undefined && p.outcomes === undefined;
      for (const n of Array.isArray(p.steps) ? p.steps : []) if (!src.steps.some((/** @type {any} */ x) => x.name === n)) throw new Error(`${sceneId} beat ${b.id}: ${p.source} has no step ${n}`);
      for (const n of Array.isArray(p.named) ? p.named : []) if (!(src.named ?? []).some((/** @type {any} */ x) => x.id === n)) throw new Error(`${sceneId} beat ${b.id}: ${p.source} names no ${n}`);
      const steps = src.steps.filter((/** @type {any} */ x) => !d.steps.has(x.name) && (whole || p.steps === 'rest' || (Array.isArray(p.steps) && p.steps.includes(x.name))));
      const named = (src.named ?? []).filter((/** @type {any} */ x) => !d.named.has(x.id) && (whole || p.named === 'all' || (Array.isArray(p.named) && p.named.includes(x.id))));
      const outcomes = whole || p.outcomes ? src.outcomes : [];
      if (!d.created) edits.push({ source: p.source, create: { id: src.id, intent: src.intent, given: src.given, steps, ...(named.length ? { named } : {}), outcomes } });
      else edits.push(...named.map((x) => ({ source: p.source, named: x })), ...steps.map((x) => ({ source: p.source, step: x })), ...outcomes.map((/** @type {any} */ x) => ({ source: p.source, outcome: x })));
      d.created = true;
      for (const x of steps) d.steps.add(x.name);
      for (const x of named) d.named.add(x.id);
      if (outcomes.length) edits.push({ source: p.source, feature: specOf(m, src) });
    }
    if (b.mend) { const next = writtenOf(id, b.mend.n); edits.push(...mendOf(w, next)); w = next; }
    out[b.id] = edits;
  }
  return out;
}

/** The sources a scene has written up to and including a beat. @param {string} id @param {string} [beat] */
export function sourcesAt(id, beat) {
  const beats = beatsOf(scene(id)), sej = sejOf(id);
  const end = beat ? beats.findIndex((/** @type {any} */ b) => b.id === beat) + 1 : beats.length;
  if (!end) throw new Error(`${id}: no beat ${beat}`);
  return applySejEdits({}, beats.slice(0, end).flatMap((/** @type {any} */ b) => sej[b.id]));
}

/**
 * The file written again by the last revision of the rules, when that is later than the one its scene ends at (a later scene's mend
 * revised a rule it uses or not): every converted file is written again and run again when a rule changes. Null when the scene ends there.
 * @param {string} id the module
 */
export function againOf(id) {
  const m = moduleOf(id), last = mine('data/mechanics.json').writes.revisions.at(-1).n;
  if (last <= m.rules) return null;
  const { sources } = writtenOf(id, last);
  return { beat: beatsOf(scene(m.scene)).filter((/** @type {any} */ b) => b.mend).at(-1)?.id ?? '', n: last, again: true, digest: sha256(canonical(sources)), sources };
}

/**
 * Each revision of the rules the scene writes at, from the beat its sources stand complete (every source the writer wrote, each with its
 * outcomes): the sources as they stand at that revision, with their digest. @param {string} id
 */
export function revisionsOf(id) {
  const sc = scene(id), m = moduleOf(moduleFor(id)), sej = sejOf(id);
  /** @type {{ beat: string, n: number, digest: string, sources: Record<string, any> }[]} */
  const out = [];
  let world = {}, n = sc.rules;
  for (const b of beatsOf(sc)) {
    if (b.mend) n = b.mend.n;
    if (!sej[b.id].length) continue;
    world = applySejEdits(world, sej[b.id]);
    const ready = m.sources.every((/** @type {string} */ s) => /** @type {any} */ (world)[s]?.outcomes?.length);
    if (!ready) continue;
    const sources = Object.fromEntries(m.sources.map((/** @type {string} */ s) => [s, /** @type {any} */ (world)[s]]));
    // The digest is of what runs: a spec's words change nothing parity proves, so they never make it stale.
    const runs = Object.fromEntries(Object.entries(sources).map(([k, v]) => { const { feature, examples, ...x } = /** @type {any} */ (v); return [k, x]; }));
    const r = { beat: b.id, n, digest: sha256(canonical(runs)), sources };
    if (out.at(-1)?.n === n) out[out.length - 1] = r;
    else out.push(r);
  }
  return out;
}

/** Every capability the catalogue index names. */
const catalogue = () => new Set(read('circuit-maintenance/data/catalogue-index.json').capabilities.map((/** @type {any[]} */ c) => c[0]));
/** The kept circuits, by id. */
const kept = () => new Set(fs.readdirSync(path.join(DESIGNS, 'circuit-maintenance/data/circuits')).map((f) => f.replace(/\.json$/, '')));
/** @param {string} id */
const circuit = (id) => {
  const { $schema, ...c } = read(`circuit-maintenance/data/circuits/${id}.json`);
  return c;
};

/**
 * A deck as the console hands navigation one: the declarations it can open (items), what links them (links) and what the reader found
 * (findings), and the detail of one of them, all from a kept circuit. Items: the capability, its providers and every kept circuit that
 * calls it. Links: the capability to each provider, each caller to the capability. Findings: each capability provider the catalogue index
 * doesn't name, with how many of its declarations share the provider's stem.
 * @param {{ circuit: string, detail: string }} ref detail is "capability" or "provider:<id>"
 */
export function deckOf(ref) {
  const c = circuit(ref.circuit), index = catalogue(), mineKept = kept();
  const callers = (c.identity?.callers ?? []).filter((/** @type {string} */ id) => mineKept.has(id) && id !== c.id).map(circuit);
  const items = [
    { id: c.id, label: c.name, kind: 'Capability', namespaceId: c.namespace, definitionDigest: c.source?.definition ?? null },
    ...c.providers.map((/** @type {any} */ p) => ({ id: p.id, label: p.name, kind: p.role === 'capability' ? 'Capability' : 'Provider' })),
    ...callers.map((/** @type {any} */ k) => ({ id: k.id, label: k.name, kind: 'Capability', namespaceId: k.namespace, definitionDigest: k.source?.definition ?? null })),
  ];
  const links = [
    ...c.providers.map((/** @type {any} */ p) => ({ sourceId: c.id, label: `Provider · ${p.name}`, targetKind: 'detail', targetId: p.id })),
    ...callers.map((/** @type {any} */ k) => ({ sourceId: k.id, label: `Calls · ${c.name}`, targetKind: 'detail', targetId: c.id })),
  ];
  const stem = (/** @type {string} */ id) => id.replace(/\.v\d+$/, '').split('.')[0];
  const findings = c.providers
    .filter((/** @type {any} */ p) => p.role === 'capability' && !index.has(p.id))
    .map((/** @type {any} */ p) => ({ sourceId: c.id, code: 'PROVIDER_NOT_IN_CATALOGUE', declaredId: p.id, candidateCount: [...index].filter((x) => x.startsWith(stem(p.id))).length }));
  const deck = { navigation: { items, links, findings } };
  if (ref.detail === 'capability') return { deck, detail: { id: c.id, kind: 'Capability', label: c.name, status: c.label, body: c } };
  const pid = ref.detail.replace(/^provider:/, ''), p = c.providers.find((/** @type {any} */ x) => x.id === pid);
  if (!p) throw new Error(`${ref.circuit} has no provider ${pid}`);
  return { deck, detail: { id: p.id, kind: p.role === 'capability' ? 'Capability' : 'Provider', label: p.name, status: p.declared ? 'declared' : 'undeclared', body: p } };
}

/**
 * A replay timeline as the console builds one for a run: a frame where each step starts and one where it completes, at their offsets
 * from the run's start, from a run circuit maintenance keeps (its steps' milliseconds, in order). Frames at one offset are one frame.
 * @param {{ run: string, capability: string }} ref
 */
export function timelineOf(ref) {
  const run = read(`circuit-maintenance/data/${ref.run}.json`);
  const ms = run.ms?.[ref.capability];
  if (!ms) throw new Error(`${ref.run} keeps no step times for ${ref.capability}`);
  /** @type {{ at: number, records: any[] }[]} */
  const frames = [];
  const put = (/** @type {number} */ at, /** @type {any} */ record) => { const f = frames.at(-1); if (f && f.at === at) f.records.push(record); else frames.push({ at, records: [record] }); };
  let at = 0;
  for (const [step, d] of Object.entries(ms)) {
    put(at, { step, state: 'started' });
    at += /** @type {number} */ (d);
    put(at, { step, state: 'completed' });
  }
  return { run: run.id, start: 0, duration: at, frames };
}
