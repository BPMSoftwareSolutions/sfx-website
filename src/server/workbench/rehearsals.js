// @ts-check
/**
 * Rehearsals (docs/incident-operations-plan.md 7.2, 7.4, LR2; screens 18 and 19): the health track's server module. A
 * STUB at the foundation that draws the truthful absence states (6.4): no rehearsal read is published (U19). Every
 * screen of a rehearsal says it is one (RD12). The health track fills it from here.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createRehearsals({reads, policy, logger, now}) -> Rehearsals
 *     reads  {readRehearsals, readRehearsal} | null: read functions only (X2), null while SideFX sign-in is off
 *   rehearsals.list(r) -> workbench/operations/rehearsals#/$defs/rehearsals
 *   rehearsals.one(r, rehearsalId) -> workbench/operations/rehearsals#/$defs/rehearsal, or null (404) when the read
 *     answered not found
 * Bounds: policy.operations (rehearsalsShown, recordMaxBytes).
 */
import { stateOfRead, unreadable } from './conditions.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {import('../../sfx-api/operations.js').OperationsReads} OperationsReads */
/**
 * @typedef {{
 *   list: (r: OpsRequest) => Promise<Record<string, any>>,
 *   one: (r: OpsRequest, rehearsalId: string) => Promise<Record<string, any> | null>,
 * }} Rehearsals
 */

/**
 * @param {{
 *   reads: Pick<OperationsReads, 'readRehearsals'|'readRehearsal'> | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Rehearsals}
 */
export function createRehearsals({ reads, policy, logger, now }) {
  void policy;
  void logger;
  void now;
  return {
    async list(r) {
      const blocked = unreadable(r, reads);
      if (blocked) return { scenarios: { state: blocked }, rehearsals: { state: blocked } };
      const read = await /** @type {NonNullable<typeof reads>} */ (reads).readRehearsals({ token: /** @type {string} */ (r.token) });
      const state = stateOfRead(read);
      if (read.kind !== 'answer') return { scenarios: { state }, rehearsals: { state } };
      return {
        scenarios: { state: read.body.scenarios.length ? 'ok' : 'none' },
        rehearsals: { state: read.body.rehearsals.length ? 'rehearsal' : 'none' },
      };
    },

    async one(r, rehearsalId) {
      const blocked = unreadable(r, reads);
      if (blocked) return { rehearsalId, state: blocked };
      const read = await /** @type {NonNullable<typeof reads>} */ (reads).readRehearsal({ token: /** @type {string} */ (r.token), rehearsalId });
      if (read.kind === 'not-found') return null;
      return { rehearsalId, state: read.kind === 'answer' ? 'rehearsal' : stateOfRead(read), ...(read.kind === 'answer' ? { cohort: 'rehearsal' } : {}) };
    },
  };
}
