// @ts-check
/**
 * Service levels and signals (docs/incident-operations-plan.md 7.2, 7.4, SL4, LR2; screens 1, 2, 3, 20; the GCP plan's
 * GD10 and M2): the health track's server module. It never sees a request or a response, holds read functions only
 * (X2), and draws every record through the outcome view published for its contract, or generically (RD5, RI12).
 *
 *   The condition read (U20)  readServiceConditions with the viewer's own bearer, reused for that person only within
 *                             policy.operations.readCacheSeconds (RD7: never another person's read). Not published today:
 *                             the shipped policy declares no such read, so every block says so (6.4) without a call. A
 *                             read that fails shows that person's last read, said to be the last read and when, never
 *                             as current (6.4 Unavailable). The services shown are the ones the read covers (4.4).
 *   The three facts (3.4)     the frame draws observed (and since when) from the read's own member, never from a
 *                             condition's code, so no view can recolor it (RI5).
 *   Signals (RI1, RI13)       each with its kind (a shape), its source and the source's identity, when it was observed,
 *                             its notifications counted (never multiplied), its links (condition, incident, the signals
 *                             it was correlated with: an identity that does not resolve is said, X8) and its record as
 *                             drawn. Bounded by policy.operations.signalsShown (the rest counted, X4).
 *   Kept evaluations (GD10)   collection `evaluations` (workbench/evaluation), create-only under <service>.<sequence>:
 *                             what an approved run of the evaluate act answered, with whose run it was, when, and its
 *                             digest. The Objectives tab renders the latest through the evaluation record's view; the
 *                             Measures tab the six measures of the latest that answers them, and each kept one over time
 *                             (RI15). Viewing them reads the store only (F, GD14). Evaluations come only from the
 *                             evaluate act, which is not declared (unit 9; A1): `keepEvaluation` is the seam its finished
 *                             turn calls, once declared.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createConditions({reads, store, published, policy, logger, now}) -> Conditions
 *     reads      {readServiceConditions} | null: the one read it is handed (src/app.js over src/sfx-api/operations.js),
 *                null while SideFX sign-in is off. A read function only: nothing here can reach an admission (X2).
 *     store      the content store: collection `evaluations`, create-only writes
 *     published  the outcome views lifecycle's published(contractId) (src/server/workbench/views.js)
 *   conditions.serviceLevels(r, {tab, service}) -> workbench/operations/health#/$defs/serviceLevels
 *   conditions.signal(r, signalId) -> workbench/operations/health#/$defs/signal, or null (404) when the read answered and
 *     names no such signal
 *   conditions.keepEvaluation(r, {runId, digest, service, window?, record, measures?}) -> 'kept' | 'too-large'
 * Bounds: policy.operations (signalsShown, recordMaxBytes, readCacheSeconds, capturesShown). Logs name services, signal
 * ids, sequences and dispositions only, never a record (RI16).
 */
import { ContentConflictError } from '../../store/content/documents.js';
import { createComposeRecords } from './compose-records.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {import('../../sfx-api/operations.js').OperationsRead} OperationsRead */
/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/** @typedef {'objectives'|'signals'|'measures'} ServiceLevelsTab */
/**
 * @typedef {{
 *   serviceLevels: (r: OpsRequest, at: {tab: ServiceLevelsTab, service?: string}) => Promise<Record<string, any>>,
 *   signal: (r: OpsRequest, signalId: string) => Promise<Record<string, any> | null>,
 *   keepEvaluation: (r: OpsRequest, answer: {runId: string, digest: string, service: string, window?: {from: string, to: string}, record: Record<string, any>, measures?: Record<string, any>}) => Promise<'kept'|'too-large'>,
 * }} Conditions
 */
/**
 * A page's read as the frame states it (workbench/operations/health readBlock): ok with when, or the read's state; an
 * unavailable read carries this person's last answer, said to be the last read (6.4 Unavailable).
 * @typedef {{state: string, at?: string, lastReadAt?: string, body?: Record<string, any>}} PersonRead
 */
/** @typedef {(contractId: string) => Promise<any>} PublishedView */

const COLLECTION = /** @type {const} */ ('evaluations');

/**
 * The state of a block that needs the read, before it is made: SideFX sign-in off, or no session of the person's own.
 * @param {OpsRequest} r @param {unknown} reads
 * @returns {'disabled'|'needs-identity'|null}
 */
export const unreadable = (r, reads) => (!r.enabled || !reads ? 'disabled' : !r.principalId || !r.token ? 'needs-identity' : null);

/** A read's disposition as a block's state (6.4). @param {OperationsRead} read */
export const stateOfRead = (read) => (read.kind === 'answer' ? 'ok' : read.kind === 'not-published' ? 'not-published' : read.kind === 'not-found' ? 'none' : 'unavailable');

