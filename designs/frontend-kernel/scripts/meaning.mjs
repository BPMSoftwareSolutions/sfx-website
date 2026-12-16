// @ts-check
// Used by bundle.mjs. Hold each proposed interpretation to the original, the exact writing and its resolved source relations.
// No inferred word supplies a relation, a provider, a decision or the result of a comparison.
import { canonical, sha256 } from '../../circuit-maintenance/js/declaration.js';

/** @param {any} meaning @param {any} inspections */
export function bindMeanings(meaning, inspections) {
  for (const id of Object.keys(meaning.inspections)) if (!inspections[id]) throw Error('Unknown inspection ' + id);
  for (const I of /** @type {any[]} */ (Object.values(inspections))) {
    const m = meaning.inspections[I.id];
    const key = sha256(canonical([I.original.full, I.writing, I.circuits, I.relations]));
    if (!m || key !== m.basis) throw Error(I.id + ': interpretation needs the current original and writing ' + key);
    if (Object.keys(m.circuits).length !== I.circuits.length) throw Error(I.id + ': incomplete circuit coverage');
    for (const c of I.circuits) {
      const steps = m.circuits[c.id]?.steps, actual = c.source?.steps ?? c.excerpt;
      if (!steps || Object.keys(steps).length !== actual.length) throw Error(c.id + ': incomplete interpretation');
      const seen = new Set();
      for (const [step, request] of Object.entries(m.circuits[c.id].requests ?? {})) {
        if (!actual.some((/** @type {any} */ s) => s.name === step && s.provider)) throw Error('Request without a provider: ' + step);
        seen.add(String(request).trim().toLowerCase());
      }
      for (const s of actual) {
        const label = steps[s.name]?.[0];
        if (!label || !I.relations.some((/** @type {any} */ r) => r.circuit === c.id && r.step === s.name))
          throw Error(c.id + ': no evidence for ' + s.name);
        const word = label.trim().toLowerCase();
        if (seen.has(word) || word === s.name) throw Error(c.id + ': indistinguishable step ' + label);
        seen.add(word);
      }
    }
    const rev = m.revision;
    if (!rev) continue;
    const keys = Object.keys(rev.draft);
    if (rev.circuit !== I.inspect.circuit || keys.length !== Object.keys(rev.consumers).length ||
        new Set(Object.values(rev.draft)).size === keys.length || new Set(Object.values(rev.consumers)).size < 2)
      throw Error(I.id + ': the naming correction must distinguish different uses of the same suggestion');
    for (const k of keys) {
      const reader = rev.consumers[k];
      if (!I.readers[rev.circuit][k]?.some((/** @type {any} */ r) => r.step === reader))
        throw Error(rev.circuit + ': ' + reader + ' does not read ' + k);
    }
  }
}
