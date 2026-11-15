// @ts-check
/**
 * The flight foundation's composer (docs/architecture.md, Flights: foundation invariant, mission variability). A mission
 * carries one flight's variability; the foundation (contracts/flight/foundation) carries what every flight inherits. This
 * module composes the two into a deterministic plan with a canonical digest and projects it into the existing estate
 * recording format: the estate-flight-plan.v1 header and steps (typed estate steps, pinned Frontier steps) and the
 * flight-promise.v1 promise. The same mission and foundation give the same bytes.
 *
 * Pure: no I/O, no clock, no randomness; the judges (schema vocabulary and evaluation) and the size bound are injected.
 * Nothing here performs an effect, records a plan or establishes that a step ran: recording, review, approval, clearance,
 * execution and evidence stay with their existing owners. A mission that misses an obligation is refused with its code
 * and yields no plan. There is no fallback, no repair and no alternate route.
 */
import { canonicalDigest, canonicalJson, sha256 } from './authoring.js';
import { schemas, validators } from '../generated/flight.js';

const contracts = /** @type {Record<string, any>} */ (schemas);
const checks = /** @type {Record<string, (v: unknown) => boolean>} */ (validators);

/** The foundation this module composes with, as its contract fixes it. */
export const foundation = Object.freeze(contracts.foundation.$defs.foundation.const);
/** Its canonical digest: what every plan pins. */
export const foundationDigest = canonicalDigest(foundation);
/** The pin a plan carries. */
export const foundationPin = Object.freeze({ id: foundation.id, version: foundation.version, digest: foundationDigest });

/** Members a mission may not declare: the foundation's own parts. */
const ENVELOPE = Object.freeze(['open', 'close', 'transitions', 'stepObligations', 'foundation', 'executors', 'serialization', 'projection']);
const ROUTES = Object.freeze([...foundation.transitions.forbidden]);
const P = foundation.projection;

/** @typedef {{vocabulary: (schema: unknown) => {ok: boolean}, evaluate: (schema: unknown, instances: unknown[]) => {state: string, results?: {valid: boolean}[]}}} Judges */
/** @typedef {{code: string, subject: string}} Refusal */

/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The checks a refusal code names, in order; each returns the first refusal it finds, or null.
 * @param {Record<string, any>} m
 * @returns {Refusal | null}
 */
function shapeRefusal(m) {
  for (const k of ENVELOPE) if (k in m) return { code: 'ENVELOPE_OVERRIDE', subject: k };
  const steps = Array.isArray(m.steps) ? m.steps : [];
  for (const s of steps) {
    if (!isObject(s)) continue;
    const id = String(s.stepId ?? '(step)');
    for (const k of ROUTES) if (k in s || (isObject(s.acceptance) && k in s.acceptance)) return { code: 'ROUTE_NOT_PERMITTED', subject: `${id}:${k}` };
    if (s.executor !== 'estate' && s.executor !== 'frontier') return { code: 'EXECUTOR_UNSUPPORTED', subject: id };
    if (!isObject(s.action)) return { code: 'STEP_ACTION_UNPINNED', subject: id };
    if (s.executor === 'estate' && s.action.namespace !== P.namespace) return { code: 'EXECUTOR_UNSUPPORTED', subject: `${id}:namespace` };
    if (!('acceptance' in s)) return { code: 'STEP_ACCEPTANCE_MISSING', subject: id };
    if (!isObject(s.input)) return { code: 'STEP_INPUT_UNTYPED', subject: id };
  }
  return null;
}

/**
 * Compose a mission with the foundation.
 * @param {unknown} input the mission (contracts/flight/mission v1)
 * @param {{judges: Judges, maxBytes: number}} context
 * @returns {{disposition: 'composed', plan: any, execution: any} | {disposition: 'refused', diagnostics: Refusal[]} | {disposition: 'unavailable', diagnostics: (Refusal & {problem: string})[]}}
 *   held to contracts/flight/composition v1; unavailable: a judge could not finish, so no plan and no claim about the mission
 */
