// @ts-check
/**
 * The workbench policy (contracts/policy/workbench.schema.json), loaded through the contract-validating data
 * loader: an invalid file stops the server at startup with every violation listed. It names the objective
 * entry runs are admitted to (OV3), the declared actions the workbench may admit, and the workbench's bounds
 * (docs/workbench-plan.md, W7; docs/gcp-integration-plan.md, X4 and section 6.8).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{object: 'capability', operation: 'observe', capability: string, namespace: string, inputContract: string, continuationContract: string, payloadContract: string}} Ov3Entry
 *   continuationContract: the input contract a turn that continues a kept continuation is admitted with (v6, U23).
 *   payloadContract: the input contract a turn that carries its exact request outside the objective (an authoring
 *   check's attachment) is admitted with (v9, docs/authoring-conformance-plan.md 6.6; external/sfx-api/admission v3).
 * @typedef {'workbench'|'overview'|'providers'|'service-levels'|'incidents'|'rehearsals'|'runs'|'views'} Surface
 *   A workbench surface whose role policy/workbench surfaces names (RI11): the admin gate reads it for every route.
 * @typedef {Readonly<Record<Surface, import('./access.js').Role>>} Surfaces
 * @typedef {{
 *   pollSeconds: number, incidentsShown: number, signalsShown: number, rehearsalsShown: number,
 *   recordsKept: number, recordMaxBytes: number, capturesShown: number, timelineShown: number,
 *   advisoryStatementsMax: number, advisoryTextMaxChars: number, evidenceRefsMax: number,
 *   captureMaxBytes: number, advisoryContract: string,
 * }} OperationsPolicy
 *   The incident operations' intervals and bounds (v6, RI16; docs/incident-operations-plan.md 7.2, RD7, RD8). v7: the
 *   kept query outcome's bound and the contract id the person's advisory names in their own run's events and output.
 * @typedef {'service-conditions'|'incidents'|'incident'|'rehearsals'|'rehearsal'|'program'} QuerySurface
 *   The surface a declared estate query capability answers (workbench/query-capture surface; plan 3.5, RD7).
 * @typedef {{
 *   runsShown: number, accountsPerPrincipal: number, kindsMax: number, iterationsMax: number, invocationsMax: number,
 *   codesMax: number, digestsMax: number, spansMax: number, turnsMax: number, textMaxChars: number,
 * }} RunsPolicy
 *   The run pages' and the kept run account's bounds (v6, docs/incident-operations-plan.md 7.8).
 * @typedef {{
 *   capability: string, namespace: string, inputContract: string,
 *   approval: 'card'|'send', about: 'required'|'none', role: import('./access.js').Role, keeps?: 'evaluation' | 'artifact' | QuerySurface,
 * }} DeclaredAction
 *   A declared action (plan 6.8): the capability, namespace and input contract it admits (each const in the policy
 *   contract), how it is approved, whether it concerns an earlier delivered turn, the role a viewer must hold for it (RI3),
 *   and what its finished turn keeps its result as (keeps, H2: artifact for retrieve-page, U8; the surface a declared
 *   query answers, v7; no evaluation or query declared yet).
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
 *   promotion: {
 *     namespace: string,
 *     change: {contractId: string, changeKind: string, payload: Record<string, unknown>},
 *     sourceMaxChars: number, claimSeconds: number,
 *     forms: import('../lib/composition-dsl.js').Forms,
 *     feature: {intent: string, outcome: string, inquiries: string[], given: string, when: string, then: string},
 *     tooling: boolean,
 *     steps: {
 *       names: {request: string, call: string, answer: string},
 *       request: {platformCapabilityId: string, configuration: Record<string, unknown>},
 *       call: {platformCapabilityId: string, configuration: Record<string, unknown>},
 *       answer: {platformCapabilityId: string, configuration: Record<string, unknown>},
 *       takes: {first: Record<string, unknown>, next: Record<string, unknown>},
 *     },
 *   },
 *   callKinds: import('../lib/orchestration-view.js').CallKinds,
 *   tree: import('../lib/orchestration-view.js').TreeMetrics & {callsMax: number, operationsMax: number},
 * }} ComposePolicy
 *   The Capability Composer's bounds and the contract roles that are a card's inputs and products
 *   (docs/capability-composer-plan.md 7.3, CC14, CC15); proposal: the outcome contract id that makes an OV3 answer a
 *   proposal for a composition (CC9), and proposalsKept: how many proposals' dispositions a composition keeps. v11:
 *   promotion, the declared change a promotion by reference asks for, its bounds and the DSL's line forms (v14, flight frontier-composition-correction-20261116; the import and clone promotion of v11 to v13 are gone). v12
 *   (docs/compose-orchestration-plan.md OD4, OD6): callKinds, the calling cell's port to the estate's kind of call and
 *   each kind's word, icon and tone; tree, the orchestration's and the scenario's tree metrics (CSS pixels) and bounds.
 * @typedef {'feature'|'contracts'|'mechanic'|'proof'|'profile'} AuthoringConcern
 * @typedef {{from: string, to: string}[]} ProjectionRules
 * @typedef {{
 *   draftsPerPrincipal: number, revisionsKept: number, titleMaxChars: number, importMaxChars: number, documentMaxBytes: number,
 *   lineMaxChars: number, inquiriesMax: number, variantsMax: number, casesMax: number, referencesMax: number,
 *   schemaMaxChars: number, sourceMaxChars: number, evaluationMs: number, checksKept: number, evidenceMaxBytes: number, proposalsShown: number,
 *   projection: {rulesMax: number, outputMaxBytes: number, omittedListed: number},
 *   grammarForms: Readonly<Record<AuthoringConcern, ProjectionRules>>,
 *   delivery: {admissionMaxBytes: number, attachmentMaxBytes: number},
 *   verification: {snapshotMaxBytes: number, obligationClaims: string, execution: {resultContract: string, profile: string}},
 *   profilesKept: number,
 * }} AuthoringPolicy
 *   The capability drafts' bounds (docs/capability-authoring-port-assessment.md; policy/workbench v7 authoring). v9
 *   (docs/authoring-conformance-plan.md): the projection's bounds, the grammar's own request form per check concern as
 *   projection rules, the delivery budgets, the pointers verification reads estate data at, and the retained profile
 *   definitions one person keeps.
 * @typedef {{
 *   ov3: Ov3Entry,
 *   limits: {objectiveMaxChars: number, titleMaxChars: number, conversationsPerPrincipal: number, turnsPerConversation: number, admissionsPerHour: number},
 *   pollSeconds: number,
 *   stateCacheSeconds: number,
 *   catalogCacheSeconds: number,
 *   admittingMaxSeconds: number,
 *   formBodyBytes: number,
 *   retained: {replyMaxChars: number, stepsMax: number, reasonMaxChars: number, structuredPointer: string, producerPointer: string, structuredMaxBytes: number},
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
 *   declare: {formBodyBytes: number},
 *   authoring: AuthoringPolicy,
 *   surfaces: Surfaces,
 *   operations: OperationsPolicy,
 *   runs: RunsPolicy,
 * }} WorkbenchPolicy
 */

/** @type {WorkbenchPolicy} */
export const workbenchPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/workbench.json')));
// The generated enum workbench-action-ids is built from the policy's contract (scripts/contracts/sources/actions.mjs):
// every action the contract permits, of which this file declares the ones offered now (A1, the person track).
