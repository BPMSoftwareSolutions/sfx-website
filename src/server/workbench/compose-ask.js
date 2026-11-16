// @ts-check
/**
 * Asking OV3 about a composition (docs/capability-composer-plan.md CB1, CB3, CD8, CD9; screens 21, 25, 26): the OV3
 * panel shows the composition's own conversation. An instruction becomes an objective composed on the server from the
 * frame's template, the instruction and the candidate whole (or not at all, when it does not fit the objective's bound:
 * CD9), proposed as a turn of that conversation, waiting for approval. It admits nothing: only the conversation's approve
 * post does (W1), and the approval card shows exactly that text. An answer is shown as an answer; a proposal can change
 * the canvas only as a proposal the person applies (CC9: ./compose-proposals.js).
 *
 *   threadOf  the composition's own conversation, read once for a page: the panel's thread, and the stored turns with
 *             each finished turn's answer as drawn, which ./compose-proposals.js recognizes OV3's proposals from
 *   panelOf   the panel's data (contracts/workbench/compose/ask.schema.json panel): the conversation, each turn as the
 *             conversation's page draws it (./view.js), what an ask carries against the bound, the instruction box
 *   post      compose-ask: refused with what was typed kept (blank, too long, too large, busy, a limit), or a form from
 *             an earlier candidate revision (conflict); else the turn, proposed through ./service.js (the turn
 *             lifecycle, the only path to an admission), and 303 to the composition with the notice asked
 *   proposeOwn  an import's or a derivation's declaration read (./compose-promotion.js, ./compose-derive.js), proposed
 *             as a turn of the composition's own conversation the same way, so the panel draws its approval card
 *
 * The composed objective carries the candidate as its canonical form (src/lib/composition.js canonicalCandidate: each
 * card's capability id, namespace, pinned digest and contracts, each binding by id and ends, never the layout: CC2),
 * whose SHA-256 is the candidate's digest. Log lines name ids and dispositions only, never the instruction, the title or
 * the candidate (CC15).
 */
import { canonicalCandidate } from '../../lib/composition.js';
import { lengthOf, normalizeObjective } from './service.js';
import { conversationOf, pollingOf } from './view.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {NonNullable<import('./compose-admin.js').ComposerState['ask']>} Typed */
/** @typedef {{card: string} | {binding: string}} Subject */
/**
 * The composition's own conversation as one page reads it (threadOf): the panel's thread (ask.schema.json thread); the
 * conversation as stored, or null while the composition has none; and each finished turn's answer as drawn
 * (./outcomes.js: its kept structured outcome, with OV3's reply beside it, else the reply), by turn.
 * @typedef {{thread: Record<string, any>, conversation: any | null, outcomes: Map<string, import('./outcomes.js').DrawnAnswer>}} Thread
 */

/** Write attempts before recording the composition's conversation is given up as a conflict. */
const ATTEMPTS = 5;
/** The bound of an instruction the box shows again (contracts/workbench/compose/ask.schema.json ask.instruction). */
const SHOWN_INSTRUCTION_MAX = 8000;

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => (lengthOf(s) <= max ? s : Array.from(s).slice(0, max).join(''));

/**
 * A template with its placeholders filled in one pass, so a value (the title, the instruction) is never read as a
 * placeholder itself. @param {string} template @param {Record<string, string>} values
 */
const fill = (template, values) => template.replace(/\{([A-Za-z]+)\}/g, (whole, key) => (Object.hasOwn(values, key) ? values[key] : whole));

/**
 * The composition's own conversation, while the person has it and it records this composition (CD8): its id, or null.
 * @param {{get: (principalId: string, conversationId: string) => Promise<any | null>}} service
 * @param {string} principal @param {{compositionId: string, conversationId?: string}} doc
 * @returns {Promise<string | null>}
 */
export async function ownConversation(service, principal, doc) {
  if (!doc.conversationId) return null;
  return (await service.get(principal, doc.conversationId))?.compositionId === doc.compositionId ? doc.conversationId : null;
}

/**
 * Record the composition's conversation, retrying a write another change got to first; a conversation it could not
 * record still names its composition, and the next ask starts another.
 * @param {Pick<import('./compose-admin.js').ComposeDeps, 'compositions'|'logger'>} deps
 * @param {string} principal @param {string} compositionId @param {string} conversationId
 */
async function recordConversation({ compositions, logger }, principal, compositionId, conversationId) {
  /** @type {'ok'|'not-found'|'conflict'} */
  let verdict = 'conflict';
  for (let attempt = 1; attempt <= ATTEMPTS && verdict === 'conflict'; attempt++) verdict = await compositions.setConversation(principal, compositionId, conversationId);
  if (verdict !== 'ok') logger.warn('workbench composition conversation not recorded', { compositionId, conversationId, disposition: verdict });
}

