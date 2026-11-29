// @ts-check
/**
 * The scene cues design's check (designs/scene-cues): every data file held to the contract it names, in seconds. Exit 1 with what was found.
 *
 *   node designs/scene-cues/scripts/check.mjs
 *
 * What it holds so far: each cue sheet (data/cues), each object type's marks and cues (data/types), the visual effects (data/vfx.json), the mix
 * (data/mix.json), and the clips, their recipes and the pages' words where they exist, each to its contract.
 */
import { holdAll, load } from './design.mjs';

const D = load();
const found = holdAll(D);
const counts = [
  `${Object.keys(D.cues).length} cue sheets (${Object.values(D.cues).reduce((n, s) => n + (s?.cues?.length ?? 0), 0)} cues)`,
  `${Object.keys(D.types).length} object types (${Object.values(D.types).reduce((n, t) => n + (t?.cues?.length ?? 0), 0)} cues)`,
  `${Object.keys(D.vfx?.effects ?? {}).length} visual effects`,
  `${Object.keys(D.sound?.clips ?? {}).length} clips of this design's`,
];
console.log(`scene cues: ${counts.join(', ')}`);
if (found.length) {
  console.log(`${found.length} found:`);
  for (const f of found) console.log(`  ${f}`);
  process.exit(1);
}
console.log('every data file holds its contract');
