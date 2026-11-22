// @ts-check
/** The flight foundation concern of the shared observation tests (contracts/observed/flight-foundation v1): every case in
 * test/fixtures/flight-missions is composed by the pure composer and measured here with an independent canonicalization
 * (./authoring-measure.js), never by restating a schema rule. Cases are data; the same observations evaluate every case. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { composeRequest } from '../../src/lib/flight-release.js';
import { schemas, validators } from '../../src/generated/flight.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { canonical, canonicalDigest } from './authoring-measure.js';

const contracts = /** @type {Record<string, any>} */ (schemas);
const checks = /** @type {Record<string, (v: unknown) => boolean>} */ (validators);

/** A deep copy with every object's keys in reverse order: the same meaning, other bytes. @param {unknown} v @returns {unknown} */
const reordered = (v) => (Array.isArray(v) ? v.map(reordered) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reordered(/** @type {any} */ (v)[k])])) : v);

/** A contract snapshot's pin. @param {any} x */
const pinOnly = (x) => ({ id: x.id, revision: x.revision, digest: x.digest });

/** Every key anywhere in a value. @param {unknown} v @param {Set<string>} [out] */
const keysOf = (v, out = new Set()) => {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
};

/** @param {(file: string, label: string, value: unknown) => void} add */
export function observeFlightFoundation(add) {
  const policy = workbenchPolicy.authoring;
  // Every case goes through the release entry point the DR tool and the estate binding call.
  const context = { maxBytes: policy.delivery.admissionMaxBytes, evaluationMs: policy.evaluationMs, profile: evaluationProfile };
  const composeFlight = (/** @type {unknown} */ mission, /** @type {any} */ ctx) => composeRequest({ mission }, ctx);
  const constFoundation = contracts.foundation.$defs.foundation.const;
  const pin = { id: constFoundation.id, version: constFoundation.version, digest: canonicalDigest(constFoundation) };
  const forbidden = new Set(constFoundation.transitions.forbidden);
  const retention = constFoundation.projection.promiseRetention;
  const directory = new URL('../fixtures/flight-missions/', import.meta.url);
  for (const name of fs.readdirSync(directory).filter((n) => n.endsWith('.json')).sort()) {
    const c = JSON.parse(fs.readFileSync(new URL(name, directory), 'utf8'));
    const before = canonical(c.mission);
    /** @type {any} */
    const first = composeFlight(c.mission, context);
    /** @type {any} */
    const second = composeFlight(JSON.parse(before), context);
    /** @type {any} */
    const third = composeFlight(reordered(c.mission), context);
    const composed = first.disposition === 'composed';
    const want = c.expect.disposition;
    const fact = { caseId: c.caseId };
    if (!composed) {
      const same = (/** @type {any} */ r) => r.disposition === 'refused' && canonical(r.diagnostics) === canonical(first.diagnostics);
      add('observed/flight-foundation.schema.json', c.caseId, {
        ...fact,
        expectationMet: want === 'refused' && first.diagnostics?.[0]?.code === c.expect.code,
        deterministic: same(second) && same(third),
        inputUnchanged: before === canonical(c.mission),
        foundationPinned: !('plan' in first),
        envelopeInvariant: !('execution' in first),
        variabilityIsolated: true,
        refusalExact: checks.composition(first) && first.disposition === 'refused' && first.diagnostics.length === 1 && first.diagnostics[0].code === c.expect.code && !('plan' in first) && !('execution' in first),
        projectionFaithful: true,
        noRoutes: true,
      });
      continue;
    }
    const { plan, execution } = first;
    const parsed = JSON.parse(execution.record.stepsJson);
    const [header, ...steps] = parsed;
    const mission = c.mission;
    // Variability isolation: an edit of the objective changes the mission's parts only; an edit of one step's acceptance
    // changes that step's expectation only. The foundation pin never moves.
    const objectiveEdit = structuredClone(mission);
    objectiveEdit.objective = `${mission.objective} (variant)`;
    /** @type {any} */
    const o = composeFlight(objectiveEdit, context);
    const acceptanceEdit = structuredClone(mission);
    acceptanceEdit.steps[0].acceptance = { ...acceptanceEdit.steps[0].acceptance, equals: { variant: true } };
    /** @type {any} */
    const a = composeFlight(acceptanceEdit, context);
    const stepsOf = (/** @type {any} */ r) => JSON.parse(r.execution.record.stepsJson).slice(1);
    const variabilityIsolated = o.disposition === 'composed' && a.disposition === 'composed' &&
      o.plan.missionDigest !== plan.missionDigest && o.plan.digest !== plan.digest && canonical(o.plan.foundation) === canonical(pin) &&
      canonical(stepsOf(o)) === canonical(steps) && o.execution.promise.statement !== execution.promise.statement &&
      canonical(a.plan.foundation) === canonical(pin) &&
      stepsOf(a).every((/** @type {any} */ s, /** @type {number} */ i) => (i === 0 ? canonical(s.expect) !== canonical(steps[0].expect) : canonical(s) === canonical(steps[i])));
    const estatePins = mission.steps.filter((/** @type {any} */ s) => s.executor === 'estate').map((/** @type {any} */ s) => ({
      stepId: s.stepId, capability: s.action.capability, ...(s.action.execution ? { execution: s.action.execution } : {}),
      input: { id: s.action.input.id, revision: s.action.input.revision, digest: s.action.input.digest }, output: { id: s.action.output.id, revision: s.action.output.revision, digest: s.action.output.digest } }));
    const projectionFaithful = checks.execution(execution) && checks['executor-plan'](parsed) &&
      header.stepId === 'plan-header' && header.contractId === 'estate-flight-plan.v1' && header.promiseId === mission.promiseId && header.workClass === mission.workClass &&
      header.foundation.planDigest === plan.digest && header.foundation.missionDigest === canonicalDigest(mission) && plan.missionDigest === canonicalDigest(mission) &&
      canonical(header.foundation.bindings) === canonical(estatePins) && canonical(header.foundation.subject) === canonical(mission.subject) &&
      steps.length === mission.steps.length && steps.every((/** @type {any} */ s, /** @type {number} */ i) => {
        const m = mission.steps[i];
        const common = s.stepId === m.stepId && canonical(s.input) === canonical(m.input) && canonical(s.bind) === canonical(m.bind ?? []) &&
          canonical(s.obligationIds) === canonical(m.establishes) && canonical(s.expect) === canonical({ ...m.acceptance, comparison: 'typed-json-v1' });
        return m.executor === 'estate'
          ? common && s.capabilityId === m.action.capability.id && s.bindingMode === 'typed-json-v1' && s.pins.capabilityRevision === m.action.capability.revision &&
            s.pins.inputContractRevision === m.action.input.revision && s.pins.outputContractRevision === m.action.output.revision
          : common && s.executor === 'frontier' && canonical(s.action) === canonical({ script: m.action.script, scriptDigest: m.action.scriptDigest, cwd: m.action.cwd, input: pinOnly(m.action.input), output: pinOnly(m.action.output) });
      }) &&
      canonical(execution.promise.obligations.map((/** @type {any} */ x) => x.obligationId)) === canonical(mission.obligations.map((/** @type {any} */ x) => x.obligationId)) &&
      execution.promise.obligations.every((/** @type {any} */ x) => canonical(JSON.parse(x.evidence)) === canonical(steps.filter((/** @type {any} */ s) => s.obligationIds.includes(x.obligationId)).map((/** @type {any} */ s) => ({ stepId: s.stepId, expect: s.expect })))) &&
      execution.record.principalId === mission.principalId && execution.record.agentId === mission.agentId && execution.record.objective === mission.objective && execution.planDigest === plan.digest &&
      checks.composition(first) &&
      execution.recordDigest === crypto.createHash('sha256').update(`${execution.record.objective} ${execution.record.stepsJson}`, 'utf8').digest('hex') &&
      canonical(execution.promiseChange) === canonical({ contractId: retention.requestContract, changeKind: retention.changeKind, payload: { contractId: retention.payloadContract, artifactKind: `${retention.artifactKindPrefix}${mission.promiseId}`, text: canonical(execution.promise), ...retention.verification } });
    add('observed/flight-foundation.schema.json', c.caseId, {
      ...fact,
      expectationMet: want === 'composed',
      deterministic: [second, third].every((r) => r.disposition === 'composed' && r.plan.digest === plan.digest && r.execution.record.stepsJson === execution.record.stepsJson) && plan.digest === canonicalDigest((({ digest, ...rest }) => rest)(plan)),
      inputUnchanged: before === canonical(c.mission),
      foundationPinned: canonical(plan.foundation) === canonical(pin) && header.foundation.id === pin.id && header.foundation.version === pin.version && header.foundation.digest === pin.digest,
      envelopeInvariant: canonical({ id: header.foundation.id, version: header.foundation.version, digest: header.foundation.digest }) === canonical(pin) && !('open' in plan) && !('close' in plan),
      variabilityIsolated,
      refusalExact: !('diagnostics' in first),
      projectionFaithful,
      noRoutes: ![...keysOf(parsed)].some((k) => forbidden.has(k)),
    });
  }
}
