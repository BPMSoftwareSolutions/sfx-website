// @ts-check
/**
 * Declared actions (docs/gcp-integration-plan.md section 6.8, GD5, GD14; Ring 0): the closed set
 * src/policy/workbench.json `actions` pins, each with its capability, namespace and input contract (const), its
 * approval mode and whether it concerns an earlier delivered turn. An action turn is proposed with its exact
 * payload shown, approved, admitted once with the person's own bearer (the same admitRun operation with the
 * action's body contract, external/sfx-api/action-<id>), followed and finished like an objective turn. The
 * capability always comes from the policy, never from a request or the services list (section 5.1). An action
 * whose declaration is missing is not offered (X8), never stubbed.
 *
 * FOUNDATION STUB: offers no action (the policy declares none yet) and admits nothing. Agent A implements it.
 */

/**
 * @typedef {import('../../sfx-api/runs.js').Admission} Admission
 * @typedef {(req: {actionId: string, body: Record<string, unknown>, token: string, idempotencyKey: string}) => Promise<Admission>} AdmitAction
 *   The one admission of an approved action (src/sfx-api/runs.js admitAction), never retried (W2).
 */

/**
 * @param {{
 *   admitAction: AdmitAction | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 * }} deps  admitAction: null while SideFX sign-in is off.
 */
export function createActions({ admitAction, policy, logger }) {
  void admitAction, logger;
  return {
    /** The declared action ids. @returns {string[]} */
    declared() {
      return Object.keys(policy.actions);
    },

    /**
     * The action a finished turn's outcome or output names as its next step, as a proposed action turn's
     * `action` (workbench/journey actionRef), or null when it names none the policy declares.
     * @param {Record<string, any>} turn the finished turn, as stored
     * @returns {Record<string, any> | null}
     */
    proposedBy(turn) {
      void turn;
      return null;
    },

    /**
     * Admit one approved action turn, exactly once (W2).
     * @param {{action: Record<string, any>, token: string, idempotencyKey: string}} req
     * @returns {Promise<Admission>}
     */
    async admit(req) {
      void req;
      return { kind: 'invalid-request' };
    },
  };
}

/** @typedef {ReturnType<typeof createActions>} Actions */
