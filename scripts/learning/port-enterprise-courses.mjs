// @ts-check
/**
 * Port the enterprise curriculum expansion's courses from their approved design
 * (designs/sidefx-learning-studio-enterprise-v04) into the Learning Studio's declared content, by reading the design's
 * own sources and writing nothing the design does not say:
 *
 *   node scripts/learning/port-enterprise-courses.mjs
 *
 *   specs/curriculum.json + data/courses.json      -> the catalog's courses[] (src/content/workbench-learning-catalog.json):
 *                                                      Spring Bootcamp first, then the five brief courses; the planned list
 *                                                      loses the paths the new courses cover (data/courses.json superseded)
 *   data/references.json + references/OFFICIAL-SOURCES.md
 *                                                  -> src/content/workbench-learning-references.json
 *   data/diagrams/module-*.json (data/diagram-placements.json)
 *                                                  -> src/content/workbench-learning-diagrams/<id>.json, each placed on its
 *                                                      module (modules[].diagram), registered in contracts/manifest.json
 *
 * Idempotent: run again and the same bytes are written. A brief course's labs and sharedLabs are data/courses.json's;
 * the labs themselves (port-labs.mjs) and the case study (port-case-study.mjs) are their own ports. After a run:
 * node scripts/contracts/generate.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DESIGN = path.join(ROOT, 'designs/sidefx-learning-studio-enterprise-v04');
const CATALOG = path.join(ROOT, 'src/content/workbench-learning-catalog.json');
const REFERENCES = path.join(ROOT, 'src/content/workbench-learning-references.json');
const DIAGRAMS = path.join(ROOT, 'src/content/workbench-learning-diagrams');
const MANIFEST = path.join(ROOT, 'contracts/manifest.json');

/** @param {string} file */
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
/** @param {string} file @param {unknown} value */
const write = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

const curriculum = read(path.join(DESIGN, 'specs/curriculum.json'));
const overlay = read(path.join(DESIGN, 'data/courses.json'));
const referenceData = read(path.join(DESIGN, 'data/references.json'));
const placements = new Map(read(path.join(DESIGN, 'data/diagram-placements.json')).sections.map((/** @type {any} */ s) => [s.section, s]));

/* ------------------------------------------------------------------ the catalog */

const catalog = read(CATALOG);
const spring = catalog.courses ? catalog.courses.find((/** @type {any} */ c) => c.maturity === 'interactive-lesson') : catalog.course;
const interactive = { id: spring.id, maturity: 'interactive-lesson', title: spring.title, navTitle: spring.navTitle ?? spring.title, icon: spring.icon ?? 'learning', ...Object.fromEntries(Object.entries(spring).filter(([k]) => !['id', 'maturity', 'title', 'navTitle', 'icon'].includes(k))) };

const brief = curriculum.paths.map((/** @type {any} */ p) => {
  const o = overlay.courses[p.id];
  return {
    id: p.id,
    maturity: 'briefs',
    title: p.title,
    navTitle: o.navTitle,
    icon: o.icon,
    card: o.card,
    lede: o.lede,
    audience: p.audience,
    prerequisites: p.prerequisites,
    outcome: o.outcome,
    // The worked labs the course owns and the ones it lists by reference (data/courses.json); port-labs.mjs ports the labs.
    labs: o.labs,
    sharedLabs: o.sharedLabs,
    modules: p.modules.map((/** @type {any} */ m) => {
      const placed = placements.get(`module:${m.id}`);
      return {
        id: m.id,
        title: m.title,
        mechanisms: m.mechanisms,
        competencies: m.competencies,
        downstreamTeamBenefit: m.downstreamTeamBenefit,
        briefs: m.lessons.map((/** @type {any} */ l) => ({ id: l.id, title: l.title, learnerQuestion: l.learnerQuestion, investigation: l.investigation, evidenceObligation: l.evidenceObligation, failureCounterexample: l.failureCounterexample })),
        references: m.officialReferences,
        ...(placed?.diagram ? { diagram: placed.diagram } : {}),
      };
    }),
  };
});

