// @ts-check
/**
 * The Capability Composer's simulate, review and assembly pages (docs/capability-composer-plan.md 3.6, RP1, RP2, PM;
 * screens 16 to 20, 27 to 31). Three simulations, three controls, three evidence bases, each named on every frame it
 * draws (CC7): a walkthrough of the estate's projection (not published today, U32), a fixture test (not declared, U33,
 * A1) and an evidence replay of the viewer's own finished turn, from what it kept (CD13). Every page here is a GET: it
 * reads and admits nothing (CC7, X2). Review before admission shows each capability at its revision and each binding
 * with its finding; proposing for admission waits for its declared capability (U35, A1). Assemblies are not published
 * (U30).
 *
 * The replay reads the viewer's own conversations from the store and nothing from the API (CD13, W5): a step lights the
 * cards whose capability is the step's capability, by identity, never by comparing anything (CC4). Another person's turn
 * and an unknown one answer 404, as another person's composition does (CC12, W6).
 *
 * Every frame carries the canvas, the status strip and the outline as the composer page builds them (7.7: one renderer;
 * 6.7: on a phone the canvas gives way to the outline), drawn read only. A binding's fact is src/lib/composition.js
 * bindingFacts's, the one implementation every screen draws (3.4); review's records are drawn through their published
 * outcome views, as the inspector draws a kept check's records (./compose-records.js; CD12, W10).
 */
import { bindingFacts, usableCheck } from '../../lib/composition.js';
import { createComposeRecords } from './compose-records.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/** A turn whose run ended: its result is kept (workbench/conversation, W5). */
const FINISHED = new Set(['completed', 'failed']);

/** @param {any} turn */
const finished = (turn) => FINISHED.has(turn.phase) && turn.result !== undefined && typeof turn.runId === 'string';

/** When a finished turn's run ended, or, when the run gave no end, when its result was read. @param {any} turn */
const endOf = (turn) => turn.result.endedAt ?? turn.result.readAt;

/** The principal as stored documents name it (workbench/defs principalId: lower case). @param {string} p */
const principalOf = (p) => p.toLowerCase();

/**
 * @param {import('./compose-admin.js').ComposeDeps & {
 *   canvasOf: ReturnType<typeof import('./compose-canvas.js').createComposeCanvas>['canvasOf'],
 *   statusOf: ReturnType<typeof import('./compose-canvas.js').createComposeCanvas>['statusOf'],
 *   driftOf: ReturnType<typeof import('./compose-edits.js').createComposeEdits>['driftOf'],
 *   outlineOf: ReturnType<typeof import('./compose-edits.js').createComposeEdits>['outlineOf'],
 *   promotion: ReturnType<typeof import('./compose-promotion.js').createComposePromotion>,
 *   derive: ReturnType<typeof import('./compose-derive.js').createComposeDerive>,
 * }} deps
 *   canvasOf, statusOf, driftOf, outlineOf: the canvas's, the status strip's and the outline's data and each card's
 *   drift, built as the composer page builds them, so each has one renderer on every page (7.7).
 */
