// @ts-check
/**
 * Capability drafts (docs/capability-authoring-port-assessment.md; Ring 0): a person's own authoring documents under
 * grammar sidefx-capability-authoring v1, each change of meaning a new kept revision with its candidate constructed by
 * src/lib/authoring.js, and the estate checks the person asks for with the estate's evidence bound to the exact
 * candidate. The service the routes (./authoring-admin.js) call:
 *
 *   list, get, revisions, revisionOf    the person's drafts and their kept revisions, keyed by their principal (W6)
 *   create, importDocument, copy        a new draft: empty, from a delivered document held whole to the grammar, or
 *                                       from a revision under a new identity (an explicit mapping; unchecked)
 *   rename, remove                      presentation and deletion: a rename makes no revision
 *   edit, restore                       one change of meaning: a conditional write of the draft and one kept,
 *                                       immutable revision; refused when the form was rendered for an earlier revision
 *   ask                                 one estate check: an OV3 turn proposed in the person's own conversation with the
 *                                       concern's exact request (requests.requestFor) carried as requests.admissionFor
 *                                       says, the form it was projected with pinned (only the person's approval there
 *                                       admits it, W1)
 *   checksOf                            the draft's checks as drawn (evidence.checksOf)
 *
 * Composed of the parts each owner builds (docs/authoring-conformance-plan.md; the conformance build's module split):
 *   requests  ./authoring-requests.js   a check's request, its form, and how it travels
 *   evidence  ./authoring-evidence.js   the checks as drawn, their evidence and its verification
 *   profiles  ./authoring-profiles.js   retained profile definitions, the form selection, the candidate's assessment
 * each with the builder of its part of the draft page's view data (view(ctx), ctx a ViewContext).
 *
 * Handed read functions and the service's proposeTurn only: nothing here admits a run (X2). Nothing here interprets an
 * estate result, judges readiness or claims equivalence: evidence is correlated by the exact request and the candidate
 * digest, or it is not about this candidate. Log lines name drafts, revisions, checks and dispositions only, never a
 * document's words (G7).
 */
import crypto from 'node:crypto';
import { ContentConflictError, ContentContractError } from '../../store/content/documents.js';
import { CHECK_CONCERNS, canonicalDigest, canonicalJson, construct, emptyDocument, namesSupportedGrammar } from '../../lib/authoring.js';
import { evaluateDeclared } from '../../lib/json-schema.js';
import { evaluationProfile } from '../../policy/authoring-evaluation.js';
import { validators as authoringValidators } from '../../generated/workbench-authoring.js';
import { validate as validateDocument } from '../../generated/validators/workbench-authoring-document.js';
import { validate as validateProposal } from '../../generated/validators/workbench-authoring-proposal.js';
import { resolvePointer } from '../../lib/projection.js';
import { project } from '../../lib/authoring-projection.js';
import { createAuthoringStore } from './authoring-store.js';
import { composeAuthoringFlight } from '../../lib/authoring-flight.js';
import { createEvidence } from './authoring-evidence.js';
import { createProfiles } from './authoring-profiles.js';
import { createRequests } from './authoring-requests.js';
import { principalOf } from './store.js';

/** @typedef {import('../../lib/authoring.js').AuthoringDocument} AuthoringDocument */
/** @typedef {import('../../lib/authoring.js').CheckConcern} CheckConcern */
/** @typedef {import('./authoring-store.js').Row} Row */
/**
 * What a change of meaning made of the document, or why it made nothing.
 * @typedef {{document: AuthoringDocument} | {error: string, fields?: string[]}} Change
 */