/**
 * One person's reads (RD7, 6.4): an answer is reused for that person only within the cache interval and remembered as
 * their last read; a read that fails answers that last read, said to be the last read and when, never as current. A
 * failure is never cached, so the next view reads again. Nothing is shared between people.
 * @param {{now: () => number, cacheSeconds: number}} o
 */
export function personReads({ now, cacheSeconds }) {
  /** @type {Map<string, {t: number, at: string, body: Record<string, any>}>} */
  const answers = new Map();
  return {
    /**
     * @param {string} key the person and what was read
     * @param {() => Promise<OperationsRead>} read
     * @returns {Promise<PersonRead & {kind: OperationsRead['kind']}>}
     */
    async get(key, read) {
      const hit = answers.get(key);
      if (hit && now() - hit.t < cacheSeconds * 1000) return { kind: 'answer', state: 'ok', at: hit.at, body: hit.body };
      const got = await read();
      if (got.kind === 'answer') {
        const at = new Date(now()).toISOString();
        answers.set(key, { t: now(), at, body: got.body });
        return { kind: 'answer', state: 'ok', at, body: got.body };
      }
      const state = stateOfRead(got);
      if (state === 'unavailable' && hit) return { kind: got.kind, state, lastReadAt: hit.at, body: hit.body };
      return { kind: got.kind, state };
    },
  };
}

/** The read block the page states (no body). @param {PersonRead} p */
export const readBlockOf = (p) => ({ state: p.state, ...(p.at ? { at: p.at } : {}), ...(p.lastReadAt ? { lastReadAt: p.lastReadAt } : {}) });

/**
 * Records drawn through their published views (RD5), each within policy.operations.recordMaxBytes: a record past the bound
 * is not drawn (X4) and its slot answers null, so the page says so and shows its digest.
 * @param {{policy: import('../../policy/workbench.js').WorkbenchPolicy, published?: PublishedView}} deps
 */
export function recordDrawer({ policy, published }) {
  const { modelsOf } = createComposeRecords({ policy, published });
  /**
   * @param {any[]} records @param {string} principalId
   * @returns {Promise<(OutcomeModel | null)[]>}
   */
  return async (records, principalId) => {
    const fits = records.map((x) => Buffer.byteLength(JSON.stringify(x)) <= policy.operations.recordMaxBytes);
    const models = await modelsOf(records.filter((_, i) => fits[i]), principalId);
    let n = 0;
    return fits.map((ok) => (ok ? models[n++] : null));
  };
}

/** The status a record's published view gives it (V7), when it is drawn through one. @param {OutcomeModel | null | undefined} m */
export const statusOf = (m) => (m && m.kind === 'view' && m.status ? { status: m.status } : {});

/**
 * @param {{
 *   reads: {readServiceConditions: import('../../sfx-api/operations.js').OperationsReads['readServiceConditions']} | null,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   published?: PublishedView,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Conditions}
 */
