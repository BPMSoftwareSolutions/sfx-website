// @ts-check
/** Read the exact revisions drawn in the converted file, the saved documents and the editable project.
 * node designs/frontend-kernel/scripts/check-meaning.mjs [--inputs]  lists the inputs for interpretation or checks the kept responses
 * @param {any} D */
async function inputsOf(D) {
  const { initial, begin, beatsOf, sourcesAt, typeIn } = await import('../js/view.js');
  const { readProject } = await import('../js/project.js');
  const { sourceKey } = await import('../js/meaning.js');
  /** @type {Map<string, Map<string, any>>} */
  const versions = new Map();
  const take = (/** @type {any} */ sources) => {
    for (const src of /** @type {any[]} */ (Object.values(sources ?? {}))) {
      if (!versions.has(src.id)) versions.set(src.id, new Map());
      versions.get(src.id)?.set(sourceKey(src), src);
    }
  };
  for (const d of /** @type {any[]} */ (Object.values(D.sejFiles))) take(d.sources);
  for (const scene of /** @type {any[]} */ (Object.values(D.scenes))) {
    if (!scene.project && !scene.file) continue;
    let s = initial(D, scene.id);
    const capture = () => take(scene.project ? readProject(D, D.projects[scene.project], s.ide.files).sources : sourcesAt(D, s));
    capture();
    for (const [i, b] of beatsOf(scene).entries()) {
      s = begin(D, s, i);
      if (b.edits || b.sej) capture();
      for (const a of b.do) if (a.type?.startsWith('at:')) { s = typeIn(D, s, a.type, a.text, a); capture(); }
    }
  }
  return versions;
}

import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { namedLayout, sourceKey, interpretationOf } from '../js/meaning.js';
import { circuitOf } from '../js/view.js';
import { opFits } from '../../circuit-maintenance/js/draw.js';

/** The drawing keeps the exact same targets and wires and every step has a legible name.
 * @param {any} D @param {any} src @param {any} [reading] */
function drawn(D, src, reading) {
  const before = sourceKey(src), { lay } = circuitOf(D, src), view = namedLayout(D, src, lay, reading);
  assert.equal(sourceKey(src), before);
  assert.equal(view.wires, lay.wires);
  assert.deepEqual(view.parts.map((/** @type {any} */ p) => p.t), lay.parts.map((/** @type {any} */ p) => p.t));
  for (const p of view.parts) if (p.kind === 'operation') {
    assert.notEqual(p.item.name, D.meaning.words.unresolved, src.id + '/' + p.key);
    assert.ok(opFits(p.item.name, p.w), `${src.id}/${p.key}: ${p.item.name} isn't drawn whole`);
    const original = lay.parts.find((/** @type {any} */ q) => q.t === p.t);
    assert.equal(original.item.name, original.key);
    const expected = reading?.forms?.[p.key]?.find((/** @type {string} */ x) => opFits(x, p.w)) ?? reading?.steps[p.key]?.[0] ?? D.meaning.captions[src.id]?.labels[p.key];
    if (expected) assert.equal(p.item.name, expected);
  }
}
import path from 'node:path';
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { bundle } = await import('./bundle.mjs'), D = bundle();
  const versions = await inputsOf(D);
  for (const [id, seen] of versions) {
    const names = [...new Set([...seen.values()].flatMap(src => src.steps.map((/** @type {any} */ s) => s.name)))];
    if (process.argv.includes('--inputs')) console.log(JSON.stringify({ id, names, versions: [...seen.keys()] }));
    else {
      const c = D.meaning.captions[id];
      if (!c || ![...seen.keys()].every(k => c.versions.includes(k)) || c.versions.length !== seen.size) throw Error('Review changed writing: ' + id);
      for (const src of seen.values()) drawn(D, src);
      if (new Set(Object.values(c.labels)).size !== names.length) throw Error('Ambiguous labels in ' + id);
      for (const name of names) if (!Object.hasOwn(c.labels, name)) throw Error('No interpretation: ' + id + '/' + name);
      for (const name of Object.keys(c.labels)) if (!names.includes(name)) throw Error('No step: ' + id + '/' + name);
    }
  }
  if (!process.argv.includes('--inputs')) {
    const { inspectionOf } = await import('../js/inspect.js');
    for (const I of /** @type {any[]} */ (Object.keys(D.inspections).map((id) => inspectionOf(D, id)))) {
      // Every circuit the writer wrote draws legibly, under its interpretation or the description of what each step does.
      for (const c of I.circuits) drawn(D, c.source, interpretationOf(D, I, c.id));
    }
    for (const id of Object.keys(D.meaning.captions)) if (!versions.has(id)) throw Error('Unknown source ' + id);
    console.log(versions.size + ' converted circuits, ' + [...versions.values()].reduce((n, seen) => n + seen.size, 0) + ' source revisions');
  }
}
