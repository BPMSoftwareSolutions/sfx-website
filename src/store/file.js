// @ts-check
/**
 * JSON-lines file store for local development (and single-instance fallback).
 * Appends are serialized within the process; the file is created with 0600 permissions
 * because it contains personal data.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { newLeadId, newestFirst } from './keys.js';

/**
 * @param {{dir: string}} opts
 * @returns {import('./keys.js').LeadStore & {file: string}}
 */
export function createFileStore({ dir }) {
  const file = path.join(dir, 'leads.jsonl');
  /** @type {Promise<unknown>} */
  let queue = Promise.resolve();

  return {
    kind: 'file',
    file,
    async init() {
      await fsp.mkdir(dir, { recursive: true });
    },
    async save(lead) {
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
    async list({ type, limit = 100 } = {}) {
      let text;
      try {
        text = await fsp.readFile(file, 'utf8');
      } catch (err) {
        if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') return [];
        throw err;
      }
      /** @type {import('./keys.js').Lead[]} */
      const leads = [];
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        try {
          const lead = JSON.parse(line);
          if (lead && typeof lead.id === 'string' && (!type || lead.type === type)) leads.push(lead);
        } catch {
          // skip a torn/corrupt line rather than failing the whole listing
        }
      }
      return leads.sort(newestFirst).slice(0, limit);
    },
    async check() {
      await fsp.mkdir(dir, { recursive: true });
      await fsp.access(dir, fs.constants.W_OK);
    },
  };
}
