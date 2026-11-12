// @ts-check
/**
 * Workbench content (docs/workbench-plan.md, docs/gcp-integration-plan.md), each file validated by its contract
 * when loaded:
 *   workbench.json             the signed-in workbench's strings     contracts/content/workbench.schema.json
 *   workbench-front-door.json  the public front door's strings       contracts/content/workbench-front-door.schema.json
 *   workbench-projects.json    the projects conversations move into  contracts/content/workbench-projects.schema.json
 *   workbench-services.json    the declared services and providers   contracts/content/workbench-services.schema.json
 *   workbench-programs.json    the programs run from a project       contracts/content/workbench-programs.schema.json
 * The id lists below are the sources of the generated enums workbench-project-ids, workbench-service-ids,
 * workbench-provider-ids and workbench-program-ids; `serviceInputs` is the source of the generated dispatch
 * workbench-service-inputs (each declared service's input rule as schema constraints, GD11).
 */
import { loadContent } from './load.js';

/**
 * @typedef {'content'|'leads'|'workbench'|'operations'} Role
 * @typedef {{id: string, name: string, color: 'indigo'|'green'|'gold'|'orchid', description?: string, program?: string, roles?: Role[]}} WorkbenchProject
 * @typedef {{name: string, maxLength: number, pattern?: string}} ServiceInput
 * @typedef {{id: string, capabilityId: string, namespaceId: string, input: ServiceInput, objective: string}} WorkbenchService
 * @typedef {{id: string, providerId: string}} WorkbenchProvider
 * @typedef {{title: string, detail?: string}} Titled
 * @typedef {{number: number, title: string, owner?: true, request: string, detail?: string}} ProgramUnit
 * @typedef {{
 *   id: string, project: string, title: string,
 *   source: {title: string, href?: string, revision: string, status: string},
 *   doneWhen: string,
 *   questions: {id: string, text: string, answeredBy: string[]}[],
 *   demonstrations: {number: number, title: string, detail?: string, depths?: string[], units: ProgramUnit[]}[],
 *   inputs: {title: string, detail: string, state: 'needed'|'default'|'provided'}[],
 *   after: {stages: Titled[], tracks: Titled[], verticals: Titled[], fixed: string[]},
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
