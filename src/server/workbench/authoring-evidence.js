// @ts-check
/**
 * A draft's checks as drawn and the evidence kept with them (docs/authoring-conformance-plan.md 6.2, 6.4; Ring 0):
 *
 *   checksOf     the draft's checks, newest first, each with its state: the turn's phase from the person's conversation
 *                and, once its run has an output, the estate's evidence, read once through the established readRunOutput
 *                with the person's own bearer, kept with the check and never rewritten; a profile check's kept evidence
 *                is handed to the profiles (profiles.onEvidence)
 *   evidenceFor  one check's evidence from its run's output: the final call's correlation with the exact request the
 *                check kept (recomputed from the revision it was asked about with the form it pinned, requests.requestFor)
 *                and, after an exact correlation, its verification: the execution-pinned producer schema read through the
 *                established readCircuitScenario (detailId contract:<revision>), the result's conformance to it and the
 *                consumer minimum (workbench/authoring-verification v1)
 *   view         the checks part of the draft's view data (workbench/author/checks v1)
 *
 * The EV track fills the final-call correlation (../../lib/authoring-evidence.js) and the verification; until then the
 * port's behaviour is kept. Handed read functions only: nothing here admits a run (X2). Opening the page reads; it never
 * admits. Log lines name drafts, checks and dispositions only, never a document's words (G7).
 */
import { canonicalJson, sha256 } from '../../lib/authoring.js';
import { bindingOf, evidenceState } from '../../lib/authoring-evidence.js';

/** @typedef {import('../../lib/authoring-evidence.js').Evidence} Evidence */
/** @typedef {import('../../lib/authoring-evidence.js').DrawnState} DrawnState */
/** @typedef {import('./authoring.js').ViewContext} ViewContext */
/**
 * The established scenario read with the person's bearer (src/sfx-api/estate.js readScenario): with detailId
 * contract:<revision>, that contract's declaration in detail.body.
 * @typedef {(req: {capabilityId: string, token: string, detailId?: string}) => Promise<{disposition: string, body?: unknown, digest?: string}>} ReadScenario
 */

/**
 * @param {{
 *   docs: import('./authoring-store.js').AuthoringStore,
 *   requests: import('./authoring-requests.js').Requests,
 *   profiles: import('./authoring-profiles.js').Profiles,
 *   conversation: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: Record<string, unknown>, digest?: string}>) | null,
 *   readScenario: ReadScenario | null,
 *   settle: (principalId: string, draftId: string, change: (doc: any) => any | null) => Promise<'written'|'unchanged'|'not-found'|'conflict'>,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   judges: import('../../lib/authoring.js').Judges,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 */
