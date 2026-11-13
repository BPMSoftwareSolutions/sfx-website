// @ts-check
/**
 * Records inside a kept answer, as the Capability Composer draws them (docs/capability-composer-plan.md CD12, W10, 3.4):
 * a check's findings, each through the outcome view its contract's owner published (src/server/workbench/views.js
 * published), and generically, with its Data tab, while none is published (docs/outcome-views-plan.md). Shared by every
 * region that shows a kept check's records (the inspector, review before admission), so a finding looks the same
 * wherever it is drawn. A record is never validated against its own contract here (invariant G), and no view can
 * restyle the frame's facts (3.4): the views draw records, never a binding's state.
 */
import { classifyOutcome } from '../../lib/outcome.js';
import { resolveOutcome } from '../../lib/outcome-view.js';
import { validate as validOutcome } from '../../generated/validators/workbench-outcome-model.js';

/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/**
 * The published outcome view for a contract id, when the composition root hands one in: a finding is then drawn
 * through the view its contract's owner published, and generically until then.
 * @typedef {(contractId: string) => Promise<any>} PublishedView
 */

/**
 * @param {{policy: import('../../policy/workbench.js').WorkbenchPolicy, published?: PublishedView}} deps
 */
export function createComposeRecords(deps) {
  const { policy } = deps;
  /** Optional until the composition root hands it in: without it every record is drawn generically. */
  const published = deps.published;
  const outcomeBounds = { ...policy.outcomes, replyMaxChars: policy.retained.replyMaxChars };

  /**
   * Records inside a kept answer (a check's findings), each drawn through the outcome view published for its contract,
   * or generically with its Data tab (docs/outcome-views-plan.md): never validated against the record's own contract
   * here (invariant G), never restyling the frame's facts (3.4).
   * @param {any[]} records @param {string} principalId
   * @returns {Promise<OutcomeModel[]>}
   */
  async function modelsOf(records, principalId) {
    if (!records.length) return [];
    /** @type {Map<string, any>} */
    const views = new Map();
    /** @type {Set<string>} */
    const pending = new Set();
    const context = {
      bounds: outcomeBounds,
      principalId,
      /** @param {string} id */
      views(id) {
        if (!views.has(id)) pending.add(id);
        return views.get(id);
      },
    };
    const classified = records.map((r) => classifyOutcome(JSON.stringify(r), outcomeBounds, { structured: r }));
    let models = classified.map((c) => resolveOutcome(c, context));
    for (let depth = 0; published && pending.size && depth <= outcomeBounds.maxNestedDepth; depth++) {
      const ids = [...pending];
      pending.clear();
      await Promise.all(ids.map(async (id) => views.set(id, await published(id))));
      models = classified.map((c) => resolveOutcome(c, context));
    }
    for (const m of models) if (!validOutcome(m)) throw new Error('a kept finding as drawn violates the outcome model contract');
    return models;
  }

  return { modelsOf };
}
