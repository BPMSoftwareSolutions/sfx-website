// @ts-check
/**
 * A finished run's evidence through the declared SideFX API (Ring 0; docs/gcp-integration-plan.md 6.2, 6.4, 6.7;
 * W5, X3, X4): reads only, each with the person's own bearer, each turning the transport's outcome into one
 * disposition, so no caller sees an HTTP status, a refusal body or an unvalidated member.
 *
 *   readEvents      GET …/events (readRunEvents): every chunk base64-decoded, its SHA-256 checked against the
 *                   chunk's, brotli-decompressed (node:zlib) within what is left of the decoded-bytes bound, parsed
 *                   and each event validated (external/sfx-api/event); the chunks contiguous from cursor 1, each
 *                   holding exactly its count, every event naming this run. The digest covers the compressed bytes
 *                   only, so it cannot bound what they expand to: the decoder is given the bound and stops at it.
 *                   Any failure makes the whole read unavailable, never partly used (H4). No chunks is an answer:
 *                   a running run, or one that retained no events.
 *   readGraph       GET …/graph (readRunGraph): the run store's graphs, null for every run the declared API executes
 *                   (a valid answer, not an unavailable one).
 *   readRetainedRun GET /retained-runs/{runId} (readRetainedRun): the run as the run store retains it.
 *   readPage        a delivered page's bytes (readRunPage) in the API's byte carrier (external/sfx-api/page): the
 *                   base64 canonical, the declared length and the declared digest exact, else unavailable. No such
 *                   read is published (U8): the composition root wires it only when the policy declares the
 *                   operation, which only a test policy does, against the fake API.
 *
 * Every read answers `not-found` (404), `ended` (401: the person's API session is over) or `unavailable` otherwise.
 * An answer about another run is never used (H4). The decoded-bytes bound is injected (G1: no policy here).
 */
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { validators } from '../generated/sfx-api.js';
import { describeErrors } from '../lib/validate.js';
import { failureOf } from './client.js';

const brotliDecompress = promisify(zlib.brotliDecompress);

/** The run id and cursor an event id names (external/sfx-api/event eventId). */
const EVENT_ID = /^urn:sfx-api:run-event:([0-9a-f-]{36}):([1-9][0-9]{0,15})$/;

/**
 * @typedef {{kind: 'not-found'} | {kind: 'ended'} | {kind: 'unavailable', cause: import('./client.js').ReadFailure}} NotRead
 *   unavailable: with its cause (client.js ReadFailure: failed, contract, bound), and nothing of the answer (H4).
 * @typedef {{kind: 'events', events: Record<string, unknown>[], digest: string} | NotRead} EventsRead
 * @typedef {{kind: 'graph', graphs: unknown[] | null, digest: string} | NotRead} GraphRead
 * @typedef {{kind: 'retained', run: Record<string, unknown>, digest: string} | NotRead} RetainedRead
 * @typedef {{kind: 'bytes', bytes: Buffer, contentType: string, digest: string} | {kind: 'not-published'} | NotRead} PageRead
 *   digest: the SHA-256 of the bytes as read (sha256:<hex>), equal to the carrier's declared digest.
 */

/**
 * A read that brought no answer, as its disposition.
 * @param {import('./client.js').Outcome} outcome
 * @returns {NotRead}
 */
function notRead(outcome) {
  if (outcome.kind === 'refused' && outcome.status === 404) return { kind: 'not-found' };
  if (outcome.kind === 'refused' && outcome.status === 401) return { kind: 'ended' };
  return { kind: 'unavailable', cause: failureOf(/** @type {any} */ (outcome)) };
}

/**
 * @param {{
 *   client: import('./client.js').SfxApiClient,
 *   maxDecodedBytes: number,
 *   logger: import('../lib/logger.js').Logger,
 * }} deps  maxDecodedBytes: policy/sfx-api readRunEvents.maxDecodedBytes, what one read's chunks may expand to.
 */
