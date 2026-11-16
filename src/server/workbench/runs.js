// @ts-check
/**
 * Runs, inspected (docs/incident-operations-plan.md 7.8, RN1 to RN3; screens 23 to 29): the runs track's server module.
 *
 *   The Runs tab: the person's own runs, from their conversations' turns (their run ids) and their kept accounts, each
 *   with its three facets apart (the run store's state, the outcome, the evidence) and where it started (a
 *   conversation, a board's unit, an incident's act, or reached by its id). Listing reads nothing from the API. No
 *   published read lists a person's runs (U25), so a run started elsewhere appears once inspected by its id and kept.
 *   A run's page: read with the person's own bearer through the four published reads (readRun, readRunOutput,
 *   readRunEvents, readRetainedRun). A read that fails, breaks its contract or passes its bound is unavailable and the
 *   page says which; nothing of it is used (H4). Another principal's run answers 404 at the API: not found here too (W6).
 *   RN2: the account is reduced once and kept, create-only, under <principal>.<runId> (workbench/run-account) only when
 *   the retained run says its capture is complete and its trace complete and all four reads answered. It holds counts,
 *   codes, times, digests and spans, never a payload (RI16), every list bounded by policy/workbench runs (X4). An
 *   incomplete run is never kept: Check now reads it again, and nothing is retried on its own (X5). A kept run is drawn
 *   from its account, and its outcome's own words (its view, a failure verbatim, the reply, a continuation's next
 *   obligation) from the output read again when the page is viewed, so they are never kept.
 *   RN3: Continue from a kept continuation proposes one turn waiting for approval (service.proposeTurn), in the run's
 *   own conversation when it came from one, else in a new one, with the original objective; the approve post admits it
 *   once to the OV3 entry's continuation contract (W1, W2). Opening, inspecting and Check now admit nothing (X2).
 *
 *   X1, RI13, W10: the reduction is generic over the evidence (events counted by kind, the root's nested invocations by
 *   capability, the outcome's own turns by their codes, spans of time, where payloads were kept) and repeats are counted,
 *   never interpreted. Every code is shown as answered, with words only from the outcome's published view; the workbench
 *   diagnoses nothing. No module names a record's contract, a capability or a state code (RI12).
 *
 *   The Orchestration tab (docs/compose-orchestration-plan.md 7.3, 7.4): the run's calls as a tree, from its retained
 *   events read with the person's own bearer when the tab is viewed (an account keeps no event, so a kept run's are read
 *   again), through src/lib/run-calls.js and src/lib/orchestration-view.js (Ring 0: every box placed there, the call
 *   kinds as policy/workbench compose.callKinds words them). Viewing reads only; it admits nothing (X2). A read that
 *   failed, broke its contract or passed its bound draws nothing of the run (H4).
 *
 * Interface (src/server/workbench/admin.js calls it):
 *   createRunsInspected({reads, store, conversations, proposeTurn, published, policy, logger, now}) -> RunsInspected
 *     reads          {readRun, readOutput, readEvents, readRetainedRun} | null: read functions only (X2), null while
 *                    SideFX sign-in is off
 *     store          the content store: collection `run-accounts` (workbench/run-account), create-only writes
 *     conversations  the person's own conversations (service.list): where their runs started
 *     proposeTurn    service.proposeTurn: proposes a ready turn, admits nothing; the approve post admits it (W1)
 *     published      the outcome view published for a contract id (src/server/workbench/views.js published)
 *   runs.inspected(value) -> the run id ?run= names, or null when it is not one (policy/sfx-api's runId pattern)
 *   runs.list(r, inspect?) -> workbench/operations/runs#/$defs/runs
 *   runs.page(r, runId, tab, view?) -> workbench/operations/runs#/$defs/run, or null (404: not one of the person's runs);
 *                  view: the Orchestration tab's URL state (open, steps, derive, outline: query/workbench v7)
 *   runs.continue(r, runId) -> {notice: 'continuation-proposed', conversationId} | {notice: <a query/workbench notice>}
 *   runs.continuesOf(turn) -> workbench/operations/runs#/$defs/continues | undefined (a stored turn's continues)
 */
import { ContentConflictError } from '../../store/content/documents.js';
import { sfxApiPolicy } from '../../policy/sfx-api.js';
import { classifyKept, exactJson, jsonSpan } from '../../lib/outcome.js';
import { resolveOutcome } from '../../lib/outcome-view.js';
import { localName, runCalls } from '../../lib/run-calls.js';
import { captureRun, producerCall } from '../../lib/composition-run-capture.js';
import { resolvePointer } from '../../lib/projection.js';
import { orchestrationView } from '../../lib/orchestration-view.js';
import { principalOf } from './store.js';
import { validate as validOutcome } from '../../generated/validators/workbench-outcome-model.js';

/** @typedef {import('./admin.js').OpsRequest} OpsRequest */
/** @typedef {'summary'|'turns'|'evidence'|'timing'|'data'|'orchestration'} RunTab */
/**
 * The Orchestration tab's URL state (query/workbench v7): the deepest open card, the card whose steps are shown, the
 * call the derive sheet starts from, and the outline in the canvas's place.
 * @typedef {{open?: string, steps?: string, derive?: string, outline?: boolean}} OrchestrationState
 */
/** @typedef {'all'|'not-fulfilled'|'failed'|'not-kept'|'running'} RunFilter */
/** @typedef {'readRun'|'readRunOutput'|'readRunEvents'|'readRetainedRun'} ReadName */
/** @typedef {'ok'|'kept'|'none'|'unavailable'|'not-read'} ReadState */
/** @typedef {import('../../sfx-api/client.js').ReadFailure} ReadFailure */
/** @typedef {{code: string, label?: string, tone?: string}} Word */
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
 *   inspected: (value: string) => string | null,
 *   list: (r: OpsRequest, inspect?: {state: 'invalid'|'not-found', runId?: string}) => Promise<Record<string, any>>,
 *   page: (r: OpsRequest, runId: string, tab: RunTab, view?: OrchestrationState) => Promise<Record<string, any> | null>,
 *   continue: (r: OpsRequest, runId: string) => Promise<{notice: string, conversationId?: string}>,
 *   continuesOf: (turn: any) => Record<string, any> | undefined,
 * }} RunsInspected
 */

