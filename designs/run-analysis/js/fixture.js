// @ts-check
/**
 * The design's identity database, made from data/fixture.json the same way every time: a year of runs in the shapes the database keeps them
 * (evidence.run, run_completion, run_trace_chunk, run_call_chain_call and _chunk, run_capture_issue, access_audit, identity.principal,
 * session, inference_model and _role), each run's events in the API's own event shapes (external/sfx-api/event v2: run.admitted, run.started,
 * nested-capability-invocation.v1, execution-graph-captured.v1, cell testimonies, execution-outcome-returned.v1, run.exited), so the app's own
 * src/lib/run-calls.js reads them. Every run walks a real circuit (circuit maintenance's data/circuits, by reference): its operations, the
 * capabilities they call, and how run 321bffd5 dispatched the ones whose call the circuit doesn't name. The tables the run model needs and the
 * database doesn't have are filled too, marked by the need that adds them. Pure and deterministic: a seeded generator, no clock.
 *
 *   world(D) → { F, now, runs, byId, tables, objects, proposed, local, eventsOf(run, upTo), chunksOf(run, upTo) }
 */
import { sha256 } from './digest.js';
import { PER_DAY, PER_MS, PER_S, iso3, iso7, ticksOf } from './time.js';

/** A seeded generator (mulberry32). @param {number} seed */
export function rngOf(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    next,
    int: (/** @type {number} */ lo, /** @type {number} */ hi) => lo + Math.floor(next() * (hi - lo + 1)),
    /** a value between lo and hi, most of them low (log-uniform) */
    span: (/** @type {number[]} */ r) => Math.exp(Math.log(r[0]) + next() * (Math.log(r[1]) - Math.log(r[0]))),
    pick: (/** @type {any[]} */ xs) => xs[Math.floor(next() * xs.length)],
    weighted: (/** @type {Record<string, number>} */ w) => { const e = Object.entries(w); let x = next() * e.reduce((s, [, v]) => s + v, 0); for (const [k, v] of e) { x -= v; if (x <= 0) return k; } return e[e.length - 1][0]; },
    uuid: () => { const h = () => Math.floor(next() * 0x10000).toString(16).padStart(4, '0'); return `${h()}${h()}-${h()}-4${h().slice(1)}-${(8 + Math.floor(next() * 4)).toString(16)}${h().slice(1)}-${h()}${h()}${h()}`; },
    hex: (/** @type {number} */ n) => Array.from({ length: n }, () => Math.floor(next() * 16).toString(16)).join(''),
  };
}

const ms = (/** @type {number} */ x) => Math.round(x * PER_MS);
/** The kinds of op that call out: an http exchange's send, a model's, a scrape's, a database read. */
const MODEL_CAPS = new Set(['ask-model', 'ask-system-one']);

/**
 * How long an operation takes, by what it does. @param {any} F @param {any} rng @param {string} cap @param {any} op @param {string | null} parentCap
 * @param {number} at @param {any} pin
 */
function durationOf(F, rng, cap, op, parentCap, at, pin) {
  const d = F.durations;
  if (cap === 'http-exchange' && op.name === 'exchange') {
    if (parentCap && MODEL_CAPS.has(parentCap)) return ms(rng.span(d.model) * (pin?.factor ?? 1));
    if (parentCap === 'scrape-web-page') {
      const slow = F.slow.find((/** @type {any} */ s) => s.capability === 'scrape-web-page' && at >= ticksOf(s.from) && at < ticksOf(s.to));
      return ms(rng.span(d.scrape) * (slow?.factor ?? 1));
    }
    return ms(rng.span(d.http));
  }
  if (cap === 'sql-database-reader' && op.name === 'read') return ms(rng.span(d.read));
  return ms(rng.span(d[op.kind] ?? d.other));
}

/**
 * Which model each of a capability's operations is bound to: its revision's pins, with a run's own bindings over them. @param {any} F
 * @param {string} cap @param {Record<string, string> | null | undefined} over operation name to model id
 * @returns {Record<string, string>}
 */
export function bindingsOf(F, cap, over) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [op, p] of Object.entries(F.pins[cap] ?? {})) out[op] = /** @type {any} */ (p).model;
  for (const [op, m] of Object.entries(over ?? {})) if (m) out[op] = m;
  return out;
}

/**
 * The capability an operation calls: the one its circuit names, or the one run 321bffd5 dispatched from it.
 * @param {any} D @param {string} cap @param {any} op
 */
function calleeOf(D, cap, op) {
  if (op.calls) return op.calls;
  return D.dispatch[`${cap}#${op.name}`] ?? null;
}

/**
 * One run's executions, laid out in time from `t0`: every operation of each capability's circuit in order (or at once, where the fixture
 * runs a group in parallel), a call executing inside the operation that makes it, to the depth the run reaches.
 * @param {any} D @param {any} F @param {any} rng @param {any} spec
 */
