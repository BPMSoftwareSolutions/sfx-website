// @ts-check
/**
 * Estate readings (docs/sfx-api-integration-plan.md, section 4.6, H12): facts read from the SideFX estate,
 * stored with their provenance, and rendered on public pages from the store, never from the API (H6).
 *
 *   capture   an editor action (/admin/content). One estate read with the editor's own bearer, the answer
 *             validated by its contract (src/sfx-api/), one value projected from it (src/lib/projection.js),
 *             stored as a new, immutable document of collection `readings` (contracts/cms/estate-reading).
 *   history   a kind's readings, newest first: every capture is kept, so the collection is the history.
 *   latest    the newest reading of every declared kind, for public pages. It never throws: a reading the
 *             store can't give is left out (the page renders without it), and the answer is kept for the
 *             public cache bound either way, so a store outage costs a page no more than one read per bound.
 *
 * Kinds come from src/policy/estate-readings.json (injected). At startup every kind's projection is computed
 * from its operation's example answer (the answer contract's own `examples`), so a kind whose projection
 * can't succeed stops the server instead of failing at its first capture.
 */
import { errorFields } from '../../lib/logger.js';
import { project } from '../../lib/projection.js';
import { ContentConflictError, ContentContractError } from '../../store/content/documents.js';

/** @typedef {import('../../policy/estate-readings.js').EstateReadingsPolicy} EstateReadingsPolicy */
/** @typedef {import('../../policy/estate-readings.js').ReadingKind} ReadingKind */
/** @typedef {import('../../policy/sfx-api.js').SfxApiEstateOperationName} EstateOperationName */
/** @typedef {import('../../lib/projection.js').ReadingValue} ReadingValue */

/**
 * A stored reading (contracts/cms/estate-reading.schema.json).
 * @typedef {{
 *   id: string, kind: string, value: ReadingValue, observedAt: string, digest: string,
 *   source: {origin: string, operation: string, method: 'GET', path: string, projection: import('../../lib/projection.js').Projection},
 *   capturedBy: {principalId: string, name: string},
 * }} Reading
 */

/** What a public page receives per cited kind (contracts/page-context.schema.json `readings`). @typedef {{value: ReadingValue, observedAt: string}} PublicReading */

/**
 * A declared kind as the editor sees it: the policy entry with the request it makes.
 * @typedef {{kind: string, title: string, operation: EstateOperationName, method: 'GET', path: string, projection: import('../../lib/projection.js').Projection}} KindView
 */

/**
 * The outcome of a capture. Every refusal leaves the store unchanged.
 *   captured        stored as a new reading
 *   disabled        SideFX sign-in is off (no SFX_API_ORIGIN), so there is no API to read
 *   needs-identity  the viewer holds no SideFX session (a break-glass viewer): a capture needs the editor's own
 *   ended           the API no longer knows the editor's session
 *   unavailable     the API is down, slow, refused the read, or answered outside its contract
 *   unusable        a valid answer from which the projection can't compute a storable value
 * @typedef {{disposition: 'captured', reading: Reading}
 *   | {disposition: 'disabled'|'needs-identity'|'ended'|'unavailable'|'unusable'}} CaptureResult
 */

/** Sequence width of a reading id: <kind>.<6 digits> (contracts/cms/estate-reading.schema.json id). */
const SEQUENCE_DIGITS = 6;

/** @param {string} kind @param {number} seq */
export const readingId = (kind, seq) => `${kind}.${String(seq).padStart(SEQUENCE_DIGITS, '0')}`;

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore,
 *   estate: import('../../sfx-api/estate.js').Estate | null,
 *   policy: EstateReadingsPolicy,
 *   api: {prefix: string, operations: Record<EstateOperationName, {path: string}>},
 *   origin: string | null,
 *   example: (operation: EstateOperationName) => unknown,
 *   ttlSeconds: number,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  estate and origin: null while SideFX sign-in is disabled. example: an operation's example answer
 *   (src/sfx-api/estate.js). ttlSeconds: the public cache bound (policy/cms cache.publicTtlSeconds).
 */
