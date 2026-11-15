// @ts-check
/** Generic deterministic authoring-plan composition, available to the consumer for DR.
 * OV3 and the estate own the primary authoring path. Existing services own authorization,
 * invocation, execution and retained evidence. Nothing here performs an effect or
 * accepts an estate claim that an obligation has been satisfied. */
import { canonicalDigest, canonicalJson, construct, sha256 } from './authoring.js';
import { project } from './authoring-projection.js';
import { schemas, validators } from '../generated/authoring-flight.js';

const contracts = /** @type {Record<string, any>} */ (schemas);
const checks = /** @type {Record<string, (v: unknown) => boolean>} */ (validators);
const stages = contracts.grammar.$defs.stages.const;
const minimum = contracts.grammar.$defs.minimum.const;
const executor = contracts['executor-plan'];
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
  const covered = new Set();
  for (const stage of stages) {
    const binding = request.recipe.roles[stage.id];
    if (binding.namespace !== executor.$defs.namespace.const) return refuse('incompatible', `${stage.id}:executor-namespace`);
    for (const obligation of binding.acceptance.obligations) {
      if (!profile.definition.obligations.includes(obligation)) return refuse('incompatible', `${stage.id}:unknown-obligation`);
      covered.add(obligation);
    }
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
  if (profile.definition.obligations.some((/** @type {string} */ id) => !covered.has(id))) return refuse('incomplete', 'obligation-coverage');
  const semantic = { grammar: contracts.plan.properties.grammar.const, version: contracts.plan.properties.version.const, grammarDigest: flightGrammarDigest,
    principalId, request, candidate, minimum, stages, steps };
  const plan = { ...semantic, digest: canonicalDigest(semantic) };
  if (Buffer.byteLength(canonicalJson(plan)) > maxBytes) return refuse('too-large', 'plan');
  if (!checks.plan(plan)) return refuse('invalid', 'plan');
  const execution = executionOf(plan);
  if (!checks.execution(execution) || !checks['executor-plan'](JSON.parse(execution.record.stepsJson))) return refuse('incompatible', 'execution-projection');
  const result = { disposition: 'composed', plan, execution };
  if (Buffer.byteLength(canonicalJson(result)) > maxBytes) return refuse('too-large', 'execution');
  if (!checks.response(result)) return refuse('invalid', 'response');
  return result;
}

/** Pure serialization into the existing recorder/executor vocabulary. The executor
 * owns dispatch, failure stopping, review, approval and recording. No status here
 * establishes that a step ran or that its obligation was fulfilled.
 * @param {any} plan
 */
function executionOf(plan) {
  const { flight, recipe, profile } = plan.request;
  const pin = (/** @type {any} */ p) => ({ id: p.id, revision: p.revision, digest: p.digest });
  const obligations = [...new Set([...stages.map((/** @type {any} */ s) => s.obligation), ...profile.definition.obligations])];
  const header = { stepId: executor.prefixItems[0].properties.stepId.const,
    contractId: executor.prefixItems[0].properties.contractId.const,
    promiseId: flight.promiseId, flightType: executor.prefixItems[0].properties.flightType.const,
    workClass: flight.workClass, unknowns: [], foundation: { planDigest: plan.digest, grammarDigest: plan.grammarDigest,
      recipe: pin(recipe), profile: profile.pin,
      bindings: plan.steps.map((/** @type {any} */ s) => ({ stepId: s.id, capability: s.binding.capability,
        execution: s.binding.execution, input: pin(s.binding.input), output: pin(s.binding.output) })) } };
  const projected = plan.steps.map((/** @type {any} */ s, /** @type {number} */ i) => ({
    stepId: s.id, capabilityId: s.binding.capability.id, input: s.input,
    bindingMode: executor.$defs.step.properties.bindingMode.const,
    pins: { capabilityRevision: s.binding.capability.revision, inputContractRevision: s.binding.input.revision,
      outputContractRevision: s.binding.output.revision },
    bind: s.binding.bindings.map((/** @type {any} */ b) => ({ fromStep: b.step, path: b.from, target: b.to, valueType: b.valueType, encoding: b.encoding })),
    obligationIds: [...new Set([stages[i].obligation, ...s.binding.acceptance.obligations])],
    expect: { ...s.binding.acceptance.expect, comparison: executor.$defs.step.properties.expect.properties.comparison.const },
  }));
  return { planDigest: plan.digest,
    promise: { contractId: contracts.execution.properties.promise.properties.contractId.const, promiseId: flight.promiseId,
      workClass: flight.workClass, statement: flight.objective,
      obligations: obligations.map((id) => ({ obligationId: id, statement: id, evidence: canonicalJson(projected.filter((/** @type {any} */ s) => s.obligationIds.includes(id)).map((/** @type {any} */ s) => ({ stepId: s.stepId, expect: s.expect }))) })) },
    record: { principalId: plan.principalId, agentId: flight.agentId, objective: flight.objective, stepsJson: canonicalJson([header, ...projected]) } };
}
