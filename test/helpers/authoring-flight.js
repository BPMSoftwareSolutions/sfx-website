// @ts-check
/** Flight composition concern of the shared authoring observation tests. Cases are data;
 * independent canonicalization/projection measure the production composer's output. */
import fs from 'node:fs';
import { composeAuthoringFlight } from '../../src/lib/authoring-flight.js';
import { vocabularyOf } from '../../src/server/workbench/authoring.js';
import { evaluateDeclared } from '../../src/lib/json-schema.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { canonical, canonicalDigest, projectedRequest } from './authoring-measure.js';

/** @param {(file: string, label: string, value: unknown) => void} add */
export function observeAuthoringFlights(add) {
  const grammar = JSON.parse(fs.readFileSync(new URL('../../contracts/workbench/flight/grammar.schema.json', import.meta.url), 'utf8'));
  const directory = new URL('../fixtures/authoring-flight-cases/', import.meta.url);
  const policy = workbenchPolicy.authoring;
  const judges = { vocabulary: vocabularyOf, evaluate: (schema, values) => evaluateDeclared(schema, values, { profile: evaluationProfile, timeoutMs: policy.evaluationMs }) };
  for (const name of fs.readdirSync(directory).filter((n) => n.endsWith('.json')).sort()) {
    const c = JSON.parse(fs.readFileSync(new URL(name, directory), 'utf8'));
    const before = canonical(c.request);
    const context = { principalId: c.principalId, judges, projection: policy.projection, maxBytes: policy.delivery.admissionMaxBytes };
    let externalCalls = 0;
    const fetch = globalThis.fetch;
    globalThis.fetch = async () => { externalCalls++; throw new Error('estate unavailable during local composition'); };
    let first, second, changed, renamed, acceptanceChanged;
    try {
      first = composeAuthoringFlight(c.request, context);
      second = composeAuthoringFlight(JSON.parse(before), context);
      const change = structuredClone(c.request);
      change.document = structuredClone(c.alternateDocument);
      changed = composeAuthoringFlight(change, context);
      const rename = structuredClone(c.request);
      for (const role of Object.values(rename.recipe.roles)) { role.capability.id += '-renamed'; role.execution.id += '-renamed'; }
      const { digest, ...recipe } = rename.recipe;
      rename.recipe.digest = canonicalDigest(recipe);
      renamed = composeAuthoringFlight(rename, context);
      const acceptance = structuredClone(c.request);
      const role = Object.values(acceptance.recipe.roles)[0];
      role.acceptance.expect = c.alternateAcceptance;
      const { digest: previous, ...body } = acceptance.recipe;
      acceptance.recipe.digest = canonicalDigest(body);
      acceptanceChanged = composeAuthoringFlight(acceptance, context);
    } finally { globalThis.fetch = fetch; }
    const plan = first.plan;
    const { digest, ...semantic } = plan ?? {};
    const independent = plan ? canonicalDigest(semantic) : canonicalDigest(first);
    const inputs = plan?.steps.map((s) => ({ actual: s.input, expected: projectedRequest({ document: c.request.document, candidate: plan.candidate }, s.binding.projection) })) ?? [];
    const execution = first.execution;
    const [header, ...steps] = execution ? JSON.parse(execution.record.stepsJson) : [];
    const obligations = [...new Set([...grammar.$defs.stages.const.map((s) => s.obligation), ...c.request.profile.definition.obligations])].sort();
    add('observed/authoring-flight.schema.json', c.caseId, {
      caseId: c.caseId, expectationMet: first.disposition === c.expected,
      semanticDigests: [...new Set([plan?.digest ?? canonicalDigest(first), second.plan?.digest ?? canonicalDigest(second), independent])],
      inputUnchanged: before === canonical(c.request),
      minimumPreserved: !plan || canonical(plan.minimum) === canonical(grammar.$defs.minimum.const),
      stagesPreserved: !plan || (canonical(plan.stages) === canonical(grammar.$defs.stages.const) && canonical(plan.steps.map((s) => s.id)) === canonical(grammar.$defs.stages.const.map((s) => s.id))),
      completeInputs: inputs.every((v) => canonical(v.actual) === v.expected),
      pinsPreserved: !plan || plan.steps.every((s) => canonical(s.binding) === canonical(c.request.recipe.roles[s.id])),
      identityIndependent: !plan || renamed.disposition === first.disposition,
      semanticChangeDetected: !plan || (changed.disposition === 'composed' && changed.plan.candidate.digest !== plan.candidate.digest && changed.plan.digest !== plan.digest && renamed.plan?.digest !== plan.digest),
      serializedAcceptancePreserved: !plan || (!!execution && steps.length === plan.steps.length && steps.every((s) => {
        const { comparison, ...expect } = s.expect;
        return canonical(expect) === canonical(c.request.recipe.roles[s.stepId].acceptance.expect);
      })),
      promiseCoveragePreserved: !plan || (!!execution &&
        canonical(execution.promise.obligations.map((o) => o.obligationId).sort()) === canonical(obligations) &&
        canonical([...new Set(steps.flatMap((s) => s.obligationIds))].sort()) === canonical(obligations) &&
        execution.promise.obligations.every((o) => canonical(JSON.parse(o.evidence)) === canonical(steps.filter((s) => s.obligationIds.includes(o.obligationId)).map((s) => ({ stepId: s.stepId, expect: s.expect }))))),
      // The authoring flight is the foundation's authoring class: the execution pins the composed flight plan, whose
      // header subject pins this authoring plan and its grammar (src/lib/authoring-flight.js, src/lib/flight.js).
      executionPinsPreserved: !plan || (!!execution && !!first.flight && execution.planDigest === first.flight.digest && header.foundation.planDigest === first.flight.digest &&
        first.flight.mission.subject.planDigest === plan.digest && header.foundation.subject.planDigest === plan.digest &&
        header.foundation.subject.grammarDigest === plan.grammarDigest && steps.every((s) => {
          const binding = c.request.recipe.roles[s.stepId], retained = header.foundation.bindings.find((b) => b.stepId === s.stepId);
          return s.capabilityId === binding.capability.id && s.pins.capabilityRevision === binding.capability.revision &&
            s.pins.inputContractRevision === binding.input.revision && s.pins.outputContractRevision === binding.output.revision &&
            canonical(retained.capability) === canonical(binding.capability) && canonical(retained.execution) === canonical(binding.execution) &&
            ['input', 'output'].every((key) => ['id', 'revision', 'digest'].every((field) => retained[key][field] === binding[key][field]));
        })),
      bindingsPreserved: !plan || (!!execution && steps.every((s) => canonical(s.bind.map((b) => ({ step: b.fromStep, from: b.path, to: b.target, valueType: b.valueType, encoding: b.encoding }))) === canonical(c.request.recipe.roles[s.stepId].bindings))),
      acceptanceChangeDetected: !plan || (acceptanceChanged.disposition === 'composed' && acceptanceChanged.plan.digest !== plan.digest && acceptanceChanged.execution.record.stepsJson !== execution?.record.stepsJson),
      externalCalls,
    });
  }
}
