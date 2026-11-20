// @ts-check
/**
 * The Learning Studio's teaching diagrams (designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): the visual
 * theme (policy/learning-diagram-theme) and the face's recorded metrics (policy/learning-diagram-metrics), each loaded
 * through the contract-validating data loader, and every diagram the studio declares
 * (content/workbench-learning-diagram, src/content/workbench-learning-diagrams/<id>.json). At startup each diagram is
 * laid out and linted by src/lib/learning-diagram.js, and every reference is checked against the catalog: a diagram's
 * units are lessons of the interactive course, briefs of a briefs course, the lab, or a unit the case study declares (a
 * person, the topology, a scenario) or a figure a worked lab declares (its code ids); a flow traces one of them; and a
 * module, the lesson, the lab, a worked lab and the case study place only diagrams that exist, offering flows they have. Any violation stops the
 * server at startup with every one listed, as src/policy/learning-source.js compiles its grammars; nothing is drawn from a diagram that breaks the standard.
 */
import fs from 'node:fs';
import { loadData } from '../lib/data.js';
import { learningCatalog, learningCaseStudy, learningLabs } from '../content/workbench.js';
import { lintDiagram, steps } from '../lib/learning-diagram.js';

/** The folder the declared diagrams live in, under src/content. */
const FOLDER = 'content/workbench-learning-diagrams';

/** @typedef {import('../lib/learning-diagram.js').DiagramKit} DiagramKit */
/**
 * @typedef {{
 *   id: string, title: string, spec: any,
 *   steps: {groups: {label: string, detail: string | null, nodes: string[], caption: string | null}[], flows: {id: string, label: string, steps: {from: string, to: string, label: string | null}[]}[], notes: {node: string, label: string}[]},
 * }} LearningDiagram
 */

/** @param {any} data */
const withoutSchema = (data) => (({ $schema, ...rest }) => rest)(data);

/**
 * The theme and the metrics every diagram draws with. The theme declares every glyph a diagram may name (icons.glyphs, each its
 * shapes and ink), so the renderer holds none and a new glyph is data: the glyph names are generated from them
 * (contracts/generated/learning-diagram-glyphs.json), and both a diagram's icons and the theme's own edge label glyph are held to
 * those names by their contracts.
 * @type {DiagramKit}
 */
export const diagramKit = Object.freeze({
  theme: Object.freeze(withoutSchema(loadData('policy/learning-diagram-theme.json'))),
  metrics: Object.freeze(withoutSchema(loadData('policy/learning-diagram-metrics.json'))),
});

/**
 * Load every declared diagram, lay each out and lint it, and check every reference against the catalog. Throws with
 * every violation listed.
 * @param {any} catalog @param {any} study the case study (content/workbench-learning-case-study) @param {readonly any[]} labs the worked labs (content/workbench-learning-lab) @param {DiagramKit} kit
 * @returns {ReadonlyMap<string, LearningDiagram>} by id, in file order
 */
