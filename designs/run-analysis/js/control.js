// @ts-check
/**
 * Creating, controlling and repeating runs, simulated: a request built from a blank form, a capability, an imported request, a historical
 * run to fork or rows to bind; submitted through the existing admission (POST /runs) and followed by its own identity through refusal, an
 * uncertain response or an assigned run; recovered by correlation without a second execution; resubmitted deliberately with an identity of
 * its own; and a live run controlled, each command's request, acknowledgment and observed effect kept apart. The five actions say what they
 * do: Play recording moves the evidence cursor, Replay evaluates against retained material, Run pinned revision, Fork and run, and Run
 * current invoke live. A run this makes is laid out by the fixture's own generator (js/fixture.js runOf), so it reads like every other.
 */
import { rngOf, rowsOfRun, chunksOf, skeletonOf, bindingsOf } from './fixture.js';
import { PER_MS, PER_S, iso7 } from './time.js';
import { sha256 } from './digest.js';

/** The five actions, in the order the form offers them, and what each contacts and creates. */
export const MODES = ['play', 'replay', 'pinned', 'fork', 'current'];

/** A stable number for a text. @param {string} s */
const hashOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

/**
 * What the form would submit, resolved: the capability and its revision, input, pins, policy and correlation, each beside the source's, with
 * the request exactly as admission receives it and its digest. @param {any} S @param {any} t @param {any} D @param {any} W
 */
export function submitOf(S, t, D, W) {
  const src = t.source ? W.byId.get(t.source) : null;
  const cap = t.cap ?? src?.cap ?? null;
  const c = cap ? D.circuits[cap] : null;
  const text = S.form[`nr:${t.id}`] ?? JSON.stringify(src?.input ?? {}, null, 2);
  /** @type {any} */
  let input = null, parseError = null;
  try { input = JSON.parse(text || '{}'); } catch (e) { parseError = String(/** @type {any} */ (e).message); }
  const current = c?.source?.authority?.version ?? null;
  const version = t.mode === 'current' || !src ? current : src.version;
  const pins = { model: S.form[`nr:model:${t.id}`] || src?.model || null, kernel: S.form[`nr:kernel:${t.id}`] || null, harness: S.form[`nr:harness:${t.id}`] || null };
  // Each operation's model binding: the source's (or the revision's own), with this form's choices over them.
  const inherited = src?.bindings ?? (cap ? bindingsOf(D.fixture, cap, null) : {});
  /** @type {Record<string, string>} */
  const overrides = {};
  for (const [op, m] of Object.entries(t.bindings ?? {})) if (m && m !== inherited[op]) overrides[op] = /** @type {string} */ (m);
  const bindings = { ...inherited, ...overrides };
  const policy = { timeout: S.form[`nr:timeout:${t.id}`] || 'none', retries: Number(S.form[`nr:retries:${t.id}`] || 0) };
  const correlation = S.form[`nr:corr:${t.id}`] || `corr-${(hashOf(`${t.id}:${t.submitted.length}`) >>> 0).toString(16).padStart(8, '0')}${t.submitted.length.toString(16).padStart(4, '0')}`;
  const idempotency = t.idem ?? null;
  const body = { capabilityId: cap, namespaceId: 'sidefx:capabilities', ...(version != null ? { version } : {}), input, ...(pins.model || Object.keys(overrides).length ? { pins: { ...(pins.model ? { model: pins.model } : {}), ...(Object.keys(overrides).length ? { bindings: overrides } : {}) } } : {}), correlationId: correlation, ...(idempotency ? { idempotencyKey: idempotency } : {}) };
  const missing = (c?.given?.fields ?? []).filter((/** @type {any} */ f) => f.required && (input == null || input[f.name] == null || input[f.name] === ''));
  const diff = src ? [
    { k: 'version', from: src.version, to: version },
    ...Object.keys({ ...(src.input ?? {}), ...(input ?? {}) }).map((k) => ({ k: `input.${k}`, from: src.input?.[k] ?? null, to: input?.[k] ?? null })),
    { k: 'model', from: src.model, to: pins.model },
    ...Object.keys(bindings).map((op) => ({ k: `binding.${op}`, from: inherited[op] ?? null, to: bindings[op] ?? null })),
    { k: 'kernel', from: null, to: pins.kernel, unknown: true },
    { k: 'harness', from: null, to: pins.harness, unknown: true },
  ].map((x) => ({ ...x, changed: JSON.stringify(x.from) !== JSON.stringify(x.to) && !(x.unknown && x.to == null) })) : [];
  return { src, cap, c, input, parseError, version, current, pins, inherited, overrides, bindings, policy, correlation, idempotency, body, digest: `sha256:${sha256(JSON.stringify(body))}`, missing, diff };
}