export function composeFlight(input, { judges, maxBytes }) {
  /** @param {string} code @param {string} subject */
  const refuse = (code, subject) => ({ disposition: /** @type {const} */ ('refused'), diagnostics: [{ code, subject }] });
  /** A judge that could not finish: no plan, no refusal, no claim about the mission. @param {string} subject @param {any} verdict */
  const unavailable = (subject, verdict) => ({ disposition: /** @type {const} */ ('unavailable'), diagnostics: [{ code: foundation.unavailable.code, subject, problem: verdict.problem }] });
  if (!isObject(input)) return refuse('MISSION_INVALID', 'mission');
  const shape = shapeRefusal(input);
  if (shape) return refuse(shape.code, shape.subject);
  if (!checks.mission(input)) return refuse('MISSION_INVALID', 'mission');
  if (Buffer.byteLength(canonicalJson(input)) > maxBytes) return refuse('MISSION_INVALID', 'size');
  const mission = structuredClone(input);

  // The class's required steps (the authoring class: the eight stages, in order).
  const required = foundation.classes[mission.class].requiredSteps;
  if (required.length && (mission.steps.length !== required.length || mission.steps.some((/** @type {any} */ s, /** @type {number} */ i) => s.stepId !== required[i]))) return refuse('CLASS_STAGE_MISSING', mission.class);

  /** @type {Set<string>} */
  const declared = new Set(mission.obligations.map((/** @type {any} */ o) => o.obligationId));
  /** @type {Set<string>} */
  const established = new Set();
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {any[]} */
  const steps = [];
  for (const s of mission.steps) {
    if (seen.has(s.stepId)) return refuse('STEP_DUPLICATE', s.stepId);
    // Steps run in the order listed: a step depends only on steps before it.
    if (s.dependsOn.some((/** @type {string} */ d) => !seen.has(d))) return refuse('DEPENDENCY_CYCLE', s.stepId);
    for (const b of s.bind ?? []) {
      if (!mission.steps.some((/** @type {any} */ x) => x.stepId === b.fromStep)) return refuse('BINDING_UNKNOWN_OUTPUT', `${s.stepId}:${b.target}`);
      if (!s.dependsOn.includes(b.fromStep)) return refuse('BINDING_FORWARD', `${s.stepId}:${b.target}`);
    }
    if ((s.executor === 'estate') !== ('capability' in s.action)) return refuse('STEP_ACTION_UNPINNED', s.stepId);
    // Every action, estate or Frontier, pins its input and output contracts: each snapshot answers its digest and is a
    // schema the judges support.
    for (const snapshot of [s.action.input, s.action.output]) {
      const subject = `${s.stepId}:${snapshot.id}`;
      if (sha256(snapshot.schemaText) !== snapshot.digest) return refuse('STEP_ACTION_UNPINNED', subject);
      let schema;
      try { schema = JSON.parse(snapshot.schemaText); } catch { return refuse('STEP_ACTION_UNPINNED', subject); }
      if (!judges.vocabulary(schema).ok) return refuse('STEP_ACTION_UNPINNED', subject);
      const verdict = judges.evaluate(schema, []);
      if (verdict.state === 'unavailable') return unavailable(subject, verdict);
      if (verdict.state !== 'supported') return refuse('STEP_ACTION_UNPINNED', subject);
    }
    // Validated before effect: a literal input is held to its pinned contract here; an input awaiting an earlier product
    // is held to it in full by its executor when it is bound.
    if (!(s.bind ?? []).length) {
      const verdict = judges.evaluate(JSON.parse(s.action.input.schemaText), [s.input]);
      if (verdict.state === 'unavailable') return unavailable(s.stepId, verdict);
      if (verdict.state !== 'supported' || verdict.results?.[0]?.valid !== true) return refuse('STEP_INPUT_INVALID', s.stepId);
    }
    for (const o of s.establishes) {
      if (!declared.has(o)) return refuse('MISSION_INVALID', `${s.stepId}:${o}`);
      established.add(o);
    }
    seen.add(s.stepId);
    steps.push({
      stepId: s.stepId, executor: s.executor, dependsOn: s.dependsOn, action: s.action, input: s.input, inputDigest: canonicalDigest(s.input),
      inputState: (s.bind ?? []).length ? 'awaiting-products' : 'complete', bind: s.bind ?? [], acceptance: s.acceptance, obligationIds: s.establishes,
    });
  }
  const uncovered = [...declared].find((o) => !established.has(o));
  if (uncovered) return refuse('MISSION_INVALID', `obligation:${uncovered}`);
  const obligations = mission.obligations.map((/** @type {any} */ o) => ({ obligationId: o.obligationId, statement: o.statement }));
  const semantic = { contractId: 'flight-plan.v2', foundation: { ...foundationPin }, missionDigest: canonicalDigest(mission), mission, steps, obligations };
  const plan = { ...semantic, digest: canonicalDigest(semantic) };
  if (!checks.plan(plan)) return refuse('MISSION_INVALID', 'plan');
  const execution = executionOf(plan);
  if (!checks.execution(execution) || !checks['executor-plan'](JSON.parse(execution.record.stepsJson))) return refuse('MISSION_INVALID', 'projection');
  if (Buffer.byteLength(canonicalJson({ plan, execution })) > maxBytes) return refuse('MISSION_INVALID', 'size');
  const answer = { disposition: /** @type {const} */ ('composed'), plan, execution };
  if (!checks.composition(answer)) return refuse('MISSION_INVALID', 'composition');
  return answer;
}

