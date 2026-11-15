// @ts-check
/** Flight composition concern of the shared authoring crawl. Cases are data;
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
    let first, second, changed, renamed;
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
    } finally { globalThis.fetch = fetch; }
    const plan = first.plan;
    const { digest, ...semantic } = plan ?? {};
    const independent = plan ? canonicalDigest(semantic) : canonicalDigest(first);
    const inputs = plan?.steps.map((s) => ({ actual: s.input, expected: projectedRequest({ document: c.request.document, candidate: plan.candidate }, s.binding.projection) })) ?? [];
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
      externalCalls,
    });
  }
}
