// @ts-check
import { classifyKept, classifyOutcome } from '../../lib/outcome.js';
import { resolveOutcome } from '../../lib/outcome-view.js';
import { validate } from '../../generated/validators/workbench-outcome-model.js';

/** @typedef {import('../../lib/outcome.js').ClassifiedOutcome} ClassifiedOutcome */
/** @typedef {import('../../lib/outcome.js').ParseBounds} ParseBounds */
/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/** @typedef {import('./retained-outcomes.js').RetainedOutcome} RetainedOutcome */
/**
 * A finished turn's answer as drawn (workbench/view v8 turn outcome, reply and structuredUnread): the answer, OV3's reply
 * drawn beside it when the answer is the turn's kept structured outcome, and unread when the turn kept one the store did
 * not give back (the reply is then the answer).
 * @typedef {{outcome?: OutcomeModel, reply?: OutcomeModel, unread?: true}} DrawnAnswer
 */
/** @typedef {{answer?: ClassifiedOutcome, reply?: ClassifiedOutcome, unread?: true}} AnswerSources */
/**
 * The kept structured outcome a turn references, when the store gives it back with the digest referenced (else null).
 * @typedef {(principalId: string, runId: string, digest: string) => Promise<RetainedOutcome | null>} RetainedOf
 */

/**
 * The bounds every surface classifies a turn's kept answer with: the outcome parse bounds (what the structured view draws)
 * and the reply's keep limit (policy/workbench outcomes and retained). A kept structured outcome is never refused by them:
 * past them its view is not drawn and its data stays whole (src/lib/outcome.js classifyKept).
 * @param {import('../../policy/workbench.js').WorkbenchPolicy} policy
 */
export const answerBounds = (policy) => ({ ...policy.outcomes, replyMaxChars: policy.retained.replyMaxChars });

/**
 * What a finished turn's kept output answers, classified through the shared classifier (src/lib/outcome.js; V1): its kept
 * structured outcome (workbench/retained-result output.structured, the run's workbench/retained-outcome document) whole,
 * with its reply classified beside it; else the reply; else a summary as prose. A reference the store did not give back
 * is unread, and the reply is the answer meanwhile. Undefined when it kept nothing to draw. The one choice every surface
 * makes: a conversation's page and history, a composition's OV3 panel and its proposals, and the views editor's samples.
 * @param {Record<string, any> | undefined} output the turn's result.output
 * @param {RetainedOutcome | null | undefined} kept the document output.structured references, as read (null: not given back)
 * @param {ParseBounds} bounds
 * @returns {AnswerSources | undefined}
 */
export function answerSources(output, kept, bounds) {
  if (!output) return undefined;
  /** @type {ClassifiedOutcome | undefined} */
  const reply = typeof output.reply === 'string'
    ? classifyOutcome(output.reply, bounds, { replyOmitted: output.replyOmitted })
    : typeof output.summary === 'string' ? { kind: 'prose', text: output.summary } : undefined;
  if (output.structured) {
    if (kept) return { answer: classifyKept(kept.json, bounds), ...(reply ? { reply } : {}) };
    return { ...(reply ? { answer: reply } : {}), unread: true };
  }
  return reply ? { answer: reply } : undefined;
}

/**
 * Resolve the outcomes the conversation will render. Each pass only asks for views actually encountered by
 * the resolver, including nested outcomes selected by a declared block. The run card still uses the retained
 * result, and no lookup uses an API session or can admit a run. A turn's kept structured outcome is read from the store
 * (retainedOf), never from the API.
 * @param {any[]} turns @param {string} principalId
 * @param {import('../../policy/workbench.js').WorkbenchPolicy} policy
 * @param {ReturnType<typeof import('./views.js').createOutcomeViews>['published']} published
 * @param {RetainedOf} retainedOf
 * @returns {Promise<Map<string, DrawnAnswer>>}
 */
export async function outcomesOf(turns, principalId, policy, published, retainedOf) {
  const bounds = answerBounds(policy);
  /** @type {Map<string, RetainedOutcome | null>} */
  const kept = new Map();
  await Promise.all(turns.map(async (turn) => {
    const ref = turn.result?.output?.structured;
    if (!ref || !turn.runId) return;
    try {
      kept.set(turn.turnId, await retainedOf(principalId, turn.runId, ref.digest));
    } catch {
      // The store did not answer just now: said on the turn (unread), never silent.
      kept.set(turn.turnId, null);
    }
  }));
  /** @type {Map<string, AnswerSources>} */
  const sources = new Map();
  for (const turn of turns) {
    const found = answerSources(turn.result?.output, kept.get(turn.turnId), bounds);
    if (found) sources.set(turn.turnId, found);
  }

  /** @type {Map<string, DrawnAnswer>} */
  const resolved = new Map();
  /** @type {Map<string, Awaited<ReturnType<typeof published>>>} */
  const views = new Map();
  /** @type {Set<string>} */
  const pending = new Set();
  const context = {
    bounds,
    principalId,
    /** @param {string} id */
    views(id) {
      if (!views.has(id)) pending.add(id);
      return views.get(id);
    },
  };

  for (let depth = 0; depth <= bounds.maxNestedDepth + 1; depth += 1) {
    for (const [id, { answer, reply, unread }] of sources) {
      resolved.set(id, {
        ...(answer ? { outcome: resolveOutcome(answer, context) } : {}),
        ...(reply && answer !== reply ? { reply: resolveOutcome(reply, context) } : {}),
        ...(unread ? { unread } : {}),
      });
    }
    if (pending.size === 0 || depth > bounds.maxNestedDepth) break;
    const ids = [...pending];
    pending.clear();
    await Promise.all(ids.map(async (id) => views.set(id, await published(id))));
  }

  for (const drawn of resolved.values()) {
    for (const model of [drawn.outcome, drawn.reply]) {
      if (model && !validate(model)) throw new Error('workbench outcome display violates its contract');
    }
  }
  return resolved;
}
