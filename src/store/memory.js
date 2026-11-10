// @ts-check
import { newLeadId, newestFirst } from './keys.js';

/**
 * Volatile store for tests.
 * @returns {import('./keys.js').LeadStore & {leads: import('./keys.js').Lead[]}}
 */
export function createMemoryStore() {
  /** @type {import('./keys.js').Lead[]} */
  const leads = [];
  return {
    kind: 'memory',
    leads,
    async init() {},
    async save(lead) {
      const id = newLeadId();
      leads.push(/** @type {import('./keys.js').Lead} */ ({ ...lead, id }));
      return { id };
    },
    async list({ type, limit = 100 } = {}) {
      return leads
        .filter((l) => !type || l.type === type)
        .sort(newestFirst)
        .slice(0, limit)
        .map((l) => ({ ...l }));
    },
    async check() {},
  };
}
