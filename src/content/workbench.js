// @ts-check
/**
 * Workbench content (docs/workbench-plan.md, docs/gcp-integration-plan.md), each file validated by its contract
 * when loaded:
 *   workbench.json             the signed-in workbench's strings     contracts/content/workbench.schema.json
 *   workbench-front-door.json  the public front door's strings       contracts/content/workbench-front-door.schema.json
 *   workbench-projects.json    the projects conversations move into  contracts/content/workbench-projects.schema.json
 *   workbench-services.json    the declared services and providers   contracts/content/workbench-services.schema.json
 *   workbench-programs.json    the programs run from a project       contracts/content/workbench-programs.schema.json
 *   workbench-machinery.json   the machinery and program views' copy  contracts/content/workbench-machinery.schema.json
 *   workbench-operations.json  the incident operations' words           contracts/content/workbench-operations.schema.json
 * The id lists below are the sources of the generated enums workbench-project-ids, workbench-service-ids,
 * workbench-provider-ids and workbench-program-ids; `serviceInputs` is the source of the generated dispatch
 * workbench-service-inputs (each declared service's input rule as schema constraints, GD11).
 */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { loadContent } from './load.js';

/**
 * @typedef {'content'|'leads'|'workbench'|'operations'} Role
 * @typedef {{id: string, name: string, color: 'indigo'|'green'|'gold'|'orchid', description?: string, program?: string, roles?: Role[]}} WorkbenchProject
 * @typedef {{name: string, maxLength: number, pattern?: string}} ServiceInput
 * @typedef {{id: string, capabilityId: string, namespaceId: string, input: ServiceInput, objective: string}} WorkbenchService
 * @typedef {{id: string, providerId: string}} WorkbenchProvider
 * @typedef {{title: string, href?: string, revision: string, status: string}} ProgramSource
 * @typedef {{label: string, outcome?: string, result: 'passed'|'failed'|'blocked', at: string, ref: {kind: 'run'|'record', id: string, repository?: string, revision?: string}, digest?: string}} UnitEvidence
 * @typedef {{number: number, title: string, id?: string, kind?: ('E'|'G'|'W')[], detail?: string, owner?: true, request?: string, waits?: string[], evidence?: UnitEvidence[]}} ProgramUnit
 *   request: absent exactly when owner (contracts/content/workbench-programs.schema.json v2; id, kind and waits: PG1).
 * @typedef {{id: string, text: string, detail?: string, demonstration: number, onward?: true}} ProgramQuestion
 * @typedef {{number: number, title: string, detail?: string, depths: string[], firstEvidence?: string[], units: ProgramUnit[]}} ProgramDemonstration
 * @typedef {{
 *   label: string,
 *   verticalsTitle?: string,
 *   inScope?: string,
 *   intro?: string,
 *   stages: {title: string, understand: string, candidates: string, startsWhen: string}[],
 *   tracksIntro?: string,
 *   tracks: {title: string, detail?: string, trigger?: string}[],
 *   verticalsSource?: ProgramSource,
 *   verticalsIntro?: string,
 *   verticals: {title: string, question: string, candidates: string[], inMvp: string}[],
 *   fixedIntro?: string,
 *   fixed: {title: string, detail?: string}[],
 * }} ProgramAfter
 * @typedef {{
 *   id: string, project: string, title: string,
 *   source: ProgramSource,
 *   doneWhen: string,
 *   questions: ProgramQuestion[],
 *   demonstrations: ProgramDemonstration[],
 *   inputs: {title: string, detail?: string, state: 'needed'|'default'|'provided'}[],
 *   inputsNote?: string,
 *   after: ProgramAfter,
 * }} WorkbenchProgram
 */

/** @type {any} */
export const workbenchCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench.json')));

/** @type {any} */
export const frontDoorCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-front-door.json')));

/** Every declared project, in file order. @type {readonly WorkbenchProject[]} */
export const workbenchProjects = Object.freeze(loadContent('workbench-projects.json').projects);

/** Every project id, in file order. */
export const projectIds = Object.freeze(workbenchProjects.map((p) => p.id));

const declared = loadContent('workbench-services.json');

/** Every declared service, in file order (GD11). @type {readonly WorkbenchService[]} */
export const workbenchServices = Object.freeze(declared.services);

/** Every declared provider the network page shows, in file order (GD6). @type {readonly WorkbenchProvider[]} */
export const workbenchProviders = Object.freeze(declared.providers);

/** Every service id, in file order. */
export const serviceIds = Object.freeze(workbenchServices.map((s) => s.id));

/** Every provider entry id, in file order. */
export const providerIds = Object.freeze(workbenchProviders.map((p) => p.id));

/**
 * The source of the generated dispatch workbench-service-inputs (manifest v6): a service-objective post naming a
 * service must carry an input within that service's declared bound and pattern. The generator turns each entry
 * into a schema branch, so no code ever applies a limit read from this data (GD11).
 */
export const serviceInputs = Object.freeze(
  workbenchServices.map((s) => ({
    value: s.id,
    schema: { type: 'object', properties: { input: { type: 'string', maxLength: s.input.maxLength, ...(s.input.pattern ? { pattern: s.input.pattern } : {}) } } },
  }))
);

