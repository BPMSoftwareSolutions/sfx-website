// @ts-check
/**
 * Estate reads through the declared SideFX API (Ring 0; docs/sfx-api-integration-plan.md, section 4.6): the
 * reads an editor captures readings with, each with the editor's own bearer (machine callers have no carrier,
 * EV-014). Each read turns the transport's outcome into one disposition, so no caller sees an HTTP status, a
 * refusal body or an unvalidated member.
 *
 * Called only from the capture post of /admin/content, never while a page renders (plan H6): public pages
 * render stored readings.
 */

import { schemas } from '../generated/sfx-api.js';

/**
 * The answer contract of every estate read (contracts/external/sfx-api/<name>.schema.json).
 * @type {Readonly<Record<import('../policy/sfx-api.js').SfxApiEstateOperationName, import('./client.js').ContractName>>}
 */
export const ESTATE_ANSWERS = Object.freeze({ readCircuits: 'circuits' });

/**
 * An estate read's example answer: the first of its answer contract's `examples`. The readings service computes
 * every kind's projection from it at startup (src/server/cms/readings.js).
 * @param {import('../policy/sfx-api.js').SfxApiEstateOperationName} operation
 * @returns {unknown}
 */
export function estateExample(operation) {
  const schema = /** @type {{examples?: unknown[]}} */ (schemas[ESTATE_ANSWERS[operation]]);
  return schema.examples?.[0];
}

/**
 * `answer`: the validated body and the digest of its bytes. `ended`: the API no longer knows the bearer (401).
 * `unavailable`: anything else (down, slow, refused, or an answer that violates its contract).
 * @typedef {{disposition: 'answer', body: unknown, digest: string}
 *   | {disposition: 'ended'|'unavailable'}} EstateReadResult
 */

/**
 * @param {{client: import('./client.js').SfxApiClient}} deps
 */
export function createEstate({ client }) {
  return {
    /**
     * One estate read with the editor's bearer.
     * @param {import('../policy/sfx-api.js').SfxApiEstateOperationName} operation
     * @param {string} token
     * @param {{signal?: AbortSignal}} [opts]
     * @returns {Promise<EstateReadResult>}
     */
    async read(operation, token, opts = {}) {
      const outcome = await client.call(operation, { answer: ESTATE_ANSWERS[operation], token, signal: opts.signal });
      if (outcome.kind === 'answer') return { disposition: 'answer', body: outcome.body, digest: outcome.digest };
      if (outcome.kind === 'refused' && outcome.status === 401) return { disposition: 'ended' };
      return { disposition: 'unavailable' };
    },
  };
}

/** @typedef {ReturnType<typeof createEstate>} Estate */
