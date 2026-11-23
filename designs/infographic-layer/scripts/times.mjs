// @ts-check
/**
 * When each step of an infographic's traces plays, as its time lays them out (scripts/layer.mjs timeOf, the clock the page and the video play): for
 * timing its tracks by data, a card's checklist popping once its flow is done or a shot held for a trace's length. Each trace prints where it starts
 * and ends on the clock, then each step's start, counted from the trace's own start (as a track's start is), and its caption. Reads only; writes nothing.
 *
 *   node designs/infographic-layer/scripts/times.mjs <infographic-id> [<trace-id>]
 */
import { loadLayer, expand, timeOf } from './layer.mjs';

const [id, only] = process.argv.slice(2);
if (!id) { console.error('usage: times.mjs <infographic-id> [<trace-id>]'); process.exit(2); }
const L = loadLayer();
if (!L.infographics[id]) { console.error(`${id}: none of the layer's infographics`); process.exit(2); }
const X = expand(L, id), time = timeOf(L, X), r = (/** @type {number} */ s) => s.toFixed(2);
console.log(`${id}: ${r(time.scene.time.seconds)} s in all`);
for (const o of time.options) {
  if (only && o.id !== only) continue;
  const chapters = time.scene.chapters.filter((/** @type {any} */ c) => c.start >= o.from && c.start < o.to);
  const steps = X.flows.find((/** @type {any} */ f) => f.id === o.id)?.steps ?? [];
  console.log(`\n${o.id} (${o.label}): ${r(o.from)} to ${r(o.to)} s on the clock, ${r(o.to - o.from)} s long`);
  chapters.forEach((/** @type {any} */ c, /** @type {number} */ k) => console.log(`  ${r(c.start - o.from).padStart(6)} s  step ${k + 1}: ${(steps[k] ?? []).join(', ')}`));
}
