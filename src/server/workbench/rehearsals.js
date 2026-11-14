// @ts-check
/**
 * Rehearsals (docs/incident-operations-plan.md 7.2, 7.4, LR2, RD12; screens 18 and 19): the health track's server module.
 * It holds read functions only (X2) and draws every scenario and rehearsal record through the outcome view published for
 * its contract, or generically (RD5, RI12): the disturbance, where it was confined and the predicted circuit beside the
 * recording are the rehearsal view's (the comparison primitive). Every rehearsal is of the rehearsal cohort and every
 * screen of one says so (RD12); its counts stay in its own cohort (RI15).
 *
 *   The reads (U19)  readRehearsals and readRehearsal with the viewer's own bearer, reused for that person only within
 *                    policy.operations.readCacheSeconds; not published today (the shipped policy declares neither), so
 *                    the tab says so without a call. A read that fails shows that person's last read as the last read.
 *   The act         "Rehearse a scenario" (rehearse-reliability-scenario, LR1) is not declared: nothing is offered.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createRehearsals({reads, published, policy, logger, now}) -> Rehearsals
 *     reads      {readRehearsals, readRehearsal} | null: read functions only (X2), null while SideFX sign-in is off
 *     published  the outcome views lifecycle's published(contractId)
 *   rehearsals.list(r) -> workbench/operations/rehearsals#/$defs/rehearsals
 *   rehearsals.one(r, rehearsalId) -> workbench/operations/rehearsals#/$defs/rehearsal, or null (404) when the read
 *     answered not found
 * Bounds: policy.operations (rehearsalsShown, recordMaxBytes, readCacheSeconds).
 */
import { personReads, readBlockOf, recordDrawer, statusOf, unreadable } from './conditions.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {import('../../sfx-api/operations.js').OperationsReads} OperationsReads */
/**
 * @typedef {{
 *   list: (r: OpsRequest) => Promise<Record<string, any>>,
 *   one: (r: OpsRequest, rehearsalId: string) => Promise<Record<string, any> | null>,
 *   latestOf: (principalId: string) => string | undefined,
 * }} Rehearsals
 */

/** Newest first. @param {any} a @param {any} b */
const newest = (a, b) => String(b.at).localeCompare(String(a.at));

/**
 * @param {{
 *   reads: Pick<OperationsReads, 'readRehearsals'|'readRehearsal'> | null,
 *   published?: (contractId: string) => Promise<any>,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Rehearsals}
 */