/** Every declared program, in file order (GD7). @type {readonly WorkbenchProgram[]} */
export const workbenchPrograms = Object.freeze(loadContent('workbench-programs.json').programs);

/** Every program id, in file order. */
export const programIds = Object.freeze(workbenchPrograms.map((p) => p.id));

/**
 * The machinery and program views' words (docs/gcp-integration-plan.md M1, M2, R1, R2): the network's tabs, the
 * Providers and Service levels tabs, a program's board and its After the MVP tab. The chrome's words only (X1).
 * @type {any}
 */
export const machineryCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-machinery.json')));

/**
 * The Capability Composer's own words (contracts/content/workbench-compose.schema.json; docs/capability-composer-plan.md
 * 6.6): the frame's and each region's. Page titles and notices are workbenchCopy's (CC14: the frame's words only).
 * @type {any}
 */
export const composeCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-compose.json')));

/**
 * The Composer's Spatial view's own words (contracts/content/workbench-estate.schema.json; designs/3d-estate-engineering): the
 * stage, the tools, the camera's views, the legend, the replay, the circuit's states, and the label of every wire state, link kind
 * and light state of policy/workbench-estate, by the same id. The frame's words only (CC14). Not carried to the page: the server draws them.
 * @type {any}
 */
export const estateCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-estate.json')));

/** The capability drafts' own words (content/workbench-author; docs/capability-authoring-port-assessment.md). */
export const authorCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-author.json')));

/** The declare page's own words (content/workbench-declare; docs/authoring-flight-foundation.md). */
export const declareCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-declare.json')));

/** The Learning Studio's own words (content/workbench-learning; designs/learning-studio): the chrome's only. @type {any} */
export const learningCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-learning.json')));

/** What the Learning Studio teaches (content/workbench-learning-catalog; designs/learning-studio), drawn as declared. @type {any} */
export const learningCatalog = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-learning-catalog.json')));

/**
 * The published references the Learning Studio opens in its own reader (content/workbench-learning-references;
 * designs/sidefx-learning-studio-enterprise-v04): each reference by id, in file order, with the date they were checked.
 * @type {{checked: string, references: ReadonlyMap<string, any>}}
 */
export const learningReferences = (({ checked, references }) => Object.freeze({ checked, references: new Map(references.map((/** @type {any} */ r) => [r.id, Object.freeze(r)])) }))(loadContent('workbench-learning-references.json'));

/**
 * The shared retail settlement case study (content/workbench-learning-case-study; designs/sidefx-learning-studio-enterprise-v04):
 * who depends on it, its invariants, the topology, the candidate providers, its scenarios and the feature file, declared once.
 * @type {any}
 */
export const learningCaseStudy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-learning-case-study.json')));

/**
 * The worked labs of the enterprise courses (content/workbench-learning-lab; designs/sidefx-learning-studio-enterprise-v04),
 * one file a lab, each a lesson of its owning course, in the order of their numbers. The loader
 * (src/server/workbench/learning-admin.js) checks each lab's course, briefs, references, code, excerpts and diagram.
 * @type {readonly any[]}
 */
export const learningLabs = Object.freeze(fs.readdirSync(new URL('./workbench-learning-labs/', import.meta.url))
  .filter((name) => name.endsWith('.json')).sort()
  .map((name) => Object.freeze((({ $schema, ...lab }) => lab)(loadContent(`workbench-learning-labs/${name}`))))
  .sort((a, b) => a.number.localeCompare(b.number)));

/**
 * The modules taught to the authoring standard (content/workbench-learning-module; designs/learning-studio/AUTHORING.md), one file a
 * module, <course>-<module>.json: data the module page and its laboratory draw by kind, so a module changes, or a new one is added,
 * without a code change. The loader (src/server/workbench/learning-admin.js) checks what each names.
 * @type {readonly any[]}
 */
export const learningModules = Object.freeze(fs.readdirSync(new URL('./workbench-learning-modules/', import.meta.url))
  .filter((name) => name.endsWith('.json')).sort()
  .map((name) => Object.freeze({
    ...(({ $schema, ...module }) => module)(loadContent(`workbench-learning-modules/${name}`)),
    // The revision of the contract its laboratory's receipts cite: the file it is declared in, and the SHA-256 of that file's bytes.
    source: Object.freeze({ file: `src/content/workbench-learning-modules/${name}`, digest: createHash('sha256').update(fs.readFileSync(new URL(`./workbench-learning-modules/${name}`, import.meta.url))).digest('hex') }),
  })));

/**
 * The course source the image retains for the Learning Studio's reader (content/workbench-learning-sources): each file's
 * exact text under the digest of its bytes, checked against the catalog's declared digests before anything draws it.
 * @type {Readonly<Record<string, string>>}
 */
export const learningSources = Object.freeze(loadContent('workbench-learning-sources.json').objects);

/**
 * The glossary the Learning Studio's code tooltips read (content/workbench-learning-hints; designs/learning-studio v0.9):
 * a term's meaning in its language and in every language, and each role's syntax guide.
 * @type {import('../lib/code-hints.js').Glossary}
 */
export const learningHints = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-learning-hints.json')));

/** The incident operations' words: the frame's and each region's (docs/incident-operations-plan.md 6.6). @type {any} */
export const operationsCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-operations.json')));
