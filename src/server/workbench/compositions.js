// @ts-check
/**
 * The Capability Composer's compositions (docs/capability-composer-plan.md 7.1 and 7.3; Ring 0): a person's own stored
 * documents, each a candidate (the meaning) apart from its layout (CC2), changed only by the person's posts.
 *
 *   list, get                      the person's compositions, keyed by their principal (CC12)
 *   create, rename, duplicate, remove   the document (CD18)
 *   changeMeaning                  one change of meaning: a conditional write of the composition and one kept, immutable
 *                                  revision (CC6), with the undo history; refused when the form was rendered for an
 *                                  earlier revision; integrity checked before the write (src/lib/composition.js)
 *   changeLayout                   one change of layout: the layout's own revision, the candidate untouched (CC2)
 *   dismissProposal                what the person did with an OV3 proposal: dismissed (CC9); a part applied is recorded
 *                                  by the change that applies it, in the same write (changeLayout, changeMeaning)
 *   resolveCard                    a capability as this person's own validated catalog and details reads answer it
 *                                  (CC3), never from the request
 *   applyDerived                   a composition derived from a run, by reference: its capability cards and the run it
 *                                  names (docs/composition-lifecycle.md 2.3)
 *
 * This module is handed reads only (the declarations' cached catalog and details reads): it cannot reach an admission
 * (CC1, X2 by injection). It never judges a binding (CC4), never orders execution (CC8) and never invents a conversion
 * (CC6). Log lines name composition, card and binding ids and dispositions only (CC15).
 */
import crypto from 'node:crypto';
import { ContentConflictError } from '../../store/content/documents.js';
import { emptyCandidate, emptyLayout, integrityProblems, moveTo, nextIds, pruned, refused, revised } from '../../lib/composition.js';
import { freeSpot } from '../../lib/canvas-layout.js';
import { createComposeStore } from './compose-store.js';
import { principalOf } from './store.js';

/** @typedef {import('../../lib/composition.js').Candidate} Candidate */
/** @typedef {import('../../lib/composition.js').Layout} Layout */
/** @typedef {import('../../lib/composition.js').Card} Card */
/** @typedef {import('../../lib/composition.js').Refusal} Refusal */
/** @typedef {import('./compose-store.js').Row} Row */
/**
 * What one change of meaning produced: the next candidate (made by src/lib/composition.js, so its digest is its own),
 * and optionally the counters it minted from, the layout it implies (a placed card's first position), the undo history
 * to keep (undo, redo and restore keep their own), the subject and reference the kept revision names when only the
 * change knows them (the card or binding it minted; the kept revision undo or redo returned to), and anything the caller
 * wants back (dropped bindings).
 * @typedef {{candidate: Candidate, layout?: Layout, counters?: {card: number, binding: number}, history?: {undo: number[], redo: number[]}, subject?: string, ref?: Record<string, unknown>, extra?: Record<string, unknown>}} MeaningChange
 * @typedef {{by: 'edit'|'remedy'|'proposal', intent: string, subject?: string, ref?: Record<string, unknown>}} RevisionMeta
 */

/** A composition id: m and 12 random base-36 characters (compose-defs compositionId). */
export function newCompositionId() {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  return `m${Array.from(crypto.randomBytes(12), (b) => alphabet[b % 36]).join('')}`;
}

/** Write attempts when a layout or title change races a change of meaning on the same composition. */
const ATTEMPTS = 4;
/** The definition digest a card pins (compose-defs definitionDigest). */
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** A declaration's revision as a card keeps it (compose-defs capability.revision). */
const REVISION = /^[A-Za-z0-9][A-Za-z0-9:._+/=-]{0,39}$/;

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore,
 *   declarations: import('./declarations.js').Declarations,
 *   policy: import('../../policy/workbench.js').ComposePolicy,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps
 */
