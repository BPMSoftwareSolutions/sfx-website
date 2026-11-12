// @ts-check
/**
 * The review (docs/gcp-integration-plan.md sections 6.4 and 6.7, GD3, GD12, X3; Ring 0).
 *
 *   evidenceOf   at a run's end, one read each of its events and its graph (X2, W5), reduced to the bounded
 *                evidence snapshot, each list bounded by policy/workbench evidence (X4). A read that fails is kept as
 *                unavailable, never retried silently (X5). The graph read answers null for every run the declared API
 *                executes, which is an answer, not a failure: nothing here claims a graph from it. Generic (X1, GD4):
 *                  basis    the request (the run), the run's own graph and the service's as their captures in the
 *                           events name them (graphId, canonicalGraphDigest), and the outcome's contract and fields
 *                  timing   from admission to the run's end, and each nested capability's execution in seconds after
 *                           admission (its admission to its return, matched by rootExecutionId). The three situations
 *                           need the declaration to name a render step; none does, so none is kept (X8)
 *                  attempts each provider exchange a testimony or a shape event names (its provider profile, sizes,
 *                           duration)
 *                  events   how many events the read decoded: none means the run retained none, not a failure
 *   page         on a Page view or Download, a delivered page's bytes read under the person's session, served only
 *                when their SHA-256 equals a digest the retained outcome named (X3), kept in memory under the owner's
 *                principal and the run for review.pageCacheSeconds, never stored. No such read is published (U8):
 *                the injected read answers not-published without calling anything, and the page route serves
 *                nothing; the verification is built and guarded (G14) against the fake API.
 *
 * It is handed read functions only (X2).
 */

/**
 * @typedef {{kind: 'events', events: Record<string, unknown>[], digest: string} | {kind: 'not-found'|'ended'|'unavailable'}} EventsRead
 * @typedef {{kind: 'graph', graphs: unknown[] | null, digest: string} | {kind: 'not-found'|'ended'|'unavailable'}} GraphRead
 * @typedef {{kind: 'bytes', bytes: Buffer, contentType: string, digest: string} | {kind: 'not-published'|'not-found'|'ended'|'unavailable'}} PageRead
 * @typedef {{
 *   readEvents: (req: {runId: string, token: string}) => Promise<EventsRead>,
 *   readGraph: (req: {runId: string, token: string}) => Promise<GraphRead>,
 *   readPage: (req: {runId: string, token: string}) => Promise<PageRead>,
 * }} ReviewReads
 *   readPage: answers not-published, calling nothing, while no page read is published (U8).
 * @typedef {{state: 'verified', bytes: Buffer, contentType: string, digest: string, size: number}
 *   | {state: 'not-published'|'unavailable'|'none', digest?: string, size?: number}
 *   | {state: 'unverified', expected: string, read: string}} PageAnswer
 */

/** A digest the website verifies bytes against: sha256 and lower-case hex (workbench/defs digest). */
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** The value rules of contracts/workbench/journey.schema.json the evidence keeps. */
const REVISION = /^[A-Za-z0-9][A-Za-z0-9:._+/=-]{0,159}$/;
const LABEL = /^[^\u0000-\u001f\u007f]{1,200}$/;
const CAPABILITY = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;

/** An instant in ms, or NaN. @param {unknown} v */
const ms = (v) => (typeof v === 'string' ? Date.parse(v) : NaN);
/** Seconds, to the millisecond, never negative. @param {number} m */
const seconds = (m) => Math.max(0, Math.round(m) / 1000);

/**
 * The digests a retained outcome names (workbench/journey outcome fields): the only bytes the review may serve.
 * @param {Record<string, any> | undefined} outcome
 * @returns {string[]}
 */
export function outcomeDigests(outcome) {
  const fields = Array.isArray(outcome?.fields) ? outcome.fields : [];
  return [...new Set(fields.map((/** @type {any} */ f) => f.value).filter((/** @type {unknown} */ v) => typeof v === 'string' && DIGEST.test(v)))];
}

/**
 * @param {{
 *   reads: ReviewReads | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  reads: null while SideFX sign-in is off.
 */
