// @ts-check
/**
 * A stand-in for the declared SideFX API (sfx-api) on loopback: the identity operations the website calls
 * (src/policy/sfx-api.json), answering exactly as sfx-api-test answered on 2026-11-11 (plan item I0.1) and as
 * their contracts describe (contracts/external/sfx-api/), and the circuit catalog estate read, which answers
 * a live caller with the catalog (by default its contract's example; setCatalog replaces it) and anyone else
 * with 401 CALLER_REQUIRED. Test tooling only: the env contract refuses a loopback or plain-http
 * SFX_API_ORIGIN in production.
 *
 * Objective runs (docs/workbench-plan.md section 2), for a live caller only (else 401 CALLER_REQUIRED):
 *   POST /sfx/v1/runs              202 {runId}; each admission is recorded with its idempotency key and body
 *   GET  /sfx/v1/runs/{id}         the caller's own run: `run` null at first, then running, then completed (the
 *                                  states of the plan the run was admitted under; planRuns sets it, e.g. failed,
 *                                  or a read answering 404); another caller's run, or an unknown one, 404
 *   GET  /sfx/v1/runs/{id}/output  the output contract's example, for that run (or 404 when its plan says so); a
 *                                  plan's `output: 'route'` answers the route-shaped example (OV3's output carrying
 *                                  the final capability's outcome, which names the delivered page's digest), with the
 *                                  plan's outcome variant
 * The GCP integration's reads (docs/gcp-integration-plan.md 6.2, P0.5), as sfx-api's sources describe them:
 *   GET  …/runs/{id}/events/stream server-sent events: the opening comment, the run's events as frames (id, event,
 *                                  data) after `after`, and once the run reads ended, the rest and `event: end`. The
 *                                  plan's `stream` scripts a drop and resume, a session-ended frame, a stream that never
 *                                  ends (silent: keep-alives only), one that never answers (no head), a run the host no
 *                                  longer holds (an immediate end with its stored state) and a 503
 *   GET  …/runs/{id}/events        the run's events, brotli chunks with their digests, once the run ended (no chunks
 *                                  before, and for an unknown or another caller's run: the read never answers 404);
 *                                  `events` scripts no events, a chunk whose digest differs and one that expands past
 *                                  the decoded bound
 *   GET  …/runs/{id}/graph         graphs null, as for every run the declared API executes (or 503: `graph: 'unavailable'`)
 *   GET  /retained-runs/{id}       the retained-run contract's example for the caller's run
 *   GET  …/runs/{id}/output        for a run admitted for the estate capability the declared action retrieve-page pins
 *                                  (its body contract's subject; U8, corrected 2026-11-14: a direct capability run's
 *                                  output is its outcome): the retained-artifact contract's example as its output
 *                                  (external/sfx-estate/retained-artifact: the delivered page the route-shaped output
 *                                  names), as the plan's `artifact` scripts it: matching bytes, wrong bytes, a length that
 *                                  differs, bytes that differ from their declared digest, or the explicit NOT_FOUND
 *   GET  …/runs/{id}/delivery      501 OPERATION_DISPATCH_NOT_DECLARED: the run's execution delivery, declared without a
 *                                  dispatch (P0.2 f), never the delivered page
 *   GET  /circuits/{id}/details    the details contract's example for a capability the catalog lists, else 404 NOT_FOUND
 *   GET  /circuits/{id}/scenario   the scenario contract's example (with ?detailId= a contract's detail), else 404
 *   GET  /providers/{id}/inspection the inspection contract's example, with the sets the website must never keep (raw
 *                                  SQL, model prompts) and a set past the rows bound beside it
 * The incident operations add no operation (the boundary correction of 2026-11-14: their business reads are estate
 * capabilities, and the person's advisory rides in the run's own events): a plan's `carries` puts the estate's records in
 * the run's events, each in an outcome-returned event built from the event contract's example that carries one (its
 * record naming the run), while it runs; carry(runId, record) adds one to a running run, as given.
 * Runs the API holds for a principal * Runs the API holds for a principal that this website never admitted (holdRun: the owner's runs 82edb03d and 5f9df689 as
 * the run, output and retained contracts' examples hold them, docs/incident-operations-plan.md 7.8): their run, output,
 * retained-run and events (generated from the run-account contract's example of that run: its events counted by kind)
 * reads, to that principal only.
 * Answers are built from the contracts' examples, as the catalog's is. A revoked session reads 401.
 *
 * Every request is recorded (method, path, query, headers, parsed body), and every JSON answer (with the mode it was
 * given in), so guards can prove what left the website: that the bearer travels only in Authorization, that a
 * password reaches only the sign-in body. Every stream frame it wrote is recorded too (frames), and each stream
 * connection while it is open (openStreams), so a guard can see a follower stop.
 *
 * Failure modes (setMode): every operation then answers the same way, so a guard can prove the website
 * survives it.
 *   normal     the real behavior
 *   down       connections are reset (a network failure)
 *   slow       answers after `slowMs` (pick it past the client's timeout)
 *   garbage    200 with a body that violates every answer contract
 *   html502    502 text/html, as App Service's front end answers when a kernel fails
 *   unavailable  503 {status: IDENTITY_UNAVAILABLE}, as the sign-in answered during the 2026-11-05 outage
 *   throttled  429 {status: THROTTLED}
 */
import crypto from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import { contractId, contractValidator } from './contracts.js';