/**
 * What each part's view builder is handed (src/server/workbench/authoring-admin.js builds it once per draft page, after
 * the checks were read): requests.view, evidence.view and profiles.view each return their part's members of the view
 * data (workbench/author/requests, /checks, /profile v1), and nothing else.
 * @typedef {{
 *   principalId: string,
 *   draft: any,
 *   shown: {revision: number, document: AuthoringDocument, candidate: any},
 *   readOnly: boolean,
 *   drawn: {check: any, state: import('../../lib/authoring-evidence.js').DrawnState}[],
 *   outcomes: Map<string, any>,
 *   words: any,
 *   token: string | null,
 * }} ViewContext
 *   draft: the draft as stored after its checks were read (its forms selection, checks, document and candidate).
 *   shown: the revision the page shows (the draft's own, or a kept one read-only). readOnly: a kept revision is shown, so
 *   no form may change anything. drawn: the draft's checks as drawn, newest first. outcomes: the estate's results drawn
 *   through their outcome views, by check id. words: content/workbench-author. token: the person's bearer (reads only).
 */
/**
 * The proposed turn's request, as the service takes it (src/server/workbench/service.js proposeTurn).
 * @typedef {{conversationId?: string, objective: string, title?: string, attachment?: import('./authoring-requests.js').Attachment, invocation?: any}} TurnRequest
 */

const vocabularyValidator = /** @type {any} */ (authoringValidators).vocabulary;

/** A draft id: a and 12 random base-36 characters (authoring-defs draftId). */
export function newDraftId() {
  return randomId('a', 12);
}
/** @param {string} prefix @param {number} n */
function randomId(prefix, n) {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  return `${prefix}${Array.from(crypto.randomBytes(n), (b) => alphabet[b % 36]).join('')}`;
}

/** Write attempts when a check's evidence or a rename races another write of the same draft. */
const ATTEMPTS = 4;

/**
 * A declared schema held to the vocabulary contract (its generated validator): the places and keywords it refused.
 * An additionalProperties refusal names an unsupported keyword; any other names a supported keyword used wrongly.
 * @param {unknown} schema
 * @returns {import('../../lib/authoring.js').VocabularyVerdict}
 */
export function vocabularyOf(schema) {
  if (vocabularyValidator(schema)) return { ok: true };
  /** @type {Map<string, {pointer: string, keyword: string}>} */
  const found = new Map();
  for (const e of /** @type {any[]} */ (vocabularyValidator.errors ?? [])) {
    if (e.keyword === 'additionalProperties' && e.params?.additionalProperty !== undefined) {
      const u = { pointer: e.instancePath, keyword: String(e.params.additionalProperty).slice(0, 100) };
      found.set(`${u.pointer}|${u.keyword}`, u);
    } else if (e.keyword !== 'anyOf' && e.keyword !== 'type' && e.keyword !== '$ref') {
      const parts = String(e.instancePath).split('/');
      const u = { pointer: parts.slice(0, -1).join('/'), keyword: (parts.at(-1) ?? '').replace(/~1/g, '/').replace(/~0/g, '~').slice(0, 100) };
      found.set(`${u.pointer}|${u.keyword}`, u);
    }
  }
  if (!found.size) found.set('|', { pointer: '', keyword: '' });
  return { ok: false, unsupported: [...found.values()].slice(0, 50) };
}

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore,
 *   policy: import('../../policy/workbench.js').WorkbenchPolicy,
 *   proposeTurn: (principalId: string, req: TurnRequest) => Promise<{disposition: string, conversationId?: string, turnId?: string}>,
 *   conversation: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 *   conversations: (principalId: string) => Promise<any[]>,
 *   invocations: import('./invocations.js').Invocations,
 *   declarations: import('./declarations.js').Declarations,
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: Record<string, unknown>, digest?: string}>) | null,
 *   readScenario?: import('./authoring-evidence.js').ReadScenario | null,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 *   readScenario: the established scenario read with the person's bearer, for an execution-pinned contract's snapshot
 *   (src/server/workbench/authoring-evidence.js); null when the API is off.
 */