export function createRehearsals({ reads, published, policy, logger, now }) {
  void logger;
  const ops = policy.operations;
  const draw = recordDrawer({ policy, published });
  const memo = personReads({ now, cacheSeconds: ops.readCacheSeconds });
  const rehearse = { state: 'not-declared' };
  /** Each person's newest rehearsal, from their own last list read (6.7 "from anywhere": never a live probe). @type {Map<string, string>} */
  const latest = new Map();

  /** @param {OpsRequest} r @returns {Promise<import('./conditions.js').PersonRead>} */
  const listFor = (r) => {
    const blocked = unreadable(r, reads);
    if (blocked) return Promise.resolve({ state: blocked });
    const token = /** @type {string} */ (r.token);
    // Shared edit (incident track, fix pass; 6.7): the newest rehearsal of this person's own last list read, for the palette.
    return memo.get(`${r.principalId}|rehearsals`, () => /** @type {NonNullable<typeof reads>} */ (reads).readRehearsals({ token })).then((read) => {
      const newestOne = read.body ? /** @type {any[]} */ (read.body.rehearsals).slice().sort(newest)[0] : undefined;
      if (newestOne) latest.set(/** @type {string} */ (r.principalId), newestOne.rehearsalId);
      return read;
    });
  };

  /** A rehearsal as a row (the read's frame members) with the status its record's view gives. @param {any} x @param {any} model */
  const rowOf = (x, model) => ({
    rehearsalId: x.rehearsalId,
    scenarioId: x.scenarioId,
    at: x.at,
    cohort: /** @type {const} */ ('rehearsal'),
    ...(x.runId ? { runId: x.runId } : {}),
    ...(x.digest ? { digest: x.digest } : {}),
    ...statusOf(model),
  });

  /**
   * The rehearsals of a list answer as rows, newest first and within the bound, their records drawn for their status.
   * @param {any[]} list @param {string} viewer
   */
  async function rowsOf(list, viewer) {
    const shown = list.slice().sort(newest).slice(0, ops.rehearsalsShown);
    const models = await draw(shown.map((x) => x.record), viewer);
    return { rows: shown.map((x, i) => rowOf(x, models[i])), more: list.length - shown.length };
  }

  return {
    latestOf: (principalId) => latest.get(principalId),

    async list(r) {
      const read = await listFor(r);
      const block = readBlockOf(read);
      if (!read.body) return { read: block, scenarios: { state: read.state }, rehearsals: { state: read.state }, rehearse };
      const viewer = /** @type {string} */ (r.principalId ?? '');
      const scenarioList = /** @type {any[]} */ (read.body.scenarios);
      const { rows, more } = await rowsOf(/** @type {any[]} */ (read.body.rehearsals), viewer);
      const scenarioModels = await draw(scenarioList.map((s) => s.record), viewer);
      const ids = new Set(scenarioList.map((s) => s.scenarioId));
      const items = scenarioList.map((s, i) => ({
        scenarioId: s.scenarioId,
        ...(Number.isInteger(s.revision) ? { revision: s.revision } : {}),
        ...(scenarioModels[i] ? { model: scenarioModels[i] } : {}),
        rehearsals: rows.filter((x) => x.scenarioId === s.scenarioId),
      }));
      const unmatched = rows.filter((x) => !ids.has(x.scenarioId));
      const count = /** @type {any[]} */ (read.body.rehearsals).length;
      return {
        read: block,
        scenarios: items.length ? { state: 'ok', items } : { state: 'none' },
        rehearsals: count
          ? { state: 'rehearsal', count, rehearsed: items.filter((s) => s.rehearsals.length).length, ...(unmatched.length ? { unmatched } : {}), ...(more > 0 ? { more } : {}) }
          : { state: 'none', count: 0, rehearsed: 0 },
        rehearse,
      };
    },

    async one(r, rehearsalId) {
      const blocked = unreadable(r, reads);
      if (blocked) return { rehearsalId, state: blocked };
      const token = /** @type {string} */ (r.token);
      const read = await memo.get(`${r.principalId}|rehearsal|${rehearsalId}`, () => /** @type {NonNullable<typeof reads>} */ (reads).readRehearsal({ token, rehearsalId }));
      if (read.kind === 'not-found') return null;
      if (!read.body) return { rehearsalId, state: read.state, read: readBlockOf(read) };
      const b = read.body;
      const viewer = /** @type {string} */ (r.principalId ?? '');
      const produced = /** @type {any[]} */ (b.records).slice(0, ops.recordsKept);
      const models = await draw([b.record, ...(b.scenario ? [b.scenario.record] : []), ...produced.map((x) => x.record)], viewer);
      const model = models.shift();
      const scenarioModel = b.scenario ? models.shift() : null;
      // The other rehearsals of its scenario, from the list read (its own state when that read fails).
      const list = await listFor(r);
      const others = list.body
        ? (await rowsOf(/** @type {any[]} */ (list.body.rehearsals).filter((x) => x.scenarioId === b.scenarioId && x.rehearsalId !== rehearsalId), viewer)).rows
        : null;
      return {
        rehearsalId,
        state: read.state === 'ok' ? 'rehearsal' : read.state,
        cohort: /** @type {const} */ ('rehearsal'),
        read: readBlockOf(read),
        scenarioId: b.scenarioId,
        at: b.at,
        ...(b.runId ? { runId: b.runId } : {}),
        ...(b.digest ? { digest: b.digest } : {}),
        ...statusOf(model),
        ...(model ? { model } : {}),
        ...(scenarioModel ? { scenario: { model: scenarioModel } } : {}),
        records: models.flatMap((m) => (m ? [{ model: m }] : [])),
        others: others ? (others.length ? { state: 'rehearsal', items: others } : { state: 'none' }) : { state: list.state },
      };
    },
  };
}