export function createReview({ reads, policy, logger, now }) {
  const bounds = policy.evidence;
  /** Verified pages, by owner and run, kept for pageCacheSeconds. @type {Map<string, {at: number, answer: Extract<PageAnswer, {state: 'verified'}>}>} */
  const pages = new Map();

  /**
   * The evidence's lists from the run's events (X1: only what they name).
   * @param {Record<string, any>[]} events @param {number} origin admission, in ms
   * @param {{capabilityId?: string} | undefined} service
   */
  function fromEvents(events, origin, service) {
    /** @type {Record<string, any>[]} */
    const route = [];
    /** @type {{label: string, capability: string, startSeconds: number, seconds: number}[]} */
    const steps = [];
    /** @type {Record<string, any>[]} */
    const attempts = [];
    /** Open nested executions: rootExecutionId -> {capability, at}. @type {Map<string, {capability: string, at: number}>} */
    const open = new Map();
    let truncated = false;
    for (const event of events) {
      const p = /** @type {Record<string, any>} */ (event.payload ?? {});
      const at = ms(event.at);
      if (event.kind === 'execution-graph-captured.v1' && typeof p.graphId === 'string') {
        const own = typeof p.rootExecutionId === 'string' && !p.rootExecutionId.startsWith('nested:');
        const services = service?.capabilityId !== undefined && p.graphId === `graph:${service.capabilityId}`;
        if ((own || services) && LABEL.test(p.graphId)) route.push({ key: 'route', label: 'graphId', value: p.graphId, ...(typeof p.canonicalGraphDigest === 'string' && REVISION.test(p.canonicalGraphDigest) ? { digest: p.canonicalGraphDigest } : {}), ...(Number.isFinite(at) ? { at: new Date(at).toISOString() } : {}) });
      } else if (event.kind === 'nested-capability-invocation.v1' && typeof p.rootExecutionId === 'string' && CAPABILITY.test(p.capabilityId) && Number.isFinite(at)) {
        open.set(p.rootExecutionId, { capability: p.capabilityId, at });
      } else if (event.kind === 'execution-outcome-returned.v1' && open.has(p.rootExecutionId) && Number.isFinite(at)) {
        const started = /** @type {{capability: string, at: number}} */ (open.get(p.rootExecutionId));
        open.delete(p.rootExecutionId);
        if (steps.length >= bounds.timingStepsMax) truncated = true;
        else steps.push({ label: started.capability, capability: started.capability, startSeconds: seconds(started.at - origin), seconds: seconds(at - started.at) });
      }
      // A provider exchange: a testimony carrying provider evidence, or a governed exchange's shape.
      const exchange = (p.providerEvidence && typeof p.providerEvidence === 'object') || event.kind === 'provider-exchange-shape.v1';
      if (exchange) {
        if (attempts.length >= bounds.attemptsMax) truncated = true;
        else {
          const capability = typeof p.semanticAddress === 'string' ? p.semanticAddress.split('/')[0] : undefined;
          attempts.push({
            ...(capability && CAPABILITY.test(capability) ? { capability } : {}),
            ...(typeof p.providerProfileId === 'string' && LABEL.test(p.providerProfileId) ? { workload: p.providerProfileId } : {}),
            ...(Number.isSafeInteger(p.requestShape?.byteLength) && p.requestShape.byteLength >= 0 ? { requestBytes: p.requestShape.byteLength } : {}),
            ...(Number.isSafeInteger(p.responseShape?.byteLength) && p.responseShape.byteLength >= 0 ? { answerBytes: p.responseShape.byteLength } : {}),
            ...(typeof p.durationMilliseconds === 'number' && p.durationMilliseconds >= 0 ? { seconds: seconds(p.durationMilliseconds) } : {}),
          });
        }
      }
    }
    return { route, steps, attempts, truncated };
  }

  return {
    /**
     * The evidence a finished run keeps (workbench/journey evidence), read once.
     * @param {{runId: string, token: string, outcome?: Record<string, any>, admittedAt?: string, endedAt?: string, service?: {capabilityId?: string}}} req
     * @returns {Promise<Record<string, any>>}
     */
    async evidenceOf({ runId, token, outcome, admittedAt, endedAt, service }) {
      const readAt = new Date(now()).toISOString();
      if (!reads) return { readAt, state: 'unavailable' };
      const [events, graph] = await Promise.all([reads.readEvents({ runId, token }), reads.readGraph({ runId, token })]);
      const state = events.kind === 'events' && graph.kind === 'graph' ? 'ok' : events.kind === 'events' || graph.kind === 'graph' ? 'partial' : 'unavailable';
      /** @type {Record<string, any>} */
      const evidence = { readAt, state };
      if (events.kind === 'events') evidence.eventsDigest = events.digest;
      if (graph.kind === 'graph') evidence.graphDigest = graph.digest;

      const origin = ms(admittedAt);
      /** @type {Record<string, any>[]} */
      const basis = [{ key: 'request', label: 'runId', value: runId, ...(Number.isFinite(origin) ? { at: new Date(origin).toISOString() } : {}) }];
      let truncated = false;
      if (events.kind === 'events') {
        evidence.events = events.events.length;
        const found = fromEvents(/** @type {Record<string, any>[]} */ (events.events), Number.isFinite(origin) ? origin : ms(/** @type {any} */ (events.events[0])?.at), service);
        basis.push(...found.route);
        const end = ms(endedAt);
        evidence.timing = { ...(Number.isFinite(origin) && Number.isFinite(end) ? { totalSeconds: seconds(end - origin) } : {}), steps: found.steps };
        evidence.attempts = found.attempts;
        truncated = found.truncated;
      }
      if (outcome?.contractId) basis.push({ key: 'other', label: 'contractId', value: outcome.contractId });
      for (const field of Array.isArray(outcome?.fields) ? outcome.fields : []) {
        basis.push({ key: 'other', label: field.name, value: String(field.value), ...(typeof field.value === 'string' && REVISION.test(field.value) && DIGEST.test(field.value) ? { digest: field.value } : {}) });
      }
      if (basis.length > bounds.basisMax) truncated = true;
      evidence.basis = basis.slice(0, bounds.basisMax);
      if (truncated) evidence.truncated = true;
      logger.info('workbench evidence read', { runId, disposition: state, events: events.kind, graph: graph.kind });
      return evidence;
    },

    /**
     * The delivered page of a finished turn, verified (X3).
     * @param {{principalId: string, runId: string, token: string | null, outcome?: Record<string, any>}} req
     * @returns {Promise<PageAnswer>}
     */
    async page({ principalId, runId, token, outcome }) {
      const digests = outcomeDigests(outcome);
      // The outcome names no page: there is nothing to show (X8).
      if (!digests.length) return { state: 'none' };
      const named = digests.length === 1 ? { digest: digests[0] } : {};
      const key = `${principalId.toLowerCase()}|${runId}`;
      const t = now();
      for (const [k, v] of pages) if (t - v.at >= policy.review.pageCacheSeconds * 1000) pages.delete(k);
      const hit = pages.get(key);
      if (hit) return hit.answer;
      if (!reads) return { state: 'not-published', ...named };
      if (!token) return { state: 'unavailable', ...named };
      const read = await reads.readPage({ runId, token });
      if (read.kind === 'not-published') return { state: 'not-published', ...named };
      if (read.kind !== 'bytes' || read.bytes.length > policy.review.pageMaxBytes) {
        logger.info('workbench page read', { runId, disposition: read.kind === 'bytes' ? 'too-large' : read.kind });
        return { state: 'unavailable', ...named };
      }
      if (!digests.includes(read.digest)) {
        logger.warn('workbench page refused: its digest is not the outcome\'s', { runId, disposition: 'unverified' });
        return { state: 'unverified', expected: digests[0], read: read.digest };
      }
      /** @type {Extract<PageAnswer, {state: 'verified'}>} */
      const answer = { state: 'verified', bytes: read.bytes, contentType: read.contentType, digest: read.digest, size: read.bytes.length };
      // Kept in memory only, under its owner and run, for pageCacheSeconds; at most one page per possible follower.
      if (policy.review.pageCacheSeconds > 0) {
        if (pages.size >= policy.observe.maxFollowers) pages.delete(/** @type {string} */ (pages.keys().next().value));
        pages.set(key, { at: t, answer });
      }
      logger.info('workbench page read', { runId, disposition: 'verified' });
      return answer;
    },
  };
}

/** @typedef {ReturnType<typeof createReview>} Review */
