// @ts-check
/**
 * Retained profile definitions and the draft's request form selection (docs/authoring-conformance-plan.md 6.3, 6.5;
 * Ring 0): the person's retained definitions (collection `authoring-profiles`, contract workbench/authoring-profile v1,
 * written once, create-only, keyed p<principal>.<id digest>), reusable by all their drafts, and the hooks the drafts'
 * service and its evidence call:
 *
 *   onEvidence     a profile check's evidence was just kept: retain its delivery when it is a valid one (PR)
 *   selectionOf    the forms a draft's checks are projected with: the grammar's, or one retained definition's, and
 *                  whether that applies to the document's profile id (used by ./authoring-requests.js)
 *   definitionFor  one retained definition by id and revision, or null (used by ./authoring-evidence.js for declared
 *                  obligations and the subject's profile digest)
 *   assessmentOf   the candidate's profile assessment (workbench/authoring-verification v1 profileState)
 *   select         the author-forms post: switch to the grammar's forms or another retained revision of the document's
 *                  profile id
 *   view           the profile part's members of the draft's view data (workbench/author/profile v1)
 *
 * The PR track fills onEvidence, selectionOf, assessmentOf and select. Until then nothing is retained, every draft uses
 * the grammar's forms, and every candidate is unresolved: the truthful states before any profile check is verified.
 * Every key starts with the person's principal, from the signed-in session, never from the request; a record whose own
 * principal differs from its key's is never returned (W6).
 */
import crypto from 'node:crypto';
import { canonicalJson } from '../../lib/authoring.js';
import { assessmentOf } from '../../lib/authoring-profile.js';
import { principalKey, principalOf } from './store.js';

/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */
/** @typedef {import('../../lib/authoring-profile.js').ProfilePin} ProfilePin */
/** @typedef {import('../../lib/authoring-profile.js').ProfileDefinition} ProfileDefinition */
/** @typedef {import('../../lib/authoring-profile.js').Selection} Selection */
/** @typedef {import('../../lib/authoring-profile.js').ProfileState} ProfileState */
/**
 * A retained definition as the store keeps it (workbench/authoring-profile v1 retained).
 * @typedef {{
 *   id: string, principalId: string, profile: ProfilePin, definition: ProfileDefinition, retainedAt: string,
 *   source: {draftId: string, checkId: string, runId: string, outputDigest: string},
 * }} Retained
 */
/**
 * The forms a draft's checks are projected with: the grammar's, or one retained definition's (with the definition), and
 * whether the selection applies to the document's profile id (when it does not, the grammar's forms are used).
 * @typedef {{source: 'grammar', applicable: boolean} | {source: 'profile', profile: ProfilePin, definition: ProfileDefinition | null, applicable: boolean}} SelectionOf
 */
/**
 * What the author-forms post asks for (workbench/input/author-forms v1).
 * @typedef {{source: 'grammar'} | {source: 'profile', profile: ProfilePin}} Choice
 */
/** @typedef {'forms-selected'|'forms-unchanged'|'forms-unavailable'|'not-found'|'conflict'} SelectDisposition */
/** @typedef {import('./authoring-requests.js').ViewContext} ViewContext */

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
  void settle;
  void policy;
  void logger;
  void now;
  /** @param {any} draft @returns {Selection} */
  const selectedOf = (draft) => draft.forms ?? { source: 'grammar' };

  return {
    store: kept,

    /**
     * A profile check's evidence was just kept (called by ./authoring-evidence.js once per kept evidence of a check whose
     * concern is profile): retain the definition it delivers when the delivery is valid, and select it for this draft.
     * @param {string} principalId @param {any} draft the draft as read @param {any} check @param {import('../../lib/authoring-evidence.js').Evidence} evidence
     * @returns {Promise<void>}
     */
    async onEvidence(principalId, draft, check, evidence) {
      void principalId;
      void draft;
      void check;
      void evidence;
    },

    /**
     * The forms a draft's checks are projected with.
     * @param {string} principalId @param {any} draft the draft as read (its forms selection, its document's profile)
     * @returns {Promise<SelectionOf>}
     */
    async selectionOf(principalId, draft) {
      void principalId;
      void draft;
      return { source: 'grammar', applicable: true };
    },

    /**
     * One retained definition of the person's, by id and revision, or null.
     * @param {string} principalId @param {{id: string, revision: string}} at
     * @returns {Promise<Retained | null>}
     */
    definitionFor: (principalId, at) => kept.get(principalId, at),

    /**
     * The candidate's profile assessment.
     * @param {any} draft the draft as read @param {{check: any, state: string}[]} drawn its checks as drawn, newest first
     * @returns {ProfileState}
     */
    assessmentOf: (draft, drawn) => assessmentOf(drawn, draft.candidate.digest, selectedOf(draft)),

    /**
     * The author-forms post: the draft's forms become the grammar's, or the retained definition chosen (the document's
     * profile id, at the revision and digest the page showed). Draft state only: no revision, the candidate unchanged.
     * @param {string} principalId @param {string} draftId @param {Choice} choice
     * @returns {Promise<{disposition: SelectDisposition}>}
     */
    async select(principalId, draftId, choice) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      // Until a selection is kept, every draft uses the grammar's forms: choosing them changes nothing.
      return { disposition: choice.source === 'grammar' && selectedOf(row.doc).source === 'grammar' ? 'forms-unchanged' : 'forms-unavailable' };
    },

    /**
     * The profile part of the draft's view data (workbench/author/profile v1): the assessment, always present, and the
     * selection with the person's retained definitions of the document's profile id, newest first.
     * @param {ViewContext} ctx
     * @returns {Promise<{profileVerification: ProfileState, forms: {selected: Selection, applicable: boolean, retained: ProfilePin[]}}>}
     */
    async view(ctx) {
      const selected = selectedOf(ctx.draft);
      const profileId = ctx.draft.document.profile?.id;
      const retained = profileId === undefined ? [] : (await kept.list(ctx.principalId)).filter((r) => r.profile.id === profileId).sort((a, b) => (a.retainedAt < b.retainedAt ? 1 : a.retainedAt > b.retainedAt ? -1 : 0)).map((r) => r.profile);
      return {
        profileVerification: assessmentOf(ctx.drawn, ctx.draft.candidate.digest, selected),
        forms: { selected, applicable: selected.source === 'grammar' || selected.profile.id === profileId, retained },
      };
    },
  };
}

/** @typedef {ReturnType<typeof createProfiles>} Profiles */
