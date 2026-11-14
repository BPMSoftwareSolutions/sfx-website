// @ts-check
/**
 * Runs, inspected (docs/incident-operations-plan.md 7.8, RN1 to RN3; screens 23 to 29): the runs track's server module.
 * A working STUB at the foundation: the person's own runs listed from their conversations and their kept accounts; a run
 * read with their own bearer through the four published reads; the account reduced and kept once, create-only, when
 * the retained run says its capture and its trace are complete (RN2); an incomplete one never kept (Check now reads it
 * again, nothing is retried on its own, X5); a kept continuation proposed as a turn waiting for approval (RN3). The runs
 * track builds the pages' facets, the turns, the ledger and the timing from here.
 *
 *   Who: every workbench user, for their own runs only. The API answers a run's reads only to the principal that admitted
 *   it: another principal's run answers 404 (not found here too). operations adds nothing.
 *   X1, RI13: the account is generic over the evidence (events counted by kind, repeats counted, never interpreted); the
 *   workbench diagnoses nothing. RI16: counts, codes, times, digests and spans, never a payload.
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createRunsInspected({reads, store, conversations, proposeTurn, policy, logger, now}) -> RunsInspected
 *     reads          {readRun, readOutput, readEvents, readRetainedRun} | null: read functions only (X2: opening a run
 *                    admits nothing), null while SideFX sign-in is off
 *     store          the content store: collection `run-accounts` (workbench/run-account), create-only writes
 *     conversations  the person's own conversations (service.list): where their runs started
 *     proposeTurn    service.proposeTurn: proposes a ready turn, admits nothing; the approve post admits it (W1)
 *   runs.list(r) -> workbench/operations/runs#/$defs/runs
 *   runs.page(r, runId, tab) -> workbench/operations/runs#/$defs/run, or null (404: not one of the person's runs)
 *   runs.continue(r, runId) -> {notice: 'continuation-proposed', conversationId} | {notice: 'no-continuation'|<a notice>}
 *   runs.continuesOf(turn) -> workbench/operations/runs#/$defs/continues | undefined (a stored turn's continues)
 */
import { ContentConflictError } from '../../store/content/documents.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {'summary'|'turns'|'evidence'|'timing'|'data'} RunTab */
/**
 * The four published run reads (src/app.js over src/sfx-api/runs.js and events.js).
 * @typedef {{
 *   readRun: (req: {runId: string, token: string}) => Promise<import('../../sfx-api/runs.js').RunRead>,
 *   readOutput: (req: {runId: string, token: string}) => Promise<import('../../sfx-api/runs.js').OutputRead>,
 *   readEvents: (req: {runId: string, token: string}) => Promise<import('../../sfx-api/events.js').EventsRead>,
 *   readRetainedRun: (req: {runId: string, token: string}) => Promise<import('../../sfx-api/events.js').RetainedRead>,
 * }} RunReads
 */
/**
 * @typedef {{
 *   list: (r: OpsRequest) => Promise<Record<string, any>>,
 *   page: (r: OpsRequest, runId: string, tab: RunTab) => Promise<Record<string, any> | null>,
 *   continue: (r: OpsRequest, runId: string) => Promise<{notice: string, conversationId?: string}>,
 *   continuesOf: (turn: any) => Record<string, any> | undefined,
 * }} RunsInspected
 */

const COLLECTION = /** @type {const} */ ('run-accounts');
const CODE = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;
const KIND = /^[A-Za-z][A-Za-z0-9_.:-]{0,79}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** p and the principal id without dashes (workbench/operations-defs runAccountId). @param {string} principalId */
const keyOf = (principalId) => `p${principalId.toLowerCase().replace(/-/g, '')}`;
/** An API instant as the store keeps it. @param {unknown} v */
const instant = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : undefined);

/**
 * @param {{
 *   reads: RunReads | null,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   conversations: (principalId: string) => Promise<any[]>,
 *   proposeTurn: import('./service.js').WorkbenchService['proposeTurn'],
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {RunsInspected}
 */
