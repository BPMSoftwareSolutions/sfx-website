// @ts-check
/**
 * Service levels and signals (docs/incident-operations-plan.md 7.2, 7.4, SL4, LR2; screens 1, 2, 3, 20): the health
 * track's server module. A STUB at the foundation that already draws the truthful absence states (6.4): no evaluation
 * capability is declared (the program's unit 9), so objectives and measures are not declared; no condition read is
 * published (U20), so the services and their signals are not published. The health track fills it from here.
 *
 * Interface (src/server/workbench/admin.js calls it; it never sees a request or a response):
 *   createConditions({reads, policy, logger, now}) -> Conditions
 *     reads   {readServiceConditions} | null: the one read it is handed (src/app.js over src/sfx-api/operations.js),
 *             null while SideFX sign-in is off. A read function only: nothing here can reach an admission (X2).
 *   conditions.serviceLevels(r, {tab, service}) -> workbench/operations/health#/$defs/serviceLevels
 *   conditions.signal(r, signalId) -> workbench/operations/health#/$defs/signal, or null (404) when the read answered and
 *     names no such signal
 * Bounds: policy.operations (signalsShown, recordMaxBytes, readCacheSeconds). Every word about a service, a signal or a
 * state is the record's, drawn through its outcome view; the frame draws only the three facts (3.4, RI12).
 */

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {import('../../sfx-api/operations.js').OperationsRead} OperationsRead */
/** @typedef {'objectives'|'signals'|'measures'} ServiceLevelsTab */
/**
 * @typedef {{
 *   serviceLevels: (r: OpsRequest, at: {tab: ServiceLevelsTab, service?: string}) => Promise<Record<string, any>>,
 *   signal: (r: OpsRequest, signalId: string) => Promise<Record<string, any> | null>,
 * }} Conditions
 */

/**
 * The state of a block that needs the read, before it is made: SideFX sign-in off, or no session of the person's own.
 * @param {OpsRequest} r @param {unknown} reads
 * @returns {'disabled'|'needs-identity'|null}
 */
export const unreadable = (r, reads) => (!r.enabled || !reads ? 'disabled' : !r.principalId || !r.token ? 'needs-identity' : null);

/** A read's disposition as a block's state (6.4). @param {OperationsRead} read */
export const stateOfRead = (read) => (read.kind === 'answer' ? 'ok' : read.kind === 'not-published' ? 'not-published' : read.kind === 'not-found' ? 'none' : 'unavailable');

/**
 * @param {{
 *   reads: {readServiceConditions: import('../../sfx-api/operations.js').OperationsReads['readServiceConditions']} | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Conditions}
 */
export function createConditions({ reads, policy, logger, now }) {
  void policy;
  void logger;
  void now;
  /** @param {OpsRequest} r @returns {Promise<OperationsRead | 'disabled' | 'needs-identity'>} */
  const readFor = async (r) => unreadable(r, reads) ?? (await /** @type {NonNullable<typeof reads>} */ (reads).readServiceConditions({ token: /** @type {string} */ (r.token) }));

  return {
    async serviceLevels(r, { tab, service }) {
      const read = await readFor(r);
      const state = typeof read === 'string' ? read : stateOfRead(read);
      const items =
        typeof read !== 'string' && read.kind === 'answer'
          ? /** @type {any[]} */ (read.body.services).map((s) => ({ service: s.service, facts: { observed: s.observed, ...(s.observed === false ? { since: s.since } : {}) } }))
          : undefined;
      return {
        tab,
        ...(service ? { service } : {}),
        services: { state: items && !items.length ? 'none' : state, ...(items ? { items } : {}) },
        // No evaluation capability is declared (the program's unit 9): nothing can be evaluated or measured (X8).
        objectives: { state: 'not-declared' },
        signals: { state },
        measures: { state: 'not-declared' },
      };
    },

    async signal(r, signalId) {
      const read = await readFor(r);
      if (typeof read === 'string') return { signalId, state: read };
      if (read.kind !== 'answer') return { signalId, state: stateOfRead(read) };
      for (const s of /** @type {any[]} */ (read.body.services)) {
        if (/** @type {any[]} */ (s.signals).some((g) => g.signalId === signalId)) return { signalId, state: 'ok', service: s.service };
      }
      return null;
    },
  };
}
