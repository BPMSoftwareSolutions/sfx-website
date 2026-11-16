#!/usr/bin/env node
// @ts-check
/**
 * The flight foundation's DR tool: compose one mission offline through the release entry point
 * (src/lib/flight-release.js) with the release's composition context, and print the answer (contracts/flight/composition
 * v1) as canonical JSON: composed, with the plan and its exact estate inputs (execution.promiseChange for
 * apply-declared-change, execution.record for record-flight-plan, execution.recordDigest for the read-back); refused,
 * with its code; or unavailable. It composes only: it calls nothing, records nothing and admits nothing
 * (docs/architecture.md, Flights: foundation invariant, mission variability).
 *
 *   node scripts/flight/compose.mjs <file>   a composition request {mission}, a flight-mission.v2, or a flight case
 *
 * Exit 0 composed, 2 refused, 3 unavailable.
 */
import fs from 'node:fs';
import { composeRequest } from '../../src/lib/flight-release.js';
import { canonicalJson } from '../../src/lib/composition.js';
import { evaluationProfile } from '../../src/policy/authoring-evaluation.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/flight/compose.mjs <request, mission or case>');
  process.exit(64);
}
const given = JSON.parse(fs.readFileSync(file, 'utf8'));
const request = given?.contractId === 'flight-mission.v2' ? { mission: given } : { mission: given?.mission };
const answer = composeRequest(request, { maxBytes: workbenchPolicy.authoring.delivery.admissionMaxBytes, evaluationMs: workbenchPolicy.authoring.evaluationMs, profile: evaluationProfile });
console.log(canonicalJson(answer));
process.exitCode = { composed: 0, refused: 2, unavailable: 3 }[answer.disposition];
