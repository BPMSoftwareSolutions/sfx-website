// @ts-check
/**
 * SideFX API client and session policy, loaded through the contract-validating data loader: an invalid
 * file stops the server at startup with every violation listed (contracts/policy/sfx-api.schema.json).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{method: 'GET'|'POST', path: string, retry: boolean}} SfxApiIdentityOperation
 * @typedef {{method: 'GET', path: string, retry: boolean, maxResponseBytes: number, timeoutSeconds?: number, query?: SfxApiQueryName[]}} SfxApiEstateOperation
 *   an estate read (policy/estate-readings, the workbench's declarations and inspections), with its own response bound
 * @typedef {{method: 'POST', path: string, retry: false, accept: number[], idempotencyHeader: string}} SfxApiAdmitOperation
 *   the workbench's run admission (docs/workbench-plan.md, W2): never retried, answered 202 or 200
 * @typedef {{method: 'GET', path: string, retry: boolean, maxResponseBytes?: number, maxDecodedBytes?: number, timeoutSeconds?: number}} SfxApiRunReadOperation
 *   a run read, whose path names {runId}
 * @typedef {{method: 'GET', path: string, kind: 'stream', accept: 'text/event-stream', retry: false, query: SfxApiQueryName[]}} SfxApiStreamOperation
 *   a run's event stream (docs/gcp-integration-plan.md 6.2): server-sent events, followed and resumed by the follower
 * @typedef {SfxApiIdentityOperation | SfxApiEstateOperation | SfxApiAdmitOperation | SfxApiRunReadOperation | SfxApiStreamOperation} SfxApiOperation
 * @typedef {'openSession'|'readSession'|'revokeSession'} SfxApiIdentityOperationName
 * @typedef {'readCircuits'} SfxApiEstateOperationName
 *   the estate reads an editor captures readings with (policy/estate-readings)
 * @typedef {'readCircuitDetails'|'readCircuitScenario'|'readProviderInspection'} SfxApiDeclarationOperationName
 *   the declaration reads of the workbench's journey (docs/gcp-integration-plan.md GD10, GD11)
 * @typedef {'readRun'|'readRunOutput'|'readRunEvents'|'readRunGraph'|'readRetainedRun'|'readRunPage'} SfxApiRunReadOperationName
 * @typedef {'readServiceConditions'|'readIncidents'|'readIncident'|'readRehearsals'|'readRehearsal'|'readRunAdvisory'} SfxApiOperationsReadName
 *   the incident operations' reads (v5; docs/incident-operations-plan.md 7.4): optional, absent from the shipped policy
 *   (none is published: U19, U20, U21), so each answers not-published without a call
 * @typedef {{method: 'GET', path: string, retry: false, maxResponseBytes: number, timeoutSeconds?: number}} SfxApiOperationsRead
 * @typedef {SfxApiIdentityOperationName | SfxApiEstateOperationName | SfxApiDeclarationOperationName | 'admitRun' | SfxApiRunReadOperationName | 'streamRunEvents' | SfxApiOperationsReadName} SfxApiOperationName
 * @typedef {'runId'|'capabilityId'|'providerId'|'incidentId'|'rehearsalId'} SfxApiPathName
 * @typedef {'after'|'detailId'} SfxApiQueryName
 * @typedef {{name: string, path: '/', httpOnly: true, secure: true, sameSite: 'Strict'}} SessionCookie
 * @typedef {{
 *   prefix: string,
 *   pathParameters: Record<SfxApiPathName, string>,
 *   queryParameters: Record<SfxApiQueryName, string>,
 *   operations: Record<SfxApiIdentityOperationName, SfxApiIdentityOperation> & Record<SfxApiEstateOperationName | SfxApiDeclarationOperationName, SfxApiEstateOperation>
 *     & {admitRun: SfxApiAdmitOperation, streamRunEvents: SfxApiStreamOperation}
 *     & Record<Exclude<SfxApiRunReadOperationName, 'readRunPage'>, SfxApiRunReadOperation> & {readRunPage?: SfxApiRunReadOperation}
 *     & Partial<Record<SfxApiOperationsReadName, SfxApiOperationsRead>>,
 *   requestTimeoutSeconds: number,
 *   retryDelaysMs: number[],
 *   retryStatuses: number[],
 *   maxResponseBytes: number,
 *   forwardClientIp: boolean,
 *   signIn: {maxBodyBytes: number},
 *   session: {cookie: SessionCookie, maxAgeSeconds: number, recheckSeconds: number, writeRecheckSeconds: number},
 * }} SfxApiPolicy
 *   operations.readRunPage: absent from the shipped policy (no published read of a delivered page's bytes, U8);
 *   only a test policy declares it against the fake API. The six operations reads likewise (v5).
 */

/** @type {SfxApiPolicy} */
export const sfxApiPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/sfx-api.json')));
