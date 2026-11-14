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
 *                                       concern's exact request text (only the person's approval there admits it, W1)
 *   checksOf                            the draft's checks as drawn: the turn's phase from the person's conversation and,
 *                                       once its run has an output, the estate's evidence read once through the
 *                                       established readRunOutput with the person's own bearer and kept with the check
 *
 * Handed read functions and the service's proposeTurn only: nothing here admits a run (X2). Nothing here interprets an
 * estate result, judges readiness or claims equivalence: evidence is bound by the exact request text and the candidate
 * digest, or it is not about this candidate. Log lines name drafts, revisions, checks and dispositions only, never a
 * document's words (G7).
 */
import crypto from 'node:crypto';
import { ContentConflictError, ContentContractError } from '../../store/content/documents.js';
import { CHECK_CONCERNS, bindingOf, canonicalDigest, canonicalJson, construct, emptyDocument, evidenceState, namesSupportedGrammar, requestOf, sha256 } from '../../lib/authoring.js';
import { evaluateDeclared } from '../../lib/json-schema.js';
import { schemas as authoringSchemas, validators as authoringValidators } from '../../generated/workbench-authoring.js';
import { validate as validateDocument } from '../../generated/validators/workbench-authoring-document.js';
import { createAuthoringStore } from './authoring-store.js';
import { principalOf } from './store.js';

/** @typedef {import('../../lib/authoring.js').AuthoringDocument} AuthoringDocument */
/** @typedef {import('../../lib/authoring.js').CheckConcern} CheckConcern */
/** @typedef {import('./authoring-store.js').Row} Row */
/**
 * What a change of meaning made of the document, or why it made nothing.
 * @typedef {{document: AuthoringDocument} | {error: string, fields?: string[]}} Change
 */

/** The vocabulary contract's keywords: the one list of what the evaluator evaluates. */
const KEYWORDS = Object.freeze(Object.keys(/** @type {any} */ (authoringSchemas).vocabulary.$defs.object.properties));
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
 *   proposeTurn: (principalId: string, req: {conversationId?: string, objective: string, title?: string}) => Promise<{disposition: string, conversationId?: string, turnId?: string}>,
 *   conversation: (principalId: string, conversationId: string, token: string | null) => Promise<any | null>,
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: Record<string, unknown>, digest?: string}>) | null,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 */
export function createAuthoring({ store, policy, proposeTurn, conversation, readOutput, logger, now }) {
  const docs = createAuthoringStore({ store });
  const bounds = policy.authoring;
  const iso = () => new Date(now()).toISOString();
  /** @type {import('../../lib/authoring.js').Judges} */
  const judges = {
    vocabulary: vocabularyOf,
    evaluate: (schema, instances) => evaluateDeclared(schema, instances, { keywords: KEYWORDS, timeoutMs: bounds.evaluationMs }),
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

  return {
    bounds,
    judges,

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
     * @returns {Promise<{disposition: 'draft-saved'|'draft-unchanged'|'draft-restored'|'case-removed'|'stale'|'not-found'|'conflict'|'too-large', revision?: number} | {disposition: 'invalid', fields: string[]}>}
     */
    async edit(principalId, draftId, revision, by, change, from) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.revision !== revision) return { disposition: 'stale' };
      const made = change(structuredClone(row.doc.document));
      if ('error' in made) return { disposition: 'invalid', fields: made.fields ?? [] };
      const document = made.document;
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
     * One estate check of one concern of the candidate as it stands: an OV3 turn proposed in the draft's own
     * conversation (a new one the first time, or when it can take no more turns), carrying the concern's exact request
     * text in the objective, and the check kept with the candidate and request digests it was asked about.
     * @param {string} principalId @param {string} draftId @param {number} revision @param {CheckConcern} concern
     * @param {{objective: string, title: string, concern: string}} words content/workbench-author draft.checks
     * @returns {Promise<{disposition: 'check-asked', conversationId: string} | {disposition: string}>}
     */
    async ask(principalId, draftId, revision, concern, words) {
      const row = await docs.get(principalId, draftId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.revision !== revision) return { disposition: 'stale' };
      if (!CHECK_CONCERNS.includes(concern)) return { disposition: 'not-found' };
      const request = requestOf(row.doc.document, concern);
      const objective = words.objective.split('{concern}').join(words.concern).split('{request}').join(request.text);
      if ([...objective].length > policy.limits.objectiveMaxChars) return { disposition: 'check-too-large' };
      let proposed = await proposeTurn(principalId, { ...(row.doc.conversationId ? { conversationId: row.doc.conversationId } : {}), objective, title: words.title });
      if (row.doc.conversationId && (proposed.disposition === 'not-found' || proposed.disposition === 'limit-turns')) proposed = await proposeTurn(principalId, { objective, title: words.title });
      if (proposed.disposition !== 'proposed' || !proposed.conversationId || !proposed.turnId) {
        return { disposition: proposed.disposition === 'limit-conversations' ? 'limit-checks' : proposed.disposition === 'busy' ? 'busy' : 'conflict' };
      }
      const check = {
        checkId: randomId('k', 10),
        concern,
        revision,
        candidateDigest: row.doc.candidate.digest,
        requestDigest: request.digest,
        conversationId: proposed.conversationId,
        turnId: proposed.turnId,
        requestedAt: iso(),
      };
      const done = await settle(principalId, draftId, (doc) => ({ ...doc, conversationId: proposed.conversationId, checks: [...doc.checks, check].slice(-bounds.checksKept) }));
      if (done !== 'written') return { disposition: done === 'not-found' ? 'not-found' : 'conflict' };
      logger.info('authoring check asked', { draftId, checkId: check.checkId, concern, revision, conversationId: proposed.conversationId, turnId: proposed.turnId });
      return { disposition: 'check-asked', conversationId: proposed.conversationId };
    },

    /**
     * The draft's checks as drawn, newest first: each with its state, and once its run has an output, the estate's
     * evidence, read once through readRunOutput with the person's own bearer and kept with the check. The request text
     * a check is held to is recomputed from the kept revision it was asked about, and must hash to the digest the check
     * kept: a check whose revision is no longer kept keeps what it has. Opening the page reads; it never admits (X2).
     * @param {string} principalId @param {any} doc the draft as read @param {string | null} token the person's bearer
     * @returns {Promise<{check: any, state: string}[]>}
     */
    async checksOf(principalId, doc, token) {
      /** @type {{check: any, state: string}[]} */
      const out = [];
      /** @type {Map<string, any>} */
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
      }
      return out;
    },
  };

  /**
   * The estate's evidence for one check from its run's output, or undefined when the run has none to read (nothing is
   * kept: it ended without an answer), or 'unreadable' when it could not be read just now.
   * @param {string} principalId @param {any} doc @param {any} check @param {string} runId @param {string} token
   */
  async function evidenceFor(principalId, doc, check, runId, token) {
    const read = await /** @type {NonNullable<typeof readOutput>} */ (readOutput)({ runId, token });
    if (read.kind === 'not-found') return undefined;
    if (read.kind !== 'output' || !read.output || !read.digest) return 'unreadable';
    // The run's output as the API answered it for this run (the client refuses an answer about another run: H4).
    const output = /** @type {Record<string, any>} */ (read.output);
    const asked = check.revision === doc.revision ? doc : await docs.revision(principalId, doc.draftId, check.revision);
    if (!asked) return undefined;
    const request = requestOf(asked.document, check.concern);
    if (request.digest !== check.requestDigest) return undefined;
    const found = bindingOf(output, request.text);
    /** @type {Record<string, unknown>} */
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
