// @ts-check
import { loadData } from '../lib/data.js';
import { resolvePointer } from '../lib/projection.js';
import { validate } from '../generated/validators/workbench-learning-scene-candidate.js';

/** @typedef {{capabilityId: string, namespaceId: string, inputContract: string,
 *   request: {idPrefix: string, format: string, maximumOutputTokens: number, system: string[]},
 *   evidence: {requestId: string, carrier: string, carrierPointer: string, dispositionPointer: string,
 *     success: string, unavailable: string[], formatPointer: string, valuePointer: string, providerPointer: string, modelPointer: string}}} SceneBuilderPolicy */

/** @type {SceneBuilderPolicy} */
export const sceneBuilderPolicy = Object.freeze(loadData('policy/learning-scene-builder.json'));

/** @param {unknown} invocation */
export function isSceneInvocation(invocation) {
  const { capabilityId, namespaceId, inputContract, request } = sceneBuilderPolicy;
  const requestId = resolvePointer(invocation, '/body/input/requestId');
  return resolvePointer(invocation, '/body/subject') === capabilityId &&
    resolvePointer(invocation, '/body/namespace') === namespaceId &&
    resolvePointer(invocation, '/declaration/contractId') === inputContract &&
    typeof requestId === 'string' && requestId.startsWith(request.idPrefix);
}

/** @param {unknown} output @param {unknown} [invocation] */
export function readSceneEvidence(output, invocation) {
  const { evidence, request } = sceneBuilderPolicy;
  const requestId = resolvePointer(output, evidence.requestId);
  if (resolvePointer(output, evidence.carrierPointer) !== evidence.carrier ||
      typeof requestId !== 'string' || !requestId.startsWith(request.idPrefix) ||
      (invocation && requestId !== resolvePointer(invocation, '/body/input/requestId'))) return { state: /** @type {const} */ ('invalid') };
  const disposition = resolvePointer(output, evidence.dispositionPointer);
  if (typeof disposition === 'string' && evidence.unavailable.includes(disposition)) return { state: /** @type {const} */ ('unavailable') };
  const value = resolvePointer(output, evidence.valuePointer);
  if (disposition !== evidence.success || resolvePointer(output, evidence.formatPointer) !== request.format || !validate(value)) return { state: /** @type {const} */ ('invalid') };
  const provider = resolvePointer(output, evidence.providerPointer);
  const model = resolvePointer(output, evidence.modelPointer);
  return { state: /** @type {const} */ ('accepted'), value, ...(typeof provider === 'string' && provider ? { provider } : {}), ...(typeof model === 'string' && model ? { model } : {}) };
}
