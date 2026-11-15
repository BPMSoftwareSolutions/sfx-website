// Plan timing basis (planning stage, local arithmetic only): the budget of a flight from its declared workload and
// the measured basis. Every estate call is taken as sequential:
//   expected     = client fixed cost p50 + the capability's admission-to-end wait p50
//   conservative = client fixed cost p90 + the capability's admission-to-end wait p90   (every call at its 90th percentile)
// Local commands use the largest retained measurement of the same command. A step's target is its conservative sum.
//   node flight-budget.mjs <basis.json> <cycle.json> <localManifestMs>
import fs from 'node:fs';

/** The first flight's workload: estate calls per step, in order, and local commands. */
export const FLIGHT_1 = [
  { stepId: 'pin-plan-and-reference', calls: { 'read-flight-plan': 1, 'approve-flight-plan': 1, 'begin-flight-recording': 1, 'read-run-evidence': 1 }, local: ['reference-manifests'] },
  { stepId: 'read-and-compare-targets', calls: { 'read-declared-capability-document': 9 }, local: [] },
  { stepId: 'retain-and-land', calls: { 'register-run-evidence': 1, 'append-run-trace-chunks': 1, 'complete-run-evidence': 1, 'read-run-evidence': 1, 'attach-run-to-recording': 18, 'complete-flight-recording': 1, 'read-flight-recording': 1 }, local: [] },
];

/** @param {any} basis @param {any} cycle @param {Record<string, number>} localMs @param {typeof FLIGHT_1} workload */
export function budgetOf(basis, cycle, localMs, workload) {
  const by = new Map(basis.basis.map((b) => [b.cap, b]));
  let cumulativeTargetMs = 0, cumulativeExpectedMs = 0;
  const steps = workload.map((s) => {
    let expectedMs = 0, targetMs = 0, calls = 0;
    const lines = [];
    for (const [cap, count] of Object.entries(s.calls)) {
      const b = by.get(cap);
      if (!b?.completed) throw new Error(`no completed retained run of ${cap}: the step has no evidence-linked duration`);
      const e = count * (cycle.cycle.overheadP50Ms + b.waitP50Ms), t = count * (cycle.cycle.overheadP90Ms + b.waitP90Ms);
      expectedMs += e; targetMs += t; calls += count;
      lines.push({ capabilityId: cap, count, retainedRuns: b.completed, waitP50Ms: b.waitP50Ms, waitP90Ms: b.waitP90Ms, expectedMs: e, conservativeMs: t, exemplarRunIds: { p50: b.exemplars.p50?.runId, p90: b.exemplars.p90?.runId } });
    }
    for (const name of s.local) { expectedMs += localMs[name]; targetMs += localMs[name]; lines.push({ localCommand: name, measuredMs: localMs[name] }); }
    cumulativeTargetMs += targetMs; cumulativeExpectedMs += expectedMs;
    return { stepId: s.stepId, estateCalls: calls, expectedMs, targetMs, cumulativeExpectedMs, cumulativeTargetMs, lines };
  });
  return { clientFixedCost: { p50Ms: cycle.cycle.overheadP50Ms, p90Ms: cycle.cycle.overheadP90Ms, pairs: cycle.cycle.pairs }, estateCalls: steps.reduce((a, s) => a + s.estateCalls, 0), expectedMs: cumulativeExpectedMs, targetMs: cumulativeTargetMs, steps };
}

if (process.argv[2]) {
  const basis = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), cycle = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  console.log(JSON.stringify(budgetOf(basis, cycle, { 'reference-manifests': Number(process.argv[4]) }, FLIGHT_1), null, 1));
}
