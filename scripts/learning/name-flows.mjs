// Names every module's scenario flows as its scenario lessons, in both of the module's views, so a scenario keeps one identity across
// its contract view and its responsibility view (designs/learning-studio/AUTHORING.md §5; designs/sidefx-learning-studio-event-reliability-v06
// screen fact flows-across-views: "the same scenario flows, by the same names, in the same order").
//
//   node scripts/learning/name-flows.mjs           rename each flow whose unit one scenario lesson teaches to "<lesson id> <lesson title>"
//   node scripts/learning/name-flows.mjs --check   list each flow named otherwise, and exit 1 if there is one
//
// The lesson's title is the one source of the name: change a scenario lesson's title, then run this. A unit taught as two scenarios
// (01.4A and 01.4B) is named by its scenario's own flows in the contract view; the responsibility view draws the unit once and keeps
// its own name. A name longer than a flow label may be (the diagram contract's 60 characters) is reported, not cut: shorten the
// lesson's title. The diagrams are written in the house's compact style (scripts/learning/check-module.mjs formatCompact). The server
// refuses a module whose flows are named otherwise at startup (src/lib/learning-modules.js).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatCompact } from './check-module.mjs';
import { scenarioFlowNames } from '../../src/lib/learning-modules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODULES = 'src/content/workbench-learning-modules';
const DIAGRAMS = 'src/content/workbench-learning-diagrams';
const json = (/** @type {string} */ p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const max = json('contracts/content/workbench-learning-diagram.schema.json').properties.flows.items.properties.label.maxLength;
const check = process.argv.includes('--check');

/** @type {string[]} */
const problems = [];
/** @type {Map<string, any>} the diagrams touched, by id */
const touched = new Map();
for (const file of readdirSync(join(root, MODULES)).filter((f) => f.endsWith('.json')).sort()) {
  const module = json(`${MODULES}/${file}`);
  for (const { diagram, flow, name } of scenarioFlowNames(module, (id) => touched.get(id) ?? json(`${DIAGRAMS}/${id}.json`))) {
    if (name.length > max) { problems.push(`${file}: "${name}" is longer than a flow label may be (${max}); shorten the scenario lesson's title`); continue; }
    if (check) { problems.push(`${DIAGRAMS}/${diagram.id}.json: flow ${flow.id} is "${flow.label}", its scenario lesson is "${name}"`); continue; }
    flow.label = name;
    touched.set(diagram.id, diagram);
  }
}
for (const [id, diagram] of touched) {
  writeFileSync(join(root, `${DIAGRAMS}/${id}.json`), formatCompact(diagram));
  console.log(`named: ${DIAGRAMS}/${id}.json`);
}
for (const p of problems) console.log(p);
process.exit(problems.length ? 1 : 0);
