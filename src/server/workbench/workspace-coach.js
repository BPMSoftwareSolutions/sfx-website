// @ts-check
/**
 * The workspace coach's server: one person's conversation with a workspace's coach (src/lib/workspace/coach.js is its engine, policy/workspace-coach
 * its words, contracts/workbench/workspace-coach-* its stored documents). A question appends a turn and starts the ANSWER station: the model's JSON is
 * read and held to its contract and the dashboard's own rules by the agent loop, and what was found goes back to the same conversation until it holds.
 * Running the proposal evaluates it (deterministic, no run) and starts the EXPLAIN station, held to the result's numbers the same way. Every model call
 * is one admission of the estate's ask-model as the person, written before it is admitted, followed by the shared admit-poll-read (./estate-call.js),
 * kept by run identity and digest, and counted into the person's hourly admissions with their turns and compositions (W7). Viewing or polling reads
 * what is saved and admits nothing (W1); a person's session ending stops the worker before its next admission or read (X11). A result is never stored:
 * it is worked out again from a turn's scenario and proposal whenever it is drawn.
 *
 *   const coach = createWorkspaceCoach({ store, invocations, runs, policy, coaches, layer, validators, pollSeconds, now, logger, limits, admissionsInLastHour });
 *   await coach.ask(principal, token, workspace, { question, metric, scenario });   // -> { state: 'started' | 'empty' | 'too-long' | 'busy' | 'limit' | 'invalid' }
 *   await coach.run(principal, token, workspace, { turn });                         // -> { state: 'started', experiment } | { state: 'refused' | 'none' | ... }
 *   await coach.reset(principal, workspace);                                        // ends the person's conversation, keeping what it holds
 *   await coach.view(principal, workspace, scenario, { address, href, signIn });    // the panel's view data (contract workbench/workspace-view, coach)
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { setImmediate as yieldToLoop } from 'node:timers/promises';
import { canonicalDigest } from '../../lib/authoring.js';
import { resolvePointer } from '../../lib/projection.js';
import { SceneLoopError, sceneAgent } from '../../lib/learning-scene-agent.js';
import { STATS, createCoach, round } from '../../lib/workspace/coach.js';
import { ContentConflictError } from '../../store/content/documents.js';
import { fill } from '../text.js';
import { followCall } from './estate-call.js';
import { HOUR_MS, lengthOf, normalizeObjective } from './service.js';
import { documentId, principalKey, principalOf } from './store.js';

const sessions = /** @type {const} */ ('workspace-coach-sessions');
const calls = /** @type {const} */ ('workspace-coach-calls');

/**
 * How many admissions one person's coach conversations sent since a time (W7). Every admission writes its call first, each call keeps the time its
 * admission was sent, and a session not written since then holds none.
 * @param {import('../../store/content/documents.js').ContentStore} store @param {string} principalId @param {number} since
 */
export async function coachAdmissionsSince(store, principalId, since) {
  let count = 0;
  for (const { doc } of await store.list(sessions, { prefix: principalKey(principalId) + '.' })) {
    if (doc.principalId !== principalOf(principalId) || Date.parse(doc.updatedAt) <= since) continue;
    for (const { doc: call } of await store.list(calls, { prefix: doc.id + '.' })) {
      if (call.admittedAt && Date.parse(call.admittedAt) > since) count += 1;
    }
  }
  return count;
}

/** The values the workspace's stat tiles read, by name, in the order the page draws them: what the dashboard shows as its own values. @param {any} workspace @returns {string[]} */
function kpisOf(workspace) {
  /** @type {string[]} */
  const names = [];
  /** @param {any} node */
  const walk = (node) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    const read = node.block === 'stat' && typeof node.value === 'string' ? /^@derived\/([a-z][a-z0-9-]*)$/.exec(node.value) : null;
    if (read && !names.includes(read[1])) names.push(read[1]);
    Object.values(node).forEach(walk);
  };
  walk(workspace?.blocks);
  return names;
}

/**
 * @param {{store: import('../../store/content/documents.js').ContentStore, invocations: any, runs: any, policy: any, coaches: Record<string, any>,
 * layer: import('../../lib/workspace/bindings.js').Layer, validators: any, pollSeconds: number, now: () => number, logger: any,
 * limits: {admissionsPerHour: number}, admissionsInLastHour: (principalId: string) => Promise<number>}} deps
 *   policy: policy/workspace-coach; coaches: the coach declarations by the workspace each coaches; validators: what the engine holds an answer to
 *   (createCoach); limits: policy/workbench's (W7), shared with the turn path; admissionsInLastHour: turns, compositions and coach calls together.
 */
