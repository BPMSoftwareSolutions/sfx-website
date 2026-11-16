// @ts-check
/**
 * Retained profile definitions and the draft's request form selection (docs/authoring-conformance-plan.md 6.3, 6.5;
 * Ring 0): the person's retained definitions (collection `authoring-profiles`, contract workbench/authoring-profile v1,
 * written once, create-only, keyed p<principal>.<id digest>), reusable by all their drafts, and the hooks the drafts'
 * service and its evidence call:
 *
 *   onEvidence     a profile check's evidence was just kept: retain the definition it delivers when the delivery is a
 *                  valid one (../../lib/authoring-profile.js verdictOf), and select it for this draft when this check
 *                  is the draft's newest answered profile check (the person's approved check is the explicit act)
 *   selectionOf    the forms a draft's checks are projected with: the grammar's, or one retained definition's, and
 *                  whether that applies (the document's profile id, still kept) (used by ./authoring-requests.js)
 *   definitionFor  one retained definition by id and revision, or null (used by ./authoring-evidence.js for declared
 *                  obligations and the subject's profile digest)
 *   assessmentOf   the candidate's profile assessment (workbench/authoring-verification v1 profileState)
 *   select         the author-forms post: switch to the grammar's forms or another retained revision of the document's
 *                  profile id (draft state: no revision, the candidate unchanged)
 *   view           the profile part's members of the draft's view data (workbench/author/profile v1): the assessment,
 *                  every earlier one marked verified or stale, what became of each answered profile check's delivered
 *                  definition (kept, or why not: explicit, never silent), and the selection with its options
 *
 * Generic: no profile, obligation or form is named here; a definition is data in the consumer's grammar. A definition
 * id and revision is kept once and never rewritten; a person keeps at most policy authoring.profilesKept, the oldest not
 * in use dropped first. Every key starts with the person's principal, from the signed-in session, never from the
 * request; a record whose own principal differs from its key's is never returned (W6). Log lines name drafts, checks
 * and dispositions only, never a document's words (G7).
 */
import crypto from 'node:crypto';
import { ContentConflictError, ContentContractError } from '../../store/content/documents.js';
import { CHECK_CONCERNS, canonicalJson } from '../../lib/authoring.js';
import { assessmentOf, assessmentsOf, samePin, sameSelection, verdictOf } from '../../lib/authoring-profile.js';
import { validate as validateRetained } from '../../generated/validators/workbench-authoring-profile.js';
import { principalKey, principalOf } from './store.js';

/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */
/** @typedef {import('../../lib/authoring-profile.js').ProfilePin} ProfilePin */
/** @typedef {import('../../lib/authoring-profile.js').ProfileDefinition} ProfileDefinition */
/** @typedef {import('../../lib/authoring-profile.js').Selection} Selection */
/** @typedef {import('../../lib/authoring-profile.js').ProfileState} ProfileState */
/** @typedef {import('../../lib/authoring-profile.js').Delivery} Delivery */
/** @typedef {import('../../lib/authoring-profile.js').DeliveryRefusal} DeliveryRefusal */
/** @typedef {import('../../lib/authoring-profile.js').KeptCheck} KeptCheck */
/**
 * A retained definition as the store keeps it (workbench/authoring-profile v1 retained).
 * @typedef {{
 *   id: string, principalId: string, profile: ProfilePin, definition: ProfileDefinition, retainedAt: string,
 *   source: {draftId: string, checkId: string, runId: string, outputDigest: string},
 * }} Retained
 */
/**
 * The forms a draft's checks are projected with: the grammar's, or one retained definition's (with the definition, null
 * when it is no longer kept), and whether the selection applies: a retained definition's applies while it is the
 * document's profile id and is still kept; when it does not, the grammar's forms are used.
 * @typedef {{source: 'grammar', applicable: boolean} | {source: 'profile', profile: ProfilePin, definition: ProfileDefinition | null, applicable: boolean}} SelectionOf
 */
