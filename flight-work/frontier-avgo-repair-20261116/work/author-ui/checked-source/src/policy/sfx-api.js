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
 * @typedef {'readRun'|'readRunOutput'|'readRunEvents'|'readRunGraph'|'readRetainedRun'} SfxApiRunReadOperationName
 * @typedef {SfxApiIdentityOperationName | SfxApiEstateOperationName | SfxApiDeclarationOperationName | 'admitRun' | SfxApiRunReadOperationName | 'streamRunEvents'} SfxApiOperationName
 *   v6: exactly the established operations architecture/sfx-api-boundary pins, every one required (docs/sfx-api-foundation-boundary.md)
 * @typedef {'runId'|'capabilityId'|'providerId'} SfxApiPathName
 * @typedef {'after'|'detailId'} SfxApiQueryName
 * @typedef {{name: string, path: '/', httpOnly: true, secure: true, sameSite: 'Strict'}} SessionCookie
 * @typedef {{
 *   prefix: string,
 *   pathParameters: Record<SfxApiPathName, string>,
 *   queryParameters: Record<SfxApiQueryName, string>,
 *   operations: Record<SfxApiIdentityOperationName, SfxApiIdentityOperation> & Record<SfxApiEstateOperationName | SfxApiDeclarationOperationName, SfxApiEstateOperation>
 *     & {admitRun: SfxApiAdmitOperation, streamRunEvents: SfxApiStreamOperation}
 *     & Record<SfxApiRunReadOperationName, SfxApiRunReadOperation>,
 *   requestTimeoutSeconds: number,
 *   retryDelaysMs: number[],
 *   retryStatuses: number[],
 *   maxResponseBytes: number,
 *   forwardClientIp: boolean,
 *   signIn: {maxBodyBytes: number},
 *   session: {cookie: SessionCookie, maxAgeSeconds: number, recheckSeconds: number, writeRecheckSeconds: number},
 * }} SfxApiPolicy
 *   No operation is optional (v6): a business read is a declared estate capability admitted through admitRun and read
 *   back through the run reads, never a Host operation of the website's own (architecture/sfx-api-boundary).
 */

/** @type {SfxApiPolicy} */
export const sfxApiPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/sfx-api.json')));
