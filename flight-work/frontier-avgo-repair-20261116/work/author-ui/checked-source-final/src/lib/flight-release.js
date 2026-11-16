// @ts-check
/**
 * The flight foundation's release entry point: one composition request (contracts/flight/composition-request v1) answered
 * with the release's fixed composition context (contracts/flight/composition v1). The DR tool (scripts/flight/compose.mjs)
 * and the estate's Node module binding call this one function, so both run the same composer, evaluator, vocabulary judge
 * and canonicalization. The release document (scripts/flight/release.mjs) pins this module and every module it loads.
 *
 * Pure: the context (size bound, evaluation profile, evaluation time bound) is given by the caller as the release pins it.
 */
import { composeFlight } from './flight.js';
import { evaluateDeclared } from './json-schema.js';
import { vocabularyOf } from './schema-vocabulary.js';
import { validators } from '../generated/flight.js';

const checks = /** @type {Record<string, (v: unknown) => boolean>} */ (validators);

/**
 * @param {unknown} request {mission}: the mission is any JSON value
 * @param {{maxBytes: number, evaluationMs: number, profile: import('../policy/authoring-evaluation.js').EvaluationProfile}} context
 */
export function composeRequest(request, { maxBytes, evaluationMs, profile }) {
  if (!checks['composition-request'](request)) return { disposition: /** @type {const} */ ('refused'), diagnostics: [{ code: 'MISSION_INVALID', subject: 'request' }] };
  const judges = { vocabulary: vocabularyOf, evaluate: (/** @type {unknown} */ schema, /** @type {unknown[]} */ values) => evaluateDeclared(schema, values, { profile, timeoutMs: evaluationMs }) };
  return composeFlight(/** @type {any} */ (request).mission, { judges, maxBytes });
}