function executionsOf(D, F, rng, spec) {
  /** @type {any[]} */
  const execs = [];
  const maxDepth = spec.depth ?? (spec.deep ? 9 : F.depth);
  const pins = bindingsOf(F, spec.capability, spec.bindings);
  /**
   * @param {string} cap @param {number} t0 @param {number} depth @param {number | null} parent @param {string | null} viaOp @param {string} execId
   * @param {boolean} failHere this execution is on the run's failure path @param {any} pin
   */
  const run = (cap, t0, depth, parent, viaOp, execId, failHere, pin) => {
    const c = D.circuits[cap];
    const me = execs.length;
    const parentCap = parent == null ? null : execs[parent].cap;
    /** @type {any} */
    const ex = { key: me === 0 ? 'root' : null, cap, parent, viaOp, id: execId, depth, start: t0, end: t0, ops: [], outcome: null };
    execs.push(ex);
    const ops = c?.operations ?? [{ name: 'run', kind: 'other' }];
    const par = new Set(F.parallel[cap] ?? []);
    const failAt = failHere ? Math.max(0, ops.length - 1 - (spec.failBack ?? 0)) : -1;
    let t = t0 + ms(rng.span(F.durations.overhead));
    let failed = false;
    let groupStart = null, groupEnd = t;
    for (let i = 0; i < ops.length; i += 1) {
      const op = ops[i];
      if (failed) { ex.ops.push({ name: op.name, kind: op.kind, slot: op.slot ?? null, provider: op.provider ?? null, start: null, end: null, result: 'skip', child: null }); continue; }
      const inGroup = par.has(op.name);
      if (inGroup && groupStart == null) groupStart = t;
      if (!inGroup && groupStart != null) { t = groupEnd; groupStart = null; }
      const start = (inGroup ? groupStart : t) + (inGroup ? ms(rng.span([1, 30])) : 0);
      if (spec.gap && depth === 0 && spec.gap.after === ops[i - 1]?.name) t += ms(spec.gap.ms);
      const startAt = inGroup ? start : t;
      const callee = calleeOf(D, cap, op);
      const opPin = depth === 0 ? (pins[op.name] ? F.models.find((/** @type {any} */ m) => m.id === pins[op.name]) ?? null : null) : pin;
      /** @type {any} */
      const o = { name: op.name, kind: op.kind, slot: op.slot ?? null, provider: op.provider ?? null, start: startAt, end: startAt, result: 'ok', child: null };
      ex.ops.push(o);
      const failOp = i === failAt;
      if (spec.denied && depth === 0 && spec.denied.after === ops[i - 1]?.name) {
        o.end = startAt + ms(rng.span([2, 6]));
        o.result = 'refused';
        o.refusal = { code: spec.denied.code, lease: spec.lease, holder: spec.denied.holderId };
        failed = true;
        t = o.end;
        continue;
      }
      if (callee && depth < maxDepth && D.circuits[callee]) {
        const childId = `nested:${execId}:cell:mechanic:${cap}.${op.name}:1`;
        const childFail = failOp && spec.unmatched;
        const ci = run(callee, startAt + ms(rng.span(F.durations.overhead)), depth + 1, me, op.name, childId, childFail, opPin ?? null);
        o.child = ci;
        o.end = execs[ci].end + ms(rng.span(F.durations.overhead));
        if (childFail) o.result = 'fail';
      } else {
        o.end = startAt + durationOf(F, rng, cap, op, parentCap, startAt, pin);
        if (cap === 'http-exchange' && op.name === 'exchange') o.contact = contactOf(rng, parentCap, pin);
      }
      if (failOp && !spec.unmatched) o.result = 'fail';
      if (o.result === 'fail') failed = true;
      if (inGroup) groupEnd = Math.max(groupEnd, o.end); else t = o.end;
    }
    if (groupStart != null) t = Math.max(t, groupEnd);
    ex.end = Math.max(t, ...ex.ops.filter((o) => o.end != null).map((o) => o.end)) + ms(rng.span(F.durations.overhead));
    return me;
  };
  run(spec.capability, spec.started, 0, null, null, `execution:graph:${spec.capability}`, spec.fail, null);
  return execs;
}

/** What a provider contact testifies: the host reached, its status, and digests of what went and came back. @param {any} rng @param {string | null} parentCap @param {any} pin */
function contactOf(rng, parentCap, pin) {
  const model = parentCap && MODEL_CAPS.has(parentCap);
  return {
    providerId: model ? (pin?.provider ?? (parentCap === 'ask-system-one' ? 'typesafe-ai/system-one' : 'deepseek/deepseek-flash')) : parentCap === 'scrape-web-page' ? 'yahoo-finance/pages' : 'http-exchange',
    ...(model ? { model: pin?.id ?? (parentCap === 'ask-system-one' ? 'system-one' : 'deepseek-flash') } : {}),
    host: model ? (pin?.host ?? (parentCap === 'ask-system-one' ? 'api.typesafe.ai' : 'api.deepseek.com')) : parentCap === 'scrape-web-page' ? 'finance.yahoo.com' : 'api.sidefx.internal',
    status: 200,
    requestDigest: `sha256:${rng.hex(64)}`,
    responseDigest: `sha256:${rng.hex(64)}`,
  };
}

/**
 * A run's events as a skeleton: when each happens, its kind, and which execution and operation it is about, in cursor order. Cheap: the world
 * keeps every run's skeleton, and makes an event's payload only when something reads it (eventsOf).
 * @param {any} D @param {any} r
 * @returns {{ t: number, kind: string, ex: number, op: number }[]}
 */
export function skeletonOf(D, r) {
  /** @type {{ t: number, n: number, kind: string, ex: number, op: number }[]} */
  const ev = [];
  let n = 0;
  const push = (/** @type {number} */ t, /** @type {string} */ kind, ex = -1, op = -1) => ev.push({ t, n: n++, kind, ex, op });
  push(r.admitted, 'run.admitted');
  if (!r.never) {
    push(r.started, 'run.started');
    r.execs.forEach((/** @type {any} */ ex, /** @type {number} */ xi) => {
      if (ex.parent != null) push(ex.start, 'nested-capability-invocation.v1', xi);
      if (xi === 0 && D.circuits[ex.cap]) push(ex.start + 1, 'execution-graph-captured.v1', xi);
      ex.ops.forEach((/** @type {any} */ o, /** @type {number} */ oi) => {
        if (o.result === 'skip') return;
        push(o.end, 'observation', xi, oi);
        if (o.result === 'fail' && o.child == null) push(o.end, 'execution-failure-testimony.v1', xi, oi);
      });
      if (ex.end <= (r.ended ?? Infinity)) push(ex.end, 'execution-outcome-returned.v1', xi);
    });
    if (r.ended != null) push(r.ended, 'run.exited');
  }
  ev.sort((x, y) => x.t - y.t || x.n - y.n);
  const cut = r.cut ?? Infinity;
  return ev.filter((e) => e.t <= cut).map(({ t, kind, ex, op }) => ({ t, kind, ex, op }));
}

/**
 * One event whole, in the API's shape (external/sfx-api/event v2), made from its place in the skeleton. @param {any} D @param {any} r
 * @param {{ t: number, kind: string, ex: number, op: number }} e @param {number} cursor @param {number} records
 */
