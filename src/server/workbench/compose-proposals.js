// @ts-check
/**
 * OV3's proposals for a composition (docs/capability-composer-plan.md CC9, CC2, CC3, CC6, CC15; screens 22 to 24, 26;
 * 3.4, a proposal's states; 7.5, apply and dismiss). An answer in the composition's own conversation is a proposal only
 * when it is an outcome naming the contract id policy/workbench compose.proposal pins, valid against
 * workbench/composition-proposal v1, and naming only cards and bindings the candidate it was made for holds or its
 * meaning part places. Nothing here applies anything on its own: each part is applied by the person's own post, layout
 * apart from meaning (CC2), and the server applies what the kept answer says, never what the post says.
 *
 *   proposalsOf  the composer's proposal data (contracts/workbench/compose/proposal.schema.json proposals), from the
 *                conversation as the page already read it (./compose-ask.js threadOf): each recognized answer by its
 *                turn, newest last, in one state: dismissed, applied, stale or proposed, from the composition's own
 *                record of each (workbench/composition proposals) and the candidate's digest; or a violation, what it
 *                violates as data (screen 26). A proposed one's places are resolved against the person's own catalog
 *                and details reads (CC3), with why its meaning part cannot be applied when it cannot. shown: the one
 *                the canvas draws, the turn the page names, else the newest proposed
 *   post         compose-apply and compose-dismiss, through the edit pipeline: an expired form is shown again (422), and
 *                one rendered for another candidate revision changes nothing (409); a turn that carries no applicable
 *                proposal of this composition, or one made for another digest, changes nothing and says so. The layout
 *                part is one layout revision. The meaning part, each place resolved through the person's own reads
 *                (CC3), is one kept candidate revision by the proposal with its reference (CC6), undone like any edit
 *                of meaning. Dismissing changes neither. What was done is recorded against the turn in the same write
 *
 * Nothing judges whether a binding holds (CC4): a bind is drawn as a claim. Log lines name the composition, the
 * conversation, the turn, the part and the disposition only, never the summary or any operation (CC15).
 */
import { validate as validateProposal } from '../../generated/validators/workbench-composition-proposal.js';
import { applyLayout, applyMeaning, placesOf, proposalProblems } from '../../lib/composition-proposal.js';
import { portsOf } from '../../lib/composition.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('./compose-ask.js').Thread} Thread */
/** @typedef {import('../../lib/composition-proposal.js').Proposal} Proposal */
/** @typedef {import('../../lib/composition.js').Candidate} Candidate */
/** @typedef {import('../../lib/composition.js').Card} Card */
/** @typedef {{instancePath: string, schemaPath?: string, keyword: string, params?: Record<string, unknown>}} SchemaError */
/** @typedef {{pointer: string, keyword: string, member?: string, actual: string}} Violation */
/**
 * One answer that names the proposal contract: its turn, the answer as received, and the problems the contract and the
 * candidate it was made for find in it (none for a proposal).
 * @typedef {{turn: any, value: unknown, errors: SchemaError[]}} Answer
 */

/** The most answers the composer lists (compose/proposal items). */
const ITEMS_MAX = 50;
/** A definition digest a card pins (compose-defs definitionDigest). */
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** A violation's member, as the view data bounds it (compose/proposal violation.member). */
const MEMBER_MAX = 120;
/** Ajv's bounds keywords (min*, max*, and their exclusive forms), which the copy words as one problem. */
const BOUNDS = /^(min|max|exclusiveMin|exclusiveMax)/;

/** What a value is, as a violation names it (compose/proposal violation.actual). @param {unknown} v */
const kindOf = (v) =>
  v === undefined ? 'absent'
  : v === null ? 'null'
  : Array.isArray(v) ? 'array'
  : typeof v === 'object' ? 'object'
  : typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string' ? typeof v
  : 'absent';

