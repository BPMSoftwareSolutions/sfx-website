// @ts-check
/**
 * What Build ends on, written into its contracts as their examples, never typed: the Build scene is played to its end (js/build.js) and
 * the request it sent, the manifest it assembled, the result it reached and what the coverage verifier answered (the input it first found
 * unreached, then every input reached) become the examples of the contracts data/build.json names.
 * The software Build built answers its feature's outcome contract, and the scene that ends on that contract (Transform's) names the
 * software that produced it: every example of that contract carries the manifest's digest as its `agent`. The scene that arranges the
 * workspace's windows (its ends.arranged) is played to its end the same way, and the request its mode opens on, the arrangement it saved,
 * the layout kept and where arranging ends become the examples of the contracts its windows document names (data/windows.json contracts).
 * The scene that edits a circuit in its language (its ends.edited) is played press by press, and every distinct document the edit wrote
 * (request, projection, draft, change, verification, decision and each result it answered) becomes an example of its contract, in the
 * order the scene wrote it (data/language.json contracts). What the generators answer are examples too: the fixture generator's on
 * Build's recorded answers (the scene's end) and on the proof's real runs, the recipe the Prove scene's port is written from, and the
 * adapter generator's answer as the ports stood before the rules' repair and after it, and what the proof was asked, admitted, compared
 * and ended on, every value the proof's own record (data/prove.json contracts).
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs          writes the examples into contracts/flow
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs --check  fails unless they are what it writes
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, DESIGN } from './bundle.mjs';
import { seek, beatsOf, modeOf, presentOf, gainOf, initial, begin, act } from '../js/view.js';
import { langDocs } from '../js/language.js';
import { buildRequest, buildManifest, buildResult, coverageDoc, fixtureGenerationDoc, worldOf } from '../js/build.js';
import { adapterGenerationDoc, adapterRecipeDoc, fixtureGenerationOfProof, proofRequestDoc, admissionDocs, comparisonDocs, proofResultDoc } from '../js/prove.js';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';

const fileOf = (/** @type {string} */ id) => path.join(DESIGN, `contracts/flow/${id}.draft.schema.json`);

/** The Build scene played to its end. @param {any} D */
export function builtOf(D) {
  const id = Object.keys(D.scenes).find((k) => D.scenes[k].start?.build);
  if (!id) throw new Error('no scene starts a Build');
  return seek(D, id, beatsOf(D.scenes[id]).length);
}

/** The scene that arranges the workspace's windows played to its end, or null where no scene does. @param {any} D */
export function arrangedEnd(D) {
  const id = Object.keys(D.scenes).find((k) => D.scenes[k].ends?.arranged);
  return id ? seek(D, id, beatsOf(D.scenes[id]).length) : null;
}

/** Every distinct document the language edit wrote, by contract, in the order the scene wrote them, or null where no scene edits one. @param {any} D */
export function editedDocs(D) {
  const id = Object.keys(D.scenes).find((k) => D.scenes[k].ends?.edited);
  if (!id) return null;
  /** @type {Map<string, Map<string, any>>} */ const by = new Map(Object.values(D.language.contracts).map((c) => [/** @type {string} */ (c), new Map()]));
  const take = (/** @type {any} */ s) => { for (const x of Object.values(langDocs(D, s) ?? {})) if (x?.contractId && by.has(x.contractId)) by.get(x.contractId)?.set(sha256(canonical(x)), x); };
  let s = initial(D, id);
  for (const [j, b] of beatsOf(D.scenes[id]).entries()) { s = begin(D, s, j); take(s); for (const a of b.do) { s = act(D, s, a); take(s); } }
  return new Map([...by].map(([c, m]) => [c, [...m.values()]]));
}

