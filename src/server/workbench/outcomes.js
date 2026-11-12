// @ts-check
import { classifyOutcome } from '../../lib/outcome.js';
import { resolveOutcome } from '../../lib/outcome-view.js';
import { validate } from '../../generated/validators/workbench-outcome-model.js';

/**
 * Resolve the outcomes the conversation will render. Each pass only asks for views actually encountered by
 * the resolver, including nested outcomes selected by a declared block. The run card still uses the retained
 * result, and no lookup uses an API session or can admit a run.
 * @param {any[]} turns @param {string} principalId
 * @param {import('../../policy/workbench.js').WorkbenchPolicy} policy
 * @param {ReturnType<typeof import('./views.js').createOutcomeViews>['published']} published
 */
export async function outcomesOf(turns, principalId, policy, published) {
  const bounds = { ...policy.outcomes, replyMaxChars: policy.retained.replyMaxChars };
  /** @type {Map<string, import('../../lib/outcome.js').ClassifiedOutcome>} */
  const replies = new Map();
  for (const turn of turns) {
    const output = turn.result?.output;
    if (typeof output?.reply === 'string') {
      replies.set(turn.turnId, classifyOutcome(output.reply, bounds, { replyOmitted: output.replyOmitted }));
    } else if (typeof output?.summary === 'string') {
      replies.set(turn.turnId, { kind: 'prose', text: output.summary });
    }
  }

  /** @type {Map<string, import('../../lib/outcome-view.js').OutcomeModel>} */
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
    for (const [id, answer] of replies) resolved.set(id, resolveOutcome(answer, context));
    if (pending.size === 0 || depth > bounds.maxNestedDepth) break;
    const ids = [...pending];
    pending.clear();
    await Promise.all(ids.map(async (id) => views.set(id, await published(id))));
  }

  for (const model of resolved.values()) {
    if (!validate(model)) throw new Error('workbench outcome display violates its contract');
  }
  return resolved;
}
