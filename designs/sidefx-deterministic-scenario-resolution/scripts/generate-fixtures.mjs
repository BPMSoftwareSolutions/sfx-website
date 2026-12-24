// @ts-check
/**
 * Build's fixtures as the fixture generator writes them (js/build.js generationOf, by circuit maintenance's js/paths.js): the circuit the
 * Build scene builds, with every step before the fixtures written, tried at each decision's boundaries on the answers its providers
 * recorded on the project's own input (data/build.json's run), a fixture kept for every path. Each fixture's name and note are the
 * engineer's, kept by its place; everything else is the generator's, so the stage's edits are never typed.
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/generate-fixtures.mjs          writes the stage's edits
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/generate-fixtures.mjs --check  fails unless they are what it writes
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import '../../circuit-maintenance/js/operators.js';
import { bundle, DESIGN } from './bundle.mjs';
import { worldOf, generationOf } from '../js/build.js';

/** The generate stage's file and its edits as the generator writes them. @param {any} D @returns {{ file: string, text: string }} */
export function generated(D) {
  const B = D.build, at = B.stages.findIndex((/** @type {any} */ st) => st.how === 'generate');
  if (at < 0) throw new Error('data/build.json has no generate stage');
  const st = B.stages[at], spec = B.features[0].spec;
  const src = Object.values(worldOf(D, { project: B.project, spec, done: B.stages.slice(0, at).map((/** @type {any} */ x) => x.id), typed: {}, extra: [] }))[0];
  const g = generationOf(D, src);
  if (g.caught || g.branches.untaken.length) throw new Error(`the fixture generator left ${g.caught} runs caught and ${g.branches.untaken.join(', ') || 'no branch'} untaken`);
  const edits = g.fixtures.map((f, i) => {
    const was = st.kept[i];
    if (!was?.example?.label) throw new Error(`${st.file}: name the fixture that reaches ${f.expect.outcome} (place ${i})`);
    return { source: src.id, example: { label: was.example.label, given: f.given, answers: f.answers, expect: f.expect }, ...(was.note ? { note: was.note } : {}) };
  });
  return { file: path.join(DESIGN, st.file), text: `${JSON.stringify(edits, null, 1)}\n` };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { file, text } = generated(bundle());
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(file, 'utf8') !== text) { console.error(`${path.relative(DESIGN, file)} isn't what the fixture generator writes (node designs/sidefx-deterministic-scenario-resolution/scripts/generate-fixtures.mjs)`); process.exit(1); }
    console.log(`${path.relative(DESIGN, file)} is what the fixture generator writes`);
  } else { fs.writeFileSync(file, text); console.log(`wrote ${path.relative(DESIGN, file)}`); }
}
