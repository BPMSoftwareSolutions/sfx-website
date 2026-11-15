// @ts-check
/** Deterministic authoring-plan composition only. Existing services own authorization,
 * invocation, execution and retained evidence. Nothing here performs an effect or
 * accepts an estate claim that an obligation has been satisfied. */
import { canonicalDigest, canonicalJson, construct, sha256 } from './authoring.js';
import { project } from './authoring-projection.js';
import { schemas, validators } from '../generated/authoring-flight.js';

const contracts = /** @type {Record<string, any>} */ (schemas);
const checks = /** @type {Record<string, (v: unknown) => boolean>} */ (validators);
const stages = contracts.grammar.$defs.stages.const;
const minimum = contracts.grammar.$defs.minimum.const;
// The contract snapshot pins the composition semantics, not an estate executable.
export const flightGrammarDigest = canonicalDigest(contracts);

/**
 * @param {unknown} input
 * @param {{principalId: string, judges: import('./authoring.js').Judges,
 * projection: import('./authoring-projection.js').ProjectionBounds, maxBytes: number}} context
 * @returns {any}
 */
export function composeAuthoringFlight(input, { principalId, judges, projection, maxBytes }) {
  const refuse = (/** @type {string} */ disposition, /** @type {string} */ reason) => ({ disposition, diagnostics: [reason] });
  if (!checks.request(input)) return refuse('invalid', 'request');
  if (Buffer.byteLength(canonicalJson(input)) > maxBytes) return refuse('too-large', 'request');
  const request = structuredClone(/** @type {any} */ (input));
  const { digest: recipeDigest, ...recipeBody } = request.recipe;
  if (canonicalDigest(recipeBody) !== recipeDigest) return refuse('incompatible', 'recipe-digest');
  const profile = request.profile;
  if (canonicalDigest(profile.definition) !== profile.pin.digest || profile.definition.id !== profile.pin.id || profile.definition.revision !== profile.pin.revision) return refuse('incompatible', 'profile-snapshot');
  const candidate = construct(request.document, judges);
  if (request.document.profile && request.document.profile.id !== request.profile.pin.id) return refuse('incompatible', 'profile');
  if (request.view && request.view.contractId !== request.document.contracts.output.contractId) return refuse('incompatible', 'view-contract');
  /** @type {any[]} */
  const steps = [];
  for (const stage of stages) {
    const binding = request.recipe.roles[stage.id];
    const snapshots = [binding.input, binding.output];
    for (const snapshot of snapshots) {
      if (sha256(snapshot.schemaText) !== snapshot.digest) return refuse('incompatible', `${stage.id}:snapshot-digest`);
      let schema;
      try { schema = JSON.parse(snapshot.schemaText); } catch { return refuse('incompatible', `${stage.id}:snapshot-json`); }
      if (!judges.vocabulary(schema).ok || judges.evaluate(schema, []).state !== 'supported') return refuse('incompatible', `${stage.id}:snapshot-schema`);
    }
    // Bindings can only consume an earlier pinned step. Their actual values must still
    // pass the existing invocation's declared input validation when execution occurs.
    if (binding.bindings.some((/** @type {any} */ b) => !steps.some((s) => s.id === b.step))) return refuse('incompatible', `${stage.id}:forward-binding`);
    const projected = project({ document: request.document, candidate }, binding.projection, projection);
    if (!projected.value || projected.diagnostics.length) return refuse('incompatible', `${stage.id}:projection`);
    const verdict = judges.evaluate(JSON.parse(binding.input.schemaText), [projected.value]);
    // A partial input with future products is deliberately not called validated.
    // Existing invocation preparation validates the final bound payload in full.
    if (!binding.bindings.length && (verdict.state !== 'supported' || !verdict.results[0]?.valid)) return refuse('incompatible', `${stage.id}:input`);
    steps.push({ id: stage.id, binding, input: projected.value, inputDigest: canonicalDigest(projected.value),
      inputState: binding.bindings.length ? 'awaiting-products' : 'complete' });
  }
  const semantic = { grammar: 'sidefx-authoring-flight', version: 1, grammarDigest: flightGrammarDigest,
    principalId, request, candidate, minimum, stages, steps };
  const plan = { ...semantic, digest: canonicalDigest(semantic) };
  if (Buffer.byteLength(canonicalJson(plan)) > maxBytes) return refuse('too-large', 'plan');
  if (!checks.plan(plan)) return refuse('invalid', 'plan');
  const result = { disposition: 'composed', plan };
  if (!checks.response(result)) return refuse('invalid', 'response');
  return result;
}
