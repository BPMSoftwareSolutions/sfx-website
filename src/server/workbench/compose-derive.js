// @ts-check
/**
 * Compose orchestrations in the Capability Composer: a complete retained run capture, or a composition derived from
 * one explicit call of a run (docs/compose-orchestration-plan.md 7.3, OD1, OD11, OD12), the way the estate composes
 * (its operations in order, each call claimed as what the run called), and the views of it. Generic: the run's evidence
 * names every capability and operation; the import read is policy data (policy/workbench compose.promotion.import),
 * resolved like any declared invocation (./invocations.js prepare); no capability selects code here.
 *
 *   compose-derive        root: keep the complete captured run through existing candidate revision/history storage,
 *                         and derive its segment from the call that produced the run's outcome: the root's own call
 *                         that reached the capability the run's output names (policy/workbench retained.producerPointer,
 *                         read with the person's own bearer; src/lib/composition-run-capture.js producerCall). A
 *                         pursuit's root is its router: its declaration is read only when the output names no
 *                         capability the root called (the run's work is then the root's own). Posted to a whole-run
 *                         composition that carries no declaration yet, the same read is proposed for it again.
 *                         call cursor: a new composition from the Orchestration tab's derive sheet, retained events read
 *                         with the person's own bearer, the call found by its cursor (src/lib/composition-derive.js
 *                         calleesOf: a nested invocation whose capability's graph the run kept), the declaration read of
 *                         that capability proposed as a turn of the composition's own conversation exactly as
 *                         compose-import proposes one (OD11, CD8: its OV3 panel draws the approval card), and the
 *                         derivation kept pending beside its import (workbench/composition v5)
 *   compose-derive-apply  once that read's turn completed: its answer (workbench/compose/imported-declaration) and the
 *                         run's events read again, every card the person's own reads resolve (CC3), and the candidate's
 *                         next revision carrying the source, those cards and the scenario (./compositions.js
 *                         applyDerivation); the pending derivation and import cleared in the same write
 *   viewOf                the composer's scenario (compose/orchestration-defs scenarioView), the operation the inspector
 *                         shows (?inspect=operation&op=) and the claims beside a run (?compare=<run>: that run's events
 *                         read with the person's own bearer, src/lib/orchestration-view.js comparisonView)
 *   reviewOf              the review's scenario: every operation and claim as it would be proposed
 *
 * Nothing here admits a run (CC1, W1): derivation proposes a declaration-read turn for approval;
 * viewing and comparing read only (X2). A read that failed, broke its contract or passed its bound is used for nothing
 * (H4). Log lines name compositions, runs, calls, turns and dispositions only (CC15).
 */
import { executionOf, runCalls } from '../../lib/run-calls.js';
import { calleesOf, deriveScenario } from '../../lib/composition-derive.js';
import { captureRun, producerCall } from '../../lib/composition-run-capture.js';
import { resolvePointer } from '../../lib/projection.js';
import { comparisonView, operationView, orchestrationView, scenarioView } from '../../lib/orchestration-view.js';
import { validate as validateImported } from '../../generated/validators/workbench-compose-imported-declaration.js';
import { principalOf } from './store.js';
import { proposeOwn } from './compose-ask.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('../../sfx-api/events.js').EventsRead} EventsRead */
/** @typedef {(req: {runId: string, token: string}) => Promise<EventsRead>} ReadEvents */

/** A prepare disposition as the notice the composer answers with (content/workbench notices). @param {string} d */
const noticeOf = (d) => (d === 'not-declared' ? 'not-declared' : d === 'too-large' ? 'too-large' : d === 'invalid-input' ? 'conflict' : 'unavailable');
/** A card resolution's refusal as its notice. @param {string} e */
const resolvedNotice = (e) => (e === 'unavailable' ? 'unavailable' : e);

