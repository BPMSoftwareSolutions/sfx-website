// @ts-check
/**
 * The Capability Composer's canvas as its one SVG renderer receives it (docs/capability-composer-plan.md 7.7, CP4, CP6,
 * CP8; screens 2, 4, 6 to 8, 11 to 14), and the status strip (6.7): each card at its position on the grid with its ports
 * (policy/workbench compose.roles), each connector between two ports in its binding's state (3.4), the viewpoint, the
 * altitude, and an expanded card's capability circuit read from the scenario read with the person's own bearer (3.5).
 * contracts/workbench/compose/canvas.schema.json is its shape; src/views/workbench/compose/canvas.js draws it.
 *
 * The frame draws three facts itself, from members that are not codes (3.4): whether a binding is checked for the
 * candidate as it stands and whether it holds (bindingStates), whether a card's declaration is current (the drift the
 * edits track reads), and a simulation's kind (the simulate track's overlay). Nothing here compares two contracts to
 * reach a verdict (CC4): a binding holds only when a kept check for this candidate's digest answered that it does, and
 * with no check published (U31, today) every binding a kept check did not judge is drawn as not published.
 *
 * Reads (X2): the person's catalog (declarations, cached) and a capability's circuit (readScenario), with their own
 * bearer, kept per person for policy declarationCacheSeconds; a read that failed is not kept. Never on a public page.
 */
import { portsOf } from '../../lib/composition.js';
import { principalOf } from './store.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('./compose-edits.js').RegionView} RegionView */
/** @typedef {import('../../lib/composition.js').Candidate} Candidate */
/** @typedef {import('../../lib/composition.js').End} End */
/** @typedef {'unchecked'|'checked'|'stale'|'unavailable'|'not-published'} BindingState */
/** @typedef {{state: BindingState, holds?: boolean, was?: {holds: boolean, revision: number}}} BindingFact */
/**
 * @typedef {{state: 'ok', readAt: string, definitionDigest?: string, kinds: {kind: string, items: string[]}[], more?: number}
 *   | {state: 'none'|'unavailable'|'needs-identity'}} CircuitRead
 *   A circuit read as kept for one person: the navigation's items by kind, bounded (compose.circuitItemsShown), the rest
 *   counted; none when the estate answered it has no circuit, or answered no item.
 */

/**
 * A binding no kept check judged, today: no check of a candidate is published to this consumer (U31), so the estate has
 * not judged it and the page says why (CC4, CC13). When the check read is published it joins the reads app.js hands
 * the composer, and this becomes its answer: unchecked when it has not judged the candidate as it stands, unavailable
 * when it could not be read just now.
 * @type {'not-published'|'unchecked'|'unavailable'}
 */
const UNJUDGED = 'not-published';

/** The viewpoints the canvas draws from today's reads (CD17); the others are not published (the contract pins it). */
const DRAWN = Object.freeze(['capabilities', 'contracts']);

/** An estate code (contracts/workbench/compose-defs.schema.json code): a circuit item's kind, shown as answered. */
const CODE = /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/;
/** The 64 hex characters of a definition digest as the circuit read names it (external/sfx-api/scenario identity). */
const HEX64 = /^[a-f0-9]{64}$/;
/** A definition digest as a card pins it (compose-defs definitionDigest). */
const DIGEST = /^sha256:[0-9a-f]{64}$/;
/** The value rules of compose-defs label: one line, at most 200 characters. */
const LABEL_MAX = 200;
const CONTROLS = /[\u0000-\u001f\u007f]/g;

/** A word an answer carried as a label (one line, bounded), or undefined. @param {unknown} v */
const labelOf = (v) => {
  if (typeof v !== 'string') return undefined;
  const s = Array.from(v.replace(CONTROLS, ' ').trim()).slice(0, LABEL_MAX).join('').trim();
  return s || undefined;
};

/** @param {End} e */
const endKey = (e) => `${e.card}|${e.role}|${e.contractId}`;

/**
 * The kept check, when it may be used: its answer is about the digest it says it judged (H4). An answer about another
 * candidate is never used, in part or whole.
 * @param {any} check
 */
const usable = (check) => (check && check.answer && check.answer.candidateDigest === check.candidateDigest ? check : null);

/**
 * Each binding as the frame draws it (3.4, CC4, CC5), from the kept check and the candidate's digest only, never from
 * the two contracts: checked when a kept check for the candidate as it stands judged it, with the answer's own holds;
 * stale when a kept check for another digest judged it, drawn as what it was; otherwise what an unjudged binding is
 * today (not published). Shared by every page that draws a binding's fact.
 * @param {Candidate} candidate @param {any} check the composition's kept check, or null
 * @param {'not-published'|'unchecked'|'unavailable'} [unjudged]
 * @returns {Map<string, BindingFact>}
 */
