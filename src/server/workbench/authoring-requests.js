// @ts-check
/**
 * A check's request and how it travels (docs/authoring-conformance-plan.md 6.3, 6.6; Ring 0): the one place a check's
 * request is made, for the page, for a proposal and for re-reading a kept check's evidence.
 *
 *   requestFor    the exact request a check of one concern sends, projected from {document, candidate} by the selected
 *                 form (profiles.selectionOf: a retained definition's form for the concern when one applies, else the
 *                 grammar's own, policy/workbench authoring.grammarForms), with its digest, bytes, the form pinned, the
 *                 members of the document the form leaves out, the projection's diagnostics and, when the form declares
 *                 a request schema, the request judged against it by the consumer's own evaluator (shown, never
 *                 repaired); with `at`, exactly the form a kept check pinned, from the revision it was asked about
 *                 (never the current selection)
 *   admissionFor  the objective, the turn's title and the attachment that carry a request, and whether the complete
 *                 serialized admission fits its budget (policy/workbench authoring.delivery), measured, never cut; a
 *                 request the form could not project has nothing to carry and is not offered
 *   view          the requests part of the draft's view data (workbench/author/requests v1)
 *
 * One generic projection (../../lib/authoring-projection.js) applies every form, the grammar's included: no form is
 * special-cased and no member name of a declared form is known here. A request travels as the turn's attachment and is
 * admitted by its approval to OV3's declared payload contract (src/lib/admission-body.js builds both the admission sent
 * and the one measured here); the objective never carries it.
 */
import { CHECK_CONCERNS, GRAMMAR, canonicalDigest, sha256 } from '../../lib/authoring.js';
import { project } from '../../lib/authoring-projection.js';
import { admissionBodyOf, bytesOf } from '../../lib/admission-body.js';
import { principalOf } from './store.js';

/**
 * @typedef {import('../../lib/authoring.js').CheckConcern} CheckConcern
 * @typedef {import('../../lib/authoring.js').AuthoringDocument} AuthoringDocument
 * @typedef {import('../../lib/authoring.js').Judges} Judges
 * @typedef {import('../../lib/authoring-projection.js').ProjectionDiagnostic} ProjectionDiagnostic
 * @typedef {import('../../lib/authoring-profile.js').ProfileForm} ProfileForm
 * @typedef {import('./authoring-profiles.js').SelectionOf} SelectionOf
 * @typedef {import('./authoring.js').ViewContext} ViewContext
 * @typedef {{
 *   source: 'grammar'|'profile', id: string, revision: string, digest: string, contractId?: string,
 *   profile?: import('../../lib/authoring-profile.js').ProfilePin,
 * }} FormPin
 *   contracts/workbench/authoring-check v1 formPin: the form a request was projected with, kept with each check.
 * @typedef {{
 *   state: 'conforms'|'violates'|'unavailable', reason?: 'schema-unsupported'|'schema-invalid'|'time'|'depth',
 *   errors?: {at: string, keyword: string}[],
 * }} RequestConformance
 *   The projected request against the form's declared schema (the consumer's evaluator), when it declares one.
 * @typedef {{
 *   concern: CheckConcern, projected: boolean, text: string, digest: string, bytes: number, form: FormPin,
 *   omitted: string[], omittedCount: number, diagnostics: ProjectionDiagnostic[], conformance?: RequestConformance,
 * }} RequestOf
 *   projected: the form made a request (no diagnostic but source-missing). text: canonical-json.v1, complete; digest:
 *   utf8-text.v1 over it; bytes: its UTF-8 length. Nothing projected: text '' and the digest of no text, which no kept
 *   check's request digest equals (a check is only ever asked with a projected request), so it correlates nothing.
 *   omitted: the members of the document the form leaves out (at most policy authoring.projection.omittedListed of
 *   them; omittedCount, how many in all).
 * @typedef {{document: AuthoringDocument, candidate: any, form?: FormPin}} RequestAt
 *   A revision's document and candidate (a kept one, or the draft's own), and the form a kept check pinned.
 * @typedef {{mediaType: 'application/json', text: string, digest: string, bytes: number, label: string}} Attachment
 *   contracts/workbench/conversation v6 turn attachment: the exact request a check's turn carries.
 * @typedef {{objective: string, title: string, attachment?: Attachment, admissionBytes?: number, fits: boolean}} Delivery
 *   What a check's turn is proposed with; admissionBytes: the measured UTF-8 length of the complete serialized admission
 *   (envelope and escaping included) once it is measured; fits: whether it may be offered (never cut).
 * @typedef {{pin: FormPin, form: ProfileForm}} Chosen
 *   A form as it is applied ({projection, contractId?, schema?}), with its pin.
 */

