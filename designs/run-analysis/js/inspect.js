// @ts-check
/**
 * The Run Inspector's model, for one run at one instant, from what the database keeps of it and nothing else: its milestones, each with
 * the row that evidences it (or none); its trace's chunks, each verified by recomputing its digest from what it decodes to; its events as
 * the retained chunks hold them, read into calls by the app's own reader (src/lib/run-calls.js, by reference); its executions and their
 * operations as the testimonies show them, an operation whose testimony sits in a chunk that is missing or can't be decoded drawn unknown,
 * never guessed; the time each part took, its exclusive time over the union of its children; the lights its circuit takes; and every raw
 * row behind it. Pure.
 *
 *   inspectOf(W, D, runCalls, id, now)
 */
import { sha256 } from './digest.js';
import { chunkDigest, chunkText, eventsOf } from './fixture.js';
import { stateOf, evidenceOf } from './runs.js';
import { iso7, ticksOf } from './time.js';
import { kernelOfProvider } from '../../circuit-maintenance/js/layout.js';

/** The union of intervals, as covered length. @param {number[][]} xs */
export function covered(xs) {
  const s = xs.filter((x) => x[0] != null && x[1] != null && x[1] > x[0]).sort((a, b) => a[0] - b[0]);
  let total = 0, a = null, b = null;
  for (const [x, y] of s) {
    if (a == null || x > /** @type {number} */ (b)) { if (a != null) total += /** @type {number} */ (b) - a; a = x; b = y; } else b = Math.max(/** @type {number} */ (b), y);
  }
  if (a != null) total += /** @type {number} */ (b) - a;
  return total;
}

/**
 * Everything the inspector shows of a run. @param {any} W @param {any} D @param {Function} runCalls src/lib/run-calls.js runCalls
 * @param {string} id @param {number} now
 */