const COLLECTION = /** @type {const} */ ('run-accounts');
/** A value shaped like a code (upper case and underscores): what the reduction keeps as a code (X1). */
const CODE_SHAPE = /^[A-Z][A-Z0-9_]{0,63}$/;
/** workbench/defs code. */
const CODE = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;
/** run-account name: a member's name. */
const NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const KIND = /^[A-Za-z][A-Za-z0-9_.:-]{0,79}$/;
/** workbench/defs capabilityId; run-account span name. */
const CAPABILITY = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
const NAMESPACE = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX_DIGEST = /^(?:sha256:)?[0-9a-f]{64}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** The SHA-256 of zero bytes, in hex and in base64: a digest equal to it names no bytes at all. */
const EMPTY_SHA256 = ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='];
const LINE_BREAK = /\r?\n/;
/** Text the view data may carry (operations-defs text): no control character but tab and line breaks. */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const LABEL_CONTROL = /[\u0000-\u001f\u007f]/g;
const LABEL_MAX = 200;
const POINTER_SEGMENT = /^[^\u0000-\u001f\u007f/~]{1,80}$/;
/** Turn phases that end nothing: a turn in one of them is not a run that ended. */
const OPEN_PHASES = new Set(['admitting', 'running']);
/** Turn phases a continuation turn can no longer be in to count as proposed. */
const DROPPED_PHASES = new Set(['cancelled', 'superseded', 'refused']);
const FILTERS = /** @type {const} */ (['all', 'not-fulfilled', 'failed', 'not-kept', 'running']);

/** p and the principal id without dashes (workbench/operations-defs runAccountId). @param {string} principalId */
const keyOf = (principalId) => `p${principalId.toLowerCase().replace(/-/g, '')}`;
/** An API instant as the store keeps it (workbench/defs timestamp). @param {unknown} v */
const instant = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : undefined);
/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
/** A text as the view data carries it: control characters dropped, bounded. @param {string} s @param {number} max */
const textOf = (s, max) => {
  const t = s.replace(CONTROL, '');
  return t.trim() ? [...t].slice(0, max).join('') : undefined;
};
/** One line, bounded (operations-defs label). @param {string} s */
const labelOf = (s) => {
  const line = (s.split(LINE_BREAK).find((l) => l.trim()) ?? '').replace(LABEL_CONTROL, ' ').trim();
  return line ? [...line].slice(0, LABEL_MAX).join('') : undefined;
};
/** A JSON pointer from its segments, or undefined when a segment is not one the view data allows. @param {string[]} parts */
const pointerOf = (parts) => (parts.length <= 8 && parts.every((p) => POINTER_SEGMENT.test(p)) ? parts.map((p) => `/${p}`).join('') : undefined);

/**
 * Where a view binds codes: absolute bindings (outside any rows) and bindings relative to a block's rows, each to its
 * map's name. Generic over the view (W10): the frame looks a code's words up by the member that holds it.
 * @param {any} view
 */
function bindingsOf(view) {
  /** @type {Map<string, string>} */
  const top = new Map();
  /** @type {Map<string, string>} */
  const rows = new Map();
  const ROWS = ['rows', 'entries', 'items'];
  /** @param {unknown} x @param {boolean} inRows */
  const visit = (x, inRows) => {
    if (Array.isArray(x)) return x.forEach((y) => visit(y, inRows));
    if (!isObject(x)) return;
    if (typeof x.pointer === 'string' && typeof x.map === 'string') {
      const into = inRows ? rows : top;
      if (!into.has(x.pointer)) into.set(x.pointer, x.map);
    }
    const rowed = ROWS.some((k) => isObject(x[k]) && typeof x[k].pointer === 'string');
    for (const [k, v] of Object.entries(x)) if (v && typeof v === 'object') visit(v, inRows || (rowed && !ROWS.includes(k)));
  };
  if (view) {
    visit(view.blocks, false);
    if (isObject(view.outcomeStatus) && typeof view.outcomeStatus.map === 'string' && !top.has(view.outcomeStatus.pointer)) top.set(view.outcomeStatus.pointer, view.outcomeStatus.map);
  }
  return { top, rows };
}

/**
 * A code as answered, with the words its view's map gives it for that member (W10), when it gives any.
 * @param {any} view @param {Map<string, string> | undefined} scope @param {string} name @param {string} code
 * @returns {Word}
 */
function wordOf(view, scope, name, code) {
  const map = scope?.get(`/${name}`);
  const entry = map && view && isObject(view.maps?.[map]) && Object.hasOwn(view.maps[map], code) ? view.maps[map][code] : undefined;
  return entry && typeof entry.label === 'string' ? { code, label: entry.label, tone: typeof entry.tone === 'string' ? entry.tone : 'neutral' } : { code };
}

/** The codes of an object: its members whose values are shaped like a code (X1). @param {Record<string, any>} o @param {number} max */
const codesOf = (o, max) => Object.entries(o).filter(([k, v]) => NAME.test(k) && typeof v === 'string' && CODE_SHAPE.test(v)).slice(0, max).map(([name, code]) => ({ name, code }));
/** The counts of an object: its non-negative integer members and its array members' lengths. @param {Record<string, any>} o @param {number} max */
const countsOf = (o, max) =>
  Object.entries(o)
    .filter(([k]) => NAME.test(k))
    .flatMap(([name, v]) => (Number.isSafeInteger(v) && v >= 0 ? [{ name, count: v }] : Array.isArray(v) ? [{ name, count: v.length, items: /** @type {const} */ (true) }] : []))
    .slice(0, max);
/** The outcome's own turns: its first array member of objects that each name an integer turn. @param {Record<string, any>} o */
const turnsOf = (o) => Object.values(o).find((v) => Array.isArray(v) && v.length > 0 && v.every((t) => isObject(t) && Number.isSafeInteger(t.turn) && t.turn >= 0)) ?? [];

/**
 * Reduce a run's reads to its account's body (workbench/run-account without its key and its two consts): generic over
 * the evidence (X1), every list bounded by policy/workbench runs (X4), never a payload (RI16).
 * @param {{run: Record<string, any> | null, retained: Record<string, any> | null, events: Record<string, any>[] | null,
 *   eventsDigest?: string, output: Record<string, any> | null, outputDigest?: string}} read
 * @param {import('../../policy/workbench.js').WorkbenchPolicy['runs']} bounds
 */
