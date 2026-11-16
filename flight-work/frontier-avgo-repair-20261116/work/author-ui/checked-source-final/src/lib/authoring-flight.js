// @ts-check
/** Deterministic authoring-plan composition, the authoring class of the flight foundation (./flight.js;
 * docs/architecture.md, Flights: foundation invariant, mission variability), available to the consumer for DR.
 * OV3 and the estate own the primary authoring path. Existing services own authorization,
 * invocation, execution and retained evidence. Nothing here performs an effect or
 * accepts an estate claim that an obligation has been satisfied.
 *
 * What is the authoring class's own: the request and its pinned recipe and profile, the candidate constructed from the
 * document, each stage's input projected from the document, the profile's obligation vocabulary and its coverage, and the
 * authoring plan (the class subject). Everything every flight shares (pinned actions, snapshot digests and vocabulary,
 * dependency order and bindings, input validation before effect, the plan digest and the projection into the existing
 * estate recording format) is the foundation's: the stages are composed as an authoring-class mission by composeFlight. */
import { canonicalDigest, canonicalJson, construct } from './authoring.js';
import { project } from './authoring-projection.js';
import { composeFlight } from './flight.js';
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
  const covered = new Set();
  for (const stage of stages) {
    const binding = request.recipe.roles[stage.id];
    for (const obligation of binding.acceptance.obligations) {
      if (!profile.definition.obligations.includes(obligation)) return refuse('incompatible', `${stage.id}:unknown-obligation`);
      covered.add(obligation);
    }
    const projected = project({ document: request.document, candidate }, binding.projection, projection);
    if (!projected.value || projected.diagnostics.length) return refuse('incompatible', `${stage.id}:projection`);
    steps.push({ id: stage.id, binding, input: projected.value, inputDigest: canonicalDigest(projected.value),
      inputState: binding.bindings.length ? 'awaiting-products' : 'complete' });
  }
  if (profile.definition.obligations.some((/** @type {string} */ id) => !covered.has(id))) return refuse('incomplete', 'obligation-coverage');
  const semantic = { grammar: contracts.plan.properties.grammar.const, version: contracts.plan.properties.version.const, grammarDigest: flightGrammarDigest,
    principalId, request, candidate, minimum, stages, steps };
  const plan = { ...semantic, digest: canonicalDigest(semantic) };
  if (Buffer.byteLength(canonicalJson(plan)) > maxBytes) return refuse('too-large', 'plan');
  if (!checks.plan(plan)) return refuse('invalid', 'plan');
  // The stages as an authoring-class mission of the flight foundation; the foundation's refusals are incompatibilities.
  const composed = composeFlight(missionOf(plan), { judges, maxBytes });
  // A judge that could not finish is no claim about the request: unavailable, never an incompatibility.
  if (composed.disposition === 'unavailable') return refuse('unavailable', composed.diagnostics.map((d) => `${d.subject}:${d.code}`).join(' '));
  if (composed.disposition !== 'composed') return refuse('incompatible', composed.diagnostics.map((d) => `${d.subject}:${d.code}`).join(' '));
  const result = { disposition: 'composed', plan, flight: composed.plan, execution: composed.execution };
  if (Buffer.byteLength(canonicalJson(result)) > maxBytes) return refuse('too-large', 'execution');
  if (!checks.response(result)) return refuse('invalid', 'response');
  return result;
}

/** A pin as the recipe gives it. @param {any} p */
const pin = (p) => ({ id: p.id, revision: p.revision, digest: p.digest });

/**
 * The authoring plan as a mission of the foundation's authoring class: one estate step per stage, in grammar order, each
 * pinned to its role's capability, execution, input and output, with its projected input, typed bindings, acceptance and
 * the obligations it establishes; the subject pins the authoring plan, grammar, recipe and profile.
 * @param {any} plan
 */
function missionOf(plan) {
  const { flight, recipe, profile } = plan.request;
  const obligations = [...new Set([...stages.map((/** @type {any} */ s) => s.obligation), ...profile.definition.obligations])];
  return {
    contractId: 'flight-mission.v2', class: 'authoring', principalId: plan.principalId, agentId: flight.agentId, promiseId: flight.promiseId,
    workClass: flight.workClass, objective: flight.objective,
    subject: { planDigest: plan.digest, grammarDigest: plan.grammarDigest, recipe: pin(recipe), profile: profile.pin },
    obligations: obligations.map((id) => ({ obligationId: id, statement: id })),
    steps: plan.steps.map((/** @type {any} */ s, /** @type {number} */ i) => ({
      stepId: s.id, purpose: `authoring stage ${s.id} (${stages[i].obligation})`,
      dependsOn: [...new Set([...(i ? [stages[i - 1].id] : []), ...s.binding.bindings.map((/** @type {any} */ b) => b.step)])],
      executor: 'estate',
      action: { capability: s.binding.capability, namespace: s.binding.namespace, execution: s.binding.execution, input: s.binding.input, output: s.binding.output },
      input: s.input,
      bind: s.binding.bindings.map((/** @type {any} */ b) => ({ fromStep: b.step, path: b.from, target: b.to, valueType: b.valueType, encoding: b.encoding })),
      acceptance: s.binding.acceptance.expect,
      establishes: [...new Set([stages[i].obligation, ...s.binding.acceptance.obligations])],
    })),
  };
}