export function inspectOf(W, D, runCalls, id, now) {
  const r = W.byId.get(id);
  if (!r) return null;
  const st = stateOf(r, now);
  const all = eventsOf(D, r);
  // The chunks that had arrived, each verified: decoded, its digest recomputed and compared with the one kept.
  const chunks = r.chunks.filter((/** @type {any} */ c) => c.received <= now).map((/** @type {any} */ c) => {
    if (c.missing) return { ...c, state: 'missing', stored: null, recomputed: null, decoded: false };
    const text = chunkText(D, r, c), stored = chunkDigest(D, r, c);
    let decoded = true;
    try { JSON.parse(text); } catch { decoded = false; }
    const recomputed = sha256(text);
    return { ...c, state: !decoded ? 'undecodable' : recomputed !== stored ? 'mismatch' : 'verified', stored, recomputed, decoded, bytes: new TextEncoder().encode(text).length };
  });
  const readable = new Set(chunks.filter((/** @type {any} */ c) => c.decoded).flatMap((/** @type {any} */ c) => Array.from({ length: c.count }, (_, i) => c.first + i)));
  const arrived = r.skeleton.map((/** @type {any} */ e, /** @type {number} */ i) => ({ e, i })).filter((/** @type {any} */ x) => x.e.t <= now);
  const events = all.filter((/** @type {any} */ e, /** @type {number} */ i) => readable.has(i + 1) && r.skeleton[i].t <= now);
  const unread = arrived.filter((/** @type {any} */ x) => !readable.has(x.i + 1)).map((/** @type {any} */ x) => x.i + 1);
  const calls = runCalls(events);
  // Executions and operations, as the events show them.
  const byCell = new Map(events.filter((/** @type {any} */ e) => e.payload?.testimonyType === 'cell-execution-testimony.v1').map((/** @type {any} */ e) => [`${e.rootExecutionId}|${e.payload.cellId}`, e]));
  const invoked = new Map(events.filter((/** @type {any} */ e) => e.kind === 'nested-capability-invocation.v1').map((/** @type {any} */ e) => [e.payload.rootExecutionId, e]));
  const returned = new Map(events.filter((/** @type {any} */ e) => e.kind === 'execution-outcome-returned.v1').map((/** @type {any} */ e) => [e.payload.rootExecutionId, e]));
  const lostCursor = (/** @type {number} */ t, /** @type {string} */ kind, /** @type {number} */ xi, /** @type {number} */ oi) => r.skeleton.findIndex((/** @type {any} */ e) => e.ex === xi && e.op === oi && e.kind === kind);
  const execs = r.execs.map((/** @type {any} */ ex, /** @type {number} */ xi) => {
    const inv = ex.parent == null ? null : invoked.get(ex.id);
    const seenStart = ex.parent == null ? r.started <= now : !!inv;
    if (!seenStart && ex.parent != null) {
      const k = lostCursor(0, 'nested-capability-invocation.v1', xi, -1);
      if (k < 0 || r.skeleton[k].t > now) return null;
    }
    const ret = returned.get(ex.id);
    const ops = ex.ops.map((/** @type {any} */ o, /** @type {number} */ oi) => {
      const ev = byCell.get(`${ex.id}|cell:mechanic:${ex.cap}.${o.name}`);
      const k = lostCursor(0, 'observation', xi, oi);
      const due = k >= 0 && r.skeleton[k].t <= now;
      const state = o.result === 'skip' ? 'skipped' : ev ? (ev.payload.status === 'completed' ? 'ok' : ev.payload.status === 'refused' ? 'refused' : 'failed') : due ? 'unknown' : o.start != null && o.start <= now ? 'running' : 'pending';
      return { name: o.name, kind: o.kind, slot: o.slot, provider: o.provider, child: o.child, state, start: ev ? ticksOf(ev.payload.startedAt) : state === 'running' ? o.start : null, end: ev ? ticksOf(ev.payload.endedAt) : null, cursor: ev?.cursor ?? (due ? k + 1 : null), event: ev ?? null, contact: ev?.payload.providerEvidence ?? null, refusal: ev?.payload.refusal ?? null };
    });
    const known = ops.filter((/** @type {any} */ o) => o.start != null);
    const start = ex.parent == null ? r.started : inv ? ticksOf(inv.payload.observedAt.replace('Z', '0000Z')) : known[0]?.start ?? null;
    const end = ret ? ex.end : null;
    return { i: xi, key: xi === 0 ? 'root' : String(inv?.cursor ?? `~${xi}`), cap: ex.cap, depth: ex.depth, parent: ex.parent, viaOp: ex.viaOp, id: ex.id, start: start != null && start <= now ? (ex.parent == null ? r.started : ex.start) : null, end: end != null && end <= now ? end : null, outcome: ret ? { variant: ret.payload.outcomeVariant, disposition: ret.payload.disposition, contract: ret.payload.outcomeContractId ?? null, cursor: ret.cursor } : null, ops, invokedAt: inv?.cursor ?? null };
  }).filter(Boolean);
  // Exclusive time: what an execution took less the union of what its calls covered.
  for (const ex of execs) {
    const span = ex.end != null && ex.start != null ? ex.end - ex.start : null;
    const kids = execs.filter((/** @type {any} */ k) => k.parent === ex.i && k.start != null).map((/** @type {any} */ k) => [k.start, k.end ?? Math.min(now, r.ended ?? now)]);
    ex.total = span;
    ex.exclusive = span == null ? null : span - covered(kids);
    ex.overlap = kids.length > 1 && covered(kids) < kids.reduce((/** @type {number} */ s, /** @type {number[]} */ k) => s + (k[1] - k[0]), 0);
    const opsCovered = covered(ex.ops.filter((/** @type {any} */ o) => o.start != null && o.end != null).map((/** @type {any} */ o) => [o.start, o.end]));
    ex.unaccounted = span == null ? null : Math.max(0, span - opsCovered);
  }
  const rows = rawOf(W, r);
  const req = rows['evidence.run_request']?.[0] ?? null;
  const done = r.completed != null && r.completed <= now;
  const firstChunk = chunks.find((/** @type {any} */ c) => !c.missing);
  // The milestones, each evidenced on its own: the row that shows it, or none.
  const milestones = [
    { id: 'requested', at: req ? ticksOf(req.requested_at) : null, source: req ? { table: 'evidence.run_request', key: req.request_id, column: 'requested_at', proposed: 'N-01' } : null },
    { id: 'admitted', at: r.admitted, source: { table: 'evidence.run', key: r.id, column: 'admitted_at' } },
    { id: 'dispatched', at: st === 'never' ? null : (events.find((/** @type {any} */ e) => e.kind === 'run.started') ? r.started : null), source: events.find((/** @type {any} */ e) => e.kind === 'run.started') ? { table: 'evidence.run_trace_chunk', key: `${r.id} · cursor 2`, column: 'content' } : null },
    { id: 'observed', at: firstChunk?.received ?? null, source: firstChunk ? { table: 'evidence.run_trace_chunk', key: `${r.id} · ${firstChunk.first}`, column: 'received_at' } : null },
    { id: 'persisted', at: done ? r.completed : null, source: done ? { table: 'evidence.run_completion', key: r.id, column: 'completed_at' } : null },
    { id: 'fulfilled', at: done && r.state === 'completed' ? r.completed : null, source: done && r.state === 'completed' ? { table: 'evidence.run_completion', key: r.id, column: 'output_json' } : null },
  ];
  return {
    r, id: r.id, cap: r.cap, state: st, evidence: evidenceOf(r, now), events, arrived: arrived.length, unread, calls, execs, chunks, milestones, rows,
    attempt: r.attempts.length, queue: r.started - r.admitted, persist: done ? r.completed - r.ended : null, elapsed: r.ended != null && r.ended <= now ? r.ended - r.admitted : null,
    declaration: { capability: r.cap, version: r.version, definition: r.definition, held: !!D.circuits[r.cap] && D.circuits[r.cap].source?.definition === r.definition },
    last: arrived.length ? { cursor: arrived[arrived.length - 1].i + 1, t: arrived[arrived.length - 1].e.t } : null,
  };
}

