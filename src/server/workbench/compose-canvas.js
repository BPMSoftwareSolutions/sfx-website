// @ts-check
/**
 * The Capability Composer's canvas as its one SVG renderer receives it (docs/capability-composer-plan.md 7.7, CP4, CP6,
 * CP8; screens 2, 4, 6 to 8, 11 to 14), and the status strip (6.7): each card at its position on the grid with its ports
 * (policy/workbench compose.roles), each connector between two ports in its binding's state (3.4), the viewpoint, the
 * altitude, and an expanded card's capability circuit read from the scenario read with the person's own bearer (3.5).
 * contracts/workbench/compose/canvas.schema.json is its shape; src/views/workbench/compose/canvas.js draws it.
 *
 * The frame draws three facts itself, from members that are not codes (3.4): whether a binding is checked for the
 * candidate as it stands and whether it holds (src/lib/composition.js bindingFacts: the one implementation every screen
 * draws), whether a card's declaration is current (the drift the edits region reads), and a simulation's kind (the
 * simulate region's overlay). Nothing here compares two contracts to reach a verdict (CC4): a binding holds only when a
 * kept check for this candidate's digest answered that it does, and with no check published (U31, today) every binding
 * a kept check did not judge is drawn as not published. The strip counts the cards moved under a current check (6.7).
 *
 * Reads (X2): a capability's declaration (declarations, cached) for an expanded card's Event, and its circuit
 * (readScenario), with the person's own bearer, kept per person for policy declarationCacheSeconds; a read that failed
 * is not kept. The circuit is read whenever a card is expanded: the catalog's circuitAvailable is no promise about it
 * (EV4: false on every row while the scenario read answered for the same capabilities). Never on a public page.
 */
import { bindingFacts, movedSince, portsOf, usableCheck } from '../../lib/composition.js';
import { principalOf } from './store.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */
/** @typedef {import('./compose-edits.js').RegionView} RegionView */
/** @typedef {import('../../lib/composition.js').End} End */
/**
 * @typedef {{state: 'ok', readAt: string, definitionDigest?: string, incomplete?: true, kinds: {kind: string, items: string[]}[], more?: number}
 *   | {state: 'none'|'unavailable'|'needs-identity'}} CircuitRead
 *   A circuit read as kept for one person: the navigation's items by kind, bounded (compose.circuitItemsShown), the rest
 *   counted; incomplete when the estate answered DECLARATION_INCOMPLETE; none when it answered it has no circuit, or
 *   answered no item.
 */