function eventOf(D, r, e, cursor, records) {
  const ex = e.ex >= 0 ? r.execs[e.ex] : null;
  const o = ex && e.op >= 0 ? ex.ops[e.op] : null;
  const env = (/** @type {any} */ payload) => ({ eventId: `urn:sfx-api:run-event:${r.id}:${cursor}`, cursor, at: iso3(e.t), kind: e.kind, payload, ...(ex ? { rootExecutionId: ex.id } : {}) });
  switch (e.kind) {
    case 'run.admitted': return env({ capability: { object: 'capability', operation: 'observe', subject: r.cap, namespace: r.ns, probeInput: null }, admittedAt: iso7(r.admitted) });
    case 'run.started': return env({ startedAt: iso3(r.started), pid: 400000 + (r.seq % 90000) });
    case 'nested-capability-invocation.v1': {
      const p = r.execs[ex.parent];
      return env({ observationType: e.kind, observedAt: iso3(e.t), rootExecutionId: ex.id, scenarioId: ex.cap, capabilityId: ex.cap, namespaceId: r.ns, parentRootExecutionId: p.id, invokingCellId: `cell:mechanic:${p.cap}.${ex.viaOp}`, invokingCellExecutionId: `${p.id}:cell:mechanic:${p.cap}.${ex.viaOp}:1` });
    }
    case 'execution-graph-captured.v1': {
      const c = D.circuits[ex.cap];
      const cells = [{ cellId: `cell:scenario:${ex.cap}`, kind: 'scenario', altitude: 'scenario' }, ...c.operations.map((/** @type {any} */ op) => ({ cellId: `cell:mechanic:${ex.cap}.${op.name}`, kind: 'mechanic', altitude: 'mechanic', authorityId: `operation:${(c.slots ?? []).find((/** @type {any} */ s) => s.id === op.slot)?.platform ?? 'sda-embodiment-plan-port.v1'}`, parentCellId: `cell:scenario:${ex.cap}` }))];
      const edges = c.operations.slice(1).map((/** @type {any} */ op, /** @type {number} */ i) => ({ kind: 'sequence', from: { cellId: `cell:mechanic:${ex.cap}.${c.operations[i].name}` }, to: { cellId: `cell:mechanic:${ex.cap}.${op.name}` } }));
      return env({ observationType: e.kind, graphId: `graph:${ex.cap}`, canonicalGraphDigest: c.source?.definition ?? null, rootExecutionId: ex.id, cells, edges });
    }
    case 'observation': {
      const cell = `cell:mechanic:${ex.cap}.${o.name}`;
      return env({
        testimonyType: 'cell-execution-testimony.v1', observedAt: iso3(e.t), cellExecutionId: `${ex.id}:${cell}:1`, rootExecutionId: ex.id, cellId: cell, cellAltitude: 'mechanic',
        startedAt: iso7(o.start), endedAt: iso7(o.end), durationMilliseconds: Math.round(((o.end - o.start) / PER_MS) * 1000) / 1000, status: o.result === 'ok' ? 'completed' : o.result === 'refused' ? 'refused' : 'failed',
        ...(o.provider ? { providerBinding: o.provider } : {}), ...(o.contact ? { providerEvidence: o.contact } : {}), ...(o.refusal ? { refusal: o.refusal } : {}),
      });
    }
    case 'execution-failure-testimony.v1': {
      const cell = `cell:mechanic:${ex.cap}.${o.name}`;
      return env({ observationType: e.kind, phase: 'cell-execution', observedAt: iso3(e.t), cellExecutionId: `${ex.id}:${cell}:1`, rootExecutionId: ex.id, cellId: cell });
    }
    case 'execution-outcome-returned.v1': return env({ observationType: e.kind, rootExecutionId: ex.id, ...(D.circuits[ex.cap]?.then?.contract ? { outcomeContractId: D.circuits[ex.cap].then.contract } : {}), disposition: ex.outcome.disposition, outcomeVariant: ex.outcome.variant, kind: 'return', occurredAt: iso3(e.t) });
    case 'run.exited': return env({ state: r.state === 'completed' ? 'completed' : 'failed', exitCode: r.state === 'completed' ? 0 : 1, endedAt: iso3(r.ended), ...(r.failure ? { failure: { code: r.failure, message: 'failed' } } : {}), capture: { records, dropped: 0 } });
    default: return env({});
  }
}

/**
 * A run's events whole, in cursor order: every one the run made, or only those that had arrived by `upTo`. Made once and kept on the run.
 * @param {any} D @param {any} r @param {number} [upTo]
 */
export function eventsOf(D, r, upTo) {
  if (!r._events) r._events = r.skeleton.map((/** @type {any} */ e, /** @type {number} */ i) => eventOf(D, r, e, i + 1, r.skeleton.length - 1));
  return upTo == null ? r._events : r._events.filter((/** @type {any} */ e, /** @type {number} */ i) => r.skeleton[i].t <= upTo);
}

/**
 * One run laid out from its spec: its session, its executions in time, its outcome, its state, its attempts, its events as a skeleton, its
 * chunks, its reads and the request that asked for it. The world lays out every run this way, and New run lays out a live one the same way.
 * @param {any} D @param {any} sp { seq, capability, by, at, input, want, … } @param {any} ctx { F, now, from, P, sessions }
 */
