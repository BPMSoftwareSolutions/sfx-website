// @ts-check
/**
 * Writes a .feature file canonically: parsed by circuit maintenance's featureOfGherkin, then written back as gherkinOf writes its spec
 * (tables aligned, clauses in Given, When, Then order), refused when it isn't Gherkin or the writing isn't stable. The experience contract
 * (scripts/experience.mjs) reads only canonical features, so a feature written by hand is put through this first.
 *
 *   node designs/sidefx-deterministic-scenario-resolution/scripts/canonical-feature.mjs <file.feature> [<out.feature>]   in place without <out>
 */
import fs from 'node:fs';
import { featureOfGherkin, gherkinOf } from '../../circuit-maintenance/js/feature.js';

const [from, to = from] = process.argv.slice(2);
if (!from) throw new Error('usage: node designs/sidefx-deterministic-scenario-resolution/scripts/canonical-feature.mjs <file.feature> [<out.feature>]');
const p = featureOfGherkin(fs.readFileSync(from, 'utf8'));
if (!p.spec) { console.error(p); process.exit(1); }
const text = gherkinOf(p.spec);
if (gherkinOf(featureOfGherkin(text).spec) !== text) { console.error(`${from}: its canonical writing isn't stable`); process.exit(1); }
fs.writeFileSync(to, text);
console.log(`${p.spec.id}: ${p.spec.scenarios.length} scenarios, ${p.spec.providers.length} providers`);
