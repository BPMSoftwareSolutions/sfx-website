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
 *   RI3 an action is proposed or admitted only for a viewer holding its declared role (policy actions role, const per
 *       entry from the access contract's list): otherwise the propose and action posts answer 403, nothing is stored and
 *       nothing is admitted (forbids, admissible).
 *   H2  what a finished action turn keeps its result as is its declared action's `keeps` (keepsOf): the service's finish
 *       hands the run's output, once, to the keeper admin.js wires: an evaluation (evaluationOf, then the health track's
 *       conditions.keepEvaluation), or the surface a declared estate query capability answers (policy/workbench v7: the
 *       kept query outcomes of ./captures.js, which the Service levels, Incidents and Rehearsals surfaces render; the
 *       boundary correction of 2026-11-14). No action or capability is named in code (X1). No declared action keeps an
 *       evaluation or a query outcome yet (the evaluate act once unit 9 declares its capability; a query capability of the
 *       incident plan's 3.5 once one is declared: the catalogue declares none, 2026-11-14). An action that keeps
 *       artifact (retrieve-page, U8) keeps nothing beyond its turn: the turn is the reference the review reads the bytes
 *       through again (src/server/workbench/review.js), and the service keeps none of its output (GD3: never stored).
 *
 * retrieval and payloadAbout: the review's Page tab (U8, corrected 2026-11-14) offers the declared action that keeps
 * artifact, about the delivered turn, its payload each member its body contract requires taken from that turn's outcome
 * field of the same name (payloadOf: src/sfx-api/runs.js payloadMembers, handed in by the composition root, G1). No
 * action, capability or member is named here (X1).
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
 * @typedef {(actionId: string) => readonly string[]} PayloadOf
 *   The members a declared action's body contract requires of its payload (src/sfx-api/runs.js payloadMembers).
 */

/**
 * @param {{
 *   admitAction: AdmitAction | null,
 *   payloadOf?: PayloadOf | null,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 * }} deps  admitAction and payloadOf: null while SideFX sign-in is off.
 */
export function createActions({ admitAction, payloadOf = null, policy, logger }) {
  const actions = /** @type {Readonly<Record<string, import('../../policy/workbench.js').DeclaredAction>>} */ (policy.actions);

  /**
   * The policy's declaration of an action turn's action, when it declares it as the turn showed it (the same capability,
   * namespace and input contract), else undefined (X8).
   * @param {ActionRef} action
   */
  const declaredAs = (action) => {
    const declared = Object.hasOwn(actions, action.actionId) ? actions[action.actionId] : undefined;
    return declared && declared.capability === action.capabilityId && declared.namespace === action.namespaceId && declared.inputContract === action.inputContract ? declared : undefined;
  };

  /**
   * Whether an action turn's action may be admitted now through its card for this viewer (X8, RI3, W1): ok; not-declared
   * when the policy no longer declares it as the turn showed it; forbidden when the viewer does not hold its role;
   * conflict when its approval is not the card's; disabled while SideFX sign-in is off.
   * @param {ActionRef} action @param {readonly string[]} roles the viewer's roles
   * @returns {'ok'|'not-declared'|'forbidden'|'conflict'|'disabled'}
   */
  function admissible(action, roles) {
    const declared = declaredAs(action);
    if (!declared) return 'not-declared';
    if (!roles.includes(declared.role)) return 'forbidden';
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
     * Whether the policy declares this action and the viewer does not hold its role (RI3): the propose post answers 403 and
     * nothing is proposed. An action the policy does not declare is the proposing module's to refuse (not declared).
     * @param {string} actionId @param {readonly string[]} roles
     */
    forbids(actionId, roles) {
      const declared = Object.hasOwn(actions, actionId) ? actions[actionId] : undefined;
      return Boolean(declared && !roles.includes(declared.role));
    },

    /**
     * What a finished action turn keeps its run's result as (H2): its declared action's `keeps` (policy/workbench actions,
     * const per entry, a closed enum), when the policy declares the action as the turn ran it; otherwise nothing is kept.
     * No action or capability is named here (X1). No declared action keeps a result yet (FE1, 2026-11-14).
     * @param {Record<string, any>} turn the turn as stored
     * @returns {import('../../policy/workbench.js').DeclaredAction['keeps']}
     */
    keepsOf(turn) {
      if (turn.kind !== 'action' || !turn.action) return undefined;
      return declaredAs(turn.action)?.keeps;
    },

    /**
     * The declared action whose finished turn keeps its result as artifact: the review's retrieval of a delivered page
     * (U8), or undefined when the policy declares none (X8: the Page tab then says not declared).
     * @returns {string | undefined}
     */
    retrieval() {
      return Object.keys(actions).find((id) => actions[id].keeps === 'artifact');
    },

    /**
     * Whether a viewer may propose and approve this declared action on its card now (RI3, W1): it is declared, the viewer
     * holds its role, its approval is the card's and SideFX sign-in is on.
     * @param {string} actionId @param {readonly string[]} roles
     */
    offerable(actionId, roles) {
      const declared = Object.hasOwn(actions, actionId) ? actions[actionId] : undefined;
      return Boolean(declared && roles.includes(declared.role) && declared.approval === 'card' && admitAction);
    },

    /**
     * The payload of a declared action about a delivered turn (about required): each member its body contract requires,
     * from the turn's outcome field of the same name (a code, a revision, a digest or a count as the outcome kept it), or
     * null when the outcome names one of them not, or the action is not one about a turn.
     * @param {string} actionId @param {Record<string, any> | undefined} outcome the delivered turn's outcome as stored
     * @returns {Record<string, string | number> | null}
     */
    payloadAbout(actionId, outcome) {
      const declared = Object.hasOwn(actions, actionId) ? actions[actionId] : undefined;
      const members = payloadOf ? payloadOf(actionId) : [];
      if (!declared || declared.about !== 'required' || !members.length) return null;
      const fields = Array.isArray(outcome?.fields) ? outcome.fields : [];
      /** @type {Record<string, string | number>} */
      const payload = {};
      for (const member of members) {
        const field = fields.find((/** @type {any} */ f) => f.name === member);
        if (!field || (typeof field.value !== 'string' && typeof field.value !== 'number')) return null;
        payload[member] = field.value;
      }
      return payload;
    },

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
     * @param {{action: ActionRef, token: string, idempotencyKey: string, roles: readonly string[]}} req
     * @returns {Promise<Admission>}
     */
    async admit({ action, token, idempotencyKey, roles }) {
      if (admissible(action, roles) !== 'ok' || !admitAction) return { kind: 'invalid-request' };
      const admission = await admitAction({ actionId: action.actionId, payload: action.payload, token, idempotencyKey });
      if (admission.kind === 'invalid-request') logger.warn('workbench action payload outside its body contract; nothing sent', { actionId: action.actionId });
      return admission;
    },
  };
}

/** @typedef {ReturnType<typeof createActions>} Actions */

const TIMESTAMP = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,9})?Z$/;
/** An instant as the store keeps it (workbench/defs timestamp), or undefined. @param {unknown} v */
const instant = (v) => (typeof v === 'string' && TIMESTAMP.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : undefined);

/**
 * A finished evaluate run's result as a kept evaluation (H2; workbench/evaluation, the health track's
 * conditions.keepEvaluation): the run's output is the evaluation record as answered (an object that names its contract,
 * never validated against it here), with the two members the frame reads beside it, its service and its window, as the
 * record names them. Null when the output names no contract or no service: nothing is kept, and the turn is unchanged.
 * @param {{runId: string, digest: string, output: Record<string, unknown>}} answer the run's output read at its end
 * @returns {{runId: string, digest: string, service: string, window?: {from: string, to: string}, record: Record<string, unknown>} | null}
 */
export function evaluationOf({ runId, digest, output }) {
  if (typeof output.contractId !== 'string' || typeof output.service !== 'string') return null;
  const w = /** @type {Record<string, unknown> | undefined} */ (output.window && typeof output.window === 'object' ? output.window : undefined);
  const from = instant(w?.from);
  const to = instant(w?.to);
  return { runId, digest, service: output.service, ...(from && to ? { window: { from, to } } : {}), record: output };
}