export function runOf(D, sp, ctx) {
  const { F, now, from, P, sessions } = ctx;
  const r = rngOf(F.seed ^ (sp.seq * 2654435761));
  const id = sp.id ?? r.uuid();
  const principal = P[sp.by];
  const day = Math.floor((sp.at - from) / PER_DAY);
  const skey = `${sp.by}:${day}`;
  if (!sessions.has(skey)) sessions.set(skey, { session_id: r.uuid(), principal_id: principal.id, created_at: Math.min(sp.at - r.int(60, 5400) * PER_S, from + day * PER_DAY + 8 * 3600 * PER_S), last: sp.at });
  const session = sessions.get(skey);
  session.last = Math.max(session.last, sp.at);
  const c = D.circuits[sp.capability];
  const vs = c?.then?.variants ?? [];
  const want = sp.want ?? (vs.find((/** @type {any} */ v) => v.classification === 'success')?.id ?? '');
  const wantV = vs.find((/** @type {any} */ v) => v.id === want);
  const ok = want !== '' && (!wantV || wantV.classification !== 'failure');
  const pin = sp.model ? F.models.find((/** @type {any} */ m) => m.id === sp.model) : null;
  /** @type {any} */
  const run = {
    seq: sp.seq, id, cap: sp.capability, ns: F.namespace, by: sp.by, principal: principal.id, session: session.session_id,
    writer: sp.writer ?? F.writers[sp.seq % F.writers.length], admitted: sp.at, input: sp.input, story: sp.story ?? null, key: sp.key ?? null,
    invisible: !!sp.invisible, standIn: sp.standIn ?? null, derivedAt: !!sp.derivedAt, round: sp.round ?? null, never: !!sp.never,
    version: c?.source?.authority?.version ?? null, definition: c?.source?.definition ?? null, model: pin?.id ?? null, bindings: bindingsOf(F, sp.capability, sp.bindings), reach: sp.depth ?? (sp.deep ? 9 : F.depth), leaseClock: sp.leaseClock ?? null,
  };
  run.started = sp.at + Math.round(r.span(F.durations.queue) * PER_MS);
  if (!sp.never) {
    const failing = !ok;
    const spec = { capability: sp.capability, started: run.started, fail: failing && !sp.denied, unmatched: want === '', deep: sp.deep, depth: sp.depth, gap: sp.gap, denied: sp.denied, lease: sp.lease, bindings: sp.bindings };
    run.execs = executionsOf(D, F, r, spec);
    if (sp.seconds) { const scale = (sp.seconds * PER_S) / Math.max(1, run.execs[0].end - run.started); for (const ex of run.execs) { ex.start = run.started + Math.round((ex.start - run.started) * scale); ex.end = run.started + Math.round((ex.end - run.started) * scale); for (const o of ex.ops) if (o.start != null) { o.start = run.started + Math.round((o.start - run.started) * scale); o.end = run.started + Math.round((o.end - run.started) * scale); } } }
    for (const ex of run.execs) {
      const bad = ex.ops.some((/** @type {any} */ o) => o.result === 'fail' || o.result === 'refused');
      ex.outcome = ex.parent == null ? (sp.denied ? { variant: sp.denied.code, classification: 'refused', disposition: 'refused' } : outcomeOf(D, ex.cap, want, ok)) : outcomeOf(D, ex.cap, bad ? (D.circuits[ex.cap]?.then?.variants ?? []).find((/** @type {any} */ v) => v.classification === 'failure')?.id ?? '' : '', !bad);
    }
    run.ended = run.execs[0].end + Math.round(r.span([1, 6]) * PER_MS);
    const root = run.execs[0].outcome;
    run.state = root.classification === 'success' ? 'completed' : 'failed';
    run.outcome = root;
    run.failure = run.state === 'failed' ? (sp.denied ? sp.denied.code : root.classification === 'unmatched' ? 'RUN_FAILED' : 'OUTCOME_FAILURE') : null;
    run.completed = run.ended + Math.round(r.span(F.durations.persist) * PER_MS) + Math.round((sp.persistWait ?? 0) * PER_MS);
    // A run still going at the fixture's clock keeps its end and completion: they arrive as the clock reaches them (stateOf, tablesAt).
    if (run.ended <= now && !sp.story && r.next() < F.rare.incomplete && sp.at < now - 3 * PER_DAY) { run.state = 'incomplete'; run.cut = run.started + Math.floor((run.ended - run.started) * r.next()); run.completed = null; }
    run.attempts = [{ n: 1, started: run.started, ended: run.state === 'active' || run.state === 'incomplete' ? null : run.ended, state: run.state, worker: `sfx-kernel-${1 + (sp.seq % 6)}` }];
    if (!sp.story && run.state === 'completed' && r.next() < F.rare.retry) run.attempts.unshift({ n: 0, started: run.started - ms(r.span([200, 2000])), ended: run.started - ms(r.span([20, 150])), state: 'failed', worker: `sfx-kernel-${1 + ((sp.seq + 3) % 6)}`, failure: 'WORKER_LOST' });
    run.attempts.forEach((/** @type {any} */ a, /** @type {number} */ i) => { a.n = i + 1; });
    if (sp.model || MODEL_CAPS.has(sp.capability)) run.tokens = sp.round ? sp.round.tokens : { input: r.int(300, 9000), output: r.int(40, 2000) };
  } else {
    run.execs = [];
    run.state = 'incomplete';
    run.ended = null; run.completed = null; run.outcome = null; run.failure = null;
    run.attempts = [];
  }
  run.skeleton = skeletonOf(D, run);
  run.archived = run.admitted < now - F.retainedDays * PER_DAY;
  run.issue = sp.issue ?? (!sp.story && !run.archived && r.next() < F.rare.issues ? { code: r.pick(F.issues), cursors: null } : null);
  run.chunks = chunksOf(run, r);
  run.reads = run.state === 'completed' || run.state === 'failed' ? Array.from({ length: r.int(F.rare.reads[0], F.rare.reads[1]) }, () => ({ by: r.pick(F.principals).id, at: run.completed + Math.floor(r.next() * Math.max(PER_S, now - run.completed)) })) : [];
  run.request = { id: r.uuid(), correlation: `corr-${r.hex(12)}`, idempotency: r.uuid(), requested: sp.at - ms(r.span([2, 40])), origin: P[sp.by].agent ? 'ov3' : sp.by === 'you' ? 'workbench' : 'cli' };
  return run;
}

/** The outcome an execution ends at. @param {any} D @param {string} cap @param {string} want '' for none matched @param {boolean} ok */
function outcomeOf(D, cap, want, ok) {
  const vs = D.circuits[cap]?.then?.variants ?? [];
  const v = vs.find((/** @type {any} */ x) => x.id === want) ?? (ok ? vs.find((/** @type {any} */ x) => x.classification === 'success') : vs.find((/** @type {any} */ x) => x.classification === 'failure'));
  if (!v) return { variant: ok ? 'completed' : 'failed', classification: ok ? 'success' : 'unmatched', disposition: ok ? 'completed' : 'failed' };
  return { variant: v.id, classification: v.classification ?? 'unmatched', disposition: v.classification === 'failure' ? 'failed' : 'completed' };
}

/**
 * The world: every run and every table row, from the fixture. @param {any} D the bundle: { fixture, circuits, dispatch, captured, objects }
 */
/**
 * The time each table's rows are placed at, by column, so the database can be shown as of any instant: a row is there once its time has
 * come, and a column that says when something ended reads empty until then.
 */
export const ROW_TIME = {
  'evidence.run': 'admitted_at', 'evidence.run_completion': 'completed_at', 'evidence.run_trace_chunk': 'received_at', 'evidence.run_call_chain_chunk': 'indexed_at',
  'evidence.run_call_chain_call': 'event_at', 'evidence.run_capture_issue': 'recorded_at', 'evidence.access_audit': 'read_at', 'evidence.run_request': 'requested_at',
  'evidence.run_attempt': 'started_at', 'evidence.lease_observation': 'observed_at', 'diagnostics.capture_interval': 'from_at', 'diagnostics.wait_capture': 'captured_at',
  'analysis.claim': 'said_at', 'analysis.claim_finding': 'found_at', 'identity.session': 'created_at',
};
/** Columns that read empty until their time has come, and what else changes with them. @type {Record<string, (row: any, now: number) => any>} */
const LATER = {
  'evidence.run_attempt': (x, now) => (x.ended_at && ticksOf(x.ended_at) > now ? { ...x, ended_at: null, state: 'active', failure_code: null } : x),
  'evidence.run_request': (x, now) => (x.responded_at && ticksOf(x.responded_at) > now ? { ...x, responded_at: null, response: 'PENDING', run_id: null } : x),
  'identity.session': (x, now) => (ticksOf(x.last_seen_at) > now ? { ...x, last_seen_at: iso7(now) } : x),
  'diagnostics.capture_interval': (x, now) => (ticksOf(x.to_at) > now ? { ...x, to_at: iso7(now), note: x.note ?? 'capturing' } : x),
};
/** The tables as the database holds them at an instant. @param {Record<string, any[]>} T @param {number} now */
export function tablesAt(T, now) {
  /** @type {Record<string, any[]>} */
  const out = {};
  for (const [t, rows] of Object.entries(T)) {
    const col = /** @type {Record<string, string>} */ (ROW_TIME)[t];
    const later = LATER[t];
    out[t] = !col ? rows : rows.filter((x) => x[col] == null || ticksOf(x[col]) <= now).map((x) => (later ? later(x, now) : x));
  }
  return out;
}