export function createReadings({ store, estate, policy, api, origin, example, ttlSeconds, logger, now }) {
  /** @type {KindView[]} */
  const kinds = Object.entries(policy.readings).map(([kind, def]) => ({
    kind,
    title: def.title,
    operation: def.operation,
    method: /** @type {const} */ ('GET'),
    path: `${api.prefix}${api.operations[def.operation].path}`,
    projection: def.projection,
  }));
  for (const k of kinds) {
    if (!project(k.projection, example(k.operation)).ok) {
      throw new Error(`estate reading kind "${k.kind}": its projection can't be computed from the example answer of ${k.operation} (src/policy/estate-readings.json)`);
    }
  }
  const declared = new Set(kinds.map((k) => k.kind));
  const ttlMs = ttlSeconds * 1000;

  /** @type {{at: number, value: Record<string, PublicReading>} | null} */
  let cached = null;
  /** @type {Promise<Record<string, PublicReading>> | null} */
  let loading = null;

  /** @returns {Promise<Record<string, PublicReading>>} */
  async function loadLatest() {
    /** @type {Record<string, PublicReading>} */
    const out = {};
    try {
      const report = { unreadable: 0, unreadableIds: /** @type {string[]} */ ([]) };
      for (const { doc } of await store.list('readings', { report })) {
        // Ids sort in capture order within a kind, and list() returns id order: the last one wins.
        if (declared.has(doc.kind) && doc.id.startsWith(`${doc.kind}.`)) out[doc.kind] = { value: doc.value, observedAt: doc.observedAt };
      }
      if (report.unreadable) logger.warn('estate readings excluded: they violate their contract', { count: report.unreadable, ids: report.unreadableIds.slice(0, 50) });
    } catch (err) {
      logger.warn('estate readings unavailable; pages render without them', errorFields(err));
      return {};
    }
    return out;
  }

  /** @param {string} kind @returns {Promise<Reading[]>} oldest first */
  async function stored(kind) {
    return (await store.list('readings', { prefix: `${kind}.` })).map(({ doc }) => /** @type {Reading} */ (doc)).filter((r) => r.kind === kind);
  }

  return {
    /** Every declared kind, in policy order. */
    kinds: () => kinds,

    /** Whether captures can run at all: SideFX sign-in is enabled. */
    enabled: () => Boolean(estate && origin),

    /**
     * The newest reading of every declared kind, at most `ttlSeconds` old. Never throws.
     * @returns {Promise<Record<string, PublicReading>>}
     */
    async latest() {
      if (cached && now() - cached.at < ttlMs) return cached.value;
      loading ??= loadLatest().finally(() => {
        loading = null;
      });
      const value = await loading;
      cached = { at: now(), value };
      return value;
    },

    /**
     * A kind's readings, newest first, at most `limit`.
     * @param {string} kind @param {number} limit
     * @returns {Promise<Reading[]>}
     */
    async history(kind, limit) {
      return (await stored(kind)).reverse().slice(0, limit);
    },

    /**
     * Read the kind's operation with the editor's bearer and store the projected value as a new reading.
     * @param {string} kind  a declared kind (the capture post's contract allows no other)
     * @param {{actor: import('../viewer.js').Actor, token: string | null}} by  token: the editor's API bearer,
     *   null for a viewer without a SideFX session
     * @returns {Promise<CaptureResult>}
     */
    async capture(kind, { actor, token }) {
      const def = kinds.find((k) => k.kind === kind);
      if (!def) throw new Error(`undeclared estate reading kind "${kind}"`);
      if (!estate || !origin) return { disposition: 'disabled' };
      if (!token || typeof actor === 'string') return { disposition: 'needs-identity' };
      const by = `principal:${actor.principalId.toLowerCase()}`;

      const read = await estate.read(def.operation, token);
      if (read.disposition !== 'answer') {
        logger.info('estate reading not captured', { kind, operation: def.operation, disposition: read.disposition, by });
        return { disposition: read.disposition };
      }
      const projected = project(def.projection, read.body);
      if (!projected.ok) {
        logger.warn('estate reading not captured: the answer has no value to project', { kind, operation: def.operation, by });
        return { disposition: 'unusable' };
      }
      const observedAt = new Date(now()).toISOString();
      // A capture never overwrites: the next free sequence, written create-only; a concurrent capture takes the next.
      for (let attempt = 0; attempt < 3; attempt++) {
        const all = await store.list('readings', { prefix: `${kind}.` });
        const last = all.length ? Number(all[all.length - 1].doc.id.slice(kind.length + 1)) : 0;
        /** @type {Reading} */
        const doc = {
          id: readingId(kind, last + 1 + attempt),
          kind,
          value: projected.value,
          observedAt,
          digest: read.digest,
          source: { origin, operation: def.operation, method: 'GET', path: def.path, projection: def.projection },
          capturedBy: { principalId: actor.principalId, name: actor.name },
        };
        try {
          await store.put('readings', doc.id, doc, { ifMatch: null });
        } catch (err) {
          if (err instanceof ContentConflictError) continue;
          if (err instanceof ContentContractError) {
            logger.warn('estate reading not captured: it violates its contract', { kind, operation: def.operation, problems: err.problems, by });
            return { disposition: 'unusable' };
          }
          throw err;
        }
        cached = null;
        logger.info('estate reading captured', { kind, docId: doc.id, operation: def.operation, by });
        return { disposition: 'captured', reading: doc };
      }
      logger.warn('estate reading not captured: concurrent captures', { kind, by });
      return { disposition: 'unavailable' };
    },
  };
}

/** @typedef {ReturnType<typeof createReadings>} Readings */
