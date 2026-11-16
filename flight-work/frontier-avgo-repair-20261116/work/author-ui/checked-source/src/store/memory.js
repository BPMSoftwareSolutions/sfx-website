// @ts-check
import { newLeadId, newestFirst } from './keys.js';
import { assertNewLead, readLeads } from './records.js';
import { storagePolicy } from '../policy/storage.js';

/**
 * Volatile store for tests. Same contract boundary as the real stores: leads are validated before
 * they are kept and after they are read.
 * @returns {import('./keys.js').LeadStore & {leads: Record<string, unknown>[]}}
 */
export function createMemoryStore() {
  /** @type {Record<string, unknown>[]} */
  const leads = [];

  /** @param {{type?: string, limit?: number}} [opts] */
  async function listRaw({ type, limit = storagePolicy.listing.defaultLimit } = {}) {
    return leads
      .filter((l) => !type || l.type === type)
      .sort((a, b) => newestFirst({ id: String(a.id) }, { id: String(b.id) }))
      .slice(0, limit)
      .map((l) => ({ ...l }));
  }

  return {
    kind: 'memory',
    leads,
    async init() {},
    async save(lead) {
      assertNewLead(lead);
      const id = newLeadId();
      leads.push({ ...lead, id });
      return { id };
    },
    listRaw,
    async list({ type, limit = storagePolicy.listing.defaultLimit, report } = {}) {
      return readLeads(await listRaw({ type, limit }), report);
    },
    async check() {},
  };
}
