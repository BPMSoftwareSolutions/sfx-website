// @ts-check
/**
 * Writes the canonical feature spec of every circuit the catalogue serves (data/circuits) that has none yet, as data/features/<id>.feature,
 * projected from what the circuit and the estate keep of it by circuit maintenance's own reader (scripts/features-read.mjs specOfCircuit),
 * inventing nothing: what neither says stays unsaid, and featureFindingsOf raises it. A spec already kept (one a scene authors from) is left.
 *
 *   node designs/api-catalogue-maintenance/scripts/features-read.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './bundle.mjs';

const { specOfCircuit } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/scripts/features-read.mjs')).href);
const { gherkinOf } = await import(pathToFileURL(path.join(ROOT, 'designs/circuit-maintenance/js/feature.js')).href);
let n = 0;
for (const f of fs.readdirSync(path.join(DESIGN, 'data/circuits')).filter((x) => x.endsWith('.json'))) {
  const c = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/circuits', f), 'utf8')), out = path.join(DESIGN, 'data/features', `${c.id}.feature`);
  if (fs.existsSync(out)) continue;
  fs.writeFileSync(out, gherkinOf(specOfCircuit(c)));
  n += 1;
}
console.log(`${n} specs written to data/features`);
