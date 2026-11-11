// @ts-check
/**
 * SideFX API client and session policy, loaded through the contract-validating data loader: an invalid
 * file stops the server at startup with every violation listed (contracts/policy/sfx-api.schema.json).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{method: 'GET'|'POST', path: string, retry: boolean}} SfxApiIdentityOperation
 * @typedef {{method: 'GET', path: string, retry: boolean, maxResponseBytes: number}} SfxApiEstateOperation
 *   an estate read (policy/estate-readings), with its own response bound
 * @typedef {{method: 'POST', path: string, retry: false, accept: number[], idempotencyHeader: string}} SfxApiAdmitOperation
 *   the workbench's run admission (docs/workbench-plan.md, W2): never retried, answered 202 or 200
 * @typedef {{method: 'GET', path: string, retry: boolean, maxResponseBytes?: number}} SfxApiRunReadOperation
 *   a run read, whose path names {runId}
 * @typedef {SfxApiIdentityOperation | SfxApiEstateOperation | SfxApiAdmitOperation | SfxApiRunReadOperation} SfxApiOperation
 * @typedef {'openSession'|'readSession'|'revokeSession'} SfxApiIdentityOperationName
 * @typedef {'readCircuits'} SfxApiEstateOperationName
 * @typedef {'readRun'|'readRunOutput'} SfxApiRunReadOperationName
 * @typedef {SfxApiIdentityOperationName | SfxApiEstateOperationName | 'admitRun' | SfxApiRunReadOperationName} SfxApiOperationName
 * @typedef {{name: string, path: '/', httpOnly: true, secure: true, sameSite: 'Strict'}} SessionCookie
 * @typedef {{
 *   prefix: string,
 *   operations: Record<SfxApiIdentityOperationName, SfxApiIdentityOperation> & Record<SfxApiEstateOperationName, SfxApiEstateOperation>
 *     & {admitRun: SfxApiAdmitOperation} & Record<SfxApiRunReadOperationName, SfxApiRunReadOperation>,
 *   requestTimeoutSeconds: number,
 *   retryDelaysMs: number[],
 *   retryStatuses: number[],
 *   maxResponseBytes: number,
 *   forwardClientIp: boolean,
 *   signIn: {maxBodyBytes: number},
 *   session: {cookie: SessionCookie, maxAgeSeconds: number, recheckSeconds: number, writeRecheckSeconds: number},
 * }} SfxApiPolicy
 */

/** @type {SfxApiPolicy} */
export const sfxApiPolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/sfx-api.json')));