/**
 * What the author-forms post asks for (workbench/input/author-forms v1).
 * @typedef {{source: 'grammar'} | {source: 'profile', profile: ProfilePin}} Choice
 */
/** @typedef {'forms-selected'|'forms-unchanged'|'forms-unavailable'|'not-found'|'conflict'} SelectDisposition */
/**
 * What became of one answered profile check's delivered definition (workbench/authoring-profile v1 outcome).
 * @typedef {{checkId: string, outcome: 'retained'|'conflict'|'not-kept'|'refused', reason?: DeliveryRefusal, profile?: ProfilePin}} DeliveryOutcome
 */
/** @typedef {'retained'|'already'|'conflict'|'not-kept'} Retention */
/** @typedef {import('./authoring.js').ViewContext} ViewContext */

const PROFILES = /** @type {const} */ ('authoring-profiles');

/**
 * A retained definition's storage key (workbench/authoring-profile v1 documentId): the person's prefix, then the hex of
 * the canonical-json.v1 SHA-256 of {id, revision}.
 * @param {string} principalId @param {{id: string, revision: string}} at
 */
export const profileKey = (principalId, { id, revision }) => `${principalKey(principalId)}.${crypto.createHash('sha256').update(canonicalJson({ id, revision }), 'utf8').digest('hex')}`;

/** @param {{store: ContentStore}} deps */
export function createProfileStore({ store }) {
  /** @param {string} principalId @param {{doc: any} | null} row */
  const owned = (principalId, row) => (row && row.doc.principalId === principalOf(principalId) ? row : null);
  return {
    /** Every retained definition of one person, in key order. @param {string} principalId @returns {Promise<Retained[]>} */
    async list(principalId) {
      const rows = await store.list(PROFILES, { prefix: `${principalKey(principalId)}.` });
      return rows.filter((row) => owned(principalId, row)).map((row) => row.doc);
    },

    /** One retained definition, or null. @param {string} principalId @param {{id: string, revision: string}} at @returns {Promise<Retained | null>} */
    async get(principalId, at) {
      return owned(principalId, await store.get(PROFILES, profileKey(principalId, at)))?.doc ?? null;
    },

    /** Retain a definition, once: ContentConflictError when that id and revision are already kept (never rewritten). @param {Retained} doc */
    async keep(doc) {
      await store.put(PROFILES, doc.id, doc, { ifMatch: null });
    },

    /** Remove one retained definition (pruning past policy authoring.profilesKept). @param {string} principalId @param {{id: string, revision: string}} at */
    async remove(principalId, at) {
      await store.remove(PROFILES, profileKey(principalId, at));
    },
  };
}

/**
 * The retained record one answered check's delivery makes (workbench/authoring-profile v1 retained): the delivery's pin
 * and definition, and where it came from.
 * @param {string} principalId @param {string} draftId @param {KeptCheck} check its evidence kept
 * @param {Delivery} delivery @param {string} at when it is retained
 * @returns {Retained}
 */
const recordOf = (principalId, draftId, check, delivery, at) => {
  const e = /** @type {NonNullable<KeptCheck['evidence']>} */ (check.evidence);
  return {
    id: profileKey(principalId, { id: delivery.profile.id, revision: delivery.profile.revision }),
    principalId: principalOf(principalId),
    profile: delivery.profile,
    definition: delivery.definition,
    retainedAt: at,
    source: { draftId, checkId: check.checkId, runId: e.runId, outputDigest: e.outputDigest },
  };
};

/** Newest retained first; the same instant, the higher revision first. @param {Retained} a @param {Retained} b */
const newestFirst = (a, b) => (a.retainedAt < b.retainedAt ? 1 : a.retainedAt > b.retainedAt ? -1 : b.profile.revision.localeCompare(a.profile.revision, 'en', { numeric: true }));