/** @typedef {'normal'|'down'|'slow'|'garbage'|'html502'|'unavailable'|'throttled'} FakeMode */
/** @typedef {{method: string, path: string, query: Record<string, string>, headers: import('node:http').IncomingHttpHeaders, body: unknown, raw: string}} FakeRequest */
/** @typedef {{method: string, path: string, mode: FakeMode, status: number, body: unknown}} FakeAnswer */
/** @typedef {{principalId: string, sessionId: string, expiresAt: number, revoked: boolean}} FakeSession */
/**
 * How runs admitted from now on behave: the state each successive read answers (null: the run's document isn't
 * written yet; the last state repeats), and whether a read of the run or of its output answers 404; the output's
 * shape (OV3's own, or route-shaped with an outcome variant) and OV3's reply in it, the nested capability its events
 * name, how its stream and its retained events answer, and what a retrieval of the delivered page answers (artifact). output 'continuation': OV3's output of the owner's run
 * 82edb03d (the output contract's third example), which kept a continuation (docs/incident-operations-plan.md 7.8, RN3).
 * given: the run's output answered verbatim (an observation run's scripted estate answer: test/helpers/workbench-author.js).
 * retained 'complete': the retained-run read says the capture and the trace are complete (the retained contract's second
 * example), so the run's account may be kept (RN2); by default it says incomplete (its first).
 * script: the run's whole event script as a case keeps it (a derivation case's events, test/fixtures/composition-promotion-
 * cases: a real run's call tree, docs/compose-orchestration-plan.md 9), each event's id restamped for this run; a running
 * run has written all but its exit.
 * @typedef {{
 *   states: Array<null|'running'|'completed'|'failed'>,
 *   read: 'ok'|'not-found',
 *   output: 'ok'|'not-found'|'route'|'continuation',
 *   retained?: 'incomplete'|'complete',
 *   reply?: string,
 *   variant?: string,
 *   nested?: string,
 *   stream: 'ok'|'drop'|'session-ended'|'silent'|'no-head'|'not-held'|'unavailable',
 *   events: 'ok'|'none'|'digest'|'expand',
 *   graph: 'ok'|'unavailable',
 *   artifact: 'match'|'wrong'|'length'|'mislabeled'|'not-found',
 *   carries?: Record<string, unknown>[],
 *   given?: Record<string, unknown>,
 *   script?: Record<string, any>[],
 * }} RunPlan
 *   carries: records the run's events carry while it runs (the estate's advisory, RD8), each naming this run.
 */
/**
 * @typedef {{runId: string, principalId: string, idempotencyKey: string | undefined, body: unknown, plan: RunPlan, reads: number, admittedAt: number, streams: number, carried: Record<string, unknown>[], script?: any[], chunks?: any}} FakeRun
 *   script, chunks: a scripted run's whole contiguous events and its retained chunks, computed once.
 */
/** @typedef {{runId: string, kind: string, data: string, at: number}} FakeFrame */
/** @typedef {{principalId: string, runId: string, run: any, output: any, retained: any, kinds: {kind: string, count: number}[], chunks?: any}} HeldRun */

/** The run plan a fresh fake starts with: not written yet, then running, then completed. @returns {RunPlan} */
export const defaultRunPlan = () => ({ states: [null, 'running', 'completed'], read: 'ok', output: 'ok', stream: 'ok', events: 'ok', graph: 'ok', artifact: 'match' });

/** A contract's examples. @param {string} file */
const examplesOf = (file) => structuredClone(/** @type {any} */ (contractValidator().getSchema(contractId(file)))?.schema.examples);
/** A contract's first example. @param {string} file */
const exampleOf = (file) => examplesOf(file)[0];

const IDENTIFIER = /^(?=.*\S)[^\x00-\x1F\x7F]{1,254}$/;
const PASSWORD = /^[^\x00]{1,1024}$/;
const BEARER = /^Bearer ([A-Za-z0-9+/]{43}=)$/;

/** An instant with 7 fractional digits, as the identity database writes them (the website normalizes). @param {number} ms */
const dbInstant = (ms) => new Date(ms).toISOString().replace(/\.(\d{3})Z$/, '.$10000Z');

/** The events of one run, as the kernel and the facade write them, built from the event contract's examples. */
const EVENT_EXAMPLES = examplesOf('external/sfx-api/event.schema.json');
/** @param {string} kind @param {(e: any) => boolean} [where] */
const eventExample = (kind, where = () => true) => structuredClone(EVENT_EXAMPLES.find((/** @type {any} */ e) => e.kind === kind && where(e)));

/**
 * The run's whole event script: admitted, started, a delivery phase, the root's graph capture, the nested
 * capability's admission, its graph capture, a provider testimony with a kept shape, its return, and the run's exit.
 * @param {FakeRun} run @param {'completed'|'failed'} state @param {number} endedAt
 */