export function createConditions({ reads, store, published, policy, logger, now }) {
  const ops = policy.operations;
  const draw = recordDrawer({ policy, published });
  const memo = personReads({ now, cacheSeconds: ops.readCacheSeconds });

  /** @param {OpsRequest} r @returns {Promise<PersonRead>} */
  async function readFor(r) {
    const blocked = unreadable(r, reads);
    if (blocked) return { state: blocked };
    const token = /** @type {string} */ (r.token);
    return memo.get(`${r.principalId}|conditions`, () => /** @type {NonNullable<typeof reads>} */ (reads).readServiceConditions({ token }));
  }

  /** Every kept evaluation, by service, newest first. @returns {Promise<Map<string, any[]>>} */
  async function keptByService() {
    /** @type {Map<string, any[]>} */
    const out = new Map();
    for (const { doc } of await store.list(COLLECTION)) out.set(doc.service, [...(out.get(doc.service) ?? []), doc]);
    for (const list of out.values()) list.sort((a, b) => b.sequence - a.sequence);
    return out;
  }

  /** Whose read a kept evaluation is (6.4 As read). @param {OpsRequest} r @param {any} doc */
  const asReadOf = (r, doc) => ({
    capturedBy: doc.capturedBy,
    readAt: doc.readAt,
    digest: doc.digest,
    ...(r.principalId && doc.capturedBy.principalId === r.principalId.toLowerCase() ? { own: /** @type {const} */ (true) } : {}),
  });

  /** A signal of the read as the frame draws it (RI1, RI13), with its status and, when given, its record as drawn. @param {any} g @param {OutcomeModel | null} [model] @param {boolean} [withModel] */
  const rowOf = (g, model, withModel = false) => ({
    signalId: g.signalId,
    kind: g.kind,
    cohort: g.cohort,
    source: g.source,
    sourceIdentity: g.sourceIdentity,
    observedAt: g.observedAt,
    ...(g.lastNotifiedAt ? { lastNotifiedAt: g.lastNotifiedAt } : {}),
    notifications: g.notifications,
    ...(g.conditionId ? { conditionId: g.conditionId } : {}),
    ...(g.incidentId ? { incidentId: g.incidentId } : {}),
    ...(g.digest ? { digest: g.digest } : {}),
    ...statusOf(model),
    ...(withModel && model ? { model } : {}),
  });

  /** A service's observed fact (3.4). @param {any} s */
  const factsOf = (s) => ({ observed: s.observed, ...(s.observed === false ? { since: s.since } : {}) });

  /**
   * The Objectives section: the latest kept evaluation of the service, drawn through its record's view (GD10).
   * @param {OpsRequest} r @param {any[]} kept @param {boolean} active
   */
  async function objectivesOf(r, kept, active) {
    const evaluate = { state: 'not-declared' };
    const latest = kept[0];
    if (!latest) return { state: 'not-declared', evaluate };
    if (!active) return { state: 'as-read', kept: kept.length, evaluate };
    const [model] = await draw([latest.record], /** @type {string} */ (r.principalId ?? ''));
    return {
      state: 'as-read',
      kept: kept.length,
      evaluate,
      evaluation: {
        sequence: latest.sequence,
        runId: latest.runId,
        asRead: asReadOf(r, latest),
        ...(latest.window ? { window: latest.window } : {}),
        ...(model ? { model } : {}),
      },
    };
  }

  /** The Measures section: the six of the latest kept evaluation that answers them, and each kept one over time (RI15). @param {OpsRequest} r @param {any[]} kept */
  function measuresOf(r, kept) {
    if (!kept.length) return { state: 'not-declared' };
    const history = kept.slice(0, ops.capturesShown).map((doc) => ({ sequence: doc.sequence, readAt: doc.readAt, ...(doc.window ? { window: doc.window } : {}), ...(doc.measures ? { measures: doc.measures } : {}) }));
    const latest = kept.find((doc) => doc.measures);
    if (!latest) return { state: 'none', history };
    return { state: 'as-read', asRead: asReadOf(r, latest), sequence: latest.sequence, ...(latest.window ? { window: latest.window } : {}), measures: latest.measures, history };
  }

  return {
    async serviceLevels(r, { tab, service }) {
      const read = await readFor(r);
      const kept = await keptByService();
      const covered = /** @type {any[]} */ (read.body?.services ?? []);
      const known = (/** @type {string | undefined} */ key) => Boolean(key) && (covered.some((s) => s.service === key) || kept.has(/** @type {string} */ (key)));
      const chosen = service && known(service) ? service : covered[0]?.service ?? [...kept.keys()].sort()[0];
      const s = covered.find((x) => x.service === chosen);
      const evaluations = chosen ? kept.get(chosen) ?? [] : [];
      const viewer = /** @type {string} */ (r.principalId ?? '');

      // The services the read covers (U20), each with its observed fact (RI5).
      const services = read.body
        ? covered.length
          ? { state: 'ok', items: covered.slice(0, 200).map((x) => ({ service: x.service, facts: factsOf(x), ...(x.service === chosen ? { selected: /** @type {const} */ (true) } : {}) })) }
          : { state: 'none' }
        : { state: read.state };

      // The selected service's condition and, on the Signals tab, its signals and channels (screens 1, 2).
      /** @type {Record<string, any>} */
      let condition = { state: read.body ? (s ? 'none' : 'none') : read.state };
      /** @type {Record<string, any>} */
      let signals = { state: read.body ? 'none' : read.state, channels: { state: read.body ? 'none' : read.state } };
      if (s) {
        const all = /** @type {any[]} */ (s.signals).slice().sort((a, b) => String(b.observedAt).localeCompare(String(a.observedAt)));
        const shown = tab === 'signals' ? all.slice(0, ops.signalsShown) : [];
        const channels = tab === 'signals' ? /** @type {any[]} */ (s.channels ?? []) : [];
        const condRecord = s.condition?.record;
        const models = await draw([...(condRecord ? [condRecord] : []), ...shown.map((g) => g.record), ...channels.map((c) => c.record)], viewer);
        const condModel = condRecord ? models.shift() : null;
        const sigModels = models.slice(0, shown.length);
        const chanModels = models.slice(shown.length);
        const restsOn = s.conditionId ? all.filter((g) => g.conditionId === s.conditionId).map((g) => ({ signalId: g.signalId, kind: g.kind })) : [];
        condition = {
          state: s.observed === false ? 'unobserved' : s.condition ? 'ok' : 'none',
          facts: factsOf(s),
          ...(s.conditionId ? { conditionId: s.conditionId } : {}),
          ...(restsOn.length ? { restsOn } : {}),
          ...(condModel ? { model: condModel } : {}),
        };
        signals = {
          state: s.observed === false ? 'unobserved' : all.length ? 'ok' : 'none',
          ...(s.observed === false ? { since: s.since } : {}),
          ...(s.observed !== false && tab === 'signals' && all.length ? { items: shown.map((g, i) => rowOf(g, sigModels[i])) } : {}),
          ...(s.observed !== false && tab === 'signals' && all.length > shown.length ? { more: all.length - shown.length } : {}),
          channels: (s.channels ?? []).length
            ? { state: 'ok', ...(channels.length ? { items: chanModels.flatMap((m) => (m ? [{ model: m }] : [])) } : {}) }
            : { state: 'none' },
        };
      }

      const objectives = await objectivesOf(r, evaluations, tab === 'objectives');
      return {
        tab,
        ...(chosen ? { service: chosen } : {}),
        read: readBlockOf(read),
        services,
        condition,
        objectives,
        signals,
        measures: tab === 'measures' ? measuresOf(r, evaluations) : { state: evaluations.some((d) => d.measures) ? 'as-read' : evaluations.length ? 'none' : 'not-declared' },
      };
    },

    async signal(r, signalId) {
      const read = await readFor(r);
      if (!read.body) return { signalId, state: read.state, ...(read.state === 'unavailable' ? { read: readBlockOf(read) } : {}) };
      const all = /** @type {any[]} */ (read.body.services).flatMap((s) => /** @type {any[]} */ (s.signals).map((g) => ({ s, g })));
      const found = all.find((x) => x.g.signalId === signalId);
      // Not in this person's last read either: the read's state alone, never an empty last read.
      if (!found) return read.state === 'ok' ? null : { signalId, state: read.state, read: { state: read.state } };
      const { s, g } = found;
      const byId = new Map(all.map((x) => [x.g.signalId, x.g]));
      const pairIds = /** @type {string[]} */ (g.correlatedWith ?? []).slice(0, 50);
      const pairOf = pairIds.map((id) => byId.get(id));
      const also = all.filter((x) => x.g.signalId !== signalId && !pairIds.includes(x.g.signalId) && (x.g.correlatedWith ?? []).includes(signalId)).slice(0, 50).map((x) => x.g);
      const isCurrent = Boolean(g.conditionId && s.conditionId === g.conditionId && s.condition);
      const records = [g.record, ...pairOf.filter(Boolean).map((x) => x.record), ...also.map((x) => x.record), ...(isCurrent ? [s.condition.record] : [])];
      const models = await draw(records, /** @type {string} */ (r.principalId ?? ''));
      let n = 1;
      const pair = pairIds.map((id, i) => (pairOf[i] ? { signalId: id, signal: rowOf(pairOf[i], models[n++], true) } : { signalId: id }));
      const alsoRows = also.map((x) => rowOf(x, models[n++], true));
      const condModel = isCurrent ? models[n] : null;
      return {
        signalId,
        state: read.state,
        service: s.service,
        read: readBlockOf(read),
        facts: factsOf(s),
        signal: rowOf(g, models[0], true),
        ...(pair.length ? { pair } : {}),
        classified: isCurrent
          ? { state: 'ok', conditionId: g.conditionId, ...(g.incidentId ? { incidentId: g.incidentId } : {}), ...(condModel ? { model: condModel } : {}) }
          : { state: 'none', ...(g.conditionId ? { conditionId: g.conditionId } : {}) },
        ...(alsoRows.length ? { also: alsoRows } : {}),
      };
    },

    async keepEvaluation(r, answer) {
      if (Buffer.byteLength(JSON.stringify(answer.record)) > ops.recordMaxBytes) {
        logger.warn('workbench evaluation not kept', { service: answer.service, runId: answer.runId, disposition: 'too-large' });
        return 'too-large';
      }
      for (let attempt = 1; ; attempt++) {
        const existing = await store.list(COLLECTION, { prefix: `${answer.service}.` });
        const sequence = existing.filter(({ doc }) => doc.service === answer.service).reduce((n, { doc }) => Math.max(n, doc.sequence + 1), 0);
        const doc = {
          id: `${answer.service}.${sequence}`,
          service: answer.service,
          sequence,
          runId: answer.runId,
          readAt: new Date(now()).toISOString(),
          digest: answer.digest,
          capturedBy: { principalId: /** @type {string} */ (r.principalId).toLowerCase(), name: r.viewer.name.slice(0, 100) },
          ...(answer.window ? { window: answer.window } : {}),
          record: answer.record,
          ...(answer.measures ? { measures: answer.measures } : {}),
        };
        try {
          await store.put(COLLECTION, doc.id, doc, { ifMatch: null });
          logger.info('workbench evaluation kept', { service: doc.service, sequence, runId: doc.runId });
          return 'kept';
        } catch (err) {
          if (!(err instanceof ContentConflictError) || attempt >= 3) throw err;
        }
      }
    },
  };
}