export function reduceRun(read, bounds) {
  let truncated = false;
  /** @template T @param {T[]} list @param {number} max @returns {T[]} */
  const bounded = (list, max) => {
    if (list.length > max) truncated = true;
    return list.slice(0, max);
  };
  const run = read.run ?? {};
  const retained = read.retained ?? {};
  const events = read.events ?? [];
  const capability = isObject(run.capability) ? run.capability : {};
  const admitted = events.find((e) => e.kind === 'run.admitted');
  const exited = events.findLast((e) => e.kind === 'run.exited');
  /** @type {Record<string, any>} */
  const runFacet = {
    ...(typeof capability.subject === 'string' && CAPABILITY.test(capability.subject) ? { capabilityId: capability.subject } : typeof retained.capabilityId === 'string' && CAPABILITY.test(retained.capabilityId) ? { capabilityId: retained.capabilityId } : {}),
    ...(typeof capability.namespace === 'string' && NAMESPACE.test(capability.namespace) ? { namespaceId: capability.namespace } : typeof retained.namespaceId === 'string' && NAMESPACE.test(retained.namespaceId) ? { namespaceId: retained.namespaceId } : {}),
    state: typeof run.state === 'string' && CODE.test(run.state) ? run.state : 'unknown',
    ...(Number.isSafeInteger(run.exitCode) || run.exitCode === null ? { exitCode: run.exitCode } : {}),
    ...(typeof run.partial === 'boolean' ? { partial: run.partial } : {}),
    ...((instant(retained.admittedAt) ?? instant(admitted?.payload?.admittedAt)) ? { admittedAt: instant(retained.admittedAt) ?? instant(admitted?.payload?.admittedAt) } : {}),
    ...(instant(run.startedAt) ? { startedAt: instant(run.startedAt) } : {}),
    ...(instant(run.endedAt) ? { endedAt: instant(run.endedAt) } : {}),
  };
  /** @type {Record<string, any>} */
  const retainedFacet = {
    ...(Number.isSafeInteger(retained.latestCursor) && retained.latestCursor >= 0 ? { latestCursor: retained.latestCursor } : {}),
    ...(typeof retained.materialDigest === 'string' && HEX_DIGEST.test(retained.materialDigest) ? { materialDigest: retained.materialDigest } : {}),
    ...(typeof retained.trust === 'string' && CODE.test(retained.trust) ? { trust: retained.trust } : {}),
    ...(read.retained ? { graph: retained.graph == null && retained.graphs == null ? 'none' : 'kept' } : {}),
  };

  // The events, counted by kind in the order each first appeared.
  /** @type {Map<string, number>} */
  const kinds = new Map();
  for (const e of events) {
    const k = typeof e.kind === 'string' && KIND.test(e.kind) ? e.kind : 'unknown';
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
  }
  const listed = bounded([...kinds], bounds.kindsMax);
  const others = [...kinds].slice(bounds.kindsMax).reduce((n, [, c]) => n + c, 0);
  const capture = isObject(exited?.payload?.capture) ? exited.payload.capture : {};
  const dropped = Number.isSafeInteger(capture.dropped) ? capture.dropped : Number.isSafeInteger(exited?.payload?.droppedEvents) ? exited.payload.droppedEvents : 0;
  const eventsFacet = {
    count: events.length,
    ...(events.length ? { firstCursor: events[0].cursor, lastCursor: events[events.length - 1].cursor } : {}),
    gaps: 0,
    dropped,
    ...(Number.isSafeInteger(capture.records) && capture.records >= 0 ? { captureRecords: capture.records } : {}),
    kinds: listed.map(([kind, count]) => ({ kind, count })),
    ...(others ? { otherKinds: others } : {}),
  };

  // Where payloads were kept: the testimonies that name a kept payload (a payloadRef), and when.
  const testimonies = events.filter((e) => e.kind === 'observation');
  const keptPayload = (/** @type {any} */ e) => isObject(e.payload?.outcomeShape?.payloadRef);
  const withPayload = testimonies.filter(keptPayload);
  const times = withPayload.map((e) => instant(e.at)).filter(Boolean).sort();
  const payloads = testimonies.length
    ? { testimonies: testimonies.length, kept: withPayload.length, without: testimonies.length - withPayload.length, ...(times.length ? { from: times[0], to: times[times.length - 1] } : {}) }
    : undefined;

  // The root's own nested invocations (their parent is not itself nested), counted by capability; each one's span.
  const invocations = events.filter((e) => e.kind === 'nested-capability-invocation.v1' && isObject(e.payload));
  const nestedRoots = new Set(invocations.map((e) => e.payload.rootExecutionId));
  const own = invocations.filter((e) => !nestedRoots.has(e.payload.parentRootExecutionId) && typeof e.payload.capabilityId === 'string' && CAPABILITY.test(e.payload.capabilityId));
  /** @type {Map<string, number>} */
  const nested = new Map();
  for (const e of own) nested.set(e.payload.capabilityId, (nested.get(e.payload.capabilityId) ?? 0) + 1);
  /** @type {Map<string, string>} */
  const returned = new Map();
  for (const e of events) if (e.kind === 'execution-outcome-returned.v1' && typeof e.payload?.rootExecutionId === 'string' && !returned.has(e.payload.rootExecutionId)) returned.set(e.payload.rootExecutionId, /** @type {string} */ (instant(e.at)));
  /** @type {Record<string, any>[]} */
  const spans = [];
  for (const e of own) {
    const from = instant(e.at);
    const to = returned.get(e.payload.rootExecutionId);
    if (from && to) spans.push({ kind: 'execution', name: e.payload.capabilityId, from, to });
  }
  for (const e of testimonies) {
    const p = e.payload ?? {};
    if (nestedRoots.has(p.rootExecutionId) || typeof p.cellId !== 'string' || !CAPABILITY.test(p.cellId)) continue;
    const from = instant(p.startedAt);
    const to = instant(p.completedAt);
    if (!from || !to) continue;
    spans.push({
      kind: 'cell', name: p.cellId, from, to,
      ...(typeof p.cellAltitude === 'string' && CODE.test(p.cellAltitude) ? { altitude: p.cellAltitude } : {}),
      ...(typeof p.outcomeVariant === 'string' && CODE.test(p.outcomeVariant) ? { variant: p.outcomeVariant } : {}),
      payloadKept: keptPayload(e),
    });
  }

  // The outcome's facet: its contract, its codes and counts, its own turns, its continuation.
  const out = read.output;
  const c = out && isObject(out.continuation) ? out.continuation : null;
  const continuation = c && typeof c.contractId === 'string' && CODE.test(c.contractId) && typeof c.reason === 'string' && CODE.test(c.reason) && UUID.test(String(c.resumeInput?.conversationId))
    ? { contractId: c.contractId, reason: c.reason, conversationId: c.resumeInput.conversationId }
    : undefined;
  const outcome = out
    ? { ...(typeof out.contractId === 'string' && CODE.test(out.contractId) ? { contractId: out.contractId } : {}), codes: bounded(codesOf(out, Infinity), bounds.codesMax), counts: bounded(countsOf(out, Infinity), bounds.codesMax) }
    : undefined;
  const iterations = out ? bounded(turnsOf(out), bounds.iterationsMax).map((t) => ({ turn: t.turn, codes: codesOf(t, 20) })) : [];

  const digests = [
    ...(typeof retained.materialDigest === 'string' && HEX_DIGEST.test(retained.materialDigest) ? [{ name: 'materialDigest', digest: retained.materialDigest }] : []),
    ...(read.outputDigest && DIGEST.test(read.outputDigest) ? [{ name: 'outputDigest', digest: read.outputDigest }] : []),
    ...(read.eventsDigest && DIGEST.test(read.eventsDigest) ? [{ name: 'eventsDigest', digest: read.eventsDigest }] : []),
  ];
  return {
    run: runFacet,
    retained: retainedFacet,
    events: eventsFacet,
    ...(payloads ? { payloads } : {}),
    ...(read.outputDigest && DIGEST.test(read.outputDigest) ? { outputDigest: read.outputDigest } : {}),
    ...(outcome ? { outcome } : {}),
    nested: bounded([...nested].map(([capabilityId, count]) => ({ capabilityId, count })), bounds.invocationsMax),
    iterations,
    spans: bounded(spans, bounds.spansMax),
    ...(continuation ? { continuation } : {}),
    digests: bounded(digests, bounds.digestsMax),
    ...(truncated ? { truncated: /** @type {const} */ (true) } : {}),
  };
}

