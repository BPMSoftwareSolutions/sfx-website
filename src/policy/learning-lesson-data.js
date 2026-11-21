// @ts-check
/** Shared contracted lesson content used by the Studio and its authoring policies. */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { loadData } from '../lib/data.js';

/** What the Learning Studio teaches (content/workbench-learning-catalog; designs/learning-studio), drawn as declared. @type {any} */
export const learningCatalog = Object.freeze((({ $schema, ...c }) => c)(loadData('content/workbench-learning-catalog.json')));

/**
 * The shared retail settlement case study (content/workbench-learning-case-study; designs/sidefx-learning-studio-enterprise-v04):
 * who depends on it, its invariants, the topology, the candidate providers, its scenarios and the feature file, declared once.
 * @type {any}
 */
export const learningCaseStudy = Object.freeze((({ $schema, ...c }) => c)(loadData('content/workbench-learning-case-study.json')));

/**
 * The worked labs of the enterprise courses (content/workbench-learning-lab; designs/sidefx-learning-studio-enterprise-v04),
 * one file a lab, each a lesson of its owning course, in the order of their numbers. The loader
 * (src/server/workbench/learning-admin.js) checks each lab's course, briefs, references, code, excerpts and diagram.
 * @type {readonly any[]}
 */
export const learningLabs = Object.freeze(fs.readdirSync(new URL('../content/workbench-learning-labs/', import.meta.url))
  .filter((name) => name.endsWith('.json')).sort()
  .map((name) => Object.freeze((({ $schema, ...lab }) => lab)(loadData(`content/workbench-learning-labs/${name}`))))
  .sort((a, b) => a.number.localeCompare(b.number)));

/**
 * The modules taught to the authoring standard (content/workbench-learning-module; designs/learning-studio/AUTHORING.md), one file a
 * module, <course>-<module>.json: data the module page and its laboratory draw by kind, so a module changes, or a new one is added,
 * without a code change. The loader (src/server/workbench/learning-admin.js) checks what each names.
 * @type {readonly any[]}
 */
export const learningModules = Object.freeze(fs.readdirSync(new URL('../content/workbench-learning-modules/', import.meta.url))
  .filter((name) => name.endsWith('.json')).sort()
  .map((name) => Object.freeze({
    ...(({ $schema, ...module }) => module)(loadData(`content/workbench-learning-modules/${name}`)),
    // The revision of the contract its laboratory's receipts cite: the file it is declared in, and the SHA-256 of that file's bytes.
    source: Object.freeze({ file: `src/content/workbench-learning-modules/${name}`, digest: createHash('sha256').update(fs.readFileSync(new URL(`../content/workbench-learning-modules/${name}`, import.meta.url))).digest('hex') }),
  })));