function scriptOf(run, state, endedAt) {
  const nested = run.plan.nested ?? eventExample('nested-capability-invocation.v1').payload.capabilityId;
  const parentRoot = 'execution:graph:request-capability-from-objective-v3';
  const childRoot = `nested:${parentRoot}:cell:mechanic:request-capability-from-objective-v3.act:1`;
  const t0 = run.admittedAt;
  const admitted = eventExample('run.admitted');
  admitted.payload.admittedAt = dbInstant(t0);
  const started = eventExample('run.started');
  started.payload.startedAt = new Date(t0 + 200).toISOString();
  const phase = eventExample('delivery-phase');
  const rootGraph = eventExample('execution-graph-captured.v1');
  Object.assign(rootGraph.payload, { graphId: 'graph:request-capability-from-objective-v3', rootExecutionId: parentRoot });
  rootGraph.rootExecutionId = parentRoot;
  const invocation = eventExample('nested-capability-invocation.v1');
  Object.assign(invocation.payload, { capabilityId: nested, scenarioId: nested, rootExecutionId: childRoot, parentRootExecutionId: parentRoot });
  invocation.rootExecutionId = childRoot;
  const childGraph = eventExample('execution-graph-captured.v1');
  Object.assign(childGraph.payload, { graphId: `graph:${nested}`, rootExecutionId: childRoot });
  childGraph.payload.canonicalGraphDigest = `sha256:${crypto.createHash('sha256').update(`graph:${nested}`).digest('hex')}`;
  childGraph.rootExecutionId = childRoot;
  const testimony = eventExample('observation', (e) => e.payload.providerEvidence);
  Object.assign(testimony.payload, { rootExecutionId: childRoot, semanticAddress: `${nested}/scenario/${nested}/operation/${nested}.send` });
  testimony.payload.outcomeShape = { contractId: 'semantic-value.v1', payloadRef: { digest: `sha256:${crypto.createHash('sha256').update(`kept:${run.runId}`).digest('hex')}`, byteLength: 4867 } };
  testimony.rootExecutionId = childRoot;
  const returned = eventExample('execution-outcome-returned.v1');
  Object.assign(returned.payload, { rootExecutionId: childRoot, disposition: state === 'completed' ? 'completed' : 'failed' });
  returned.rootExecutionId = childRoot;
  const exited = state === 'completed' ? eventExample('run.exited', (e) => e.payload.state === 'completed') : eventExample('run.exited', (e) => e.payload.state === 'failed');
  exited.payload.endedAt = new Date(endedAt).toISOString();
  // The records the estate's capabilities return into the run while it runs (the advisory, RD8), in the running part.
  const carried = run.carried.map((record, i) => {
    const e = eventExample('execution-outcome-returned.v1', (x) => Boolean(x.payload.result));
    const root = `${e.payload.rootExecutionId}:${i + 1}`;
    Object.assign(e.payload, { rootExecutionId: root, result: record });
    e.rootExecutionId = root;
    return e;
  });
  const script = [admitted, started, phase, rootGraph, invocation, childGraph, ...carried, testimony, returned, exited];
  return script.map((e, i) => {
    const at = i === script.length - 1 ? endedAt : t0 + 100 * (i + 1);
    return { ...e, eventId: `urn:sfx-api:run-event:${run.runId}:${i + 1}`, cursor: i + 1, at: new Date(at).toISOString() };
  });
}

/**
 * Events as the store keeps them: brotli chunks of at most `size` events, each with the SHA-256 of its compressed bytes.
 * @param {string} runId @param {any[]} events @param {number} size
 */
function chunked(runId, events, size) {
  /** @type {any[]} */
  const chunks = [];
  for (let i = 0; i < events.length; i += size) {
    const batch = events.slice(i, i + size);
    // A fast quality: a whole real run is compressed on its first read, within the client's timeout.
    const compressed = zlib.brotliCompressSync(Buffer.from(JSON.stringify(batch), 'utf8'), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } });
    chunks.push({ firstCursor: batch[0].cursor, lastCursor: batch[batch.length - 1].cursor, recordCount: batch.length, sha256: crypto.createHash('sha256').update(compressed).digest('hex'), content: compressed.toString('base64') });
  }
  return { status: 'READ', runId, chunkCount: chunks.length, ...(chunks.length ? { lastCursor: chunks[chunks.length - 1].lastCursor } : {}), chunks };
}

/**
 * @param {import('node:test').TestContext | {after: (fn: () => unknown) => void}} t
 * @param {{sessionSeconds?: number, slowMs?: number, now?: () => number}} [opts]
 */