/** The value at a JSON pointer (RFC 6901), or undefined. @param {unknown} value @param {string} pointer */
function valueAt(value, pointer) {
  if (pointer === '') return value;
  let at = /** @type {any} */ (value);
  for (const part of pointer.slice(1).split('/')) {
    const key = part.replaceAll('~1', '/').replaceAll('~0', '~');
    if (at === null || typeof at !== 'object' || !Object.hasOwn(at, key)) return undefined;
    at = at[key];
  }
  return at;
}

/** Whether `path` is `ancestor` or below it. @param {string} path @param {string} ancestor */
const within = (path, ancestor) => ancestor === '' || path === ancestor || path.startsWith(`${ancestor}/`);

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => Array.from(s).slice(0, max).join('');

/**
 * Whether every part a proposal has is applied, as the composition records it (an entry of workbench/composition
 * proposals, or none).
 * @param {{layout: unknown[], meaning: unknown[]}} record @param {any} did
 */
const appliedAll = (record, did) => (record.layout.length === 0 || !!did?.layout) && (record.meaning.length === 0 || !!did?.meaning);

/**
 * Whether an error is one of a failing composite's alternatives': an inline alternative's errors carry the composite's
 * schema path; a referenced one's carry its own schema's, so a oneOf's are told by where they are (the contract's
 * operations are referenced alternatives, each the whole of its item).
 * @param {SchemaError} e @param {SchemaError} composite
 */
const alternative = (e, composite) =>
  (e.schemaPath ?? '').startsWith(`${composite.schemaPath}/`) || (composite.keyword === 'oneOf' && within(e.instancePath, composite.instancePath));

/**
 * The error a violation reports: the first, unless it belongs to an alternative of a failing oneOf or anyOf that is
 * not the answer's own, when the composite itself is reported (none of the operations the contract defines matches; the
 * contract asks for at least one operation). No anyOf alternative is the answer's own. The contract tells a meaning
 * operation's alternatives apart by its op, a const each. With every error reported, each alternative's errors come in
 * the contract's order (its required, then its additionalProperties, then each property, op first), and the oneOf's own
 * error after them all. So the first error is the answer's own alternative's exactly when that first alternative's
 * errors end before any op error of its own: when they go back to required or additionalProperties (the next
 * alternative begun) first. Otherwise the composite is reported, which never names another operation's members.
 * @param {SchemaError[]} errors
 */
