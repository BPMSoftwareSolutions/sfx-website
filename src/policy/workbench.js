// @ts-check
/**
 * The workbench policy (contracts/policy/workbench.schema.json), loaded through the contract-validating data
 * loader: an invalid file stops the server at startup with every violation listed. It names the objective
 * entry runs are admitted to (OV3), the declared actions the workbench may admit, and the workbench's bounds
 * (docs/workbench-plan.md, W7; docs/gcp-integration-plan.md, X4 and section 6.8).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{object: 'capability', operation: 'observe', capability: string, namespace: string, inputContract: string}} Ov3Entry
 * @typedef {{
 *   capability: string, namespace: string, inputContract: string,
 *   approval: 'card'|'send', about: 'required'|'none', role?: 'operations',
 * }} DeclaredAction
 *   A declared action (plan 6.8): the capability, namespace and input contract it admits (each const in the policy
 *   contract), how it is approved, and whether it concerns an earlier delivered turn.
 * @typedef {{
 *   maxEventBytes: number, maxEvents: number, maxSeconds: number, keepaliveTimeoutSeconds: number, idleStopSeconds: number,
 *   progressWriteSeconds: number, stepsMax: number, keptMax: number, retrySeconds: number, reconnectDelaysMs: number[], maxFollowers: number,
 * }} ObservePolicy
 * @typedef {{
 *   roles: {inputs: string[], products: string[]},
 *   compositionsPerPrincipal: number, cardsMax: number, bindingsMax: number, revisionsKept: number, historyMax: number,
 *   titleMaxChars: number, searchMaxChars: number, catalogRowsShown: number, instructionMaxChars: number, walkthroughStepsMax: number,
 *   grid: {columns: number, rows: number}, card: {columns: number, rows: number}, gridPixels: number, circuitItemsShown: number,
 *   replayRunsShown: number, proposal: string, proposalsKept: number,
 * }} ComposePolicy
 *   The Capability Composer's bounds and the contract roles that are a card's inputs and products
 *   (docs/capability-composer-plan.md 7.3, CC14, CC15); proposal: the outcome contract id that makes an OV3 answer a
 *   proposal for a composition (CC9), and proposalsKept: how many proposals' dispositions a composition keeps.
 * @typedef {{
 *   ov3: Ov3Entry,
 *   limits: {objectiveMaxChars: number, titleMaxChars: number, conversationsPerPrincipal: number, turnsPerConversation: number, admissionsPerHour: number},
 *   pollSeconds: number,
 *   stateCacheSeconds: number,
 *   catalogCacheSeconds: number,
 *   admittingMaxSeconds: number,
 *   formBodyBytes: number,
 *   retained: {replyMaxChars: number, stepsMax: number, reasonMaxChars: number},
 *   outcomes: {
 *     parseMaxDepth: number, parseMaxMembers: number, maxBlocks: number, maxBindings: number,
 *     maxMapEntries: number, maxLabelChars: number, maxCalloutChars: number, maxTableRows: number,
 *     maxNestedDepth: number, maxViewBytes: number, maxDocumentBytes: number, cacheSeconds: number,
 *     formBodyBytes: number,
 *   },
 *   observe: ObservePolicy,
 *   evidence: {basisMax: number, timingStepsMax: number, attemptsMax: number, fieldsMax: number},
 *   review: {pageMaxBytes: number, pageCacheSeconds: number},
 *   declarationCacheSeconds: number,
 *   inspection: {sectionsMax: number, rowsMax: number, valueMaxChars: number, resultSets: string[]},
 *   actions: Readonly<Record<string, DeclaredAction>>,
 *   compose: ComposePolicy,
 * }} WorkbenchPolicy
 */

/** @type {WorkbenchPolicy} */
export const workbenchPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/workbench.json')));

/** Every declared action id, in file order: the source of the generated enum workbench-action-ids. */
export const actionIds = Object.freeze(Object.keys(workbenchPolicy.actions));
