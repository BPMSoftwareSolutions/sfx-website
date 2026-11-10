// @ts-check
import crypto from 'node:crypto';
import { schemas } from '../generated/lead-forms.js';

/**
 * Lead types = lead form ids = Azure Table PartitionKeys. Derived from the lead-form contracts
 * (contracts/lead-form/<id>.schema.json), so a new form is listed and counted without touching storage.
 */
export const LEAD_TYPES = Object.freeze(Object.keys(schemas));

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
 * A stored lead. The authoritative definition is contracts/lead.schema.json.
 * @typedef {Object} Lead
 * @property {string} id
 * @property {string} type        a lead form id (LEAD_TYPES)
 * @property {string} createdAt   ISO timestamp
 * @property {string} [source]    page path the form was submitted from
 * @property {string} [userAgent]
 * (plus the non-empty fields of that lead form, all strings)
 */

/**
 * @typedef {Object} LeadStore
 * @property {'memory'|'file'|'azure-table'} kind            reported by /healthz/ready (contracts/health-ready.schema.json)
 * @property {() => Promise<void>} init                      prepare storage (create table / directory)
 * @property {(lead: Omit<Lead, 'id'> & Record<string, string>) => Promise<{id: string}>} save
 * @property {(opts?: {type?: string, limit?: number}) => Promise<Lead[]>} list   newest first
 * @property {() => Promise<void>} check                     throws when storage is unusable
 */
