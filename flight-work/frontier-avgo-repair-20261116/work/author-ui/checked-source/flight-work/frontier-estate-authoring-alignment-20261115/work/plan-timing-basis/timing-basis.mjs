// Plan timing basis (planning stage, read-only). Measured durations of retained runs in sfx-identity-database for
// every estate capability this plan names: evidence.run (admission) joined to evidence.run_completion (run_json
// startedAt/endedAt/state). Only runs whose retained state is "completed" are measured.
//   waitMs = run end minus admission: what a caller waits after the estate admits the call (dispatch queue + run).
//   runMs  = run end minus run start.
// Percentiles are PERCENTILE_DISC (an actual retained run's value). Exemplars name the run at the median, at the
// 90th percentile and the slowest, so each figure resolves to a run whose retained events carry its exact input.
//   node timing-basis.mjs [sinceIso]      prints one JSON document
import { identityRows } from './identity-sql.mjs';

const PRINCIPAL = '565de6d4-ebcd-408b-9359-04d21dc62183';
const since = process.argv[2] ?? '2026-11-01T00:00:00Z';
const CAPS = [
  'read-flight-plan', 'record-flight-plan', 'review-flight-plan', 'approve-flight-plan', 'begin-flight-recording',
  'attach-run-to-recording', 'complete-flight-recording', 'read-flight-recording',
  'read-api-session', 'register-run-evidence', 'append-run-trace-chunks', 'complete-run-evidence', 'read-run-evidence',
  'read-declared-capability-document', 'read-declared-object-source', 'read-harness-authoring-state',
  'compile-capability-dsl', 'apply-declared-change',
  'analysis-capability-composition-feature', 'analysis-capability-composition-contracts', 'analysis-capability-composition-mechanic',
  'analysis-capability-composition-proof', 'analysis-capability-composition-assemble', 'analysis-capability-composition-scaffold',
  'analysis-capability-composition-decompose', 'analysis-capability-composition-clone', 'analysis-capability-composition-draft',
  'project-consumer-execution-embodiment-plan', 'compose-authoring-flight', 'probe-for-each-echo',
  'request-capability-from-objective-v3', 'verify-objective-fulfillment',
];
const inList = CAPS.map((c) => `N'${c}'`).join(',');
const runs = `(SELECT r.capability_id AS cap, r.run_id, r.admitted_at, JSON_VALUE(c.run_json,'$.state') AS st,
  DATEDIFF_BIG(ms, TRY_CAST(JSON_VALUE(c.run_json,'$.startedAt') AS datetimeoffset), TRY_CAST(JSON_VALUE(c.run_json,'$.endedAt') AS datetimeoffset)) AS runMs,
  DATEDIFF_BIG(ms, r.admitted_at, TRY_CAST(JSON_VALUE(c.run_json,'$.endedAt') AS datetimeoffset)) AS waitMs
  FROM evidence.run r LEFT JOIN evidence.run_completion c ON c.run_id = r.run_id
  WHERE r.principal_id = '${PRINCIPAL}' AND r.admitted_at >= '${since}' AND r.capability_id IN (${inList}))`;
const done = (col) => `CASE WHEN d.st = 'completed' THEN d.${col} END`;
const pct = (p, col) => `CAST(PERCENTILE_DISC(${p}) WITHIN GROUP (ORDER BY ${done(col)}) OVER (PARTITION BY d.cap) AS bigint)`;

const stats = await identityRows(`SELECT DISTINCT d.cap,
  COUNT(*) OVER (PARTITION BY d.cap) AS admitted,
  SUM(CASE WHEN d.st = 'completed' THEN 1 ELSE 0 END) OVER (PARTITION BY d.cap) AS completed,
  AVG(${done('waitMs')}) OVER (PARTITION BY d.cap) AS waitMeanMs,
  ${pct(0.5, 'waitMs')} AS waitP50Ms, ${pct(0.9, 'waitMs')} AS waitP90Ms,
  MAX(${done('waitMs')}) OVER (PARTITION BY d.cap) AS waitMaxMs,
  ${pct(0.5, 'runMs')} AS runP50Ms, ${pct(0.9, 'runMs')} AS runP90Ms,
  MIN(d.admitted_at) OVER (PARTITION BY d.cap) AS firstAt, MAX(d.admitted_at) OVER (PARTITION BY d.cap) AS lastAt
  FROM ${runs} d`);

const exemplars = await identityRows(`SELECT x.cap, x.run_id AS runId, x.waitMs, x.admitted_at AS admittedAt, x.pos, x.n FROM
  (SELECT d.cap, d.run_id, d.waitMs, d.admitted_at, ROW_NUMBER() OVER (PARTITION BY d.cap ORDER BY d.waitMs, d.run_id) AS pos, COUNT(*) OVER (PARTITION BY d.cap) AS n
   FROM ${runs} d WHERE d.st = 'completed') x
  WHERE x.pos = (x.n + 1) / 2 OR x.pos = CAST(CEILING(x.n * 0.9) AS int) OR x.pos = x.n`);

const byCap = new Map(stats.rows.map((r) => [r.cap, { ...r, exemplars: {} }]));
for (const e of exemplars.rows) {
  const b = byCap.get(e.cap);
  if (!b) continue;
  const run = { runId: e.runId, waitMs: e.waitMs, admittedAt: e.admittedAt };
  if (e.pos === Math.floor((e.n + 1) / 2)) b.exemplars.p50 = run;
  if (e.pos === Math.ceil(e.n * 0.9)) b.exemplars.p90 = run;
  if (e.pos === e.n) b.exemplars.max = run;
}
const basis = CAPS.map((cap) => {
  const b = byCap.get(cap);
  if (!b) return { cap, admitted: 0, completed: 0, note: 'no retained run of this capability for the principal in the window' };
  if (!b.completed) return { cap, admitted: b.admitted, completed: 0, note: 'admitted runs exist; none retained as completed', firstAt: b.firstAt, lastAt: b.lastAt };
  return b;
});
console.log(JSON.stringify({ principalId: PRINCIPAL, since, measuredAt: new Date().toISOString(), queryRuns: { stats: stats.runId, exemplars: exemplars.runId }, basis }, null, 1));
