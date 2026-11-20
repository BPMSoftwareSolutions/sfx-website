// Checks a Learning Studio module taught to the authoring standard, and the diagrams it places, before the app loads them.
//
//   node scripts/learning/check-module.mjs <course>-<module> [--format]     one module, e.g. enterprise-integration-security-i02
//   node scripts/learning/check-module.mjs --all [--format]                  every module under src/content/workbench-learning-modules/
//   node scripts/learning/check-module.mjs --diagrams [--format]             every diagram: its contract, its meanings, its lint
//
// A module (contracts/content/workbench-learning-module.schema.json) is checked against its contract, then against what it names, by the
// same check the server runs at startup (src/lib/learning-modules.js):
// its course and module in the catalog; every unit of the module taught by a scenario lesson, and no other; every scenario lesson
// taking the studio's stages (content/workbench-learning standard.sequence) once each, in order; one boundaries, lessons, scenario,
// laboratory and proof section; every proof obligation, condition, boundary, disposition, reference and section it names; the
// contract view whose nodes are the boundaries and whose flows are the scenario lessons; the responsibility view's mapping onto it.
// Each diagram it places is checked against the diagram contract (every edge and group saying what it means), the steps of its flows,
// the diagram lint and its scene. --format rewrites the module's diagrams and scenes in the house's compact style (one object a line).
// Prints each problem and exits 1 when there is one; prints "ok" and the module's counts otherwise. Reads files only.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { lintDiagram } from '../../src/lib/learning-diagram.js';
import { moduleProblems, sectionOf } from '../../src/lib/learning-modules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (/** @type {string} */ p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const withoutSchema = (/** @type {any} */ d) => (({ $schema: _s, ...rest }) => rest)(d);
const MODULES = 'src/content/workbench-learning-modules';
const DIAGRAMS = 'src/content/workbench-learning-diagrams';
const SCENES = 'src/content/workbench-learning-scenes';

const ajv = new Ajv({ allErrors: true, strict: false });
for (const f of readdirSync(join(root, 'contracts/generated')).filter((x) => x.endsWith('.json'))) {
  const s = json(`contracts/generated/${f}`);
  if (s.$id && !ajv.getSchema(s.$id)) ajv.addSchema(s);
}
const compile = (/** @type {string} */ p) => ajv.compile(json(p));
const moduleContract = compile('contracts/content/workbench-learning-module.schema.json');
const diagramContract = compile('contracts/content/workbench-learning-diagram.schema.json');
const sceneContract = compile('contracts/content/workbench-learning-scene.schema.json');
const kit = { theme: withoutSchema(json('src/policy/learning-diagram-theme.json')), metrics: withoutSchema(json('src/policy/learning-diagram-metrics.json')) };
const catalog = json('src/content/workbench-learning-catalog.json');
const copy = json('src/content/workbench-learning.json');
const references = new Set(json('src/content/workbench-learning-references.json').references.map((/** @type {any} */ r) => r.id));
const stages = copy.standard.sequence.map((/** @type {any} */ s) => s.id);
const labIds = new Set(readdirSync(join(root, 'src/content/workbench-learning-labs')).map((f) => f.replace(/\.json$/, '')));

/** A value in the house's compact style: one line. @param {unknown} v @returns {string} */
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : JSON.stringify(v));
/** A diagram or a scene in the house's compact style: a member a line, an array of objects an object a line. @param {Record<string, unknown>} d */
export const formatCompact = (d) => `{\n${Object.entries(d).map(([k, v]) => (Array.isArray(v) && v.length && typeof v[0] === 'object'
  ? `  ${JSON.stringify(k)}: [\n${v.map((x) => `    ${inline(x)}`).join(',\n')}\n  ]`
  : v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).some((x) => x && typeof x === 'object')
    ? `  ${JSON.stringify(k)}: {\n${Object.entries(v).map(([kk, x]) => `    ${JSON.stringify(kk)}: ${inline(x)}`).join(',\n')}\n  }`
    : `  ${JSON.stringify(k)}: ${inline(v)}`)).join(',\n')}\n}\n`;

