// @ts-check
/**
 * Incidents (docs/incident-operations-plan.md 7.2, 7.3, 7.4, RD6, RD7, IN2, RV2, RS2; screens 4 to 13, 17, 22): the
 * incident track's server module. Truthful in every state (6.4) and Ring 0 where it keeps anything: no incident read is
 * published yet (U19), so in production the tab and an incident's page say not published, and a closed incident kept
 * earlier renders as read.
 *
 *   RD7  an active incident is read with the viewer's own bearer when its page is viewed or polled, reused for that
 *        person only within policy.operations.readCacheSeconds (never another person's read); once the read's own member
 *        says it closed, each read of it is kept create-only under <incident id>.<sequence> (workbench/incident-capture),
 *        with whose read it was, when, and the answer's digest (RI2, RI7). The page renders the latest. A read that fails
 *        shows this person's last read that held, as last read (6.4 Unavailable), never as current.
 *   GD9  the state answer is a revision and whether the read held, nothing else (workbench/incident-state).
 *   RI2  the propose post puts one act the response plan permits into the viewer's own conversation as a turn waiting for
 *        approval, through proposeTurn (src/server/workbench/service.js): it admits nothing. The act is named by its
 *        identity; whether it may be proposed (it needs a person's approval, and a declared action pins its capability)
 *        and what the turn carries come from the read and the policy, never from the post (RI3). No act is declared yet.
 *   RI12 each record is drawn through the outcome view published for its contract, or generically, with its exact data
 *        one tab away (src/server/workbench/compose-records.js, W10), and placed in its section by its part of the
 *        circuit as answered (external/sfx-api/incident part): no code here names a record's contract, a capability or a
 *        state code. The frame reads only the members the read contract pins: identities, times, the title and the
 *        accountable owner as answered, the acts by identity, and the three facts of 3.4.
 *   6.7  "from anywhere": the pill and the palette show the viewer's own last read, with when: never a live probe.
 *   RI16 a log line names identifiers and dispositions only.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createIncidents({reads, store, proposeTurn, policy, logger, now, published?}) -> Incidents
 *     reads        {readIncidents, readIncident} | null: read functions only (X2 by injection), null while sign-in is off
 *     store        the content store: collection `incidents` (workbench/incident-capture), create-only writes
 *     proposeTurn  service.proposeTurn: proposes a ready turn, admits nothing
 *     published    the published outcome view for a contract id (views.js lifecycle.published); without it every record
 *                  is drawn generically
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
import { createComposeRecords } from './compose-records.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {import('../../sfx-api/operations.js').OperationsReads} OperationsReads */
/** @typedef {import('../../sfx-api/operations.js').OperationsRead} OperationsRead */
/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/** @typedef {'overview'|'impact'|'response'|'communications'|'recovery'|'learning'|'data'} IncidentSection */
/** @typedef {'condition'|'signal'|'impact'|'protocol'|'plan'|'act'|'communication'|'restoration'|'learning'} Part */
/**
 * @typedef {{
 *   list: (r: OpsRequest) => Promise<Record<string, any>>,
 *   page: (r: OpsRequest, incidentId: string, tab: IncidentSection) => Promise<Record<string, any> | null>,
 *   state: (r: OpsRequest, incidentId: string) => Promise<{revision: number, held: boolean} | null>,
 *   propose: (r: OpsRequest, incidentId: string, input: {act: string, action: string}) => Promise<{notice: string, conversationId?: string}>,
 *   navOf: (r: OpsRequest) => Promise<Record<string, any>>,
 *   aboutOf: (turn: any, linked?: boolean) => Record<string, any> | undefined,
 *   startedFromOf: (doc: any, linked?: boolean) => Record<string, any> | undefined,
 *   keptRecords: (r: OpsRequest) => Promise<{ref: string, incidentId: string, at: string, record: Record<string, any>}[]>,
 * }} Incidents
 */