/** Every row the database keeps about a run, by table, as the tables hold them (lazy values read). @param {any} W @param {any} r */
export function rawOf(W, r) {
  /** @type {Record<string, any[]>} */
  const out = {};
  for (const [t, rows] of Object.entries(W.tables)) {
    const mine = /** @type {any[]} */ (rows).filter((x) => x.run_id === r.id || x.holder_run_id === r.id || x.said_by_run_id === r.id);
    if (mine.length) out[t] = mine;
  }
  return out;
}

/** A row's value, a lazy one read. @param {any} v */
export const valueOf = (v) => (typeof v === 'function' ? v() : v);

/**
 * The lights a run's execution gives its circuit, at a cursor (all of it when null): the input from admission, each operation as its
 * testimony says (passed green, failed or refused red, unknown amber), what it went through violet, the event busy until the outcome, and
 * the outcome it reached. Class names are circuit maintenance's (js/lights.js), plus lt-unknown for a testimony the trace doesn't hold.
 * @param {any} I an inspectOf answer @param {any} ex one of its executions @param {any} c its circuit @param {number | null} upTo
 * @returns {Map<string, string>}
 */
export function lightsOfExec(I, ex, c, upTo, kernels = null) {
  /** @type {Map<string, string>} */
  const m = new Map();
  const at = (/** @type {number | null} */ cur) => upTo == null || (cur != null && cur <= upTo);
  if (ex.start == null) return m;
  m.set('given', 'lt-in');
  for (const f of c?.given?.fields ?? []) m.set(`field:${f.name}`, 'lt-in-field');
  m.set('event', 'lt-busy');
  let current = null;
  for (const o of ex.ops) {
    const t = `operation:${o.name}`;
    if (o.state === 'skipped' || o.state === 'pending') continue;
    if (o.state === 'unknown') { if (at(o.cursor)) m.set(t, 'lt-unknown'); continue; }
    if (o.state === 'running') { m.set(t, 'lt-current'); continue; }
    if (!at(o.cursor)) { if (current == null && upTo != null) current = t; continue; }
    if (o.slot) m.set(`slot:${o.slot}`, 'lt-via');
    const prov = c?.operations?.find((/** @type {any} */ x) => x.name === o.name);
    for (const p of [prov?.provider, prov?.calls]) if (p && (c.providers ?? []).some((/** @type {any} */ x) => x.id === p)) {
      m.set(`provider:${p}`, 'lt-via');
      // The call went on into the runtime kernel that runs the provider (its profile's, else the run's), lit with what it did.
      const k = kernels ? kernelOfProvider(kernels, p)?.kernel : null;
      if (k) m.set(`kernel:${k}`, 'lt-ok');
    }
    m.set(t, o.state === 'ok' ? 'lt-ok' : 'lt-fail');
  }
  if (current) m.set(current, 'lt-current');
  if (ex.outcome && at(ex.outcome.cursor)) {
    const v = (c?.then?.variants ?? []).find((/** @type {any} */ x) => x.id === ex.outcome.variant);
    const cls = v?.classification === 'success' ? 'lt-out-ok' : v?.classification === 'failure' ? 'lt-out-fail' : 'lt-out-unmatched';
    m.set('then', cls);
    m.set(v ? `variant:${v.id}` : 'unmatched', cls);
    m.set('event', cls === 'lt-out-ok' ? 'lt-ok' : 'lt-fail');
  }
  return m;
}

/** The instants a run's waterfall draws between, and its axis ticks. @param {any} I */
export function axisOf(I) {
  const a = I.r.request ? Math.min(I.r.admitted, I.r.request.requested) : I.r.admitted;
  const ends = [I.r.completed, I.r.ended, ...I.execs.map((/** @type {any} */ x) => x.end)].filter((x) => x != null);
  const b = Math.max(a + 10_000, ...ends);
  return { a, b, iso: [iso7(a), iso7(b)] };
}