/**
 * Propose a declared invocation's turn for a composition (its import's or its derivation's declaration read:
 * ./compose-promotion.js, ./compose-derive.js) in the composition's own conversation (CD8), so its OV3 panel draws the
 * approval card and the approval answers back to the composition (admin.js answeredTo): a turn of that conversation when
 * the composition has one (proposeTurn's own semantics: a ready latest turn is superseded; busy while one is in flight),
 * else the conversation started with it, naming the composition, and recorded on it. It admits nothing (W1): only the
 * conversation's approve post does.
 * @param {Pick<import('./compose-admin.js').ComposeDeps, 'service'|'compositions'|'logger'>} deps
 * @param {string} principal @param {{compositionId: string, title: string, conversationId?: string}} doc the composition
 * @param {{objective: string, invocation: any}} turn
 */
export async function proposeOwn(deps, principal, doc, turn) {
  const own = await ownConversation(deps.service, principal, doc);
  if (own) return deps.service.proposeTurn(principal, { conversationId: own, ...turn });
  const proposed = await deps.service.proposeTurn(principal, { ...turn, compositionId: doc.compositionId, title: doc.title });
  if (proposed.disposition === 'proposed' && 'conversationId' in proposed) await recordConversation(deps, principal, doc.compositionId, proposed.conversationId);
  return proposed;
}

/**
 * The card or binding a post names, when the candidate holds it; undefined when it names none, or one it does not hold.
 * @param {any} candidate @param {{card?: string, binding?: string}} src @returns {Subject | undefined}
 */
