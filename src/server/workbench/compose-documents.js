// @ts-check
/**
 * The Capability Composer's documents and catalog (docs/capability-composer-plan.md CP2, CP3; screens 1 to 3): the
 * person's compositions, a composition's document posts (new, rename, duplicate, delete: CD18), and the catalog panel.
 *
 * The compositions page lists the person's compositions, newest change first, each with its size, its thumbnail (its
 * cards at their stored positions, geometry only) and its last check as kept (CC5): today no check is published to this
 * consumer (U31), so a composition with none says exactly that, and one with a kept check draws it as read, for the
 * candidate as it stands or stale, its bindings counted through src/lib/composition.js bindingFacts (3.4: the one
 * implementation every screen draws).
 *
 * The catalog is read with the person's own bearer and reused for that person within the declarations' cache interval
 * (src/server/workbench/declarations.js catalog), never stored and never read for a public page (H6). Reading it runs
 * nothing (X2). Its sections are the namespaces the estate answers (CD14), and its search is a plain filter over what the
 * catalog answered: a row's declared name, id and promise. Finding by meaning is OV3's work, as an approved objective
 * (CD14, GD14). The search text is never logged (CC15). Every word a row shows is the read's (CC14). A row says nothing
 * about a circuit: the catalog's circuitAvailable is no promise about the circuit read (EV4), and an expanded card reads
 * its circuit itself.
 */
import { bindingFacts, usableCheck } from '../../lib/composition.js';
import { drawnRows } from '../../lib/canvas-layout.js';
import { principalOf } from './store.js';
import { runCaptureSummary } from './compose-derive.js';

/** @typedef {import('./compose-admin.js').ComposeCtx} ComposeCtx */

/** At most `max` code points. @param {string} s @param {number} max */
const clip = (s, max) => (Array.from(s).length <= max ? s : Array.from(s).slice(0, max).join('').trimEnd());

/**
 * The view contract's own rules for a row (contracts/workbench/compose/catalog.schema.json row): what a request can name
 * (compose-defs capabilityId and namespaceId, the patterns policy/sfx-api gives its path parameters), the digest a card
 * pins (compose-defs definitionDigest), and the longest name (compose-defs label) and promise a row carries.
 */
const CAPABILITY = /^[a-z0-9][a-z0-9.-]{0,199}$/;
const NAMESPACE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const NAME_MAX = 200;
const PROMISE_MAX = 2000;
/** Characters no word a row shows may hold: it is shown on one line. */
const BREAKS = /[\u0000-\u001f\u007f\s]+/g;

/** A declared word on one line, bounded, or undefined when the read has none (X8). @param {unknown} v @param {number} max */
const lineOf = (v, max) => {
  if (typeof v !== 'string') return undefined;
  const s = clip(v.replace(BREAKS, ' ').trim(), max);
  return s ? s : undefined;
};

/** A count the read answered, or undefined. @param {unknown} v */
const countOf = (v) => (Number.isInteger(v) && /** @type {number} */ (v) >= 0 ? /** @type {number} */ (v) : undefined);

/**
 * @param {import('./compose-admin.js').ComposeDeps} deps
 */
