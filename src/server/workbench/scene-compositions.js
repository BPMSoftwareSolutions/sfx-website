// @ts-check
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { canonicalDigest } from '../../lib/authoring.js';
import { ContentConflictError } from '../../store/content/documents.js';
import { fill } from '../text.js';
import { documentId, principalKey, principalOf } from './store.js';

const records = /** @type {const} */ ('scene-compositions');
const calls = /** @type {const} */ ('scene-model-calls');

/**
 * How many admissions one person's compositions sent since a time (W7). Every admission writes its composition first, so only
 * compositions updated since then can hold one; each call keeps the time its admission was sent. A reused call admits nothing.
 * @param {import('../../store/content/documents.js').ContentStore} store @param {string} principalId @param {number} since
 */
export async function sceneAdmissionsSince(store, principalId, since) {
  let count = 0;
  for (const { doc } of await store.list(records, { prefix: principalKey(principalId) + '.' })) {
    if (doc.principalId !== principalOf(principalId) || Date.parse(doc.updatedAt) <= since) continue;
    for (const { doc: call } of await store.list(calls, { prefix: doc.id + '.' })) {
      if (call.admittedAt && Date.parse(call.admittedAt) > since) count += 1;
    }
  }
  return count;
}

/** The consumer retains the reviewed request, each estate call by reference, and a reference to the validated result. Only a
 * successful conditional approval write starts the conveyor. One approval covers the recipe's station calls, each admitted
 * once under its own idempotency key, within the person's hourly admissions (W2, W7; docs/workbench-plan.md).
 * @param {{store:import('../../store/content/documents.js').ContentStore, invocations:any, runs:any,
 * recipe:Function, compose:Function, vocabulary:Function, artifacts:any, pollSeconds:number,
 * now:()=>number, logger:any, copy:any, limits:{admissionsPerHour:number, conversationsPerPrincipal:number},
 * admissionsInLastHour:(principalId:string)=>Promise<number>}} deps */
