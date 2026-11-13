// @ts-check
/**
 * The Capability Composer's edits (docs/capability-composer-plan.md 7.5, CP4, CP7, CD18; screens 4 to 6, 9, 10, 14,
 * 15): each a post with its own closed input contract, already validated by src/server/workbench/admin.js. A change of
 * meaning makes the candidate's next revision (src/lib/composition.js) and keeps it (CC6); a change of layout moves only
 * the layout (CC2). A form rendered for an earlier candidate revision changes nothing and answers the conflict notice.
 *
 *   place, bind, unbind, remove    the candidate's own edits
 *   move, arrange, expand          the layout's
 *   repin                          a card takes the revision its catalog row declares now (X6): the card keeps its id;
 *                                  a binding its new declaration no longer declares is removed, and the notice says so
 *   undo, redo, restore            a kept revision's candidate as the next revision (CD18): undo and redo walk the
 *                                  composition's history, restore takes any revision the trail keeps; a finished
 *                                  revision is never rewritten, and an entry no longer kept is dropped
 *
 * Also here, as the page's regions receive them (contracts/workbench/compose/edits.schema.json): each card's drift (the
 * digest it pins against the digest the person's catalog answers now: one capability against itself over time, X6),
 * the inspector (a card, a binding, the candidate's findings, the trail) and the outline form.
 *
 * It never judges a binding (CC4): a connector is drawn as a claim, unchecked, and only the estate's kept answer could
 * say whether it holds; a finding is drawn through its outcome view as answered. A card is placed or re-pinned only as
 * the person's own validated reads resolve it (CC3), and only the person's post removes one (CC13): no read does.
 */
import { bind, bindingFacts, declarationFact, historyRestored, historyStep, moveTo, nextIds, place, portsOf, refused, remove, repin, restored, setExpanded, unbind } from '../../lib/composition.js';
import { arrange, freeSpot } from '../../lib/canvas-layout.js';
import { classifyOutcome } from '../../lib/outcome.js';
import { resolveOutcome } from '../../lib/outcome-view.js';
import { validate as validOutcome } from '../../generated/validators/workbench-outcome-model.js';
import { principalOf } from './store.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {{state: 'current'|'newer'|'gone'|'unreadable', digest?: string}} Drift  A card's declaration fact (lib DeclarationFact). */
/** @typedef {import('../../lib/composition.js').Card} Card */
/** @typedef {import('../../lib/composition.js').Candidate} Candidate */
/** @typedef {import('../../lib/composition.js').Layout} Layout */
/** @typedef {import('../../lib/outcome-view.js').OutcomeModel} OutcomeModel */
/** @typedef {{card?: string, binding?: string, inspect?: 'findings'|'trail'}} Selection */
/** @typedef {{drift: Map<string, Drift>, selection: Selection, viewpoint: string, altitude: string}} RegionView */
/**
 * The published outcome view for a contract id, when the composition root hands one in (src/server/workbench/views.js
 * published): a finding is then drawn through the view its contract's owner published, and generically until then.
 * @typedef {(contractId: string) => Promise<any>} PublishedView
 */

/** What each refusal of src/lib/composition.js is called in the composer's notices. */
const REFUSAL_NOTICE = Object.freeze({
  'limit-cards': 'limit-cards',
  'limit-bindings': 'limit-bindings',
  'out-of-bounds': 'off-canvas',
  duplicate: 'already-bound',
  unchanged: 'unchanged',
  'no-port': 'conflict',
  'same-card': 'conflict',
  'not-found': 'conflict',
  conflict: 'conflict',
  empty: 'conflict',
});

/** A binding end as a form posts it: card|role|contractId. @param {string} field */
const endOf = (field) => {
  const [card, role, ...rest] = field.split('|');
  return { card, role, contractId: rest.join('|') };
};

