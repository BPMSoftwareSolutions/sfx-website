// @ts-check
/**
 * JSON-lines file store for local development (and single-instance fallback).
 * Appends are serialized within the process; the file is created with 0600 permissions
 * because it contains personal data. Records are validated against the lead contract before they
 * are appended and after they are read (src/store/records.js); a torn or corrupt line is a record
 * that violates the contract: excluded and counted like any other.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { newLeadId, newestFirst } from './keys.js';
import { assertNewLead, readLeads } from './records.js';
import { storagePolicy } from '../policy/storage.js';

/** Sort key for records without a usable id: after every real one. */
const NO_ID = '￿';

/**
 * @param {{dir: string}} opts
 * @returns {import('./keys.js').LeadStore & {file: string}}
 */
export function createFileStore({ dir }) {
  const file = path.join(dir, 'leads.jsonl');
  /** @type {Promise<unknown>} */
  let queue = Promise.resolve();

  /** @param {{type?: string, limit?: number}} [opts] @returns {Promise<Record<string, unknown>[]>} */
  async function listRaw({ type, limit = storagePolicy.listing.defaultLimit } = {}) {
    let text;
    try {
      text = await fsp.readFile(file, 'utf8');
    } catch (err) {
      if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') return [];
      throw err;
    }
    /** @type {Record<string, unknown>[]} */
    const records = [];
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      /** @type {Record<string, unknown>} */
      let record;
      try {
        const parsed = JSON.parse(line);
        record = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        record = {}; // unparsable line: kept as an empty record so the reader counts it as unreadable
      }
      if (!type || record.type === type) records.push(record);
    }
    /** @param {Record<string, unknown>} r */
    const key = (r) => ({ id: typeof r.id === 'string' && r.id ? r.id : NO_ID });
    return records.sort((a, b) => newestFirst(key(a), key(b))).slice(0, limit);
  }

  return {
    kind: 'file',
    file,
    async init() {
      await fsp.mkdir(dir, { recursive: true });
    },
    async save(lead) {
      assertNewLead(lead);
      const id = newLeadId();
      const line = JSON.stringify({ ...lead, id }) + '\n';
      const write = queue.then(async () => {
        await fsp.mkdir(dir, { recursive: true });
        await fsp.appendFile(file, line, { encoding: 'utf8', mode: 0o600 });
      });
      queue = write.catch(() => {});
      await write;
      return { id };
    },
    listRaw,
    async list({ type, limit = storagePolicy.listing.defaultLimit, report } = {}) {
      return readLeads(await listRaw({ type, limit }), report);
    },
    async check() {
      await fsp.mkdir(dir, { recursive: true });
      await fsp.access(dir, fs.constants.W_OK);
    },
  };
}