/**
 * The new-run tab's commands. @param {any} S @param {any} t @param {any} c @param {any} D
 * @param {{ withTab: Function, worldOf: Function, dbOf: Function, openTab: Function, runOf: Function }} h
 */
export function controlOf(S, t, c, D, h) {
  const W = h.worldOf(S, D);
  if (c.mode) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, mode: c.mode }));
  if (c.set) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, ...c.set }));
  if (c.cap !== undefined) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, cap: c.cap, bindings: {} }));
  if (c.bind) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, bindings: { ...(x.bindings ?? {}), [c.bind.op]: c.bind.model } }));
  if (c.lose !== undefined) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, lose: !!c.lose }));
  if (c.newIdentity) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, idem: null, fresh: true }));
  if (c.saveRecipe) return { ...S, inv: { ...S.inv, recipes: [...(S.inv.recipes ?? []), { name: S.form[`nr:recipe:${t.id}`] || `recipe ${(S.inv.recipes ?? []).length + 1}`, at: S.now, body: submitOf(S, t, D, W).body, params: Object.keys(submitOf(S, t, D, W).input ?? {}) }] } };
  if (c.play) return h.openTab(S, { kind: 'run', run: t.source, cursor: 1 }, D);
  if (c.replay) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, replay: replayOf(D, W, t.source, S.now) }));
  if (c.submit) return submit(S, t, D, h, W);
  if (c.recover) return recover(S, t, D, h, W);
  if (c.control) return control(S, t, c.control, D, h, W);
  if (c.experiment) return experiment(S, t, c.experiment, D, h, W);
  if (c.openRun) return h.openTab(S, { kind: 'run', run: c.openRun }, D);
  return S;
}

/** Submit the form through admission: refused when the request fails its contract, otherwise admitted as a new run (or the run already admitted under the same idempotency key). @param {any} S @param {any} t @param {any} D @param {any} h @param {any} W */
function submit(S, t, D, h, W) {
  const sub = submitOf(S, t, D, W);
  if (sub.parseError || !sub.cap) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, error: sub.parseError ?? 'choose' }));
  const n = t.submitted.length;
  const rng = rngOf(hashOf(`${t.id}:${n}:${S.now}`));
  const idem = t.idem ?? rng.uuid();
  const requestId = rng.uuid();
  const requested = S.now;
  /** @type {any} */
  const entry = { n: n + 1, request: requestId, correlation: sub.correlation, idempotency: idem, requested, digest: sub.digest, body: sub.body, mode: t.mode, lineage: sub.src ? { [t.mode === 'fork' ? 'forkOf' : t.mode === 'pinned' ? 'pinnedFrom' : 'currentFrom']: sub.src.id } : null };
  // The request fails its contract: the API refuses it, keeps the request, and no run exists.
  if (sub.missing.length) {
    const row = { request_id: requestId, correlation_id: sub.correlation, idempotency_key: idem, principal_id: me(D), session_id: W.sessions[0]?.session_id, capability_id: sub.cap, request_json: JSON.stringify(sub.input ?? {}), request_digest: `0x${sha256(JSON.stringify(sub.body)).toUpperCase()}`, origin: 'workbench', requested_at: iso7(requested), responded_at: iso7(requested + 9 * PER_MS), response: 'REFUSED', run_id: null, refusal_code: 'INPUT_INVALID' };
    const S2 = { ...S, added: [...S.added, { run: null, rows: { 'evidence.run_request': [row] } }] };
    return h.withTab(S2, t.id, (/** @type {any} */ x) => ({ ...x, idem: null, error: null, submitted: [...x.submitted, { ...entry, response: 'refused', responded: requested + 9 * PER_MS, refusal: { code: 'INPUT_INVALID', fields: sub.missing.map((/** @type {any} */ f) => f.name) }, run: null }] }));
  }
  // The same idempotency key admitted before: the API answers with that run; nothing executes twice.
  const prior = S.added.find((/** @type {any} */ a) => a.run && a.idem === idem);
  if (prior) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, error: null, submitted: [...x.submitted, { ...entry, response: 'admitted', responded: requested + 6 * PER_MS, run: prior.run.id, deduplicated: true }] }));
  const at = requested + 4 * PER_MS;
  const run = h.runOf({ seq: 900000 + S.added.length, id: rng.uuid(), capability: sub.cap, by: 'you', at, input: sub.input ?? {}, want: null, story: 'submitted', model: sub.pins.model ?? undefined, bindings: sub.bindings, depth: sub.src?.reach });
  run.request = { id: requestId, correlation: sub.correlation, idempotency: idem, requested, origin: 'workbench' };
  run.lineage = entry.lineage;
  run.version = sub.version;
  const rows = rowsOfRun(D, run, { audit: 9_000_000 + S.added.length * 100, issue: 9_000_000 + S.added.length * 100, lease: 9_000_000 + S.added.length * 100 });
  const lost = !!t.lose;
  const S2 = { ...S, added: [...S.added, { run, rows, idem }] };
  return h.withTab(S2, t.id, (/** @type {any} */ x) => ({ ...x, idem: lost ? idem : null, error: null, lose: false, submitted: [...x.submitted, { ...entry, response: lost ? 'uncertain' : 'admitted', responded: lost ? null : at + 3 * PER_MS, run: lost ? null : run.id, actual: run.id, lostAt: lost ? requested + 30 * PER_S : null }] }));
}