/** The scenario read's status for a declaration the estate holds incomplete (external/sfx-api/scenario status). */
const INCOMPLETE = 'DECLARATION_INCOMPLETE';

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
/** The scenarios an Event names (compose/canvas event scenarios: the details read names at most twenty, V5). */
const SCENARIOS_MAX = 20;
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
   * kinds (binding, capability, contract, event, operation, port, provider and whatever else the estate answers), each
   * kind where it first appears and each item by its label as answered (else its id, such as contract:113858), at most
   * compose.circuitItemsShown of them in the order answered and the rest counted, however long and mixed the answer.
   * Reads only the members the contract types: the items, the identity's digest, and the status, which says whether
   * the declaration is incomplete (DECLARATION_INCOMPLETE); no item's own status is a fact the frame draws.
   * @param {any} body
   * @returns {CircuitRead}
   */
  function circuitFrom(body) {
    /** @type {any[]} */
    const items = Array.isArray(body?.navigation?.items) ? body.navigation.items : [];
    /** @type {Map<string, string[]>} */
    const kinds = new Map();
    const max = policy.compose.circuitItemsShown;
    let shown = 0;
    let more = 0;
    for (const item of items) {
      const kind = typeof item?.kind === 'string' && CODE.test(item.kind) ? item.kind : undefined;
      const label = labelOf(item?.label) ?? labelOf(item?.id);
      if (!kind || !label) continue;
      if (shown >= max) {
        more += 1;
        continue;
      }
      const list = kinds.get(kind);
      if (list) list.push(label);
      else kinds.set(kind, [label]);
      shown += 1;
    }
    if (!shown) return { state: 'none' };
    const digest = body?.identity?.definitionDigest;
    return {
      state: 'ok',
      readAt: new Date(now()).toISOString(),
      ...(typeof digest === 'string' && HEX64.test(digest) ? { definitionDigest: `sha256:${digest}` } : {}),
      ...(body?.status === INCOMPLETE ? { incomplete: /** @type {const} */ (true) } : {}),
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
   * their session; otherwise the circuit read, whenever the card is expanded (EV4: the catalog's circuitAvailable says
   * nothing about it, so it is never consulted). Its answer says what is drawn: its items (with the incomplete note
   * when the estate answers the declaration incomplete), or the absence (none found, unavailable).
   * @param {ComposeCtx} ctx @param {any} card
   * @returns {Promise<Record<string, any>>}
   */
  async function circuitOf(ctx, card) {
    if (!reads) return { state: 'disabled' };
    if (!ctx.principal || !ctx.token) return { state: 'needs-identity' };
    if (!reads.readScenario) return { state: 'unavailable' };
    const cap = card.capability;
    const read = await circuitRead(cap.capabilityId, ctx.principal, ctx.token);
    if (read.state !== 'ok') return { state: read.state };
    return {
      state: 'ok',
      readAt: read.readAt,
      ...(read.definitionDigest ? { pinned: read.definitionDigest === cap.definitionDigest } : {}),
      ...(read.incomplete ? { incomplete: true } : {}),
      kinds: read.kinds,
      ...(read.more ? { more: read.more } : {}),
    };
  }

  /**
   * An expanded card's Event (3.5, screen 11): its scenarios, the root first, each by its declared name or its id, from
   * the person's details read (declarations.declaration: cached, read with their own bearer), and only while the
   * catalog declares the revision the card pins (its declaration current), so they are that revision's (X6). Otherwise
   * the Event shows the scenario count the card kept, and the state says why.
   * @param {ComposeCtx} ctx @param {any} card @param {{state: string} | undefined} drift the card's declaration fact
   * @returns {Promise<Record<string, any>>}
   */
  async function eventOf(ctx, card, drift) {
    if (!reads) return { state: 'disabled' };
    if (!ctx.principal || !ctx.token) return { state: 'needs-identity' };
    if (drift?.state !== 'current') return { state: 'unavailable' };
    const d = await declarations.declaration(card.capability.capabilityId, ctx.principal, ctx.token);
    if (d === 'not-found' || d === 'unavailable' || d.status !== 'READ') return { state: 'unavailable' };
    const list = d.scenarioList.slice(0, SCENARIOS_MAX);
    if (!list.length) return { state: 'none' };
    const more = d.scenarios - list.length;
    return {
      state: 'ok',
      readAt: d.readAt,
      scenarios: list.map((s) => ({ id: s.id, ...(s.name ? { name: s.name } : {}), ...(s.root === true ? { root: /** @type {const} */ (true) } : {}) })),
      ...(more > 0 ? { more } : {}),
    };
  }

  return {
    /**
     * The canvas's data (contracts/workbench/compose/canvas.schema.json canvas): every card at its grid position with
     * its capability as read, its inputs (bound or not) and products, the count of its other declared contracts, its
     * declaration as the drift says (a card the drift does not name is unreadable: never a healthy default, CC13) and,
     * expanded (by the layout, or as the capability-circuit altitude's card), its circuit and its Event; every binding
     * with its fact (src/lib/composition.js bindingFacts: not published while no check is, U31).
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
      const facts = bindingFacts(candidate, doc.check);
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
            // The card it is inside (docs/composition-lifecycle.md 2.3, 2.4): drawn so, with no port offered for binding.
            ...(card.within ? { within: card.within } : {}),
            ...(expanded.has(card.id) ? { circuit: await circuitOf(ctx, card), event: await eventOf(ctx, card, drift) } : {}),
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
     * candidate as it stands; only then, admissible as answered and how many cards have moved under it), and Check now,
     * not available while no check is published (U31).
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Record<string, any>}
     */
    statusOf(ctx, doc) {
      const { candidate, layout } = doc;
      const basis = candidate.basis;
      const kept = usableCheck(doc.check);
      // No usable check is kept, and none is published to this consumer (U31): the strip says so. A check that is
      // published but not kept here (none) and one that could not be read (unavailable) join with the check read.
      /** @type {Record<string, any>} */
      let check = { state: 'not-published' };
      if (kept) {
        const byYou = !!ctx.principal && principalOf(ctx.principal) === principalOf(kept.readBy);
        const current = kept.candidateDigest === candidate.digest;
        // How many cards sit elsewhere than when the check was read (6.7, CC2: layout only), when its layout was kept.
        const moved = current && doc.checkedLayout ? movedSince(layout, doc.checkedLayout) : 0;
        check = {
          state: 'ok',
          readAt: kept.readAt,
          byYou,
          ...(!byYou && kept.readByName ? { readByName: kept.readByName } : {}),
          candidateRevision: kept.candidateRevision,
          current,
          ...(current ? { admissible: kept.answer.admissible === true } : {}),
          ...(moved ? { moved } : {}),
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