export function createRunEvidence({ client, maxDecodedBytes, logger }) {
  /** @param {string} why @param {import('./client.js').ReadFailure} [cause] contract unless the decoded bound was passed */
  const refuse = (why, cause = 'contract') => {
    logger.warn('sfx-api events read refused', { operation: 'readRunEvents', problems: [why] });
    return /** @type {const} */ ({ kind: 'unavailable', cause });
  };

  return {
    /**
     * Every retained event of one run, decoded and verified (W5), or why there are none to use.
     * @param {{runId: string, token: string}} req
     * @returns {Promise<EventsRead>}
     */
    async readEvents({ runId, token }) {
      const outcome = await client.call('readRunEvents', { answer: 'events', token, params: { runId } });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {{runId: string, chunkCount: number, lastCursor?: number, chunks: {firstCursor: number, lastCursor: number, recordCount: number, sha256: string, content: string}[]}} */ (outcome.body);
      if (body.runId !== runId) return refuse('the answer names another run');
      if (body.chunkCount !== body.chunks.length) return refuse('chunkCount is not the number of chunks');
      const lastChunk = body.chunks[body.chunks.length - 1];
      if (lastChunk ? body.lastCursor !== lastChunk.lastCursor : body.lastCursor !== undefined) return refuse('lastCursor is not the last chunk\'s');
      /** @type {Record<string, unknown>[]} */
      const events = [];
      let budget = maxDecodedBytes;
      let next = 1;
      for (const chunk of body.chunks) {
        if (chunk.firstCursor !== next || chunk.lastCursor < chunk.firstCursor || chunk.recordCount !== chunk.lastCursor - chunk.firstCursor + 1) return refuse('the chunks are not contiguous from cursor 1');
        const compressed = Buffer.from(chunk.content, 'base64');
        if (crypto.createHash('sha256').update(compressed).digest('hex') !== chunk.sha256) return refuse('a chunk\'s digest differs from its bytes');
        let decoded;
        try {
          decoded = /** @type {Buffer} */ (await brotliDecompress(compressed, { maxOutputLength: Math.max(1, budget) }));
        } catch {
          return refuse('a chunk does not decompress within the decoded-bytes bound', 'bound');
        }
        budget -= decoded.length;
        if (budget < 0) return refuse('the chunks expand past the decoded-bytes bound', 'bound');
        let batch;
        try {
          batch = JSON.parse(decoded.toString('utf8'));
        } catch {
          return refuse('a chunk is not a JSON array');
        }
        if (!Array.isArray(batch) || batch.length !== chunk.recordCount) return refuse('a chunk does not hold its count of events');
        for (const event of batch) {
          if (!validators.event(event)) return refuse(describeErrors(validators.event.errors).join('; '));
          const named = EVENT_ID.exec(event.eventId);
          if (!named || named[1] !== runId || event.cursor !== next || Number(named[2]) !== next) return refuse('an event names another run or cursor');
          events.push(event);
          next += 1;
        }
      }
      return { kind: 'events', events, digest: outcome.digest };
    },

    /**
     * The run store's graphs of one run: null for a run the declared API executed.
     * @param {{runId: string, token: string}} req
     * @returns {Promise<GraphRead>}
     */
    async readGraph({ runId, token }) {
      const outcome = await client.call('readRunGraph', { answer: 'graph', token, params: { runId } });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {{runId: string, graphs: unknown[] | null}} */ (outcome.body);
      if (body.runId !== runId) return { kind: 'unavailable', cause: 'contract' };
      return { kind: 'graph', graphs: body.graphs, digest: outcome.digest };
    },

    /**
     * One run of the caller as the run store retains it.
     * @param {{runId: string, token: string}} req
     * @returns {Promise<RetainedRead>}
     */
    async readRetainedRun({ runId, token }) {
      const outcome = await client.call('readRetainedRun', { answer: 'retained', token, params: { runId } });
      if (outcome.kind !== 'answer') return notRead(outcome);
      const body = /** @type {Record<string, unknown> & {runId: string}} */ (outcome.body);
      if (body.runId !== runId) return { kind: 'unavailable', cause: 'contract' };
      return { kind: 'retained', run: body, digest: outcome.digest };
    },

    /**
     * A delivered page's bytes, exactly as the carrier declares them. not-published while the policy declares no
     * page read (U8): nothing is called.
     * @param {{runId: string, token: string}} req
     * @returns {Promise<PageRead>}
     */
    async readPage({ runId, token }) {
      if (!client.declares(/** @type {any} */ ('readRunPage'))) return { kind: 'not-published' };
      const outcome = await client.call(/** @type {any} */ ('readRunPage'), { answer: 'page', token, params: { runId } });
      if (outcome.kind !== 'answer') {
        if (outcome.kind === 'refused' && outcome.status === 501) return { kind: 'not-published' };
        return notRead(outcome);
      }
      const carrier = /** @type {{contentDigest: string, byteLength: number, mediaType: string, encoding: string, base64: string}} */ (outcome.body);
      const bytes = Buffer.from(carrier.base64, 'base64');
      if (bytes.toString('base64') !== carrier.base64 || bytes.length !== carrier.byteLength) {
        logger.warn('sfx-api page read refused', { operation: 'readRunPage', problems: ['the bytes are not the declared length or not canonical base64'] });
        return { kind: 'unavailable', cause: 'contract' };
      }
      const digest = `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;
      if (digest !== carrier.contentDigest) {
        logger.warn('sfx-api page read refused', { operation: 'readRunPage', problems: ['the bytes differ from their declared digest'] });
        return { kind: 'unavailable', cause: 'contract' };
      }
      return { kind: 'bytes', bytes, contentType: `${carrier.mediaType}; charset=${carrier.encoding}`, digest };
    },
  };
}

/** @typedef {ReturnType<typeof createRunEvidence>} RunEvidence */