export function bindingStates(candidate, check, unjudged = UNJUDGED) {
  const kept = usable(check);
  /** @type {Map<string, {id: string, holds: boolean}>} */
  const answered = new Map((kept?.answer.bindings ?? []).map((/** @type {any} */ b) => [b.id, b]));
  const current = !!kept && kept.candidateDigest === candidate.digest;
  /** @type {Map<string, BindingFact>} */
  const out = new Map();
  for (const b of candidate.bindings) {
    const judged = answered.get(b.id);
    if (judged && current) out.set(b.id, { state: 'checked', holds: judged.holds === true });
    else if (judged) out.set(b.id, { state: 'stale', was: { holds: judged.holds === true, revision: kept.candidateRevision } });
    else out.set(b.id, { state: unjudged });
  }
  return out;
}

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeCanvas(deps) {
  const { policy, reads, declarations, logger, now } = deps;
  const roles = policy.compose.roles;
  const ttl = policy.declarationCacheSeconds * 1000;
  /** Each person's circuit reads, by capability. @type {Map<string, {at: number, value: CircuitRead}>} */
  const circuits = new Map();

  const prune = () => {
    const t = now();
    for (const [k, v] of circuits) if (t - v.at >= ttl) circuits.delete(k);
  };

  /**
   * A circuit answer (external/sfx-api/scenario) as the canvas draws it: the navigation's items grouped by their own
   * kinds, each by its label as answered (else its id), at most compose.circuitItemsShown of them and the rest counted.
   * Reads only the members the contract types (status aside: the frame reads no code of it).
   * @param {any} body
   * @returns {CircuitRead}
   */
  function circuitFrom(body) {
    /** @type {any[]} */
    const items = Array.isArray(body?.navigation?.items) ? body.navigation.items : [];
    /** @type {Map<string, string[]>} */
    const kinds = new Map();
    let shown = 0;
    let more = 0;
    for (const item of items) {
      const kind = typeof item?.kind === 'string' && CODE.test(item.kind) ? item.kind : undefined;
      const label = labelOf(item?.label) ?? labelOf(item?.id);
      if (!kind || !label) continue;
      if (shown >= policy.compose.circuitItemsShown) {
        more += 1;
        continue;
      }
      kinds.set(kind, [...(kinds.get(kind) ?? []), label]);
      shown += 1;
    }
    if (!shown) return { state: 'none' };
    const digest = body?.identity?.definitionDigest;
    return {
      state: 'ok',
      readAt: new Date(now()).toISOString(),
      ...(typeof digest === 'string' && HEX64.test(digest) ? { definitionDigest: `sha256:${digest}` } : {}),
      kinds: [...kinds].map(([kind, list]) => ({ kind, items: list })),
      ...(more ? { more } : {}),
    };
  }

  /**
   * A capability's circuit, read with the person's own bearer once per declarationCacheSeconds. An answer (items, or
   * the estate saying it has none) is kept; a read that failed is not, so the next view reads again.
   * @param {string} capabilityId @param {string} principalId @param {string} token
   * @returns {Promise<CircuitRead>}
   */
  async function circuitRead(capabilityId, principalId, token) {
    prune();
    const key = `${principalOf(principalId)}\n${capabilityId}`;
    const hit = circuits.get(key);
    if (hit) return hit.value;
    const read = await /** @type {NonNullable<import('./declarations.js').DeclarationReads['readScenario']>} */ (reads?.readScenario)({ capabilityId, token });
    /** @type {CircuitRead} */
    const value = read.disposition === 'answer' ? circuitFrom(read.body) : read.disposition === 'not-found' ? { state: 'none' } : { state: read.disposition === 'ended' ? 'needs-identity' : 'unavailable' };
    if (read.disposition !== 'answer') logger.info('workbench circuit read', { capabilityId, disposition: read.disposition });
    if (value.state === 'ok' || value.state === 'none') circuits.set(key, { at: now(), value });
    return value;
  }

  /**
   * An expanded card's circuit (3.5, screen 11), as this person may read it: not while SideFX sign-in is off or without
   * their session; none when their catalog says the capability has no circuit; otherwise the circuit read.
   * @param {ComposeCtx} ctx @param {any} card
   * @returns {Promise<Record<string, any>>}
   */
  async function circuitOf(ctx, card) {
    if (!reads) return { state: 'disabled' };
    if (!ctx.principal || !ctx.token) return { state: 'needs-identity' };
    if (!reads.readScenario) return { state: 'unavailable' };
    const cap = card.capability;
    const catalog = await declarations.catalog(ctx.principal, ctx.token);
    if (catalog.state === 'ok' && catalog.rows.get(declarations.rowKey(cap.namespaceId, cap.capabilityId))?.circuitAvailable === false) return { state: 'none' };
    const read = await circuitRead(cap.capabilityId, ctx.principal, ctx.token);
    if (read.state !== 'ok') return { state: read.state };
    return {
      state: 'ok',
      readAt: read.readAt,
      ...(read.definitionDigest ? { pinned: read.definitionDigest === cap.definitionDigest } : {}),
      kinds: read.kinds,
      ...(read.more ? { more: read.more } : {}),
    };
  }

  return {
    /**
     * The canvas's data (contracts/workbench/compose/canvas.schema.json canvas): every card at its grid position with
     * its capability as read, its inputs (bound or not) and products, the count of its other declared contracts, its
     * declaration as the drift says (a card the drift does not name is unreadable: never a healthy default, CC13) and,
     * expanded (by the layout, or as the capability-circuit altitude's card), its circuit; every binding with its fact.
     * @param {ComposeCtx} ctx @param {any} doc @param {RegionView} view
     * @returns {Promise<Record<string, any>>}
     */
    async canvasOf(ctx, doc, view) {
      const { candidate, layout } = doc;
      const viewpoint = view.viewpoint ?? 'capabilities';
      const altitude = view.altitude ?? 'assembly';
      const ids = new Set(candidate.cards.map((/** @type {any} */ c) => c.id));
      const selected = view.selection?.card && ids.has(view.selection.card) ? view.selection.card : undefined;
      const bindingSelected = view.selection?.binding && candidate.bindings.some((/** @type {any} */ b) => b.id === view.selection.binding) ? view.selection.binding : undefined;
      // One altitude in: the selected card's capability circuit, else the first card's, drawn expanded in place.
      const inCard = altitude === 'capability' || altitude === 'detail' ? (selected ?? candidate.cards[0]?.id) : undefined;
      const expanded = new Set([...layout.expanded, ...(inCard ? [inCard] : [])]);
      const at = new Map(layout.positions.map((/** @type {any} */ p) => [p.card, p]));
      const bound = new Set(candidate.bindings.map((/** @type {any} */ b) => endKey(b.to)));
      const facts = bindingStates(candidate, doc.check);
      const cards = await Promise.all(
        candidate.cards.map(async (/** @type {any} */ card) => {
          const { inputs, products } = portsOf(card, roles);
          const cap = card.capability;
          const place = at.get(card.id);
          const drift = view.drift?.get(card.id);
          return {
            id: card.id,
            x: place?.x ?? 0,
            y: place?.y ?? 0,
            capability: {
              capabilityId: cap.capabilityId,
              namespaceId: cap.namespaceId,
              definitionDigest: cap.definitionDigest,
              ...(cap.revision ? { revision: cap.revision } : {}),
              ...(cap.name ? { name: cap.name } : {}),
              ...(cap.scenarioCount !== undefined ? { scenarioCount: cap.scenarioCount } : {}),
              ...(cap.variants?.length ? { variants: cap.variants } : {}),
            },
            inputs: inputs.map((k) => ({ role: k.role, contractId: k.contractId, bound: bound.has(endKey({ card: card.id, ...k })) })),
            products: products.map((k) => ({ role: k.role, contractId: k.contractId })),
            others: card.contracts.filter((/** @type {any} */ k) => !roles.inputs.includes(k.role) && !roles.products.includes(k.role)).length,
            declaration: drift ? { state: drift.state, ...(drift.state === 'newer' && drift.digest && DIGEST.test(drift.digest) ? { digest: drift.digest } : {}) } : { state: 'unreadable' },
            ...(expanded.has(card.id) ? { circuit: await circuitOf(ctx, card) } : {}),
          };
        })
      );
      return {
        state: 'ok',
        compositionId: doc.compositionId,
        title: doc.title,
        grid: { pixels: policy.compose.gridPixels, card: { columns: policy.compose.card.columns, rows: policy.compose.card.rows } },
        viewpoint: { key: viewpoint, state: DRAWN.includes(viewpoint) ? 'ok' : 'not-published' },
        altitude: { key: altitude, state: altitude === 'domain' ? 'not-published' : 'ok', ...(inCard ? { card: inCard } : {}) },
        selection: { ...(selected ? { card: selected } : {}), ...(bindingSelected ? { binding: bindingSelected } : {}) },
        cards,
        bindings: candidate.bindings.map((/** @type {any} */ b) => ({ id: b.id, from: b.from, to: b.to, ...facts.get(b.id) })),
      };
    },

    /**
     * The status strip's facts (canvas.schema.json status): draft or derived, the candidate's revision and digest, the
     * layout's revision, the last check as kept (when, whose read, the revision it judged and whether that is the
     * candidate as it stands; admissible as answered only then), and Check now, not available while no check is
     * published (U31).
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Record<string, any>}
     */
    statusOf(ctx, doc) {
      const { candidate, layout } = doc;
      const basis = candidate.basis;
      const kept = usable(doc.check);
      /** @type {Record<string, any>} */
      let check = { state: UNJUDGED === 'unchecked' ? 'none' : UNJUDGED };
      if (kept) {
        const byYou = !!ctx.principal && principalOf(ctx.principal) === principalOf(kept.readBy);
        const current = kept.candidateDigest === candidate.digest;
        check = {
          state: 'ok',
          readAt: kept.readAt,
          byYou,
          ...(!byYou && kept.readByName ? { readByName: kept.readByName } : {}),
          candidateRevision: kept.candidateRevision,
          current,
          ...(current ? { admissible: kept.answer.admissible === true } : {}),
        };
      }
      return {
        state: 'ok',
        ...(basis ? { basis: { assemblyId: basis.assemblyId, ...(basis.name ? { name: basis.name } : {}), revision: basis.revision } } : {}),
        candidate: { revision: candidate.revision, digest: candidate.digest },
        layout: { revision: layout.revision },
        check,
        checkNow: { state: 'not-published' },
      };
    },
  };
}
