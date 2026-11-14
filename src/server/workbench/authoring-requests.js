// @ts-check
/**
 * A check's request and how it travels (docs/authoring-conformance-plan.md 6.3, 6.6; Ring 0): the one place a check's
 * request is made, for the page, for a proposal and for re-reading a kept check's evidence.
 *
 *   requestFor    the exact request a check of one concern sends, projected from {document, candidate} by the selected
 *                 form (profiles.selectionOf: a retained definition's form for the concern when one applies, else the
 *                 grammar's own, policy/workbench authoring.grammarForms), with its digest, bytes, the form pinned, the
 *                 source members the form left out and the projection's diagnostics; with `at`, exactly the form a kept
 *                 check pinned, from the revision it was asked about (never the current selection)
 *   admissionFor  the objective, the turn's title and the attachment that carry a request, and whether the complete
 *                 serialized admission fits its budget (policy/workbench authoring.delivery), measured, never cut
 *   view          the requests part of the draft's view data (workbench/author/requests v1)
 *
 * The RQ track fills requestFor (one generic projection, ../../lib/authoring-projection.js) and view; the TR track
 * admissionFor's carrier and measurement (the serialized-admission helper in src/sfx-api/runs.js). Until then they keep
 * the port's behaviour: the grammar's request (../../lib/authoring.js requestOf, which the policy's grammar forms
 * reproduce exactly), carried in the objective template, offered while the objective fits policy limits.objectiveMaxChars.
 */
import { CHECK_CONCERNS, GRAMMAR, canonicalDigest, requestOf } from '../../lib/authoring.js';

/**
 * @typedef {import('../../lib/authoring.js').CheckConcern} CheckConcern
 * @typedef {import('../../lib/authoring.js').AuthoringDocument} AuthoringDocument
 * @typedef {import('../../lib/authoring-projection.js').ProjectionDiagnostic} ProjectionDiagnostic
 * @typedef {import('./authoring.js').ViewContext} ViewContext
 * @typedef {{
 *   source: 'grammar'|'profile', id: string, revision: string, digest: string, contractId?: string,
 *   profile?: import('../../lib/authoring-profile.js').ProfilePin,
 * }} FormPin
 *   contracts/workbench/authoring-check v1 formPin: the form a request was projected with, kept with each check.
 * @typedef {{state: 'conforms'|'violates'|'unavailable', errors?: {at: string, keyword: string}[]}} RequestConformance
 *   The projected request against the form's declared schema (the consumer's evaluator), when it declares one.
 * @typedef {{
 *   concern: CheckConcern, text: string, digest: string, bytes: number, form: FormPin, omitted: string[],
 *   diagnostics: ProjectionDiagnostic[], conformance?: RequestConformance,
 * }} RequestOf
 *   text: canonical-json.v1, complete; digest: utf8-text.v1 over it; bytes: its UTF-8 length.
 * @typedef {{document: AuthoringDocument, candidate: any, form?: FormPin}} RequestAt
 *   A revision's document and candidate (a kept one, or the draft's own), and the form a kept check pinned.
 * @typedef {{mediaType: 'application/json', text: string, digest: string, bytes: number, label: string}} Attachment
 *   contracts/workbench/conversation v6 turn attachment: the exact request a check's turn carries.
 * @typedef {{objective: string, title: string, attachment?: Attachment, admissionBytes?: number, fits: boolean}} Delivery
 *   What a check's turn is proposed with; admissionBytes: the measured UTF-8 length of the complete serialized admission
 *   (envelope and escaping included) once it is measured; fits: whether it may be offered (never cut).
 */

/**
 * @param {{
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   profiles: import('./authoring-profiles.js').Profiles,
 * }} deps
 */
export function createRequests({ policy, profiles }) {
  void profiles;
  const forms = policy.authoring.grammarForms;

  /**
   * The grammar's own form for a concern, pinned: the grammar's id and version, and the canonical digest of the form as
   * applied, {projection: <its rules>} (workbench/authoring-profile v1 form: the shape a profile's form pin digests too).
   * @param {CheckConcern} concern @returns {FormPin}
   */
  const grammarPin = (concern) => ({ source: 'grammar', id: GRAMMAR.id, revision: String(GRAMMAR.version), digest: canonicalDigest({ projection: forms[concern] }) });

  /**
   * The exact request a check of one concern sends.
   * @param {string} principalId @param {any} draft the draft as read (its forms selection, its document and candidate)
   * @param {CheckConcern} concern @param {RequestAt} [at] another revision, and the form a kept check pinned
   * @returns {Promise<RequestOf>}
   */
  async function requestFor(principalId, draft, concern, at) {
    void principalId;
    const r = requestOf((at ?? draft).document, concern);
    return { concern, text: r.text, digest: r.digest, bytes: Buffer.byteLength(r.text, 'utf8'), form: at?.form ?? grammarPin(concern), omitted: [], diagnostics: [] };
  }

  /**
   * How a request travels: the objective, the turn's title and the attachment, measured against the budget.
   * @param {string} principalId @param {RequestOf} request @param {any} words content/workbench-author (draft.delivery, draft.concerns)
   * @returns {Promise<Delivery>}
   */
  async function admissionFor(principalId, request, words) {
    void principalId;
    const d = words.draft.delivery;
    const objective = d.objective.split('{concern}').join(words.draft.concerns[request.concern]).split('{request}').join(request.text);
    return { objective, title: d.title, fits: [...objective].length <= policy.limits.objectiveMaxChars };
  }

  return {
    requestFor,
    admissionFor,

    /**
     * The requests part of the draft's view data (workbench/author/requests v1): one per check concern, for the revision
     * the page shows.
     * @param {ViewContext} ctx
     * @returns {Promise<{requests: Record<string, unknown>[]}>}
     */
    async view(ctx) {
      /** @type {Record<string, unknown>[]} */
      const requests = [];
      for (const concern of CHECK_CONCERNS) {
        const r = await requestFor(ctx.principalId, ctx.draft, concern, { document: ctx.shown.document, candidate: ctx.shown.candidate });
        const d = await admissionFor(ctx.principalId, r, ctx.words);
        requests.push({ concern, text: r.text, digest: r.digest, chars: [...r.text].length, bytes: r.bytes, form: r.form, fits: d.fits });
      }
      return { requests };
    },
  };
}

/** @typedef {ReturnType<typeof createRequests>} Requests */