const COLLECTION = /** @type {const} */ ('incidents');

/**
 * Which sections draw a record of each part of the circuit (the design's incident frame, in the circuit's order): the
 * overview stands on the condition and its signals; the response on the protocol, the plan and its acts; recovery sets
 * the acts' physical result beside the restoration assessment (RI6). The data section draws the incident's own record.
 * @type {Readonly<Record<IncidentSection, readonly Part[]>>}
 */
const SECTION_PARTS = Object.freeze({
  overview: ['condition', 'signal'],
  impact: ['impact'],
  response: ['protocol', 'plan', 'act'],
  communications: ['communication'],
  recovery: ['act', 'restoration'],
  learning: ['learning'],
  data: [],
});

/** A read's disposition as the page's state (6.4): an ended API session needs the person to sign in again. @param {OperationsRead} read */
const stateOf = (read) => (read.kind === 'answer' ? 'ok' : read.kind === 'not-published' ? 'not-published' : read.kind === 'ended' ? 'needs-identity' : 'unavailable');

/** Why nothing can be read for this request: sign-in off, or no SideFX session. @param {OpsRequest} r @param {unknown} reads */
const unreadable = (r, reads) => (!r.enabled || !reads ? 'disabled' : !r.principalId || !r.token ? 'needs-identity' : null);

/** The three facts of 3.4 an answer or a capture carries. @param {Record<string, any>} b */
const factsOf = (b) => ({ observed: b.observed, ...(b.observed === false && b.since ? { since: b.since } : {}), closed: b.closed, restorationVerified: b.restorationVerified });

/** RI8: the accountable owner as answered, or none named. @param {Record<string, any>} b */
const ownerOf = (b) => (b.owner && typeof b.owner.name === 'string' ? { state: 'named', name: b.owner.name } : { state: 'none' });

/** Whose read a kept capture is. @param {Record<string, any>} c @param {OpsRequest} r */
const asReadOf = (c, r) => ({ capturedBy: c.capturedBy, readAt: c.readAt, digest: c.digest, ...(r.principalId && c.capturedBy.principalId === r.principalId ? { own: true } : {}) });

/** A record's summary: the status blocks its view resolved (V7), or that it has none. @param {OutcomeModel} m */
function summaryOf(m) {
  if (m.kind === 'view') return { kind: 'view', contractId: m.contractId, view: m.view, ...(m.status ? { status: m.status } : {}), blocks: m.blocks.filter((b) => b.primitive === 'status') };
  if (m.kind === 'mismatch' || m.kind === 'generic') return { kind: m.kind, ...(m.contractId ? { contractId: m.contractId } : {}) };
  return { kind: 'generic' };
}

/**
 * @param {{
 *   reads: Pick<OperationsReads, 'readIncidents'|'readIncident'> | null,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   proposeTurn: import('./service.js').WorkbenchService['proposeTurn'],
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 *   published?: import('./compose-records.js').PublishedView,
 *   conversations?: (principalId: string) => Promise<any[]>,
 *   latestRehearsal?: (principalId: string) => string | undefined,
 * }} deps
 * @returns {Incidents}
 */
