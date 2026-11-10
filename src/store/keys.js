// @ts-check
import crypto from 'node:crypto';

/** Lead types == form ids in src/content/forms.js; also the Azure Table PartitionKey. */
export const LEAD_TYPES = /** @type {const} */ (['getStarted', 'contact']);

const MAX_TICKS = 9_999_999_999_999;

/**
 * Lead id / Azure Table RowKey: 13-digit inverted millisecond timestamp + random suffix.
 * Lexicographic order of ids is therefore newest-first, which is the order Table storage
 * returns rows within a partition.
 * @param {number} [now]
 */
export function newLeadId(now = Date.now()) {
  const inverted = String(MAX_TICKS - now).padStart(13, '0');
  return `${inverted}-${crypto.randomBytes(4).toString('hex')}`;
}

/**
 * Sort comparator: newest first (ascending id).
 * @param {{id: string}} a
 * @param {{id: string}} b
 */
export function newestFirst(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * @typedef {Object} Lead
 * @property {string} id
 * @property {string} type        'getStarted' | 'contact'
 * @property {string} createdAt   ISO timestamp
 * @property {string} [source]    page path the form was submitted from
 * @property {string} [userAgent]
 * (plus the submitted form fields, all strings)
 */

/**
 * @typedef {Object} LeadStore
 * @property {string} kind                                   'memory' | 'file' | 'table'
 * @property {() => Promise<void>} init                      prepare storage (create table / directory)
 * @property {(lead: Omit<Lead, 'id'> & Record<string, string>) => Promise<{id: string}>} save
 * @property {(opts?: {type?: string, limit?: number}) => Promise<Lead[]>} list   newest first
 * @property {() => Promise<void>} check                     throws when storage is unusable
 */