export function createAuthoring({ store, policy, proposeTurn, conversation, conversations, invocations, declarations, readOutput, readScenario = null, logger, now }) {
  const docs = createAuthoringStore({ store });
  const bounds = policy.authoring;
  const iso = () => new Date(now()).toISOString();
  /** @type {import('../../lib/authoring.js').Judges} */
  const judges = {
    vocabulary: vocabularyOf,
    evaluate: (schema, instances) => evaluateDeclared(schema, instances, { profile: evaluationProfile, timeoutMs: bounds.evaluationMs }),
  };
  /** Whether a document fits its bound (policy authoring.documentMaxBytes). @param {AuthoringDocument} d */
  const fits = (d) => Buffer.byteLength(canonicalJson(d), 'utf8') <= bounds.documentMaxBytes;

  /** A kept revision of a draft at its current revision. @param {any} doc @param {string} by @param {number} [from] */
  const revisionDoc = (doc, by, from) => ({
    id: `${doc.id}.${doc.revision}`,
    draftId: doc.draftId,
    principalId: doc.principalId,
    revision: doc.revision,
    at: doc.updatedAt,
    by,
    ...(from !== undefined ? { from } : {}),
    ...(by === 'proposal' ? { proposal: doc.proposal } : {}),
    document: doc.document,
    candidate: doc.candidate,
  });

  /** Keep only the newest revisionsKept revisions. @param {any} doc */
  async function prune(doc) {
    const kept = await docs.revisions(doc.principalId, doc.draftId);
    for (const r of kept.slice(0, Math.max(0, kept.length - bounds.revisionsKept))) await docs.removeRevision(doc.principalId, doc.draftId, r.revision);
  }

  /** A new draft at its first revision. @param {string} principalId @param {string} title @param {AuthoringDocument} document @param {number} revision @param {Record<string, unknown>} [origin] */
  const fresh = (principalId, title, document, revision, origin) => {
    const at = iso();
    const principal = principalOf(principalId);
    const draftId = newDraftId();
    return {
      id: `p${principal.replace(/-/g, '')}.${draftId}`,
      draftId,
      principalId: principal,
      title,
      createdAt: at,
      updatedAt: at,
      revision,
      document,
      candidate: construct(document, judges),
      ...(origin ? { origin } : {}),
      checks: [],
    };
  };

  /** Store a new draft and its first kept revision. @param {any} doc @param {string} by */
  async function storeNew(doc, by) {
    await docs.keepRevision(revisionDoc(doc, by));
    await docs.create(doc);
  }

  /** @param {string} principalId */
  const atLimit = async (principalId) => (await docs.list(principalId)).length >= bounds.draftsPerPrincipal;

  /**
   * One conditional rewrite of a draft (presentation or checks), retried while it races another write.
   * @param {string} principalId @param {string} draftId @param {(doc: any) => any | null} change null: nothing to write
   * @returns {Promise<'written'|'unchanged'|'not-found'|'conflict'>}
   */
  async function settle(principalId, draftId, change) {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const row = await docs.get(principalId, draftId);
      if (!row) return 'not-found';
      const next = change(structuredClone(row.doc));
      if (!next) return 'unchanged';
      try {
        await docs.replace(next, row.etag);
        return 'written';
      } catch (err) {
        if (!(err instanceof ContentConflictError)) throw err;
      }
    }
    return 'conflict';
  }

  // The parts (each owner's module), wired to each other: the profiles' selection feeds the requests, the evidence
  // re-reads a kept check's request through the requests and hands a profile check's evidence to the profiles.
  const profiles = createProfiles({ store, docs, settle, policy, logger, now });
  const requests = createRequests({ policy, profiles });
  const evidence = createEvidence({ docs, requests, profiles, conversation, readOutput, readScenario, settle, policy, judges, logger, now });

  return {
    bounds,
    judges,
    requests,
    evidence,
    profiles,

    /** Headless composition from the owner's retained revision. Preparation grants no
     * execution authority; the existing invocation/approval path remains mandatory.
     * @param {string} principalId @param {string} draftId @param {number} revision @param {any} selection
     */
    async composeFlight(principalId, draftId, revision, selection) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found', diagnostics: ['draft'] };
      if (row.doc.revision !== revision) return { disposition: 'stale', diagnostics: ['revision'] };
      return composeAuthoringFlight({ ...selection, document: row.doc.document, candidateRevision: revision }, {
        principalId: principalOf(principalId), judges, projection: bounds.projection, maxBytes: bounds.delivery.admissionMaxBytes,
      });
    },

    /** The whole authorized catalogue supplies selection data. Reading it authorizes no execution.
     * @param {string} principalId @param {string | null} token
     */
    async invocationTargets(principalId, token) {
      if (!token) return { state: 'unavailable', items: [] };
      const catalog = await declarations.catalog(principalId, token);
      if (catalog.state !== 'ok') return { state: 'unavailable', items: [] };
      return { state: 'available', items: [...catalog.rows.values()].map((r) => ({ target: `${r.namespaceId}|${r.capabilityId}`, label: String(r.name ?? r.capabilityId) })) };
    },

    /** Completed approved turns available to this owner, for an ordinary selectable handoff.
     * @param {string} principalId
     */
    async proposalSources(principalId) {
      return (await conversations(principalId)).flatMap((c) => c.turns
        .filter((/** @type {any} */ t) => t.phase === 'completed' && t.approvedAt && t.runId)
        .map((/** @type {any} */ t) => ({ conversationId: c.conversationId, turnId: t.turnId, title: c.title, at: t.approvedAt })))
        .sort((a, b) => b.at.localeCompare(a.at)).slice(0, bounds.proposalsShown);
    },

    /** @param {string} principalId */
    list: (principalId) => docs.list(principalId),

    /** @param {string} principalId @param {string} draftId */
    get: (principalId, draftId) => docs.get(principalId, draftId),

    /** @param {string} principalId @param {string} draftId */
    revisions: (principalId, draftId) => docs.revisions(principalId, draftId),

    /** @param {string} principalId @param {string} draftId @param {number} revision */
    revisionOf: (principalId, draftId, revision) => docs.revision(principalId, draftId, revision),

    /**
     * A new, empty draft (revision 0).
     * @param {string} principalId @param {string} title
     * @returns {Promise<{disposition: 'draft-created', draftId: string} | {disposition: 'limit-drafts'}>}
     */
    async create(principalId, title) {
      if (await atLimit(principalId)) return { disposition: 'limit-drafts' };
      const doc = fresh(principalId, title, emptyDocument(), 0);
      await storeNew(doc, 'new');
      logger.info('authoring draft created', { draftId: doc.draftId });
      return { disposition: 'draft-created', draftId: doc.draftId };
    },

    /**
     * A delivered document, as JSON text, made into a new draft, held whole to the grammar it names: an unsupported
     * grammar is an explicit result, a member the grammar does not declare is refused with its pointer, and nothing is
     * ever dropped to make it fit.
     * @param {string} principalId @param {string} title @param {string} text
     * @returns {Promise<{disposition: 'draft-imported', draftId: string} | {disposition: 'not-json'|'unsupported-grammar'|'too-large'|'limit-drafts'} | {disposition: 'outside-grammar', problems: string[]}>}
     */
    async importDocument(principalId, title, text) {
      if (text.length > bounds.importMaxChars) return { disposition: 'too-large' };
      /** @type {unknown} */
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        return { disposition: 'not-json' };
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { disposition: 'not-json' };
      if (!namesSupportedGrammar(parsed)) return { disposition: 'unsupported-grammar' };
      if (!validateDocument(parsed)) {
        const problems = [...new Set((/** @type {any[]} */ (/** @type {any} */ (validateDocument).errors ?? [])).map((e) => (e.keyword === 'additionalProperties' ? `${e.instancePath}/${String(e.params?.additionalProperty)}` : e.instancePath || '/')))].slice(0, 20);
        return { disposition: 'outside-grammar', problems };
      }
      const document = /** @type {AuthoringDocument} */ (parsed);
      if (!fits(document) || !withinPolicy(document)) return { disposition: 'too-large' };
      if (await atLimit(principalId)) return { disposition: 'limit-drafts' };
      const doc = fresh(principalId, title, document, 1, { kind: 'import', submittedDigest: canonicalDigest(document) });
      await storeNew(doc, 'import');
      logger.info('authoring draft imported', { draftId: doc.draftId });
      return { disposition: 'draft-imported', draftId: doc.draftId };
    },

    /**
     * A new draft from the revision the form showed, under a new identity: the feature's capability id becomes the one
     * given; nothing else is rewritten, and no check is carried over (an edited copy is a new, unchecked candidate).
     * @param {string} principalId @param {string} draftId @param {number} revision @param {string} capabilityId @param {string} title
     * @returns {Promise<{disposition: 'draft-copied', draftId: string} | {disposition: 'not-found'|'stale'|'limit-drafts'|'too-large'}>}
     */
    async copy(principalId, draftId, revision, capabilityId, title) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.revision !== revision) return { disposition: 'stale' };
      if (await atLimit(principalId)) return { disposition: 'limit-drafts' };
      const source = /** @type {AuthoringDocument} */ (row.doc.document);
      const document = structuredClone(source);
      document.feature.capabilityId = capabilityId;
      if (!fits(document)) return { disposition: 'too-large' };
      // The identity mapping, explicit: the source's capability id (when it named one) is what the copy replaced.
      const origin = { kind: 'copy', draftId, revision, candidateDigest: row.doc.candidate.digest, ...(source.feature.capabilityId !== undefined ? { capabilityId: source.feature.capabilityId } : {}) };
      const doc = fresh(principalId, title, document, 1, origin);
      await storeNew(doc, 'copy');
      logger.info('authoring draft copied', { draftId: doc.draftId, from: draftId, revision });
      return { disposition: 'draft-copied', draftId: doc.draftId };
    },

    /**
     * Rename: presentation only, no revision, the candidate untouched.
     * @param {string} principalId @param {string} draftId @param {string} title
     */
    async rename(principalId, draftId, title) {
      const done = await settle(principalId, draftId, (doc) => (doc.title === title ? null : { ...doc, title, updatedAt: iso() }));
      return done === 'written' ? 'draft-renamed' : done === 'unchanged' ? 'draft-unchanged' : done;
    },

    /** Delete a draft and its kept revisions. @param {string} principalId @param {string} draftId */
    async remove(principalId, draftId) {
      const row = await docs.get(principalId, draftId);
      if (!row) return 'not-found';
      for (const r of await docs.revisions(principalId, draftId)) await docs.removeRevision(principalId, draftId, r.revision);
      await docs.remove(principalId, draftId);
      logger.info('authoring draft deleted', { draftId });
      return 'draft-deleted';
    },

    /**
     * One change of meaning, at the revision the form showed: the document the change makes, its candidate constructed
     * anew, a conditional write of the draft and one kept revision. An edit that changes nothing makes no revision.
     * @param {string} principalId @param {string} draftId @param {number} revision @param {string} by
     * @param {(document: AuthoringDocument) => Change} change @param {number} [from] a restore's source revision
     * @param {any} [proposal] the exact reviewed proposal whose application is being recorded
     * @returns {Promise<{disposition: 'draft-saved'|'draft-unchanged'|'draft-restored'|'case-removed'|'stale'|'not-found'|'conflict'|'too-large', revision?: number} | {disposition: 'invalid', fields: string[]}>}
     */
    async edit(principalId, draftId, revision, by, change, from, proposal) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.revision !== revision) return { disposition: 'stale' };
      if (by === 'proposal' && (!proposal || canonicalJson(row.doc.proposal) !== canonicalJson(proposal))) return { disposition: 'stale' };
      const made = change(structuredClone(row.doc.document));
      if ('error' in made) return { disposition: 'invalid', fields: made.fields ?? [] };
      const document = made.document;
      if (!validateDocument(document)) return { disposition: 'invalid', fields: ['document'] };
      if (canonicalJson(document) === canonicalJson(row.doc.document)) return { disposition: 'draft-unchanged' };
      if (!fits(document) || !withinPolicy(document)) return { disposition: 'too-large' };
      const doc = { ...row.doc, revision: row.doc.revision + 1, updatedAt: iso(), document, candidate: construct(document, judges) };
      try {
        await docs.keepRevision(revisionDoc(doc, by, from));
        await docs.replace(doc, row.etag);
      } catch (err) {
        if (err instanceof ContentConflictError) return { disposition: 'conflict' };
        if (err instanceof ContentContractError) return { disposition: 'too-large' };
        throw err;
      }
      await prune(doc);
      logger.info('authoring draft revised', { draftId, revision: doc.revision, by });
      return { disposition: by === 'restore' ? 'draft-restored' : by === 'case-remove' ? 'case-removed' : 'draft-saved', revision: doc.revision };
    },

    /**
     * Read a delivered document from an owned, explicitly approved run. Staging changes no meaning and admits nothing.
     * The pointer selects data, never executable code. Provenance comes from the authorized read, not the payload.
     * @param {string} principalId @param {string} draftId @param {number} revision
     * @param {{conversationId: string, turnId: string, pointer: string, encoding?: string}} source @param {string | null} token
     */
    async reviewProposal(principalId, draftId, revision, source, token) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.revision !== revision) return { disposition: 'stale' };
      if (!token || !readOutput) return { disposition: 'proposal-unavailable' };
      const conv = await conversation(principalId, source.conversationId, token);
      const turn = conv?.turns?.find((/** @type {any} */ t) => t.turnId === source.turnId);
      if (!turn?.approvedAt || !turn.runId || turn.phase !== 'completed') return { disposition: 'proposal-unavailable' };
      const read = await readOutput({ runId: turn.runId, token });
      if (read.kind !== 'output' || !read.output || !read.digest) return { disposition: 'proposal-unavailable' };
      let document = resolvePointer(read.output, source.pointer);
      if (source.encoding === 'json') {
        if (typeof document !== 'string') return { disposition: 'proposal-invalid' };
        try { document = JSON.parse(document); } catch { return { disposition: 'proposal-invalid' }; }
      }
      if (!validateDocument(document)) return { disposition: 'proposal-invalid' };
      const proposed = /** @type {AuthoringDocument} */ (document);
      if (!fits(proposed) || !withinPolicy(proposed)) return { disposition: 'too-large' };
      const proposal = {
        target: { revision, candidateDigest: row.doc.candidate.digest }, document: proposed,
        digest: canonicalDigest(proposed), receivedAt: iso(),
        source: { ...source, runId: turn.runId, outputDigest: read.digest },
      };
      if (!validateProposal(proposal)) return { disposition: 'proposal-invalid' };
      try {
        await docs.replace({ ...row.doc, proposal }, row.etag);
      } catch (err) {
        if (err instanceof ContentConflictError) return { disposition: 'conflict' };
        throw err;
      }
      return { disposition: 'proposal-reviewed' };
    },

    /** Apply exactly the staged document through the same edit/revision path as a human edit.
     * @param {string} principalId @param {string} draftId @param {number} revision @param {string} digest
     */
    async applyProposal(principalId, draftId, revision, digest) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      const p = row.doc.proposal;
      if (!p || !validateProposal(p)) return { disposition: 'proposal-unavailable' };
      if (p.digest !== digest || canonicalDigest(p.document) !== digest || p.target.revision !== revision || row.doc.revision !== revision || p.target.candidateDigest !== row.doc.candidate.digest) return { disposition: 'stale' };
      return this.edit(principalId, draftId, revision, 'proposal', () => ({ document: structuredClone(p.document) }), undefined, p);
    },

    /**
     * One estate check of one concern of the candidate as it stands: an OV3 turn proposed in the draft's own
     * conversation (a new one the first time, or when it can take no more turns), carrying the concern's exact request as
     * requests.admissionFor says (refused whole when it does not fit, never cut), and the check kept with the candidate
     * and request digests it was asked about and the form the request was projected with.
     * @param {string} principalId @param {string} draftId @param {number} revision @param {CheckConcern} concern
     * @param {any} words content/workbench-author (requests.admissionFor reads draft.delivery and draft.concerns)
     * @param {string | null} [token]
     * @param {{target: string, inputContract: string, pointer: string, encoding: string}} [selected]
     * @returns {Promise<{disposition: 'check-asked', conversationId: string} | {disposition: string}>}
     */
    async ask(principalId, draftId, revision, concern, words, token = null, selected) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.revision !== revision) return { disposition: 'stale' };
      if (!CHECK_CONCERNS.includes(concern)) return { disposition: 'not-found' };
      const request = await requests.requestFor(principalId, row.doc, concern);
      const delivery = await requests.admissionFor(principalId, request, words);
      if (!request.projected || (!selected && !delivery.fits)) return { disposition: 'check-too-large' };
      let invocation;
      if (selected) {
        if (!token) return { disposition: 'needs-identity' };
        const [namespaceId, capabilityId] = selected.target.split('|');
        const value = selected.encoding === 'text' ? request.text : JSON.parse(request.text);
        const payload = selected.pointer === '' ? value : project({ document: value, candidate: {} }, [{ from: '/document', to: selected.pointer }], { ...policy.authoring.projection, outputMaxBytes: policy.authoring.delivery.admissionMaxBytes }).value;
        if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return { disposition: 'invocation-invalid' };
        const prepared = await invocations.prepare({ namespaceId, capabilityId, inputContract: selected.inputContract, payload }, token);
        if (prepared.disposition !== 'prepared') return { disposition: prepared.disposition === 'too-large' ? 'check-too-large' : prepared.disposition === 'invalid-input' ? 'invocation-invalid' : 'invocation-unavailable' };
        invocation = prepared.invocation;
      }
      /** @type {TurnRequest} */
      const turn = { objective: invocation ? words.draft.invocation.objective : delivery.objective, title: delivery.title, ...(delivery.attachment ? { attachment: delivery.attachment } : {}), ...(invocation ? { invocation } : {}) };
      let proposed = await proposeTurn(principalId, { ...(row.doc.conversationId ? { conversationId: row.doc.conversationId } : {}), ...turn });
      if (row.doc.conversationId && (proposed.disposition === 'not-found' || proposed.disposition === 'limit-turns')) proposed = await proposeTurn(principalId, turn);
      if (proposed.disposition !== 'proposed' || !proposed.conversationId || !proposed.turnId) {
        return { disposition: proposed.disposition === 'limit-conversations' ? 'limit-checks' : proposed.disposition === 'busy' ? 'busy' : 'conflict' };
      }
      const check = {
        checkId: randomId('k', 10),
        concern,
        revision,
        candidateDigest: row.doc.candidate.digest,
        requestDigest: request.digest,
        form: request.form,
        conversationId: proposed.conversationId,
        turnId: proposed.turnId,
        requestedAt: iso(),
        ...(invocation ? { invocation } : {}),
      };
      const done = await settle(principalId, draftId, (doc) => ({ ...doc, conversationId: proposed.conversationId, checks: [...doc.checks, check].slice(-bounds.checksKept) }));
      if (done !== 'written') return { disposition: done === 'not-found' ? 'not-found' : 'conflict' };
      logger.info('authoring check asked', { draftId, checkId: check.checkId, concern, revision, conversationId: proposed.conversationId, turnId: proposed.turnId });
      return { disposition: 'check-asked', conversationId: proposed.conversationId };
    },

    /**
     * The draft's checks as drawn, newest first (./authoring-evidence.js checksOf: the turn's phase from the person's
     * conversation, and once its run has an output, the estate's evidence, read once with the person's own bearer and
     * kept with the check). Opening the page reads; it never admits (X2).
     * @param {string} principalId @param {any} doc the draft as read @param {string | null} token the person's bearer
     */
    checksOf: (principalId, doc, token) => evidence.checksOf(principalId, doc, token),
  };

  /** Whether a document stays within the policy's counts. @param {AuthoringDocument} d */
  function withinPolicy(d) {
    return (
      d.feature.inquiries.length <= bounds.inquiriesMax &&
      [d.feature.intent, d.feature.outcome, d.feature.scenario.given, d.feature.scenario.when, d.feature.scenario.then, ...d.feature.inquiries].every((l) => l === undefined || [...l].length <= bounds.lineMaxChars) &&
      d.contracts.variants.length <= bounds.variantsMax &&
      d.proof.cases.length <= bounds.casesMax &&
      d.mechanic.references.length <= bounds.referencesMax &&
      (!d.mechanic.source || [...d.mechanic.source.text].length <= bounds.sourceMaxChars)
    );
  }
}

/** @typedef {ReturnType<typeof createAuthoring>} Authoring */