export function createCompositions({ store, declarations, policy, logger, now }) {
  const docs = createComposeStore({ store });
  const iso = () => new Date(now()).toISOString();
  const bounds = { cardsMax: policy.cardsMax, bindingsMax: policy.bindingsMax };
  const layoutBounds = { grid: policy.grid, card: policy.card };

  /** The first kept revision of a new composition. @param {any} doc @param {RevisionMeta} meta */
  const revisionDoc = (doc, meta) => ({
    id: `${doc.id}.${doc.candidate.revision}`,
    compositionId: doc.compositionId,
    principalId: doc.principalId,
    at: doc.updatedAt,
    by: meta.by,
    intent: meta.intent,
    ...(meta.subject ? { subject: meta.subject } : {}),
    ...(meta.ref ? { ref: meta.ref } : {}),
    candidate: doc.candidate,
  });

  /** Keep only the newest revisionsKept revisions, and only history entries that are still kept. @param {any} doc */
  async function prune(doc) {
    const kept = await docs.revisions(doc.principalId, doc.compositionId);
    const extra = kept.length - policy.revisionsKept;
    for (const r of kept.slice(0, Math.max(0, extra))) await docs.removeRevision(doc.principalId, doc.compositionId, r.candidate.revision);
  }

  /** A new composition document. @param {string} principalId @param {string} title @param {string} compositionId */
  const fresh = (principalId, title, compositionId) => {
    const at = iso();
    const principal = principalOf(principalId);
    return {
      id: `p${principal.replace(/-/g, '')}.${compositionId}`,
      compositionId,
      principalId: principal,
      title,
      createdAt: at,
      updatedAt: at,
      counters: { card: 0, binding: 0 },
      history: { undo: [], redo: [] },
      candidate: emptyCandidate(),
      layout: emptyLayout(),
    };
  };

  /** Store a new composition and its revision 0. @param {any} doc @param {RevisionMeta} meta */
  async function store0(doc, meta) {
    await docs.keepRevision(revisionDoc(doc, meta));
    await docs.create(doc);
  }

  /**
   * The composition's record of what the person did with OV3's proposals (workbench/composition v3 proposals, CC9), with
   * `change` merged into the entry for `turn`: that entry becomes the newest, and only the newest proposalsKept are kept.
   * A finished turn is never rewritten (W5): what became of its proposal is the composition's.
   * @param {any[] | undefined} proposals @param {string} turn @param {Record<string, unknown>} change
   */
  const disposed = (proposals, turn, change) => {
    const was = (proposals ?? []).find((p) => p.turn === turn);
    return [...(proposals ?? []).filter((p) => p.turn !== turn), { ...(was ?? { turn }), ...change }].slice(-policy.proposalsKept);
  };

  return {
    store: docs,

    /** Every composition of one person, newest change first. @param {string} principalId @returns {Promise<any[]>} */
    async list(principalId) {
      return (await docs.list(principalId)).map((r) => r.doc).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    },

    /** One person's composition, or null. @param {string} principalId @param {string} compositionId @returns {Promise<Row | null>} */
    get: (principalId, compositionId) => docs.get(principalId, compositionId),

    /**
     * Start a composition: an empty candidate and layout (an empty composition is a composition, 4.3).
     * @param {string} principalId @param {string} title
     * @returns {Promise<{disposition: 'composition-created', compositionId: string} | {disposition: 'limit-compositions'}>}
     */
    async create(principalId, title) {
      if ((await docs.list(principalId)).length >= policy.compositionsPerPrincipal) return { disposition: 'limit-compositions' };
      const doc = fresh(principalId, title, newCompositionId());
      await store0(doc, { by: 'edit', intent: 'new' });
      logger.info('workbench composition created', { compositionId: doc.compositionId, disposition: 'composition-created' });
      return { disposition: 'composition-created', compositionId: doc.compositionId };
    },

    /**
     * Rename: a document edit; neither the candidate nor the layout changes.
     * @param {string} principalId @param {string} compositionId @param {string} title
     * @returns {Promise<'composition-renamed'|'unchanged'|'not-found'|'conflict'>}
     */
    async rename(principalId, compositionId, title) {
      const row = await docs.get(principalId, compositionId);
      if (!row) return 'not-found';
      if (row.doc.title === title) return 'unchanged';
      try {
        await docs.replace({ ...row.doc, title, updatedAt: iso() }, row.etag);
      } catch (err) {
        if (err instanceof ContentConflictError) return 'conflict';
        throw err;
      }
      logger.info('workbench composition renamed', { compositionId, disposition: 'composition-renamed' });
      return 'composition-renamed';
    },

    /**
     * Duplicate: the same candidate and layout under a new id; its revision 0 names the original. The copy keeps no
     * check and no conversation: both were about the original.
     * @param {string} principalId @param {string} compositionId @param {string} title
     * @returns {Promise<{disposition: 'composition-duplicated', compositionId: string} | {disposition: 'limit-compositions'|'not-found'}>}
     */
    async duplicate(principalId, compositionId, title) {
      const row = await docs.get(principalId, compositionId);
      if (!row) return { disposition: 'not-found' };
      if ((await docs.list(principalId)).length >= policy.compositionsPerPrincipal) return { disposition: 'limit-compositions' };
      const doc = fresh(principalId, title, newCompositionId());
      doc.counters = { ...row.doc.counters };
      doc.candidate = { ...structuredClone(row.doc.candidate), revision: 0 };
      doc.layout = { ...structuredClone(row.doc.layout), revision: 0 };
      await store0(doc, { by: 'edit', intent: 'duplicate', ref: { compositionId, revision: row.doc.candidate.revision } });
      logger.info('workbench composition duplicated', { compositionId: doc.compositionId, from: compositionId, disposition: 'composition-duplicated' });
      return { disposition: 'composition-duplicated', compositionId: doc.compositionId };
    },

    /**
     * Delete a composition and its kept revisions. Its conversation stays, as any conversation does.
     * @param {string} principalId @param {string} compositionId
     * @returns {Promise<'composition-deleted'|'not-found'>}
     */
    async remove(principalId, compositionId) {
      const row = await docs.get(principalId, compositionId);
      if (!row) return 'not-found';
      for (const r of await docs.revisions(principalId, compositionId)) await docs.removeRevision(principalId, compositionId, r.candidate.revision);
      await docs.remove(principalId, compositionId);
      logger.info('workbench composition deleted', { compositionId, disposition: 'composition-deleted' });
      return 'composition-deleted';
    },

    /**
     * One change of meaning (7.5): `change` makes the next candidate from the composition as stored. Refused (conflict)
     * when the form was rendered for another candidate revision (`at`), so nothing is applied to a candidate the person
     * did not see. The revision is kept first (create-only), then the composition is written conditionally; a layout or
     * title change in between is retried on the fresh document, so the kept revision and the composition agree. A
     * proposal's meaning part applied (meta by proposal, its ref naming the turn and the part) is recorded against its
     * turn in the same write (CC9).
     * @param {string} principalId @param {string} compositionId @param {number} at
     * @param {(doc: any) => MeaningChange | Refusal | Promise<MeaningChange | Refusal>} change
     * @param {RevisionMeta} meta
     * @returns {Promise<{disposition: 'ok', doc: any, extra?: Record<string, unknown>} | {disposition: 'not-found'|'conflict'} | {disposition: Refusal['error']}>}
     */
    async changeMeaning(principalId, compositionId, at, change, meta) {
      let row = await docs.get(principalId, compositionId);
      if (!row) return { disposition: 'not-found' };
      if (row.doc.candidate.revision !== at) return { disposition: 'conflict' };
      const made = await change(row.doc);
      if (refused(made)) return { disposition: /** @type {Refusal} */ (made).error };
      const m = /** @type {MeaningChange} */ (made);
      const revision = row.doc.candidate.revision + 1;
      if (m.candidate.revision !== revision) throw new Error('a change of meaning must make the next revision');
      const kept = { ...meta, ...(m.subject ? { subject: m.subject } : {}), ...(m.ref ? { ref: m.ref } : {}) };
      // The proposal turn whose meaning part this change applies, when it is one (workbench/composition-revision ref).
      const turn = kept.by === 'proposal' && kept.ref?.part === 'meaning' && typeof kept.ref.turn === 'string' ? kept.ref.turn : null;
      /** @param {any} doc */
      const next = (doc) => {
        const layout = pruned(m.layout ?? doc.layout, m.candidate);
        const history = m.history ?? { undo: [...doc.history.undo, doc.candidate.revision].slice(-policy.historyMax), redo: [] };
        const updatedAt = iso();
        const proposals = turn ? { proposals: disposed(doc.proposals, turn, { meaning: { at: updatedAt, revision } }) } : {};
        return { ...doc, updatedAt, counters: m.counters ?? doc.counters, history, candidate: m.candidate, layout, ...proposals };
      };
      let doc = next(row.doc);
      const problems = integrityProblems(doc.candidate, doc.layout, policy.roles);
      if (problems.length) throw new Error(`composition ${compositionId} would break its integrity: ${problems.join('; ')}`);
      try {
        await docs.keepRevision(revisionDoc(doc, kept));
      } catch (err) {
        if (err instanceof ContentConflictError) return { disposition: 'conflict' };
        throw err;
      }
      for (let attempt = 1; ; attempt++) {
        try {
          await docs.replace(doc, row.etag);
          break;
        } catch (err) {
          if (!(err instanceof ContentConflictError)) throw err;
          const fresh = await docs.get(principalId, compositionId);
          if (attempt >= ATTEMPTS || !fresh || fresh.doc.candidate.revision !== at) {
            await docs.removeRevision(principalId, compositionId, revision).catch(() => {});
            return { disposition: fresh ? 'conflict' : 'not-found' };
          }
          // Only the layout or the title moved: the same change of meaning on the fresh document.
          row = fresh;
          doc = { ...next(fresh.doc), candidate: m.candidate };
        }
      }
      await prune(doc);
      logger.info('workbench composition changed', { compositionId, revision: doc.candidate.revision, intent: kept.intent, by: kept.by, ...(kept.subject ? { subject: kept.subject } : {}), disposition: 'ok' });
      return { disposition: 'ok', doc, ...(m.extra ? { extra: m.extra } : {}) };
    },

    /**
     * One change of layout (CC2): `change` makes the next layout from the stored one; the candidate is untouched. A
     * race with another change is retried on the fresh document. A proposal's layout part applied (`proposal`, its
     * turn) is recorded against that turn in the same write (CC9).
     * @param {string} principalId @param {string} compositionId
     * @param {(layout: Layout, doc: any) => Layout | Refusal} change
     * @param {string} intent
     * @param {{turn: string}} [proposal]
     * @returns {Promise<{disposition: 'ok', doc: any} | {disposition: 'not-found'|'conflict'} | {disposition: Refusal['error']}>}
     */
    async changeLayout(principalId, compositionId, change, intent, proposal) {
      for (let attempt = 1; ; attempt++) {
        const row = await docs.get(principalId, compositionId);
        if (!row) return { disposition: 'not-found' };
        const layout = change(row.doc.layout, row.doc);
        if (refused(layout)) return { disposition: /** @type {Refusal} */ (layout).error };
        const updatedAt = iso();
        const doc = { ...row.doc, updatedAt, layout, ...(proposal ? { proposals: disposed(row.doc.proposals, proposal.turn, { layout: { at: updatedAt, revision: layout.revision } }) } : {}) };
        const problems = integrityProblems(doc.candidate, doc.layout, policy.roles);
        if (problems.length) throw new Error(`composition ${compositionId} would break its integrity: ${problems.join('; ')}`);
        try {
          await docs.replace(doc, row.etag);
          logger.info('workbench composition laid out', { compositionId, layoutRevision: layout.revision, intent, disposition: 'ok' });
          return { disposition: 'ok', doc };
        } catch (err) {
          if (!(err instanceof ContentConflictError)) throw err;
          if (attempt >= ATTEMPTS) return { disposition: 'conflict' };
        }
      }
    },

    /**
     * Dismiss an OV3 proposal (CC9): the composition records it against the proposal's turn, and nothing in the candidate
     * or the layout changes. Conditional, retried on the fresh document when another change got there first.
     * @param {string} principalId @param {string} compositionId @param {string} turn
     * @returns {Promise<'ok'|'unchanged'|'not-found'|'conflict'>}
     */
    async dismissProposal(principalId, compositionId, turn) {
      for (let attempt = 1; ; attempt++) {
        const row = await docs.get(principalId, compositionId);
        if (!row) return 'not-found';
        if ((row.doc.proposals ?? []).some((/** @type {any} */ p) => p.turn === turn && p.dismissed)) return 'unchanged';
        try {
          await docs.replace({ ...row.doc, proposals: disposed(row.doc.proposals, turn, { dismissed: iso() }) }, row.etag);
          return 'ok';
        } catch (err) {
          if (!(err instanceof ContentConflictError)) throw err;
          if (attempt >= ATTEMPTS) return 'conflict';
        }
      }
    },

    /**
     * Record the composition's own conversation (CD8), once: the first ask or act creates it.
     * @param {string} principalId @param {string} compositionId @param {string} conversationId
     * @returns {Promise<'ok'|'not-found'|'conflict'>}
     */
    async setConversation(principalId, compositionId, conversationId) {
      const row = await docs.get(principalId, compositionId);
      if (!row) return 'not-found';
      if (row.doc.conversationId === conversationId) return 'ok';
      try {
        await docs.replace({ ...row.doc, conversationId }, row.etag);
        return 'ok';
      } catch (err) {
        if (err instanceof ContentConflictError) return 'conflict';
        throw err;
      }
    },

    /**
     * A capability as this person's own reads answer it (CC3): listed by their catalog (else not-in-catalog), pinned
     * at the definition digest the catalog answered (else not-pinnable: there is nothing to pin), with the details
     * read's name, revision, contracts, scenario count and outcome variants. Never from the request.
     * @param {{principalId: string, token: string, capabilityId: string, namespaceId: string, cardId: string}} req
     * @returns {Promise<{card: Card} | {error: 'not-in-catalog'|'not-pinnable'|'unavailable'}>}
     */
    async resolveCard({ principalId, token, capabilityId, namespaceId, cardId }) {
      const catalog = await declarations.catalog(principalId, token);
      if (catalog.state !== 'ok') return { error: 'unavailable' };
      const row = catalog.rows.get(declarations.rowKey(namespaceId, capabilityId));
      if (!row) return { error: 'not-in-catalog' };
      const digest = row.definitionDigest;
      if (typeof digest !== 'string' || !DIGEST.test(digest)) return { error: 'not-pinnable' };
      const d = await declarations.declaration(capabilityId, principalId, token);
      if (d === 'not-found') return { error: 'not-in-catalog' };
      if (d === 'unavailable' || d.status !== 'READ') return { error: 'unavailable' };
      if (d.namespaceId !== undefined && d.namespaceId !== namespaceId) return { error: 'not-in-catalog' };
      return {
        card: {
          id: cardId,
          kind: 'capability',
          capability: {
            capabilityId,
            namespaceId,
            definitionDigest: digest,
            ...(d.revision && REVISION.test(d.revision) ? { revision: d.revision } : {}),
            ...(d.name ? { name: d.name } : {}),
            readAt: d.readAt,
            readBy: principalOf(principalId),
            ...(d.digest && DIGEST.test(d.digest) ? { answerDigest: d.digest } : {}),
            scenarioCount: d.scenarios,
            variants: d.variants.map((v) => v.status).slice(0, 20),
          },
          contracts: d.contracts,
        },
      };
    },

    /**
     * Record (or clear, with null) the composition's latest promotion (contracts/workbench/compose/promotion-defs
     * promotionRef). A document edit; the candidate is untouched. Conditional, retried on the fresh document when another
     * change got there first.
     * @param {string} principalId @param {string} compositionId @param {'promotion'} member @param {any | null} ref
     * @returns {Promise<'ok'|'not-found'|'conflict'>}
     */
    async setReference(principalId, compositionId, member, ref) {
      for (let attempt = 1; ; attempt++) {
        const row = await docs.get(principalId, compositionId);
        if (!row) return 'not-found';
        const { [member]: _was, ...rest } = row.doc;
        try {
          await docs.replace({ ...rest, ...(ref ? { [member]: ref } : {}), updatedAt: iso() }, row.etag);
          return 'ok';
        } catch (err) {
          if (!(err instanceof ContentConflictError)) throw err;
          if (attempt >= ATTEMPTS) return 'conflict';
        }
      }
    },

    /**
     * Claim a composition for one declaration in the estate database (docs/composition-lifecycle.md 2.7), on the fresh
     * document: only while the candidate is the revision and digest the person's post was bound to, no other declaration
     * of it is in flight (policy compose.promotion.claimSeconds), and this revision is not already declared to this
     * target. This one conditional write is what makes a replayed or doubled post declare nothing. A turn the previous
     * promotion proposed (before 2026-11-17) stays named, as supersedes, so it is never admitted.
     * @param {string} principalId @param {string} compositionId
     * @param {{revision: number, digest: string, target: {capabilityId: string, namespaceId: string}, requestedAt: string, claimSeconds: number, nowMs: number}} claim
     * @returns {Promise<{kind: 'claimed', previous: any | null} | {kind: 'not-found' | 'conflict' | 'busy' | 'already-declared'}>}
     */
    async claimDeclaration(principalId, compositionId, claim) {
      for (let attempt = 1; ; attempt++) {
        const row = await docs.get(principalId, compositionId);
        if (!row) return { kind: 'not-found' };
        const doc = row.doc;
        if (doc.candidate.revision !== claim.revision || doc.candidate.digest !== claim.digest) return { kind: 'conflict' };
        const p = doc.promotion ?? null;
        const declared = p?.route === 'estate-database' ? p : null;
        if (declared?.state === 'declaring' && claim.nowMs - Date.parse(declared.requestedAt) < claim.claimSeconds * 1000) return { kind: 'busy' };
        if (declared?.state === 'declared' && declared.revision === claim.revision && declared.digest === claim.digest && declared.target.capabilityId === claim.target.capabilityId) return { kind: 'already-declared' };
        const supersedes = declared ? declared.supersedes : p ? { conversationId: p.conversationId, turnId: p.turnId } : undefined;
        const ref = { route: 'estate-database', target: claim.target, revision: claim.revision, digest: claim.digest, state: 'declaring', requestedAt: claim.requestedAt, ...(supersedes ? { supersedes } : {}) };
        const { promotion: _was, ...rest } = doc;
        try {
          await docs.replace({ ...rest, promotion: ref, updatedAt: iso() }, row.etag);
          return { kind: 'claimed', previous: p };
        } catch (err) {
          if (!(err instanceof ContentConflictError)) throw err;
          if (attempt >= ATTEMPTS) return { kind: 'conflict' };
        }
      }
    },

    /**
     * Settle a claimed declaration with what it answered: only while the composition still holds that claim (the same
     * requestedAt), so a late answer never overwrites a newer claim.
     * @param {string} principalId @param {string} compositionId @param {string} requestedAt @param {Record<string, unknown>} outcome
     * @returns {Promise<'ok'|'not-found'|'gone'|'conflict'>}
     */
    async settleDeclaration(principalId, compositionId, requestedAt, outcome) {
      for (let attempt = 1; ; attempt++) {
        const row = await docs.get(principalId, compositionId);
        if (!row) return 'not-found';
        const p = row.doc.promotion;
        if (p?.route !== 'estate-database' || p.state !== 'declaring' || p.requestedAt !== requestedAt) return 'gone';
        try {
          await docs.replace({ ...row.doc, promotion: { ...p, ...outcome, settledAt: iso() }, updatedAt: iso() }, row.etag);
          return 'ok';
        } catch (err) {
          if (!(err instanceof ContentConflictError)) throw err;
          if (attempt >= ATTEMPTS) return 'conflict';
        }
      }
    },

    /**
     * A composition derived from a run, by reference (docs/composition-lifecycle.md 2.3): its first change of meaning
     * places every capability card of the derivation, as the person's own reads resolved them (CC3), each minted an id in
     * the order given and laid at the first free spot, and names the run it came from (derivedFrom: provenance, outside
     * the digest). Wired as the run was (option C, the owner's choice of 2026-11-17): the scope's own card takes the
     * composition's input, and every other card is inside it (within), drawn and no operation, since the scope's
     * capability calls it itself. No binding is derived (CC6). Nothing of the run is kept. Refused (conflict) for another
     * revision, and limit-cards past the candidate's bound (nothing is placed partly).
     * @param {string} principalId @param {string} compositionId @param {number} at
     * @param {Omit<Card, 'id'>[]} cards @param {import('../../lib/composition.js').DerivedFrom} derivedFrom
     */
    async applyDerived(principalId, compositionId, at, cards, derivedFrom) {
      return this.changeMeaning(
        principalId,
        compositionId,
        at,
        (doc) => {
          if (doc.candidate.cards.length + cards.length > bounds.cardsMax) return { error: 'limit-cards' };
          let counter = doc.counters.card;
          const minted = cards.map((card) => ({ ...card, id: nextIds({ card: counter++, binding: 0 }).card }));
          // The scope's own card (derivedFrom names its capability; derive places it first) and every other inside it.
          const scope = minted.find((c) => c.capability.capabilityId === derivedFrom.capabilityId) ?? minted[0];
          const placed = minted.map((c) => (c === scope ? c : { ...c, within: scope.id }));
          const candidate = revised({ basis: doc.candidate.basis, derivedFrom, cards: [...doc.candidate.cards, ...placed], bindings: doc.candidate.bindings }, doc.candidate.revision + 1);
          let layout = doc.layout;
          for (const c of placed) {
            const spot = freeSpot(layout, layoutBounds);
            const moved = spot ? moveTo(layout, c.id, spot.x, spot.y, layoutBounds) : null;
            if (moved && !refused(moved)) layout = /** @type {Layout} */ (moved);
          }
          return { candidate, layout, counters: { ...doc.counters, card: counter }, subject: placed[0]?.id };
        },
        { by: 'edit', intent: 'derive' }
      );
    },

    /**
     * Whether a turn may be admitted as far as a composition is concerned (the service's approval guard). Promotion
     * declares directly in the estate database since 2026-11-17 (the owner: “We need to fix the promotion process to use
     * the consumer authoring so that it is deterministic and not dependent on the estate.”): a promotion turn proposed
     * before then, whether its composition still names it or a later declaration superseded it, is never admitted. A turn
     * no composition references is not the compositions' to judge.
     * @param {string} principalId @param {string} conversationId @param {string} turnId
     */
    async approvalCurrent(principalId, conversationId, turnId) {
      for (const row of await docs.list(principalId)) {
        const p = row.doc.promotion;
        if (!p) continue;
        const named = p.route === 'estate-database' ? p.supersedes : p;
        if (named && named.conversationId === conversationId && named.turnId === turnId) return false;
      }
      return true;
    },

    /** The layout bounds the geometry needs (policy compose.grid and card). */
    layoutBounds,
    /** The candidate bounds (policy compose.cardsMax and bindingsMax). */
    bounds,
  };
}

/** @typedef {ReturnType<typeof createCompositions>} Compositions */
