// @ts-check
/**
 * Port the five worked labs from their approved design (designs/sidefx-learning-studio-enterprise-v04) into the Learning
 * Studio's declared content, by reading the design's own sources and writing nothing the design does not say:
 *
 *   node scripts/learning/port-labs.mjs
 *
 *   data/labs/*.json                              -> src/content/workbench-learning-labs/<id>.json, one file a lab, its
 *                                                     words and code as the design has them (a repository excerpt names its
 *                                                     lines and is never copied); only the design's source-document pointer
 *                                                     is left behind, the lab's diagram is named from its placement and its
 *                                                     maturity is the Authored lesson the design draws
 *   data/diagram-placements.json (lab:<id>)       -> each lab's `diagram`, which must stand open in Explore
 *   data/diagrams/<those diagrams>.json           -> src/content/workbench-learning-diagrams/<id>.json, each drawing the
 *                                                     lab's own code ids as its units (derivedFrom.units), registered in
 *                                                     contracts/manifest.json
 *   data/source-languages.json (xml, sql, hcl)    -> src/policy/learning-source.json (bash and text draw as plain)
 *   data/copy.json (lab, maturity, noRun, evidence, catalog, course, diagram, reference, nav, kickers)
 *                                                  -> src/content/workbench-learning.json: the worked labs' words under `worked`
 *                                                     (the modernization lab's `lab` words are untouched), and the lab entries
 *                                                     of the palette, the kickers, the catalog, the course page, the diagram
 *                                                     figure and the reference reader; the one adaptation is "in this preview"
 *                                                     left out of the assessment note (the Studio records nothing anywhere)
 *   data/courses.json                             -> checked: each lab is listed by its owning course and by every course
 *                                                     in its alsoIn (the catalog's labs and sharedLabs are
 *                                                     port-enterprise-courses.mjs's; the case study's invariants are
 *                                                     port-case-study.mjs's)
 *
 * Idempotent: run again and the same bytes are written. After a run: node scripts/contracts/generate.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { declareLanguages } from './declare-languages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DESIGN = path.join(ROOT, 'designs/sidefx-learning-studio-enterprise-v04');
const LABS = path.join(ROOT, 'src/content/workbench-learning-labs');
const DIAGRAMS = path.join(ROOT, 'src/content/workbench-learning-diagrams');
const MANIFEST = path.join(ROOT, 'contracts/manifest.json');
const COPY = path.join(ROOT, 'src/content/workbench-learning.json');
/** The languages of data/source-languages.json this part of the port declares. */
const LANGUAGES = ['xml', 'sql', 'hcl'];

/** @param {string} file */
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
/** @param {string} file @param {unknown} value */
const write = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

const overlay = read(path.join(DESIGN, 'data/courses.json'));
const placements = new Map(read(path.join(DESIGN, 'data/diagram-placements.json')).sections.map((/** @type {any} */ s) => [s.section, s]));
const draft = fs.readdirSync(path.join(DESIGN, 'data/labs')).filter((f) => f.endsWith('.json')).sort()
  .map((f) => read(path.join(DESIGN, 'data/labs', f)));
draft.sort((/** @type {any} */ a, /** @type {any} */ b) => a.number.localeCompare(b.number));

fs.mkdirSync(LABS, { recursive: true });
/** @type {{id: string, diagram: string, units: string[]}[]} */
const placed = [];
for (const lab of draft) {
  // The lab is listed by its owner and by every course that lists it by reference.
  if (!overlay.courses[lab.course].labs.includes(lab.id)) throw new Error(`${lab.id} is not listed by its course ${lab.course} (data/courses.json)`);
  for (const c of lab.alsoIn ?? []) if (!overlay.courses[c].sharedLabs.includes(lab.id)) throw new Error(`${lab.id} is not listed by reference by ${c} (data/courses.json)`);
  const placement = placements.get(`lab:${lab.id}`);
  if (!placement) throw new Error(`lab:${lab.id} has no placement in data/diagram-placements.json`);
  if (placement.diagram && placement.open !== true) throw new Error(`lab:${lab.id} places ${placement.diagram} closed; a lab's diagram stands open in Explore`);
  const { $schema: _draftSchema, sourceDocument: _sourceDocument, ...rest } = lab;
  const { id, number, course, alsoIn, title, lede, level, mechanisms, competencies, relatedBriefs, status, story, explore, predict, compare, explain, check, basis, code } = rest;
  write(path.join(LABS, `${lab.id}.json`), {
    $schema: '../../../contracts/editor/content/workbench-learning-lab.schema.json',
    id, number, course, ...(alsoIn ? { alsoIn } : {}), title, lede, level, mechanisms, competencies, relatedBriefs, status,
    // The design draws every worked lab at Authored lesson (screen-facts lab-check-honest); a higher level needs recorded evidence.
    maturity: 'authored', story,
    ...(placement.diagram ? { diagram: placement.diagram } : {}),
    explore, predict, compare, explain, check, basis, code,
  });
  if (placement.diagram) {
    const spec = read(path.join(DESIGN, `data/diagrams/${placement.diagram}.json`));
    // The diagram draws the lab's own code ids: the path figure it was derived from, or the figures it orchestrates.
    const units = spec.derivedFrom.units ?? [spec.derivedFrom.code];
    for (const u of units) if (!Object.hasOwn(code, u)) throw new Error(`${placement.diagram} draws ${u}, which ${lab.id} declares no code for`);
    placed.push({ id: lab.id, diagram: placement.diagram, units });
  }
}