/** Find a submission whose response was lost by its correlation, in the database, and attach to the run it was admitted as. @param {any} S @param {any} t @param {any} D @param {any} h @param {any} W */
function recover(S, t, D, h, W) {
  const i = t.submitted.findIndex((/** @type {any} */ x) => x.response === 'uncertain');
  if (i < 0) return S;
  const s = t.submitted[i];
  const row = (W.tables['evidence.run_request'] ?? []).find((/** @type {any} */ x) => x.correlation_id === s.correlation);
  return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, submitted: x.submitted.map((/** @type {any} */ y, /** @type {number} */ k) => (k === i ? { ...y, response: row?.response === 'ADMITTED' ? 'admitted' : 'uncertain', recovered: { by: 'correlation', at: S.now, request: row?.request_id ?? null, procedure: 'evidence.find_request' }, run: row?.run_id ?? null } : y)) }));
}

/**
 * A control command on the live run: requested now, acknowledged by the platform a moment later, its effect observed in the run's own
 * evidence when the trace shows it. Cancel and stop end the run at the next operation boundary; pause holds it and resume carries on;
 * retry and run-from-checkpoint are new submissions with their lineage. @param {any} S @param {any} t @param {any} k @param {any} D @param {any} h @param {any} W
 */
function control(S, t, k, D, h, W) {
  const last = [...t.submitted].reverse().find((/** @type {any} */ x) => x.run);
  if (!last) return S;
  const idx = S.added.findIndex((/** @type {any} */ a) => a.run?.id === last.run);
  if (idx < 0) return S;
  const run = S.added[idx].run;
  const requested = S.now, acknowledged = S.now + 140 * PER_MS;
  /** @type {any} */
  const rec = { cmd: k.cmd, run: run.id, requested, acknowledged, observed: null, effect: null };
  let next = run;
  if (k.cmd === 'cancel' || k.cmd === 'stop') {
    const boundary = Math.min(...run.execs.flatMap((/** @type {any} */ x) => x.ops).filter((/** @type {any} */ o) => o.end != null && o.end > acknowledged).map((/** @type {any} */ o) => o.end), run.ended ?? Infinity);
    if (!isFinite(boundary) || run.ended <= acknowledged) { rec.effect = 'already-ended'; }
    else { next = cutRun(D, run, boundary, k.cmd === 'cancel' ? 'CANCELED' : 'STOPPED'); rec.observed = boundary; rec.effect = k.cmd === 'cancel' ? 'canceled' : 'stopped'; }
  } else if (k.cmd === 'pause') { next = { ...run, pausedAt: acknowledged }; rec.observed = acknowledged + 60 * PER_MS; rec.effect = 'paused'; }
  else if (k.cmd === 'resume' && run.pausedAt != null) { next = shiftRun(D, run, run.pausedAt, S.now - run.pausedAt); rec.observed = S.now + 60 * PER_MS; rec.effect = 'resumed'; }
  else if (k.cmd === 'retry' || k.cmd === 'checkpoint') {
    const T = h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, source: run.id, mode: 'pinned', idem: null }));
    const S2 = submit(T, T.tabs.find((/** @type {any} */ x) => x.id === t.id), D, h, W);
    const made = S2.added[S2.added.length - 1]?.run;
    if (made) made.lineage = { [k.cmd === 'retry' ? 'retryOf' : 'fromCheckpoint']: run.id, ...(k.cursor ? { cursor: k.cursor } : {}) };
    return h.withTab(S2, t.id, (/** @type {any} */ x) => ({ ...x, controls: [...(x.controls ?? []), { ...rec, observed: S.now, effect: k.cmd === 'retry' ? 'new-attempt' : 'from-checkpoint', made: made?.id ?? null, checkpoint: k.cursor ?? null }] }));
  }
  const rows = next === run ? S.added[idx].rows : rowsOfRun(D, next, { audit: 9_500_000 + idx * 100, issue: 9_500_000 + idx * 100, lease: 9_500_000 + idx * 100 });
  const added = S.added.map((/** @type {any} */ a, /** @type {number} */ i) => (i === idx ? { ...a, run: next, rows } : a));
  return h.withTab({ ...S, added }, t.id, (/** @type {any} */ x) => ({ ...x, controls: [...(x.controls ?? []), rec] }));
}