/**
 * @param {{
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   profiles: import('./authoring-profiles.js').Profiles,
 *   judges?: Judges | null,
 * }} deps judges: the consumer's own schema evaluator (src/server/workbench/authoring.js builds it for construction);
 *   without it a form's declared schema is not judged (conformance unavailable).
 */
export function createRequests({ policy, profiles, judges = null }) {
  const forms = policy.authoring.grammarForms;
  const bounds = policy.authoring.projection;
  const nothing = sha256('');

  /**
   * The grammar's own form for a concern, pinned: the grammar's id and version, and the canonical digest of the form as
   * applied, {projection: <its rules>} (workbench/authoring-profile v1 form: the shape a profile's form pin digests too).
   * @param {CheckConcern} concern @returns {FormPin}
   */
  const grammarPin = (concern) => ({ source: 'grammar', id: GRAMMAR.id, revision: String(GRAMMAR.version), digest: canonicalDigest({ projection: forms[concern] }) });

  /** The grammar's own form for a concern. @param {CheckConcern} concern @returns {Chosen} */
  const grammarForm = (concern) => ({ pin: grammarPin(concern), form: { projection: [...forms[concern]] } });

  /**
   * The form a concern's request is projected with under a draft's selection: the selected retained definition's form
   * for the concern when the selection applies to the document's profile and declares one, else the grammar's own.
   * @param {SelectionOf} selection @param {CheckConcern} concern @returns {Chosen}
   */
  function formOf(selection, concern) {
    const form = selection.source === 'profile' && selection.applicable ? selection.definition?.forms?.[concern] : undefined;
    if (selection.source !== 'profile' || !form || !Array.isArray(form.projection)) return grammarForm(concern);
    const { id, revision, digest } = selection.profile;
    return {
      pin: { source: 'profile', id, revision, digest: canonicalDigest(form), ...(form.contractId !== undefined ? { contractId: form.contractId } : {}), profile: { id, revision, digest } },
      form,
    };
  }

  /**
   * Exactly the form a kept check pinned, or null when it is no longer to be had (a grammar form a later release
   * replaced, a retained definition no longer kept or not declaring it): never another form in its place.
   * @param {string} principalId @param {CheckConcern} concern @param {FormPin} pin @returns {Promise<Chosen | null>}
   */
  async function pinnedForm(principalId, concern, pin) {
    if (pin.source === 'grammar') {
      const own = grammarForm(concern);
      return own.pin.id === pin.id && own.pin.revision === pin.revision && own.pin.digest === pin.digest ? own : null;
    }
    if (!pin.profile) return null;
    const kept = await profiles.definitionFor(principalId, { id: pin.profile.id, revision: pin.profile.revision });
    const form = kept && kept.profile.digest === pin.profile.digest ? kept.definition.forms?.[concern] : undefined;
    return form && Array.isArray(form.projection) && canonicalDigest(form) === pin.digest ? { pin, form } : null;
  }

  /**
   * A projected request judged against the request schema its form declares, by the consumer's own evaluator: an
   * incompatibility is shown, never repaired.
   * @param {unknown} schema @param {unknown} request @returns {RequestConformance}
   */
  function judged(schema, request) {
    if (!judges) return { state: 'unavailable' };
    if (typeof schema !== 'boolean' && !judges.vocabulary(schema).ok) return { state: 'unavailable', reason: 'schema-unsupported' };
    const evaluation = judges.evaluate(schema, [request]);
    if (evaluation.state === 'invalid') return { state: 'unavailable', reason: 'schema-invalid' };
    if (evaluation.state === 'unsupported') return { state: 'unavailable', reason: 'schema-unsupported' };
    if (evaluation.state !== 'supported') return { state: 'unavailable', reason: /** @type {'time'|'depth'} */ (evaluation.problem) };
    const [verdict] = evaluation.results;
    return verdict.valid ? { state: 'conforms' } : { state: 'violates', errors: verdict.errors.slice(0, 50).map(({ at, keyword }) => ({ at, keyword })) };
  }

  /**
   * One concern's request from a revision, projected with a chosen form.
   * @param {CheckConcern} concern @param {Chosen} chosen @param {{document: unknown, candidate: unknown}} at
   * @returns {RequestOf}
   */
  function projected(concern, chosen, at) {
    const p = project({ document: at.document, candidate: at.candidate }, chosen.form.projection, bounds);
    const facts = { concern, form: chosen.pin, omitted: p.omitted, omittedCount: p.omittedCount, diagnostics: p.diagnostics };
    if (p.text === undefined || p.bytes === undefined) return { ...facts, projected: false, text: '', digest: nothing, bytes: 0 };
    return {
      ...facts,
      projected: true,
      text: p.text,
      digest: sha256(p.text),
      bytes: p.bytes,
      ...(chosen.form.schema !== undefined ? { conformance: judged(chosen.form.schema, p.value) } : {}),
    };
  }

  /**
   * The exact request a check of one concern sends: without `at`, from the draft as it stands with its selection (what a
   * check asked now sends); with `at`, a kept check's, from the revision it was asked about with exactly the form it
   * pinned (one kept without a pin was asked before forms were pinned, so with the grammar's own), never the current
   * selection.
   * @param {string} principalId @param {any} draft the draft as read (its forms selection, its document and candidate)
   * @param {CheckConcern} concern @param {RequestAt} [at] the revision a kept check was asked about, and its form
   * @returns {Promise<RequestOf>}
   */
  async function requestFor(principalId, draft, concern, at) {
    if (!at) return projected(concern, formOf(await profiles.selectionOf(principalId, draft), concern), draft);
    const chosen = at.form ? await pinnedForm(principalId, concern, at.form) : grammarForm(concern);
    if (!chosen) return { concern, projected: false, text: '', digest: nothing, bytes: 0, form: /** @type {FormPin} */ (at.form), omitted: [], omittedCount: 0, diagnostics: [] };
    return projected(concern, chosen, at);
  }

  /**
   * How a request travels (plan 6.6): as the turn's attachment, the exact request text, never inside the objective. The
   * objective is the copy template naming the concern, the digest and the bytes only. fits: the request within the
   * attachment budget, the objective within the objective bound, and the complete serialized admission, built exactly as
   * the admission will be (src/lib/admission-body.js) and measured in UTF-8 bytes, within authoring.delivery.admissionMaxBytes.
   * Over a budget it is not offered (ask answers check-too-large); nothing is truncated.
   * @param {string} principalId @param {RequestOf} request @param {any} words content/workbench-author (draft.delivery, draft.concerns)
   * @returns {Promise<Delivery>}
   */
  async function admissionFor(principalId, request, words) {
    const d = words.draft.delivery;
    const fill = (/** @type {string} */ template) => template.split('{concern}').join(words.draft.concerns[request.concern]);
    const objective = fill(d.objective).split('{digest}').join(request.digest).split('{bytes}').join(String(request.bytes));
    /** @type {Attachment} */
    const attachment = { mediaType: 'application/json', text: request.text, digest: request.digest, bytes: request.bytes, label: fill(d.label) };
    const admissionBytes = bytesOf(admissionBodyOf(policy.ov3, { objective, principalId: principalOf(principalId), input: request.text }));
    const fits = request.bytes <= policy.authoring.delivery.attachmentMaxBytes
      && admissionBytes <= policy.authoring.delivery.admissionMaxBytes
      && [...objective].length <= policy.limits.objectiveMaxChars;
    return { objective, title: d.title, attachment, admissionBytes, fits };
  }

  /**
   * How a request travels, when there is one: a request its form could not project has no text to carry, so it is not
   * offered (fits false: ask refuses it), never cut, repaired or replaced by another form's; any other, admissionFor.
   * @param {string} principalId @param {RequestOf} request @param {any} words content/workbench-author
   * @returns {Promise<Delivery>}
   */
  async function deliveryOf(principalId, request, words) {
    if (!request.projected) return { objective: '', title: words.draft.delivery.title, fits: false };
    return admissionFor(principalId, request, words);
  }

  return {
    requestFor,
    admissionFor: deliveryOf,

    /**
     * The requests part of the draft's view data (workbench/author/requests v1): one per check concern, for the revision
     * the page shows, projected with the draft's selection as a check asked now would be; and the bounds it is held to.
     * @param {ViewContext} ctx
     * @returns {Promise<{requests: Record<string, unknown>[], requestLimits: {rulesMax: number, outputMaxBytes: number, admissionMaxBytes: number}}>}
     */
    async view(ctx) {
      const selection = await profiles.selectionOf(ctx.principalId, ctx.draft);
      /** @type {Record<string, unknown>[]} */
      const requests = [];
      for (const concern of CHECK_CONCERNS) {
        const r = projected(concern, formOf(selection, concern), ctx.shown);
        const d = await deliveryOf(ctx.principalId, r, ctx.words);
        requests.push({
          concern,
          form: r.form,
          ...(r.projected
            ? {
                text: r.text,
                digest: r.digest,
                chars: [...r.text].length,
                bytes: r.bytes,
                omitted: r.omitted,
                ...(r.omittedCount > r.omitted.length ? { omittedMore: r.omittedCount - r.omitted.length } : {}),
              }
            : {}),
          diagnostics: r.diagnostics,
          ...(r.conformance ? { conformance: r.conformance } : {}),
          ...(d.admissionBytes !== undefined ? { admissionBytes: d.admissionBytes } : {}),
          fits: d.fits,
        });
      }
      return { requests, requestLimits: { rulesMax: bounds.rulesMax, outputMaxBytes: bounds.outputMaxBytes, admissionMaxBytes: policy.authoring.delivery.admissionMaxBytes } };
    },
  };
}

/** @typedef {ReturnType<typeof createRequests>} Requests */