/* ------------------------------------------------------------------ the lab diagrams */

const manifest = read(MANIFEST);
const registered = new Set(manifest.sources.map((/** @type {any} */ f) => f.file));
/** @type {any[]} */
const added = [];
for (const { diagram, units } of placed) {
  const text = fs.readFileSync(path.join(DESIGN, `data/diagrams/${diagram}.json`), 'utf8')
    .replace(/^(\s*)"\$schema": "[^"]*",$/m, '$1"$schema": "../../../contracts/editor/content/workbench-learning-diagram.schema.json",')
    .replace(/^(\s*)"derivedFrom": \{[^}]*\},$/m,`$1"derivedFrom": { "units": ${JSON.stringify(units).replace(/","/g, '", "')} },`);
  if (!text.includes('"derivedFrom": { "units": [')) throw new Error(`${diagram}: derivedFrom was not rewritten`);
  fs.writeFileSync(path.join(DIAGRAMS, `${diagram}.json`), text);
  const file = `src/content/workbench-learning-diagrams/${diagram}.json`;
  if (!registered.has(file)) added.push({
    schema: 'https://www.sidefx.io/contracts/content/workbench-learning-diagram/v3.json',
    file,
    description: `A teaching diagram of the Learning Studio's worked labs (src/policy/learning-diagram.js loads every file of src/content/workbench-learning-diagrams; designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): ${diagram}, laid out and linted at startup and drawn by src/lib/learning-diagram.js.`,
  });
}
if (added.length) {
  const at = manifest.sources.reduce((/** @type {number} */ n, /** @type {any} */ f, /** @type {number} */ i) => (f.file?.startsWith('src/content/workbench-learning-diagrams/') ? i : n), -1);
  manifest.sources.splice(at + 1, 0, ...added);
}

/* ------------------------------------------------------------------ the labs' own registration */

const labFiles = draft.map((/** @type {any} */ l) => `src/content/workbench-learning-labs/${l.id}.json`).filter((f) => !registered.has(f));
if (labFiles.length) {
  const at = manifest.sources.findIndex((/** @type {any} */ f) => f.file === 'src/content/workbench-learning-case-study.json');
  manifest.sources.splice(at + 1, 0, ...labFiles.map((file) => ({
    schema: 'https://www.sidefx.io/contracts/content/workbench-learning-lab/v3.json',
    file,
    description: `A worked lab of the Learning Studio's enterprise courses (src/content/workbench.js learningLabs; designs/sidefx-learning-studio-enterprise-v04, data/labs): ${path.basename(file, '.json')}, a lesson of its owning course in the five activities. Repository excerpts name their lines and are read where the Spring course retains them; the loader checks the course, briefs, references, code, excerpts and diagram it names.`,
  })));
}
write(MANIFEST, manifest);

/* ------------------------------------------------------------------ the words */

const words = read(path.join(DESIGN, 'data/copy.json'));
const copy = read(COPY);
// lineCount and noGrammar are words nothing draws: every language a lab's example names is declared.
const { lineCount: _lineCount, noGrammar: _noGrammar, ...labWords } = words.lab;
copy.pages['learning-worked-lab'] = {
  title: 'Worked lab',
  description: 'Work through one lab: open the evidence, predict what happens, compare two designs, explain it in your own words and see what to hand in.',
};
copy.nav.lab = words.nav.lab;
copy.kickers.lab = words.kickers.lab;
const { labsOne, labsMany, labsShared, openLab, coursesNote } = words.catalog;
Object.assign(copy.catalog, { coursesNote, labsOne, labsMany, labsShared, openLab });
const { labsText, sharedFrom, startLab, workedIn } = words.course;
Object.assign(copy.course, { labsText, sharedFrom, startLab, workedIn });
copy.diagram.sketch = words.diagram.sketch;
copy.reference.backLab = words.reference.backLab;
// The name of each language a lab's code is drawn in (the design's renderer keeps these in its LANGUAGE_NAMES): beside the reader's.
Object.assign(copy.reader.languages, { xml: 'XML', sql: 'SQL', hcl: 'HCL', bash: 'Shell', text: 'Text' });
// A kind that is the result of a run says so until one is recorded (the design's fixture and cloud kinds).
for (const kind of ['local-fixture-result', 'cloud-integration-result']) copy.evidence[kind].result = true;
const { brief: _brief, briefTitle: _briefTitle, ...maturity } = words.maturity;
copy.worked = {
  ...labWords,
  assessmentNote: labWords.assessmentNote.replace(' in this preview', ''),
  // What Reveal code is for in Explain, said for a reader of the page by its headings (the design's renderer spells it in code).
  explainContext: 'your explanation',
  noRun: words.noRun,
  noRunHint: words.noRunHint,
  maturity,
};
write(COPY, copy);

const declared = declareLanguages(LANGUAGES);
console.log(`Ported ${draft.length} labs, ${placed.length} diagrams (${added.length} newly registered), ${declared.length ? declared.join(', ') : 'no new language'}.`);