/**
 * Every text of the outcome that spans lines, verbatim and bounded, with the scalar members beside it (screen 27).
 * @param {Record<string, any>} out @param {number} max
 */
function verbatimOf(out, max) {
  /** @type {Record<string, any>[]} */
  const found = [];
  /** @param {unknown} x @param {string[]} at */
  const walk = (x, at) => {
    if (found.length >= 20 || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach((y, i) => walk(y, [...at, String(i)]));
    const pointer = pointerOf(at);
    if (pointer !== undefined) {
      const o = /** @type {Record<string, any>} */ (x);
      const beside = Object.entries(o)
        .filter(([k, v]) => NAME.test(k) && (v === null || ['number', 'boolean'].includes(typeof v) || (typeof v === 'string' && !LINE_BREAK.test(v))))
        .slice(0, 20)
        .map(([name, v]) => ({ name, value: [...(v === null ? 'null' : v === '' ? '""' : String(v)).replace(LABEL_CONTROL, ' ')].slice(0, 200).join('') }));
      for (const [member, v] of Object.entries(o)) {
        if (found.length >= 20 || !NAME.test(member) || typeof v !== 'string' || !LINE_BREAK.test(v)) continue;
        const text = textOf(v, max);
        if (text) found.push({ pointer, member, text, length: [...v].length, beside });
      }
    }
    for (const [k, v] of Object.entries(x)) if (v && typeof v === 'object') walk(v, [...at, k]);
  };
  walk(out, []);
  return found;
}

/** Pointers of the outcome whose value is the digest of zero bytes. @param {Record<string, any>} out */
function emptyDigestsOf(out) {
  /** @type {string[]} */
  const found = [];
  /** @param {unknown} x @param {string[]} at */
  const walk = (x, at) => {
    if (found.length >= 20) return;
    if (typeof x === 'string') {
      const p = pointerOf(at);
      if (p && EMPTY_SHA256.includes(x.replace(/^sha256:/, ''))) found.push(p);
      return;
    }
    if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, [...at, k]);
  };
  walk(out, []);
  return found;
}

/**
 * @param {{
 *   reads: RunReads | null,
 *   store: import('../../store/content/documents.js').ContentStore,
 *   conversations: (principalId: string) => Promise<any[]>,
 *   proposeTurn: import('./service.js').WorkbenchService['proposeTurn'],
 *   published?: (contractId: string) => Promise<any>,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 * @returns {RunsInspected}
 */
