// @ts-check
/**
 * Workbench content (docs/workbench-plan.md), each file validated by its contract when loaded:
 *   workbench.json             the signed-in workbench's strings     contracts/content/workbench.schema.json
 *   workbench-front-door.json  the public front door's strings       contracts/content/workbench-front-door.schema.json
 *   workbench-projects.json    the projects conversations move into  contracts/content/workbench-projects.schema.json
 * `projectIds` is the source of the generated enum contracts/generated/workbench-project-ids.json.
 */
import { loadContent } from './load.js';

/** @typedef {{id: string, name: string, color: 'indigo'|'green'|'gold'|'orchid', description?: string}} WorkbenchProject */

/** @type {any} */
export const workbenchCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench.json')));

/** @type {any} */
export const frontDoorCopy = Object.freeze((({ $schema, ...c }) => c)(loadContent('workbench-front-door.json')));

/** Every declared project, in file order. @type {readonly WorkbenchProject[]} */
export const workbenchProjects = Object.freeze(loadContent('workbench-projects.json').projects);

/** Every project id, in file order. */
export const projectIds = Object.freeze(workbenchProjects.map((p) => p.id));
