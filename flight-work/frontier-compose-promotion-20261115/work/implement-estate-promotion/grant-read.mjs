// Step 2: how model.apply_declared_change selects grant targets, and how plan-capability-flight requests them (read-only).
import { observe } from '../pin-inputs-and-reuse/estate.mjs';
const statement = "SELECT (SELECT v.n AS name, OBJECT_DEFINITION(OBJECT_ID(v.n)) AS definition FROM (VALUES (N'model.apply_declared_change'), (N'analysis.capability_flight_plan_prepare')) v(n) FOR JSON PATH) AS value;";
const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement });
console.log('run', r.runId, r.exitCode);
for (const row of r.output.value) {
  const d = row.definition;
  console.log('=== ' + row.name + ' ' + d.length);
  for (const key of ['@targets', '@grantee', 'grantExecuteOn', 'grantExecuteTo', 'engineering-change']) {
    let i = d.indexOf(key), n = 0;
    while (i >= 0 && n < 3) { console.log(`  [${key}] ...${d.slice(Math.max(0, i - 220), i + 260).replace(/\s+/g, ' ')}...`); i = d.indexOf(key, i + 600); n++; }
  }
}
