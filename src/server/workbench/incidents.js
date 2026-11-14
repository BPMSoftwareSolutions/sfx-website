// @ts-check
/**
 * Incidents (docs/incident-operations-plan.md 7.2, 7.3, 7.4, RD6, RD7, IN2, RV2, RS2; screens 4 to 13, 17, 22): the
 * incident track's server module. A STUB at the foundation, already truthful (6.4) and already Ring 0 where it keeps
 * anything: no incident read is published (U19), so the tab and an incident's page say not published, and a closed
 * incident kept earlier renders as read. The incident track builds its sections from here.
 *
 *   RD7  an active incident is read with the viewer's own bearer when its page is viewed or polled, reused for that
 *        person only within policy.operations.readCacheSeconds (never another person's read); once the read's own member
 *        says it closed, each read of it is kept create-only under <incident id>.<sequence> (workbench/incident-capture),
 *        with whose read it was, when, and the answer's digest (RI2, RI7). The page renders the latest.
 *   GD9  the state answer is a revision and whether the read held, nothing else (workbench/incident-state).
 *   RI2  the propose post puts one declared act into the viewer's own conversation as a turn waiting for approval,
 *        through proposeTurn (src/server/workbench/service.js): it admits nothing. No act is declared yet.
 *   6.7  "from anywhere": the pill and the palette show the viewer's own last read, with when: never a live probe.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createIncidents({reads, store, proposeTurn, policy, logger, now}) -> Incidents
 *     reads        {readIncidents, readIncident} | null: read functions only (X2 by injection), null while sign-in is off
 *     store        the content store: collection `incidents` (workbench/incident-capture), create-only writes
 *     proposeTurn  service.proposeTurn: proposes a ready turn, admits nothing
 *   incidents.list(r) -> workbench/operations/incident#/$defs/incidents
 *   incidents.page(r, incidentId, tab) -> workbench/operations/incident#/$defs/incident, or null (404: the read answered not found)
 *   incidents.state(r, incidentId) -> workbench/incident-state, or null (404)
 *   incidents.propose(r, incidentId, {act, action}) -> {notice: 'act-proposed', conversationId} | {notice: <a query/workbench notice>}
 *   incidents.navOf(r) -> workbench/operations/incident#/$defs/nav (admin.js asks only for a viewer holding the incidents role)
 *   incidents.aboutOf(turn) -> workbench/operations/incident#/$defs/about | undefined (a stored turn's about)
 *   incidents.startedFromOf(doc) -> workbench/operations/incident#/$defs/startedFrom | undefined
 *   incidents.keptRecords(r) -> [{ref, incidentId, at, record}] every record of the kept incidents (the views track's
 *     preview samples, 4.5's V8 row; ref: workbench/operations-defs keptRecordRef)
 */
import { ContentConflictError } from '../../store/content/documents.js';
import { stateOfRead, unreadable } from './conditions.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {import('../../sfx-api/operations.js').OperationsReads} OperationsReads */
/** @typedef {import('../../sfx-api/operations.js').OperationsRead} OperationsRead */
/** @typedef {'overview'|'impact'|'response'|'communications'|'recovery'|'learning'|'data'} IncidentSection */
/**
 * @typedef {{
 *   list: (r: OpsRequest) => Promise<Record<string, any>>,
 *   page: (r: OpsRequest, incidentId: string, tab: IncidentSection) => Promise<Record<string, any> | null>,
 *   state: (r: OpsRequest, incidentId: string) => Promise<{revision: number, held: boolean} | null>,
 *   propose: (r: OpsRequest, incidentId: string, input: {act: string, action: string}) => Promise<{notice: string, conversationId?: string}>,
 *   navOf: (r: OpsRequest) => Promise<Record<string, any>>,
 *   aboutOf: (turn: any) => Record<string, any> | undefined,
 *   startedFromOf: (doc: any) => Record<string, any> | undefined,
 *   keptRecords: (r: OpsRequest) => Promise<{ref: string, incidentId: string, at: string, record: Record<string, any>}[]>,
 * }} Incidents
 */

const COLLECTION = /** @type {const} */ ('incidents');

/**
 * @param {{
 *   reads: Pick<OperationsReads, 'readIncidents'|'readIncident'> | null,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   proposeTurn: import('./service.js').WorkbenchService['proposeTurn'],
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {Incidents}
 */