function loadDiagrams(catalog, study, labs, kit) {
  /** @type {string[]} */
  const problems = [];
  const interactive = catalog.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson');
  const units = new Set(catalog.courses.flatMap((/** @type {any} */ c) => c.modules.flatMap((/** @type {any} */ m) => (c.maturity === 'briefs' ? m.briefs : m.lessons).map((/** @type {any} */ l) => l.id))));
  // The case study's own units: each person, the topology and each scenario.
  const caseUnits = new Set([...study.people.map((/** @type {any} */ p) => p.id), study.follow.unit, ...study.scenarios.map((/** @type {any} */ s) => s.tag)]);
  // A worked lab's own units: the figures it declares code for.
  const labUnits = new Set(labs.flatMap((/** @type {any} */ l) => Object.keys(l.code)));
  /** @type {Map<string, LearningDiagram>} */
  const byId = new Map();
  const files = fs.readdirSync(new URL(`../${FOLDER}/`, import.meta.url)).filter((name) => name.endsWith('.json')).sort();
  for (const file of files) {
    const spec = withoutSchema(loadData(`${FOLDER}/${file}`));
    const at = `src/${FOLDER}/${file}`;
    const before = problems.length;
    if (file !== `${spec.id}.json`) problems.push(`${at}: its id is ${spec.id}, so the file is named ${spec.id}.json`);
    for (const issue of lintDiagram(spec, kit)) problems.push(`${at}: ${issue}`);
    for (const unit of spec.derivedFrom.units) {
      if (unit !== 'lab' && !units.has(unit) && !caseUnits.has(unit) && !labUnits.has(unit)) problems.push(`${at}: it draws unit ${unit}, which no course, the case study or worked lab declares`);
    }
    for (const flow of spec.flows ?? []) {
      if (flow.unit !== undefined && !spec.derivedFrom.units.includes(flow.unit)) problems.push(`${at}: flow ${flow.id} traces ${flow.unit}, which the diagram does not draw`);
    }
    if (problems.length === before) byId.set(spec.id, Object.freeze({ id: spec.id, title: spec.title, spec, steps: steps(spec, kit) }));
  }

  // Every placement names a diagram that exists, and the flows the lesson offers are the diagram's own.
  /** @type {Set<string>} */
  const placed = new Set();
  /** @param {string} where @param {string} id */
  const place = (where, id) => {
    placed.add(id);
    if (!files.includes(`${id}.json`)) problems.push(`${where} places diagram ${id}, which is not declared`);
  };
  for (const c of catalog.courses) for (const m of c.modules) if (m.diagram) place(`module ${m.id}`, m.diagram);
  const lesson = interactive.lesson;
  if (lesson.diagram) {
    place(`lesson ${lesson.id}`, lesson.diagram.id);
    const have = new Set((byId.get(lesson.diagram.id)?.spec.flows ?? []).map((/** @type {any} */ f) => f.id));
    for (const flow of lesson.diagram.flows) if (byId.has(lesson.diagram.id) && !have.has(flow)) problems.push(`lesson ${lesson.id} offers flow ${flow}, which ${lesson.diagram.id} does not have`);
  }
  if (catalog.lab.diagram) place('the lab', catalog.lab.diagram);
  // The case study places three, by reference; each draws the units its section is about.
  for (const [section, id] of Object.entries(study.diagrams)) place(`the case study's ${section}`, /** @type {string} */ (id));
  const draws = (/** @type {string} */ id) => new Set(byId.get(id)?.spec.derivedFrom.units ?? []);
  for (const person of study.people) if (byId.has(study.diagrams.people) && !draws(study.diagrams.people).has(person.id)) problems.push(`the case study's people diagram ${study.diagrams.people} does not draw ${person.id}`);
  if (byId.has(study.diagrams.follow) && !draws(study.diagrams.follow).has(study.follow.unit)) problems.push(`the case study's follow diagram ${study.diagrams.follow} does not draw ${study.follow.unit}`);
  for (const s of study.scenarios) if (byId.has(study.diagrams.scenarios) && !draws(study.diagrams.scenarios).has(s.tag)) problems.push(`the case study's scenarios diagram ${study.diagrams.scenarios} does not draw ${s.tag}`);
  // A worked lab places its own diagram, open in Explore; the diagram draws figures the lab declares.
  for (const lab of labs) {
    if (!lab.diagram) continue;
    place(`lab ${lab.id}`, lab.diagram);
    for (const unit of byId.get(lab.diagram)?.spec.derivedFrom.units ?? []) if (!Object.hasOwn(lab.code, unit)) problems.push(`lab ${lab.id}'s diagram ${lab.diagram} draws ${unit}, which the lab declares no code for`);
  }
  for (const file of files) if (!placed.has(file.slice(0, -'.json'.length))) problems.push(`src/${FOLDER}/${file}: no module, lesson, lab, worked lab or case study places it`);

  if (problems.length) throw new Error(`Learning Studio diagrams:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  return byId;
}

/** Every declared diagram, by id: laid out and linted, its references checked. */
export const learningDiagrams = loadDiagrams(learningCatalog, learningCaseStudy, learningLabs, diagramKit);