export function createWorkspaceCoach({ store, invocations, runs, policy, coaches, layer, validators, pollSeconds, now, logger, limits, admissionsInLastHour }) {
  const { model, stations, panel } = policy;
  const stamp = (/** @type {number} */ at = now()) => new Date(at).toISOString();
  const provider = { capabilityId: model.capabilityId, namespaceId: model.namespaceId, inputContract: model.inputContract };
  /** @type {Map<string, ReturnType<typeof createCoach>>} */
  const engines = new Map(Object.entries(coaches).map(([workspace, coach]) => [workspace, createCoach({ L: layer, workspace, coach, policy, validators })]));

  /** A word of the panel, its {placeholders} filled. @param {string} key @param {Record<string, string | number>} [values] */
  const word = (key, values = {}) => {
    if (typeof panel[key] !== 'string') throw new Error(`workspace-coach policy panel has no ${key}`);
    return fill(panel[key], values);
  };
  /** The workers holding each person's bearer, by principal: a session's end stops them before their next admission or read (X11). @type {Map<string, Set<{ended: boolean, sessionId: string}>>} */
  const workers = new Map();
  /** What a result drawn says, by session and turn: a result is a pure function of the turn's scenario and proposal, so it is worked out once and
   * kept only while the session shows it (each view keeps what it drew). @type {Map<string, Map<string, {result: any, view: any}>>} */
  const drawn = new Map();

  // ---------------------------------------------------------------- the conversation, saved

  /** @param {any} session */
  const callRows = async (session) => (await store.list(calls, { prefix: session.id + '.' }))
    .filter(({ doc }) => doc.principalId === session.principalId)
    .sort((a, b) => a.doc.sequence - b.doc.sequence);

  /** The station a turn that is not finished is at. @param {any} turn */
  const stationOf = (turn) => (turn.state === 'explaining' ? 'explain' : 'answer');
  const unfinished = new Set(['running', 'explaining']);
  /** A turn's timestamp is set when its station starts. Repairs and polls never move it. @param {any} turn */
  const deadline = (turn) => Date.parse(turn.updatedAt) + model.wait * 1000;

  /** Older workers could extend the expiry, omit it on Explain, or leave a running session with no active turn. @param {any} doc */
  function stranded(doc) {
    if (doc.state !== 'running') return false;
    const turn = doc.turns.find((/** @type {any} */ t) => unfinished.has(t.state));
    return !turn || now() >= Math.min(deadline(turn), doc.expiresAt ? Date.parse(doc.expiresAt) : Infinity);
  }

  /** The session's own state, from its turns: running while a turn is. @param {any} doc */
  function settled(doc) {
    const turn = doc.turns.find((/** @type {any} */ t) => unfinished.has(t.state));
    if (turn) { doc.state = 'running'; doc.expiresAt = stamp(deadline(turn)); }
    else { doc.state = 'idle'; delete doc.expiresAt; }
    return doc;
  }

  /** Settle the call at its last recorded state, including an admission confirmed as the deadline passed.
   * @param {{doc: any, etag: string} | null} row */
  async function expireCall(row) {
    while (row) {
      const { doc, etag } = row;
      if (doc.state !== 'admitting' && doc.state !== 'running') return doc.state;
      const next = doc.state === 'admitting' ? { ...doc, state: 'uncertain', reason: 'timeout' } : { ...doc, state: 'timeout' };
      try {
        await store.put(calls, doc.id, next, { ifMatch: etag });
        return next.state;
      } catch (err) {
        if (!(err instanceof ContentConflictError)) throw err;
        row = await store.get(calls, doc.id);
      }
    }
  }

  /**
   * Record a stranded session as the turn path records a stranded admission (W2): a call still admitting is uncertain with reason timeout, a call with a
   * run has timed out. The turn reports an unconfirmed admission separately from a station that exhausted its wait.
   * @param {{doc: any, etag: string}} row
   */
  async function settle(row) {
    const active = new Map(row.doc.turns.filter((/** @type {any} */ t) => unfinished.has(t.state)).map((/** @type {any} */ t) => [t.id, stationOf(t)]));
    const uncertain = new Set();
    for (const call of await callRows(row.doc)) {
      if (active.get(call.doc.turn) === call.doc.station && await expireCall(call) === 'uncertain') uncertain.add(call.doc.turn);
    }
    const doc = settled({ ...row.doc, updatedAt: stamp(), turns: row.doc.turns.map((/** @type {any} */ t) => unfinished.has(t.state)
      ? { ...t, state: 'stopped', updatedAt: stamp(), stop: { station: stationOf(t), state: uncertain.has(t.id) ? 'uncertain' : 'timeout', findings: [] } } : t) });
    try {
      return { doc, etag: (await store.put(sessions, doc.id, doc, { ifMatch: row.etag })).etag };
    } catch (err) {
      if (!(err instanceof ContentConflictError)) throw err;
      return /** @type {{doc: any, etag: string}} */ (await store.get(sessions, doc.id));
    }
  }

  /** The person's open conversation for a workspace, with a stranded one settled. @param {string} principal @param {string} workspace */
  async function current(principal, workspace) {
    const rows = (await store.list(sessions, { prefix: principalKey(principal) + '.' }))
      .filter(({ doc }) => doc.principalId === principalOf(principal) && doc.workspace === workspace && !doc.endedAt)
      .sort((a, b) => b.doc.createdAt.localeCompare(a.doc.createdAt));
    const [latest] = rows;
    return latest ? (stranded(latest.doc) ? settle(latest) : latest) : null;
  }

  /**
   * Change the saved session by what it holds now, and write it conditionally; a write that lost a race reads again and changes again.
   * @param {string} id @param {(doc: any) => any} change what to write, or a falsy value to write nothing
   * @returns {Promise<{doc: any, etag: string} | null>}
   */
  async function patch(id, change) {
    for (;;) {
      const row = await store.get(sessions, id);
      if (!row) return null;
      const next = change(structuredClone(row.doc));
      if (!next) return null;
      next.updatedAt = stamp();
      try { return { doc: next, etag: (await store.put(sessions, id, next, { ifMatch: row.etag })).etag }; } catch (err) { if (!(err instanceof ContentConflictError)) throw err; }
    }
  }

  /**
   * Change one turn while it is in one of the states a worker expects: a conversation that ended, or a turn that was settled meanwhile, is left as it is.
   * @param {string} sessionId @param {string} turnId @param {string[]} from @param {(turn: any) => any} change
   */
  const patchTurn = (sessionId, turnId, from, change) => patch(sessionId, (doc) => {
    const at = doc.turns.findIndex((/** @type {any} */ t) => t.id === turnId);
    if (at < 0 || doc.endedAt || !from.includes(doc.turns[at].state)) return null;
    if (doc.state === 'running' && !unfinished.has(doc.turns[at].state)) return null;
    doc.turns[at] = { ...change(doc.turns[at]), updatedAt: stamp() };
    return settled(doc);
  });

  // ---------------------------------------------------------------- one estate call, and one station

  /** @param {{ended: boolean, until: number, signal: AbortSignal}} worker @param {string} station */
  function checkWorker(worker, station) {
    if (worker.ended) throw new SceneLoopError(station, 'ended');
    if (worker.signal.aborted || now() >= worker.until) throw new SceneLoopError(station, 'timeout');
  }

  /**
   * What the model wrote, from the carrier the estate retains: the text whenever there is any (a disposition such as a failed format check still
   * carries what the model wrote, and the harness's own findings say what is wrong with it, back in the same conversation). A provider that is
   * unavailable, and a run that answered nothing, stop the station.
   * @param {unknown} output @param {string} requestId @param {string} station
   */
  function modelText(output, requestId, station) {
    const e = model.evidence;
    if (resolvePointer(output, e.carrierPointer) !== e.carrier || resolvePointer(output, e.requestPointer) !== requestId) throw new SceneLoopError(station, 'invalid');
    const disposition = resolvePointer(output, e.dispositionPointer);
    if (typeof disposition === 'string' && e.unavailable.includes(disposition)) throw new SceneLoopError(station, 'unavailable', [disposition]);
    const text = resolvePointer(output, e.textPointer) ?? resolvePointer(output, e.fallbackTextPointer);
    if (typeof text === 'string' && text.trim()) return text;
    if (disposition !== e.success) throw new SceneLoopError(station, 'failed', [String(disposition)]);
    const structured = resolvePointer(output, e.valuePointer);
    return structured === undefined ? '' : JSON.stringify(structured);
  }

  /**
   * One admission: the call is written first with its own idempotency key, admitted once, followed to its end, and kept by run and digest with the
   * model, the seconds and the tokens its carrier says. An ambiguous admission is terminal (W2).
   * @param {any} ctx @param {string} turnId @param {string} station @param {any} payload
   */
  async function invoke(ctx, turnId, station, payload) {
    checkWorker(ctx.worker, station);
    const body = ctx.provider.body(payload);
    if (!body) return { state: 'invalid-request' };
    if (await admissionsInLastHour(ctx.principalId) >= limits.admissionsPerHour) return { state: 'limit-admissions' };
    checkWorker(ctx.worker, station);
    const started = now();
    const n = ++ctx.sequence;
    const attempt = { id: `${ctx.sessionId}.${n}`, sessionId: ctx.sessionId, turn: turnId, principalId: ctx.principalId, sequence: n, station, capabilityId: model.capabilityId,
      requestDigest: canonicalDigest(body), requestId: payload.requestId, idempotencyKey: randomUUID(), admittedAt: stamp(), state: 'admitting', findings: [] };
    let version = (await store.put(calls, attempt.id, attempt, { ifMatch: null })).etag;
    const write = async () => { version = (await store.put(calls, attempt.id, attempt, { ifMatch: version })).etag; };
    /** @param {string} state @param {Record<string, any>} [refs] */
    const mark = async (state, refs = {}) => {
      Object.assign(attempt, { state }, refs);
      await write();
      return { state, ...refs };
    };
    const followed = await followCall({ runs, token: ctx.token, body, idempotencyKey: attempt.idempotencyKey, until: ctx.worker.until, signal: ctx.worker.signal, pollSeconds, now, ended: () => ctx.worker.ended, mark });
    ctx.last = { attempt, write };
    if (followed.state === 'output') {
      const e = model.evidence;
      const usage = /** @type {any} */ (resolvePointer(followed.output, e.usagePointer));
      const modelName = resolvePointer(followed.output, e.modelPointer);
      Object.assign(attempt, { seconds: round((now() - started) / 1000, 1),
        ...(typeof modelName === 'string' && modelName ? { model: modelName } : {}),
        ...(Number.isInteger(usage?.inputTokens) && Number.isInteger(usage?.outputTokens) ? { tokens: { in: usage.inputTokens, out: usage.outputTokens } } : {}) });
      await write();
    }
    return followed;
  }

  /**
   * Only a confirmed empty answer gets another attempt, within the original station deadline.
   * @param {any} ctx @param {string} turnId @param {string} station @param {any} payload @returns {Promise<{runId: string, text: string}>}
   */
  async function ask(ctx, turnId, station, payload) {
    for (let attempts = 1; ; attempts++) {
      const result = await invoke(ctx, turnId, station, payload);
      if (result.state !== 'uncertain' && result.state !== 'ended') checkWorker(ctx.worker, station);
      if (result.state === 'output') {
        const text = modelText(result.output, payload.requestId, station);
        if (text) return { runId: result.runId, text };
        if (attempts >= model.noAnswerAttempts) throw new SceneLoopError(station, 'no-answer');
        continue;
      }
      // A run the estate marked failed may still hold what the model wrote: it is read, and the findings go back to the model as for any answer.
      if (result.state === 'failed' && result.runId) {
        const output = await runs.readOutput({ runId: result.runId, token: ctx.token, signal: ctx.worker.signal });
        checkWorker(ctx.worker, station);
        const text = output.kind === 'output' ? modelText(output.output, payload.requestId, station) : '';
        if (text) return { runId: result.runId, text };
      }
      const { reason, status, code } = result;
      throw new SceneLoopError(station, result.state, [], { ...(reason ? { reason } : {}), ...(status ? { status } : {}), ...(code ? { code } : {}) });
    }
  }

  /**
   * One station: the model asked under its wire schema, its answer read and held by `validate`, and what was found sent back as a new run, until it holds
   * or the loop stops.
   * @param {{ctx: any, turnId: string, name: 'answer' | 'explain', user: string, wire: any, validate: (value: any) => string[]}} o
   */
  function station({ ctx, turnId, name, user, wire, validate }) {
    const st = stations[name];
    const request = { requestId: `${model.idPrefix}:${randomUUID()}`, modelRequest: {
      interaction: { messages: [{ role: 'system', content: st.system.join('\n') }, { role: 'user', content: user }] },
      responsePolicy: { format: model.format, maximumOutputTokens: st.maximumOutputTokens, schema: wire } } };
    return sceneAgent({
      station: name, request, validate,
      fits: (payload) => Boolean(ctx.provider.body(payload)),
      policy: { repair: st.mend, repeatedFindings: model.repeatedFindings, conversation: { maxBytes: model.maxBytes, earlier: policy.loop.earlier }, words: policy.loop },
      ask: (payload) => ask(ctx, turnId, name, payload),
      /** Findings about an answer belong to the call that answered, by its run. */
      observed: async ({ runId, findings }) => {
        const call = ctx.last;
        if (!findings.length || call?.attempt.runId !== runId) return;
        call.attempt.findings = [...new Set([...call.attempt.findings, ...findings])];
        await call.write();
      },
    })();
  }

  /**
   * A worker for one station of one turn, holding the person's bearer until it finishes. What stops it is recorded on the turn, in the state it stopped in.
   * @param {string} principal @param {string} token @param {any} session @param {string} turnId @param {'answer' | 'explain'} name
   * @param {any} bound @param {(ctx: any) => Promise<object>} work
   */
  function start(principal, token, session, turnId, name, bound, work) {
    const sessionId = session.id;
    const until = Date.parse(session.expiresAt);
    const worker = { ended: false, sessionId, until, signal: AbortSignal.timeout(Math.max(0, until - now())) };
    const key = principalKey(principal);
    const held = workers.get(key) ?? new Set();
    workers.set(key, held.add(worker));
    const from = name === 'answer' ? ['running'] : ['explaining'];
    void (async () => {
      try {
        await yieldToLoop();
        const sequence = (await store.list(calls, { prefix: sessionId + '.' })).length;
        checkWorker(worker, name);
        const update = await work({ worker, token, sessionId, principalId: principalOf(principal), provider: bound, sequence, last: null });
        await patchTurn(sessionId, turnId, from, (turn) => {
          checkWorker(worker, name);
          return { ...turn, ...update };
        });
      } catch (err) {
        // The worker and a simultaneous page refresh must settle the same recorded admission the same way.
        if (!worker.ended && now() >= until) {
          const row = await store.get(sessions, sessionId);
          if (row && stranded(row.doc)) await settle(row);
          return;
        }
        const known = err instanceof SceneLoopError;
        if (!known) logger.error('workspace coach stopped', { sessionId, turn: turnId, error: /** @type {Error} */ (err).message });
        await patchTurn(sessionId, turnId, from, (turn) => ({ ...turn, state: 'stopped',
          stop: { station: name, state: known ? /** @type {SceneLoopError} */ (err).state : 'failed', findings: known ? /** @type {SceneLoopError} */ (err).findings : [] } }));
      }
    })().catch(() => logger.error('workspace coach could not record completion', { sessionId, turn: turnId }))
      .finally(() => { held.delete(worker); if (!held.size) workers.delete(key); });
  }

  /** The providers a call is pinned to, or the state that says why not (the estate does not declare the capability, or could not be asked). @param {string} token */
  async function bind(token) {
    const result = await invocations.bindAll([provider], token);
    if (result.disposition !== 'bound') return { state: /** @type {'not-declared' | 'unavailable'} */ (result.disposition === 'not-declared' ? 'not-declared' : 'unavailable') };
    return { state: /** @type {'bound'} */ ('bound'), provider: result.providers[0] };
  }

  // ---------------------------------------------------------------- results and what the page draws

  /**
   * The result of a turn's proposal, worked out from its scenario and proposal, with what the panel draws of it. Kept while the session shows it.
   * @param {ReturnType<typeof createCoach>} engine @param {any} session @param {any} turn
   */
  function resultOf(engine, session, turn) {
    const kept = drawn.get(session.id)?.get(turn.id);
    if (kept) return kept;
    const result = engine.evaluate(turn.scenario, turn.answer.proposal, session.goal);
    const entry = { result, view: result.accepted ? resultView(engine, result, session) : { accepted: false, findings: result.findings } };
    const bySession = drawn.get(session.id) ?? new Map();
    drawn.set(session.id, bySession.set(turn.id, entry));
    return entry;
  }

  /** The name, label, value and unit of anything a proposal or an answer names, at one scenario's records. @param {any} rec */
  function namerOf(rec) {
    /** @type {Map<string, {label: string, value?: number | string, unit?: string}>} */
    const known = new Map();
    for (const c of rec.controls) {
      const value = c.kind === 'number' ? c.value : c.kind === 'switch' ? (c.value ? 'on' : 'off') : (c.options.find((/** @type {any} */ o) => o.id === c.value)?.label ?? c.value);
      known.set(c.name, { label: c.label, value, ...(c.unit ? { unit: c.unit } : {}) });
    }
    for (const d of Object.values(/** @type {Record<string, any>} */ (rec.decisions))) known.set(d.name, { label: d.label, value: d.pick });
    for (const f of Object.values(/** @type {Record<string, any>} */ (rec.facts))) if (!known.has(f.name)) known.set(f.name, { label: f.label, value: round(f.value, f.digits ?? 0), ...(f.unit ? { unit: f.unit } : {}) });
    for (const [name, s] of Object.entries(/** @type {Record<string, any>} */ (rec.signals))) {
      if (!s) continue;
      if (!known.has(name)) known.set(name, { label: s.label, ...(s.unit ? { unit: s.unit } : {}) });
      for (const stat of STATS) known.set(`${name}-${stat}`, { label: word('name.stat', { label: s.label, stat }), value: round(s[stat], s.digits ?? 0), ...(s.unit ? { unit: s.unit } : {}) });
    }
    return (/** @type {string} */ name) => ({ name, ...(known.get(name) ?? { label: name }) });
  }

  /**
   * What the dashboard's engine found, as the panel draws it: the goal, each criterion with the values it names, each expected effect, what moved most
   * (the goal, its parts, then the biggest movers), what each change did alone.
   * @param {ReturnType<typeof createCoach>} engine @param {any} result @param {any} session
   */
  function resultView(engine, result, session) {
    const after = namerOf(engine.records(result.experiment));
    const shown = policy.limits.movedShown;
    /** @type {Map<string, any>} */
    const byName = new Map(result.values.map((/** @type {any} */ v) => [v.name, v]));
    const coach = coaches[session.workspace];
    const parts = coach.goals[session.goal.name].parts;
    const first = [result.goal.name, ...parts].map((name) => byName.get(name === result.goal.name ? coach.goals[name].value : name)).filter(Boolean);
    const rest = result.values.filter((/** @type {any} */ v) => !first.includes(v)).sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0));
    return {
      accepted: true,
      findings: result.findings,
      goal: result.goal && { before: result.goal.before, after: result.goal.after, target: result.goal.target, reached: result.goal.reached },
      success: result.success.map((/** @type {any} */ s) => ({ holds: s.holds, words: s.words, met: s.met, ...(Object.keys(s.named).length ? { named: Object.entries(s.named).map(([name, value]) => ({ ...after(name), value })) } : {}) })),
      expected: result.expected.map((/** @type {any} */ e) => ({ name: e.name, label: after(e.name).label, direction: e.direction, before: e.before, after: e.after, held: e.held })),
      moved: [...first, ...rest].slice(0, shown).map((/** @type {any} */ v) => ({ name: v.name, label: v.label, ...(v.unit ? { unit: v.unit } : {}), before: v.before, after: v.after, delta: v.delta })),
      movedCount: { values: result.values.length, signals: result.signals.length },
      decisions: result.decisions.map((/** @type {any} */ d) => ({ label: d.label, before: d.before, after: d.after })),
      ...(result.attribution ? { attribution: result.attribution.map((/** @type {any} */ a) => ({ lever: a.lever, label: result.changes.find((/** @type {any} */ c) => c.lever === a.lever)?.label ?? a.lever,
        moved: Object.entries(a.moved).filter(([, delta]) => delta !== 0).sort(([, x], [, y]) => Math.abs(/** @type {number} */ (y)) - Math.abs(/** @type {number} */ (x))).slice(0, shown)
          .map(([name, delta]) => ({ name, delta })) })) } : {}),
    };
  }

  /** The earlier experiments the model is told of: each turn that was run, as the evaluator found it. @param {ReturnType<typeof createCoach>} engine @param {any} session @param {number} before */
  function historyOf(engine, session, before) {
    return session.turns.filter((/** @type {any} */ t) => t.n < before && t.answer?.proposal && (t.state === 'explaining' || t.state === 'explained' || t.explanation)).slice(-policy.limits.turnsShown)
      .flatMap((/** @type {any} */ t) => {
        const { result } = resultOf(engine, session, t);
        return result.accepted ? [{ changes: result.changes.map((/** @type {any} */ c) => ({ lever: c.lever, from: c.from, to: c.to })),
          goalBefore: result.goal.before, goalAfter: result.goal.after, verdict: t.explanation?.verdict ?? engine.verdictOf(result).verdict }] : [];
      });
  }

  // ---------------------------------------------------------------- the two stations' work

  /** @param {any} ctx @param {string} turnId */
  async function answering(ctx, turnId) {
    const row = /** @type {{doc: any}} */ (await store.get(sessions, ctx.sessionId));
    const turn = row.doc.turns.find((/** @type {any} */ t) => t.id === turnId);
    const engine = /** @type {ReturnType<typeof createCoach>} */ (engines.get(row.doc.workspace));
    const state = await engine.state(turn.scenario, row.doc.goal, historyOf(engine, row.doc, turn.n), turn.question, turn.metric);
    const { value } = await station({ ctx, turnId, name: 'answer', user: JSON.stringify(state), wire: engine.wire('answer'), validate: (answer) => engine.answerFindings(answer, state) });
    return { state: 'answered', answer: value };
  }

  /** @param {any} ctx @param {string} turnId */
  async function explaining(ctx, turnId) {
    const row = /** @type {{doc: any}} */ (await store.get(sessions, ctx.sessionId));
    const turn = row.doc.turns.find((/** @type {any} */ t) => t.id === turnId);
    const engine = /** @type {ReturnType<typeof createCoach>} */ (engines.get(row.doc.workspace));
    const { result } = resultOf(engine, row.doc, turn);
    const after = engine.records(result.experiment).facts;
    const formulas = Object.fromEntries(result.values.map((/** @type {any} */ v) => [v.name, after[v.name]?.formula]).filter(([, formula]) => formula));
    const { value } = await station({ ctx, turnId, name: 'explain', user: JSON.stringify({ proposal: turn.answer.proposal, result, formulas }), wire: engine.wire('explanation'),
      validate: (explanation) => engine.explanationFindings(explanation, result) });
    return { state: 'explained', explanation: value };
  }

  // ---------------------------------------------------------------- the page

  /** The goal the panel shows: its label and value now, its target, availability apart, and what it holds with each value. @param {any} coach @param {any} rec @param {{name: string, target: number}} goal */
  function goalView(coach, rec, goal) {
    const g = coach.goals[goal.name];
    const facts = /** @type {Record<string, any>} */ (rec.facts);
    const shown = (/** @type {string} */ name) => ({ label: facts[name].label, value: round(facts[name].value, facts[name].digits ?? 0), unit: facts[name].unit ?? '' });
    const withUnit = (/** @type {number | string} */ value, /** @type {string | undefined} */ unit) => (unit ? word('value.withUnit', { value, unit }) : String(value));
    const holds = rec.controls.filter((/** @type {any} */ c) => g.holds.includes(coach.roles.inputs[c.name])).map((/** @type {any} */ c) => ({
      label: c.label, role: coach.roles.inputs[c.name],
      value: c.kind === 'number' ? withUnit(c.value, c.unit) : c.kind === 'switch' ? (c.value ? 'on' : 'off') : (c.options.find((/** @type {any} */ o) => o.id === c.value)?.label ?? String(c.value)),
    }));
    return { label: facts[g.value].label, now: shown(g.value).value, target: goal.target, max: g.max, availability: shown(g.availability), holds };
  }

  /**
   * The panel's view data (contract workbench/workspace-view, coach), read from what is saved: it admits nothing.
   * @param {string | null} principal @param {string} workspace @param {string} scenario the page's own query string
   * @param {{address: string, href: (query: string) => string, signIn?: {href: string}, question?: string, metric?: string, notice?: string}} page
   *   address: the page's path, where the forms post; href: the page at a query, at the panel's anchor.
   */
  async function view(principal, workspace, scenario, page) {
    const coach = coaches[workspace];
    const engine = engines.get(workspace);
    if (!coach || !engine) return undefined;
    const row = principal ? await current(principal, workspace) : null;
    const session = row?.doc;
    const goalAsk = session?.goal ?? { name: Object.keys(coach.goals)[0], target: coach.goals[Object.keys(coach.goals)[0]].target };
    const rec = engine.records(scenario);
    const goal = goalView(coach, rec, goalAsk);
    const g = coach.goals[goalAsk.name];
    const facts = /** @type {Record<string, any>} */ (rec.facts);
    const fills = { metric: goal.label, value: goal.now, target: goalAsk.target,
      ...Object.fromEntries(Object.values(facts).map((f) => [f.name, round(f.value, f.digits ?? 0)])) };
    /** @param {string} template */
    const filled = (template) => template.replace(/\{([A-Za-z][A-Za-z0-9-]*)\}/g, (match, name) => (Object.hasOwn(fills, name) ? String(/** @type {any} */ (fills)[name]) : match));
    const labelOf = (/** @type {string} */ name) => facts[name]?.label ?? /** @type {any} */ (rec.signals)[name]?.label ?? name;
    const metrics = [...new Set([g.value, ...g.parts, ...kpisOf(/** @type {any} */ (layer.workspaces)[workspace])])].filter((name) => facts[name]).map((name) => ({ name, label: labelOf(name) }));

    const rows = session ? await callRows(session) : [];
    const used = rows.reduce((/** @type {any} */ sum, { doc }) => ({ seconds: sum.seconds + (doc.seconds ?? 0), tokensIn: sum.tokensIn + (doc.tokens?.in ?? 0), tokensOut: sum.tokensOut + (doc.tokens?.out ?? 0),
      timed: sum.timed || doc.seconds !== undefined, tokened: sum.tokened || doc.tokens !== undefined }), { seconds: 0, tokensIn: 0, tokensOut: 0, timed: false, tokened: false });
    const evidence = { runs: rows.length, ...(used.timed ? { seconds: round(used.seconds, 1) } : {}),
      ...(used.tokened ? { tokensIn: used.tokensIn, tokensOut: used.tokensOut } : {}) };

    const shownTurns = session ? session.turns.slice(-policy.limits.turnsShown) : [];
    /** @type {Map<string, ReturnType<typeof namerOf>>} */
    const namers = new Map();
    const namerAt = (/** @type {string} */ at) => namers.get(at) ?? (namers.set(at, namerOf(engine.records(at))), /** @type {any} */ (namers.get(at)));
    /** @type {Map<string, any[]>} */
    const levers = new Map();
    const leversAt = (/** @type {string} */ at) => levers.get(at) ?? (levers.set(at, engine.levers(at)), /** @type {any[]} */ (levers.get(at)));
    /** A lever's value as the person reads it: a candidate by its title, an option by its label. @param {string} at @param {any} lever @param {number | string} value */
    const readable = (at, lever, value) => lever?.candidates?.find((/** @type {any} */ c) => c.id === value)?.title
      ?? engine.records(at).controls.find((/** @type {any} */ c) => c.name === lever?.name)?.options?.find((/** @type {any} */ o) => o.id === value)?.label ?? value;

    const turns = shownTurns.map((/** @type {any} */ turn) => {
      const named = namerAt(turn.scenario);
      /** @type {any} */
      const out = { id: turn.id, n: turn.n, question: turn.question, ...(turn.metric ? { metric: named(turn.metric).label } : {}), state: turn.state,
        runs: rows.filter(({ doc }) => doc.turn === turn.id).map(({ doc }) => ({ station: doc.station, ...(doc.runId ? { run: doc.runId } : {}), state: doc.state, findings: doc.findings,
          ...(doc.model ? { model: doc.model } : {}), ...(doc.seconds !== undefined ? { seconds: doc.seconds } : {}),
          ...(doc.tokens ? { tokensIn: doc.tokens.in, tokensOut: doc.tokens.out } : {}) })) };
      if (turn.stop) out.stop = turn.stop;
      const { answer } = turn;
      if (answer) {
        out.answer = { notice: { text: answer.notice.text, refs: answer.notice.refs.map((/** @type {string} */ name) => {
          const { value, unit, ...rest } = named(name);
          return { ...rest, ...(value !== undefined ? { value } : {}), ...(unit ? { unit } : {}) };
        }) }, try: answer.try.text, watch: answer.watch.text };
        const p = answer.proposal;
        if (p) {
          const all = leversAt(turn.scenario);
          out.proposal = { hypothesis: p.hypothesis, evidence: p.evidence, expected: p.expected, success: p.success, ...(p.assumptions?.length ? { assumptions: p.assumptions } : {}),
            changes: p.changes.map((/** @type {any} */ c) => {
              const lever = all.find((l) => l.name === c.lever);
              return { lever: c.lever, label: lever?.label ?? c.lever, role: lever?.role ?? 'view', from: readable(turn.scenario, lever, lever?.pick ?? lever?.value ?? ''), to: readable(turn.scenario, lever, c.to) };
            }) };
          if (turn.state === 'answered') out.run = { action: page.address, turn: turn.id };
        }
      }
      if (turn.state === 'refused') out.result = { accepted: false, findings: turn.findings };
      else if (answer?.proposal && (turn.state === 'explaining' || turn.state === 'explained' || (turn.state === 'stopped' && turn.stop?.station === 'explain'))) {
        const { result, view: drawnResult } = resultOf(engine, session, turn);
        out.result = drawnResult;
        if (result.accepted) out.links = { experiment: page.href(result.experiment), baseline: page.href(turn.scenario) };
        if (turn.explanation && result.accepted) {
          const x = turn.explanation;
          const label = (/** @type {string} */ lever) => result.changes.find((/** @type {any} */ c) => c.lever === lever)?.label ?? lever;
          out.explanation = { verdict: x.verdict, lesson: x.lesson, next: x.next,
            moved: x.moved.map((/** @type {any} */ m) => ({ name: m.name, label: namerAt(result.experiment)(m.name).label, before: m.before, after: m.after, why: m.why,
              ...(m.drivers?.length ? { drivers: m.drivers.map(label) } : {}) })),
            unchanged: x.unchanged.map((/** @type {any} */ u) => ({ name: u.name, label: namerAt(result.experiment)(u.name).label, why: u.why })) };
        }
      }
      return out;
    });
    if (session) drawn.set(session.id, new Map([...(drawn.get(session.id) ?? new Map())].filter(([id]) => shownTurns.some((/** @type {any} */ t) => t.id === id))));

    const running = session?.state === 'running';
    const used_ = principal ? await admissionsInLastHour(principal) : 0;
    const state = !principal ? 'sign-in' : running ? 'running' : used_ >= limits.admissionsPerHour ? 'limit' : 'ready';
    /** @param {number} since */
    const next = async (since) => {
      const stamps = (await Promise.all((await store.list(sessions, { prefix: principalKey(/** @type {string} */ (principal)) + '.' })).map(async ({ doc }) => (await callRows(doc)).map(({ doc: c }) => Date.parse(c.admittedAt)))))
        .flat().filter((at) => at > since);
      const at = (stamps.length ? Math.min(...stamps) : now()) + HOUR_MS;
      return `${new Date(at).toISOString().slice(11, 16)} UTC`;
    };
    return {
      state, goal,
      starters: coach.starters.map((/** @type {any} */ s) => ({ id: s.id, label: filled(s.label), ask: filled(s.ask) })),
      metrics,
      ...(principal ? { form: { action: page.address, scenario, ...(page.question ? { question: page.question } : {}), ...(page.metric ? { metric: page.metric } : {}),
        ...(page.notice ? { notice: page.notice } : {}), maxChars: policy.limits.questionMaxChars } } : {}),
      turns, evidence,
      ...(session?.turns.length ? { newSession: { action: page.address } } : {}),
      ...(state === 'sign-in' && page.signIn ? { signIn: page.signIn } : {}),
      ...(state === 'limit' ? { limit: { count: used_, next: await next(now() - HOUR_MS) } } : {}),
    };
  }

  // ---------------------------------------------------------------- the person's posts

  /**
   * Whether this person may start a turn now, and the session it joins: one turn at a time, within the hourly admissions.
   * @param {string} principal @param {string} workspace
   */
  async function ready(principal, workspace) {
    const row = await current(principal, workspace);
    if (row?.doc.state === 'running') return { state: /** @type {const} */ ('busy'), row };
    if (await admissionsInLastHour(principal) >= limits.admissionsPerHour) return { state: /** @type {const} */ ('limit'), row };
    return { state: /** @type {const} */ ('ready'), row };
  }

  return {
    view,
    /** What a question the coach cannot take says, in the panel's words. @param {'empty' | 'too-long' | 'expired'} kind */
    notice: (kind) => (kind === 'empty' ? word('ask.empty') : kind === 'expired' ? word('ask.expired') : word('ask.tooLong', { max: policy.limits.questionMaxChars })),
    /** The person's session ended: their workers stop before the next admission or read (X11). @param {string} principalId */
    sessionEnded(principalId) {
      for (const worker of workers.get(principalKey(principalId)) ?? []) { worker.ended = true; drawn.delete(worker.sessionId); }
    },
    /**
     * A question: appends a turn to the person's conversation for this workspace (the first starts it, at the scenario of the page) and starts the answer
     * station. Nothing is admitted here.
     * @param {string} principal @param {string} token @param {string} workspace @param {{question: string, metric?: string, scenario: string}} fields
     */
    async ask(principal, token, workspace, fields) {
      const coach = coaches[workspace];
      if (!coach) return { state: /** @type {const} */ ('invalid') };
      const question = normalizeObjective(fields.question);
      if (!question) return { state: /** @type {const} */ ('empty'), notice: word('ask.empty') };
      if (lengthOf(question) > policy.limits.questionMaxChars) return { state: /** @type {const} */ ('too-long'), notice: word('ask.tooLong', { max: policy.limits.questionMaxChars }) };
      const gate = await ready(principal, workspace);
      if (gate.state === 'busy') return { state: gate.state, notice: word('ask.running') };
      if (gate.state === 'limit') return { state: gate.state };
      const engine = /** @type {ReturnType<typeof createCoach>} */ (engines.get(workspace));
      const rec = engine.records(fields.scenario);
      const metric = fields.metric && (/** @type {any} */ (rec.facts)[fields.metric] || /** @type {any} */ (rec.signals)[fields.metric]) ? fields.metric : undefined;
      const bound = await bind(token);
      const at = stamp();
      const goalName = Object.keys(coach.goals)[0];
      const turn = { id: 't' + randomBytes(5).toString('hex'), n: (gate.row?.doc.turns.length ?? 0) + 1, question, ...(metric ? { metric } : {}), scenario: fields.scenario,
        state: /** @type {string} */ (bound.state === 'bound' ? 'running' : 'stopped'), createdAt: at, updatedAt: at,
        ...(bound.state === 'bound' ? {} : { stop: { station: 'answer', state: bound.state, findings: [] } }) };
      const running = turn.state === 'running';
      const doc = settled(gate.row ? { ...gate.row.doc, turns: [...gate.row.doc.turns, turn], updatedAt: at } : {
        id: documentId(principal, 'c' + randomBytes(6).toString('hex')), principalId: principalOf(principal), workspace, baseline: fields.scenario,
        goal: { name: goalName, target: coach.goals[goalName].target }, createdAt: at, updatedAt: at, turns: [turn],
      });
      try {
        await store.put(sessions, doc.id, doc, { ifMatch: gate.row?.etag ?? null });
      } catch (err) {
        if (err instanceof ContentConflictError) return { state: /** @type {const} */ ('busy'), notice: word('ask.running') };
        throw err;
      }
      if (running) start(principal, token, doc, turn.id, 'answer', /** @type {any} */ (bound).provider, (ctx) => answering(ctx, turn.id));
      return { state: /** @type {const} */ ('started') };
    },
    /**
     * Run a proposal: evaluates it at the turn's scenario (no run), and starts the explain station. A proposal the dashboard's levers refuse is a refused
     * turn, with the findings in the coach's words.
     * @param {string} principal @param {string} token @param {string} workspace @param {{turn: string}} fields
     */
    async run(principal, token, workspace, fields) {
      const gate = await ready(principal, workspace);
      const session = gate.row?.doc;
      const turn = session?.turns.find((/** @type {any} */ t) => t.id === fields.turn);
      if (!session || !turn) return { state: /** @type {const} */ ('not-found') };
      if (turn.state !== 'answered' || !turn.answer?.proposal) return { state: /** @type {const} */ ('none'), notice: word('run.none'), scenario: turn.scenario };
      if (gate.state === 'busy') return { state: gate.state, notice: word('ask.running'), scenario: turn.scenario };
      const engine = /** @type {ReturnType<typeof createCoach>} */ (engines.get(workspace));
      const { result } = resultOf(engine, session, turn);
      if (!result.accepted) {
        await patchTurn(session.id, turn.id, ['answered'], (t) => ({ ...t, state: 'refused', findings: result.findings }));
        return { state: /** @type {const} */ ('refused'), scenario: turn.scenario };
      }
      if (gate.state === 'limit') return { state: gate.state, scenario: turn.scenario };
      const bound = await bind(token);
      const stopped = bound.state !== 'bound';
      const patched = await patchTurn(session.id, turn.id, ['answered'], (t) => ({ ...t, state: stopped ? 'stopped' : 'explaining',
        ...(stopped ? { stop: { station: 'explain', state: bound.state, findings: [] } } : {}) }));
      if (!patched) return { state: /** @type {const} */ ('busy'), notice: word('ask.running'), scenario: turn.scenario };
      if (!stopped) start(principal, token, patched.doc, turn.id, 'explain', /** @type {any} */ (bound).provider, (ctx) => explaining(ctx, turn.id));
      return { state: /** @type {const} */ ('started'), experiment: result.experiment };
    },
    /**
     * End the person's conversation for a workspace: its worker stops before its next admission, a turn still running is stopped, and what the
     * conversation holds is kept. The next question starts a new one.
     * @param {string} principal @param {string} workspace
     */
    async reset(principal, workspace) {
      const row = await current(principal, workspace);
      if (!row) return { state: /** @type {const} */ ('none') };
      const { baseline } = row.doc;
      for (const worker of workers.get(principalKey(principal)) ?? []) if (worker.sessionId === row.doc.id) worker.ended = true;
      drawn.delete(row.doc.id);
      await patch(row.doc.id, (doc) => {
        doc.turns = doc.turns.map((/** @type {any} */ t) => (unfinished.has(t.state) ? { ...t, state: 'stopped', updatedAt: stamp(), stop: { station: stationOf(t), state: 'ended', findings: [] } } : t));
        doc.endedAt = stamp();
        return settled(doc);
      });
      return { state: /** @type {const} */ ('ended'), baseline };
    },
  };
}
