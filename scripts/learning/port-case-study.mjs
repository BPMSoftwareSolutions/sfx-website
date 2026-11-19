// @ts-check
/**
 * Port the retail settlement case study from its approved design (designs/sidefx-learning-studio-enterprise-v04) into
 * the Learning Studio's declared content, by reading the design's own sources and writing nothing the design does not say:
 *
 *   node scripts/learning/port-case-study.mjs
 *
 *   data/case-study.json (title, lede, note, people, invariants, providers, question)
 *   + LEARNING-ARCHITECTURE.md "### A target-neutral topology for teaching" (the topology figure's text)
 *   + specs/retail-settlement.feature (its scenarios: tag, title, steps; and the file's text for Reveal code)
 *   + data/diagram-placements.json (case:people, case:follow, case:scenarios)
 *                                                  -> src/content/workbench-learning-case-study.json, the case declared once;
 *                                                     each person's id is the slug of its role, which the people diagram's
 *                                                     flows name; an invariant's worked labs are left empty until the labs
 *                                                     are ported
 *   data/diagrams/case-*.json                      -> src/content/workbench-learning-diagrams/<id>.json, each placed by
 *                                                     reference from the case study (diagrams.people, .follow, .scenarios)
 *   data/source-languages.json (gherkin)           -> src/policy/learning-source.json (the profile the feature file is drawn in;
 *                                                     XML, SQL and HCL come with the worked labs)
 *   both registered in contracts/manifest.json.
 *
 * Idempotent: run again and the same bytes are written. After a run: node scripts/contracts/generate.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DESIGN = path.join(ROOT, 'designs/sidefx-learning-studio-enterprise-v04');
const CONTENT = path.join(ROOT, 'src/content/workbench-learning-case-study.json');
const DIAGRAMS = path.join(ROOT, 'src/content/workbench-learning-diagrams');
const MANIFEST = path.join(ROOT, 'contracts/manifest.json');
const SOURCE_POLICY = path.join(ROOT, 'src/policy/learning-source.json');
/** The languages of data/source-languages.json this part of the port declares. */
const LANGUAGES = ['gherkin'];

/** @param {string} file */
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
/** @param {string} file @param {unknown} value */
const write = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
/** A role's slug: the id the people diagram's flows name. @param {string} role */
const slug = (role) => role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const study = read(path.join(DESIGN, 'data/case-study.json'));
const placements = new Map(read(path.join(DESIGN, 'data/diagram-placements.json')).sections.map((/** @type {any} */ s) => [s.section, s]));

/* ------------------------------------------------------------------ the topology and the feature file */

const architecture = fs.readFileSync(path.join(DESIGN, 'LEARNING-ARCHITECTURE.md'), 'utf8');
const topology = architecture.split('### A target-neutral topology for teaching')[1].split('```text')[1].split('```')[0]
  .split('\nPlatform realization choices')[0].replace(/^\n+|\s+$/g, '');

const feature = fs.readFileSync(path.join(DESIGN, 'specs/retail-settlement.feature'), 'utf8').replace(/\n$/, '');
const scenarios = [...feature.matchAll(/^\s*@scenario:([a-z-]+)\s*\n\s*Scenario: (.+)\n((?:\s*(?:Given|When|Then|And|But) .+\n?)+)/gm)]
  .map(([, tag, title, steps]) => ({
    tag,
    title,
    steps: steps.trim().split('\n').map((s) => s.trim()).map((s) => ({ keyword: s.split(' ')[0], text: s.slice(s.indexOf(' ') + 1) })),
  }));

/* ------------------------------------------------------------------ the case study */

const placed = (/** @type {string} */ section) => {
  const p = placements.get(section);
  if (!p?.diagram) throw new Error(`${section} places no diagram in data/diagram-placements.json`);
  return p.diagram;
};
const diagrams = { people: placed('case:people'), follow: placed('case:follow'), scenarios: placed('case:scenarios') };

write(CONTENT, {
  $schema: '../../contracts/editor/content/workbench-learning-case-study.schema.json',
  id: 'retail-settlement',
  title: study.title,
  lede: study.lede,
  note: study.note,
  question: study.question,
  people: study.people.map((/** @type {any} */ p) => ({ id: slug(p.role), role: p.role, need: p.need })),
  // The worked labs come with the labs (a later part of the port): each invariant declares none yet.
  invariants: study.invariants.map((/** @type {any} */ v) => ({ id: v.id, title: v.title, rule: v.rule, question: v.question, briefs: v.briefs, labs: [] })),
  follow: { unit: 'topology', topology },
  providers: study.providers,
  scenarios,
  feature: { file: 'retail-settlement.feature', text: feature },
  diagrams,
});

