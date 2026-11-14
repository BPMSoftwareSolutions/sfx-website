// @ts-check
/**
 * Incidents (docs/incident-operations-plan.md 7.2, 7.3, 7.4, RD6, RD7, IN2, RV2, RS2; screens 4 to 13, 17, 22): the
 * incident track's server module. Truthful in every state (6.4) and Ring 0 where it decides what is shown or proposed.
 * The incidents are the estate's: read-incident and list-incidents are declared estate query capabilities (3.5, U19),
 * never Host operations, so this module reads the store only (X2).
 *
 *   RD7  the Incidents tab and an incident's page render the latest kept outcome of an approved list-incidents or
 *        read-incident run (workbench/query-capture surfaces incidents and incident; ./captures.js), each saying whose
 *        approved run it was and how old. Refreshing is a new approved run; viewing or polling never admits one. No
 *        query capability is declared (the catalogue read of 2026-11-14), so with none kept each page says not declared
 *        with its request (U19) and nothing is offered.
 *   GD9  the state answer is a revision and whether a capture is held, nothing else (workbench/incident-state): the
 *        number of this incident's kept captures, read from the store, so a page polling it sees a capture an approved
 *        run kept and admits or reads nothing.
 *   RI2  the propose post puts one act the latest capture's response plan permits into the viewer's own conversation as a
 *        turn waiting for approval, through proposeTurn (src/server/workbench/service.js): it admits nothing. The act is
 *        named by its identity; whether it may be proposed (the incident is open, the act needs a person's approval, and
 *        a declared action pins its capability) and what the turn carries come from the capture and the policy, never
 *        from the post (RI3).
 *   RI12 each record is drawn through the outcome view published for its contract, or generically, with its exact data
 *        one tab away (src/server/workbench/compose-records.js, W10), and placed in its section by its part of the
 *        circuit as answered (workbench/query-capture part): no code here names a record's contract, a capability or a
 *        state code. The frame reads only the members the capture contract pins: identities, times, the title and the
 *        accountable owner as answered, the acts by identity, and the three facts of 3.4.
 *   6.7  "from anywhere": the pill and the palette show the latest capture of the viewer's own approved run, with when:
 *        never a live probe, never another person's.
 *   RI16 a log line names identifiers and dispositions only.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createIncidents({captures, proposeTurn, policy, logger, now, published?, conversations?, latestRehearsal?}) -> Incidents
 *     captures     the kept query outcomes (./captures.js): read from the store, never from the API
 *     proposeTurn  service.proposeTurn: proposes a ready turn, admits nothing
 *     published    the published outcome view for a contract id (views.js lifecycle.published); without it every record
 *                  is drawn generically
 *   incidents.list(r) -> workbench/operations/incident#/$defs/incidents
 *   incidents.page(r, incidentId, tab) -> workbench/operations/incident#/$defs/incident, or null (404: captures are kept
 *     and none names it)
 *   incidents.state(r, incidentId) -> workbench/incident-state, or null (404)
 *   incidents.propose(r, incidentId, {act, action}) -> {notice: 'act-proposed', conversationId} | {notice: <a query/workbench notice>}
 *   incidents.navOf(r) -> workbench/operations/incident#/$defs/nav (admin.js asks only for a viewer holding the incidents role)
 *   incidents.aboutOf(turn) -> workbench/operations/incident#/$defs/about | undefined (a stored turn's about)
 *   incidents.startedFromOf(doc) -> workbench/operations/incident#/$defs/startedFrom | undefined
 *   incidents.keptRecords(r) -> [{ref, incidentId, at, record}] every record of the kept incident captures (the views
 *     track's preview samples, 4.5's V8 row; ref: workbench/operations-defs keptRecordRef, <incident id>.<sequence>.r<n>)
 */
import { queryOf, shownOf } from './conditions.js';
import { createComposeRecords } from './compose-records.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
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

/** The three facts of 3.4 an outcome carries. @param {Record<string, any>} b */
const factsOf = (b) => ({ observed: b.observed, ...(b.observed === false && b.since ? { since: b.since } : {}), closed: b.closed, restorationVerified: b.restorationVerified });

/** RI8: the accountable owner as answered, or none named. @param {Record<string, any>} b */
const ownerOf = (b) => (b.owner && typeof b.owner.name === 'string' ? { state: 'named', name: b.owner.name } : { state: 'none' });

/** A record's summary: the status blocks its view resolved (V7), or that it has none. @param {OutcomeModel} m */
function summaryOf(m) {
  if (m.kind === 'view') return { kind: 'view', contractId: m.contractId, view: m.view, ...(m.status ? { status: m.status } : {}), blocks: m.blocks.filter((b) => b.primitive === 'status') };
  if (m.kind === 'mismatch' || m.kind === 'generic') return { kind: m.kind, ...(m.contractId ? { contractId: m.contractId } : {}) };
  return { kind: 'generic' };
}

