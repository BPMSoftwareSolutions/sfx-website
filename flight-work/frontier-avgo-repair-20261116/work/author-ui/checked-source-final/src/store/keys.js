// @ts-check
import crypto from 'node:crypto';
import { schemas } from '../generated/lead-forms.js';

/**
 * Lead types = lead form ids = Azure Table PartitionKeys. Derived from the lead-form contracts
 * (contracts/lead-form/<id>.schema.json), so a new form is listed and counted without touching storage.
 */
export const LEAD_TYPES = Object.freeze(Object.keys(schemas));

const MAX_TICKS = 9_999_999_999_999;
const MAX_SEQ = 0xffff;

let lastMs = -1;
let seq = 0;

/**
 * Lead id / Azure Table RowKey: 13-digit inverted millisecond timestamp, then 4 hex digits of an
 * inverted per-millisecond sequence, then 4 random hex digits.
 * Lexicographic order of ids is therefore newest-first (the order Table storage returns rows within
 * a partition), and leads saved in the same millisecond keep their save order instead of a random one.
 * The random tail keeps ids unique across instances.
 * @param {number} [now]
 */
export function newLeadId(now = Date.now()) {
  if (now === lastMs) seq = Math.min(seq + 1, MAX_SEQ);
  else {
    lastMs = now;
    seq = 0;
  }
  const inverted = String(MAX_TICKS - now).padStart(13, '0');
  const order = (MAX_SEQ - seq).toString(16).padStart(4, '0');
  return `${inverted}-${order}${crypto.randomBytes(2).toString('hex')}`;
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
 * The storage boundary. Real stores (memory, file, Azure Table) validate every record against the
 * lead contract before writing and after reading (src/store/records.js).
 * @typedef {Object} LeadStore
 * @property {'memory'|'file'|'azure-table'} kind            reported by /healthz/ready (contracts/health-ready.schema.json)
 * @property {() => Promise<void>} init                      prepare storage (create table / directory)
 * @property {(lead: Omit<Lead, 'id'> & Record<string, string>) => Promise<{id: string}>} save
 *           writes a contract-valid lead; a violating one throws LeadContractError and is never written
 * @property {(opts?: {type?: string, limit?: number, report?: import('./records.js').ReadReport}) => Promise<Lead[]>} list
 *           newest first; only contract-valid leads (declared migrations applied); violators are excluded and counted in `report`
 * @property {(opts?: {type?: string, limit?: number}) => Promise<unknown[]>} [listRaw]
 *           stored records as-is, newest first (before migrations and validation): scripts/data/check-leads.mjs
 * @property {() => Promise<void>} check                     throws when storage is unusable
 */