export async function fakeSfxApi(t, opts = {}) {
  const sessionMs = (opts.sessionSeconds ?? 8 * 3600) * 1000;
  const now = opts.now ?? Date.now;
  /** @type {Map<string, {password: string, principalId: string}>} */
  const accounts = new Map();
  /** @type {Map<string, FakeSession>} token -> session */
  const sessions = new Map();
  /** @type {FakeRequest[]} */
  const requests = [];
  /** Versioned declarations served by the established scenario read. @type {Map<string, any>} */
  const declarations = new Map();
  /** Complete declared read answers supplied by generic cases, through the existing endpoints. @type {Map<string, any>} */
  const declaredReads = new Map();
  /** @type {FakeAnswer[]} */
  const answers = [];
  /** Every stream frame written, in order. @type {FakeFrame[]} */
  const frames = [];
  /** Stream connections still open, by bearer. @type {Map<string, Set<import('node:http').ServerResponse>>} */
  const openStreams = new Map();
  /** @type {FakeMode} */
  let mode = 'normal';
  /** Runs whose events read answers 503 (eventsUnavailable). @type {Set<string>} */
  const unreadable = new Set();
  /** The circuit catalog GET /sfx/v1/circuits answers a live caller: its contract's own example (an array). @type {unknown} */
  let catalog = exampleOf('external/sfx-api/circuits.schema.json');
  /** @type {RunPlan} */
  let runPlan = defaultRunPlan();
  /** Admitted runs by id. @type {Map<string, FakeRun>} */
  const runs = new Map();
  /** Every admission a live caller made, in order. @type {FakeRun[]} */
  const admissions = [];
  /** What each response answers, for the record of answers. @type {WeakMap<import('node:http').ServerResponse, {method: string, path: string}>} */
  const answering = new WeakMap();
  /** Timers to clear when the fake closes. @type {Set<ReturnType<typeof setInterval>>} */
  const timers = new Set();
  /** Runs the API holds for a principal without this website having admitted them (holdRun). @type {Map<string, HeldRun>} */
  const held = new Map();

  /** @param {import('node:http').ServerResponse} res @param {number} status @param {unknown} body */
  const json = (res, status, body) => {
    const to = answering.get(res);
    if (to) answers.push({ ...to, mode, status, body: structuredClone(body) });
    const text = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text), 'cache-control': 'no-store', connection: 'close' });
    res.end(text);
  };
  const callerRequired = { error: { code: 'CALLER_REQUIRED' } };

  /** @param {import('node:http').IncomingMessage} req */
  const live = (req) => {
    const m = BEARER.exec(String(req.headers.authorization ?? ''));
    const s = m ? sessions.get(m[1]) : undefined;
    return s && !s.revoked && s.expiresAt > now() ? { token: /** @type {RegExpExecArray} */ (m)[1], session: s } : null;
  };

  /** Nothing declared answers this (the frontdoor's 404): an unknown run, or another caller's. */
  const notDeclared = { error: { code: 'OPERATION_NOT_DECLARED' } };
  /** The run contract's example (a completed OV3 run), which every run read is built from. */
  const runExample = exampleOf('external/sfx-api/run.schema.json');
  /** The output contract's examples: OV3's own output, and a route-shaped one naming the delivered page. */
  const [outputExample, routeExample] = examplesOf('external/sfx-api/output.schema.json');
  /** The estate's answers of a retrieval (read-retained-artifact): the delivered page the route-shaped output names, and NOT_FOUND. */
  const [artifactExample, artifactNotFound] = examplesOf('external/sfx-estate/retained-artifact.schema.json');
  /** The capability a retrieval admits, as the declared action's body contract pins it. */
  const artifactSubject = /** @type {any} */ (contractValidator().getSchema(contractId('external/sfx-api/action-retrieve-page.schema.json')))?.schema.properties.subject.const;

  /** The state the run's reads have reached. @param {FakeRun} run */
  const stateNow = (run) => run.plan.states[Math.max(0, Math.min(run.reads, run.plan.states.length) - 1)] ?? null;
  /** The run ended, as its reads answered. @param {FakeRun} run */
  const ended = (run) => {
    const s = stateNow(run);
    return s === 'completed' || s === 'failed';
  };
  /** The run's events: the whole script once it ended, the part a running run has written so far before. @param {FakeRun} run */
  const eventsOf = (run) => {
    if (run.plan.script) {
      // A case's own events (its call tree as a real run kept it), each at its own cursor (a call is identified by it),
      // restamped for this run. A case abridges what it does not read: each cursor it left out is a delivery phase (the
      // event contract's example, at the time of the event before it), so the events read and the stream stay contiguous.
      if (!run.script) {
        const kept = new Map(run.plan.script.map((e) => [e.cursor, e]));
        const last = Math.max(...kept.keys());
        const filler = eventExample('delivery-phase');
        /** @type {any[]} */
        const all = [];
        let at = run.plan.script[0]?.at;
        for (let cursor = 1; cursor <= last; cursor++) {
          const e = kept.get(cursor);
          if (e) at = e.at;
          all.push({ ...(e ?? filler), cursor, at: e ? e.at : at, eventId: `urn:sfx-api:run-event:${run.runId}:${cursor}` });
        }
        run.script = all;
      }
      return ended(run) ? run.script : run.script.filter((e) => e.kind !== 'run.exited');
    }
    const final = /** @type {'completed'|'failed'} */ (run.plan.states.findLast((s) => s === 'completed' || s === 'failed') ?? 'completed');
    const script = scriptOf(run, final, run.admittedAt + 5000);
    return ended(run) ? script : script.slice(0, script.length - 3);
  };

  /**
   * The run document a read answers in `state` (null: not written yet), with the store's 7-digit instants.
   * @param {FakeRun} run @param {null|'running'|'completed'|'failed'} state
   */
  const runDocument = (run, state) => {
    if (state === null) return null;
    const base = { ...runExample.run, runId: run.runId, startedAt: dbInstant(run.admittedAt + 1000) };
    const available = run.plan.output !== 'not-found';
    if (state === 'running') return { ...base, state, exitCode: null, endedAt: null, partial: false, output: { available: false } };
    if (state === 'completed') return { ...base, state, exitCode: 0, endedAt: dbInstant(now()), partial: false, output: { available } };
    return { ...base, state, exitCode: 1, endedAt: dbInstant(now()), partial: true, output: { available }, failure: { code: 'RUN_FAILED', message: 'The run ended before its objective was fulfilled.' } };
  };

  /** The run's output: OV3's own (with the plan's reply, when it names one), or route-shaped with the plan's variant. @param {FakeRun} run */
  const outputOf = (run) => {
    // An output an observation run scripts whole (the capability authoring's estate answers, test/fixtures/authoring-cases/).
    if (run.plan.given) return { status: 'READ', runId: run.runId, output: structuredClone(run.plan.given) };
    if (/** @type {any} */ (run.body)?.subject === artifactSubject) return { status: 'READ', runId: run.runId, output: artifactOf(run) };
    if (run.plan.output === 'continuation') return { ...structuredClone(examplesOf('external/sfx-api/output.schema.json')[2]), runId: run.runId };
    if (run.plan.output !== 'route') {
      const output = run.plan.reply === undefined ? outputExample.output : { ...outputExample.output, reply: run.plan.reply };
      return { ...outputExample, runId: run.runId, output };
    }
    const routed = structuredClone(routeExample);
    routed.runId = run.runId;
    if (run.plan.variant) routed.output.invocationResult.result.status = run.plan.variant;
    return routed;
  };

  /**
   * The run's retained events as the store keeps them: chunks of at most three events, brotli-compressed, each with the
   * SHA-256 of its compressed bytes, as the plan scripts them.
   * @param {FakeRun} run
   */
  const chunksOf = (run) => {
    if (!ended(run) || run.plan.events === 'none') return { status: 'READ', runId: run.runId, chunkCount: 0, chunks: [] };
    // A case's whole script, once ended, in chunks of 500 (as the store keeps a long run's), computed once.
    if (run.plan.script) return (run.chunks ??= chunked(run.runId, eventsOf(run), 500));
    const events = eventsOf(run);
    if (run.plan.events === 'expand') events[2] = { ...events[2], payload: { ...events[2].payload, observedAt: events[2].payload.observedAt, padding: 'x'.repeat(200000) } };
    /** @type {any[]} */
    const chunks = [];
    for (let i = 0; i < events.length; i += 3) {
      const batch = events.slice(i, i + 3);
      const compressed = zlib.brotliCompressSync(Buffer.from(JSON.stringify(batch), 'utf8'));
      chunks.push({ firstCursor: batch[0].cursor, lastCursor: batch[batch.length - 1].cursor, recordCount: batch.length, sha256: crypto.createHash('sha256').update(compressed).digest('hex'), content: compressed.toString('base64') });
    }
    if (run.plan.events === 'digest') chunks[1].sha256 = crypto.createHash('sha256').update('not these bytes').digest('hex');
    return { status: 'READ', runId: run.runId, chunkCount: chunks.length, lastCursor: chunks[chunks.length - 1].lastCursor, chunks };
  };

  /**
   * What a retrieval of the delivered page answers as the plan scripts it (external/sfx-estate/retained-artifact): the page
   * as text; other bytes, labeled as theirs; a length that differs; other bytes under the page's digest; or NOT_FOUND.
   * @param {FakeRun} run
   */
  const artifactOf = (run) => {
    if (run.plan.artifact === 'not-found') return structuredClone(artifactNotFound);
    const record = structuredClone(artifactExample);
    const other = record.text.replace('Executive', 'Corrected');
    if (run.plan.artifact === 'wrong') return { ...record, contentDigest: `sha256:${crypto.createHash('sha256').update(other, 'utf8').digest('hex')}`, byteLength: Buffer.byteLength(other), text: other };
    if (run.plan.artifact === 'length') return { ...record, byteLength: record.byteLength + 1 };
    if (run.plan.artifact === 'mislabeled') return { ...record, byteLength: Buffer.byteLength(other), text: other };
    return record;
  };

  /**
   * Write one frame and record it. @param {import('node:http').ServerResponse} res @param {string} runId
   * @param {{id?: number, event: string, data: unknown}} frame
   */
  const writeFrame = (res, runId, frame) => {
    const data = JSON.stringify(frame.data);
    frames.push({ runId, kind: frame.event, data, at: now() });
    res.write(`${frame.id !== undefined ? `id: ${frame.id}\n` : ''}event: ${frame.event}\ndata: ${data}\n\n`);
  };

  /**
   * The run's event stream, as its plan scripts it.
   * @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res @param {FakeRun} run @param {string} token
   */
  const stream = (req, res, run, token) => {
    run.streams += 1;
    const plan = run.plan.stream;
    if (plan === 'unavailable') return json(res, 503, { error: { code: 'REQUEST_KERNEL_BUSY' } });
    if (plan === 'no-head') {
      const open = openStreams.get(token) ?? new Set();
      openStreams.set(token, open.add(res));
      res.on('close', () => open.delete(res));
      return; // never answers: the client's head timeout ends it
    }
    const url = new URL(req.url ?? '', 'http://fake.invalid');
    const after = Number(url.searchParams.get('after') ?? '0') || 0;
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-store', 'x-accel-buffering': 'no', connection: 'close' });
    res.write(': sfx-api run event stream\n\n');
    const open = openStreams.get(token) ?? new Set();
    openStreams.set(token, open.add(res));
    let cursor = after;
    let closed = false;
    /** @type {ReturnType<typeof setInterval> | undefined} */
    let timer;
    const close = () => {
      closed = true;
      if (timer) (clearInterval(timer), timers.delete(timer));
      open.delete(res);
    };
    res.on('close', close);
    if (plan === 'not-held') {
      writeFrame(res, run.runId, { event: 'end', data: { runId: run.runId, state: 'admitted', cursor: after } });
      return res.end();
    }
    /** Write every event after the cursor the run has written so far. */
    const flush = () => {
      for (const event of eventsOf(run)) {
        if (closed || event.cursor <= cursor) continue;
        writeFrame(res, run.runId, { id: event.cursor, event: event.kind, data: event });
        cursor = event.cursor;
        if (plan === 'drop' && run.streams === 1 && cursor >= 2) return 'drop';
        if (plan === 'session-ended' && cursor >= 2) return 'session-ended';
      }
      return null;
    };
    const step = () => {
      if (closed) return;
      const what = flush();
      // The connection ends without end, once what was written has been sent.
      if (what === 'drop') return (close(), res.end());
      if (what === 'session-ended') {
        writeFrame(res, run.runId, { event: 'session-ended', data: { runId: run.runId, cursor } });
        return (close(), res.end());
      }
      if (plan === 'silent') return; // keep-alives only, never an end
      if (ended(run)) {
        writeFrame(res, run.runId, { event: 'end', data: { runId: run.runId, state: stateNow(run), cursor } });
        return (close(), res.end());
      }
    };
    step();
    if (closed) return;
    timer = setInterval(() => {
      if (plan === 'silent' && !closed) res.write(': keepalive\n\n');
      step();
    }, 25);
    timers.add(timer);
  };

  /** A refusal's body as the API answers that status. @param {number} status */
  const refusalBody = (status) => (status === 404 ? { status: 'NOT_FOUND' } : status === 501 ? { error: { code: 'OPERATION_DISPATCH_NOT_DECLARED' } } : status === 401 ? callerRequired : { error: { code: 'REQUEST_KERNEL_BUSY' } });

  /**
   * A held run's retained events, generated from its account's counts by kind (the run-account contract's example of it):
   * admitted and started first, exited last, each kind's events from the event contract's example of that kind (or a
   * delivery phase's, renamed), brotli chunks of at most 500 events with their digests. Computed once, when the run is held (holdRun).
   * @param {HeldRun} h
   */
  const heldChunks = (h) => {
    if (h.chunks) return h.chunks;
    const order = [...h.kinds].sort((a, b) => (a.kind === 'run.admitted' ? -1 : b.kind === 'run.admitted' ? 1 : a.kind === 'run.started' ? -1 : b.kind === 'run.started' ? 1 : a.kind === 'run.exited' ? 1 : b.kind === 'run.exited' ? -1 : 0));
    const t0 = Date.parse(h.run.run.startedAt);
    const t1 = Date.parse(h.run.run.endedAt);
    const total = order.reduce((n, k) => n + k.count, 0);
    /** @type {any[]} */
    const events = [];
    for (const { kind, count } of order) {
      for (let i = 0; i < count; i++) {
        const base = kind === 'run.exited' ? eventExample('run.exited', (e) => e.payload.state === h.run.run.state) ?? eventExample('run.exited') : eventExample(kind) ?? { ...eventExample('delivery-phase'), kind };
        const cursor = events.length + 1;
        events.push({ ...base, eventId: `urn:sfx-api:run-event:${h.runId}:${cursor}`, cursor, at: new Date(t0 + Math.floor(((t1 - t0) * cursor) / Math.max(1, total))).toISOString() });
      }
    }
    /** @type {any[]} */
    const chunks = [];
    for (let i = 0; i < events.length; i += 500) {
      const batch = events.slice(i, i + 500);
      const compressed = zlib.brotliCompressSync(Buffer.from(JSON.stringify(batch), 'utf8'));
      chunks.push({ firstCursor: batch[0].cursor, lastCursor: batch[batch.length - 1].cursor, recordCount: batch.length, sha256: crypto.createHash('sha256').update(compressed).digest('hex'), content: compressed.toString('base64') });
    }
    h.chunks = { status: 'READ', runId: h.runId, chunkCount: chunks.length, ...(chunks.length ? { lastCursor: chunks[chunks.length - 1].lastCursor } : {}), chunks };
    return h.chunks;
  };

  const server = http.createServer(async (req, res) => {
    /** @type {Buffer[]} */
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    let body;
    try {
      body = raw ? JSON.parse(raw) : undefined;
    } catch {
      body = raw;
    }
    const url = new URL(req.url ?? '', 'http://fake.invalid');
    const path = url.pathname;
    requests.push({ method: String(req.method), path, query: Object.fromEntries(url.searchParams), headers: req.headers, body, raw });
    answering.set(res, { method: String(req.method), path });

    if (mode === 'down') return req.socket.destroy();
    if (mode === 'slow') await new Promise((r) => setTimeout(r, opts.slowMs ?? 2000));
    if (mode === 'garbage') return json(res, 200, { status: 'SOMETHING_ELSE', token: 'not a bearer' });
    if (mode === 'html502') {
      res.writeHead(502, { 'content-type': 'text/html' });
      return res.end('<html><body><h1>502 - Web server received an invalid response</h1></body></html>');
    }
    if (mode === 'unavailable') return json(res, 503, { status: 'IDENTITY_UNAVAILABLE' });
    if (mode === 'throttled') return json(res, 429, { status: 'THROTTLED' });

    if (req.method === 'POST' && path === '/sfx/v1/session') {
      const input = /** @type {any} */ (body);
      if (!input || typeof input !== 'object' || !IDENTIFIER.test(String(input.identifier ?? '')) || !PASSWORD.test(String(input.password ?? ''))) {
        return json(res, 400, { status: 'LOGIN_INPUT_INVALID' });
      }
      const account = accounts.get(input.identifier);
      if (!account || account.password !== input.password) return json(res, 401, { status: 'AUTHENTICATION_REJECTED' });
      const token = crypto.randomBytes(32).toString('base64');
      const session = { principalId: account.principalId, sessionId: crypto.randomUUID(), expiresAt: now() + sessionMs, revoked: false };
      sessions.set(token, session);
      return json(res, 200, { status: 'AUTHENTICATED', tokenType: 'Bearer', token, sessionId: session.sessionId, principalId: session.principalId, expiresAt: dbInstant(session.expiresAt) });
    }
    if (req.method === 'GET' && path === '/sfx/v1/session') {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      const s = caller.session;
      return json(res, 200, { status: 'READ', kind: 'user', principalId: s.principalId, sessionId: s.sessionId, sessionExpiresAt: dbInstant(s.expiresAt) });
    }
    if (req.method === 'POST' && path === '/sfx/v1/session/logout') {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      caller.session.revoked = true;
      return json(res, 200, { status: 'REVOKED' });
    }
    if (req.method === 'GET' && path === '/sfx/v1/circuits') {
      if (!live(req)) return json(res, 401, callerRequired);
      return json(res, 200, catalog);
    }
    const circuit = /^\/sfx\/v1\/circuits\/([^/]+)\/(details|scenario)$/.exec(path);
    if (req.method === 'GET' && circuit) {
      if (!live(req)) return json(res, 401, callerRequired);
      const capabilityId = decodeURIComponent(circuit[1]);
      if (declaredReads.has(capabilityId)) {
        const reads = declaredReads.get(capabilityId);
        const answer = circuit[2] === 'details' ? reads.details : reads.scenarios[url.searchParams.get('detailId') ?? ''];
        if (answer) return json(res, 200, answer);
        return json(res, 404, { error: { code: 'CELL_EXECUTION_FAILED', message: 'LIVE_CIRCUIT_DETAIL_NOT_FOUND' } });
      }
      if (circuit[2] === 'scenario' && declarations.has(capabilityId)) {
        const declaration = declarations.get(capabilityId);
        if (!declaration) return json(res, 404, { error: { code: 'CELL_EXECUTION_FAILED', message: 'LIVE_CIRCUIT_DETAIL_NOT_FOUND' } });
        const item = { id: `contract:${declaration.revision}`, kind: 'contract', label: declaration.id, definitionDigest: declaration.digest, definitionPk: declaration.revision };
        return json(res, 200, {
          contractId: 'live-scenario-circuit.v1', status: 'AVAILABLE', capabilityId,
          identity: { capabilityVersionPk: declaration.revision, definitionDigest: declaration.digest.replace(/^sha256:/, '') },
          navigation: { items: [item] },
          ...(url.searchParams.has('detailId') ? { detail: { ...item, body: declaration.schema } } : {}),
        });
      }
      const row = /** @type {any[]} */ (Array.isArray(catalog) ? catalog : []).find((r) => r.capabilityId === capabilityId);
      if (circuit[2] === 'details') {
        const [read, notFound] = examplesOf('external/sfx-api/details.schema.json');
        if (!row) return json(res, 404, { ...notFound, capabilityId });
        const sets = JSON.parse(JSON.stringify(read.sets).replaceAll(read.capabilityId, capabilityId));
        return json(res, 200, { ...read, capabilityId, namespaceId: row.namespaceId, sets });
      }
      if (!row) return json(res, 404, { error: { code: 'CELL_EXECUTION_FAILED', message: 'LIVE_CIRCUIT_CAPABILITY_NOT_FOUND' } });
      const scenario = exampleOf('external/sfx-api/scenario.schema.json');
      const detailId = url.searchParams.get('detailId');
      const item = scenario.navigation.items.find((/** @type {any} */ i) => i.id === detailId);
      if (detailId && !item) return json(res, 404, { error: { code: 'CELL_EXECUTION_FAILED', message: 'LIVE_CIRCUIT_DETAIL_NOT_FOUND' } });
      return json(res, 200, { ...scenario, capabilityId, namespaceId: row.namespaceId, ...(item ? { detail: { id: item.id, kind: item.kind, label: item.label, status: item.status, body: { type: 'object', additionalProperties: false, required: ['path'], properties: { path: { type: 'string' } } } } } : {}) });
    }
    const provider = /^\/sfx\/v1\/providers\/([^/]+)\/inspection$/.exec(path);
    if (req.method === 'GET' && provider) {
      if (!live(req)) return json(res, 401, callerRequired);
      const inspection = exampleOf('external/sfx-api/inspection.schema.json');
      const providerId = decodeURIComponent(provider[1]);
      const rows = inspection.resultSets.map((/** @type {any} */ s) => JSON.parse(JSON.stringify(s).replaceAll(inspection.providerId, providerId)));
      // The sets the website must never keep (raw SQL, model prompts), and one past the rows bound.
      rows.push(
        { name: 'provider_update_targets', columns: ['result_set', 'owner_kind', 'update_call'], rows: [{ result_set: 'provider_update_targets', owner_kind: 'PROVIDER', update_call: 'EXEC model.update_definition_value @path = N\'x\'' }] },
        { name: 'provider_invocations', columns: ['result_set', 'owner_id', 'system_texts'], rows: [{ result_set: 'provider_invocations', owner_id: providerId, system_texts: 'You are the system prompt of a model.' }] },
        { name: 'provider_engagements', columns: ['result_set', 'engagement_kind', 'capability_id', 'endpoint_state'], rows: Array.from({ length: 150 }, (_, i) => ({ result_set: 'provider_engagements', engagement_kind: 'OVERLAY', capability_id: `capability-${i + 1}`, endpoint_state: 'DECLARED' })) }
      );
      return json(res, 200, { ...inspection, providerId, resultSets: rows });
    }
    if (req.method === 'POST' && path === '/sfx/v1/runs') {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      const key = req.headers['idempotency-key'];
      /** @type {FakeRun} */
      const runId = crypto.randomUUID();
      const plan = structuredClone(runPlan);
      const run = { runId, principalId: caller.session.principalId, idempotencyKey: typeof key === 'string' ? key : undefined, body, plan, reads: 0, admittedAt: now(), streams: 0, carried: (plan.carries ?? []).map((r) => ({ ...r, run: runId })) };
      runs.set(run.runId, run);
      admissions.push(run);
      return json(res, 202, { runId: run.runId });
    }
    // A run the API holds for a principal that this website never admitted: its reads, to that principal only.
    const heldPath = /^\/sfx\/v1\/(?:retained-runs\/([^/]+)|runs\/([^/]+)(\/output|\/events|\/graph)?)$/.exec(path);
    const heldRun = heldPath ? held.get(decodeURIComponent(heldPath[1] ?? heldPath[2])) : undefined;
    if (req.method === 'GET' && heldPath && heldRun) {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      if (heldRun.principalId !== caller.session.principalId) return json(res, 404, heldPath[1] ? { status: 'NOT_FOUND' } : notDeclared);
      if (heldPath[1]) return json(res, 200, heldRun.retained);
      const view = heldPath[3];
      if (!view) return json(res, 200, heldRun.run);
      if (view === '/output') return json(res, 200, heldRun.output);
      if (view === '/graph') return json(res, 200, { status: 'READ', runId: heldRun.runId, graphs: null });
      return json(res, 200, heldChunks(heldRun));
    }
    const retained = /^\/sfx\/v1\/retained-runs\/([^/]+)$/.exec(path);
    if (req.method === 'GET' && retained) {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      const run = runs.get(decodeURIComponent(retained[1]));
      if (!run || run.principalId !== caller.session.principalId) return json(res, 404, { status: 'NOT_FOUND' });
      const example = examplesOf('external/sfx-api/retained.schema.json')[run.plan.retained === 'complete' ? 1 : 0];
      return json(res, 200, { ...example, runId: run.runId, run: { ...example.run, runId: run.runId } });
    }
    const runPath = /^\/sfx\/v1\/runs\/([^/]+)(\/output|\/events|\/events\/stream|\/graph|\/delivery)?$/.exec(path);
    if (req.method === 'GET' && runPath) {
      const caller = live(req);
      if (!caller) return json(res, 401, callerRequired);
      const runId = decodeURIComponent(runPath[1]);
      const run = runs.get(runId);
      const own = run && run.principalId === caller.session.principalId ? run : null;
      const view = runPath[2];
      // The events read never answers 404: an unknown or another caller's run reads no chunks. A run whose events read was
      // made unavailable (eventsUnavailable) answers 503, as a busy kernel does.
      if (view === '/events' && unreadable.has(runId)) return json(res, 503, { error: { code: 'REQUEST_KERNEL_BUSY' } });
      if (view === '/events') return json(res, 200, own ? chunksOf(own) : { status: 'READ', runId, chunkCount: 0, chunks: [] });
      if (view === '/events/stream') return own ? stream(req, res, own, /** @type {string} */ (live(req)?.token)) : json(res, 404, { status: 'NOT_FOUND', runId });
      // The run's execution delivery: declared without a dispatch, so 501 for every caller (it is not the delivered page).
      if (view === '/delivery') return json(res, 501, { error: { code: 'OPERATION_DISPATCH_NOT_DECLARED' } });
      if (!own) return json(res, 404, view === '/graph' ? { status: 'NOT_FOUND' } : notDeclared);
      if (view === '/graph') return own.plan.graph === 'ok' ? json(res, 200, { status: 'READ', runId, graphs: null }) : json(res, 503, { error: { code: 'REQUEST_KERNEL_BUSY' } });
      if (view === '/output') {
        if (own.plan.output === 'not-found' || !ended(own)) return json(res, 404, notDeclared);
        return json(res, 200, outputOf(own));
      }
      if (own.plan.read !== 'ok') return json(res, 404, notDeclared);
      const state = own.plan.states[Math.min(own.reads, own.plan.states.length - 1)];
      own.reads += 1;
      return json(res, 200, { status: 'READ', runId: own.runId, run: runDocument(own, state) });
    }
    return json(res, 404, notDeclared);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  t.after(async () => {
    for (const timer of timers) clearInterval(timer);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
  });

  return {
    /** The SFX_API_ORIGIN to give the app. */
    origin: `http://127.0.0.1:${port}`,
    /**
     * An account that can sign in. Returns its principal id.
     * @param {string} identifier @param {string} password @param {string} [principalId]
     */
    addAccount(identifier, password, principalId = crypto.randomUUID()) {
      accounts.set(identifier, { password, principalId });
      return principalId;
    },
    /** @param {FakeMode} next */
    setMode(next) {
      mode = next;
    },
    /**
     * Whether one run's events read answers 503 (a busy kernel) while every other read answers as usual: a page that draws
     * from that read says it was not read just now.
     * @param {string} runId @param {boolean} on
     */
    eventsUnavailable(runId, on) {
      if (on) unreadable.add(runId);
      else unreadable.delete(runId);
    },
    /** Replace the circuit catalog live callers read (default: the circuits contract's example). @param {unknown} next */
    setCatalog(next) {
      catalog = next;
    },
    /** @param {string} capabilityId @param {any} declaration Null makes the current declaration unavailable. */
    setContract(capabilityId, declaration) {
      declarations.set(capabilityId, structuredClone(declaration));
    },
    /** @param {string} capabilityId @param {any} reads */
    setDeclaredReads(capabilityId, reads) {
      if (reads === null) declaredReads.delete(capabilityId);
      else declaredReads.set(capabilityId, structuredClone(reads));
    },
    /** The catalog live callers read now. */
    catalog: () => catalog,
    /** End a session as the identity service would (revoked elsewhere). @param {string} token */
    revoke(token) {
      const s = sessions.get(token);
      if (s) s.revoked = true;
    },
    /**
     * How runs admitted from now on behave (unset parts keep the default: not written, running, completed).
     * @param {Partial<RunPlan>} [plan]
     */
    planRuns(plan = {}) {
      runPlan = { ...defaultRunPlan(), ...plan };
    },
    /**
     * A record the estate returns into a running run of this fake's, as given (its run member untouched): its events carry
     * it next, after what they carried before (RD8).
     * @param {string} runId @param {Record<string, unknown>} record
     */
    carry(runId, record) {
      const run = runs.get(runId);
      if (!run) throw new Error(`no run ${runId}`);
      run.carried.push(structuredClone(record));
    },
    /**
     * Hold one of the runs the run contracts' examples describe for a principal, as the API holds a run this website never
     * admitted (the SideFX CLI's, another consumer's): its run, output, retained-run and events reads then answer
     * that principal, and anyone else 404 (docs/incident-operations-plan.md 7.8, U25).
     * @param {string} principalId @param {string} runId one of the run contract's examples' runs that the output, retained
     *   and run-account contracts' examples also hold
     */
    holdRun(principalId, runId) {
      const pick = (/** @type {string} */ file) => examplesOf(file).find((/** @type {any} */ e) => e.runId === runId);
      const run = pick('external/sfx-api/run.schema.json');
      const output = pick('external/sfx-api/output.schema.json');
      const retainedRun = pick('external/sfx-api/retained.schema.json');
      const account = pick('workbench/run-account.schema.json');
      if (!run || !output || !retainedRun || !account) throw new Error(`no contract example holds run ${runId}`);
      const h = { principalId, runId, run, output, retained: retainedRun, kinds: account.events.kinds };
      // Built now, not on the first read: generating and compressing thousands of events (5,567 for 82edb03d) took longer
      // than the client's timeout, so a first read timed out in the fake only. The chunks served are the same.
      heldChunks(h);
      held.set(runId, h);
    },
    /**
     * Hold only a finished run's output for a principal, as answered (a kept check's run, whose answer the composer reads
     * its findings from: src/server/workbench/compose-check.js); null releases it. Its other reads are not held.
     * @param {string} principalId @param {string} runId @param {Record<string, unknown> | null} output
     */
    holdOutput(principalId, runId, output) {
      if (output === null) held.delete(runId);
      else held.set(runId, /** @type {any} */ ({ principalId, runId, run: null, output: { status: 'READ', runId, output: structuredClone(output) }, retained: null, kinds: [] }));
    },
    /** Runs held for a principal (holdRun), by id. */
    held,
    /** Every admission a live caller made, in order, with its idempotency key, body and plan. */
    admissions,
    /** Admitted runs by id. */
    runs,
    /** Every request received, in order. */
    requests,
    /** Every JSON answer given, in order, with the mode it was given in. */
    answers,
    /** Every stream frame written, in order. */
    frames,
    /** How many stream connections carrying this bearer are still open. @param {string} token */
    openStreams: (token) => openStreams.get(token)?.size ?? 0,
    /** Live and ended sessions by bearer. */
    sessions,
  };
}

/** @typedef {Awaited<ReturnType<typeof fakeSfxApi>>} FakeSfxApi */