export function createEvidence({ docs, requests, profiles, conversation, readOutput, readScenario, settle, policy, judges, logger, now }) {
  void readScenario;
  void judges;
  const bounds = policy.authoring;
  const iso = () => new Date(now()).toISOString();

  /**
   * The estate's evidence for one check from its run's output, or undefined when the run has none to read (nothing is
   * kept: it ended without an answer), or 'unreadable' when it could not be read just now.
   * @param {string} principalId @param {any} doc the draft as read @param {any} check @param {string} runId @param {string} token
   * @returns {Promise<Evidence | undefined | 'unreadable'>}
   */
  async function evidenceFor(principalId, doc, check, runId, token) {
    const read = await /** @type {NonNullable<typeof readOutput>} */ (readOutput)({ runId, token });
    if (read.kind === 'not-found') return undefined;
    if (read.kind !== 'output' || !read.output || !read.digest) return 'unreadable';
    // The run's output as the API answered it for this run (the client refuses an answer about another run: H4).
    const output = /** @type {Record<string, any>} */ (read.output);
    const asked = check.revision === doc.revision ? doc : await docs.revision(principalId, doc.draftId, check.revision);
    if (!asked) return undefined;
    const request = await requests.requestFor(principalId, doc, check.concern, { document: asked.document, candidate: asked.candidate, ...(check.form ? { form: check.form } : {}) });
    if (request.digest !== check.requestDigest) return undefined;
    const found = bindingOf(output, request.text, bounds.verification.execution);
    /** @type {Evidence} */
    const evidence = { runId, readAt: iso(), outputDigest: read.digest, binding: found.binding };
    if (found.target) evidence.target = found.target.slice(0, 200);
    if (found.callDigest) evidence.callDigest = found.callDigest;
    if (found.result) {
      const text = canonicalJson(found.result);
      evidence.resultDigest = sha256(text);
      if (Buffer.byteLength(text, 'utf8') <= bounds.evidenceMaxBytes) evidence.result = found.result;
      else evidence.resultOmitted = true;
    }
    return evidence;
  }

  return {
    evidenceFor,

    /**
     * The draft's checks as drawn, newest first. The request text a check is held to is recomputed from the kept revision
     * it was asked about, and must hash to the digest the check kept: a check whose revision is no longer kept keeps what
     * it has.
     * @param {string} principalId @param {any} doc the draft as read @param {string | null} token the person's bearer
     * @returns {Promise<{check: any, state: DrawnState}[]>}
     */
    async checksOf(principalId, doc, token) {
      /** @type {{check: any, state: DrawnState}[]} */
      const out = [];
      /** @type {Map<string, Evidence>} */
      const kept = new Map();
      /** Each conversation read once (refreshed with the person's bearer: a read of its runs, never an admission). @type {Map<string, Promise<any>>} */
      const conversations = new Map();
      for (const check of [...doc.checks].reverse()) {
        if (!conversations.has(check.conversationId)) conversations.set(check.conversationId, conversation(principalId, check.conversationId, token));
        const conv = await conversations.get(check.conversationId);
        const turn = conv?.turns?.find((/** @type {any} */ t) => t.turnId === check.turnId);
        const phase = turn?.phase;
        let unreadable = false;
        if (!check.evidence && (phase === 'completed' || phase === 'failed') && typeof turn?.runId === 'string' && token && readOutput) {
          const evidence = await evidenceFor(principalId, doc, check, turn.runId, token);
          if (evidence === 'unreadable') unreadable = true;
          else if (evidence) kept.set(check.checkId, evidence);
        }
        const withEvidence = kept.has(check.checkId) ? { ...check, evidence: kept.get(check.checkId) } : check;
        out.push({ check: withEvidence, state: evidenceState(withEvidence, doc.candidate.digest, phase, unreadable) });
      }
      if (kept.size) {
        const done = await settle(principalId, doc.draftId, (d) => {
          let changed = false;
          const checks = d.checks.map((/** @type {any} */ c) => (!c.evidence && kept.has(c.checkId) ? ((changed = true), { ...c, evidence: kept.get(c.checkId) }) : c));
          return changed ? { ...d, checks } : null;
        });
        for (const id of kept.keys()) logger.info('authoring check evidence kept', { draftId: doc.draftId, checkId: id, disposition: done });
        // A profile check's kept evidence goes to the profiles, once (PR: a valid delivery is retained and selected).
        if (done === 'written') {
          for (const { check } of out) if (check.concern === 'profile' && kept.has(check.checkId)) await profiles.onEvidence(principalId, doc, check, /** @type {Evidence} */ (kept.get(check.checkId)));
        }
      }
      return out;
    },

    /**
     * The checks part of the draft's view data (workbench/author/checks v1).
     * @param {ViewContext} ctx
     * @returns {Promise<{checks: Record<string, unknown>[]}>}
     */
    async view(ctx) {
      return {
        checks: ctx.drawn.map(({ check, state }) => {
          const e = check.evidence;
          const outcome = ctx.outcomes.get(check.checkId);
          return {
            checkId: check.checkId,
            concern: check.concern,
            revision: check.revision,
            state,
            requestedAt: check.requestedAt,
            conversationId: check.conversationId,
            requestDigest: check.requestDigest,
            candidateDigest: check.candidateDigest,
            ...(check.form ? { form: check.form } : {}),
            ...(e
              ? {
                  evidence: {
                    runId: e.runId, readAt: e.readAt, binding: e.binding, outputDigest: e.outputDigest,
                    ...(e.target ? { target: e.target } : {}), ...(e.callDigest ? { callDigest: e.callDigest } : {}),
                    ...(e.resultDigest ? { resultDigest: e.resultDigest } : {}), ...(e.resultOmitted ? { resultOmitted: true } : {}),
                  },
                }
              : {}),
            ...(e?.result && outcome ? { outcome } : {}),
          };
        }),
      };
    },
  };
}

/** @typedef {ReturnType<typeof createEvidence>} EvidenceOf */