function reported(errors) {
  const first = errors[0];
  const composite = errors.find((e) => (e.keyword === 'oneOf' || e.keyword === 'anyOf') && alternative(first, e));
  if (!composite) return first;
  if (composite.keyword === 'anyOf') return composite;
  const at = composite.instancePath;
  let phase = 0;
  for (const e of errors.slice(0, errors.indexOf(composite))) {
    if (e.instancePath === `${at}/op` && e.keyword === 'const') return composite;
    const level = e.instancePath !== at ? 2 : e.keyword === 'required' ? 0 : e.keyword === 'additionalProperties' ? 1 : 2;
    if (level < phase) return first;
    phase = level;
  }
  return composite;
}

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeProposals(deps) {
  const { paths, compositions, service, policy, composeCopy, renderer, done, showComposer, logger } = deps;
  const roles = policy.compose.roles;
  const { bounds, layoutBounds } = compositions;
  /** The problems the copy words (content/workbench-compose proposal.problems): any other keyword is worded as other. */
  const worded = new Set(Object.keys(composeCopy.proposal.problems));

  /**
   * What an answer that names the proposal contract violates (screen 26), as data the frame words: the error reported
   * (reported), its keyword as the copy words it (min* and max* are bounds; one the copy does not word is other), the
   * member a required or additionalProperties error names, and what was received there: the member's value for
   * additionalProperties, nothing for required, else the value at the pointer.
   * @param {unknown} value @param {SchemaError[]} errors
   * @returns {Violation}
   */
  function violationOf(value, errors) {
    const e = reported(errors);
    const keyword = BOUNDS.test(e.keyword) ? 'bounds' : worded.has(e.keyword) ? e.keyword : 'other';
    const named = e.keyword === 'required' ? e.params?.missingProperty : e.keyword === 'additionalProperties' ? e.params?.additionalProperty : undefined;
    const member = typeof named === 'string' && named ? clip(named, MEMBER_MAX) : undefined;
    const actual = e.keyword === 'required' ? 'absent' : kindOf(valueAt(value, e.keyword === 'additionalProperties' && typeof named === 'string' ? `${e.instancePath}/${named.replaceAll('~', '~0').replaceAll('/', '~1')}` : e.instancePath));
    return { pointer: e.instancePath, keyword, ...(member ? { member } : {}), actual };
  }

  /**
   * A reference the contract cannot state, as a violation (src/lib/composition-proposal.js proposalProblems): a card or
   * binding the candidate it was made for does not hold (refers), or a move off the canvas (bounds).
   * @param {Proposal} record @param {{pointer: string, member: string}} problem
   * @returns {Violation}
   */
  const problemOf = (record, problem) => ({
    pointer: problem.pointer,
    keyword: /^\/layout\/\d+\/x$/.test(problem.pointer) ? 'bounds' : 'refers',
    member: clip(problem.member, MEMBER_MAX),
    actual: kindOf(valueAt(record, problem.pointer)),
  });

  /**
   * Every answer of the conversation that names the proposal contract (CC9): a finished ask of the composition's own
   * conversation whose answer, as drawn (./outcomes.js), is an outcome with the contract id policy pins: its kept
   * structured outcome, else OV3's reply drawn beside it (C09: a proposal is recognized wherever the turn kept it,
   * whole). The answer's exact data is its JSON as received. Newest last, at most ITEMS_MAX.
   * @param {Thread} read
   * @returns {Answer[]}
   */
  function answersOf(read) {
    if (!read.conversation) return [];
    /** @type {Answer[]} */
    const out = [];
    for (const turn of read.conversation.turns) {
      if (!turn.compose || turn.phase !== 'completed' || !turn.result) continue;
      const drawn = read.outcomes.get(turn.turnId);
      const model = [drawn?.outcome, drawn?.reply].find((m) => m && m.kind !== 'prose' && 'contractId' in m && m.contractId === policy.compose.proposal);
      if (!model || model.kind === 'prose') continue;
      /** @type {unknown} */
      let value;
      try {
        value = JSON.parse(model.data);
      } catch {
        continue;
      }
      const valid = validateProposal(value);
      out.push({ turn, value, errors: valid ? [] : /** @type {SchemaError[]} */ ([...(validateProposal.errors ?? [])]) });
    }
    return out.slice(-ITEMS_MAX);
  }

  /**
   * The candidate a proposal was made for, and the revision it is named by: the candidate as it stands when its digest
   * is the one answered, else the newest kept revision with that digest, else none (it was made for another candidate).
   * Its revision is the one the turn's ask was composed from when that candidate has the digest answered (an undo can
   * bring the same candidate back as a later revision), else the one found.
   * @param {any} doc @param {any} turn @param {string} digest @param {() => Promise<any[]>} kept
   * @returns {Promise<{candidate: Candidate, revision: number} | null>}
   */
  async function madeFor(doc, turn, digest, kept) {
    const candidate = digest === doc.candidate.digest ? doc.candidate : (await kept()).filter((r) => r.candidate.digest === digest).at(-1)?.candidate;
    if (!candidate) return null;
    const asked = turn.compose?.candidateDigest === digest ? turn.compose.candidateRevision : undefined;
    return { candidate, revision: typeof asked === 'number' ? asked : candidate.revision };
  }

  /**
   * A capability a place names, resolved against the person's own reads as a card would be (CC3:
   * ./compositions.js resolveCard): declared, with what the ghosted card draws and the inspector lists; not declared
   * when the catalog read lists no such capability in that namespace; unavailable when it could not be read just now,
   * or names nothing to pin.
   * @param {ComposeCtx} ctx @param {{capabilityId: string, namespaceId: string}} m
   * @returns {Promise<Record<string, any>>}
   */
  async function declarationOf(ctx, m) {
    const { principal, token } = ctx;
    if (!principal || !token) return { state: 'unavailable' };
    const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: m.capabilityId, namespaceId: m.namespaceId, cardId: 'c0' });
    if ('error' in resolved) {
      if (resolved.error !== 'not-in-catalog') return { state: 'unavailable' };
      const catalog = await deps.declarations.catalog(principal, token);
      return catalog.state === 'ok' ? { state: 'not-declared', readAt: catalog.readAt } : { state: 'unavailable' };
    }
    const card = resolved.card;
    const cap = card.capability;
    const { inputs, products } = portsOf(card, roles);
    return {
      state: 'declared',
      ...(cap.name ? { name: cap.name } : {}),
      definitionDigest: cap.definitionDigest,
      ...(cap.revision ? { revision: cap.revision } : {}),
      inputs: inputs.map((k) => ({ role: k.role, contractId: k.contractId })),
      products: products.map((k) => ({ role: k.role, contractId: k.contractId })),
      others: card.contracts.length - inputs.length - products.length,
      variants: [...new Set(cap.variants ?? [])],
      ...(cap.scenarioCount !== undefined ? { scenarioCount: cap.scenarioCount } : {}),
      readAt: cap.readAt,
    };
  }

  /**
   * Why a proposed meaning part cannot be applied to the candidate as it stands, when it cannot (6.4): the first place
   * whose capability is not declared or could not be read; else the composition's bounds (cards, then bindings, as the
   * part is applied: places, unbinds, binds); else a place with no room left on the canvas.
   * @param {any} doc @param {Proposal} record @param {Map<string, Record<string, any>>} declared by the proposal's card id
   * @param {Map<string, {x: number, y: number}>} places
   */
  function blockedOf(doc, record, declared, places) {
    const ops = record.meaning.map((m, i) => ({ m, i }));
    const placed = ops.filter(({ m }) => m.op === 'place');
    const undeclared = placed.find(({ m }) => declared.get(/** @type {any} */ (m).card)?.state !== 'declared');
    if (undeclared) {
      const card = /** @type {any} */ (undeclared.m).card;
      return { reason: declared.get(card)?.state === 'not-declared' ? 'not-declared' : 'unavailable', op: undeclared.i, card };
    }
    const room = bounds.cardsMax - doc.candidate.cards.length;
    if (placed.length > room) return { reason: 'limit-cards', op: placed[Math.max(0, room)].i, card: /** @type {any} */ (placed[Math.max(0, room)].m).card };
    const binds = ops.filter(({ m }) => m.op === 'bind');
    const left = bounds.bindingsMax - (doc.candidate.bindings.length - ops.filter(({ m }) => m.op === 'unbind').length);
    if (binds.length > left) return { reason: 'limit-bindings', op: binds[Math.max(0, left)].i };
    const roomless = placed.find(({ m }) => !places.has(/** @type {any} */ (m).card));
    if (roomless) return { reason: 'canvas-full', op: roomless.i, card: /** @type {any} */ (roomless.m).card };
    return undefined;
  }

  /**
   * One recognized answer as the composer draws it (compose/proposal item).
   * @param {ComposeCtx} ctx @param {any} doc @param {Answer} a @param {string} conversationId @param {() => Promise<any[]>} kept
   */
  async function itemOf(ctx, doc, a, conversationId, kept) {
    const t = a.turn;
    // contractId (compose/proposal v2): the contract the recognized answer names, so the panel draws the proposal in place
    // of that answer only and every other answer the turn kept as the conversation draws it.
    const base = { turn: t.turnId, conversationId, ...(t.runId ? { runId: t.runId } : {}), readAt: t.result.readAt, contractId: policy.compose.proposal };
    if (a.errors.length) return { ...base, state: 'violation', violation: violationOf(a.value, a.errors) };
    const record = /** @type {Proposal} */ (a.value);
    const made = await madeFor(doc, t, record.candidateDigest, kept);
    const problems = made ? proposalProblems(record, made.candidate, layoutBounds) : [];
    if (problems.length) return { ...base, state: 'violation', violation: problemOf(record, problems[0]) };

    // What the person did with it (workbench/composition proposals), and the state that follows (3.4): dismissed; else
    // applied, its meaning part (the candidate moved on from it) or every part it has; else stale when made for another
    // candidate than the one as it stands (6.4); else proposed.
    const did = (doc.proposals ?? []).find((/** @type {any} */ p) => p.turn === t.turnId);
    const current = record.candidateDigest === doc.candidate.digest;
    /** @type {'dismissed'|'applied'|'stale'|'proposed'} */
    const state = did?.dismissed ? 'dismissed' : did?.meaning || appliedAll(record, did) ? 'applied' : !current ? 'stale' : 'proposed';
    const proposed = state === 'proposed';

    const placedIds = new Set(record.meaning.flatMap((m) => (m.op === 'place' ? [m.card] : [])));
    // CC3: a proposed place's capability as the person's own reads answer it now; anything else is drawn by identity.
    /** @type {Map<string, Record<string, any>>} */
    const declared = new Map();
    if (proposed) for (const m of record.meaning) if (m.op === 'place') declared.set(m.card, await declarationOf(ctx, m));
    const places = proposed ? placesOf(record, doc.layout, layoutBounds) : new Map();
    const cards = new Map(doc.candidate.cards.map((/** @type {Card} */ c) => [c.id, c]));
    /** A card's name: its declaration's as kept, or the declaration a proposed place resolved. @param {string} id */
    const nameOf = (id) => (placedIds.has(id) ? declared.get(id)?.name : cards.get(id)?.capability.name);
    /** @param {import('../../lib/composition.js').End} e */
    const endOf = (e) => ({ end: { card: e.card, role: e.role, contractId: e.contractId }, ...(nameOf(e.card) ? { name: nameOf(e.card) } : {}), placed: placedIds.has(e.card) });
    const at = new Map(doc.layout.positions.map((/** @type {any} */ p) => [p.card, p]));

    const blocked = proposed ? blockedOf(doc, record, declared, places) : undefined;
    return {
      ...base,
      state,
      ...(state === 'dismissed' ? { dismissed: did.dismissed } : {}),
      record,
      madeFor: { digest: record.candidateDigest, ...(made ? { revision: made.revision } : {}) },
      ...(did?.layout || did?.meaning ? { applied: { ...(did.layout ? { layout: did.layout } : {}), ...(did.meaning ? { meaning: did.meaning } : {}) } } : {}),
      // Each move, from where its card sits now to where the part puts it; a card the meaning part places has no
      // place yet (withMeaning). A move of a card the candidate no longer holds (a stale proposal) has nothing to draw.
      layout: record.layout.flatMap((m) => {
        const name = nameOf(m.card);
        if (placedIds.has(m.card)) return [{ card: m.card, ...(name ? { name } : {}), to: { x: m.x, y: m.y }, withMeaning: true }];
        const from = at.get(m.card);
        return from ? [{ card: m.card, ...(name ? { name } : {}), from: { x: from.x, y: from.y }, to: { x: m.x, y: m.y }, withMeaning: false }] : [];
      }),
      meaning: record.meaning.map((m) => {
        if (m.op === 'place') {
          const p = places.get(m.card);
          return { op: 'place', card: m.card, capabilityId: m.capabilityId, namespaceId: m.namespaceId, ...(p ? { at: { x: p.x, y: p.y } } : {}), ...(proposed ? { declaration: declared.get(m.card) } : {}) };
        }
        if (m.op === 'bind') return { op: 'bind', binding: m.binding, from: endOf(m.from), to: endOf(m.to) };
        const held = doc.candidate.bindings.find((/** @type {any} */ b) => b.id === m.binding);
        return { op: 'unbind', binding: m.binding, ...(held ? { from: endOf(held.from), to: endOf(held.to) } : {}) };
      }),
      ...(blocked ? { blocked } : {}),
    };
  }

  /**
   * The answer a turn carries, when it is an applicable proposal of this composition's own conversation: a finished ask
   * whose answer names the proposal contract, meets it, and names only what the candidate holds or its meaning part
   * places; null otherwise. Read from the conversation as stored: a finished turn is never rewritten (W5).
   * @param {string} principal @param {any} doc @param {string} turnId
   * @returns {Promise<{record: Proposal, conversationId: string} | null>}
   */
  async function proposalIn(principal, doc, turnId) {
    if (!doc.conversationId) return null;
    const conversation = await service.get(principal, doc.conversationId);
    if (!conversation || conversation.compositionId !== doc.compositionId) return null;
    const turn = conversation.turns.find((/** @type {any} */ t) => t.turnId === turnId);
    if (!turn) return null;
    const outcomes = await service.answers(principal, [turn]);
    const [answer] = answersOf({ thread: {}, conversation: { ...conversation, turns: [turn] }, outcomes });
    if (!answer || answer.errors.length) return null;
    const record = /** @type {Proposal} */ (answer.value);
    // What it names, against the candidate it was made for, as the page draws it (itemOf).
    const made = await madeFor(doc, turn, record.candidateDigest, () => compositions.store.revisions(principal, doc.compositionId));
    if (made && proposalProblems(record, made.candidate, layoutBounds).length) return null;
    return { record, conversationId: doc.conversationId };
  }

  /** @param {Record<string, unknown>} fields */
  const logged = (fields) => logger.info('workbench composition proposal', fields);

  return {
    /**
     * The composer's proposal data (contracts/workbench/compose/proposal.schema.json proposals).
     * @param {ComposeCtx} ctx @param {any} doc @param {Thread} read the composition's own conversation, as the page read it
     * @param {string | undefined} turn the turn the page names (?turn=)
     * @returns {Promise<Record<string, any>>}
     */
    async proposalsOf(ctx, doc, read, turn) {
      const answers = answersOf(read);
      if (!answers.length || !read.conversation || !ctx.principal) return { state: 'none' };
      const principal = ctx.principal;
      /** @type {any[] | undefined} */
      let revisions;
      const kept = async () => (revisions ??= await compositions.store.revisions(principal, doc.compositionId));
      const items = [];
      for (const a of answers) items.push(await itemOf(ctx, doc, a, read.conversation.conversationId, kept));
      const shown = items.some((i) => i.turn === turn) ? turn : items.filter((i) => i.state === 'proposed').at(-1)?.turn;
      return { state: 'ok', items, ...(shown ? { shown } : {}) };
    },

    /**
     * compose-apply and compose-dismiss (inputs already validated by the edit pipeline).
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { req, res, url, route, principal, token, run } = ctx;
      const posted = ctx.post;
      if (route.kind !== 'composition' || !principal || !posted) return renderer.notFound(req, res, url);
      const id = route.id;
      const at = paths.composition(id);
      const row = await compositions.get(principal, id);
      if (!row) return renderer.notFound(req, res, url);
      if (posted.expired) return showComposer(ctx, { status: 422, notice: { code: 'expired' } });
      const doc = row.doc;
      const input = posted.input;
      const turnId = input.turn;
      const part = posted.intent === 'compose-dismiss' ? 'dismiss' : input.part;
      /** @param {string} disposition */
      const refuse = (disposition) => {
        logged({ compositionId: id, turnId, part, disposition });
        return done(res, at, disposition);
      };
      // A form rendered for an earlier candidate revision changes nothing (7.5).
      if (Number.parseInt(input.at, 10) !== doc.candidate.revision) {
        logged({ compositionId: id, turnId, part, disposition: 'conflict' });
        return showComposer(ctx, { status: 409, notice: { code: 'conflict' } });
      }
      const found = await proposalIn(principal, doc, turnId);
      if (!found) return refuse('proposal-not-applicable');
      const { record, conversationId } = found;
      const was = (doc.proposals ?? []).find((/** @type {any} */ p) => p.turn === turnId);
      if (was?.dismissed) return refuse(part === 'dismiss' ? 'unchanged' : 'proposal-not-applicable');
      if (part !== 'dismiss' && was?.[part]) return refuse('unchanged');
      // An applied proposal (its meaning part, or every part it has) is done: nothing more of it applies, nor is it
      // dismissed.
      if (was?.meaning || appliedAll(record, was)) return refuse('proposal-not-applicable');
      if (record.candidateDigest !== doc.candidate.digest) return refuse('proposal-stale');

      if (part === 'dismiss') {
        const verdict = await compositions.dismissProposal(principal, id, turnId);
        if (verdict === 'not-found') return renderer.notFound(req, res, url);
        logged({ compositionId: id, conversationId, turnId, part, disposition: verdict });
        if (verdict === 'conflict') return showComposer(ctx, { status: 409, notice: { code: 'conflict' } });
        return done(res, at, verdict === 'ok' ? 'proposal-dismissed' : 'unchanged');
      }

      if (part === 'layout') {
        // CC2: the layout part moves cards, and nothing else; the candidate it was made for must still stand.
        let stale = false;
        const result = await compositions.changeLayout(
          principal,
          id,
          (layout, current) => {
            if (current.candidate.digest !== record.candidateDigest) {
              stale = true;
              return { error: 'unchanged' };
            }
            return applyLayout(layout, current.candidate, record, layoutBounds);
          },
          'apply',
          { turn: turnId }
        );
        if (stale) return refuse('proposal-stale');
        if (result.disposition === 'not-found') return renderer.notFound(req, res, url);
        logged({ compositionId: id, conversationId, turnId, part, disposition: result.disposition });
        if (result.disposition === 'ok') return done(res, at, 'proposal-layout-applied');
        if (result.disposition === 'conflict') return showComposer(ctx, { status: 409, notice: { code: 'conflict' } });
        return done(res, at, result.disposition === 'out-of-bounds' ? 'off-canvas' : result.disposition === 'unchanged' ? 'unchanged' : 'proposal-not-applicable');
      }

      // The meaning part (CC9, CC3): every place resolved from the person's own catalog and details reads, never from
      // the answer or the post; then one change of meaning, kept as a revision by the proposal (CC6).
      if (!token) return done(res, at, run.reason === 'disabled' ? 'disabled' : 'needs-identity');
      /** @type {Map<string, Omit<Card, 'id'>>} */
      const resolved = new Map();
      for (const m of record.meaning) {
        if (m.op !== 'place') continue;
        const r = await compositions.resolveCard({ principalId: principal, token, capabilityId: m.capabilityId, namespaceId: m.namespaceId, cardId: m.card });
        if ('error' in r) return refuse(r.error);
        const { id: _own, ...card } = r.card;
        resolved.set(m.card, card);
      }
      /** @type {string | undefined} */
      let refusal;
      const result = await compositions.changeMeaning(
        principal,
        id,
        doc.candidate.revision,
        (current) => {
          if (current.candidate.digest !== record.candidateDigest) {
            refusal = 'proposal-stale';
            return { error: 'unchanged' };
          }
          const applied = applyMeaning(current, record, resolved, roles, bounds, layoutBounds);
          if ('error' in applied) {
            // The bounds and the canvas's room as an edit words them; the part naming an end its card does not declare,
            // or anything else the candidate as declared refuses, is not applicable (nothing is converted: CC6).
            refusal = applied.error === 'limit-cards' || applied.error === 'limit-bindings' || applied.error === 'unchanged' ? applied.error : applied.error === 'out-of-bounds' ? 'canvas-full' : 'proposal-not-applicable';
            return { error: 'unchanged' };
          }
          return { candidate: applied.candidate, layout: applied.layout, counters: applied.counters };
        },
        { by: 'proposal', intent: 'apply', ref: { conversationId, turn: turnId, part: 'meaning' } }
      );
      if (refusal) return refuse(refusal);
      if (result.disposition === 'not-found') return renderer.notFound(req, res, url);
      logged({ compositionId: id, conversationId, turnId, part, disposition: result.disposition });
      if (result.disposition === 'conflict') return showComposer(ctx, { status: 409, notice: { code: 'conflict' } });
      if (result.disposition !== 'ok') return done(res, at, 'proposal-not-applicable');
      // Screen 24: the candidate at its next revision, its trail naming the proposal, Undo in the toast.
      return done(res, at, 'proposal-meaning-applied', /** @type {Record<string, string>} */ ({ inspect: 'trail', turn: undefined }));
    },
  };
}
