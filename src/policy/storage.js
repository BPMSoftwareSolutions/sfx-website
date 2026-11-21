// @ts-check
/**
 * Storage client policy, loaded through the contract-validating data loader: an invalid file stops the
 * server at startup with every violation listed (contracts/policy/storage.schema.json).
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{
 *   file: {renameRetryDelaysMs: number[]},
 *   listing: {defaultLimit: number},
 *   table: {apiVersion: string, requestTimeoutSeconds: number, retryDelaysMs: number[], retryStatuses: number[], maxPageSize: number},
 *   blob: {apiVersion: string, requestTimeoutSeconds: number, retryDelaysMs: number[], retryStatuses: number[], listPageSize: number, readConcurrency: number},
 *   managedIdentity: {apiVersion: string, resource: string, requestTimeoutSeconds: number},
 *   azureCli: {timeoutSeconds: number},
 *   tokens: {refreshMarginSeconds: number},
 * }} StoragePolicy
 */

/** @type {StoragePolicy} */
export const storagePolicy = Object.freeze((({ $schema, ...p }) => p)(loadData('policy/storage.json')));