export function createRunsInspected({ reads, store, conversations, proposeTurn, policy, logger, now }) {
  const bounds = policy.runs;

  /** The person's kept account of a run, or null. @param {string} principalId @param {string} runId */
  const accountOf = async (principalId, runId) => (await store.get(COLLECTION, `${keyOf(principalId)}.${runId}`))?.doc ?? null;

  /**
   * Reduce a complete run's four reads to its account and keep it, create-only (RN2). Generic over the evidence.
   * @param {OpsRequest} r @param {string} runId @param {Record<string, any>} run @param {Record<string, any>} retained
   */
  async function keepAccount(r, runId, run, retained) {
    const principalId = /** @type {string} */ (r.principalId);
    const token = /** @type {string} */ (r.token);
    const rd = /** @type {RunReads} */ (reads);
    const events = await rd.readEvents({ runId, token });
    if (events.kind !== 'events') return null;
    const output = await rd.readOutput({ runId, token });
    /** @type {Map<string, number>} */
    const kinds = new Map();
    for (const e of events.events) {
      const k = typeof e.kind === 'string' && KIND.test(e.kind) ? e.kind : 'unknown';
      kinds.set(k, (kinds.get(k) ?? 0) + 1);
    }
    const listed = [...kinds].slice(0, bounds.kindsMax);
    const others = [...kinds].slice(bounds.kindsMax).reduce((n, [, c]) => n + c, 0);
    const out = output.kind === 'output' ? /** @type {Record<string, any>} */ (output.output) : null;
    const c = out && out.continuation && typeof out.continuation === 'object' ? out.continuation : null;
    const continuation = c && CODE.test(String(c.contractId)) && CODE.test(String(c.reason)) && UUID.test(String(c.resumeInput?.conversationId)) ? { contractId: c.contractId, reason: c.reason, conversationId: c.resumeInput.conversationId } : null;
    const codes = out ? ['status', 'disposition', 'pursuitDisposition', 'objectiveFulfillment'].filter((k) => typeof out[k] === 'string' && CODE.test(out[k])).map((name) => ({ name, code: out[name] })) : [];
    const doc = {
      id: `${keyOf(principalId)}.${runId}`,
      principalId: principalId.toLowerCase(),
      runId,
      readAt: new Date(now()).toISOString(),
      captureStatus: 'complete',
      traceComplete: true,
      run: {
        state: CODE.test(String(run.state)) ? run.state : 'unknown',
        ...(Number.isSafeInteger(run.exitCode) || run.exitCode === null ? { exitCode: run.exitCode } : {}),
        ...(instant(run.startedAt) ? { startedAt: instant(run.startedAt) } : {}),
        ...(instant(run.endedAt) ? { endedAt: instant(run.endedAt) } : {}),
      },
      events: { count: events.events.length, gaps: 0, dropped: 0, kinds: listed.map(([kind, count]) => ({ kind, count })), ...(others ? { otherKinds: others } : {}) },
      ...(out ? { outcome: { ...(typeof out.contractId === 'string' && CODE.test(out.contractId) ? { contractId: out.contractId } : {}), codes: codes.slice(0, bounds.codesMax), counts: [] } } : {}),
      ...(continuation ? { continuation } : {}),
      digests: [{ name: 'events', digest: events.digest }, ...(output.kind === 'output' ? [{ name: 'output', digest: output.digest }] : [])].slice(0, bounds.digestsMax),
      spans: [],
      ...(retained.latestCursor !== undefined || retained.materialDigest ? { retained: { ...(Number.isSafeInteger(retained.latestCursor) ? { latestCursor: retained.latestCursor } : {}), ...(typeof retained.materialDigest === 'string' ? { materialDigest: retained.materialDigest } : {}) } } : {}),
    };
    try {
      await store.put(COLLECTION, doc.id, doc, { ifMatch: null });
      logger.info('workbench run account kept', { runId });
    } catch (err) {
      if (!(err instanceof ContentConflictError)) throw err;
    }
    return accountOf(principalId, runId);
  }

  return {
    async list(r) {
      if (!r.principalId) return { state: r.enabled ? 'needs-identity' : 'disabled', runs: [] };
      /** @type {Map<string, Record<string, any>>} */
      const runs = new Map();
      for (const doc of await conversations(r.principalId)) {
        for (const t of doc.turns) if (t.runId && !runs.has(t.runId)) runs.set(t.runId, { runId: t.runId, conversationId: doc.conversationId, turnId: t.turnId });
      }
      for (const { doc } of await store.list(COLLECTION, { prefix: `${keyOf(r.principalId)}.` })) runs.set(doc.runId, { ...(runs.get(doc.runId) ?? { runId: doc.runId }), kept: true });
      const items = [...runs.values()].slice(0, bounds.runsShown);
      return { state: items.length ? 'ok' : 'none', runs: items };
    },

    async page(r, runId, tab) {
      if (!r.principalId) return { runId, tab, state: r.enabled ? 'needs-identity' : 'disabled' };
      const kept = await accountOf(r.principalId, runId);
      if (kept) return { runId, tab, state: 'as-read', kept: true };
      if (!reads || !r.token) return { runId, tab, state: !reads ? 'disabled' : 'needs-identity' };
      const read = await reads.readRun({ runId, token: r.token });
      if (read.kind === 'not-found') return null;
      if (read.kind !== 'run') return { runId, tab, state: 'unavailable' };
      const retained = await reads.readRetainedRun({ runId, token: r.token });
      if (retained.kind === 'not-found') return null;
      if (retained.kind !== 'retained') return { runId, tab, state: 'unavailable' };
      const complete = retained.run.captureStatus === 'complete' && retained.run.traceComplete === true;
      if (complete && read.run) {
        const account = await keepAccount(r, runId, read.run, retained.run);
        if (account) return { runId, tab, state: 'as-read', kept: true };
      }
      return { runId, tab, state: 'partial' };
    },

    async continue(r, runId) {
      if (!r.principalId) return { notice: 'needs-identity' };
      const account = await accountOf(r.principalId, runId);
      if (!account?.continuation) return { notice: 'no-continuation' };
      const docs = await conversations(r.principalId);
      const home = docs.find((d) => d.turns.some((/** @type {any} */ t) => t.runId === runId));
      const turn = home?.turns.find((/** @type {any} */ t) => t.runId === runId);
      if (!turn?.objective) return { notice: 'no-continuation' };
      const proposed = await proposeTurn(r.principalId, { conversationId: home.conversationId, objective: turn.objective, continues: { runId, conversationId: account.continuation.conversationId } });
      if (proposed.disposition === 'proposed') return { notice: 'continuation-proposed', conversationId: proposed.conversationId };
      return { notice: proposed.disposition === 'busy' || proposed.disposition === 'limit-turns' ? proposed.disposition : 'conflict' };
    },

    continuesOf: (turn) => (turn.continues ? { runId: turn.continues.runId } : undefined),
  };
}