/** A pin without its schema text. @param {any} p */
const pinOf = (p) => ({ id: p.id, revision: p.revision, digest: p.digest });

/**
 * The projection into the existing estate recording format: the estate-flight-plan.v1 header with the foundation pin,
 * then one entry per step (estate steps in the typed executor vocabulary, Frontier steps with their pinned action), and
 * the flight-promise.v1 promise whose every obligation names the steps whose expectations establish it.
 * @param {any} plan
 */
export function executionOf(plan) {
  const m = plan.mission;
  const header = {
    stepId: 'plan-header', contractId: P.header, promiseId: m.promiseId, flightType: P.flightType, workClass: m.workClass, unknowns: [],
    foundation: {
      ...plan.foundation, planDigest: plan.digest, missionDigest: plan.missionDigest, class: m.class,
      bindings: plan.steps.filter((/** @type {any} */ s) => s.executor === 'estate').map((/** @type {any} */ s) => ({
        stepId: s.stepId, capability: s.action.capability, ...(s.action.execution ? { execution: s.action.execution } : {}), input: pinOf(s.action.input), output: pinOf(s.action.output),
      })),
      ...(m.subject ? { subject: m.subject } : {}),
    },
  };
  const expect = (/** @type {any} */ a) => ({ ...a, comparison: P.comparison });
  const projected = plan.steps.map((/** @type {any} */ s) => (s.executor === 'estate'
    ? { stepId: s.stepId, capabilityId: s.action.capability.id, input: s.input, bindingMode: P.bindingMode,
      pins: { capabilityRevision: s.action.capability.revision, inputContractRevision: s.action.input.revision, outputContractRevision: s.action.output.revision },
      bind: s.bind, obligationIds: s.obligationIds, expect: expect(s.acceptance) }
    : { stepId: s.stepId, executor: 'frontier', action: { script: s.action.script, scriptDigest: s.action.scriptDigest, cwd: s.action.cwd, input: pinOf(s.action.input), output: pinOf(s.action.output) },
      input: s.input, bind: s.bind, obligationIds: s.obligationIds, expect: expect(s.acceptance) }));
  const promise = {
    contractId: P.promise, promiseId: m.promiseId, workClass: m.workClass, statement: m.objective,
    obligations: plan.obligations.map((/** @type {any} */ o) => ({
      obligationId: o.obligationId, statement: o.statement,
      evidence: canonicalJson(projected.filter((/** @type {any} */ s) => s.obligationIds.includes(o.obligationId)).map((/** @type {any} */ s) => ({ stepId: s.stepId, expect: s.expect }))),
    })),
  };
  const R = P.promiseRetention;
  const record = { principalId: m.principalId, agentId: m.agentId, objective: m.objective, stepsJson: canonicalJson([header, ...projected]) };
  return {
    planDigest: plan.digest,
    // The digest the estate retains for the record and the open verifies: SHA-256 of objective + NUL + stepsJson.
    recordDigest: sha256(`${record.objective}\u0000${record.stepsJson}`).slice('sha256:'.length),
    promise,
    promiseChange: { contractId: R.requestContract, changeKind: R.changeKind, payload: { contractId: R.payloadContract, artifactKind: `${R.artifactKindPrefix}${m.promiseId}`, text: canonicalJson(promise), ...R.verification } },
    record,
  };
}
