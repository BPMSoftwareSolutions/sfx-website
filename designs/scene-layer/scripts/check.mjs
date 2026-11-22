// @ts-check
/**
 * Holds every scene of the scene layer, or the ones named, to its contract, the references it makes and the rig rules of the object types it uses,
 * and prints what it finds, one line each. Seconds, no browser, no estate. Exit 1 when anything is found. These are the checks the consumer's agent loop
 * will hold a model's scene to.
 *
 *   node designs/scene-layer/scripts/check.mjs [scene-id ...]
 */
import { loadLayer, problems } from './layer.mjs';

const L = loadLayer();
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(L.scenes);
let found = 0;
for (const id of ids) {
  const p = problems(L, id);
  found += p.length;
  console.log(p.length ? `${id}: ${p.length} found\n  ${p.join('\n  ')}` : `${id}: holds (${L.scenes[id].things.length} things, ${L.scenes[id].objects.length} object types, ${L.scenes[id].tracks.length} tracks, ${p.checked} references resolved)`);
}
process.exit(found ? 1 : 0);
