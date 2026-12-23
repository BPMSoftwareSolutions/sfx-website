// @ts-check
/**
 * What Build ends on, written into its contracts as their examples, never typed: the Build scene is played to its end (js/build.js) and
 * the request it sent, the manifest it assembled and the result it reached become the examples of the contracts data/build.json names.
 * The software Build built answers its feature's outcome contract, and the scene that ends on that contract (Transform's) names the
 * software that produced it: every example of that contract carries the manifest's digest as its `agent`.
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs          writes the examples into contracts/flow
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/build-examples.mjs --check  fails unless they are what it writes
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle, DESIGN } from './bundle.mjs';
import { seek, beatsOf } from '../js/view.js';
import { buildRequest, buildManifest, buildResult } from '../js/build.js';
import { sha256, canonical } from '../../circuit-maintenance/js/declaration.js';

const fileOf = (/** @type {string} */ id) => path.join(DESIGN, `contracts/flow/${id}.draft.schema.json`);

/** The Build scene played to its end. @param {any} D */
export function builtOf(D) {
  const id = Object.keys(D.scenes).find((k) => D.scenes[k].start?.build);
  if (!id) throw new Error('no scene starts a Build');
  return seek(D, id, beatsOf(D.scenes[id]).length);
}

/** Each contract file as this writes it, by path. @param {any} D @returns {Map<string, string>} */
export function written(D) {
  const s = builtOf(D), C = D.build.contracts, manifest = buildManifest(D, s), agent = sha256(canonical(manifest));
  const out = new Map();
  const put = (/** @type {string} */ id, /** @type {(x: any) => any[]} */ examples) => { const f = fileOf(id), x = JSON.parse(fs.readFileSync(f, 'utf8')); out.set(f, `${JSON.stringify({ ...x, examples: examples(x) }, null, 1)}\n`); };
  put(C.request, () => [buildRequest(D, s)]);
  put(C.manifest, () => [manifest]);
  put(C.result, () => [buildResult(D, s)]);
  for (const id of new Set(D.build.features.map((/** @type {any} */ f) => f.spec.outcomeContract))) put(id, (x) => (x.examples ?? []).map((/** @type {any} */ e) => ({ ...e, agent })));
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
