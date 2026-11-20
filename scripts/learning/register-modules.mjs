// Registers every module, diagram and scene file of the Learning Studio with its contract, so adding one is data: a file and this command.
//
//   node scripts/learning/register-modules.mjs          add a contracts/manifest.json source for each such file that has none
//   node scripts/learning/register-modules.mjs --check  list the files that have none, and exit 1 if there are any
//
// A module (src/content/workbench-learning-modules/<course>-<module>.json), a teaching diagram (src/content/workbench-learning-diagrams/
// <id>.json) and its scene (src/content/workbench-learning-scenes/<id>.json) are content, so each is a "sources" entry of the manifest
// under its folder's contract (AGENTS.md rule 3), placed after the last entry of its folder. Run node scripts/contracts/generate.mjs after it.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const idOf = (/** @type {string} */ contract) => JSON.parse(readFileSync(join(root, contract), 'utf8')).$id;
/** Each folder: its contract, the entry its files are placed after when it has none yet, and each entry's description. */
const FOLDERS = [
  {
    folder: 'src/content/workbench-learning-modules',
    schema: idOf('contracts/content/workbench-learning-module.schema.json'),
    after: 'src/content/workbench-learning-labs/',
    describe: (/** @type {string} */ name) => `A module of the Learning Studio taught to the authoring standard (src/content/workbench.js learningModules; designs/learning-studio/AUTHORING.md): ${name}, its sections drawn by kind on the module page and its laboratory. The loader checks the course, module, units, diagrams, references, boundaries, proof obligations, conditions and stage order it names.`,
  },
  {
    folder: 'src/content/workbench-learning-diagrams',
    schema: idOf('contracts/content/workbench-learning-diagram.schema.json'),
    after: 'src/content/workbench-learning-diagrams/',
    describe: (/** @type {string} */ name) => `A teaching diagram of the Learning Studio (src/policy/learning-diagram.js loads every file of src/content/workbench-learning-diagrams; designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): ${name}, laid out and linted at startup and drawn by src/lib/learning-diagram.js.`,
  },
  {
    folder: 'src/content/workbench-learning-scenes',
    schema: idOf('contracts/content/workbench-learning-scene.schema.json'),
    after: 'src/content/workbench-learning-scenes/',
    describe: (/** @type {string} */ name) => `The scene of the teaching diagram ${name}: the entity type of each of its nodes, held at load by src/policy/learning-spatial.js.`,
  },
];

const manifestFile = join(root, 'contracts/manifest.json');
let text = readFileSync(manifestFile, 'utf8');
const registered = new Set(JSON.parse(text).sources.map((/** @type {any} */ s) => s.file));
const missing = FOLDERS.map((F) => ({ ...F, files: readdirSync(join(root, F.folder)).filter((f) => f.endsWith('.json')).sort().map((f) => `${F.folder}/${f}`).filter((f) => !registered.has(f)) }));
if (process.argv.includes('--check')) {
  for (const F of missing) for (const f of F.files) console.log(`not registered: ${f}`);
  process.exit(missing.some((F) => F.files.length) ? 1 : 0);
}
if (!missing.some((F) => F.files.length)) { console.log('every module, diagram and scene is registered'); process.exit(0); }
for (const F of missing) {
  if (!F.files.length) continue;
  const entry = (/** @type {string} */ file) => `    {\n      "schema": "${F.schema}",\n      "file": "${file}",\n      "description": ${JSON.stringify(F.describe(file.slice(F.folder.length + 1, -'.json'.length)))}\n    },\n`;
  // After the last entry of the folder (or of the folder it follows when it has none yet), in the manifest's own layout.
  const lines = text.split('\n');
  const last = [...lines.keys()].filter((i) => lines[i].includes(`"file": "${F.folder}/`) || lines[i].includes(`"file": "${F.after}`)).pop();
  if (last === undefined) throw new Error(`no anchor in the manifest for ${F.folder}`);
  let end = last;
  while (!/^ {4}\},?$/.test(lines[end])) end++;
  // The array's last entry has no comma after it: it takes one, and the last new entry goes without.
  const closes = lines[end] === '    }';
  if (closes) lines[end] = '    },';
  const block = F.files.map(entry).join('');
  const at = lines.slice(0, end + 1).join('\n').length + 1;
  const whole = lines.join('\n');
  text = whole.slice(0, at) + (closes ? block.replace(/},\n$/, '}\n') : block) + whole.slice(at);
  for (const f of F.files) console.log(`registered: ${f}`);
}
JSON.parse(text);
writeFileSync(manifestFile, text);
