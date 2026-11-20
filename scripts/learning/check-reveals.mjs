// Checks the Reveal flow beside every Reveal code of the Learning Studio before the app loads it.
//
//   node scripts/learning/check-reveals.mjs                    the lesson, the investigations of its file, and every worked lab
//   node scripts/learning/check-reveals.mjs lesson [--format]  the lesson and the investigations of its file (the catalog)
//   node scripts/learning/check-reveals.mjs lab <id> [--format] one worked lab, e.g. apigee-oauth-trust-boundary
//
// A Reveal code's Reveal flow is the pairing its data declares beside it (contracts/content/workbench-learning-catalog and -lab,
// $defs/revealFlow): the flow of its page's diagram that the revealed code takes, and the edges of that flow the code carries out, which
// its figure marks. The lesson's and the investigations' Reveal flows open the lesson's reveals diagram; a worked lab's open its own.
// This checks the file against its contract, each diagram it opens against the diagram contract, the lint and its scene
// (check-module.mjs), and then every pairing (src/lib/learning-reveals.js): a flow of that diagram, marking only edges that flow
// takes, and no two the same on one page. It prints every page's Reveal flows (the flow, the marked edges, the code beside it) and each
// problem, and exits 1 when there is one. --format rewrites the diagrams it reads in the house's compact style. Reads files only.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { lessonSites, labSites, checkPairings } from '../../src/lib/learning-reveals.js';
import { checkDiagram, formatFiles } from './check-module.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (/** @type {string} */ p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const LABS = 'src/content/workbench-learning-labs';

const ajv = new Ajv({ allErrors: true, strict: false });
for (const dir of ['contracts/generated', 'contracts/content']) {
  for (const f of readdirSync(join(root, dir)).filter((x) => x.endsWith('.json'))) {
    const s = json(`${dir}/${f}`);
    if (s.$id && !ajv.getSchema(s.$id)) ajv.addSchema(s);
  }
}
const validator = (/** @type {string} */ p) => /** @type {import('ajv').ValidateFunction} */ (ajv.getSchema(json(p).$id));

const args = process.argv.slice(2);
const format = args.includes('--format');
const words = args.filter((a) => !a.startsWith('--'));
/** @type {string[]} */
const problems = [];
const say = (/** @type {string} */ m) => problems.push(m);

/** @type {import('../../src/lib/learning-reveals.js').Site[]} */
const sites = [];
if (!words.length || words[0] === 'lesson') {
  const file = 'src/content/workbench-learning-catalog.json';
  const catalog = json(file);
  const valid = validator('contracts/content/workbench-learning-catalog.schema.json');
  if (!valid(catalog)) say(`${file}: ${ajv.errorsText(valid.errors, { separator: '\n  ' })}`);
  const course = catalog.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson');
  sites.push(...lessonSites(course.lesson, course.analyses ?? []));
}
const labIds = !words.length ? readdirSync(join(root, LABS)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : words[0] === 'lab' ? words.slice(1) : [];
if (words.length && words[0] !== 'lesson' && words[0] !== 'lab') { console.error('usage: check-reveals.mjs [lesson | lab <id>] [--format]'); process.exit(2); }
for (const id of labIds) {
  const file = `${LABS}/${id}.json`;
  const lab = json(file);
  const valid = validator('contracts/content/workbench-learning-lab.schema.json');
  if (!valid(lab)) say(`${file}: ${ajv.errorsText(valid.errors, { separator: '\n  ' })}`);
  sites.push(...labSites(lab));
}

// Each diagram the Reveal flows open: checked as a module's are, and read for its flows.
/** @type {Map<string, any>} */
const specs = new Map();
for (const id of new Set(sites.map((s) => s.diagram))) {
  if (!id) continue;
  const spec = checkDiagram(id, say, true);
  if (spec) specs.set(id, spec);
  if (format && spec) formatFiles(id);
}
const flowsOf = (/** @type {string} */ id) => {
  const spec = specs.get(id);
  return spec ? new Map((spec.flows ?? []).map((/** @type {any} */ f) => [f.id, new Set(f.edges)])) : undefined;
};
problems.push(...checkPairings(sites, flowsOf));

let page = '';
for (const s of sites) {
  if (s.page !== page) { page = s.page; console.log(`\n${page} (${s.diagram})`); }
  console.log(`  ${s.at.padEnd(30)} ${s.pairing ? `${s.pairing.flow.padEnd(28)} marks ${s.pairing.focus.join(' ').padEnd(30)}` : '(no Reveal flow)'.padEnd(66)} code ${s.code.join(' ')}`);
}
console.log('');
for (const p of problems) console.log(`problem: ${p}`);
if (!problems.length) console.log(`ok: ${sites.length} Reveal flows on ${new Set(sites.map((s) => s.page)).size} pages`);
process.exit(problems.length ? 1 : 0);