export function createRunsInspected({ reads, store, conversations, proposeTurn, published, policy, logger, now }) {
  const bounds = policy.runs;
  const outcomeBounds = { ...policy.outcomes, replyMaxChars: policy.retained.replyMaxChars };
  const RUN_ID = new RegExp(sfxApiPolicy.pathParameters.runId);

  /**
   * The output's exact JSON text in the answer the run gave (the answer's own tokens at /output: C09), when the read
   * carried the answer's text.
   * @param {{text?: string}} read
   */
  const outputTextOf = (read) => (typeof read.text === 'string' ? jsonSpan(read.text, '/output') : undefined);

  /** The person's kept account of a run, or null. @param {string} principalId @param {string} runId */
  const accountOf = async (principalId, runId) => (await store.get(COLLECTION, `${keyOf(principalId)}.${runId}`))?.doc ?? null;

  /** Published views, looked up once per page. */
  function viewsCache() {
    /** @type {Map<string, any>} */
    const seen = new Map();
    /** @param {string | undefined} id */
    return async (id) => {
      if (!id || !published) return undefined;
      if (!seen.has(id)) seen.set(id, await published(id));
      return seen.get(id);
    };
  }

  /**
   * The outcome through its published view, or generically, with its Data tab (RI12, W10): the same resolver a turn's
   * answer uses, nested views looked up as the resolver meets them. Classified from the output's exact text as the run
   * answered it (Consumer Stability C09): within the drawing bounds it is drawn; past them its view says so and its Data
   * tab is still the whole JSON (src/lib/outcome.js classifyKept). The text is the answer's own (jsonSpan at /output),
   * else the value written back exactly.
   * @param {Record<string, any>} out @param {string} principalId @param {string} [text] the output's exact JSON text
   */
  async function modelOf(out, principalId, text) {
    /** @type {Map<string, any>} */
    const views = new Map();
    /** @type {Set<string>} */
    const pending = new Set();
    const context = {
      bounds: outcomeBounds,
      principalId,
      /** @param {string} id */
      views(id) {
        if (!views.has(id)) pending.add(id);
        return views.get(id);
      },
    };
    const classified = classifyKept(text ?? exactJson(out), outcomeBounds);
    let model = resolveOutcome(classified, context);
    for (let depth = 0; published && pending.size && depth <= outcomeBounds.maxNestedDepth; depth++) {
      const ids = [...pending];
      pending.clear();
      await Promise.all(ids.map(async (id) => views.set(id, await published(id))));
      model = resolveOutcome(classified, context);
    }
    if (!validOutcome(model)) throw new Error('a run\'s outcome as drawn violates the outcome model contract');
    return model;
  }

  /**
   * Where a run started, from the person's own conversations (RI11: an incident links only for a viewer holding the
   * incidents surface's role).
   * @param {OpsRequest} r @param {{doc: any, turn: any} | null} home
   */
  function originOf(r, home) {
    if (!home) return { kind: /** @type {const} */ ('inspected') };
    const { doc, turn } = home;
    const incidentId = doc.incidentId ?? (turn.about?.incidentId);
    const title = labelOf(String(doc.title ?? ''));
    const base = { conversationId: doc.conversationId, turnId: turn.turnId, ...(title ? { title } : {}) };
    if (incidentId) return { kind: /** @type {const} */ ('incident'), ...base, incidentId, ...(r.viewer.roles.includes(policy.surfaces.incidents) ? { incidentLink: /** @type {const} */ (true) } : {}) };
    if (doc.unit) return { kind: /** @type {const} */ ('unit'), ...base, unit: doc.unit };
    return { kind: /** @type {const} */ ('conversation'), ...base };
  }

  /** The conversation and turn a run came from, among the person's own. @param {any[]} docs @param {string} runId */
  const homeOf = (docs, runId) => {
    for (const doc of docs) for (const turn of doc.turns) if (turn.runId === runId) return { doc, turn };
    return null;
  };

  /** The outcome's status word, as its view's outcomeStatus reads it, else its first code as itself. @param {any} view @param {(name: string) => string | undefined} codeAt @param {{name: string, code: string}[]} codes */
  function statusOf(view, codeAt, codes) {
    const s = view?.outcomeStatus;
    if (isObject(s) && typeof s.pointer === 'string' && /^\/[^/]+$/.test(s.pointer)) {
      const code = codeAt(s.pointer.slice(1));
      if (code !== undefined) return wordOf(view, new Map([[s.pointer, s.map]]), s.pointer.slice(1), code);
    }
    return codes[0] ? { code: codes[0].code } : undefined;
  }

  /**
   * Keep a complete run's account, create-only (RN2). A conflict means it was kept already, which changes nothing.
   * @param {string} principalId @param {string} runId @param {Record<string, any>} body
   */
  async function keep(principalId, runId, body) {
    const doc = { id: `${keyOf(principalId)}.${runId}`, principalId: principalId.toLowerCase(), runId, readAt: new Date(now()).toISOString(), captureStatus: 'complete', traceComplete: true, ...body };
    try {
      await store.put(COLLECTION, doc.id, doc, { ifMatch: null });
      logger.info('workbench run account kept', { runId });
    } catch (err) {
      if (!(err instanceof ContentConflictError)) throw err;
    }
    return accountOf(principalId, runId);
  }

  /**
   * A run's page from its account body (kept or read now) and the outcome read now, with the view's words.
   * @param {OpsRequest} r @param {{runId: string, tab: RunTab, state: string, readAt?: string, kept?: boolean,
   *   reads: Record<ReadName, ReadState>, causes?: Partial<Record<ReadName, ReadFailure>>, body: Record<string, any> | null, facetStates: {run: string, outcome: string, evidence: string},
   *   retained: Record<string, any> | null, output: Record<string, any> | null, outputText?: string, docs: any[]}} p
   *   outputText: the output's exact JSON text, as the run answered it (its Data view, whole).
   */
  async function compose(r, p) {
    const principalId = /** @type {string} */ (r.principalId);
    const { runId, body, output } = p;
    const home = homeOf(p.docs, runId);
    const contractId = output && typeof output.contractId === 'string' ? output.contractId : body?.outcome?.contractId;
    const view = await viewsCache()(contractId);
    const { top, rows } = bindingsOf(view);
    const codes = body?.outcome?.codes ?? [];
    const statusWord = body?.outcome ? statusOf(view, (name) => codes.find((/** @type {any} */ c) => c.name === name)?.code ?? (output && typeof output[name] === 'string' && CODE.test(output[name]) ? output[name] : undefined), codes) : undefined;
    const continuedBy = p.docs.flatMap((doc) => doc.turns.filter((/** @type {any} */ t) => t.continues?.runId === runId).map((/** @type {any} */ t) => ({ conversationId: doc.conversationId, turnId: t.turnId, phase: t.phase, ...(t.runId ? { runId: t.runId } : {}) }))).slice(0, 20);
    const objective = home?.turn?.objective ?? (output && typeof output.objective === 'string' ? output.objective : undefined);
    const cont = p.kept && body?.continuation ? body.continuation : undefined;
    const nextObligation = output && isObject(output.continuation) && typeof output.continuation.nextObligation === 'string' ? textOf(output.continuation.nextObligation, bounds.textMaxChars) : undefined;
    const reply = output && typeof output.reply === 'string' ? textOf(output.reply, bounds.textMaxChars) : undefined;
    const what = typeof home?.turn?.objective === 'string' ? textOf(home.turn.objective, bounds.textMaxChars) : undefined;
    const progress = home?.turn?.progress;
    /** @type {Record<string, any>} */
    const page = {
      runId,
      tab: p.tab,
      state: p.state,
      ...(p.readAt ? { readAt: p.readAt } : {}),
      ...(p.kept ? { kept: true } : {}),
      reads: /** @type {ReadName[]} */ (['readRun', 'readRetainedRun', 'readRunEvents', 'readRunOutput']).map((read) => ({ read, state: p.reads[read], ...(p.reads[read] === 'unavailable' ? { cause: p.causes?.[read] ?? 'failed' } : {}) })),
      origin: originOf(r, home),
      ...(what ? { what } : {}),
      ...(home?.turn?.continues?.runId ? { continues: { runId: home.turn.continues.runId } } : {}),
      ...(continuedBy.length ? { continuedBy } : {}),
      facets: {
        run: { state: p.facetStates.run, ...(body && p.facetStates.run === 'ok' ? { run: body.run } : {}) },
        outcome: { state: p.facetStates.outcome, ...(contractId && CODE.test(contractId) ? { contractId } : {}), ...(statusWord ? { status: statusWord } : {}) },
        evidence: {
          state: p.facetStates.evidence,
          ...(p.retained && typeof p.retained.captureStatus === 'string' && CODE.test(p.retained.captureStatus) ? { captureStatus: p.retained.captureStatus } : p.kept ? { captureStatus: 'complete' } : {}),
          ...(p.retained && typeof p.retained.traceComplete === 'boolean' ? { traceComplete: p.retained.traceComplete } : p.kept ? { traceComplete: true } : {}),
          ...(body?.retained && Object.keys(body.retained).length ? { retained: body.retained } : {}),
        },
      },
    };
    if (body) {
      if (p.reads.readRunEvents === 'ok' || p.reads.readRunEvents === 'kept') page.events = body.events;
      if (body.payloads) page.payloads = body.payloads;
      if (body.outcome) {
        page.codes = body.outcome.codes.map((/** @type {any} */ c) => ({ name: c.name, word: wordOf(view, top, c.name, c.code) }));
        page.counts = body.outcome.counts;
      }
      if (p.reads.readRunEvents === 'ok' || p.reads.readRunEvents === 'kept') {
        page.nested = body.nested;
        page.spans = body.spans;
      }
      if (body.iterations.length) page.iterations = body.iterations.map((/** @type {any} */ it) => ({ turn: it.turn, codes: it.codes.map((/** @type {any} */ c) => ({ name: c.name, word: wordOf(view, rows, c.name, c.code) })) }));
      if (body.truncated) page.truncated = true;
    }
    if (output) {
      page.outcome = await modelOf(output, principalId, p.outputText);
      const verbatim = verbatimOf(output, bounds.textMaxChars);
      if (verbatim.length) page.verbatim = verbatim;
      const empties = emptyDigestsOf(output);
      if (empties.length) page.emptyDigests = empties;
      if (reply) page.reply = reply;
    }
    if (cont) {
      const proposed = continuedBy.some((t) => !DROPPED_PHASES.has(t.phase));
      page.continuation = {
        contractId: cont.contractId,
        reason: wordOf(view, top, 'reason', cont.reason).label ? wordOf(view, top, 'reason', cont.reason) : wordOf(view, rows, 'reason', cont.reason),
        conversationId: cont.conversationId,
        ...(nextObligation ? { nextObligation } : {}),
        act: proposed ? 'proposed' : objective ? 'offered' : 'no-objective',
      };
      // The reason's words: the view's binding of the continuation's reason, or of the turns' codes it repeats.
      if (!page.continuation.reason.label) {
        const asTurn = (body?.iterations ?? []).flatMap((/** @type {any} */ it) => it.codes).find((/** @type {any} */ c) => c.code === cont.reason);
        if (asTurn) page.continuation.reason = wordOf(view, rows, asTurn.name, cont.reason);
      }
    }
    if (isObject(progress) && Number.isSafeInteger(progress.eventsSeen)) {
      page.stream = {
        eventsSeen: progress.eventsSeen,
        updatedAt: progress.updatedAt,
        ...(typeof progress.cursor === 'string' ? { cursor: progress.cursor } : {}),
        ...(isObject(progress.lastEvent) ? { lastEvent: { kind: progress.lastEvent.kind, at: progress.lastEvent.at } } : {}),
      };
    }
    return page;
  }

  /** A read's disposition as this page states it. @param {{kind: string}} read @param {string} answered */
  const stateOfRead = (read, answered) => (read.kind === answered ? 'ok' : read.kind === 'not-found' ? 'none' : 'unavailable');

  /**
   * The Orchestration tab (compose/orchestration-defs orchestration) from the run's events as read: none when nothing is
   * kept yet, unavailable when the read failed (H4: nothing of it used), else the tree as placed in the URL's state, ok
   * once the run ended (partial before). The toolbar selects the whole run; numeric call selectors remain explicit. The
   * whole run's sheet names the declaration its composition will read: the capability the run's output names as what
   * produced its outcome, when the root called it (src/lib/composition-run-capture.js producerCall), with the operation
   * that called it; else the root's own. The derive post reads the output again and decides (./compose-derive.js).
   * @param {string} runId @param {import('../../sfx-api/events.js').EventsRead} read @param {OrchestrationState} view @param {boolean} ended @param {string} principal
   * @param {Record<string, any> | null} output the run's output as read for this page, or null
   */
  function orchestrationOf(runId, read, view, ended, principal, output) {
    if (read.kind === 'ended') return { state: 'needs-identity', runId };
    if (read.kind !== 'events') return { state: read.kind === 'not-found' ? 'none' : 'unavailable', runId };
    if (!read.events.length) return { state: 'none', runId };
    const run = runCalls(/** @type {any[]} */ (read.events));
    const { callKinds, tree } = policy.compose;
    const drawn = orchestrationView(run, {
      runId,
      ...(view.open ? { open: view.open } : {}),
      ...(view.steps ? { steps: view.steps } : {}),
      ...(view.derive && view.derive !== 'root' ? { derive: Number(view.derive) } : {}),
      kinds: callKinds,
      metrics: tree,
      callsMax: tree.callsMax,
    });
    const capture = view.derive === 'root'
      ? captureRun(/** @type {any[]} */ (read.events), { runId, eventsDigest: read.digest, readAt: new Date(now()).toISOString(), readBy: principalOf(principal) })
      : undefined;
    const operations = run.executions.flatMap((e) => e.operations);
    const work = capture && output ? producerCall(run, resolvePointer(output, policy.retained.producerPointer)) : undefined;
    const from = work ? { capabilityId: work.capabilityId, ...(work.operationId ? { operationId: work.operationId, local: localName(work.operationId, run.root.capabilityId) } : {}) } : { capabilityId: run.root.capabilityId };
    const derive = capture ? { call: 'root', ...from, derivable: !('error' in capture), ...('error' in capture ? { refusal: capture.error } : { counts: { operations: operations.length, steps: operations.filter((o) => o.role === 'step').length, calls: run.calls.length, callees: new Set(run.calls.map((c) => c.capabilityId)).size, executions: run.executions.length } }) } : undefined;
    const exited = ended || read.events.some((e) => e.kind === 'run.exited');
    return { state: exited ? 'ok' : 'partial', ...drawn, work: 'root', ...(derive ? { derive } : {}), ...(view.outline ? { outline: /** @type {const} */ (true) } : {}) };
  }

  return {
    inspected: (value) => (RUN_ID.test(value) ? value : null),

    async list(r, inspect) {
      const filter = /** @type {RunFilter} */ (FILTERS.includes(/** @type {any} */ (r.query.filter)) ? r.query.filter : 'all');
      const empty = { all: 0, 'not-fulfilled': 0, failed: 0, 'not-kept': 0, running: 0 };
      if (!r.principalId) return { state: r.enabled ? 'needs-identity' : 'disabled', filter, counts: empty, runs: [], more: 0, ...(inspect ? { inspect } : {}) };
      const views = viewsCache();
      /** @type {Map<string, Record<string, any>>} */
      const rows = new Map();
      const docs = await conversations(r.principalId);
      const kept = new Map((await store.list(COLLECTION, { prefix: `${keyOf(r.principalId)}.` })).map(({ doc }) => [doc.runId, doc]));
      for (const doc of docs) {
        for (const turn of doc.turns) {
          if (!turn.runId || rows.has(turn.runId)) continue;
          const account = kept.get(turn.runId);
          const output = turn.result?.output;
          const view = await views(account?.outcome?.contractId ?? output?.contractId);
          const codes = account?.outcome?.codes ?? (isObject(output) ? codesOf(output, bounds.codesMax) : []);
          const outcome = account?.outcome || isObject(output) ? statusOf(view, (name) => codes.find((/** @type {any} */ c) => c.name === name)?.code, codes) : undefined;
          const what = typeof turn.objective === 'string' ? labelOf(turn.objective) : undefined;
          const capabilityId = account?.run?.capabilityId ?? turn.action?.capabilityId ?? policy.ov3.capability;
          rows.set(turn.runId, {
            runId: turn.runId,
            ...(instant(account?.run?.admittedAt ?? turn.admittedAt ?? turn.approvedAt) ? { at: instant(account?.run?.admittedAt ?? turn.admittedAt ?? turn.approvedAt) } : {}),
            ...(what ? { what } : {}),
            capabilityId,
            origin: originOf(r, { doc, turn }),
            run: account ? { state: account.run.state, ...('exitCode' in account.run ? { exitCode: account.run.exitCode } : {}) }
              : turn.result ? { state: turn.result.runState, ...(Number.isSafeInteger(turn.result.exitCode) ? { exitCode: turn.result.exitCode } : {}) }
                : { phase: turn.phase },
            ...(outcome ? { outcome } : {}),
            ...(account ? { kept: true } : {}),
          });
        }
      }
      for (const account of kept.values()) {
        if (rows.has(account.runId)) continue;
        const view = await views(account.outcome?.contractId);
        const codes = account.outcome?.codes ?? [];
        const outcome = account.outcome ? statusOf(view, (name) => codes.find((/** @type {any} */ c) => c.name === name)?.code, codes) : undefined;
        rows.set(account.runId, {
          runId: account.runId,
          ...(account.run.admittedAt ? { at: account.run.admittedAt } : {}),
          ...(account.run.capabilityId ? { capabilityId: account.run.capabilityId } : {}),
          origin: { kind: 'inspected' },
          run: { state: account.run.state, ...('exitCode' in account.run ? { exitCode: account.run.exitCode } : {}) },
          ...(outcome ? { outcome } : {}),
          kept: true,
        });
      }
      const all = [...rows.values()].sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')));
      /** @type {Record<RunFilter, (row: Record<string, any>) => boolean>} */
      const shows = {
        all: () => true,
        'not-fulfilled': (row) => row.outcome?.tone === 'negative' || row.outcome?.tone === 'caution',
        failed: (row) => row.run.state === 'failed',
        'not-kept': (row) => !row.kept,
        running: (row) => OPEN_PHASES.has(row.run.phase) || row.run.state === 'running' || row.run.state === 'admitted',
      };
      const counts = Object.fromEntries(FILTERS.map((f) => [f, all.filter(shows[f]).length]));
      const shown = all.filter(shows[filter]);
      return {
        state: all.length ? 'ok' : 'none',
        filter,
        counts,
        runs: shown.slice(0, bounds.runsShown),
        more: Math.max(0, shown.length - bounds.runsShown),
        ...(inspect ? { inspect } : {}),
      };
    },

    async page(r, runId, tab, view = {}) {
      const charted = tab === 'orchestration';
      /** The tab's own state when no read could be made (the page's). @param {string} state */
      const unread = (state) => ({ runId, tab, state, ...(charted ? { orchestration: { state, runId } } : {}) });
      if (!r.principalId) return unread(r.enabled ? 'needs-identity' : 'disabled');
      const principalId = r.principalId;
      const docs = await conversations(principalId);
      const account = await accountOf(principalId, runId);
      if (!reads || !r.token) {
        if (!account) return unread(!reads ? 'disabled' : 'needs-identity');
        const kept = await compose(r, { runId, tab, state: 'as-read', readAt: account.readAt, kept: true, reads: { readRun: 'kept', readRetainedRun: 'kept', readRunEvents: 'kept', readRunOutput: 'not-read' }, body: account, facetStates: { run: 'ok', outcome: account.outcome ? 'unavailable' : 'none', evidence: 'ok' }, retained: null, output: null, docs });
        return charted ? { ...kept, orchestration: { state: !reads ? 'disabled' : 'needs-identity', runId } } : kept;
      }
      const token = r.token;
      if (account) {
        // Kept (RN2): drawn from the account; the outcome's own words come from the output read now, never kept.
        const out = account.outcome ? await reads.readOutput({ runId, token }) : null;
        const outputState = !out ? 'not-read' : out.kind === 'output' ? 'ok' : 'unavailable';
        const kept = await compose(r, {
          runId, tab, state: 'as-read', readAt: account.readAt, kept: true,
          reads: { readRun: 'kept', readRetainedRun: 'kept', readRunEvents: 'kept', readRunOutput: outputState },
          causes: out?.kind === 'unavailable' ? { readRunOutput: out.cause } : {},
          body: account,
          facetStates: { run: 'ok', outcome: !account.outcome ? 'none' : outputState === 'ok' ? 'ok' : 'unavailable', evidence: 'ok' },
          retained: null,
          output: out?.kind === 'output' ? /** @type {Record<string, any>} */ (out.output) : null,
          outputText: out?.kind === 'output' ? outputTextOf(out) : undefined,
          docs,
        });
        // An account keeps no event (RI16): the Orchestration tab reads the run's events again, with the person's bearer.
        return charted ? { ...kept, orchestration: orchestrationOf(runId, await reads.readEvents({ runId, token }), view, true, r.principalId, out?.kind === 'output' ? /** @type {Record<string, any>} */ (out.output) : null) } : kept;
      }
      const run = await reads.readRun({ runId, token });
      if (run.kind === 'not-found') return null;
      if (run.kind === 'ended') return unread('needs-identity');
      const readAt = new Date(now()).toISOString();
      /** @type {Record<ReadName, ReadState>} */
      const states = { readRun: run.kind === 'run' ? (run.run ? 'ok' : 'none') : 'unavailable', readRetainedRun: 'not-read', readRunEvents: 'not-read', readRunOutput: 'not-read' };
      // Why each read was unavailable (failed, contract, bound): said on the page, nothing of the answer used (H4).
      /** @type {Partial<Record<ReadName, ReadFailure>>} */
      const causes = {};
      /** @param {ReadName} name @param {{kind: string, cause?: ReadFailure}} read */
      const noteCause = (name, read) => void (read.kind === 'unavailable' && read.cause ? (causes[name] = read.cause) : undefined);
      noteCause('readRun', run);
      const runDoc = run.kind === 'run' ? run.run : null;
      const retained = await reads.readRetainedRun({ runId, token });
      if (retained.kind === 'ended') return unread('needs-identity');
      states.readRetainedRun = stateOfRead(retained, 'retained');
      noteCause('readRetainedRun', retained);
      const events = await reads.readEvents({ runId, token });
      if (events.kind === 'ended') return unread('needs-identity');
      states.readRunEvents = events.kind === 'events' ? (events.events.length ? 'ok' : 'none') : stateOfRead(events, 'events');
      noteCause('readRunEvents', events);
      // The output is read once the run store says the run answered one (a running run answers none).
      const available = isObject(runDoc?.output) && runDoc.output.available === true;
      const output = available ? await reads.readOutput({ runId, token }) : null;
      if (output?.kind === 'ended') return unread('needs-identity');
      if (output) states.readRunOutput = stateOfRead(output, 'output');
      if (output) noteCause('readRunOutput', output);
      else if (runDoc && isObject(runDoc.output)) states.readRunOutput = 'none';
      const retainedRun = retained.kind === 'retained' ? retained.run : null;
      const eventList = events.kind === 'events' ? events.events : null;
      const outputDoc = output?.kind === 'output' ? /** @type {Record<string, any>} */ (output.output) : null;
      // The Orchestration tab draws from the same events read (one read per view), and names the whole run's declaration
      // from the same output read.
      const charts = () => (charted ? { orchestration: orchestrationOf(runId, events, view, typeof runDoc?.endedAt === 'string' && runDoc.endedAt.length > 0, r.principalId, outputDoc) } : {});
      const body = reduceRun({ run: runDoc, retained: retainedRun, events: eventList, eventsDigest: events.kind === 'events' ? events.digest : undefined, output: outputDoc, outputDigest: output?.kind === 'output' ? output.digest : undefined }, bounds);
      const unavailable = Object.values(states).includes('unavailable');
      const complete = Boolean(runDoc) && retainedRun?.captureStatus === 'complete' && retainedRun?.traceComplete === true && eventList !== null && (outputDoc !== null || !available) && !unavailable;
      if (complete) {
        // RN2: every read answered and the evidence is complete: kept once, create-only, and drawn from what was kept.
        const kept = await keep(principalId, runId, body);
        if (kept) {
          return {
            ...(await compose(r, {
              runId, tab, state: 'as-read', readAt: kept.readAt, kept: true,
              reads: { readRun: 'kept', readRetainedRun: 'kept', readRunEvents: 'kept', readRunOutput: outputDoc ? 'ok' : states.readRunOutput },
              body: kept, facetStates: { run: 'ok', outcome: outputDoc ? 'ok' : 'none', evidence: 'ok' }, retained: retainedRun, output: outputDoc, outputText: output?.kind === 'output' ? outputTextOf(output) : undefined, docs,
            })),
            ...charts(),
          };
        }
      }
      return {
        ...(await compose(r, {
          runId, tab, state: unavailable ? 'unavailable' : 'partial', readAt, reads: states, causes,
          body: runDoc || retainedRun || eventList ? body : null,
          facetStates: {
            run: states.readRun === 'unavailable' ? 'unavailable' : runDoc ? 'ok' : 'none',
            outcome: states.readRunOutput === 'unavailable' ? 'unavailable' : outputDoc ? 'ok' : 'none',
            evidence: states.readRetainedRun === 'unavailable' ? 'unavailable' : retainedRun ? 'ok' : 'none',
          },
          retained: retainedRun, output: outputDoc, outputText: output?.kind === 'output' ? outputTextOf(output) : undefined, docs,
        })),
        ...charts(),
      };
    },

    async continue(r, runId) {
      if (!r.principalId) return { notice: 'needs-identity' };
      const account = await accountOf(r.principalId, runId);
      if (!account?.continuation) return { notice: 'no-continuation' };
      const docs = await conversations(r.principalId);
      if (docs.some((d) => d.turns.some((/** @type {any} */ t) => t.continues?.runId === runId && !DROPPED_PHASES.has(t.phase)))) return { notice: 'conflict' };
      const home = homeOf(docs, runId);
      let objective = home?.turn?.objective;
      if (!objective && reads && r.token) {
        // A run reached by its id: the original objective as its outcome answered it (U23: OV3 retains it).
        const out = await reads.readOutput({ runId, token: r.token });
        if (out.kind === 'output' && typeof out.output.objective === 'string') objective = out.output.objective;
      }
      if (!objective) return { notice: 'no-continuation' };
      const proposed = await proposeTurn(r.principalId, { ...(home ? { conversationId: home.doc.conversationId } : {}), objective, continues: { runId, conversationId: account.continuation.conversationId } });
      if (proposed.disposition === 'proposed') return { notice: 'continuation-proposed', conversationId: proposed.conversationId };
      return { notice: ['busy', 'limit-turns', 'limit-conversations'].includes(proposed.disposition) ? proposed.disposition : 'conflict' };
    },

    continuesOf: (turn) => (turn.continues ? { runId: turn.continues.runId } : undefined),
  };
}
