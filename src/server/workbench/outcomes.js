// @ts-check
import { classifyOutcome } from '../../lib/outcome.js';
import { resolveOutcome } from '../../lib/outcome-view.js';
import { validate } from '../../generated/validators/workbench-outcome-model.js';

/** @typedef {import('../../lib/outcome.js').ClassifiedOutcome} ClassifiedOutcome */
/** @typedef {import('../../lib/outcome.js').ParseBounds} ParseBounds */
/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/**
 * A finished turn's answer as drawn (workbench/view v8 turn outcome and reply): the answer, and OV3's reply drawn beside
 * it when the answer is the turn's kept structured outcome.
 * @typedef {{outcome: OutcomeModel, reply?: OutcomeModel}} DrawnAnswer
 */
/** @typedef {{answer: ClassifiedOutcome, reply?: ClassifiedOutcome}} AnswerSources */

/**
 * The bounds every surface classifies a turn's kept answer with: the outcome parse bounds, the reply's keep limit and the
 * structured outcome's (policy/workbench outcomes and retained), so a kept structured outcome is drawn by the rule it was
 * kept by (src/lib/outcome.js structuredFit).
 * @param {import('../../policy/workbench.js').WorkbenchPolicy} policy
 */
export const answerBounds = (policy) => ({ ...policy.outcomes, replyMaxChars: policy.retained.replyMaxChars, structuredMaxBytes: policy.retained.structuredMaxBytes });

/**
 * What a finished turn's kept output answers, classified through the shared classifier (src/lib/outcome.js; V1): its
 * kept structured outcome whole (workbench/retained-result output.structured), with its reply classified beside it; else
 * the reply; else a summary as prose. Undefined when it kept neither. The one choice every surface makes: a
 * conversation's page and history, a composition's OV3 panel and its proposals, and the views editor's samples.
 * @param {Record<string, any> | undefined} output the turn's result.output @param {ParseBounds} bounds
 * @returns {AnswerSources | undefined}
 */
export function answerSources(output, bounds) {
  if (!output) return undefined;
  /** @type {ClassifiedOutcome | undefined} */
  const reply = typeof output.reply === 'string'
    ? classifyOutcome(output.reply, bounds, { replyOmitted: output.replyOmitted })
    : typeof output.summary === 'string' ? { kind: 'prose', text: output.summary } : undefined;
  if (output.structured !== undefined) {
    const answer = classifyOutcome('', bounds, { structured: output.structured });
    // Kept by the rule it is drawn by, a kept document is always structured; prose here means the bounds were narrowed
    // since, and the reply is the answer as before.
    if (answer.kind !== 'prose') return { answer, ...(reply ? { reply } : {}) };
  }
  return reply ? { answer: reply } : undefined;
}

/**
 * Resolve the outcomes the conversation will render. Each pass only asks for views actually encountered by
 * the resolver, including nested outcomes selected by a declared block. The run card still uses the retained
 * result, and no lookup uses an API session or can admit a run.
 * @param {any[]} turns @param {string} principalId
 * @param {import('../../policy/workbench.js').WorkbenchPolicy} policy
 * @param {ReturnType<typeof import('./views.js').createOutcomeViews>['published']} published
 * @returns {Promise<Map<string, DrawnAnswer>>}
 */
export async function outcomesOf(turns, principalId, policy, published) {
  const bounds = answerBounds(policy);
  /** @type {Map<string, AnswerSources>} */
  const sources = new Map();
  for (const turn of turns) {
    const found = answerSources(turn.result?.output, bounds);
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
    for (const [id, { answer, reply }] of sources) {
      resolved.set(id, { outcome: resolveOutcome(answer, context), ...(reply ? { reply: resolveOutcome(reply, context) } : {}) });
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
