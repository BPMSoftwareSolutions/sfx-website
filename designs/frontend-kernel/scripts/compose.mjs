// @ts-check
/**
 * What the frontend kernel design composes from the data it keeps and the data its siblings keep, by reference, never copied: each
 * converted file's sources at any beat of its scene (the scene's SEJ edits applied by circuit maintenance's applySejEdits, the one home of
 * the SEJ), and the example decks a view is drawn on (circuit maintenance's kept circuit declarations, read as the console reads a deck).
 * The bundle (scripts/bundle.mjs) and the parity run (scripts/parity.mjs) both read it, so the two can't disagree.
 *
 *   import { DESIGN, read, mine, scene, sourcesAt, revisionsOf, deckOf, moduleOf } from './compose.mjs'
 *   sourcesAt(sceneId, beatId?)   the sources as the scene has written them up to and including that beat (all of them with no beat)
 *   revisionsOf(sceneId)          each beat that changes a source, and the sources after it, with their digests: the revisions parity runs
 *   deckOf({ circuit, detail })   a deck and one detail, from a kept circuit: its providers and the kept circuits that call it
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applySejEdits } from '../../circuit-maintenance/js/from-sej.js';
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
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

/** The sources a scene has written up to and including a beat. @param {string} id @param {string} [beat] */
export function sourcesAt(id, beat) {
  const beats = beatsOf(scene(id));
  const end = beat ? beats.findIndex((/** @type {any} */ b) => b.id === beat) + 1 : beats.length;
  if (!end) throw new Error(`${id}: no beat ${beat}`);
  return applySejEdits({}, beats.slice(0, end).flatMap((/** @type {any} */ b) => b.sej ?? []));
}

/** Each beat after which the sources stand complete enough to run (every source the module names, each with an outcome), with their digest. @param {string} id */
export function revisionsOf(id) {
  const m = moduleOf(id);
  const beats = beatsOf(scene(id));
  /** @type {{ beat: string, n: number, digest: string, sources: Record<string, any> }[]} */
  const out = [];
  let world = {};
  for (const b of beats) {
    if (!b.sej?.length) continue;
    world = applySejEdits(world, b.sej);
    const ready = m.sources.every((/** @type {string} */ s) => /** @type {any} */ (world)[s]?.outcomes?.length);
    if (!ready) continue;
    const sources = Object.fromEntries(m.sources.map((/** @type {string} */ s) => [s, /** @type {any} */ (world)[s]]));
    // The digest is of what runs: a spec's words change nothing parity proves, so they never make it stale.
    const runs = Object.fromEntries(Object.entries(sources).map(([k, v]) => { const { feature, examples, ...x } = /** @type {any} */ (v); return [k, x]; }));
    out.push({ beat: b.id, n: out.length + 1, digest: sha256(canonical(runs)), sources });
  }
  return out;
}

/** A converted file's module data. @param {string} id */
export const moduleOf = (id) => mine(`data/modules/${id}.json`);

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
