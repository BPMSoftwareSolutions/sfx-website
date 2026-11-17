// @ts-check
/**
 * Authoring in the estate database (contracts/policy/estate-database.schema.json), loaded through the
 * contract-validating data loader: an invalid file stops the server at startup with every violation listed. The
 * statements that call the estate's own compiler and writer in its database, the Entra resource and the bounds.
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{
 *   resource: string, port: number, appName: string, connectTimeoutSeconds: number, requestTimeoutSeconds: number,
 *   maxAnswerBytes: number, statements: {compile: string, declare: string, readBack: string, contracts: string},
 *   compiled: string, committed: string, receipt: {contractId: string, dispositionPointer: string},
 * }} EstateDatabasePolicy
 */

/** @type {EstateDatabasePolicy} */
export const estateDatabasePolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/estate-database.json')));
