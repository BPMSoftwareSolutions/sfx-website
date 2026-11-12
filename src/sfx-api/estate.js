// @ts-check
/**
 * Estate reads through the declared SideFX API (Ring 0; docs/sfx-api-integration-plan.md, section 4.6;
 * docs/gcp-integration-plan.md GD10, GD11): the circuit catalog an editor captures readings with, and the
 * declarations the workbench shows (a capability's details and scenario, a provider's inspection), each with the
 * signed-in person's own bearer (machine callers have no carrier, EV-014). Each read turns the transport's outcome
 * into one disposition, so no caller sees an HTTP status, a refusal body or an unvalidated member.
 *
 * Never called while a public page renders (plan H6): public pages render stored readings. The catalog is read when
 * an editor captures a reading and, cached per person, when a signed-in person opens the workbench; a declaration
 * when the workbench shows a declared service; an inspection only on the inspect post. Reading runs nothing (X2).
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
 * A declaration read also answers `not-found` (404: the estate declares no such capability).
 * @typedef {{disposition: 'answer', body: unknown, digest: string}
 *   | {disposition: 'not-found'|'ended'|'unavailable'}} DeclarationRead
 */

/**
 * @param {import('./client.js').Outcome} outcome @param {string} [echoed] the id the answer must name
 * @param {(body: any) => string} [named] where the answer names it
 * @returns {DeclarationRead}
 */
function declarationOf(outcome, echoed, named) {
  if (outcome.kind === 'answer') {
    if (echoed !== undefined && named && named(outcome.body) !== echoed) return { disposition: 'unavailable' };
    return { disposition: 'answer', body: outcome.body, digest: outcome.digest };
  }
  if (outcome.kind === 'refused' && outcome.status === 404) return { disposition: 'not-found' };
  if (outcome.kind === 'refused' && outcome.status === 401) return { disposition: 'ended' };
  return { disposition: 'unavailable' };
}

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

    /**
     * A capability's declaration (external/sfx-api/details): READ, or the estate's NOT_SELECTED and
     * NAMESPACE_MISMATCH answers; a capability the estate does not declare is not-found.
     * @param {{capabilityId: string, token: string}} req
     * @returns {Promise<DeclarationRead>}
     */
    async readDetails({ capabilityId, token }) {
      return declarationOf(await client.call('readCircuitDetails', { answer: 'details', token, params: { capabilityId } }), capabilityId, (b) => b.capabilityId);
    },

    /**
     * A capability's live scenario circuit (external/sfx-api/scenario), and with detailId one item's declaration
     * (contract:<pk> answers that contract's JSON Schema in detail.body).
     * @param {{capabilityId: string, token: string, detailId?: string}} req
     * @returns {Promise<DeclarationRead>}
     */
    async readScenario({ capabilityId, token, detailId }) {
      return declarationOf(await client.call('readCircuitScenario', { answer: 'scenario', token, params: { capabilityId }, query: detailId ? { detailId } : {} }), capabilityId, (b) => b.capabilityId);
    },

    /**
     * A provider as the registry declares it (external/sfx-api/inspection), with its own timeout and bound.
     * @param {{providerId: string, token: string}} req
     * @returns {Promise<DeclarationRead>}
     */
    async readInspection({ providerId, token }) {
      return declarationOf(await client.call('readProviderInspection', { answer: 'inspection', token, params: { providerId } }), providerId, (b) => b.providerId);
    },
  };
}

/** @typedef {ReturnType<typeof createEstate>} Estate */
