// @ts-check
/**
 * How wide words are in a look's face, as the renderer and the checks measure them (the look's recorded metrics, the app's textWidth): for fitting
 * copy into a box and laying out words that stand one after another. Prints each one's width and its capitals' height, in canvas units.
 *
 *   node designs/infographic-layer/scripts/measure.mjs <look> <size> <weight> <words> [<words> ...]
 *   node designs/infographic-layer/scripts/measure.mjs <look> --fit <width> <weight> <words>     the size at which the words are that wide
 */
import { loadLayer, lookOf } from './layer.mjs';
import { textWidth } from '../../../src/lib/learning-diagram.js';

const [id, a, b, ...words] = process.argv.slice(2);
if (!id || a === undefined || b === undefined || !words.length) { console.error('usage: measure.mjs <look> <size> <weight> <words> ... | measure.mjs <look> --fit <width> <weight> <words>'); process.exit(2); }
const L = loadLayer();
if (!L.looks[id]) { console.error(`${id}: none of the looks (${Object.keys(L.looks).join(', ')})`); process.exit(2); }
const M = lookOf(L, id).metrics;
const cap = (/** @type {number} */ size, /** @type {number} */ weight) => ((M.capHeight[String(weight)] ?? M.capHeight['400']) * size) / 1000;
if (a === '--fit') {
  const width = Number(b), weight = Number(words.shift());
  for (const w of [words.join(' ')]) { const size = width / textWidth(M, w, 1, weight); console.log(`${size.toFixed(2)}  capitals ${cap(size, weight).toFixed(1)}  ${JSON.stringify(w)}`); }
} else {
  const size = Number(a), weight = Number(b);
  for (const w of words) console.log(`${textWidth(M, w, size, weight).toFixed(1)}  capitals ${cap(size, weight).toFixed(1)}  ${JSON.stringify(w)}`);
}