/** Newest read first. @param {Record<string, any>} a @param {Record<string, any>} b */
const newestRead = (a, b) => String(b.readAt).localeCompare(String(a.readAt));

/**
 * @param {{
 *   captures: import('./captures.js').Captures,
 *   proposeTurn: import('./service.js').WorkbenchService['proposeTurn'],
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 *   published?: import('./compose-records.js').PublishedView,
 *   conversations?: (principalId: string) => Promise<any[]>,
 *   latestRehearsal?: (principalId: string) => Promise<string | undefined>,
 * }} deps
 * @returns {Incidents}
 */
export function createIncidents({ captures, proposeTurn, policy, logger, now, published, conversations, latestRehearsal }) {
  void now;
  const ops = policy.operations;
  const drawing = createComposeRecords({ policy, ...(published ? { published } : {}) });

  /** The declared action that pins a capability, if any (policy/workbench actions, RI3). @param {string} capability */
  const actionFor = (capability) => Object.entries(/** @type {Record<string, {capability: string}>} */ (policy.actions)).find(([, a]) => a.capability === capability)?.[0];

  /** A record within its bound (policy operations.recordMaxBytes), checked before it is drawn. @param {unknown} record */
  const withinBound = (record) => Buffer.byteLength(JSON.stringify(record)) <= ops.recordMaxBytes;

  /** Every incident capture's latest, by incident, newest read first. */
  async function latestByIncident() {
    /** @type {Map<string, Record<string, any>>} */
    const latest = new Map();
    for (const doc of await captures.list('incident')) if (!latest.has(doc.subject) || latest.get(doc.subject).sequence < doc.sequence) latest.set(doc.subject, doc);
    return [...latest.values()].sort(newestRead);
  }

  /**
   * Where an incident's page draws from: its own latest capture, else the latest list capture's row for it (its record,
   * without the records, acts and obligations a read of the incident answers).
   * @param {string} incidentId
   * @returns {Promise<{doc: Record<string, any>, src: Record<string, any>, revision: number} | null>}
   */
  async function sourceOf(incidentId) {
    const own = await captures.list('incident', incidentId);
    const doc = own[own.length - 1];
    if (doc) return { doc, src: doc.outcome, revision: own.length };
    const listed = await captures.latest('incidents');
    const row = listed ? /** @type {any[]} */ (listed.outcome.incidents).find((i) => i.incidentId === incidentId) : undefined;
    return listed && row ? { doc: listed, src: { ...row, records: [] }, revision: 0 } : null;
  }

  /** Whether any capture is kept that an incident's page could draw from. */
  const anyKept = async () => Boolean((await captures.latest('incidents')) || (await captures.list('incident')).length);

  /** What an act's card names, as the plan answered it (RI3). @param {Record<string, any>} a */
  const actFacts = (a) => ({ ...(a.on ? { on: a.on } : {}), ...(a.effect ? { effect: a.effect } : {}), ...(a.mayRepeat ? { mayRepeat: a.mayRepeat } : {}), ...(a.planDigest ? { planDigest: a.planDigest } : {}) });

  /**
   * What a section draws of a kept outcome: the frame's members, the incident's own record summarized by its view, and
   * the section's records through their views.
   * @param {OpsRequest} r @param {Record<string, any>} src the outcome @param {IncidentSection} tab
   * @param {{offer: boolean}} o offer: the acts may be proposed (the incident is open)
   */
  async function contentOf(r, src, tab, { offer }) {
    const all = /** @type {any[]} */ (src.records ?? []);
    const bounded = all.filter((x) => withinBound(x.record));
    const shown = bounded.slice(0, ops.recordsKept);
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
        acts: /** @type {any[]} */ (src.acts ?? []).slice(0, 50).map((a) => {
          const action = offer && !a.delegated ? actionFor(a.capability) : undefined;
          return { actId: a.actId, ...(a.label ? { label: a.label } : {}), capability: a.capability, delegated: a.delegated, ...actFacts(a), ...(action ? { action } : {}) };
        }),
      } : {}),
      counts,
      ...(src.obligations?.length ? { obligations: /** @type {any[]} */ (src.obligations).slice(0, 200).map((o) => { const review = turnOf(o.runId); return { runId: o.runId, ...(review ? { review } : {}) }; }) } : {}),
      ...(started.length ? { conversations: started } : {}),
      ...(shown.length !== all.length ? { truncated: /** @type {const} */ (true) } : {}),
    };
  }

  /** One list row. @param {OpsRequest} r @param {Record<string, any>} i @param {OutcomeModel} model @param {Record<string, any>} [kept] its own capture */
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
    ...(kept ? { asRead: captures.asReadOf(r, kept) } : {}),
  });

  return {
    async list(r) {
      const listed = await captures.latest('incidents');
      const own = await latestByIncident();
      // The latest list capture's rows, then each incident it does not name that a capture of its own holds (as kept).
      const rows = /** @type {any[]} */ (listed ? listed.outcome.incidents : []).filter((i) => withinBound(i.record)).slice(0, ops.incidentsShown);
      const names = new Set(rows.map((i) => i.incidentId));
      const keptRows = own.filter((doc) => !names.has(doc.subject)).slice(0, Math.max(0, ops.incidentsShown - rows.length));
      const models = await drawing.modelsOf([...rows.map((i) => i.record), ...keptRows.map((doc) => doc.outcome.record)], r.principalId ?? '');
      const all = [...rows.map((i, n) => rowOf(r, i, models[n])), ...keptRows.map((doc, n) => rowOf(r, doc.outcome, models[rows.length + n], doc))];
      const ofService = (/** @type {any} */ x) => x.cohort !== 'rehearsal';
      const read = shownOf(captures, r, 'incidents', listed);
      return {
        state: listed ? 'as-read' : keptRows.length ? 'as-read' : read.state,
        ...(read.state === 'as-read' ? { asRead: read.asRead } : {}),
        query: queryOf(captures, 'incidents'),
        active: all.filter((x) => ofService(x) && x.facts.closed !== true),
        closed: all.filter((x) => ofService(x) && x.facts.closed === true),
        rehearsals: all.filter((x) => !ofService(x)),
      };
    },

    async page(r, incidentId, tab) {
      const base = { incidentId, tab, pollSeconds: ops.pollSeconds, query: queryOf(captures, 'incident') };
      const from = await sourceOf(incidentId);
      if (!from) return (await anyKept()) ? null : { ...base, state: shownOf(captures, r, 'incident', undefined).state };
      const open = from.src.closed !== true;
      const content = await contentOf(r, from.src, tab, { offer: open && from.revision > 0 });
      return {
        ...base,
        state: from.src.cohort === 'rehearsal' ? 'rehearsal' : 'as-read',
        ...content,
        asRead: captures.asReadOf(r, from.doc),
        revision: from.revision,
      };
    },

    async state(r, incidentId) {
      void r;
      const from = await sourceOf(incidentId);
      if (!from) return (await anyKept()) ? null : { revision: 0, held: false };
      return { revision: from.revision, held: true };
    },

    async propose(r, incidentId, { act, action }) {
      if (!r.principalId) return { notice: 'needs-identity' };
      if (!r.enabled) return { notice: 'disabled' };
      // RI3: whether the act may be proposed, and what its turn carries, come from the latest capture and the policy.
      const own = await captures.list('incident', incidentId);
      const doc = own[own.length - 1];
      if (!doc) return { notice: (await anyKept()) ? 'not-found' : 'not-declared' };
      const src = doc.outcome;
      if (src.closed === true) return { notice: 'conflict' };
      const planned = /** @type {any[]} */ (src.acts ?? []).find((a) => a.actId === act);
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
      // 6.7: the latest capture of the viewer's own approved run of an open incident, never a live probe.
      const mine = r.principalId ? (await latestByIncident()).filter((doc) => doc.capturedBy.principalId === /** @type {string} */ (r.principalId).toLowerCase()) : [];
      const open = mine.find((doc) => doc.outcome.closed !== true);
      const rehearsal = r.principalId && latestRehearsal ? await latestRehearsal(r.principalId) : undefined;
      const title = open?.outcome.title;
      return {
        ...(open ? { pill: { incidentId: open.subject, facts: factsOf(open.outcome), at: open.readAt, ...(title ? { title } : {}) } } : {}),
        palette: [
          ...(open ? [{ kind: 'incident', incidentId: open.subject, ...(title ? { title } : {}) }] : []),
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
      for (const doc of await captures.list('incident')) {
        const key = `${doc.subject}.${doc.sequence}`;
        out.push({ ref: `${key}.r0`, incidentId: doc.subject, at: doc.readAt, record: doc.outcome.record });
        /** @type {any[]} */ (doc.outcome.records).slice(0, ops.recordsKept).forEach((x, i) => out.push({ ref: `${key}.r${i + 1}`, incidentId: doc.subject, at: doc.readAt, record: x.record }));
      }
      return out;
    },
  };
}