/** The members of a card's capability a re-pin may change, as the inspector names them (edits copy card.members). */
const MEMBERS = /** @type {const} */ (['name', 'contracts', 'scenarios', 'variants']);

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeEdits(deps) {
  // services: the declared services (content/workbench-services), as admin.js hands them in: a card links to its own.
  const { paths, compositions, declarations, policy, renderer, done, showComposer, services } = deps;
  const roles = policy.compose.roles;
  const { bounds, layoutBounds } = compositions;
  /** Optional until the composition root hands it in: without it every record is drawn generically. */
  const published = /** @type {{published?: PublishedView}} */ (deps).published;
  const outcomeBounds = { ...policy.outcomes, replyMaxChars: policy.retained.replyMaxChars };

  /**
   * The answer to a change: 303 to the composition with its notice, or the refusal's notice.
   * @param {ComposeCtx} ctx @param {{disposition: string}} result @param {string} notice @param {Record<string, string>} [more]
   */
  function answer(ctx, result, notice, more = {}) {
    const { req, res, url, route } = ctx;
    const at = paths.composition(/** @type {{id: string}} */ (route).id);
    if (result.disposition === 'not-found') return renderer.notFound(req, res, url);
    if (result.disposition === 'ok') return done(res, at, notice, more);
    return done(res, at, /** @type {Record<string, string>} */ (REFUSAL_NOTICE)[result.disposition] ?? 'conflict');
  }

  /** @param {string} s */
  const int = (s) => Number.parseInt(s, 10);

  /**
   * The layout a restored candidate needs: a card it brings back (an undone removal) has no position any more, so it
   * takes the first free spot, as a placed card does. The same layout when every card has one.
   * @param {Layout} layout @param {Candidate} candidate
   */
  function placedBack(layout, candidate) {
    let next = layout;
    for (const c of candidate.cards) {
      if (next.positions.some((p) => p.card === c.id)) continue;
      const spot = freeSpot(next, layoutBounds);
      if (!spot) break;
      const moved = moveTo(next, c.id, spot.x, spot.y, layoutBounds);
      if (!refused(moved)) next = moved;
    }
    return next;
  }

  /** The revision numbers this composition keeps (the trail). @param {string} principal @param {string} id */
  const keptOf = async (principal, id) => new Set((await compositions.store.revisions(principal, id)).map((r) => /** @type {number} */ (r.candidate.revision)));

  /**
   * Records inside a kept answer (a check's findings), each drawn through the outcome view published for its contract,
   * or generically with its Data tab (docs/outcome-views-plan.md): never validated against the record's own contract
   * here (invariant G), never restyling the frame's facts (3.4).
   * @param {any[]} records @param {string} principalId
   * @returns {Promise<OutcomeModel[]>}
   */
  async function modelsOf(records, principalId) {
    if (!records.length) return [];
    /** @type {Map<string, any>} */
    const views = new Map();
    /** @type {Set<string>} */
    const pending = new Set();
    const context = {
      bounds: outcomeBounds,
      principalId,
      /** @param {string} id */
      views(id) {
        if (!views.has(id)) pending.add(id);
        return views.get(id);
      },
    };
    const classified = records.map((r) => classifyOutcome(JSON.stringify(r), outcomeBounds, { structured: r }));
    let models = classified.map((c) => resolveOutcome(c, context));
    for (let depth = 0; published && pending.size && depth <= outcomeBounds.maxNestedDepth; depth++) {
      const ids = [...pending];
      pending.clear();
      await Promise.all(ids.map(async (id) => views.set(id, await published(id))));
      models = classified.map((c) => resolveOutcome(c, context));
    }
    for (const m of models) if (!validOutcome(m)) throw new Error('a kept finding as drawn violates the outcome model contract');
    return models;
  }

  /**
   * Who read and when, as kept with a check (CC5).
   * @param {any} check @param {Candidate} candidate @param {string} principal
   */
  const provenanceOf = (check, candidate, principal) => ({
    readAt: check.readAt,
    readBy: check.readBy,
    readByYou: check.readBy === principalOf(principal),
    ...(check.readByName ? { readByName: check.readByName } : {}),
    answerDigest: check.answerDigest,
    candidateRevision: check.candidateRevision,
    candidateDigest: check.candidateDigest,
    current: check.candidateDigest === candidate.digest,
  });

  /**
   * A binding's end as the inspector shows it: the card, the port its declaration answered, and the card's capability
   * as kept (its declared name only when it carries one, CC14).
   * @param {Map<string, Card>} cards @param {{card: string, role: string, contractId: string}} e
   */
  const endView = (cards, e) => {
    const cap = cards.get(e.card)?.capability;
    return { card: e.card, role: e.role, contractId: e.contractId, ...(cap ? { capabilityId: cap.capabilityId } : {}), ...(cap?.name ? { name: cap.name } : {}) };
  };

  /**
   * A card's ports as kept, each with what it is bound to and that binding's fact (3.4): inputs and products by
   * policy compose.roles (CC14); a contract in another role is a declared contract, not a port (V5).
   * @param {Candidate} candidate @param {Card} card @param {Map<string, any>} facts
   */
  function portsView(candidate, card, facts) {
    const cards = new Map(candidate.cards.map((c) => [c.id, c]));
    const { inputs, products } = portsOf(card, roles);
    /** @param {{role: string, contractId: string}} k @param {'in'|'out'} dir */
    const port = (k, dir) => ({
      role: k.role,
      contractId: k.contractId,
      bindings: candidate.bindings
        .filter((b) => {
          const e = dir === 'in' ? b.to : b.from;
          return e.card === card.id && e.role === k.role && e.contractId === k.contractId;
        })
        .map((b) => ({ id: b.id, ...endView(cards, dir === 'in' ? b.from : b.to), fact: facts.get(b.id) ?? { state: 'unchecked' } })),
    });
    const others = card.contracts.filter((k) => !roles.inputs.includes(k.role) && !roles.products.includes(k.role)).map((k) => ({ role: k.role, contractId: k.contractId }));
    return { inputs: inputs.map((k) => port(k, 'in')), products: products.map((k) => port(k, 'out')), others };
  }

  /** The members of a kept card and its newer resolution that differ (X6: one capability against itself, no verdict). @param {Card} a @param {Card} b */
  const differs = (a, b) => {
    const set = (/** @type {string[]} */ xs) => JSON.stringify([...new Set(xs)].sort());
    const same = {
      name: (a.capability.name ?? '') === (b.capability.name ?? ''),
      contracts: set(a.contracts.map((k) => `${k.role}|${k.contractId}`)) === set(b.contracts.map((k) => `${k.role}|${k.contractId}`)),
      scenarios: a.capability.scenarioCount === b.capability.scenarioCount,
      variants: set(a.capability.variants ?? []) === set(b.capability.variants ?? []),
    };
    return MEMBERS.map((member) => ({ member, changed: !same[member] }));
  };

  /**
   * Screen 5: a card, as kept and as declared now. The declaration is read (cached) only while the catalog lists the
   * revision it pins or a newer one; no longer declared or unreadable shows what the card kept (CC13). The declared
   * service that offers its capability in its namespace, when one does (6.8).
   * @param {ComposeCtx} ctx @param {any} doc @param {string} cardId @param {Map<string, Drift>} drift
   */
  async function cardPanel(ctx, doc, cardId, drift) {
    const principal = /** @type {string} */ (ctx.principal);
    const card = /** @type {Card} */ (doc.candidate.cards.find((/** @type {Card} */ c) => c.id === cardId));
    const cap = card.capability;
    const fact = drift.get(cardId) ?? { state: 'unreadable' };
    /** @type {Record<string, any>} */
    let declared = { state: fact.state === 'gone' ? 'not-declared' : 'unavailable' };
    if ((fact.state === 'current' || fact.state === 'newer') && ctx.token) {
      const d = await declarations.declaration(cap.capabilityId, principal, ctx.token);
      if (d === 'not-found') declared = { state: 'not-declared' };
      else if (d !== 'unavailable' && d.status === 'READ') {
        declared = {
          state: 'ok',
          readAt: d.readAt,
          ...(d.digest ? { answerDigest: d.digest } : {}),
          ...(d.revision ? { revision: d.revision } : {}),
          ...(d.name ? { name: d.name } : {}),
          ...(d.promise ? { promise: d.promise } : {}),
          ...(d.intent ? { userStory: d.intent } : {}),
          scenarios: d.scenarios,
          // Each scenario as declared, the root first: its name and its given, when and then (screen 5; X1).
          scenarioList: d.scenarioList,
          variants: d.variants.map((v) => ({ code: v.status, ...(v.meaning ? { meaning: v.meaning } : {}) })),
        };
      }
    }
    // From a card, to the declared service that offers it, when one does (6.8): its declared name as read now, else as
    // the card kept it.
    const offered = services.find((s) => s.capabilityId === cap.capabilityId && s.namespaceId === cap.namespaceId);
    const serviceName = declared.name ?? cap.name;
    /** @type {Record<string, any> | undefined} */
    let take;
    if (fact.state === 'newer') {
      const resolved = ctx.token ? await compositions.resolveCard({ principalId: principal, token: ctx.token, capabilityId: cap.capabilityId, namespaceId: cap.namespaceId, cardId }) : { error: 'unavailable' };
      const taken = 'card' in resolved ? repin(doc.candidate, resolved.card, roles) : null;
      take = 'card' in resolved && taken && !refused(taken)
        ? { state: 'ok', digest: fact.digest, differs: differs(card, resolved.card), drops: taken.dropped }
        : { state: 'unavailable', digest: fact.digest };
    }
    return {
      id: card.id,
      expanded: doc.layout.expanded.includes(card.id),
      capability: cap,
      readByYou: cap.readBy === principalOf(principal),
      declaration: fact,
      declared,
      ...(take ? { take } : {}),
      ...(offered ? { service: { id: offered.id, ...(serviceName ? { name: serviceName } : {}) } } : {}),
      ports: portsView(doc.candidate, card, bindingFacts(doc.candidate, doc.check)),
    };
  }

  /**
   * What the last kept check said about one binding (screens 7 to 9): not published while no check is kept (today,
   * U31); none when the check did not judge it (it was drawn after); else its records through their views.
   * @param {any} doc @param {string} bindingId @param {string} principal
   */
  async function findingOf(doc, bindingId, principal) {
    const check = doc.check;
    if (!check) return { state: 'not-published' };
    const kept = check.answer.bindings.find((/** @type {any} */ b) => b.id === bindingId);
    if (!kept) return { state: 'none' };
    return { state: 'ok', check: provenanceOf(check, doc.candidate, principal), records: await modelsOf(kept.findings ?? [], principal) };
  }

  /**
   * Screen 9: a binding's two ends side by side, as declared and unjudged (CC4: nothing compares them), what made it,
   * the frame's fact and the finding. Ask OV3 why is offered unless the estate answered that it holds.
   * @param {ComposeCtx} ctx @param {any} doc @param {string} bindingId
   */
  async function bindingPanel(ctx, doc, bindingId) {
    const principal = /** @type {string} */ (ctx.principal);
    const b = doc.candidate.bindings.find((/** @type {any} */ x) => x.id === bindingId);
    const cards = new Map(doc.candidate.cards.map((/** @type {Card} */ c) => [c.id, c]));
    const fact = bindingFacts(doc.candidate, doc.check).get(bindingId) ?? { state: 'unchecked' };
    // What drew it: the first kept revision that has it, when the revision before it is kept too (else it was drawn
    // before the oldest revision kept, and the trail can't say when).
    const kept = await compositions.store.revisions(principal, doc.compositionId);
    const has = (/** @type {any} */ r) => r.candidate.bindings.some((/** @type {any} */ x) => x.id === bindingId);
    const first = kept.find(has);
    const before = first ? kept.find((r) => r.candidate.revision === first.candidate.revision - 1) : undefined;
    const drawn = first && (first.candidate.revision === 0 || (before && !has(before))) ? first : undefined;
    return {
      id: b.id,
      from: endView(cards, b.from),
      to: endView(cards, b.to),
      fact,
      ...(drawn ? { drawn: { revision: drawn.candidate.revision, at: drawn.at, by: drawn.by, intent: drawn.intent } } : {}),
      finding: await findingOf(doc, bindingId, principal),
      ask: !(fact.state === 'checked' && fact.holds) && ctx.run.canRun,
    };
  }

  /**
   * Screen 10: everything the last kept check said, per binding and about the whole; admissible as answered; when,
   * whose read, and whether it is for the candidate as it stands. Today no check is published (U31).
   * @param {ComposeCtx} ctx @param {any} doc
   */
  async function findingsPanel(ctx, doc) {
    const principal = /** @type {string} */ (ctx.principal);
    const check = doc.check;
    const cards = new Map(doc.candidate.cards.map((/** @type {Card} */ c) => [c.id, c]));
    const facts = bindingFacts(doc.candidate, check);
    const judged = new Map((check?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));
    const bindings = [];
    for (const b of doc.candidate.bindings) {
      const kept = judged.get(b.id);
      bindings.push({ id: b.id, from: endView(cards, b.from), to: endView(cards, b.to), fact: facts.get(b.id) ?? { state: 'unchecked' }, ...(kept ? { records: await modelsOf(kept.findings ?? [], principal) } : {}) });
    }
    if (!check) return { check: { state: 'not-published' }, bindings, whole: { state: 'not-published' } };
    const answered = check.answer.bindings;
    const whole = check.answer.findings ?? [];
    return {
      check: { state: 'ok', ...provenanceOf(check, doc.candidate, principal), admissible: check.answer.admissible === true, judged: answered.length, held: answered.filter((/** @type {any} */ b) => b.holds === true).length },
      bindings,
      departed: answered.filter((/** @type {any} */ x) => !doc.candidate.bindings.some((/** @type {any} */ b) => b.id === x.id)).map((/** @type {any} */ x) => x.id),
      whole: whole.length ? { state: 'ok', records: await modelsOf(whole, principal) } : { state: 'none' },
    };
  }

  /**
   * The trail (CD18): the kept revisions, newest first, each with what made it, when and its digest, and Restore; the
   * layout apart, with its own revision only (CC2: no layout edit is a revision of the candidate).
   * @param {ComposeCtx} ctx @param {any} doc
   */
  async function trailPanel(ctx, doc) {
    const kept = await compositions.store.revisions(/** @type {string} */ (ctx.principal), doc.compositionId);
    const isKept = new Set(kept.map((r) => r.candidate.revision));
    return {
      current: { revision: doc.candidate.revision, digest: doc.candidate.digest },
      revisions: kept.reverse().map((r) => ({
        revision: r.candidate.revision,
        at: r.at,
        by: r.by,
        intent: r.intent,
        ...(r.subject ? { subject: r.subject } : {}),
        ...(r.ref ? { ref: r.ref } : {}),
        digest: r.candidate.digest,
        cards: r.candidate.cards.length,
        bindings: r.candidate.bindings.length,
      })),
      layout: { revision: doc.layout.revision },
      canUndo: doc.history.undo.some((/** @type {number} */ r) => isKept.has(r)),
      canRedo: doc.history.redo.some((/** @type {number} */ r) => isKept.has(r)),
      older: !isKept.has(0),
    };
  }

  return {
    /**
     * Every card's declaration as the person's catalog answers it now (3.4, CP7): current, a newer revision (with its
     * digest), no longer declared, or unreadable (the catalog could not be read, or there is no SideFX session to read it
     * with). One capability against itself over time (X6). Nothing here removes a card (CC13).
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Promise<Map<string, Drift>>}
     */
    async driftOf(ctx, doc) {
      const catalog = ctx.principal && ctx.token ? await declarations.catalog(ctx.principal, ctx.token) : /** @type {const} */ ({ state: 'unavailable' });
      return new Map(
        doc.candidate.cards.map((/** @type {Card} */ c) => [
          c.id,
          catalog.state === 'ok' ? declarationFact(c.capability.definitionDigest, catalog.rows.get(declarations.rowKey(c.capability.namespaceId, c.capability.capabilityId))) : /** @type {Drift} */ ({ state: 'unreadable' }),
        ])
      );
    },

    /**
     * The inspector (contracts/workbench/compose/edits.schema.json inspector; screens 5, 9, 10 and the trail): the
     * selected card, else the selected binding, else the candidate's findings or its trail (?inspect=), else nothing
     * selected (none).
     * @param {ComposeCtx} ctx @param {any} doc @param {RegionView} view
     * @returns {Promise<Record<string, any>>}
     */
    async inspectorOf(ctx, doc, view) {
      const { selection, drift } = view;
      if (selection.card) return { state: 'ok', kind: 'card', card: await cardPanel(ctx, doc, selection.card, drift) };
      if (selection.binding) return { state: 'ok', kind: 'binding', binding: await bindingPanel(ctx, doc, selection.binding) };
      if (selection.inspect === 'findings') return { state: 'ok', kind: 'findings', findings: await findingsPanel(ctx, doc) };
      if (selection.inspect === 'trail') return { state: 'ok', kind: 'trail', trail: await trailPanel(ctx, doc) };
      return { state: 'none' };
    },

    /**
     * The outline form (edits.schema.json outline; screen 15): the same composition as a list, each card with its
     * declaration's fact, its position, its inputs and products and what each is bound to, and every input of every card
     * as a bind target, unjudged (CC4). None while nothing is placed.
     * @param {ComposeCtx} ctx @param {any} doc @param {RegionView} view
     * @returns {Promise<Record<string, any>>}
     */
    async outlineOf(ctx, doc, view) {
      void ctx;
      const cand = doc.candidate;
      if (!cand.cards.length) return { state: 'none' };
      const facts = bindingFacts(cand, doc.check);
      const at = new Map(doc.layout.positions.map((/** @type {any} */ p) => [p.card, p]));
      return {
        state: 'ok',
        cards: cand.cards.map((/** @type {Card} */ c) => {
          const p = at.get(c.id);
          return {
            id: c.id,
            capabilityId: c.capability.capabilityId,
            ...(c.capability.name ? { name: c.capability.name } : {}),
            definitionDigest: c.capability.definitionDigest,
            ...(c.capability.scenarioCount !== undefined ? { scenarioCount: c.capability.scenarioCount } : {}),
            declaration: view.drift.get(c.id) ?? { state: 'unreadable' },
            ...(p ? { position: { x: p.x, y: p.y } } : {}),
            expanded: doc.layout.expanded.includes(c.id),
            ...portsView(cand, c, facts),
          };
        }),
        targets: cand.cards.flatMap((/** @type {Card} */ c) => portsOf(c, roles).inputs.map((k) => ({ card: c.id, role: k.role, contractId: k.contractId, ...(c.capability.name ? { name: c.capability.name } : {}) }))),
        grid: { x: layoutBounds.grid.columns - layoutBounds.card.columns, y: layoutBounds.grid.rows - layoutBounds.card.rows },
      };
    },

    /**
     * Every edit post.
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { req, res, url, route, principal, token, run } = ctx;
      const post = /** @type {NonNullable<ComposeCtx['post']>} */ (ctx.post);
      const input = post.input;
      if (route.kind !== 'composition' || !principal) return renderer.notFound(req, res, url);
      const id = route.id;
      const at = paths.composition(id);
      if (post.expired) return done(res, at, 'expired');
      const revision = int(input.at);
      const max = policy.compose.historyMax;
      switch (post.intent) {
        case 'compose-place': {
          // CC3: resolved from this person's own catalog and details reads, never from the post.
          if (!token) return done(res, at, run.reason === 'disabled' ? 'disabled' : 'needs-identity');
          const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: input.capability, namespaceId: input.namespace, cardId: 'c0' });
          if ('error' in resolved) {
            if (resolved.error === 'unavailable') return done(res, at, 'unavailable');
            return showComposer(ctx, { status: 422, notice: { code: resolved.error } });
          }
          /** @type {string | undefined} */
          let placed;
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            (doc) => {
              const card = { ...resolved.card, id: nextIds(doc.counters).card };
              const spot = input.x !== undefined ? { x: int(input.x), y: int(input.y) } : freeSpot(doc.layout, layoutBounds);
              if (!spot) return { error: 'out-of-bounds' };
              const candidate = place(doc.candidate, card, bounds);
              if (refused(candidate)) return candidate;
              const layout = moveTo(doc.layout, card.id, spot.x, spot.y, layoutBounds);
              if (refused(layout)) return layout;
              placed = card.id;
              return { candidate, layout, counters: { ...doc.counters, card: doc.counters.card + 1 }, subject: card.id };
            },
            { by: 'edit', intent: 'place' }
          );
          if (result.disposition === 'out-of-bounds' && input.x === undefined) return done(res, at, 'canvas-full');
          return answer(ctx, result, 'card-placed', { ...(placed ? { card: placed } : {}), ...(input.q ? { q: input.q } : {}), ...(input.section ? { section: input.section } : {}) });
        }
        case 'compose-bind': {
          /** @type {string | undefined} */
          let made;
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            (doc) => {
              const binding = { id: nextIds(doc.counters).binding, from: endOf(input.from), to: endOf(input.to) };
              const candidate = bind(doc.candidate, binding, roles, bounds);
              if (refused(candidate)) return candidate;
              made = binding.id;
              return { candidate, counters: { ...doc.counters, binding: doc.counters.binding + 1 }, subject: binding.id };
            },
            { by: 'edit', intent: 'bind' }
          );
          return answer(ctx, result, 'bound', made ? { binding: made } : {});
        }
        case 'compose-unbind':
          return answer(ctx, await compositions.changeMeaning(principal, id, revision, (doc) => {
            const candidate = unbind(doc.candidate, input.binding);
            return refused(candidate) ? candidate : { candidate };
          }, { by: 'edit', intent: 'unbind', subject: input.binding }), 'unbound');
        case 'compose-remove':
          return answer(ctx, await compositions.changeMeaning(principal, id, revision, (doc) => {
            const candidate = remove(doc.candidate, input.card);
            return refused(candidate) ? candidate : { candidate };
          }, { by: 'edit', intent: 'remove', subject: input.card }), 'card-removed');
        case 'compose-move':
          return answer(ctx, await compositions.changeLayout(principal, id, (layout, doc) => (doc.candidate.cards.some((/** @type {any} */ c) => c.id === input.card) ? moveTo(layout, input.card, int(input.x), int(input.y), layoutBounds) : { error: 'not-found' }), 'move'), 'card-moved', { card: input.card });
        case 'compose-arrange':
          return answer(ctx, await compositions.changeLayout(principal, id, (layout, doc) => arrange(doc.candidate, layout, layoutBounds), 'arrange'), 'cards-arranged');
        case 'compose-expand': {
          const open = input.expanded === 'true';
          return answer(ctx, await compositions.changeLayout(principal, id, (layout, doc) => (doc.candidate.cards.some((/** @type {any} */ c) => c.id === input.card) ? setExpanded(layout, input.card, open) : { error: 'not-found' }), 'expand'), open ? 'card-expanded' : 'card-collapsed', { card: input.card });
        }
        case 'compose-repin': {
          // CP7, X6: the card's capability as the person's catalog and details reads answer it now (CC3), same card id.
          if (!token) return done(res, at, run.reason === 'disabled' ? 'disabled' : 'needs-identity');
          const row = await compositions.get(principal, id);
          if (!row) return renderer.notFound(req, res, url);
          if (row.doc.candidate.revision !== revision) return done(res, at, 'conflict');
          const card = row.doc.candidate.cards.find((/** @type {Card} */ c) => c.id === input.card);
          if (!card) return done(res, at, 'conflict');
          const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: card.capability.capabilityId, namespaceId: card.capability.namespaceId, cardId: card.id });
          if ('error' in resolved) {
            if (resolved.error === 'unavailable') return done(res, at, 'unavailable');
            return showComposer(ctx, { status: 422, notice: { code: resolved.error } });
          }
          /** @type {string[]} */
          let dropped = [];
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            (doc) => {
              const taken = repin(doc.candidate, resolved.card, roles);
              if (refused(taken)) return taken;
              dropped = taken.dropped;
              return { candidate: taken.candidate };
            },
            { by: 'edit', intent: 'repin', subject: card.id }
          );
          return answer(ctx, result, dropped.length ? 'card-repinned-unbound' : 'card-repinned', { card: card.id });
        }
        case 'compose-undo':
        case 'compose-redo': {
          // CD18: back to the kept revision the history names, as the next revision; never a rewrite of one.
          const step = post.intent === 'compose-undo' ? 'undo' : 'redo';
          const kept = await keptOf(principal, id);
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            async (doc) => {
              const s = historyStep(doc.history, step, doc.candidate.revision, (r) => kept.has(r), max);
              if (refused(s)) return s;
              const back = await compositions.store.revision(principal, id, s.to);
              if (!back) return { error: 'empty' };
              const candidate = restored(back.candidate, doc.candidate.revision + 1);
              const layout = placedBack(doc.layout, candidate);
              return { candidate, ...(layout !== doc.layout ? { layout } : {}), history: s.history, ref: { revision: s.to } };
            },
            { by: 'edit', intent: step }
          );
          if (result.disposition === 'empty') return done(res, at, step === 'undo' ? 'nothing-to-undo' : 'nothing-to-redo');
          return answer(ctx, result, step === 'undo' ? 'undone' : 'redone');
        }
        case 'compose-restore': {
          // CD18: any revision the trail keeps, as the next revision; the current one goes onto the undo stack.
          const to = int(input.revision);
          const kept = await keptOf(principal, id);
          const result = await compositions.changeMeaning(
            principal,
            id,
            revision,
            async (doc) => {
              if (to === doc.candidate.revision) return { error: 'unchanged' };
              const back = kept.has(to) ? await compositions.store.revision(principal, id, to) : null;
              if (!back) return { error: 'empty' };
              if (back.candidate.digest === doc.candidate.digest) return { error: 'unchanged' };
              const candidate = restored(back.candidate, doc.candidate.revision + 1);
              const layout = placedBack(doc.layout, candidate);
              return { candidate, ...(layout !== doc.layout ? { layout } : {}), history: historyRestored(doc.history, doc.candidate.revision, (r) => kept.has(r), max), ref: { revision: to } };
            },
            { by: 'edit', intent: 'restore' }
          );
          return answer(ctx, result, 'revision-restored', { inspect: 'trail' });
        }
        default:
          return renderer.notFound(req, res, url);
      }
    },
  };
}