export function world(D) {
  const F = D.fixture;
  const rng = rngOf(F.seed);
  const now = ticksOf(F.now);
  const P = Object.fromEntries(F.principals.map((/** @type {any} */ p) => [p.key, p]));
  /** @type {any[]} */
  const specs = [];
  let seq = 0;
  // The population: each capability at its rate, busier toward now.
  const from = ticksOf(F.epoch);
  for (let day = 0; day * PER_DAY < now - from; day += 1) {
    const d0 = from + day * PER_DAY;
    const grow = 1 + (F.growth - 1) * (day / 365);
    for (const m of F.mix) {
      if (m.from && d0 + PER_DAY <= ticksOf(m.from)) continue;
      if (m.to && d0 >= ticksOf(m.to)) continue;
      let k = 0;
      const lambda = m.perDay * grow;
      for (let x = rng.next(), p = Math.exp(-lambda), s = p; x > s && k < 40; k += 1) { p *= lambda / (k + 1); s += p; }
      for (let i = 0; i < k; i += 1) {
        const by = rng.weighted(m.by);
        // People work days in their hours; the scheduler any time.
        const hour = P[by].agent ? rng.next() * 24 : 13 + rng.next() * 9;
        let at = d0 + Math.floor(hour * 3600 * PER_S) + rng.int(0, PER_S - 1);
        if (m.from) at = Math.max(at, ticksOf(m.from) + rng.int(0, 3600) * PER_S);
        if (at >= now - 2 * PER_S) continue;
        specs.push({ seq: seq++, capability: m.capability, by, at, input: Object.fromEntries(Object.entries(m.input ?? {}).map(([kk, v]) => [kk, rng.pick(/** @type {any[]} */ (v))])), want: rng.weighted(m.outcomes), deep: !!m.deep, depth: m.depth });
      }
    }
  }
  // The stories, each at its own instant and id.
  const S = F.stories;
  for (const r of S.ties.runs) specs.push({ seq: seq++, id: r.id, capability: r.capability, by: r.by, at: ticksOf(S.ties.at), writer: S.ties.writer, input: r.input ?? {}, want: null, story: 'ties', invisible: !!r.invisible });
  const blockerIds = Object.fromEntries(S.blocker.runs.map((/** @type {any} */ r) => [r.key, r.id]));
  for (const r of S.blocker.runs) specs.push({ seq: seq++, id: r.id, capability: r.capability, by: r.by, at: ticksOf(r.at), input: r.input, want: r.outcome ?? 'RETURNED', story: 'blocker', key: r.key, gap: r.gap, issue: r.issue, leaseClock: r.leaseClock, lease: S.blocker.lease, denied: r.denied ? { ...r.denied, holderId: blockerIds[r.denied.holder] } : null });
  const cl = S.blocker.claim;
  specs.push({ seq: seq++, id: cl.run, capability: 'ask-model', by: 'ov3', at: ticksOf(cl.at) - 6 * PER_S, input: {}, want: 'RETURNED', story: 'claim', model: cl.model });
  specs.push({ seq: seq++, id: S.blocker.blocking.waiter.run, capability: 'ask-model', by: 'ov3', at: ticksOf(S.blocker.blocking.at) - 9 * PER_S, input: {}, want: 'RETURNED', story: 'blocking', persistWait: S.blocker.blocking.waiter.ms });
  // The authoring agent's runs, as its record keeps them: each round's run back to back, worked back from when the record was kept.
  const cap = D.captured;
  const rounds = cap.stations.flatMap((/** @type {any} */ s, /** @type {number} */ si) => s.rounds.map((/** @type {any} */ r, /** @type {number} */ ri) => ({ ...r, station: s.station, round: ri + 1, si })));
  let back = ticksOf(cap.recorded);
  for (let i = rounds.length - 1; i >= 0; i -= 1) {
    const r = rounds[i];
    back -= Math.round(r.seconds * PER_S);
    specs.push({ seq: seq++, id: r.run, capability: 'ask-model', by: S.agent.by, at: back, input: {}, want: 'RETURNED', story: 'agent', round: r, seconds: r.seconds, model: r.model, derivedAt: true });
    back -= PER_S + rng.int(0, PER_S);
  }
  for (const r of S.agent.standIns) specs.push({ seq: seq++, id: r.id, capability: r.capability, by: S.agent.by, at: ticksOf(r.at), input: r.input ?? {}, want: r.outcome, story: 'agent-trial', standIn: r.because });
  // A report OV3 is still running at the fixture's clock, and the runs that arrive after it as the clock moves on.
  if (S.live) specs.push({ seq: seq++, id: S.live.id, capability: S.live.capability, by: S.live.by, at: ticksOf(S.live.at), input: S.live.input ?? {}, want: S.live.outcome ?? null, story: 'live', seconds: S.live.seconds });
  const A = F.arrivals;
  if (A) for (let t = now + rng.int(5, 40) * PER_S; t < now + A.minutes * 60 * PER_S; t += Math.round((60 / A.perMinute) * PER_S * (0.4 + rng.next() * 1.2))) {
    const want = rng.pick(A.capabilities);
    const m = F.mix.find((/** @type {any} */ x) => x.capability === want);
    specs.push({ seq: seq++, capability: m.capability, by: rng.weighted(A.by), at: t, input: Object.fromEntries(Object.entries(m.input ?? {}).map(([kk, v]) => [kk, rng.pick(/** @type {any[]} */ (v))])), want: rng.weighted(m.outcomes), story: 'arrival' });
  }
  for (let i = 0; i < S.agent.stopped.count; i += 1) specs.push({ seq: seq++, capability: S.agent.stopped.capability, by: S.agent.by, at: ticksOf(S.agent.stopped.from) + i * 47 * PER_S + rng.int(0, PER_S), input: {}, want: null, story: 'agent-stopped', never: true });
  // The rest of the scheduler's batch in the tied tick: more runs on one instant than a page holds, so a page ends inside the tie.
  const B = S.ties.batch;
  if (B) for (let i = 0; i < B.count; i += 1) { const m = F.mix.find((/** @type {any} */ x) => x.capability === B.capabilities[i % B.capabilities.length]); specs.push({ seq: seq++, capability: m.capability, by: B.by, at: ticksOf(S.ties.at), writer: S.ties.writer, input: Object.fromEntries(Object.entries(m.input ?? {}).map(([kk, v]) => [kk, rng.pick(/** @type {any[]} */ (v))])), want: rng.weighted(m.outcomes), story: 'ties' }); }

  // Each run laid out.
  /** @type {any[]} */
  const runs = [];
  const sessions = new Map();
  for (const sp of specs.sort((a, b) => a.at - b.at || a.seq - b.seq)) runs.push(runOf(D, sp, { F, now, from, P, sessions }));
  const byId = new Map(runs.map((x) => [x.id, x]));
  const local = new Set(runs.filter((x) => x.by === F.local.principal && !x.invisible).slice(-F.local.recent).map((x) => x.id));
  return { F, now, from, P, sessionMap: sessions, runs, byId, sessions: [...sessions.values()], local, tables: tablesOf(D, F, runs, [...sessions.values()], rng, now) };
}