const subjectIn = (candidate, src) =>
  src.card ? (candidate.cards.some((/** @type {any} */ c) => c.id === src.card) ? { card: src.card } : undefined)
  : src.binding ? (candidate.bindings.some((/** @type {any} */ b) => b.id === src.binding) ? { binding: src.binding } : undefined)
  : undefined;

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeAsk(deps) {
  const { paths, compositions, declarations, service, policy, composeCopy, renderer, done, showComposer, logger } = deps;
  const A = composeCopy.ask;

  /**
   * What an ask is about, as the objective says it to OV3: the card or binding by the candidate's own ids, or the
   * whole candidate. @param {any} candidate @param {Subject | undefined} subject
   */
  function subjectText(candidate, subject) {
    if (subject && 'binding' in subject) {
      const b = candidate.bindings.find((/** @type {any} */ x) => x.id === subject.binding);
      if (b) return fill(A.subject.binding, { id: b.id, from: `${b.from.card} ${b.from.contractId}`, to: `${b.to.card} ${b.to.contractId}` });
    }
    if (subject && 'card' in subject) {
      const c = candidate.cards.find((/** @type {any} */ x) => x.id === subject.card);
      if (c) return fill(A.subject.card, { id: c.id, capability: c.capability.capabilityId });
    }
    return A.subject.whole;
  }

  /**
   * The form of a proposal the template shows OV3 (CC9): the frame's format with the outcome contract id policy pins
   * (compose.proposal: no module names it) and the first input and product roles policy names (CC14).
   */
  const format = fill(A.format, { contract: policy.compose.proposal, product: policy.compose.roles.products[0], input: policy.compose.roles.inputs[0] });
  /** A card's footprint and the furthest a card may sit on the grid, as the template states them (policy compose). */
  const grid = {
    cardColumns: String(policy.compose.card.columns),
    cardRows: String(policy.compose.card.rows),
    maxX: String(policy.compose.grid.columns - policy.compose.card.columns),
    maxY: String(policy.compose.grid.rows - policy.compose.card.rows),
  };

  /**
   * The objective an ask composes (CD9): the frame's template with the composition's title, the candidate's revision,
   * digest and canonical form (whole, no layout), what it is about, the instruction, and the form a proposal takes
   * (CC9) with the grid it is laid out on. The instruction sits inside the template, so the objective's length is the
   * length without it plus the instruction's own.
   * @param {any} doc @param {string} instruction normalized @param {Subject | undefined} subject
   */
  function composed(doc, instruction, subject) {
    const c = doc.candidate;
    return normalizeObjective(fill(A.template, { title: doc.title, revision: String(c.revision), digest: c.digest, candidate: canonicalCandidate(c), subject: subjectText(c, subject), instruction, format, ...grid }));
  }

  /**
   * What an ask carries against the objective's bound, before the person's words (ask.schema.json size).
   * @param {any} doc @param {Subject | undefined} subject
   */
  function sizeOf(doc, subject) {
    const chars = lengthOf(composed(doc, '', subject));
    const max = policy.limits.objectiveMaxChars;
    return { chars, max, over: Math.max(0, chars - max) };
  }

  /**
   * The composition's own conversation, read once for a page (Thread): the panel's thread, each turn as its page draws
   * it, its running turns read (W4) but not followed here: the panel's page polls the conversation's state, which
   * follows with the viewer's session (X11); and the stored turns with their answers, for the proposals (CC9). Reads
   * only; admits nothing (W1).
   * @param {ComposeCtx} ctx @param {any} doc
   * @returns {Promise<Thread>}
   */
  async function threadOf(ctx, doc) {
    const { principal, token } = ctx;
    /** @type {Thread} */
    const none = { thread: { state: 'none' }, conversation: null, outcomes: new Map() };
    if (!principal || !(await ownConversation(service, principal, doc))) return none;
    const labels = declarations.labels(principal);
    // viewer: whose run a finished action's kept result is (H2, the person track).
    const shown = await service.refresh(principal, doc.conversationId, token, null, { labels, follow: false, viewer: ctx.viewer });
    if (!shown) return none;
    const { doc: conversation, live } = shown;
    /** @type {Map<string, Record<string, any>>} */
    const scopes = new Map();
    for (const turn of conversation.turns) if (turn.service && turn.phase === 'ready') scopes.set(turn.turnId, await declarations.scope(turn.service, principal, token));
    const outcomes = await service.answers(principal, conversation.turns);
    return {
      thread: {
        state: 'ok',
        conversation: conversationOf(conversation, live, scopes, labels, outcomes, { id: doc.compositionId, title: doc.title }),
        polling: pollingOf(conversation),
        pollSeconds: policy.pollSeconds,
      },
      conversation,
      outcomes,
    };
  }

  return {
    threadOf,

    /**
     * The OV3 panel (contracts/workbench/compose/ask.schema.json panel).
     * @param {ComposeCtx} ctx @param {any} doc @param {Typed} [typed] what a refused ask typed, kept
     * @param {Thread} [read] the conversation as this page already read it (threadOf); read here when absent
     * @returns {Promise<Record<string, any>>}
     */
    async panelOf(ctx, doc, typed = {}, read) {
      const { run, token } = ctx;
      const state = run.canRun && token ? 'ok' : run.reason === 'disabled' ? 'disabled' : 'needs-identity';
      const subject = subjectIn(doc.candidate, typed);
      return {
        state,
        thread: (read ?? (await threadOf(ctx, doc))).thread,
        size: sizeOf(doc, subject),
        ...(state === 'ok'
          ? {
              ask: {
                maxChars: policy.compose.instructionMaxChars,
                ...(typed.instruction !== undefined ? { instruction: typed.instruction } : {}),
                ...(typed.error ? { error: typed.error } : {}),
                ...(subject ?? {}),
              },
            }
          : {}),
      };
    },

    /**
     * The ask post (input compose-ask, already validated; admin.js turns a blank instruction into empty and one past
     * its contract into too-long). A turn of the composition's own conversation, waiting for approval (W1, CD8).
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
      const doc = row.doc;
      const input = posted.input;
      /** @type {Typed} */
      const typed = { instruction: clip(String(input.instruction ?? '').replace(/\r\n?/g, '\n'), SHOWN_INSTRUCTION_MAX), ...(input.card ? { card: input.card } : {}), ...(input.binding ? { binding: input.binding } : {}) };
      /** The composer again, with what was typed kept. @param {number} status @param {Typed} ask @param {string} [notice] */
      const show = (status, ask, notice) => showComposer(ctx, { status, ...(notice ? { notice: { code: notice } } : {}), ask });

      if (posted.expired) return show(422, typed, 'expired');
      if (!run.canRun) return done(res, at, run.reason ?? 'needs-identity');
      if (!token) return done(res, at, 'needs-identity');
      if (posted.composerError) return show(422, { ...typed, error: posted.composerError });
      const instruction = normalizeObjective(input.instruction);
      if (lengthOf(instruction) > policy.compose.instructionMaxChars) return show(422, { ...typed, error: 'too-long' });
      // A form rendered for an earlier candidate revision changes nothing (7.5); nor does one about a card or a binding
      // the candidate no longer holds.
      const subject = subjectIn(doc.candidate, input);
      if (Number.parseInt(input.at, 10) !== doc.candidate.revision || ((input.card || input.binding) && !subject)) return show(409, typed, 'conflict');
      // CD9: the candidate travels whole or not at all; an objective past the bound is not proposed.
      const objective = composed(doc, instruction, subject);
      if (lengthOf(objective) > policy.limits.objectiveMaxChars) {
        logger.info('workbench composition ask not proposed', { compositionId: id, disposition: 'too-large' });
        return show(422, { ...typed, error: 'too-large' }, 'too-large');
      }
      const compose = { compositionId: id, candidateRevision: doc.candidate.revision, candidateDigest: doc.candidate.digest, instruction, ...(subject ?? {}) };
      // CD8: the composition's own conversation; the first ask starts it, and the rest are its follow-ups.
      let conversationId = await ownConversation(service, principal, doc);
      let verdict = conversationId ? await service.followUp(principal, conversationId, objective, undefined, compose) : 'not-found';
      if (verdict === 'not-found') {
        const started = await service.start(principal, { objective, projectId: null, compositionId: id, compose, title: doc.title });
        if (started.disposition !== 'created') return show(422, { ...typed, error: started.disposition === 'limit-conversations' ? 'limit-conversations' : 'too-large' });
        conversationId = started.conversationId;
        await recordConversation(deps, principal, id, conversationId);
        verdict = 'added';
      }
      if (verdict === 'added') {
        logger.info('workbench composition asked', { compositionId: id, conversationId, disposition: 'asked' });
        return done(res, at, 'asked');
      }
      if (verdict === 'conflict') return show(409, typed, 'conflict');
      return show(verdict === 'busy' ? 409 : 422, { ...typed, error: verdict === 'busy' || verdict === 'limit-turns' ? verdict : 'too-large' });
    },
  };
}