export function createSceneCompositions({ store, invocations, runs, recipe, compose, vocabulary, artifacts, pollSeconds, now, logger, copy, limits, admissionsInLastHour }) {
  const stamp = () => new Date(now()).toISOString();
  /** The workers holding each person's bearer. A session's end stops them before their next admission or read, as it stops the
   * turn path's followers: the bearer is held no longer than the session (X11). @type {Map<string, Set<{ended: boolean}>>} */
  const workers = new Map();
  /** A running composition whose stored expiry has passed: its worker stopped without recording a result. @param {any} doc */
  const stranded = (doc) => doc.state === 'running' && Date.parse(doc.expiresAt) < now();

  /** @param {any} doc */
  const callRows = async (doc) => (await store.list(calls, { prefix: doc.id + '.' }))
    .filter(({ doc: d }) => d.principalId === doc.principalId && d.compositionId === doc.compositionId)
    .sort((a, b) => a.doc.sequence - b.doc.sequence);

  /**
   * Record a stranded composition as the turn path records a stranded admission (W2): a call still admitting is uncertain with
   * reason timeout, a call with a run has timed out, and the composition is uncertain. A worker still writing loses the race.
   * @param {{doc:any, etag:string}} row
   */
  async function settle(row) {
    for (const { doc: call, etag } of await callRows(row.doc)) {
      if (call.state !== 'admitting' && call.state !== 'running') continue;
      const settled = call.state === 'admitting' ? { ...call, state: 'uncertain', reason: 'timeout' } : { ...call, state: 'timeout' };
      try { await store.put(calls, call.id, settled, { ifMatch: etag }); } catch (err) { if (!(err instanceof ContentConflictError)) throw err; }
    }
    const doc = { ...row.doc, state: 'uncertain', detail: copy.interrupted, updatedAt: stamp() };
    try {
      return { doc, etag: (await store.put(records, doc.id, doc, { ifMatch: row.etag })).etag };
    } catch (err) {
      if (!(err instanceof ContentConflictError)) throw err;
      return /** @type {{doc:any, etag:string}} */ (await store.get(records, doc.id));
    }
  }

  /** @param {string} principal @param {string} id */
  const read = async (principal, id) => {
    const row = await store.get(records, documentId(principal, id));
    if (row?.doc.principalId !== principalOf(principal)) return null;
    return stranded(row.doc) ? settle(row) : row;
  };

  /** @param {string} principal */
  async function list(principal) {
    const rows = (await store.list(records, { prefix: principalKey(principal) + '.' })).filter(r => r.doc.principalId === principalOf(principal));
    const settled = await Promise.all(rows.map(r => stranded(r.doc) ? settle(r) : r));
    return settled.map(r => r.doc).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** @param {string} token */
  async function bindings(token) {
    const plan = recipe();
    const result = await invocations.bindAll(plan.providers, token);
    if (result.disposition !== 'bound') return { state: result.disposition === 'not-declared' ? 'not-declared' : 'unavailable' };
    return { state: 'bound', plan, providers: result.providers };
  }

  /**
   * The calls of an earlier composition a successor can replay: its recorded calls in order, up to the first that neither answered
   * nor timed out with a run. A successor reuses them only when it asks the same thing: the same description, recipe and vocabulary.
   * @param {any} parent @param {any} doc
   */
  async function reusable(parent, doc) {
    if (!parent || parent.description !== doc.description || parent.recipeDigest !== doc.recipeDigest || parent.vocabularyDigest !== doc.vocabularyDigest) return [];
    const recorded = (await callRows(parent)).map(r => r.doc);
    const end = recorded.findIndex(c => c.state !== 'output' && !(c.state === 'timeout' && c.runId));
    return end < 0 ? recorded : recorded.slice(0, end);
  }

  /** Words for why a composition stopped, from the stopping station's answer. @param {any} problem */
  const stopDetail = ({ station, state, answer = {} }) => fill(copy.stops[state] ?? copy.stops.failed, {
    station: copy.stations[station] ?? station,
    reason: answer.reason ? copy.reasons[answer.reason] : '',
    status: answer.status ?? '', code: answer.code ?? '',
  });

  /** @param {any} doc @param {string} etag @param {any[]} providers @param {any} vocab @param {string} token @param {any[]} replay
   * @param {{ended: boolean}} worker */
  async function execute(doc, etag, providers, vocab, token, replay, worker) {
    let sequence = 0;
    /** The latest call that answered, which the findings about its answer belong to. @type {{attempt:any, version:string} | null} */
    let lastCall = null;
    const queue = [...replay];
    /** @param {any} request */
    function bodyOf({ capabilityId, namespaceId, inputContract, payload }) {
      const provider = providers.find(({ pin }) => pin.capabilityId === capabilityId && pin.namespaceId === namespaceId && pin.inputContract === inputContract);
      return provider?.body(payload);
    }
    /** @param {any} change */
    const update = async (change) => {
      Object.assign(doc, change, { updatedAt: stamp() });
      etag = (await store.put(records, doc.id, doc, { ifMatch: etag })).etag;
    };
    /** @param {any} attempt @param {string | null} version */
    const write = async (attempt, version) => (await store.put(calls, attempt.id, attempt, { ifMatch: version })).etag;

    /** The earlier composition's next call, when it is this station's and its outcome can be read back by identity and digest.
     * The first that cannot ends the replay: from there every call is admitted. @param {any} request */
    async function reuse(request) {
      const prior = queue.shift();
      const asks = typeof request.payload?.requestId === 'string';
      if (prior && prior.station === request.station && prior.capabilityId === request.capabilityId) {
        if (prior.state === 'timeout') return { prior, result: { state: 'timeout', runId: prior.runId } };
        if (!asks || prior.requestId) {
          const output = await runs.readOutput({ runId: prior.runId, token });
          if (output.kind === 'output' && output.digest === prior.digest) {
            return { prior, result: { state: 'output', runId: prior.runId, digest: prior.digest, output: output.output, ...(prior.requestId ? { requestId: prior.requestId } : {}) } };
          }
        }
      }
      queue.length = 0;
      return null;
    }

    /** Each dispatch has its own prewritten idempotency key. An ambiguous admission is terminal (W2).
     * Only an identified, still-running run can exhaust its wait and be retried by the recipe.
     * @param {any} request */
    async function invoke(request) {
      const { station, capabilityId, waitSeconds } = request;
      if (worker.ended) return { state: 'ended' };
      const body = bodyOf(request);
      if (!body) return { state: 'invalid-request' };
      const base = { compositionId: doc.compositionId, principalId: doc.principalId, station, capabilityId, requestDigest: canonicalDigest(body) };
      const reused = queue.length ? await reuse(request) : null;
      if (reused) {
        const n = ++sequence;
        const { prior, result } = reused;
        const attempt = { id: doc.id + '.' + n, ...base, sequence: n, reusedFrom: prior.id, state: result.state, runId: result.runId,
          ...('digest' in result ? { digest: result.digest } : {}), ...('requestId' in result ? { requestId: result.requestId } : {}) };
        const version = await write(attempt, null);
        if (result.state === 'output') lastCall = { attempt, version };
        return result;
      }
      if (await admissionsInLastHour(doc.principalId) >= limits.admissionsPerHour) return { state: 'limit-admissions' };
      const until = now() + waitSeconds * 1000;
      // The stored expiry covers this call's wait and the local work after it; past it the composition is recorded stranded.
      await update({ expiresAt: new Date(until + (waitSeconds + pollSeconds) * 1000).toISOString() });
      const n = ++sequence;
      const attempt = { id: doc.id + '.' + n, ...base, sequence: n, state: 'admitting', idempotencyKey: randomUUID(), admittedAt: stamp(),
        ...(typeof request.payload?.requestId === 'string' ? { requestId: request.payload.requestId } : {}) };
      let version = await write(attempt, null);
      /** @param {string} state @param {Record<string, any>} [refs] */
      async function mark(state, refs = {}) {
        Object.assign(attempt, { state }, refs);
        version = await write(attempt, version);
        return { state, ...refs };
      }
      const admitted = await runs.admitDeclared({ body, token, idempotencyKey: attempt.idempotencyKey });
      if (admitted.kind === 'uncertain') return mark('uncertain', { reason: admitted.reason });
      if (admitted.kind === 'refused') {
        await mark('refused', { refusal: { status: admitted.status, code: admitted.code } });
        return { state: 'refused', status: admitted.status, code: admitted.code };
      }
      if (admitted.kind === 'ended') return mark('ended');
      if (admitted.kind !== 'admitted') return mark('invalid-request');
      const { runId } = admitted;
      await mark('running', { runId });
      while (now() < until) {
        if (worker.ended) return mark('ended', { runId });
        const read = await runs.read({ runId, token });
        if (read.kind === 'ended') return mark('ended', { runId });
        if (read.kind === 'run' && read.run?.state === 'failed') return mark('failed', { runId, digest: read.digest });
        if (read.kind === 'run' && read.run?.state === 'completed') {
          const output = await runs.readOutput({ runId, token });
          if (output.kind === 'ended') return mark('ended', { runId });
          if (output.kind !== 'output') return mark('unavailable', { runId });
          const ref = await mark('output', { runId, digest: output.digest });
          lastCall = { attempt, version };
          return { ...ref, output: output.output };
        }
        if (read.kind === 'unavailable' || read.kind === 'not-found') return mark('unavailable', { runId });
        await delay(Math.min(pollSeconds * 1000, Math.max(0, until - now())));
      }
      return mark('timeout', { runId });
    }
    try {
      const result = await compose({ id: doc.compositionId, description: doc.description, worldVocabulary: vocab, invoke,
        fits: (/** @type {any} */ request) => Boolean(bodyOf(request)),
        /** Findings about a model's answer belong to the call that answered, by its run; what the landing or a stop found
         * belongs to the composition. The raw model answer stays in the estate. */
        observe: async (/** @type {any} */ receipt) => {
          if (!receipt.findings?.length) return;
          if (!receipt.runId) return update({ findings: receipt.findings });
          if (lastCall?.attempt.runId !== receipt.runId) return;
          const { attempt } = lastCall;
          attempt.findings = [...new Set([...(attempt.findings ?? []), ...receipt.findings])];
          lastCall.version = await write(attempt, lastCall.version);
        },
      });
      const reference = await artifacts.retain(doc.principalId, { grammar: result.grammar, artifact: result.artifact, compositionId: doc.compositionId });
      // What an earlier landing round found no longer holds once the scene lands.
      delete doc.findings;
      await update({ state: 'landed', reference });
    } catch (err) {
      const problem = /** @type {any} */ (err);
      const state = ['uncertain', 'invalid', 'not-declared', 'unavailable', 'limit-admissions'].includes(problem.state) ? problem.state : 'failed';
      if (!problem.station) logger.error('scene composition stopped', { compositionId: doc.compositionId, error: problem.message });
      await update({ state, detail: problem.station ? stopDetail(problem) : copy.states.unavailable.message,
        ...(problem.findings?.length ? { findings: problem.findings } : {}) });
    }
  }
  return {
    read,
    list,
    /** The person's session ended: their workers stop before the next admission or read (X11). @param {string} principalId */
    sessionEnded(principalId) {
      for (const worker of workers.get(principalOf(principalId)) ?? []) worker.ended = true;
    },
    /** @param {any} doc */
    async calls(doc) {
      return (await callRows(doc)).map(r => r.doc);
    },
    /** @param {string} principal @param {string} token @param {string} description @param {string} [parent] */
    async propose(principal, token, description, parent) {
      if ((await list(principal)).length >= limits.conversationsPerPrincipal) return { state: 'limit-compositions' };
      const vocab = vocabulary();
      if (!vocab) return { state: 'invalid' };
      const bound = await bindings(token);
      if (bound.state !== 'bound') return { state: bound.state };
      const compositionId = 'c' + randomBytes(6).toString('hex');
      const doc = { id: documentId(principal, compositionId), principalId: principalOf(principal), compositionId,
        turn: 't' + randomBytes(5).toString('hex'), description, state: 'ready',
        providers: bound.providers.map(p => p.pin), recipeDigest: bound.plan.digest, vocabularyDigest: vocab.revision,
        createdAt: stamp(), updatedAt: stamp(), ...(parent ? { parent } : {}) };
      const earlier = parent ? (await read(principal, parent))?.doc : null;
      const finished = (await reusable(earlier, doc)).filter(c => c.state === 'output').length;
      if (finished) Object.assign(doc, { reuses: { compositionId: earlier.compositionId, calls: finished } });
      await store.put(records, doc.id, doc, { ifMatch: null });
      return { state: 'ready', doc };
    },
    /** @param {{doc:any,etag:string}} row @param {string} principal @param {string} token */
    async approve(row, principal, token) {
      const { doc } = row;
      if (doc.state !== 'ready') return doc.state;
      // One composition runs for a person at a time.
      if ((await list(principal)).some(d => d.state === 'running' && d.id !== doc.id)) return 'busy';
      if (await admissionsInLastHour(doc.principalId) >= limits.admissionsPerHour) return 'limit-admissions';
      const bound = await bindings(token);
      if (bound.state !== 'bound') return bound.state;
      const vocab = vocabulary();
      if (!vocab || doc.recipeDigest !== bound.plan.digest || canonicalDigest(bound.providers.map(p => p.pin)) !== canonicalDigest(doc.providers) || vocab.revision !== doc.vocabularyDigest) return 'changed';
      const earlier = doc.reuses ? (await read(principal, doc.reuses.compositionId))?.doc : null;
      const replay = await reusable(earlier, doc);
      const approved = { ...doc, state: 'running', approvedAt: stamp(), updatedAt: stamp(),
        expiresAt: new Date(now() + bound.plan.waitSeconds * 1000).toISOString() };
      try {
        const { etag } = await store.put(records, doc.id, approved, { ifMatch: row.etag });
        const worker = { ended: false };
        const held = workers.get(doc.principalId) ?? new Set();
        workers.set(doc.principalId, held.add(worker));
        void execute(approved, etag, bound.providers, vocab, token, replay, worker)
          .catch(() => logger.error('scene composition could not record completion', { compositionId: doc.compositionId }))
          .finally(() => { held.delete(worker); if (!held.size) workers.delete(doc.principalId); });
        return 'running';
      } catch (err) {
        if (err instanceof ContentConflictError) return 'busy';
        throw err;
      }
    },
  };
}