/** The captured candidate's retained size, independent of authored cards. @param {import('../../lib/composition-run-capture.js').RunCapture} capture */
export const runCaptureSummary = (capture) => ({ runId: capture.source.runId, executions: capture.run.executions.length, calls: capture.run.calls.length, graphs: capture.graphs.length });

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   invocations: import('./invocations.js').Invocations,
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   readEvents: ReadEvents | null,
 *   conversation: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 * }} deps
 */
export function createComposeDerive(deps) {
  const { paths, compositions, invocations, readOutput, readEvents, conversation, policy, composeCopy, done, logger, now } = deps;
  const declared = policy.compose.promotion;
  const { callKinds, tree } = policy.compose;
  const iso = () => new Date(now()).toISOString();
  const fill = (/** @type {string} */ s, /** @type {Record<string, string | number>} */ v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

  /** The turn a reference names, as the person's conversation keeps it now, or null. @param {ComposeCtx} ctx @param {{conversationId: string, turnId: string}} ref */
  async function turnOf(ctx, ref) {
    const doc = await conversation(/** @type {string} */ (ctx.principal), ref.conversationId, ctx.token);
    return doc?.turns?.find((/** @type {any} */ t) => t.turnId === ref.turnId) ?? null;
  }

  /**
   * A run's calls from its retained events, read with the person's bearer: the calls, or why there are none to use
   * (needs-identity: the session ended; unavailable: the read failed, broke its contract or passed its bound; disabled:
   * SideFX sign-in is off).
   * @param {ComposeCtx} ctx @param {string} runId
   * @returns {Promise<{run: import('../../lib/run-calls.js').RunCalls, events: Record<string, unknown>[], digest: string} | {state: 'needs-identity'|'unavailable'|'disabled'|'none'}>}
   */
  async function callsOf(ctx, runId) {
    if (!readEvents) return { state: 'disabled' };
    if (!ctx.token) return { state: 'needs-identity' };
    const read = await readEvents({ runId, token: ctx.token });
    if (read.kind === 'ended') return { state: 'needs-identity' };
    if (read.kind !== 'events') return { state: read.kind === 'not-found' ? 'none' : 'unavailable' };
    if (!read.events.length) return { state: 'none' };
    return { run: runCalls(/** @type {any[]} */ (read.events)), events: read.events, digest: read.digest };
  }

  /**
   * compose-derive: from the Orchestration tab's derive sheet. A refusal goes back to the sheet with its notice.
   * @param {ComposeCtx} ctx
   */
  async function derive(ctx) {
    const { res, principal, token, route } = ctx;
    const input = /** @type {NonNullable<ComposeCtx['post']>} */ (ctx.post).input;
    // Posted to a composition: a whole-run composition proposing its declaration read again, answered on its own page.
    const own = 'id' in route ? route.id : undefined;
    const back = (/** @type {string} */ notice) => (own ? done(res, paths.composition(own), notice) : done(res, paths.networkRun(input.runId), notice, { tab: 'orchestration', derive: input.call }));
    if (ctx.post?.expired) return back('expired');
    if (!principal || !token) return back(ctx.run.reason === 'disabled' ? 'disabled' : 'needs-identity');
    const existing = own ? await compositions.get(principal, own) : null;
    if (own) {
      if (!existing) return deps.renderer.notFound(ctx.req, res, ctx.url);
      // Only the run it captured, whole, and only while it carries no declaration: nothing posted replaces either.
      const kept = existing.doc.candidate.runCapture;
      if (!kept || kept.source.runId !== input.runId || input.call !== 'root' || existing.doc.candidate.source) return back('conflict');
    }
    const read = await callsOf(ctx, input.runId);
    if (!('run' in read)) return back(read.state === 'none' ? 'not-derivable' : read.state);
    /** @type {import('../../lib/composition-run-capture.js').RunCapture | undefined} */
    let runCapture;
    let target;
    /** The call the scenario is derived from, when one is: the derivation is applied with its import (OD11). @type {number | undefined} */
    let call;
    if (input.call === 'root') {
      if (!existing) {
        const captured = captureRun(/** @type {any[]} */ (read.events), { runId: input.runId, eventsDigest: read.digest, readAt: iso(), readBy: principalOf(principal) });
        if ('error' in captured) return back('not-derivable');
        runCapture = captured.runCapture;
      }
      // What produced the run's outcome, as its own output names it: a run that answered none has no producer; a read
      // that failed is used for nothing (H4), so nothing is derived from a guess.
      const out = readOutput ? await readOutput({ runId: input.runId, token }) : { kind: 'unavailable' };
      if (out.kind === 'ended') return back('needs-identity');
      if (out.kind !== 'output' && out.kind !== 'not-found') return back('unavailable');
      const work = out.kind === 'output' ? producerCall(read.run, resolvePointer(out.output, policy.retained.producerPointer)) : undefined;
      target = (work && executionOf(read.run, work.cursor)) || read.run.root;
      // Its operations and claims come with it when the run kept them (calleesOf); otherwise its declaration alone.
      if (work && !('error' in calleesOf(read.run, work.cursor))) call = work.cursor;
    } else {
      // The selected call and its capability come from the run, never from the posted identity.
      const found = calleesOf(read.run, Number(input.call));
      if ('error' in found) return back('not-derivable');
      target = found.execution;
      call = Number(input.call);
    }
    const title = existing ? existing.doc.title : input.title.trim().slice(0, policy.compose.titleMaxChars);
    let id = own;
    if (!id) {
      const made = await compositions.create(principal, title);
      if (made.disposition !== 'composition-created') return back(made.disposition);
      id = made.compositionId;
    }
    if (runCapture) {
      const kept = await compositions.applyRunCapture(principal, id, 0, runCapture);
      if (kept.disposition !== 'ok') return done(res, paths.composition(id), 'conflict');
    }
    const namespaceId = target.namespaceId ?? declared.import.namespace;
    const prepared = await invocations.prepare({ capabilityId: declared.import.capability, namespaceId: declared.import.namespace, ...(declared.import.inputContract ? { inputContract: declared.import.inputContract } : {}), payload: { capabilityId: target.capabilityId, namespaceId } }, token);
    if (prepared.disposition !== 'prepared') return done(res, paths.composition(id), noticeOf(prepared.disposition));
    // In the composition's own conversation (CD8): its OV3 panel draws the read's approval card, and the approval answers
    // back here (./compose-ask.js proposeOwn).
    const proposed = await proposeOwn(deps, principal, { compositionId: id, title }, { objective: fill(composeCopy.promotion.importPending, { capability: target.capabilityId }), invocation: prepared.invocation });
    if (proposed.disposition !== 'proposed' || !('turnId' in proposed)) return done(res, paths.composition(id), proposed.disposition === 'busy' ? 'busy' : 'conflict');
    const requestedAt = iso();
    // The import first, the derivation beside it (workbench/composition v5: no derivation without its import). A read
    // proposed again replaces what was pending: its derivation is this one's, or none.
    await compositions.setReference(principal, id, 'import', { capabilityId: target.capabilityId, namespaceId, conversationId: proposed.conversationId, turnId: proposed.turnId, requestedAt });
    const kept = await compositions.setReference(principal, id, 'derivation', call === undefined ? null : { runId: input.runId, call, capabilityId: target.capabilityId, requestedAt });
    if (kept !== 'ok') return done(res, paths.composition(id), 'conflict');
    logger.info('workbench composition derivation proposed', { compositionId: id, runId: input.runId, ...(call === undefined ? {} : { call }), whole: input.call === 'root', conversationId: proposed.conversationId, turnId: proposed.turnId, disposition: 'act-proposed' });
    return done(res, paths.composition(id), 'act-proposed');
  }

  /**
   * compose-derive-apply: the pending derivation, once its declaration read completed.
   * @param {ComposeCtx} ctx @param {any} doc
   */
  async function apply(ctx, doc) {
    const { res, principal, token } = ctx;
    const id = doc.compositionId;
    const here = paths.composition(id);
    const at = Number(/** @type {NonNullable<ComposeCtx['post']>} */ (ctx.post).input.at);
    const ref = doc.derivation;
    const imp = doc.import;
    if (!ref || !imp) return done(res, here, 'unchanged');
    if (!principal || !token) return done(res, here, 'needs-identity');
    if (doc.candidate.revision !== at) return done(res, here, 'conflict');
    const turn = await turnOf(ctx, imp);
    if (!turn || turn.phase !== 'completed' || typeof turn.runId !== 'string' || !readOutput) return done(res, here, 'busy');
    const read = await readOutput({ runId: turn.runId, token });
    if (read.kind !== 'output') return done(res, here, 'unavailable');
    const answer = read.output;
    if (!validateImported(answer) || answer.capabilityId !== ref.capabilityId || answer.document.capabilityId !== ref.capabilityId) return done(res, here, 'not-in-catalog');
    // The run's evidence again (the derivation is what it shows now, never what the post or the pending reference says).
    const calls = await callsOf(ctx, ref.runId);
    if (!('run' in calls)) return done(res, here, calls.state === 'none' ? 'not-derivable' : calls.state);
    const found = calleesOf(calls.run, ref.call);
    if ('error' in found || found.execution.capabilityId !== ref.capabilityId) return done(res, here, 'not-derivable');
    // Every card from the person's own catalog and details reads (CC3): the source capability's first, then each called one.
    const wanted = [{ capabilityId: ref.capabilityId, namespaceId: imp.namespaceId }, ...found.callees.filter((c) => c.capabilityId !== ref.capabilityId).map((c) => ({ capabilityId: c.capabilityId, namespaceId: c.namespaceId ?? imp.namespaceId }))];
    /** @type {any[]} */
    const cards = [];
    for (const w of wanted) {
      const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: w.capabilityId, namespaceId: w.namespaceId, cardId: 'c0' });
      if ('error' in resolved) return done(res, here, resolvedNotice(resolved.error));
      const { id: _id, ...card } = resolved.card;
      cards.push(card);
    }
    const revision = cards[0].capability.revision;
    if (typeof revision !== 'string' || !/^[0-9]{1,18}$/.test(revision)) return done(res, here, 'unavailable');
    const readAt = iso();
    const readBy = principalOf(principal);
    const source = { capabilityId: ref.capabilityId, namespaceId: imp.namespaceId, capabilityRevision: revision, documentDigest: answer.documentDigest, document: answer.document, readRunId: turn.runId, readAt, readBy };
    const made = await compositions.applyDerivation(
      principal,
      id,
      at,
      { source, cards, scenarioOf: (cardOf) => deriveScenario(calls.run, { runId: ref.runId, call: ref.call, readAt, readBy }, cardOf, tree.operationsMax) },
      { conversationId: imp.conversationId, turnId: imp.turnId }
    );
    if (made.disposition !== 'ok') {
      const d = made.disposition;
      return done(res, here, d === 'not-found' ? 'not-derivable' : d === 'limit-cards' ? 'limit-cards' : ['no-graph', 'calls-differ', 'limit-operations'].includes(d) ? 'not-derivable' : 'conflict');
    }
    logger.info('workbench composition derived', { compositionId: id, runId: ref.runId, call: ref.call, revision: made.doc.candidate.revision, disposition: 'composition-derived' });
    return done(res, here, 'composition-derived');
  }

  return {
    /** The two derive posts. @param {ComposeCtx} ctx */
    async post(ctx) {
      const intent = /** @type {NonNullable<ComposeCtx['post']>} */ (ctx.post).intent;
      if (intent === 'compose-derive') return derive(ctx);
      const id = /** @type {{id: string}} */ (ctx.route).id;
      if (ctx.post?.expired) return done(ctx.res, paths.composition(id), 'expired');
      const row = ctx.principal ? await compositions.get(ctx.principal, id) : null;
      if (!row) return deps.renderer.notFound(ctx.req, ctx.res, ctx.url);
      return apply(ctx, row.doc);
    },

    /**
     * The composer's scenario, the operation inspected and the claims beside a run (compose-view v9 composer scenario,
     * operation, compare), and the selection they make. The comparison reads that run's events with the person's
     * bearer, and only when it is asked for; when it is the derivation run, its calls inside each claimed card are drawn.
     * @param {ComposeCtx} ctx @param {any} doc @param {Record<string, string>} query
     */
    async viewOf(ctx, doc, query) {
      const candidate = doc.candidate;
      /** A whole-run composition draws its captured run beside whatever it derived from it. @type {Record<string, any>} */
      const out = candidate.runCapture ? { runCapture: captureView(candidate.runCapture, query) } : {};
      if (!candidate.scenario) return out;
      const viewer = ctx.principal ? principalOf(ctx.principal) : undefined;
      if (query.compare) {
        const calls = await callsOf(ctx, query.compare);
        if ('run' in calls) {
          const promoted = doc.promotion?.target?.capabilityId;
          out.compare = comparisonView(candidate.scenario, calls.run, query.compare, [...(promoted ? [promoted] : []), candidate.scenario.derivedFrom.capabilityId]);
          if (query.compare === candidate.scenario.derivedFrom.runId) out.inside = insideOf(calls.run, candidate);
        } else out.compare = { runId: query.compare, state: calls.state };
      }
      out.scenario = scenarioView(candidate, { kinds: callKinds, metrics: tree, ...(viewer ? { viewer } : {}), ...(out.inside ? { inside: out.inside } : {}) });
      delete out.inside;
      const op = query.inspect === 'operation' && query.op ? operationView(candidate, query.op, callKinds) : undefined;
      if (op) out.operation = op;
      return out;
    },

    /** The review's scenario: every operation and claim as it would be proposed (no read). @param {ComposeCtx} ctx @param {any} doc */
    reviewOf(ctx, doc) {
      if (!doc.candidate.scenario) return undefined;
      return scenarioView(doc.candidate, { kinds: callKinds, metrics: tree, ...(ctx.principal ? { viewer: principalOf(ctx.principal) } : {}) });
    },

    /** The retained capture in review, without another estate read. @param {any} doc @param {Record<string, string>} query */
    captureReviewOf(doc, query) {
      return doc.candidate.runCapture ? captureView(doc.candidate.runCapture, query) : undefined;
    },
  };

  /** @param {any} capture @param {Record<string, string>} query */
  function captureView(capture, query) {
    return {
      capture,
      orchestration: {
        state: 'ok',
        ...orchestrationView(capture.run, { runId: capture.source.runId, kinds: callKinds, metrics: tree, callsMax: tree.callsMax, ...(query.open ? { open: query.open } : {}), ...(query.steps ? { steps: query.steps } : {}) }),
        ...(query.outline === '1' ? { outline: true } : {}),
      },
    };
  }
}

/**
 * Each claimed card's calls inside it, as the derivation run showed them: every call under the call that showed a claim
 * of that card, counted once (orchestration-defs scenarioView tree cards inside).
 * @param {import('../../lib/run-calls.js').RunCalls} run @param {any} candidate
 * @returns {Map<string, number>}
 */
function insideOf(run, candidate) {
  const byCursor = new Map(run.calls.map((c) => [c.cursor, c]));
  /** @type {Map<string, number>} */
  const inside = new Map();
  for (const op of candidate.scenario.operations) {
    if (!op.claim || inside.has(op.claim.card)) continue;
    let n = 0;
    const queue = [...(byCursor.get(op.claim.shownBy.call)?.children ?? [])];
    while (queue.length) {
      const c = byCursor.get(/** @type {number} */ (queue.shift()));
      if (!c) continue;
      n++;
      queue.push(...c.children);
    }
    inside.set(op.claim.card, n);
  }
  return inside;
}
