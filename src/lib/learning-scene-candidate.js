// @ts-check
import { validate } from '../generated/validators/workbench-learning-scene-candidate.js';
import { diagramKit } from '../policy/learning-diagram.js';
import { figurePrefix, jsonAttribute, packView, spatialPolicy, spatialViewOf } from '../policy/learning-spatial.js';
import { lintDiagram } from './learning-diagram.js';

/**
 * @typedef {{graph: {id: string, title: string, nodes: {id: string}[], groups: {id: string, nodes: string[]}[],
 *   edges: {id: string, from: string, to: string}[], flows: {id: string, edges: string[], steps?: string[][]}[],
 *   notes?: {node: string}[]}, objects: Record<string, string>, invariant: string,
 *   stages: {label: string, text: string}[], assumptions: string[], evidenceQuestion: string}} LearningSceneCandidate
 */

/** @param {readonly {id: string}[]} items */
const idsOf = (items) => new Set(items.map(({ id }) => id));

/** Validate an estate answer before projecting it through the shared learning diagram.
 * @param {unknown} value
 */
export function acceptLearningScene(value) {
  if (!validate(value)) return null;
  const candidate = /** @type {LearningSceneCandidate} */ (value);
  const { graph: spec, objects } = candidate;
  const nodeIds = idsOf(spec.nodes);
  const edgeIds = idsOf(spec.edges);
  const memberships = spec.groups.flatMap((group) => group.nodes);
  const grouped = new Set(memberships);
  const objectIds = Object.keys(objects);
  if (nodeIds.size !== spec.nodes.length || edgeIds.size !== spec.edges.length ||
      idsOf(spec.groups).size !== spec.groups.length || idsOf(spec.flows).size !== spec.flows.length ||
      memberships.length !== nodeIds.size || grouped.size !== nodeIds.size || [...grouped].some((id) => !nodeIds.has(id)) ||
      objectIds.length !== nodeIds.size || objectIds.some((id) => !nodeIds.has(id)) ||
      spec.edges.some(({ from, to }) => !nodeIds.has(from) || !nodeIds.has(to)) ||
      spec.flows.some((flow) => flow.edges.some((id) => !edgeIds.has(id))) ||
      spec.notes?.some(({ node }) => !nodeIds.has(node))) return null;

  if (lintDiagram(spec, diagramKit).length) return null;
  const projection = spatialViewOf(spec, objects, figurePrefix(spec.id));
  if (Buffer.byteLength(jsonAttribute(packView(projection))) > spatialPolicy.budgets.viewData) return null;
  return { candidate, projection };
}