/**
 * A run's trace as the database keeps it: chunks of up to 40 events, each its first and last cursor, how many it holds and when it arrived.
 * Its content (here the events' JSON, standing in for the compressed bytes) and digest are made when read (chunkText, chunkDigest). A capture
 * issue takes its chunk out, or breaks its digest or its content.
 * @param {any} run @param {any} r
 */
export function chunksOf(run, r) {
  if (run.archived) return [];
  const ev = run.skeleton;
  /** @type {number[][]} */
  const bounds = [];
  const cut = run.issue?.cursors;
  for (let i = 1; i <= ev.length;) {
    let last = Math.min(ev.length, i + 39);
    if (cut && i < cut[0] && last >= cut[0]) last = cut[0] - 1;
    if (cut && i === cut[0]) last = Math.min(ev.length, cut[1]);
    bounds.push([i, last]);
    i = last + 1;
  }
  const issueAt = run.issue && !cut ? r.int(0, Math.max(0, bounds.length - 1)) : -1;
  return bounds.map(([a, b], k) => {
    const missing = !!cut && a === cut[0];
    const broken = k === issueAt;
    return { first: a, last: b, count: b - a + 1, received: ev[b - 1].t + ms(r.span([30, 420])), missing, broken, issue: missing || broken ? run.issue.code : null };
  });
}
/** A chunk's content as kept: its events' JSON, or the half of it a decode failure left. @param {any} D @param {any} run @param {any} c */
export function chunkText(D, run, c) {
  const text = JSON.stringify(eventsOf(D, run).slice(c.first - 1, c.last));
  return c.broken && c.issue === 'DECODE_FAILED' ? `${text.slice(0, Math.floor(text.length / 2))}\u0000` : text;
}
/** The digest the database keeps for a chunk: SHA-256 of its content, except where a capture broke it. @param {any} D @param {any} run @param {any} c */
export function chunkDigest(D, run, c) {
  const text = JSON.stringify(eventsOf(D, run).slice(c.first - 1, c.last));
  return c.broken && c.issue === 'DIGEST_MISMATCH' ? sha256(`${text}.`) : sha256(text);
}

/** @param {number} t */
const at7 = (t) => (t == null ? null : iso7(t));
const hex = (/** @type {string} */ h) => `0x${h.toUpperCase()}`;

/**
 * Every table's rows, in the database's own columns. @param {any} D @param {any} F @param {any[]} runs @param {any[]} sessions @param {any} rng
 * @param {number} now
 */
function tablesOf(D, F, runs, sessions, rng, now) {
  /** @type {Record<string, any[]>} */
  const T = {};
  const put = (/** @type {string} */ t, /** @type {any} */ row) => (T[t] ??= []).push(row);
  for (const p of F.principals) put('identity.principal', { principal_id: p.id, realm: 'sidefx', identifier: p.identifier, normalized_identifier: p.identifier.toLowerCase(), active: 1, security_version: 3, created_at: iso7(ticksOf(F.epoch) - 40 * PER_DAY) });
  for (const s of sessions) put('identity.session', { session_id: s.session_id, principal_id: s.principal_id, attempt_id: rng.uuid(), security_version: 3, credential_version: 2, verifier_hash: hex(rng.hex(64)), created_at: iso7(s.created_at), expires_at: iso7(s.created_at + 12 * 3600 * PER_S), last_seen_at: iso7(s.last), revoked_at: null, verifier_digest: null });
  for (const m of F.models) put('identity.inference_model', { model_id: m.id, provider_id: m.provider, declared_version: m.version, definition_json: JSON.stringify({ model: m.id, provider: m.provider }), definition_digest: hex(sha256(m.id)), registered_at: iso7(ticksOf(F.epoch)) });
  for (const r of F.roles) put('identity.inference_role', { role_id: r, description: r.replace(/-/g, ' ') });
  const ctr = { audit: 1, issue: 1 };
  for (const r of runs) putRun(D, F, r, put, ctr);

  // Calls the index kept for runs the database has no row for.
  for (let i = 0; i < F.unknownRuns; i += 1) {
    const id = rng.uuid(), t = now - rng.int(5, 200) * PER_DAY;
    put('evidence.run_call_chain_call', { run_id: id, cursor_id: 9, first_cursor: 1, source_digest: hex(rng.hex(64)), event_at: iso7(t), capability_id: 'http-exchange', root_execution_id: `nested:execution:graph:ask-model:cell:mechanic:ask-model.exchange:1`, parent_execution_id: 'execution:graph:ask-model', invoking_cell_id: 'cell:mechanic:ask-model.exchange' });
  }
  // Refused requests: asked for, never given a run.
  const refused = Math.round(runs.length * F.rare.refused);
  for (let i = 0; i < refused; i += 1) {
    const like = runs[rng.int(0, runs.length - 1)];
    const t = like.admitted + rng.int(1, 3600) * PER_S;
    put('evidence.run_request', { request_id: rng.uuid(), correlation_id: `corr-${rng.hex(12)}`, idempotency_key: rng.uuid(), principal_id: like.principal, session_id: like.session, capability_id: like.cap, request_json: '{}', request_digest: hex(rng.hex(64)), origin: like.request.origin, requested_at: iso7(t), responded_at: iso7(t + ms(rng.span([2, 30]))), response: 'REFUSED', run_id: null, refusal_code: rng.pick(F.refusals) });
  }
  leasesOf(D, F, runs, rng, put);
  capturesOf(F, runs, rng, now, put);
  claimsOf(F, runs, rng, put);
  for (const k of Object.keys(T)) T[k].sort((a, b) => 0);
  return T;
}

/**
 * Every row the database keeps for one run, written through put: the run, its completion, chunks, call index, capture issues, reads, and
 * the proposed request and attempts. @param {any} D @param {any} F @param {any} r @param {Function} put @param {{ audit: number, issue: number }} ctr
 */
