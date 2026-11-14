// @ts-check
/**
 * Rehearsals (docs/incident-operations-plan.md 7.2, 7.4, LR2, RD12; screens 18 and 19): the health track's server module.
 * It reads the store only (X2) and draws every scenario and rehearsal record through the outcome view published for its
 * contract, or generically (RD5, RI12): the disturbance, where it was confined and the predicted circuit beside the
 * recording are the rehearsal view's (the comparison primitive). Every rehearsal is of the rehearsal cohort and every
 * screen of one says so (RD12); its counts stay in its own cohort (RI15).
 *
 *   The captures (U19)  the latest kept outcome of an approved list-rehearsals run, and of an approved read-rehearsal run
 *                       for one rehearsal (workbench/query-capture surfaces rehearsals and rehearsal; ./captures.js), each
 *                       with whose approved run it was and how old (RD7). No query capability is declared (the catalogue
 *                       read of 2026-11-14), so with none kept each page says not declared with its request (U19) and
 *                       nothing is offered. One rehearsal no capture of its own names is drawn from the latest list
 *                       capture when that names it.
 *   The act            "Rehearse a scenario" (rehearse-reliability-scenario, LR1) is not declared: nothing is offered.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createRehearsals({captures, published, policy, logger, now}) -> Rehearsals
 *     captures   the kept query outcomes (./captures.js): read from the store, never from the API
 *     published  the outcome views lifecycle's published(contractId)
 *   rehearsals.list(r) -> workbench/operations/rehearsals#/$defs/rehearsals
 *   rehearsals.one(r, rehearsalId) -> workbench/operations/rehearsals#/$defs/rehearsal, or null (404) when a capture is
 *     kept and none names it
 *   rehearsals.latestOf(principalId) -> the newest rehearsal of the latest list capture of the viewer's own approved run
 * Bounds: policy.operations (rehearsalsShown, recordMaxBytes, recordsKept).
 */
import { queryOf, recordDrawer, shownOf, statusOf } from './conditions.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/**
 * @typedef {{
 *   list: (r: OpsRequest) => Promise<Record<string, any>>,
 *   one: (r: OpsRequest, rehearsalId: string) => Promise<Record<string, any> | null>,
 *   latestOf: (principalId: string) => Promise<string | undefined>,
 * }} Rehearsals
 */

/** Newest first. @param {any} a @param {any} b */
const newest = (a, b) => String(b.at).localeCompare(String(a.at));

/**
 * @param {{
 *   captures: import('./captures.js').Captures,
 *   published?: (contractId: string) => Promise<any>,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Rehearsals}
 */
