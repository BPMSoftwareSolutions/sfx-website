// @ts-check
/**
 * The decompositions of converted files (data/decompositions/<inspection>.json), held as they load: each to its contract, and each to the
 * writing of the inspection it names, written again here by the same rules (js/controller.js): every circuit a responsibility, a scenario,
 * a shared operation, an unassigned entry or a proposal names exists, every step range runs from a step to a later one of its circuit, every
 * function of the file has one disposition (a responsibility, shared or unassigned; a function two responsibilities use is listed by both,
 * and counts once in the file's inventory), every scenario belongs to the responsibility that lists it, every use case's flow joins its own
 * scenarios (or an external dependency it names), every visit reaches an outcome of its scenario, and every external dependency is one the
 * original imports, or an excerpt the inspection keeps. Nothing here proposes anything: it only holds what is proposed to what is written.
 *
 *   import { decompositionsOf } from './decomposition.mjs'
 *   decompositionsOf(ajv, { hold, inspections, reader }) → { [inspection]: decomposition }   throws on the first thing that doesn't hold
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN, mine } from './compose.mjs';
import { writeController, writingOf } from '../js/controller.js';

/** @param {any} ajv @param {{ hold: Function, inspections: Record<string, any>, reader: any }} o */
export function decompositionsOf(ajv, o) {
  /** @type {Record<string, any>} */
  const out = {};
  const base = path.join(DESIGN, 'data/decompositions');
  for (const f of fs.readdirSync(base).filter((x) => x.endsWith('.json')).sort()) {
    const where = `data/decompositions/${f}`, X = mine(where);
    o.hold(ajv, 'decomposition', X, where);
    const I = o.inspections[X.inspection];
    if (!I || `${X.inspection}.json` !== f) throw new Error(`${where}: names ${X.inspection}, which data/inspections doesn't hold under that file`);
    const w = writingOf(writeController(I.code, o.reader, { file: I.id, options: I.options }));
    const C = new Map(w.circuits.map((/** @type {any} */ c) => [c.id, c])), id = (/** @type {string} */ fn) => `${I.id}-${fn}`;
    const has = (/** @type {string} */ fn, /** @type {string} */ what) => { if (!C.has(id(fn))) throw new Error(`${where}: ${what} names ${fn}, which the writing has no circuit for`); return C.get(id(fn)); };
    const at = (/** @type {any} */ a, /** @type {string} */ what) => {
      const c = has(a.circuit, what), names = c.source.steps.map((/** @type {any} */ s) => s.name);
      if (a.from || a.to) { const i = names.indexOf(a.from), j = names.indexOf(a.to); if (i < 0 || j < i) throw new Error(`${where}: ${what} runs from ${a.from} to ${a.to} in ${a.circuit}, which is no run of its steps`); }
    };
    // Every function of the file has a disposition, and only one kind of it.
    const fns = w.circuits.filter((/** @type {any} */ c) => c.kind === 'function').map((/** @type {any} */ c) => c.id.slice(I.id.length + 1));
    const assigned = new Set(X.responsibilities.flatMap((/** @type {any} */ r) => r.functions)), shared = new Set(X.shared.map((/** @type {any} */ s) => s.circuit)), loose = new Set(X.unassigned.map((/** @type {any} */ u) => u.circuit));
    for (const fn of [...assigned, ...shared, ...loose]) has(fn, 'the inventory');
    for (const fn of fns) {
      const n = Number(assigned.has(fn)) + Number(shared.has(fn)) + Number(loose.has(fn));
      if (n !== 1) throw new Error(`${where}: ${fn} has ${n ? 'more than one kind of disposition' : 'no disposition'}: a responsibility, shared or unassigned`);
    }
    const scenarios = new Map(X.scenarios.map((/** @type {any} */ s) => [s.id, s]));
    for (const s of X.scenarios) {
      at(s.at, `scenario ${s.id}`);
      const r = X.responsibilities.find((/** @type {any} */ x) => x.id === s.responsibility);
      if (!r?.scenarios.includes(s.id)) throw new Error(`${where}: ${s.id} belongs to ${s.responsibility}, which doesn't list it`);
      const c = C.get(id(s.at.circuit));
      for (const x of s.outcomes) if (x.step && !c.source.steps.some((/** @type {any} */ st) => st.name === x.step)) throw new Error(`${where}: ${s.id}'s outcome ${x.id} is at ${x.step}, which ${s.at.circuit} doesn't have`);
    }
    for (const r of X.responsibilities) for (const s of r.scenarios) if (!scenarios.has(s)) throw new Error(`${where}: ${r.id} lists ${s}, which isn't a scenario`);
    const imports = new Set([...I.code.matchAll(/from '([^']+)'/g)].map((m) => m[1]));
    for (const e of X.external) if (!imports.has(e.from) && !(e.source && I.sources.some((/** @type {any} */ s) => s.id === e.source))) throw new Error(`${where}: ${e.from} is neither imported by the original nor an excerpt it keeps`);
    for (const u of X.useCases) for (const e of u.flow) for (const end of [e.from, e.to]) if (!u.scenarios.includes(end) && !X.external.some((/** @type {any} */ x) => x.from === end)) throw new Error(`${where}: ${u.id}'s flow joins ${end}, which is neither its scenario nor an external dependency`);
    for (const v of X.visits) { const s = scenarios.get(v.scenario); if (!s?.outcomes.some((/** @type {any} */ x) => x.id === v.outcome)) throw new Error(`${where}: visit ${v.id} reaches ${v.outcome}, which ${v.scenario} doesn't have`); }
    for (const p of X.proposals) for (const s of p.sites) at(s.at, `proposal ${p.id}`);
    // A boundary pair writes only an accepted merge, at the sites the merge names: the decision is what lets the writer move the boundary.
    for (const P of I.pairs ?? []) for (const e of P.boundary?.extract ?? []) {
      const p = X.proposals.find((/** @type {any} */ y) => y.id === e.proposal);
      if (p?.kind !== 'merge' || p.verdict.proposed !== 'accept') throw new Error(`${where}: ${P.id} writes ${e.proposal}, which is no merge the evidence accepts`);
      for (const s of e.sites) { at(s, `${P.id}'s boundary`); if (!p.sites.some((/** @type {any} */ y) => y.at.circuit === s.circuit)) throw new Error(`${where}: ${P.id} extracts from ${s.circuit}, which ${p.id} names no site in`); }
    }
    out[X.inspection] = X;
  }
  return out;
}