/** The diagram as the lint reads it: no extension members are left on a contract-valid file, so it is the file. */
/** Every problem of one diagram, and its spec. @param {string} id @param {(m: string) => void} say @param {boolean} needScene */
export function checkDiagram(id, say, needScene) {
  const file = `${DIAGRAMS}/${id}.json`;
  if (!existsSync(join(root, file))) { say(`${file} does not exist`); return null; }
  const spec = json(file);
  if (!diagramContract(spec)) say(`${file}: ${ajv.errorsText(diagramContract.errors)}`);
  for (const f of spec.flows ?? []) if (f.steps && f.steps.flat().join() !== f.edges.join()) say(`${file}: flow ${f.id}'s steps are not its edges in order`);
  try { for (const issue of lintDiagram(withoutSchema(spec), kit)) say(`${file}: ${issue}`); } catch (e) { say(`${file}: the lint failed: ${/** @type {Error} */ (e).message}`); }
  const sceneFile = `${SCENES}/${id}.json`;
  if (existsSync(join(root, sceneFile))) {
    const scene = json(sceneFile);
    if (!sceneContract(scene)) say(`${sceneFile}: ${ajv.errorsText(sceneContract.errors)}`);
    for (const n of spec.nodes) if (!scene.objects?.[n.id]) say(`${sceneFile}: node ${n.id} has no entity type`);
  } else if (needScene) say(`${sceneFile} does not exist: every diagram has a Spatial view, so every node needs its entity type`);
  return spec;
}

/** Every problem of one module: its file and contract here, everything it names in src/lib/learning-modules.js. @param {string} name @param {boolean} format */
function checkModule(name, format) {
  /** @type {string[]} */ const problems = [];
  const say = (/** @type {string} */ m) => problems.push(m);
  const file = `${MODULES}/${name}.json`;
  if (!existsSync(join(root, file))) return [`${file} does not exist`];
  const M = json(file);
  if (!moduleContract(M)) return [`${file}: ${ajv.errorsText(moduleContract.errors, { separator: '\n  ' })}`];
  if (`${M.course}-${M.module.toLowerCase()}` !== name) say(`${file} is named for ${name}, but declares ${M.course} ${M.module}`);
  // Each diagram the module places, checked against its contract, the lint and its scene as it is read.
  /** @type {Map<string, any>} */
  const read = new Map();
  const placed = (/** @type {string} */ id) => {
    if (!read.has(id)) read.set(id, checkDiagram(id, say, true) ?? undefined);
    return read.get(id);
  };
  problems.push(...moduleProblems(M, { catalog, stages, references, labIds, diagram: placed }));
  const ids = [sectionOf(M, 'boundaries')?.diagram, sectionOf(M, 'convergence')?.diagram, sectionOf(M, 'views')?.realization.diagram].filter(Boolean);
  if (format) for (const id of ids) formatFiles(/** @type {string} */ (id));
  if (!problems.length) {
    const count = (/** @type {string} */ kind, /** @type {string} */ member) => sectionOf(M, kind)?.[member].length ?? 0;
    console.log(`${name}: ok (${count('lessons', 'lessons')} scenario lessons, ${count('boundaries', 'items')} boundaries, ${count('laboratory', 'conditions')} conditions, ${count('proof', 'obligations')} proof obligations)`);
  }
  return problems;
}

/** A diagram and its scene in the house style. @param {string} id */
export function formatFiles(id) {
  for (const f of [`${DIAGRAMS}/${id}.json`, `${SCENES}/${id}.json`]) if (existsSync(join(root, f))) writeFileSync(join(root, f), formatCompact(json(f)));
}

// Run as a command; imported (scripts/learning/fork-join.mjs takes formatCompact, check-reveals.mjs the diagram check), it checks nothing.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
function main() {
const args = process.argv.slice(2);
const format = args.includes('--format');
const names = args.includes('--all') ? readdirSync(join(root, MODULES)).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')) : args.filter((a) => !a.startsWith('--'));
/** @type {string[]} */ let problems = [];
if (args.includes('--diagrams')) {
  for (const f of readdirSync(join(root, DIAGRAMS)).filter((x) => x.endsWith('.json'))) {
    const id = f.replace(/\.json$/, '');
    /** @type {string[]} */ const say = [];
    checkDiagram(id, (m) => say.push(m), true);
    if (format) formatFiles(id);
    problems.push(...say);
  }
  if (!problems.length) console.log('every diagram: ok');
}
if (!names.length && !args.includes('--diagrams')) { console.error('usage: check-module.mjs <course>-<module> | --all | --diagrams [--format]'); process.exit(2); }
for (const name of names) problems = [...problems, ...checkModule(name, format).map((p) => `${name}: ${p}`)];
for (const p of problems) console.log(`problem: ${p}`);
process.exit(problems.length ? 1 : 0);
}