export function createIncidents({ reads, store, proposeTurn, policy, logger, now, published, conversations, latestRehearsal }) {
  const ops = policy.operations;
  const drawing = createComposeRecords({ policy, ...(published ? { published } : {}) });
  /**
   * One person's reads of one incident, reused within readCacheSeconds (RD7): never another person's. last: their last
   * read that held, shown as last read when a later one fails.
   * @type {Map<string, {at: number, read: OperationsRead, digests: Set<string>, last?: {body: Record<string, any>, digest: string, at: number}}>}
   */
  const cache = new Map();
  /** Each person's last read of an active incident (6.7 "from anywhere"). @type {Map<string, {incidentId: string, at: string, facts: Record<string, any>, title?: string}>} */
  const lastRead = new Map();

  /** The declared action that pins a capability, if any (policy/workbench actions, RI3). @param {string} capability */
  const actionFor = (capability) => Object.entries(/** @type {Record<string, {capability: string}>} */ (policy.actions)).find(([, a]) => a.capability === capability)?.[0];

  /** A record within its bound (policy operations.recordMaxBytes), checked before it is used or kept. @param {unknown} record */
  const withinBound = (record) => Buffer.byteLength(JSON.stringify(record)) <= ops.recordMaxBytes;

  /** Every kept read of one incident, oldest first. @param {string} incidentId */
  const capturesOf = async (incidentId) => (await store.list(COLLECTION, { prefix: `${incidentId}.` })).map((row) => row.doc).filter((d) => d.incidentId === incidentId).sort((a, b) => a.sequence - b.sequence);

  /**
   * Keep one read of a closed incident, create-only (RI7): the next sequence; a key taken meanwhile is tried again. The
   * same person's read of the same answer is kept once.
   * @param {OpsRequest} r @param {Record<string, any>} body @param {string} digest
   */
  async function keep(r, body, digest) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const kept = await capturesOf(body.incidentId);
      if (kept.some((c) => c.digest === digest && c.capturedBy.principalId === r.principalId)) return;
      const sequence = kept.length ? kept[kept.length - 1].sequence + 1 : 0;
      const bounded = /** @type {any[]} */ (body.records).filter((x) => withinBound(x.record));
      const records = bounded.slice(0, ops.recordsKept).map((x) => ({ part: x.part, ...(x.id ? { id: x.id } : {}), ...(x.digest ? { digest: x.digest } : {}), record: x.record }));
      const doc = {
        id: `${body.incidentId}.${sequence}`,
        incidentId: body.incidentId,
        sequence,
        service: body.service,
        cohort: body.cohort,
        ...(body.title ? { title: body.title } : {}),
        ...(body.owner?.name ? { owner: { name: body.owner.name } } : {}),
        observed: body.observed,
        ...(body.observed === false ? { since: body.since } : {}),
        closed: true,
        restorationVerified: body.restorationVerified,
        ...(body.establishedAt ? { establishedAt: body.establishedAt } : {}),
        ...(body.closedAt ? { closedAt: body.closedAt } : {}),
        readAt: new Date(now()).toISOString(),
        digest,
        capturedBy: { principalId: /** @type {string} */ (r.principalId), name: r.viewer.name },
        ...(Number.isSafeInteger(body.revision) ? { revision: body.revision } : {}),
        record: body.record,
        records,
        ...(body.obligations?.length ? { obligations: body.obligations.map((/** @type {any} */ o) => ({ runId: o.runId })) } : {}),
        acts: (body.acts ?? []).map((/** @type {any} */ a) => ({ actId: a.actId, ...(a.label ? { label: a.label } : {}), capability: a.capability, delegated: a.delegated })),
        ...(bounded.length !== body.records.length || bounded.length > ops.recordsKept ? { truncated: true } : {}),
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
    let last = hit?.last;
    const person = /** @type {string} */ (r.principalId);
    if (read.kind === 'answer') {
      digests.add(read.digest);
      last = { body: read.body, digest: read.digest, at: now() };
      if (read.body.closed === true) {
        await keep(r, read.body, read.digest);
        if (lastRead.get(person)?.incidentId === incidentId) lastRead.delete(person);
      } else {
        lastRead.set(person, { incidentId, at: new Date(now()).toISOString(), facts: factsOf(read.body), ...(read.body.title ? { title: read.body.title } : {}) });
      }
    }
    const entry = { at: now(), read, digests, ...(last ? { last } : {}) };
    cache.set(key, entry);
    return entry;
  }

  /** What an act's card names, as the plan answered it (RI3). @param {Record<string, any>} a */
  const actFacts = (a) => ({ ...(a.on ? { on: a.on } : {}), ...(a.effect ? { effect: a.effect } : {}), ...(a.mayRepeat ? { mayRepeat: a.mayRepeat } : {}), ...(a.planDigest ? { planDigest: a.planDigest } : {}) });

  /**
   * What a section draws of an answer or a kept capture (both carry the members the frame reads): the frame's members,
   * the incident's own record summarized by its view, and the section's records through their views.
   * @param {OpsRequest} r @param {Record<string, any>} src a read's body or a capture @param {IncidentSection} tab
   * @param {{offer: boolean}} o offer: the acts may be proposed (a current read of an active incident)
   */
  async function contentOf(r, src, tab, { offer }) {
    const all = /** @type {any[]} */ (src.records ?? []);
    const shown = all.filter((x) => withinBound(x.record));
    const parts = SECTION_PARTS[tab];
    const inSection = shown.filter((x) => parts.includes(x.part));
    const [incident, ...models] = await drawing.modelsOf([src.record, ...inSection.map((x) => x.record)], r.principalId ?? '');
    // 6.7: the viewer's own conversations only (W6): those started from this incident, and the turn a request ran in.
    const docs = r.principalId && conversations ? await conversations(r.principalId) : [];
    const turnOf = (/** @type {string} */ runId) => { for (const doc of docs) for (const t of doc.turns) if (t.runId === runId) return { conversationId: doc.conversationId, turnId: t.turnId }; return undefined; };
    const started = docs.filter((doc) => doc.incidentId === src.incidentId).slice(0, 50).map((doc) => ({ conversationId: doc.conversationId, title: doc.title }));
    /** @type {Record<string, number>} */
    const counts = {};
    for (const [section, list] of Object.entries(SECTION_PARTS)) if (list.length && section !== 'overview') counts[section] = shown.filter((x) => list.includes(x.part)).length;
    return {
      facts: factsOf(src),
      cohort: src.cohort,
      service: src.service,
      ...(src.title ? { title: src.title } : {}),
      ...(src.establishedAt ? { establishedAt: src.establishedAt } : {}),
      ...(src.closedAt ? { closedAt: src.closedAt } : {}),
      owner: ownerOf(src),
      summary: summaryOf(incident),
      ...(tab === 'overview' || tab === 'data' ? { record: { model: incident } } : {}),
      ...(parts.length ? { records: inSection.map((x, i) => ({ part: x.part, ...(x.id ? { id: x.id } : {}), ...(x.digest ? { digest: x.digest } : {}), model: models[i] })) } : {}),
      ...(tab === 'response' ? {
        acts: /** @type {any[]} */ (src.acts ?? []).map((a) => {
          const action = offer && !a.delegated ? actionFor(a.capability) : undefined;
          return { actId: a.actId, ...(a.label ? { label: a.label } : {}), capability: a.capability, delegated: a.delegated, ...actFacts(a), ...(action ? { action } : {}) };
        }),
      } : {}),
      counts,
      ...(src.obligations?.length ? { obligations: /** @type {any[]} */ (src.obligations).slice(0, 200).map((o) => { const review = turnOf(o.runId); return { runId: o.runId, ...(review ? { review } : {}) }; }) } : {}),
      ...(started.length ? { conversations: started } : {}),
      ...(src.truncated || shown.length !== all.length ? { truncated: /** @type {const} */ (true) } : {}),
    };
  }

  /** The page from the latest kept read (as read, RD7). @param {OpsRequest} r @param {Record<string, any>} c @param {IncidentSection} tab */
  const fromKept = async (r, c, tab) => ({ state: 'as-read', ...(await contentOf(r, c, tab, { offer: false })), asRead: asReadOf(c, r) });

  /** One list row. @param {OpsRequest} r @param {Record<string, any>} i @param {OutcomeModel} model @param {Record<string, any>} [kept] */
  const rowOf = (r, i, model, kept) => ({
    incidentId: i.incidentId,
    service: i.service,
    cohort: i.cohort,
    facts: factsOf(i),
    ...(i.title ? { title: i.title } : {}),
    owner: ownerOf(i),
    ...(i.establishedAt ? { establishedAt: i.establishedAt } : {}),
    ...(i.closedAt ? { closedAt: i.closedAt } : {}),
    summary: summaryOf(model),
    ...(kept ? { asRead: asReadOf(kept, r) } : {}),
  });

  return {
    async list(r) {
      // Closed incidents as kept: each one's latest kept read.
      /** @type {Map<string, Record<string, any>>} */
      const latest = new Map();
      for (const { doc } of await store.list(COLLECTION)) if (!latest.has(doc.incidentId) || latest.get(doc.incidentId).sequence < doc.sequence) latest.set(doc.incidentId, doc);
      const keptRows = [...latest.values()].sort((a, b) => String(b.closedAt ?? b.readAt).localeCompare(String(a.closedAt ?? a.readAt))).slice(0, ops.incidentsShown);
      const blocked = unreadable(r, reads);
      const read = blocked ? null : await /** @type {NonNullable<typeof reads>} */ (reads).readIncidents({ token: /** @type {string} */ (r.token) });
      const answered = read?.kind === 'answer' ? /** @type {any[]} */ (read.body.incidents).filter((i) => withinBound(i.record)).slice(0, ops.incidentsShown) : [];
      // A closed incident the list answers and nobody kept yet shows as read now: opening it keeps it.
      const readClosed = answered.filter((i) => i.closed === true && !latest.has(i.incidentId));
      const readActive = answered.filter((i) => i.closed !== true);
      const models = await drawing.modelsOf([...keptRows, ...readClosed, ...readActive].map((i) => i.record), r.principalId ?? '');
      const rows = [
        ...keptRows.map((c, n) => rowOf(r, c, models[n], c)),
        ...readClosed.map((i, n) => rowOf(r, i, models[keptRows.length + n])),
        ...readActive.map((i, n) => rowOf(r, i, models[keptRows.length + readClosed.length + n])),
      ];
      const ofService = (/** @type {any} */ x) => x.cohort !== 'rehearsal';
      const closed = rows.slice(0, keptRows.length + readClosed.length);
      const active = rows.slice(keptRows.length + readClosed.length);
      const state = blocked ?? (read?.kind === 'answer' ? (active.some(ofService) ? 'ok' : 'none') : stateOf(/** @type {OperationsRead} */ (read)));
      return {
        state,
        ...(state === 'ok' || state === 'none' ? { readAt: new Date(now()).toISOString() } : {}),
        active: state === 'ok' ? active.filter(ofService) : [],
        closed: closed.filter(ofService),
        rehearsals: [...(state === 'ok' || state === 'none' ? active : []), ...closed].filter((x) => !ofService(x)),
      };
    },

    async page(r, incidentId, tab) {
      const base = { incidentId, tab, pollSeconds: ops.pollSeconds };
      const kept = await capturesOf(incidentId);
      const latest = kept[kept.length - 1];
      const blocked = unreadable(r, reads);
      if (blocked) return latest ? { ...base, ...(await fromKept(r, latest, tab)) } : { ...base, state: blocked };
      const entry = await readFor(r, incidentId);
      const { read } = entry;
      if (read.kind === 'not-found') return latest ? { ...base, ...(await fromKept(r, latest, tab)) } : null;
      if (read.kind === 'answer' && read.body.closed === true) {
        const now_ = (await capturesOf(incidentId)).pop();
        if (now_) return { ...base, ...(await fromKept(r, now_, tab)) };
      }
      if (read.kind === 'answer') {
        const content = await contentOf(r, read.body, tab, { offer: read.body.closed !== true });
        return { ...base, state: read.body.cohort === 'rehearsal' ? 'rehearsal' : 'ok', ...content, read: { at: new Date(entry.at).toISOString(), digest: read.digest, revision: entry.digests.size } };
      }
      // The read failed: the latest kept read if any, else this person's last read that held, shown as last read.
      if (latest) return { ...base, ...(await fromKept(r, latest, tab)) };
      const state = stateOf(read);
      if (state === 'unavailable' && entry.last) {
        const content = await contentOf(r, entry.last.body, tab, { offer: false });
        return { ...base, state, ...content, lastRead: { at: new Date(entry.last.at).toISOString(), digest: entry.last.digest, revision: entry.digests.size } };
      }
      return { ...base, state };
    },

    async state(r, incidentId) {
      if (unreadable(r, reads)) return { revision: 0, held: false };
      const entry = await readFor(r, incidentId);
      if (entry.read.kind === 'not-found') return (await capturesOf(incidentId)).length ? { revision: entry.digests.size, held: false } : null;
      return { revision: entry.digests.size, held: entry.read.kind === 'answer' };
    },

    async propose(r, incidentId, { act, action }) {
      if (!r.principalId) return { notice: 'needs-identity' };
      if (unreadable(r, reads)) return { notice: 'disabled' };
      // RI3: whether the act may be proposed, and what its turn carries, come from this person's read and the policy.
      const { read } = await readFor(r, incidentId);
      if (read.kind === 'not-found') return { notice: 'not-found' };
      if (read.kind !== 'answer') return { notice: read.kind === 'not-published' ? 'not-declared' : read.kind === 'ended' ? 'ended' : 'unavailable' };
      if (read.body.closed === true) return { notice: 'conflict' };
      const planned = /** @type {any[]} */ (read.body.acts ?? []).find((a) => a.actId === act);
      if (!planned || planned.delegated || !planned.input || actionFor(planned.capability) !== action) return { notice: 'not-declared' };
      // The payload is the declared input's values exactly as the plan answered them, with the approver's own principal
      // (the session's); the turn keeps what its card names about the act (operations-defs aboutAct).
      const payload = { ...planned.input, principalId: r.principalId };
      const about = { incidentId, act: { actId: planned.actId, ...(planned.label ? { label: planned.label } : {}), ...actFacts(planned) } };
      const proposed = await proposeTurn(r.principalId, { action: { actionId: action, payload }, about, incidentId, title: planned.label ?? act });
      logger.info('workbench incident act proposed', { incidentId, act, disposition: proposed.disposition });
      if (proposed.disposition === 'proposed') return { notice: 'act-proposed', conversationId: proposed.conversationId };
      return { notice: ['not-declared', 'conflict', 'limit-conversations', 'limit-turns'].includes(proposed.disposition) ? proposed.disposition : 'busy' };
    },

    async navOf(r) {
      const last = r.principalId ? lastRead.get(r.principalId) : undefined;
      const open = last && !last.facts.closed ? last : undefined;
      // 6.7: the latest rehearsal of the viewer's own last rehearsals read, never a live probe.
      const rehearsal = r.principalId && latestRehearsal ? latestRehearsal(r.principalId) : undefined;
      return {
        ...(open ? { pill: { incidentId: open.incidentId, facts: open.facts, at: open.at, ...(open.title ? { title: open.title } : {}) } } : {}),
        palette: [
          ...(open ? [{ kind: 'incident', incidentId: open.incidentId, ...(open.title ? { title: open.title } : {}) }] : []),
          { kind: 'service-levels' },
          ...(rehearsal ? [{ kind: 'rehearsal', rehearsalId: rehearsal }] : []),
        ],
      };
    },

    aboutOf: (turn, linked) => (turn?.about ? { incidentId: turn.about.incidentId, ...(turn.about.act ? { act: turn.about.act } : {}), ...(linked ? { linked: /** @type {const} */ (true) } : {}) } : undefined),
    startedFromOf: (doc, linked) => (doc?.incidentId ? { incidentId: doc.incidentId, ...(linked ? { linked: /** @type {const} */ (true) } : {}) } : undefined),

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