const superseded = new Set(overlay.superseded.map((/** @type {any} */ s) => s.id));
const { course: _course, courses: _courses, planned, ...rest } = catalog;
/** @type {Record<string, unknown>} */
const next = {};
for (const [key, value] of Object.entries({ $schema: catalog.$schema, path: catalog.path, courses: [interactive, ...brief], ...rest, planned: planned.filter((/** @type {any} */ x) => !superseded.has(x.id)) })) {
  if (key !== '$schema' || value !== undefined) next[key] = value;
}
// Keep the file's own key order: $schema, path, courses, clinic, lab, review, planned.
write(CATALOG, next);

/* ------------------------------------------------------------------ the references */

const index = fs.readFileSync(path.join(DESIGN, 'references/OFFICIAL-SOURCES.md'), 'utf8');
/** @type {Map<string, {url: string, can: string, cannot: string}>} */
const rows = new Map();
for (const m of index.matchAll(/^\| `([a-z0-9-]+)` \| (https:\/\/\S+) \| (.+?) \| (.+?) \|$/gm)) rows.set(m[1], { url: m[2], can: m[3], cannot: m[4] });
write(REFERENCES, {
  $schema: '../../contracts/editor/content/workbench-learning-references.schema.json',
  checked: referenceData.checked,
  references: [...rows].map(([id, row]) => {
    const r = referenceData.references[id];
    return {
      id,
      title: r.title,
      product: r.product,
      publisher: r.publisher,
      form: r.form,
      summary: r.summary,
      address: row.url,
      supports: row.can,
      cannot: row.cannot,
      ...(r.excerpt ? { excerpt: r.excerpt } : {}),
    };
  }),
});

/* ------------------------------------------------------------------ the module diagrams */

const manifest = read(MANIFEST);
const registered = new Set(manifest.sources.map((/** @type {any} */ f) => f.file));
const added = [];
for (const section of placements.values()) {
  if (!section.section.startsWith('module:') || !section.diagram) continue;
  const text = fs.readFileSync(path.join(DESIGN, `data/diagrams/${section.diagram}.json`), 'utf8')
    .replace(/^(\s*)"\$schema": "[^"]*",$/m, '$1"$schema": "../../../contracts/editor/content/workbench-learning-diagram.schema.json",')
    .replace(/^(\s*)"derivedFrom": \{[^\n]*"units": (\[[^\]]*\])[^\n]*\},$/m, '$1"derivedFrom": { "units": $2 },');
  if (!text.includes('"derivedFrom": { "units": [')) throw new Error(`${section.diagram}: derivedFrom was not rewritten`);
  fs.writeFileSync(path.join(DIAGRAMS, `${section.diagram}.json`), text);
  const file = `src/content/workbench-learning-diagrams/${section.diagram}.json`;
  if (!registered.has(file)) added.push({
    schema: 'https://www.sidefx.io/contracts/content/workbench-learning-diagram/v3.json',
    file,
    description: `A teaching diagram of the Learning Studio (src/policy/learning-diagram.js loads every file of src/content/workbench-learning-diagrams; designs/sidefx-learning-studio-enterprise-v04, DIAGRAMS.md): ${section.diagram}, laid out and linted at startup and drawn by src/lib/learning-diagram.js.`,
  });
}
if (!registered.has('src/content/workbench-learning-references.json')) {
  const at = manifest.sources.findIndex((/** @type {any} */ f) => f.file === 'src/content/workbench-learning-hints.json');
  manifest.sources.splice(at + 1, 0, {
    schema: 'https://www.sidefx.io/contracts/content/workbench-learning-references/v2.json',
    file: 'src/content/workbench-learning-references.json',
    description: 'The published references the Learning Studio opens in its own reader (src/content/workbench.js learningReferences; designs/sidefx-learning-studio-enterprise-v04, references/OFFICIAL-SOURCES.md): each reference’s title, publisher, kind, address, what it can and cannot support and, where one was read, its exact excerpt with its section and date. A course module names the ones it uses by id; the loader checks each exists.',
  });
}
if (added.length) {
  const at = manifest.sources.reduce((/** @type {number} */ n, /** @type {any} */ f, /** @type {number} */ i) => (f.file?.startsWith('src/content/workbench-learning-diagrams/') ? i : n), -1);
  manifest.sources.splice(at + 1, 0, ...added);
}
write(MANIFEST, manifest);
console.log(`Ported ${brief.length} courses (${brief.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + c.modules.reduce((/** @type {number} */ k, /** @type {any} */ m) => k + m.briefs.length, 0), 0)} briefs), ${rows.size} references, ${added.length} new diagrams registered.`);