export function createRehearsals({ captures, published, policy, logger, now }) {
  void logger;
  void now;
  const ops = policy.operations;
  const draw = recordDrawer({ policy, published });
  const rehearse = { state: 'not-declared' };

  /** A rehearsal as a row (the outcome's frame members) with the status its record's view gives. @param {any} x @param {any} model */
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
   * The rehearsals of a list outcome as rows, newest first and within the bound, their records drawn for their status.
   * @param {any[]} list @param {string} viewer
   */
  async function rowsOf(list, viewer) {
    const shown = list.slice().sort(newest).slice(0, ops.rehearsalsShown);
    const models = await draw(shown.map((x) => x.record), viewer);
    return { rows: shown.map((x, i) => rowOf(x, models[i])), more: list.length - shown.length };
  }

  return {
    async latestOf(principalId) {
      // 6.7: the newest rehearsal of the latest list capture the viewer's own approved run kept, never a live probe.
      const own = (await captures.list('rehearsals')).filter((doc) => doc.capturedBy.principalId === principalId.toLowerCase());
      const latest = own[own.length - 1];
      return latest ? /** @type {any[]} */ (latest.outcome.rehearsals).slice().sort(newest)[0]?.rehearsalId : undefined;
    },

    async list(r) {
      const doc = await captures.latest('rehearsals');
      const read = shownOf(captures, r, 'rehearsals', doc);
      const query = queryOf(captures, 'rehearsals');
      if (!doc) return { read, query, scenarios: { state: read.state }, rehearsals: { state: read.state }, rehearse };
      const body = doc.outcome;
      const viewer = /** @type {string} */ (r.principalId ?? '');
      const scenarioList = /** @type {any[]} */ (body.scenarios);
      const { rows, more } = await rowsOf(/** @type {any[]} */ (body.rehearsals), viewer);
      const scenarioModels = await draw(scenarioList.map((s) => s.record), viewer);
      const ids = new Set(scenarioList.map((s) => s.scenarioId));
      const items = scenarioList.map((s, i) => ({
        scenarioId: s.scenarioId,
        ...(Number.isInteger(s.revision) ? { revision: s.revision } : {}),
        ...(scenarioModels[i] ? { model: scenarioModels[i] } : {}),
        rehearsals: rows.filter((x) => x.scenarioId === s.scenarioId),
      }));
      const unmatched = rows.filter((x) => !ids.has(x.scenarioId));
      const count = /** @type {any[]} */ (body.rehearsals).length;
      return {
        read,
        query,
        scenarios: items.length ? { state: 'ok', items } : { state: 'none' },
        rehearsals: count
          ? { state: 'rehearsal', count, rehearsed: items.filter((s) => s.rehearsals.length).length, ...(unmatched.length ? { unmatched } : {}), ...(more > 0 ? { more } : {}) }
          : { state: 'none', count: 0, rehearsed: 0 },
        rehearse,
      };
    },

    async one(r, rehearsalId) {
      const doc = await captures.latest('rehearsal', rehearsalId);
      const listed = await captures.latest('rehearsals');
      const query = queryOf(captures, 'rehearsal');
      const viewer = /** @type {string} */ (r.principalId ?? '');
      // Its own capture, else the latest list capture's row for it (its record, without what the rehearsal produced).
      const row = !doc && listed ? /** @type {any[]} */ (listed.outcome.rehearsals).find((x) => x.rehearsalId === rehearsalId) : undefined;
      if (!doc && !row) {
        // A capture is kept and none names it: 404. None is kept at all: the page says not declared (U19).
        if (listed || (await captures.list('rehearsal')).length) return null;
        return { rehearsalId, state: 'not-declared', read: shownOf(captures, r, 'rehearsal', undefined), query };
      }
      const from = /** @type {Record<string, any>} */ (doc ?? listed);
      const b = doc ? doc.outcome : { ...row, records: [] };
      const produced = /** @type {any[]} */ (b.records).slice(0, ops.recordsKept);
      const models = await draw([b.record, ...(b.scenario ? [b.scenario.record] : []), ...produced.map((x) => x.record)], viewer);
      const model = models.shift();
      const scenarioModel = b.scenario ? models.shift() : null;
      // The other rehearsals of its scenario, from the latest list capture (its own state when none is kept).
      const others = listed ? (await rowsOf(/** @type {any[]} */ (listed.outcome.rehearsals).filter((x) => x.scenarioId === b.scenarioId && x.rehearsalId !== rehearsalId), viewer)).rows : null;
      return {
        rehearsalId,
        state: 'rehearsal',
        cohort: /** @type {const} */ ('rehearsal'),
        read: shownOf(captures, r, 'rehearsal', from),
        query,
        scenarioId: b.scenarioId,
        at: b.at,
        ...(b.runId ? { runId: b.runId } : {}),
        ...(b.digest ? { digest: b.digest } : {}),
        ...statusOf(model),
        ...(model ? { model } : {}),
        ...(scenarioModel ? { scenario: { model: scenarioModel } } : {}),
        records: models.flatMap((m) => (m ? [{ model: m }] : [])),
        others: others ? (others.length ? { state: 'rehearsal', items: others } : { state: 'none' }) : { state: shownOf(captures, r, 'rehearsals', undefined).state },
      };
    },
  };
}
