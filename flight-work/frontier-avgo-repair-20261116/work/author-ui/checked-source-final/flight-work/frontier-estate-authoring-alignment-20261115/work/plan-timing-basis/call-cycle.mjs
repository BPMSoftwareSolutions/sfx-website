// Plan timing basis (planning stage, read-only): what one estate call costs the executor end to end, and whether
// independent reads run concurrently, from retained admissions in sfx-identity-database.
//  cycle:  consecutive attach-run-to-recording admissions in one session (the sibling flight's sequential loop):
//          admission-to-admission gap, and that gap minus the earlier call's admission-to-end wait (the client's fixed cost per call).
//  bursts: groups of declaration/source/authoring-state reads admitted less than 1.5 s apart in one session:
//          count, first admission, last run end, wall.
//   node call-cycle.mjs [sinceIso]
import { identityRows } from './identity-sql.mjs';

const PRINCIPAL = '565de6d4-ebcd-408b-9359-04d21dc62183';
const since = process.argv[2] ?? '2026-11-01T00:00:00Z';
const base = `FROM evidence.run r JOIN evidence.run_completion c ON c.run_id = r.run_id WHERE r.principal_id = '${PRINCIPAL}' AND r.admitted_at >= '${since}' AND JSON_VALUE(c.run_json,'$.state') = 'completed'`;
const dur = `DATEDIFF_BIG(ms, TRY_CAST(JSON_VALUE(c.run_json,'$.startedAt') AS datetimeoffset), TRY_CAST(JSON_VALUE(c.run_json,'$.endedAt') AS datetimeoffset))`;
const wait = `DATEDIFF_BIG(ms, r.admitted_at, TRY_CAST(JSON_VALUE(c.run_json,'$.endedAt') AS datetimeoffset))`;

const pairs = `(SELECT p.gapMs, p.gapMs - p.prevWaitMs AS overheadMs FROM
  (SELECT DATEDIFF_BIG(ms, LAG(r.admitted_at) OVER (PARTITION BY r.session_id ORDER BY r.admitted_at), r.admitted_at) AS gapMs,
          LAG(${wait}) OVER (PARTITION BY r.session_id ORDER BY r.admitted_at) AS prevWaitMs
   ${base} AND r.capability_id = N'attach-run-to-recording') p WHERE p.gapMs IS NOT NULL AND p.gapMs < 20000 AND p.prevWaitMs IS NOT NULL)`;
// Percentiles by nearest rank: position (n + 1) / 2 for the median, CEILING(0.9 n) for the 90th.
const ranked = (col) => `(SELECT q.${col} AS v, ROW_NUMBER() OVER (ORDER BY q.${col}) AS rk, COUNT(*) OVER (PARTITION BY 0 * q.gapMs) AS n FROM ${pairs} q)`;
const pct = (col, name) =>
  `(SELECT MIN(x.v) FROM ${ranked(col)} x) AS ${name}MinMs, ` +
  `(SELECT MAX(CASE WHEN x.rk = (x.n + 1) / 2 THEN x.v END) FROM ${ranked(col)} x) AS ${name}P50Ms, ` +
  `(SELECT MAX(CASE WHEN x.rk = CAST(CEILING(x.n * 0.9) AS int) THEN x.v END) FROM ${ranked(col)} x) AS ${name}P90Ms, ` +
  `(SELECT MAX(x.v) FROM ${ranked(col)} x) AS ${name}MaxMs`;
const cycle = await identityRows(`SELECT (SELECT COUNT(*) FROM ${pairs} q) AS pairs, ${pct('gapMs', 'gap')}, ${pct('overheadMs', 'overhead')}`);

const bursts = await identityRows(`SELECT TOP 12 MIN(b.run_id) AS firstRunId, COUNT(*) AS reads, MIN(b.admitted_at) AS firstAdmittedAt, MAX(b.endedAt) AS lastEndedAt,
  DATEDIFF_BIG(ms, MIN(b.admitted_at), MAX(b.endedAt)) AS wallMs, MAX(b.runMs) AS slowestRunMs FROM
  (SELECT a.*, SUM(a.isNew) OVER (PARTITION BY a.session_id ORDER BY a.admitted_at ROWS UNBOUNDED PRECEDING) AS grp FROM
    (SELECT r.run_id, r.session_id, r.admitted_at, TRY_CAST(JSON_VALUE(c.run_json,'$.endedAt') AS datetimeoffset) AS endedAt, ${dur} AS runMs,
            CASE WHEN DATEDIFF_BIG(ms, LAG(r.admitted_at) OVER (PARTITION BY r.session_id ORDER BY r.admitted_at), r.admitted_at) < 1500 THEN 0 ELSE 1 END AS isNew
     ${base} AND r.capability_id IN (N'read-declared-capability-document', N'read-declared-object-source', N'read-harness-authoring-state')) a) b
  GROUP BY b.session_id, b.grp HAVING COUNT(*) >= 3 ORDER BY COUNT(*) DESC, MIN(b.admitted_at) DESC`);

console.log(JSON.stringify({ since, queryRuns: { cycle: cycle.runId, bursts: bursts.runId }, cycle: cycle.rows[0], bursts: bursts.rows }, null, 1));
