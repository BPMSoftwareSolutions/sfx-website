// @ts-check
// Used by bundle.mjs. Hold each proposed interpretation to the original, the exact writing and the relations its credits make.
// No inferred word supplies a relation, a provider, a decision or the result of a comparison. An interpretation is bound to its own
// circuit by digest: where the circuit is now written differently it is kept as it was and marked stale (Needs review), never dropped.
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';
import { relationsOf, readersOf, writeController, writingOf } from '../js/controller.js';

/** @param {any} meaning @param {any} inspections @param {any} reader */
export function bindMeanings(meaning, inspections, reader) {
  for (const id of Object.keys(meaning.inspections)) if (!inspections[id]) throw Error('Unknown inspection ' + id);
  for (const shipped of /** @type {any[]} */ (Object.values(inspections))) {
    const m = meaning.inspections[shipped.id];
    if (!m) continue;
    // The writing as the page works it out from what is shipped, by the same rules.
    // The writing as the page works it out from what is shipped, by the same rules: the file, and each file it can be followed into.
    const own = writingOf(writeController(shipped.code, reader, { file: shipped.id, options: shipped.options }));
    const helpers = (shipped.helpers ?? []).flatMap((/** @type {any} */ h) => writingOf(writeController(h.code, reader, { file: `${shipped.id.replace(/-app$/, '')}-${h.id}`, options: shipped.options })).circuits);
    const I = { ...shipped, ...own, circuits: [...own.circuits, ...helpers] };
    const rels = relationsOf(reader, I.circuits);
    for (const [id, x] of Object.entries(/** @type {Record<string, any>} */ (m.circuits))) {
      const c = I.circuits.find((/** @type {any} */ y) => y.id === id);
      if (!c) throw Error(I.id + ': interprets ' + id + ', which the writing has no circuit for');
      x.current = x.basis === sha256(canonical(c.source));
      if (!x.current) continue;
      const actual = c.source.steps, seen = new Set();
      for (const [step, request] of Object.entries(x.requests ?? {})) {
        if (!actual.some((/** @type {any} */ s) => s.name === step && s.provider)) throw Error('Request without a provider: ' + step);
        seen.add(String(request).trim().toLowerCase());
      }
      for (const [step, pair] of Object.entries(x.steps)) {
        if (!actual.some((/** @type {any} */ s) => s.name === step)) throw Error(id + ': names ' + step + ', which it has no step for');
        if (!rels.some((/** @type {any} */ r) => r.circuit === id && r.step === step)) throw Error(id + ': no evidence for ' + step);
        const word = String(/** @type {any} */ (pair)[0]).trim().toLowerCase();
        if (seen.has(word) || word === step) throw Error(id + ': indistinguishable step ' + /** @type {any} */ (pair)[0]);
        seen.add(word);
      }
      // Purpose groups: each from a step to a later one of this circuit, none overlapping another.
      const names = actual.map((/** @type {any} */ s) => s.name), taken = new Set();
      for (const g of x.groups ?? []) {
        const i = names.indexOf(g.from), j = names.indexOf(g.to);
        if (i < 0 || j < i) throw Error(id + ': group ' + g.id + ' runs from ' + g.from + ' to ' + g.to + ', which is no run of its steps');
        for (const n of names.slice(i, j + 1)) { if (taken.has(n)) throw Error(id + ': ' + n + ' is in two groups'); taken.add(n); }
      }
    }
    const rev = m.revision;
    if (!rev) continue;
    const keys = Object.keys(rev.draft), c = I.circuits.find((/** @type {any} */ y) => y.id === rev.circuit);
    if (rev.circuit !== I.inspect.circuit || keys.length !== Object.keys(rev.consumers).length ||
        new Set(Object.values(rev.draft)).size === keys.length || new Set(Object.values(rev.consumers)).size < 2)
      throw Error(I.id + ': the naming correction must distinguish different uses of the same suggestion');
    const readers = readersOf(c.source);
    for (const k of keys) if (!readers[k]?.some((/** @type {any} */ r) => r.step === rev.consumers[k])) throw Error(rev.circuit + ': ' + rev.consumers[k] + ' does not read ' + k);
  }
}