export function createIncidents({ reads, store, proposeTurn, policy, logger, now }) {
  const ops = policy.operations;
  /** One person's reads of one incident, reused within readCacheSeconds (RD7): never another person's. @type {Map<string, {at: number, read: OperationsRead, digests: Set<string>}>} */
  const cache = new Map();
  /** Each person's last read of an active incident (6.7 "from anywhere"). @type {Map<string, {incidentId: string, at: string, facts: Record<string, any>, title?: string}>} */
  const lastRead = new Map();

  /** The facts of 3.4 an answer or a capture carries. @param {Record<string, any>} b */
  const factsOf = (b) => ({ observed: b.observed, ...(b.observed === false && b.since ? { since: b.since } : {}), closed: b.closed, restorationVerified: b.restorationVerified });

  /** Every kept read of one incident, oldest first. @param {string} incidentId */
  const capturesOf = async (incidentId) => (await store.list(COLLECTION, { prefix: `${incidentId}.` })).map((row) => row.doc).filter((d) => d.incidentId === incidentId).sort((a, b) => a.sequence - b.sequence);

  /**
   * Keep one read of a closed incident, create-only (RI7): the next sequence; a key taken meanwhile is tried once more.
   * @param {OpsRequest} r @param {Record<string, any>} body @param {string} digest
   */
  async function keep(r, body, digest) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const kept = await capturesOf(body.incidentId);
      if (kept.some((c) => c.digest === digest && c.capturedBy.principalId === r.principalId)) return;
      const sequence = kept.length ? kept[kept.length - 1].sequence + 1 : 0;
      const records = /** @type {any[]} */ (body.records).filter((x) => Buffer.byteLength(JSON.stringify(x.record)) <= ops.recordMaxBytes);
      const doc = {
        id: `${body.incidentId}.${sequence}`,
        incidentId: body.incidentId,
        sequence,
        service: body.service,
        cohort: body.cohort,
        observed: body.observed,
        ...(body.observed === false ? { since: body.since } : {}),
        closed: true,
        restorationVerified: body.restorationVerified,
        readAt: new Date(now()).toISOString(),
        digest,
        capturedBy: { principalId: /** @type {string} */ (r.principalId), name: r.viewer.name },
        ...(Number.isSafeInteger(body.revision) ? { revision: body.revision } : {}),
        record: body.record,
        records: records.slice(0, ops.recordsKept),
        ...(records.length !== body.records.length || records.length > ops.recordsKept ? { truncated: true } : {}),
      };
      try {
        await store.put(COLLECTION, doc.id, doc, { ifMatch: null });
        logger.info('workbench incident kept', { incidentId: doc.incidentId, sequence });
        return;
      } catch (err) {
        if (!(err instanceof ContentConflictError)) throw err;
      }
    }
  }

  /** One read of one incident for this person, reused within readCacheSeconds. @param {OpsRequest} r @param {string} incidentId */
  async function readFor(r, incidentId) {
    const key = `${r.principalId}|${incidentId}`;
    const hit = cache.get(key);
    if (hit && now() - hit.at < ops.readCacheSeconds * 1000) return hit;
    const read = await /** @type {NonNullable<typeof reads>} */ (reads).readIncident({ token: /** @type {string} */ (r.token), incidentId });
    const digests = hit?.digests ?? new Set();
    if (read.kind === 'answer') {
      digests.add(read.digest);
      if (read.body.closed === true) await keep(r, read.body, read.digest);
      else lastRead.set(/** @type {string} */ (r.principalId), { incidentId, at: new Date(now()).toISOString(), facts: factsOf(read.body) });
    }
    const entry = { at: now(), read, digests };
    cache.set(key, entry);
    return entry;
  }

  return {
    async list(r) {
      const kept = new Map();
      for (const row of await store.list(COLLECTION)) kept.set(row.doc.incidentId, row.doc);
      const closed = [...kept.values()].slice(0, ops.incidentsShown).map((c) => ({
        incidentId: c.incidentId, service: c.service, cohort: c.cohort, facts: factsOf(c),
        asRead: { capturedBy: c.capturedBy, readAt: c.readAt, digest: c.digest, ...(c.capturedBy.principalId === r.principalId ? { own: true } : {}) },
      }));
      const blocked = unreadable(r, reads);
      if (blocked) return { state: blocked, active: [], closed };
      const read = await /** @type {NonNullable<typeof reads>} */ (reads).readIncidents({ token: /** @type {string} */ (r.token) });
      if (read.kind !== 'answer') return { state: stateOfRead(read), active: [], closed };
      const active = /** @type {any[]} */ (read.body.incidents).filter((i) => !i.closed).slice(0, ops.incidentsShown).map((i) => ({ incidentId: i.incidentId, service: i.service, cohort: i.cohort, facts: factsOf(i) }));
      return { state: active.length || closed.length ? 'ok' : 'none', active, closed };
    },

    async page(r, incidentId, tab) {
      const base = { incidentId, tab, pollSeconds: ops.pollSeconds };
      const kept = await capturesOf(incidentId);
      const latest = kept[kept.length - 1];
      const asRead = latest ? { state: 'as-read', facts: factsOf(latest), cohort: latest.cohort, asRead: { capturedBy: latest.capturedBy, readAt: latest.readAt, digest: latest.digest, ...(latest.capturedBy.principalId === r.principalId ? { own: true } : {}) } } : null;
      const blocked = unreadable(r, reads);
      if (blocked) return { ...base, ...(asRead ?? { state: blocked }) };
      const { read } = await readFor(r, incidentId);
      if (read.kind === 'not-found') return asRead ? { ...base, ...asRead } : null;
      if (read.kind !== 'answer') return { ...base, ...(asRead ?? { state: stateOfRead(read) }) };
      if (read.body.closed === true) {
        const now_ = (await capturesOf(incidentId)).pop();
        return { ...base, ...(now_ ? { state: 'as-read', facts: factsOf(now_), cohort: now_.cohort, asRead: { capturedBy: now_.capturedBy, readAt: now_.readAt, digest: now_.digest, ...(now_.capturedBy.principalId === r.principalId ? { own: true } : {}) } } : { state: 'ok', facts: factsOf(read.body), cohort: read.body.cohort }) };
      }
      return { ...base, state: read.body.cohort === 'rehearsal' ? 'rehearsal' : 'ok', facts: factsOf(read.body), cohort: read.body.cohort };
    },

    async state(r, incidentId) {
      if (unreadable(r, reads)) return { revision: 0, held: false };
      const entry = await readFor(r, incidentId);
      if (entry.read.kind === 'not-found') return null;
      return { revision: entry.digests.size, held: entry.read.kind === 'answer' };
    },

    async propose(r, incidentId, { act, action }) {
      if (!r.principalId) return { notice: 'needs-identity' };
      // The act's payload comes from the response plan as read, never from the post (RI3); no act is declared yet, so
      // proposeTurn answers not-declared before the plan is consulted.
      const proposed = await proposeTurn(r.principalId, { action: { actionId: action, payload: { act } }, about: { incidentId }, incidentId, title: act });
      if (proposed.disposition === 'proposed') return { notice: 'act-proposed', conversationId: proposed.conversationId };
      return { notice: proposed.disposition === 'not-declared' ? 'not-declared' : proposed.disposition === 'conflict' ? 'conflict' : 'busy' };
    },

    async navOf(r) {
      const last = r.principalId ? lastRead.get(r.principalId) : undefined;
      return {
        ...(last && !last.facts.closed ? { pill: { incidentId: last.incidentId, facts: last.facts, at: last.at } } : {}),
        palette: [...(last && !last.facts.closed ? [{ kind: 'incident', incidentId: last.incidentId }] : []), { kind: 'service-levels' }],
      };
    },

    aboutOf: (turn) => (turn.about ? { incidentId: turn.about.incidentId } : undefined),
    startedFromOf: (doc) => (doc.incidentId ? { incidentId: doc.incidentId } : undefined),

    async keptRecords(r) {
      void r;
      /** @type {{ref: string, incidentId: string, at: string, record: Record<string, any>}[]} */
      const out = [];
      for (const { doc } of await store.list(COLLECTION)) {
        out.push({ ref: `${doc.id}.r0`, incidentId: doc.incidentId, at: doc.readAt, record: doc.record });
        doc.records.forEach((/** @type {any} */ x, /** @type {number} */ i) => out.push({ ref: `${doc.id}.r${i + 1}`, incidentId: doc.incidentId, at: doc.readAt, record: x.record }));
      }
      return out;
    },
  };
}