/** A run ended at an instant with a code: what had happened by then kept, the rest never happens. @param {any} D @param {any} run @param {number} at @param {string} code */
function cutRun(D, run, at, code) {
  const execs = run.execs.map((/** @type {any} */ x) => ({ ...x, end: x.end <= at ? x.end : Number.MAX_SAFE_INTEGER, ops: x.ops.map((/** @type {any} */ o) => (o.start != null && o.start > at ? { ...o, start: null, end: null, result: 'skip' } : o.end != null && o.end > at ? { ...o, end: at, result: 'fail', canceled: true } : o)) }));
  execs[0] = { ...execs[0], end: at, outcome: { variant: code, classification: 'failure', disposition: 'canceled' } };
  const next = { ...run, execs, ended: at, completed: at + 180 * PER_MS, state: 'failed', failure: code, outcome: execs[0].outcome };
  next.attempts = run.attempts.map((/** @type {any} */ a) => ({ ...a, ended: at, state: 'failed', failure: code }));
  next.skeleton = skeletonOf(D, next);
  next.chunks = chunksOf(next, rngOf(hashOf(`${run.id}:cut`)));
  return next;
}
/** A run held from an instant and carried on later: everything after it moved by the time it was held. @param {any} D @param {any} run @param {number} from @param {number} by */
function shiftRun(D, run, from, by) {
  const mv = (/** @type {number | null} */ x) => (x != null && x > from ? x + by : x);
  const execs = run.execs.map((/** @type {any} */ x) => ({ ...x, start: mv(x.start), end: mv(x.end), ops: x.ops.map((/** @type {any} */ o) => ({ ...o, start: mv(o.start), end: mv(o.end) })) }));
  const next = { ...run, execs, ended: mv(run.ended), completed: mv(run.completed), pausedAt: null, paused: [...(run.paused ?? []), { from, ms: by / PER_MS }] };
  next.attempts = run.attempts.map((/** @type {any} */ a) => ({ ...a, ended: mv(a.ended) }));
  next.skeleton = skeletonOf(D, next);
  next.chunks = chunksOf(next, rngOf(hashOf(`${run.id}:shift:${from}`)));
  return next;
}

