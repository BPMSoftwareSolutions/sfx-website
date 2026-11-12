// @ts-check
/**
 * The workbench policy (contracts/policy/workbench.schema.json), loaded through the contract-validating data
 * loader: an invalid file stops the server at startup with every violation listed. It names the objective
 * entry runs are admitted to (OV3) and the workbench's bounds (docs/workbench-plan.md, W7).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{object: 'capability', operation: 'observe', capability: string, namespace: string, inputContract: string}} Ov3Entry
 * @typedef {{
 *   ov3: Ov3Entry,
 *   limits: {objectiveMaxChars: number, titleMaxChars: number, conversationsPerPrincipal: number, turnsPerConversation: number, admissionsPerHour: number},
 *   pollSeconds: number,
 *   stateCacheSeconds: number,
 *   catalogCacheSeconds: number,
 *   admittingMaxSeconds: number,
 *   formBodyBytes: number,
 *   retained: {replyMaxChars: number, stepsMax: number, reasonMaxChars: number},
 * }} WorkbenchPolicy
 */

/** @type {WorkbenchPolicy} */
export const workbenchPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/workbench.json')));