export function putRun(D, F, r, put, ctr) {
  put('evidence.run', { run_id: r.id, principal_id: r.principal, session_id: r.session, capability_id: r.cap, namespace_id: r.ns, writer_id: r.writer, admitted_at: iso7(r.admitted), flight_recording_id: null });
  if (r.completed != null) {
    const runJson = { runId: r.id, state: r.state, exitCode: r.state === 'completed' ? 0 : 1, startedAt: iso3(r.started), endedAt: iso3(r.ended), partial: false, output: { available: r.state === 'completed' }, ...(r.failure ? { failure: { code: r.failure } } : {}), outcome: r.outcome, attempt: r.attempts.length, environment: F.environment, writer: r.writer, declaration: { capability: r.cap, version: r.version, definition: r.definition }, ...(r.model ? { model: r.model } : {}), ...(r.tokens ? { tokens: r.tokens } : {}) };
    const output = { contractId: D.circuits[r.cap]?.then?.contract ?? null, outcomeVariant: r.outcome?.variant ?? null, ...(r.input?.ticker ? { ticker: r.input.ticker } : {}) };
    const runText = JSON.stringify(runJson), outText = JSON.stringify(output);
    put('evidence.run_completion', { run_id: r.id, run_json: runText, graph_json: null, output_json: r.state === 'completed' ? outText : null, latest_cursor: r.skeleton.length, trace_complete: r.issue || r.archived ? 0 : 1, material_digest: hex(sha256(runText + outText)), completed_at: iso7(r.completed), graphs_json: null });
  }
  for (const c of r.chunks) {
    if (c.missing) continue;
    put('evidence.run_trace_chunk', { run_id: r.id, first_cursor: c.first, last_cursor: c.last, record_count: c.count, content_digest: () => hex(chunkDigest(D, r, c)), content: () => ({ text: chunkText(D, r, c) }), received_at: iso7(c.received) });
  }
  const calls = r.skeleton.map((/** @type {any} */ e, /** @type {number} */ i) => ({ ...e, cursor: i + 1 })).filter((/** @type {any} */ e) => e.kind === 'nested-capability-invocation.v1');
  for (const c of r.chunks.filter((/** @type {any} */ k) => !k.missing && calls.some((/** @type {any} */ e) => e.cursor >= k.first && e.cursor <= k.last))) {
    put('evidence.run_call_chain_chunk', { run_id: r.id, first_cursor: c.first, last_cursor: c.last, record_count: c.count, source_digest: () => hex(chunkDigest(D, r, c)), indexed_at: iso7(c.received + 2 * PER_S) });
    for (const e of calls.filter((/** @type {any} */ x) => x.cursor >= c.first && x.cursor <= c.last)) { const ex = r.execs[e.ex], p = r.execs[ex.parent]; put('evidence.run_call_chain_call', { run_id: r.id, cursor_id: e.cursor, first_cursor: c.first, source_digest: () => hex(chunkDigest(D, r, c)), event_at: iso7(e.t), capability_id: ex.cap, root_execution_id: ex.id, parent_execution_id: p.id, invoking_cell_id: `cell:mechanic:${p.cap}.${ex.viaOp}` }); }
  }
  for (const c of r.chunks.filter((/** @type {any} */ k) => k.issue)) put('evidence.run_capture_issue', { issue_id: ctr.issue++, run_id: r.id, code: c.issue, first_cursor: c.first, last_cursor: c.last, recorded_at: iso7(c.received + PER_S) });
  for (const a of r.reads) put('evidence.access_audit', { audit_id: ctr.audit++, principal_id: a.by, run_id: r.id, read_at: iso7(a.at) });
  // Proposed: the request that asked for the run, its attempts.
  put('evidence.run_request', { request_id: r.request.id, correlation_id: r.request.correlation, idempotency_key: r.request.idempotency, principal_id: r.principal, session_id: r.session, capability_id: r.cap, request_json: JSON.stringify(r.input ?? {}), request_digest: hex(sha256(`${r.cap}:${JSON.stringify(r.input ?? {})}`)), origin: r.request.origin, requested_at: iso7(r.request.requested), responded_at: iso7(r.admitted + ms(3)), response: 'ADMITTED', run_id: r.id, refusal_code: null });
  for (const a of r.attempts) put('evidence.run_attempt', { run_id: r.id, attempt: a.n, worker_id: a.worker, started_at: at7(a.started), ended_at: at7(a.ended), state: a.state, failure_code: a.failure ?? (a.state === 'failed' ? r.failure : null) });
}

/** One run's rows, by table, its lease observations numbered from `lease`. @param {any} D @param {any} r @param {{ audit: number, issue: number, lease: number }} ctr */
export function rowsOfRun(D, r, ctr) {
  /** @type {Record<string, any[]>} */
  const T = {};
  const put = (/** @type {string} */ t, /** @type {any} */ row) => (T[t] ??= []).push(row);
  putRun(D, D.fixture, r, put, ctr);
  ctr.lease = leasesOf(D, D.fixture, [r], null, put, ctr.lease);
  return T;
}

/** Proposed evidence.lease_observation: each statements read's lease, and the story's denial and its other clock. Returns the next id. */
function leasesOf(/** @type {any} */ D, /** @type {any} */ F, /** @type {any[]} */ runs, /** @type {any} */ rng, /** @type {Function} */ put, start = 1) {
  let id = start;
  for (const r of runs.filter((x) => x.cap === 'read-yahoo-financial-statements' && x.execs?.length && !x.archived)) {
    const ops = r.execs[0].ops;
    const first = ops.find((/** @type {any} */ o) => o.name !== 'prepare' && o.start != null);
    const key = `lease:read-yahoo-financial-statements/${r.input?.ticker ?? 'MCD'}`;
    const skew = Math.round((r.leaseClock ?? 0) * PER_MS);
    if (first?.result === 'refused') {
      const holder = runs.find((x) => x.id === first.refusal.holder);
      put('evidence.lease_observation', { observation_id: id++, lease_key: key, event: 'denied', run_id: r.id, attempt: 1, holder_run_id: holder?.id ?? null, holder_attempt: 1, observed_at: iso7(first.start + ms(1)), expires_at: holder ? iso7(holder.execs[0].end + 30 * PER_S) : null, clock: 'lease-service' });
      continue;
    }
    if (!first) continue;
    const last = [...ops].reverse().find((/** @type {any} */ o) => o.end != null);
    put('evidence.lease_observation', { observation_id: id++, lease_key: key, event: 'acquired', run_id: r.id, attempt: r.attempts.length, holder_run_id: r.id, holder_attempt: r.attempts.length, observed_at: iso7(first.start + skew), expires_at: iso7(first.start + skew + 30 * PER_S), clock: 'lease-service' });
    if (last?.end != null && r.state !== 'active') put('evidence.lease_observation', { observation_id: id++, lease_key: key, event: 'released', run_id: r.id, attempt: r.attempts.length, holder_run_id: r.id, holder_attempt: r.attempts.length, observed_at: iso7(last.end + skew), expires_at: null, clock: 'lease-service' });
  }
  return id;
}