/** Replay a run against what it retained: each operation's captured response, or the dependency that's missing. No provider is contacted. @param {any} D @param {any} W @param {string} id @param {number} now */
export function replayOf(D, W, id, now) {
  const r = W.byId.get(id);
  if (!r) return null;
  const readable = new Set(r.chunks.filter((/** @type {any} */ c) => !c.missing && !c.broken && c.received <= now).flatMap((/** @type {any} */ c) => Array.from({ length: c.count }, (_, k) => c.first + k)));
  const steps = r.execs.flatMap((/** @type {any} */ x, /** @type {number} */ xi) => x.ops.filter((/** @type {any} */ o) => o.result !== 'skip').map((/** @type {any} */ o, /** @type {number} */ oi) => {
    const k = r.skeleton.findIndex((/** @type {any} */ e) => e.ex === xi && e.kind === 'observation' && x.ops[e.op]?.name === o.name);
    const held = k >= 0 && readable.has(k + 1);
    return { exec: x.cap, op: o.name, depth: x.depth, needs: o.contact || x.cap === 'http-exchange' && o.name === 'exchange' ? 'provider response' : o.child != null ? 'call' : 'step', held, cursor: k + 1 };
  }));
  const missing = steps.filter((s) => !s.held);
  return { id: `replay:${id.slice(0, 8)}:${(hashOf(`${id}:${now}`) >>> 0).toString(16)}`, of: id, at: now, steps, missing, contact: 'none', outcome: missing.length ? 'incomplete' : r.outcome?.variant ?? null };
}

/**
 * An experiment: cases (the source's input, or rows) crossed with variations and repeated, previewed as the exact requests, then submitted,
 * each admission tracked on its own. @param {any} S @param {any} t @param {any} k @param {any} D @param {any} h @param {any} W
 */
function experiment(S, t, k, D, h, W) {
  if (k.preview) return h.withTab(S, t.id, (/** @type {any} */ x) => ({ ...x, view: 'experiment', exp: expandOf(S, t, D, W) }));
  if (k.run) {
    const E = t.exp ?? expandOf(S, t, D, W);
    let S2 = S;
    const made = [];
    for (const req of E.requests.slice(0, k.only ?? E.requests.length)) {
      const T = h.withTab(S2, t.id, (/** @type {any} */ x) => ({ ...x, idem: null, mode: 'fork', lose: false }));
      const T2 = { ...T, form: { ...T.form, [`nr:${t.id}`]: JSON.stringify(req.input), [`nr:model:${t.id}`]: req.model ?? '' } };
      S2 = submit(T2, T2.tabs.find((/** @type {any} */ x) => x.id === t.id), D, h, W);
      S2 = { ...S2, now: S2.now + Math.round(PER_S * 60 / Math.max(1, E.concurrency)) };
      made.push(S2.added[S2.added.length - 1]?.run?.id ?? null);
    }
    return h.withTab(S2, t.id, (/** @type {any} */ x) => ({ ...x, exp: { ...E, made, ran: S.now } }));
  }
  return S;
}
/** The expanded population: every case × variation × repetition, as the exact requests. @param {any} S @param {any} t @param {any} D @param {any} W */
export function expandOf(S, t, D, W) {
  const sub = submitOf(S, t, D, W);
  const tickers = String(S.form[`nr:cases:${t.id}`] ?? sub.input?.ticker ?? '').split(/[\s,]+/).filter(Boolean);
  const models = String(S.form[`nr:vary:${t.id}`] ?? '').split(/[\s,]+/).filter(Boolean);
  const reps = Math.max(1, Number(S.form[`nr:reps:${t.id}`] ?? 1));
  const concurrency = Math.max(1, Number(S.form[`nr:conc:${t.id}`] ?? 2));
  const cases = tickers.length ? tickers.map((x) => ({ ...(sub.input ?? {}), ticker: x })) : [sub.input ?? {}];
  const vs = models.length ? models : [sub.pins.model];
  const requests = cases.flatMap((input) => vs.flatMap((model) => Array.from({ length: reps }, (_, r) => ({ input, model, rep: r + 1, body: { ...sub.body, input, ...(model ? { pins: { model } } : {}) } }))));
  return { cap: sub.cap, cases: cases.length, variations: vs.length, reps, concurrency, order: S.form[`nr:order:${t.id}`] || 'as listed', stop: S.form[`nr:stop:${t.id}`] || 'none', requests };
}
/** @param {any} D */
const me = (D) => D.fixture.principals.find((/** @type {any} */ p) => p.me).id;
