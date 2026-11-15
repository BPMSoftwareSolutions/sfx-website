#!/usr/bin/env node
// @ts-check
/**
 * The flight foundation's DR tool: compose a mission offline with the website's own composer (src/lib/flight.js) and
 * print the plan digest and the exact inputs the existing estate capabilities record it with: the record-flight-plan
 * request and the apply-declared-change request that retains the promise as flight-promise:<promiseId>. It composes only:
 * it calls nothing, records nothing and admits nothing (docs/architecture.md, Flights: foundation invariant, mission
 * variability).
 *
 *   node scripts/flight/compose.mjs <mission.json>     a flight-mission.v1, or a flight case whose mission it composes
 *
 * Exit 0 with {disposition: 'composed', ...}; exit 2 with {disposition: 'refused', diagnostics} for a refused mission.
 */
import fs from 'node:fs';
import { composeFlight } from '../../src/lib/flight.js';
import { evaluateDeclared } from '../../src/lib/json-schema.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { vocabularyOf } from '../../src/server/workbench/authoring.js';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/flight/compose.mjs <mission.json>');
  process.exit(64);
}
const given = JSON.parse(fs.readFileSync(file, 'utf8'));
const mission = given.contractId === 'flight-mission.v1' ? given : given.mission;
const policy = workbenchPolicy.authoring;
/** @type {import('../../src/lib/flight.js').Judges} */
const judges = { vocabulary: vocabularyOf, evaluate: (schema, values) => evaluateDeclared(schema, values, { profile: evaluationProfile, timeoutMs: policy.evaluationMs }) };
const composed = composeFlight(mission, { judges, maxBytes: policy.delivery.admissionMaxBytes });
if (composed.disposition !== 'composed') {
  console.log(JSON.stringify(composed));
  process.exit(2);
}
const { plan, execution } = composed;
const verify = { verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: 'content-artifact-change', includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } };
console.log(JSON.stringify({
  disposition: 'composed',
  foundation: plan.foundation,
  missionDigest: plan.missionDigest,
  planDigest: plan.digest,
  record: execution.record,
  promise: { contractId: 'declared-change.v1', changeKind: 'content-artifact-change', payload: { contractId: 'content-artifact-change.v1', artifactKind: `flight-promise:${execution.promise.promiseId}`, text: JSON.stringify(execution.promise), ...verify } },
}));