/**
 * @param {{
 *   store: ContentStore,
 *   docs: import('./authoring-store.js').AuthoringStore,
 *   settle: (principalId: string, draftId: string, change: (doc: any) => any | null) => Promise<'written'|'unchanged'|'not-found'|'conflict'>,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 */
export function createProfiles({ store, docs, settle, policy, logger, now }) {
  const kept = createProfileStore({ store });
  const iso = () => new Date(now()).toISOString();
  /** @param {any} draft @returns {Selection} */
  const selectedOf = (draft) => draft.forms ?? { source: 'grammar' };

  /**
   * The delivery grammar for one draft's checks: a delivery holds it when the retained record it would make validates
   * against workbench/authoring-profile v1 (its pin and definition are the only members that vary).
   * @param {string} principalId @param {string} draftId
   * @returns {(delivery: Delivery, check: KeptCheck) => boolean}
   */
  const grammarFor = (principalId, draftId) => (delivery, check) => validateRetained(recordOf(principalId, draftId, check, delivery, /** @type {any} */ (check.evidence).readAt));

  /**
   * The document a check was asked about: the draft's own at its revision, else the kept revision, or null when that
   * revision is no longer kept.
   * @param {string} principalId @param {any} draft @param {any} check @param {Map<number, Promise<any>>} [cache]
   * @returns {Promise<any | null>}
   */
  async function askedOf(principalId, draft, check, cache = new Map()) {
    if (check.revision === draft.revision) return draft.document;
    if (!cache.has(check.revision)) cache.set(check.revision, docs.revision(principalId, draft.draftId, check.revision).then((r) => r?.document ?? null));
    return cache.get(check.revision);
  }

  /**
   * Room for one more retained definition within policy authoring.profilesKept: the oldest definitions no draft has
   * selected and no unanswered check pinned are dropped first; one in use is never dropped (then there is no room).
   * @param {string} principalId @returns {Promise<boolean>}
   */
  async function room(principalId) {
    const all = await kept.list(principalId);
    const excess = all.length + 1 - policy.authoring.profilesKept;
    if (excess <= 0) return true;
    /** @type {Set<string>} */
    const inUse = new Set();
    for (const { doc } of await docs.list(principalId)) {
      if (doc.forms?.source === 'profile') inUse.add(profileKey(principalId, doc.forms.profile));
      for (const c of doc.checks) if (!c.evidence && c.form?.profile) inUse.add(profileKey(principalId, c.form.profile));
    }
    const unused = all.filter((r) => !inUse.has(r.id)).sort((a, b) => newestFirst(b, a));
    if (unused.length < excess) return false;
    for (const r of unused.slice(0, excess)) await kept.remove(principalId, r.profile);
    return true;
  }

  /**
   * Retain one valid delivery, once: kept now, already kept with the same bytes, another definition already kept under
   * its id and revision (never rewritten), or no room.
   * @param {string} principalId @param {any} draft @param {KeptCheck} check @param {Delivery} delivery
   * @returns {Promise<Retention>}
   */
  async function retain(principalId, draft, check, delivery) {
    const at = { id: delivery.profile.id, revision: delivery.profile.revision };
    /** @param {Retained | null} r @returns {Retention | null} */
    const held = (r) => (r ? (r.profile.digest === delivery.profile.digest ? 'already' : 'conflict') : null);
    const before = held(await kept.get(principalId, at));
    if (before) return before;
    if (!(await room(principalId))) return 'not-kept';
    try {
      await kept.keep(recordOf(principalId, draft.draftId, check, delivery, iso()));
      return 'retained';
    } catch (err) {
      if (err instanceof ContentConflictError) return held(await kept.get(principalId, at)) ?? 'conflict';
      if (err instanceof ContentContractError) return 'not-kept';
      throw err;
    }
  }

  /**
   * The forms a draft's checks are projected with.
   * @param {string} principalId @param {any} draft the draft as read (its forms selection, its document's profile)
   * @returns {Promise<SelectionOf>}
   */
  async function selectionOf(principalId, draft) {
    const selected = selectedOf(draft);
    if (selected.source !== 'profile') return { source: 'grammar', applicable: true };
    const r = await kept.get(principalId, selected.profile);
    const definition = r && samePin(r.profile, selected.profile) ? r.definition : null;
    return { source: 'profile', profile: selected.profile, definition, applicable: !!definition && selected.profile.id === draft.document.profile?.id };
  }

  return {
    store: kept,

    /**
     * A profile check's evidence was just kept (called by ./authoring-evidence.js once per kept evidence of a check whose
     * concern is profile): retain the definition it delivers when the delivery is valid, and select it for this draft
     * when this is the draft's newest answered profile check and the definition is for the document's profile id now.
     * A refusal is not written anywhere: the page derives it from the kept evidence (view).
     * @param {string} principalId @param {any} draft the draft as read @param {any} check @param {import('../../lib/authoring-evidence.js').Evidence} evidence
     * @returns {Promise<void>}
     */
    async onEvidence(principalId, draft, check, evidence) {
      if (check.concern !== 'profile') return;
      const answered = { ...check, evidence };
      const asked = await askedOf(principalId, draft, answered);
      if (!asked) {
        logger.info('authoring profile definition not read', { draftId: draft.draftId, checkId: check.checkId, disposition: 'revision-gone' });
        return;
      }
      const grammar = grammarFor(principalId, draft.draftId);
      const verdict = verdictOf(/** @type {any} */ (evidence), asked.profile?.id, (d) => grammar(d, answered));
      if (!verdict) return;
      if (verdict.ok === false) {
        logger.info('authoring profile definition refused', { draftId: draft.draftId, checkId: check.checkId, disposition: verdict.reason });
        return;
      }
      const retention = await retain(principalId, draft, answered, verdict.delivery);
      logger.info('authoring profile definition', { draftId: draft.draftId, checkId: check.checkId, disposition: retention });
      if (retention !== 'retained' && retention !== 'already') return;
      /** @type {Selection} */
      const next = { source: 'profile', profile: verdict.delivery.profile };
      const done = await settle(principalId, draft.draftId, (d) => {
        const at = d.checks.findIndex((/** @type {any} */ c) => c.checkId === check.checkId);
        // The newest answered profile check decides: an older one's evidence, kept later, never overrides it (nor a
        // choice the person made after it), and a definition of another profile than the document names now applies to nothing.
        if (at < 0 || d.checks.slice(at + 1).some((/** @type {any} */ c) => c.concern === 'profile' && c.evidence?.binding === 'exact')) return null;
        if (next.profile.id !== d.document.profile?.id || sameSelection(selectedOf(d), next)) return null;
        return { ...d, forms: next };
      });
      logger.info('authoring profile forms selected', { draftId: draft.draftId, checkId: check.checkId, disposition: done });
    },

    selectionOf,

    /**
     * One retained definition of the person's, by id and revision, or null.
     * @param {string} principalId @param {{id: string, revision: string}} at
     * @returns {Promise<Retained | null>}
     */
    definitionFor: (principalId, at) => kept.get(principalId, at),

    /**
     * The candidate's profile assessment.
     * @param {any} draft the draft as read @param {{check: any, state: string}[]} drawn its checks as drawn, newest first
     * @param {Retained[]} [retained] the person's retained definitions (the obligations each pin declares)
     * @returns {ProfileState}
     */
    assessmentOf: (draft, drawn, retained = []) => assessmentOf(drawn, draft.candidate.digest, selectedOf(draft), grammarFor(draft.principalId, draft.draftId), retained),

    /**
     * The author-forms post: the draft's forms become the grammar's, or the retained definition chosen (the document's
     * profile id, at the revision and digest the page showed). Draft state only: no revision, the candidate unchanged.
     * @param {string} principalId @param {string} draftId @param {Choice} choice
     * @returns {Promise<{disposition: SelectDisposition}>}
     */
    async select(principalId, draftId, choice) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      /** @type {Selection} */
      let next = { source: 'grammar' };
      if (choice.source === 'profile') {
        const r = choice.profile.id === row.doc.document.profile?.id ? await kept.get(principalId, choice.profile) : null;
        if (!r || !samePin(r.profile, choice.profile)) return { disposition: 'forms-unavailable' };
        next = { source: 'profile', profile: r.profile };
      }
      const done = await settle(principalId, draftId, (d) => (sameSelection(selectedOf(d), next) ? null : { ...d, forms: next, updatedAt: iso() }));
      logger.info('authoring profile forms chosen', { draftId, disposition: done });
      return { disposition: done === 'written' ? 'forms-selected' : done === 'unchanged' ? 'forms-unchanged' : done };
    },

    /**
     * The profile part of the draft's view data (workbench/author/profile v1): the assessment, always present, every
     * accepted assessment marked verified or stale, what became of each answered profile check's delivery, and the
     * selection with the person's retained definitions of the document's profile id, newest first.
     * @param {ViewContext} ctx
     * @returns {Promise<{
     *   profileVerification: ProfileState, profileAssessments: Exclude<ProfileState, {state: 'unresolved'}>[],
     *   profileDeliveries: DeliveryOutcome[],
     *   forms: {selected: Selection, applicable: boolean, why?: 'other-profile'|'not-kept', retained: {profile: ProfilePin, concerns: string[], retainedAt: string}[]},
     * }>}
     */
    async view(ctx) {
      const { principalId, draft } = ctx;
      const selected = selectedOf(draft);
      const profileId = draft.document.profile?.id;
      const all = await kept.list(principalId);
      const grammar = grammarFor(principalId, draft.draftId);
      const assessments = assessmentsOf(ctx.drawn, draft.candidate.digest, selected, grammar, all);
      /** @type {DeliveryOutcome[]} */
      const deliveries = [];
      /** @type {Map<number, Promise<any>>} */
      const revisions = new Map();
      for (const { check } of ctx.drawn) {
        if (check.concern !== 'profile' || check.evidence?.binding !== 'exact') continue;
        const asked = await askedOf(principalId, draft, check, revisions);
        if (!asked) continue;
        const verdict = verdictOf(check.evidence, asked.profile?.id, (d) => grammar(d, check));
        if (!verdict) continue;
        if (verdict.ok === false) {
          deliveries.push({ checkId: check.checkId, outcome: 'refused', reason: verdict.reason, ...(verdict.profile ? { profile: verdict.profile } : {}) });
          continue;
        }
        const pin = verdict.delivery.profile;
        const r = all.find((x) => x.profile.id === pin.id && x.profile.revision === pin.revision);
        deliveries.push({ checkId: check.checkId, outcome: !r ? 'not-kept' : r.profile.digest === pin.digest ? 'retained' : 'conflict', profile: pin });
      }
      const options = profileId === undefined ? [] : all.filter((r) => r.profile.id === profileId).sort(newestFirst);
      /** @type {'other-profile' | 'not-kept' | undefined} */
      const why = selected.source === 'grammar' ? undefined : selected.profile.id !== profileId ? 'other-profile' : options.some((r) => samePin(r.profile, selected.profile)) ? undefined : 'not-kept';
      return {
        profileVerification: assessments[0] ?? { state: 'unresolved' },
        profileAssessments: assessments,
        profileDeliveries: deliveries,
        forms: {
          selected,
          applicable: why === undefined,
          ...(why ? { why } : {}),
          retained: options.map((r) => ({ profile: r.profile, concerns: CHECK_CONCERNS.filter((c) => r.definition.forms?.[c] !== undefined), retainedAt: r.retainedAt })),
        },
      };
    },
  };
}

/** @typedef {ReturnType<typeof createProfiles>} Profiles */