export function createComposeSimulate(deps) {
  const { compositions, service, policy, renderer, render, summaryOf, canvasOf, statusOf, driftOf, outlineOf, promotion, derive } = deps;
  /** The finished runs a replay lists (policy/workbench compose.replayRunsShown, CC15). */
  const runsShown = policy.compose.replayRunsShown;
  /** A kept check's records, each through its published outcome view or generically (./compose-records.js). */
  const { modelsOf } = createComposeRecords(deps);

  /** The viewer's composition the route names, or null. @param {ComposeCtx} ctx */
  const own = async (ctx) => (ctx.principal && 'id' in ctx.route ? (await compositions.get(ctx.principal, ctx.route.id))?.doc ?? null : null);

  /**
   * One finished turn's kept steps (workbench/journey evidence timing), each over the cards of this composition whose
   * capability is the step's (compose/simulate keptSteps).
   * @param {any} doc @param {any} turn
   * @returns {{state: 'none'|'unavailable'} | {state: 'ok', items: {order: number, cards: string[]}[], truncated?: true}}
   */
  function keptSteps(doc, turn) {
    const evidence = turn.evidence;
    if (!evidence) return { state: 'none' };
    if (!evidence.timing) return { state: 'unavailable' };
    if (!evidence.timing.steps.length) return { state: 'none' };
    const items = evidence.timing.steps.map((/** @type {any} */ s, /** @type {number} */ i) => {
      const cards = s.capability === undefined ? [] : doc.candidate.cards.filter((/** @type {any} */ c) => c.capability.capabilityId === s.capability);
      const name = cards.find((/** @type {any} */ c) => c.capability.name !== undefined)?.capability.name;
      return {
        order: i + 1,
        label: s.label,
        ...(s.capability !== undefined ? { capability: s.capability } : {}),
        ...(name !== undefined ? { name } : {}),
        startSeconds: s.startSeconds,
        seconds: s.seconds,
        cards: cards.map((/** @type {any} */ c) => c.id),
      };
    });
    return { state: 'ok', items, ...(evidence.truncated ? { truncated: true } : {}) };
  }

  /**
   * The chosen turn, replayed over this composition from what it kept (compose/simulate replayed).
   * @param {any} doc @param {any} conversation @param {any} turn @param {string | undefined} stepParam ?step=
   */
  function replayed(doc, conversation, turn, stepParam) {
    const steps = keptSteps(doc, turn);
    const items = steps.state === 'ok' ? steps.items : [];
    const step = stepParam === undefined ? NaN : Number(stepParam);
    const at = Number.isInteger(step) && step >= 1 && step <= items.length ? step : undefined;
    const upTo = at ?? Infinity;
    const named = new Set(items.filter((s) => s.order <= upTo).flatMap((s) => s.cards));
    const r = turn.result;
    return {
      conversationId: conversation.conversationId,
      turnId: turn.turnId,
      title: conversation.title,
      runId: turn.runId,
      runState: r.runState,
      readAt: r.readAt,
      ...(r.startedAt ? { startedAt: r.startedAt } : {}),
      ...(r.endedAt ? { endedAt: r.endedAt } : {}),
      ...(r.digest ? { digest: r.digest } : {}),
      ...(at !== undefined ? { at } : {}),
      steps,
      // In card order, so the canvas lights them as it draws them.
      lit: doc.candidate.cards.map((/** @type {any} */ c) => c.id).filter((/** @type {string} */ id) => named.has(id)),
      graph: { state: 'none' },
      ...(turn.evidence ? { evidence: turn.evidence } : {}),
    };
  }

  /** Newest first: by when the run ended (or its result was read), then by turn. @param {{turn: any}} a @param {{turn: any}} b */
  const newestFirst = (a, b) => (endOf(a.turn) < endOf(b.turn) ? 1 : endOf(a.turn) > endOf(b.turn) ? -1 : a.turn.turnId < b.turn.turnId ? 1 : -1);

  /**
   * The evidence replay (screen 20): the viewer's own finished turns that kept evidence, newest first, at most
   * compose.replayRunsShown of them, and the one the query names, which is always listed and marked chosen: in its place
   * by when it ended, even when it is older than those listed or kept no evidence. null when the query names a turn that
   * is not one of the viewer's own finished turns (CC12, W6).
   * @param {ComposeCtx} ctx @param {any} doc
   */
  async function replayOf(ctx, doc) {
    const principal = /** @type {string} */ (ctx.principal);
    const conversations = await service.list(principal);
    /** @type {{conversation: any, turn: any}[]} */
    const runs = [];
    for (const conversation of conversations) for (const turn of conversation.turns) if (finished(turn) && turn.evidence) runs.push({ conversation, turn });
    runs.sort(newestFirst);

    const { conversation: cid, turn: tid } = ctx.query;
    /** @type {{conversation: any, turn: any} | undefined} */
    let pick;
    if (cid !== undefined && tid !== undefined) {
      // Only the viewer's own conversations are listed (the store's key prefix comes from the session): another
      // person's turn and an unknown one are the same answer.
      const conversation = conversations.find((c) => c.conversationId === cid && c.principalId === principalOf(principal));
      const turn = conversation?.turns.find((/** @type {any} */ t) => t.turnId === tid);
      if (!conversation || !turn || !finished(turn)) return null;
      pick = { conversation, turn };
    }
    /** @param {{conversation: any, turn: any}} r */
    const isPick = (r) => !!pick && r.conversation.conversationId === pick.conversation.conversationId && r.turn.turnId === pick.turn.turnId;
    const first = runs.slice(0, runsShown);
    // The chosen run is listed wherever it falls: a choice the list does not show would leave the person not knowing
    // which run is replayed.
    const listed = pick && !first.some(isPick) ? [...first, pick].sort(newestFirst) : first;
    const unlisted = runs.length - listed.filter((r) => runs.some((x) => x.conversation.conversationId === r.conversation.conversationId && x.turn.turnId === r.turn.turnId)).length;
    return {
      runs: listed.length
        ? {
            state: 'ok',
            items: listed.map((r) => ({
              conversationId: r.conversation.conversationId,
              turnId: r.turn.turnId,
              title: r.conversation.title,
              runState: r.turn.result.runState,
              readAt: r.turn.result.readAt,
              ...(r.turn.result.endedAt ? { endedAt: r.turn.result.endedAt } : {}),
              steps: r.turn.evidence?.timing?.steps.length ?? 0,
              chosen: isPick(r),
            })),
            ...(unlisted > 0 ? { more: unlisted } : {}),
          }
        : { state: 'none' },
      ...(pick ? { chosen: replayed(doc, pick.conversation, pick.turn, ctx.query.step) } : {}),
    };
  }

  /**
   * Review before admission (screens 27 to 29; compose/simulate review): the check kept about the candidate, each
   * capability at its exact revision with its declaration now, and each binding with its finding for the candidate as it
   * stands (CC4, CC5), its fact as src/lib/composition.js bindingFacts says it and its records drawn through their
   * published outcome views (CD12, W10). A check for another digest is stale and its answer is never used as current; a
   * check whose answer names another candidate than the one it judged is never used at all (H4).
   * @param {string} principal @param {any} doc @param {Map<string, {state: string, digest?: string}>} drift
   */
  async function reviewOf(principal, doc, drift) {
    const cand = doc.candidate;
    const check = usableCheck(doc.check);
    const me = principalOf(principal);
    const current = !!check && check.candidateDigest === cand.digest;
    const facts = bindingFacts(cand, check);
    /** @type {Map<string, any>} */
    const judged = new Map((check?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));
    /** @type {Map<string, any>} */
    const cards = new Map(cand.cards.map((/** @type {any} */ c) => [c.id, c]));
    /** @param {{card: string, role: string, contractId: string}} e */
    const end = (e) => {
      // The service keeps every binding's ends on the candidate's cards (src/lib/composition.js integrityProblems); a
      // document that doesn't is drawn as it is, never guessed at.
      const cap = cards.get(e.card)?.capability;
      return { card: e.card, ...(cap ? { capabilityId: cap.capabilityId } : {}), ...(cap?.name !== undefined ? { name: cap.name } : {}), role: e.role, contractId: e.contractId };
    };
    /** Each binding with its fact, and the records the check kept about it when it judged it. */
    const bindings = [];
    for (const b of cand.bindings) {
      const fact = facts.get(b.id) ?? { state: 'not-published' };
      const k = judged.get(b.id);
      const records = (fact.state === 'checked' || fact.state === 'stale') && k?.findings ? { findings: await modelsOf(k.findings, principal) } : {};
      bindings.push({ id: b.id, from: end(b.from), to: end(b.to), ...fact, ...records });
    }
    return {
      check: check
        ? {
            state: 'ok',
            current,
            revision: check.candidateRevision,
            readAt: check.readAt,
            yours: principalOf(check.readBy) === me,
            ...(check.readByName !== undefined ? { readByName: check.readByName } : {}),
            answerDigest: check.answerDigest,
            ...(current ? { admissible: check.answer.admissible, findings: await modelsOf(check.answer.findings ?? [], principal) } : {}),
          }
        : { state: 'not-published' },
      cards: cand.cards.map((/** @type {any} */ c) => {
        const cap = c.capability;
        const d = drift.get(c.id) ?? { state: 'unreadable' };
        return {
          card: c.id,
          capabilityId: cap.capabilityId,
          namespaceId: cap.namespaceId,
          definitionDigest: cap.definitionDigest,
          ...(cap.revision !== undefined ? { revision: cap.revision } : {}),
          ...(cap.name !== undefined ? { name: cap.name } : {}),
          readAt: cap.readAt,
          yours: principalOf(cap.readBy) === me,
          declaration: { state: d.state, ...(d.state === 'newer' && d.digest ? { digest: d.digest } : {}) },
        };
      }),
      bindings,
      graph: { state: 'not-published' },
    };
  }

  return {
    /**
     * The admitted assemblies, as the estate declares them (screen 1's second list): not published (U30).
     * @param {ComposeCtx} ctx
     * @returns {Promise<Record<string, any>>}
     */
    async assembliesOf(ctx) {
      void ctx;
      return { state: 'not-published' };
    },

    /**
     * The simulate page (screens 16 to 20): the three side by side, or one simulation's frame (?kind=). A GET: nothing
     * here admits a run (CC7, X2). 404 for a composition, or a replayed turn, that is not the viewer's own (CC12).
     * @param {ComposeCtx} ctx
     */
    async simulatePage(ctx) {
      const { req, res, url, viewer, query } = ctx;
      const doc = await own(ctx);
      if (!doc) return renderer.notFound(req, res, url);
      const kind = query.kind;
      const replay = kind === 'replay' ? await replayOf(ctx, doc) : undefined;
      if (replay === null) return renderer.notFound(req, res, url);
      const drift = await driftOf(ctx, doc);
      const view = { drift, selection: {}, viewpoint: 'capabilities', altitude: 'assembly' };
      const simulate = {
        ...(kind ? { kind } : {}),
        walkthrough: { state: 'not-published' },
        fixtures: { state: 'not-declared' },
        ...(replay ? { replay } : {}),
        canvas: await canvasOf(ctx, doc, view),
        status: statusOf(ctx, doc),
        // The outline as the composer page builds it, drawn read only: on a phone it is the canvas's place (6.7).
        outline: await outlineOf(ctx, doc, view),
      };
      return render(req, res, url, viewer, 'compose-simulate', { ...ctx.base, run: ctx.run, composition: summaryOf(doc), simulate }, { title: doc.title });
    },

    /** Review before admission (screens 27 to 29). A GET: nothing is proposed or admitted here. @param {ComposeCtx} ctx */
    async reviewPage(ctx) {
      const { req, res, url, viewer } = ctx;
      const doc = await own(ctx);
      if (!doc) return renderer.notFound(req, res, url);
      // Proposing for admission (screens 28, 29): the promotion of an imported candidate (./compose-promotion.js).
      const source = promotion.sourceOf(doc);
      const review = { ...(await reviewOf(/** @type {string} */ (ctx.principal), doc, await driftOf(ctx, doc))), status: statusOf(ctx, doc), admission: await promotion.admissionOf(ctx, doc), ...(source ? { source } : {}) };
      // A derived composition's scenario as it would be proposed: every operation and claim (compose-view v9 review scenario).
      const scenario = derive.reviewOf(ctx, doc);
      const runCapture = derive.captureReviewOf(doc, ctx.query);
      // A declaration read still pending, with its phase: the review says what stands before the promotion and offers it.
      const pending = await promotion.importOf(ctx, doc);
      return render(req, res, url, viewer, 'compose-review', { ...ctx.base, run: ctx.run, composition: { ...summaryOf(doc), ...(pending ? { import: pending } : {}) }, review, ...(scenario ? { scenario } : {}), ...(runCapture ? { runCapture } : {}) }, { title: doc.title });
    },

    /** An admitted assembly (screens 30, 31): not published (U30). @param {ComposeCtx} ctx */
    async assemblyPage(ctx) {
      const asked = /** @type {{id: string}} */ (ctx.route).id;
      return render(ctx.req, ctx.res, ctx.url, ctx.viewer, 'compose-assembly', { ...ctx.base, run: ctx.run, assembly: { state: 'not-published', asked } });
    },
  };
}