export function createComposeDocuments(deps) {
  const { paths, compositions, declarations, policy, composeCopy, renderer, done } = deps;
  const titleMax = policy.compose.titleMaxChars;

  /** A title as stored: the person's words, cut to the policy's bound. @param {string | undefined} raw @param {string} fallback */
  const titleOf = (raw, fallback) => clip((raw ?? '').trim() || fallback, titleMax);

  /** The canvas's geometry, from policy (a card's footprint and one grid unit's pixels), for a card's drawn height. */
  const drawBounds = { pixels: policy.compose.gridPixels, card: policy.compose.card };
  /**
   * A composition's thumbnail (catalog.schema.json thumb; screen 1): each card at its stored position (a card the layout
   * places nowhere sits at the origin, as the canvas draws it), as tall as it is drawn collapsed, and each binding from
   * one card to the other. Geometry only (CC16): the row says the words and the facts.
   * @param {any} doc
   */
  const thumbOf = (doc) => {
    /** @type {Map<string, {x: number, y: number}>} */
    const at = new Map(doc.layout.positions.map((/** @type {any} */ p) => [p.card, p]));
    return {
      columns: policy.compose.card.columns,
      cards: doc.candidate.cards.map((/** @type {any} */ c) => ({ id: c.id, x: at.get(c.id)?.x ?? 0, y: at.get(c.id)?.y ?? 0, rows: drawnRows(c, policy.compose.roles, drawBounds) })),
      bindings: doc.candidate.bindings.map((/** @type {any} */ b) => ({ from: b.from.card, to: b.to.card })),
    };
  };

  /**
   * A composition's last check as kept (CC5), as the list draws it (3.4): none kept (or none whose answer may be used,
   * H4) is not published (U31); one kept for the candidate as it stands is checked; one kept for an earlier revision is
   * stale, shown as what it was. Its bindings are counted through bindingFacts, the one implementation of a binding's
   * fact: judged, the candidate's bindings it judged; held, those that held. holds and admissible are the estate's own
   * booleans (CC4).
   * @param {any} doc @param {string | null} viewer the viewer's principal
   */
  const lastCheckOf = (doc, viewer) => {
    const k = usableCheck(doc.check);
    if (!k) return { state: 'not-published' };
    const judged = [...bindingFacts(doc.candidate, k).values()].filter((f) => f.state === 'checked' || f.state === 'stale');
    const held = judged.filter((f) => (f.state === 'checked' ? f.holds : f.state === 'stale' && f.was.holds)).length;
    return {
      state: k.candidateDigest === doc.candidate.digest ? 'checked' : 'stale',
      holds: held === judged.length,
      held,
      judged: judged.length,
      admissible: k.answer.admissible === true,
      revision: k.candidateRevision,
      readAt: k.readAt,
      readBy: k.readBy,
      ...(k.readByName ? { readByName: k.readByName } : {}),
      mine: viewer !== null && principalOf(k.readBy) === viewer,
    };
  };

  /**
   * What the panel was asked (query/workbench v4 q and section, or a place post's, already validated): the search text,
   * trimmed and bounded by policy compose.searchMaxChars, and the section.
   * @param {Record<string, string>} query
   * @returns {{q?: string, section?: string}}
   */
  const askedOf = (query) => {
    const q = query.q ? clip(query.q.trim(), policy.compose.searchMaxChars) : '';
    return { ...(q ? { q } : {}), ...(query.section ? { section: query.section } : {}) };
  };

  /**
   * One catalog row as the panel shows it (catalog.schema.json row), or null when the website could not name it in a
   * request. Every member is the read's (CC14); onCanvas names the cards of this composition that place it.
   * @param {Record<string, unknown>} r @param {Map<string, string[]>} placed
   */
  const rowOf = (r, placed) => {
    const capabilityId = r.capabilityId;
    const namespaceId = r.namespaceId;
    if (typeof capabilityId !== 'string' || !CAPABILITY.test(capabilityId) || typeof namespaceId !== 'string' || !NAMESPACE.test(namespaceId)) return null;
    const name = lineOf(r.name, NAME_MAX);
    const promise = lineOf(r.promise, PROMISE_MAX);
    const scenarioCount = countOf(r.scenarioCount);
    const cards = placed.get(declarations.rowKey(namespaceId, capabilityId));
    return {
      capabilityId,
      namespaceId,
      ...(name ? { name } : {}),
      ...(promise ? { promise } : {}),
      ...(typeof r.definitionDigest === 'string' && DIGEST.test(r.definitionDigest) ? { definitionDigest: r.definitionDigest } : {}),
      ...(scenarioCount !== undefined ? { scenarioCount } : {}),
      ...(cards ? { onCanvas: cards } : {}),
    };
  };

  /**
   * Whether a row matches every word of the search in its declared name, its id or its promise: a plain filter over
   * what the catalog answered, never by meaning (CD14).
   * @param {{capabilityId: string, name?: string, promise?: string}} row @param {string[]} terms lower-cased
   */
  const matches = (row, terms) => {
    const text = `${row.name ?? ''}\n${row.capabilityId}\n${row.promise ?? ''}`.toLowerCase();
    return terms.every((t) => text.includes(t));
  };

  return {
    /**
     * The compositions page (screen 1): the person's compositions, newest change first, with the limit one person keeps;
     * a viewer with no SideFX principal keeps none.
     * @param {ComposeCtx} ctx
     */
    async listPage(ctx) {
      const items = ctx.principal ? await compositions.list(ctx.principal) : [];
      const viewer = ctx.principal ? principalOf(ctx.principal) : null;
      return {
        ...ctx.base,
        run: ctx.run,
        compositions: {
          state: !ctx.principal ? 'needs-identity' : items.length ? 'ok' : 'none',
          items: items.map((d) => ({
            id: d.compositionId,
            title: d.title,
            updatedAt: d.updatedAt,
            revision: d.candidate.revision,
            digest: d.candidate.digest,
            cards: d.candidate.cards.length,
            bindings: d.candidate.bindings.length,
            ...(d.candidate.runCapture ? { runCapture: runCaptureSummary(d.candidate.runCapture) } : {}),
            ...(d.candidate.basis ? { basis: d.candidate.basis } : {}),
            check: lastCheckOf(d, viewer),
            thumb: thumbOf(d),
          })),
          limit: policy.compose.compositionsPerPrincipal,
        },
      };
    },

    /**
     * The catalog panel (screens 2 and 3; contracts/workbench/compose/catalog.schema.json catalog): the person's own
     * catalog read, its sections with their counts, and what the search and the section found, at most
     * policy compose.catalogRowsShown rows. Idle while nothing is asked.
     * @param {ComposeCtx} ctx @param {any} doc
     * @returns {Promise<Record<string, any>>}
     */
    async catalogPanel(ctx, doc) {
      // A refused Add re-renders the composer: the search it kept is the post's own (compose-place q and section).
      const asked = askedOf(ctx.post?.intent === 'compose-place' ? ctx.post.input : ctx.query);
      if (!ctx.token || !ctx.principal) return { state: ctx.run.reason === 'disabled' ? 'disabled' : 'needs-identity', ...asked };
      const read = await declarations.catalog(ctx.principal, ctx.token);
      if (read.state !== 'ok') return { state: 'unavailable', ...asked };

      /** The cards that place each capability, by the catalog's key. @type {Map<string, string[]>} */
      const placed = new Map();
      for (const card of doc.candidate.cards) {
        const key = declarations.rowKey(card.capability.namespaceId, card.capability.capabilityId);
        placed.set(key, [...(placed.get(key) ?? []), card.id]);
      }
      const rows = [...read.rows.values()].map((r) => rowOf(r, placed)).filter((r) => r !== null);
      const terms = asked.q ? asked.q.toLowerCase().split(/\s+/).filter(Boolean) : [];
      const found = terms.length ? rows.filter((r) => matches(r, terms)) : rows;

      /** Each namespace the catalog answers, in order of its id, with its count and, while a search is asked, its matches. */
      /** @type {Map<string, {namespaceId: string, count: number, matches?: number}>} */
      const sections = new Map();
      for (const r of rows) {
        const s = sections.get(r.namespaceId) ?? { namespaceId: r.namespaceId, count: 0, ...(asked.q ? { matches: 0 } : {}) };
        s.count += 1;
        sections.set(r.namespaceId, s);
      }
      if (asked.q) for (const r of found) /** @type {{matches: number}} */ (sections.get(r.namespaceId)).matches += 1;
      const shown = asked.section ? found.filter((r) => r.namespaceId === asked.section) : found;

      return {
        state: 'ok',
        ...asked,
        readAt: read.readAt,
        total: read.rows.size,
        sections: [...sections.values()].sort((a, b) => (a.namespaceId < b.namespaceId ? -1 : a.namespaceId > b.namespaceId ? 1 : 0)),
        ...(asked.q || asked.section
          ? { results: shown.length ? { state: 'ok', count: shown.length, items: shown.slice(0, policy.compose.catalogRowsShown) } : { state: 'none', count: 0, items: [] } }
          : {}),
      };
    },

    /**
     * The document posts.
     * @param {ComposeCtx} ctx
     */
    async post(ctx) {
      const { req, res, url, route, post, principal } = ctx;
      const input = /** @type {NonNullable<ComposeCtx['post']>} */ (post).input;
      const intent = /** @type {NonNullable<ComposeCtx['post']>} */ (post).intent;
      const at = 'id' in route ? paths.composition(route.id) : paths.compose();
      if (post?.expired) return done(res, at, 'expired');
      if (!principal) return route.kind === 'compose' ? done(res, paths.compose(), 'needs-identity') : renderer.notFound(req, res, url);
      switch (intent) {
        case 'compose-new': {
          const made = await compositions.create(principal, titleOf(input.title, composeCopy.frame.defaultTitle));
          if (made.disposition !== 'composition-created') return done(res, paths.compose(), made.disposition);
          return done(res, paths.composition(made.compositionId), made.disposition);
        }
        case 'compose-rename': {
          if (!('id' in route)) return renderer.notFound(req, res, url);
          const verdict = await compositions.rename(principal, route.id, titleOf(input.title, composeCopy.frame.defaultTitle));
          return verdict === 'not-found' ? renderer.notFound(req, res, url) : done(res, at, verdict);
        }
        case 'compose-duplicate': {
          if (!('id' in route)) return renderer.notFound(req, res, url);
          const row = await compositions.get(principal, route.id);
          if (!row) return renderer.notFound(req, res, url);
          const made = await compositions.duplicate(principal, route.id, titleOf(composeCopy.frame.copyTitle.replace('{title}', () => row.doc.title), composeCopy.frame.defaultTitle));
          if (made.disposition === 'not-found') return renderer.notFound(req, res, url);
          if (made.disposition !== 'composition-duplicated') return done(res, at, made.disposition);
          return done(res, paths.composition(made.compositionId), made.disposition);
        }
        case 'compose-delete': {
          if (!('id' in route)) return renderer.notFound(req, res, url);
          const verdict = await compositions.remove(principal, route.id);
          return verdict === 'not-found' ? renderer.notFound(req, res, url) : done(res, paths.compose(), verdict);
        }
        default:
          return renderer.notFound(req, res, url);
      }
    },
  };
}