/** Proposed diagnostics.capture_interval and wait_capture: an hour of coverage at a time for the last week, with its gaps, and the waits it saw. Capture runs on
 * past the fixture's clock as long as runs keep arriving, each interval ending at the moment it's read (LATER). */
function capturesOf(/** @type {any} */ F, /** @type {any[]} */ runs, /** @type {any} */ rng, /** @type {number} */ now, /** @type {Function} */ put) {
  const gaps = F.captures.gaps.map((/** @type {any} */ g) => [ticksOf(g.from), ticksOf(g.to), g.why]);
  let id = 1;
  const until = now + (F.arrivals?.minutes ?? 0) * 60 * PER_S;
  for (let t = now - F.captures.days * PER_DAY; t < until; t += 3600 * PER_S) {
    const end = Math.min(until, t + 3600 * PER_S);
    const cuts = gaps.filter((/** @type {any} */ g) => g[0] < end && g[1] > t);
    if (!cuts.length) { put('diagnostics.capture_interval', { interval_id: id++, source: 'sys.dm_exec_requests', from_at: iso7(t), to_at: iso7(end), complete: 1, note: null }); continue; }
    let a = t;
    for (const g of cuts) { if (g[0] > a) put('diagnostics.capture_interval', { interval_id: id++, source: 'sys.dm_exec_requests', from_at: iso7(a), to_at: iso7(g[0]), complete: 1, note: null }); put('diagnostics.capture_interval', { interval_id: id++, source: 'sys.dm_exec_requests', from_at: iso7(Math.max(a, g[0])), to_at: iso7(Math.min(end, g[1])), complete: 0, note: g[2] }); a = Math.min(end, g[1]); }
    if (a < end) put('diagnostics.capture_interval', { interval_id: id++, source: 'sys.dm_exec_requests', from_at: iso7(a), to_at: iso7(end), complete: 1, note: null });
  }
  const B = F.stories.blocker.blocking;
  const bt = ticksOf(B.at);
  put('diagnostics.wait_capture', { capture_id: 1, captured_at: iso7(bt), session_id: B.waiter.session, request_id: 0, wait_type: B.waiter.wait, wait_ms: B.waiter.ms, blocking_session_id: B.holder.session, resource: B.waiter.resource, lock_mode: 'U', statement_text: B.waiter.statement, transaction_ms: B.waiter.ms + 40, run_id: B.waiter.run });
  put('diagnostics.wait_capture', { capture_id: 2, captured_at: iso7(bt), session_id: B.holder.session, request_id: 0, wait_type: null, wait_ms: 0, blocking_session_id: null, resource: B.waiter.resource, lock_mode: B.holder.mode, statement_text: B.holder.statement, transaction_ms: B.holder.transactionMs, run_id: null });
  let cid = 3;
  for (const r of runs.filter((x) => x.admitted > now - F.captures.days * PER_DAY && x.completed != null && rng.next() < 0.04)) {
    const t = r.ended + ms(rng.span([5, 120]));
    if (gaps.some((/** @type {any} */ g) => t >= g[0] && t < g[1])) continue;
    put('diagnostics.wait_capture', { capture_id: cid++, captured_at: iso7(t), session_id: 55 + rng.int(0, 30), request_id: 0, wait_type: rng.pick(['PAGEIOLATCH_SH', 'WRITELOG', 'LCK_M_S', 'ASYNC_NETWORK_IO']), wait_ms: Math.round(rng.span([3, 900])), blocking_session_id: null, resource: null, lock_mode: null, statement_text: 'EXEC evidence.append_trace_chunk @run_id = @p0, …', transaction_ms: Math.round(rng.span([5, 1200])), run_id: r.id });
  }
}

/** Proposed analysis.claim and claim_finding: the story's claim, and a month of others with their findings. */
function claimsOf(/** @type {any} */ F, /** @type {any[]} */ runs, /** @type {any} */ rng, /** @type {Function} */ put) {
  const C = F.stories.blocker.claim;
  put('analysis.claim', { claim_id: C.id, said_by_run_id: C.run, speaker: C.model, harness: C.harness, harness_version: C.version, session_key: C.session, round: C.round, said_at: C.at, claim_type: 'never-reached', text: C.text, references_json: JSON.stringify(C.references), recorded_at: C.at });
  const A = F.stories.claims;
  const pool = runs.filter((r) => r.admitted >= ticksOf(A.from) && r.completed != null);
  const types = Object.entries(A.types).flatMap(([k, n]) => Array.from({ length: /** @type {number} */ (n) }, () => k));
  const findings = Object.entries(A.findings).flatMap(([k, n]) => Array.from({ length: /** @type {number} */ (n) }, () => k));
  const models = ['deepseek-flash', 'gpt-5-mini', 'deepseek-flash', 'system-one'];
  for (let i = 0; i < A.count - 1; i += 1) {
    const about = pool[rng.int(0, pool.length - 1)];
    const said = about.completed + rng.int(5, 600) * PER_S;
    const type = types[i % types.length];
    const id = rng.uuid();
    put('analysis.claim', { claim_id: id, said_by_run_id: null, speaker: models[i % models.length], harness: i % 3 ? 'ov3-entry' : 'scene-builder-loop', harness_version: i % 5 ? 'request-capability-from-objective-v3' : 'request-capability-from-objective-v2', session_key: `session-${(i % 9) + 1}`, round: 1 + (i % 4), said_at: iso7(said), claim_type: type, text: `Run ${about.id.slice(0, 8)} ${type === 'blocked' ? 'was blocked by a lock' : type === 'never-reached' ? 'never reached its provider' : type === 'timed-out' ? 'timed out' : 'succeeded'}.`, references_json: JSON.stringify([about.id]), recorded_at: iso7(said) });
    const f = findings[(i * 7) % findings.length];
    if (f !== 'unreviewed') put('analysis.claim_finding', { finding_id: i + 1, claim_id: id, proposition: 1, finding: f, by_kind: i % 4 ? 'engineer' : 'rule', predicate: null, found_at: iso7(said + rng.int(60, 86400) * PER_S), note: null });
  }
}