/* ------------------------------------------------------------------ the three case diagrams */

const manifest = read(MANIFEST);
const registered = new Set(manifest.sources.map((/** @type {any} */ f) => f.file));
const added = [];
for (const id of Object.values(diagrams)) {
  const text = fs.readFileSync(path.join(DESIGN, `data/diagrams/${id}.json`), 'utf8')
    .replace(/^(\s*)"\$schema": "[^"]*",$/m, '$1"$schema": "../../../contracts/editor/content/workbench-learning-diagram.schema.json",')
    .replace(/^(\s*)"derivedFrom": \{[^\n]*"units": (\[[^\]]*\])[^\n]*\},$/m, '$1"derivedFrom": { "units": $2 },');
  if (!text.includes('"derivedFrom": { "units": [')) throw new Error(`${id}: derivedFrom was not rewritten`);
  fs.writeFileSync(path.join(DIAGRAMS, `${id}.json`), text);
  const file = `src/content/workbench-learning-diagrams/${id}.json`;
  if (!registered.has(file)) added.push({
    schema: 'https://www.sidefx.io/contracts/content/workbench-learning-diagram/v3.json',
    file,
    description: `A teaching diagram of the Learning Studio's case study (src/policy/learning-diagram.js loads every file of src/content/workbench-learning-diagrams; designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): ${id}, laid out and linted at startup and drawn by src/lib/learning-diagram.js.`,
  });
}
if (!registered.has('src/content/workbench-learning-case-study.json')) {
  const at = manifest.sources.findIndex((/** @type {any} */ f) => f.file === 'src/content/workbench-learning-references.json');
  manifest.sources.splice(at + 1, 0, {
    schema: 'https://www.sidefx.io/contracts/content/workbench-learning-case-study/v1.json',
    file: 'src/content/workbench-learning-case-study.json',
    description: 'The shared retail settlement case study of the Learning Studio (src/content/workbench.js learningCaseStudy; designs/sidefx-learning-studio-enterprise-v04, data/case-study.json, specs/retail-settlement.feature): who depends on it, the eight invariants with the briefs that investigate each, the target-neutral topology, the candidate providers with their modules, six scenarios and the feature file’s text, declared once. The page draws it as declared; the loader checks every brief, module, lab and diagram it names exists.',
  });
}
if (added.length) {
  const at = manifest.sources.reduce((/** @type {number} */ n, /** @type {any} */ f, /** @type {number} */ i) => (f.file?.startsWith('src/content/workbench-learning-diagrams/') ? i : n), -1);
  manifest.sources.splice(at + 1, 0, ...added);
}
write(MANIFEST, manifest);

/* ------------------------------------------------------------------ the Gherkin profile */

/** One rule per line, as the policy file keeps its grammars. @param {any} profile */
function profileText(profile) {
  const g = profile.grammar;
  const rules = g.rules.map((/** @type {any} */ r) => `          { "role": ${JSON.stringify(r.role)}, "pattern": ${JSON.stringify(r.pattern)} }`).join(',\n');
  return `{
      "kind": ${JSON.stringify(profile.kind)},
      "extensions": ${JSON.stringify(profile.extensions).replace(/","/g, '", "')},
      "fences": ${JSON.stringify(profile.fences).replace(/","/g, '", "')},
      "tabWidth": ${profile.tabWidth},
      "grammar": {
        "rules": [
${rules}
        ]
      }
    }`;
}
const proposed = read(path.join(DESIGN, 'data/source-languages.json')).languages;
let policy = fs.readFileSync(SOURCE_POLICY, 'utf8');
for (const id of LANGUAGES) {
  if (Object.hasOwn(JSON.parse(policy).languages, id)) continue;
  policy = policy.replace('    "markdown": {', `    ${JSON.stringify(id)}: ${profileText(proposed[id])},\n    "markdown": {`);
}
JSON.parse(policy);
fs.writeFileSync(SOURCE_POLICY, policy);

console.log(`Ported the case study (${study.people.length} people, ${study.invariants.length} invariants, ${study.providers.length} providers, ${scenarios.length} scenarios), ${Object.keys(diagrams).length} diagrams (${added.length} newly registered), ${LANGUAGES.join(', ')}.`);
