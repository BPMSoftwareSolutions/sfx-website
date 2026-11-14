// @ts-check
/**
 * Declared actions (docs/gcp-integration-plan.md section 6.8, GD5, GD14, A1; Ring 0): the closed set
 * src/policy/workbench.json `actions` declares now, each pinned by its contract (contracts/policy/workbench.schema.json
 * actions: the capability, namespace and input contract const, the approval mode and whether it concerns an earlier
 * delivered turn). An action turn is proposed with its exact payload shown (the service's proposeTurn: an incident's act,
 * RD6), approved on its card by the action post, admitted once with the person's own bearer (src/sfx-api/runs.js
 * admitAction: the same admitRun operation with the action's own body contract, external/sfx-api/action-<id>, checked
 * before it leaves), then followed and finished like an objective turn, its result kept bounded (the service's W5). The
 * capability always comes from the policy, never from a request or the services list (section 5.1).
 *
 *   W1  only the approval its mode names admits: `card`, the action post on the turn's card (the service's approve with kind
 *       action, on the conversation's latest ready turn). `send` is the Send post's (feedback, A3), which no declared
 *       action uses yet (record-review-feedback is not declared: the evidence record of 2026-11-14), so the card refuses it.
 *   W2  admitted once: the service writes the turn admitting, conditionally, before this module is called; nothing here
 *       retries, and every disposition is the service's to record (uncertain stays uncertain, X5).
 *   X8  an action the policy does not declare now, or declares otherwise than the turn showed it (another capability,
 *       namespace or input contract), is not admitted: nothing is sent, and the turn says not declared.
 *   X9  nothing here logs a payload: the service's lines name the action id, the turn, the run and the disposition.
 *
 * proposedBy: the action a finished turn's outcome names as its next step (A2's render-page, A4's approve-plan). No outcome
 * names one yet: the route's outcome contract with its next action is U11 (prepare-executive-financial-review is not
 * declared: the evidence record of 2026-11-14), and where OV3's output names a candidate plan is A4's. So it names none,
 * and nothing is proposed on a run's end (the person's screen 16 says no outcome names a next action).
 */

/**
 * @typedef {import('../../sfx-api/runs.js').Admission} Admission
 * @typedef {(req: {actionId: string, payload: Record<string, string | number | boolean>, token: string, idempotencyKey: string}) => Promise<Admission>} AdmitAction
 *   The one admission of an approved action (src/sfx-api/runs.js admitAction), never retried (W2).
 * @typedef {{actionId: string, capabilityId: string, namespaceId: string, inputContract: string, payload: Record<string, string | number | boolean>, about?: string}} ActionRef
 *   An action turn's action as stored (workbench/journey actionRef).
 */

/**
 * @param {{
 *   admitAction: AdmitAction | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 * }} deps  admitAction: null while SideFX sign-in is off.
 */
export function createActions({ admitAction, policy, logger }) {
  const actions = /** @type {Readonly<Record<string, import('../../policy/workbench.js').DeclaredAction>>} */ (policy.actions);

  /**
   * Whether an action turn's action may be admitted now through its card (X8, W1): ok; not-declared when the policy no
   * longer declares it as the turn showed it; conflict when its approval is not the card's; disabled while SideFX sign-in
   * is off.
   * @param {ActionRef} action
   * @returns {'ok'|'not-declared'|'conflict'|'disabled'}
   */
  function admissible(action) {
    const declared = Object.hasOwn(actions, action.actionId) ? actions[action.actionId] : undefined;
    if (!declared || declared.capability !== action.capabilityId || declared.namespace !== action.namespaceId || declared.inputContract !== action.inputContract) return 'not-declared';
    if (declared.approval !== 'card') return 'conflict';
    if (!admitAction) return 'disabled';
    return 'ok';
  }

  return {
    /** The declared action ids, in the policy's order. @returns {string[]} */
    declared() {
      return Object.keys(actions);
    },

    admissible,

    /**
     * The action a finished turn's outcome or output names as its next step, as a proposed action turn's `action`
     * (workbench/journey actionRef), or null when it names none the policy declares. No outcome names one yet (U11; A4).
     * @param {Record<string, any>} turn the finished turn, as stored
     * @returns {ActionRef | null}
     */
    proposedBy(turn) {
      void turn;
      return null;
    },

    /**
     * Admit one approved action turn, exactly once (W2): the payload exactly as its card showed it, to the capability the
     * policy pins. Called only by the service's approve, after it wrote the turn admitting.
     * @param {{action: ActionRef, token: string, idempotencyKey: string}} req
     * @returns {Promise<Admission>}
     */
    async admit({ action, token, idempotencyKey }) {
      if (admissible(action) !== 'ok' || !admitAction) return { kind: 'invalid-request' };
      const admission = await admitAction({ actionId: action.actionId, payload: action.payload, token, idempotencyKey });
      if (admission.kind === 'invalid-request') logger.warn('workbench action payload outside its body contract; nothing sent', { actionId: action.actionId });
      return admission;
    },
  };
}

/** @typedef {ReturnType<typeof createActions>} Actions */