/** Each contract file as this writes it, by path. @param {any} D @returns {Map<string, string>} */
export function written(D) {
  const s = builtOf(D), C = D.build.contracts, manifest = buildManifest(D, s), agent = sha256(canonical(manifest));
  const out = new Map();
  const put = (/** @type {string} */ id, /** @type {(x: any) => any[]} */ examples) => { const f = fileOf(id), x = JSON.parse(fs.readFileSync(f, 'utf8')); out.set(f, `${JSON.stringify({ ...x, examples: examples(x) }, null, 1)}\n`); };
  put(C.request, () => [buildRequest(D, s)]);
  put(C.manifest, () => [manifest]);
  put(C.result, () => [buildResult(D, s)]);
  // What the coverage verifier answered: the input the conditions first left unreached, and every input reached once the feature settled it.
  const scene = D.scenes[Object.keys(D.scenes).find((k) => D.scenes[k].start?.build) ?? ''], beats = beatsOf(scene);
  const asked = beats.findIndex((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'build:cover'));
  const covered = (/** @type {any} */ x) => coverageDoc(D, Object.values(worldOf(D, { spec: x.build.spec, done: x.build.done, typed: x.build.typed }))[0], x.build.name);
  put(C.coverage, () => [...(asked >= 0 ? [covered(seek(D, scene.id, asked + 1))] : []), covered(s)]);
  for (const id of new Set(D.build.features.map((/** @type {any} */ f) => f.spec.outcomeContract))) put(id, (x) => (x.examples ?? []).map((/** @type {any} */ e) => ({ ...e, agent })));
  // What the generators answer: Build's fixtures on its recorded answers, the backend's on real runs; the port's recipe, and the adapters
  // as they stood before the repair revised their rules and after.
  put(C.generation, () => [fixtureGenerationDoc(D, Object.values(worldOf(D, { spec: s.build.spec, done: s.build.done, typed: s.build.typed }))[0], s.build.name), fixtureGenerationOfProof(D)]);
  const pv = Object.keys(D.scenes).find((k) => beatsOf(D.scenes[k]).some((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'prove:repair')));
  if (pv) {
    const Pc = D.prove.contracts, beats = beatsOf(D.scenes[pv]), at = beats.findIndex((/** @type {any} */ b) => b.do.some((/** @type {any} */ a) => a.click === 'prove:repair'));
    put(Pc.recipe, () => [adapterRecipeDoc(D)]);
    put(Pc.adapters, () => [adapterGenerationDoc(D, seek(D, pv, at)), adapterGenerationDoc(D, seek(D, pv, at + 1))]);
    // What the proof was asked, what the admitter and the comparer answered, and where it ended: every value the proof's record, what it
    // handled the Saves tile's counts at the scene's end.
    const g = gainOf(D, seek(D, pv, beats.length));
    put(Pc.request, () => [proofRequestDoc(D)]);
    put(Pc.admission, () => admissionDocs(D));
    put(Pc.comparison, () => comparisonDocs(D));
    put(proofResultDoc(D, null).contractId, () => [proofResultDoc(D, { compared: g.compared, placed: g.placed, checked: g.checked, traced: g.traced, proved: g.proved, stored: g.stored })]);
  }
  const t = arrangedEnd(D);
  if (t) {
    const W = D.windows.contracts, mode = modeOf(D, t), project = buildRequest(D, t).project, kept = t.lay.saved.filter((/** @type {any} */ x) => x.mode === mode), last = kept.at(-1);
    const F = D.experience.features.find((/** @type {any} */ f) => f.feature.outcomeContract === W.result).feature, g = gainOf(D, t);
    const named = { project, mode, name: last.name, key: last.key };
    put(W.request, () => [{ contractId: W.request, project, mode, layout: last.digest }]);
    put(W.arrangement, () => [{ contractId: W.arrangement, ...named, arrangement: last.arrangement }]);
    put(W.layout, () => [{ contractId: W.layout, ...named, digest: last.digest, at: `projects/${project}/${W.layout}/${last.digest.slice(7)}.json`, arrangement: last.arrangement }]);
    put(W.result, () => [{ contractId: W.result, status: F.outcomes.find((/** @type {any} */ o) => o.classification === 'success').id, project, mode, windows: presentOf(D, t), under: [], layouts: kept.map((/** @type {any} */ x) => x.digest),
      handled: { compared: g.compared, placed: g.placed, checked: g.checked, traced: g.traced, proved: g.proved, stored: g.stored } }]);
  }
  const e = editedDocs(D);
  if (e) for (const [id, docs] of e) put(id, () => docs);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const D = bundle(), files = written(D);
  if (process.argv.includes('--check')) {
    const off = [...files].filter(([f, t]) => fs.readFileSync(f, 'utf8') !== t).map(([f]) => path.relative(DESIGN, f));
    if (off.length) { console.error(`not what Build ends on: ${off.join(', ')} (node designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs)`); process.exit(1); }
    console.log(`${files.size} contracts hold what Build ends on`);
  } else { for (const [f, t] of files) fs.writeFileSync(f, t); console.log(`wrote ${[...files.keys()].map((f) => path.relative(DESIGN, f)).join(', ')}`); }
}
