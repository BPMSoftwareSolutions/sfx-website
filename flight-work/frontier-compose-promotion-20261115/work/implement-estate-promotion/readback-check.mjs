// Step 2 readback: the installed procedure text against the approved source (SQL Server keeps CREATE OR ALTER as
// "CREATE   "), and the EXECUTE grants compared with the running financial step procedure.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { observe } from '../pin-inputs-and-reuse/estate.mjs';
const sql = fs.readFileSync(new URL('./compose_promotion_step.sql', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const statement = "SELECT (SELECT v.n AS name, OBJECT_DEFINITION(OBJECT_ID(v.n)) AS definition, (SELECT STRING_AGG(CONVERT(nvarchar(max), p.class_desc + N':' + p.permission_name + N':' + USER_NAME(p.grantee_principal_id)), N',') FROM sys.database_permissions p WHERE p.major_id = OBJECT_ID(v.n) AND p.state IN ('G','W')) AS objectGrants, (SELECT STRING_AGG(CONVERT(nvarchar(max), p.permission_name + N':' + USER_NAME(p.grantee_principal_id)), N',') FROM sys.database_permissions p WHERE p.class_desc = N'SCHEMA' AND p.major_id = SCHEMA_ID(N'analysis')) AS schemaGrants FROM (VALUES (N'analysis.compose_promotion_step'), (N'analysis.finance_executive_report_step')) v(n) FOR JSON PATH, INCLUDE_NULL_VALUES) AS value;";
const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement });
console.log('run', r.runId, r.exitCode);
for (const row of r.output.value) {
  const def = (row.definition ?? '').replace(/\r\n/g, '\n');
  const normalized = sql.replace(/^CREATE OR ALTER PROCEDURE/, 'CREATE   PROCEDURE');
  console.log(row.name, 'objectGrants', row.objectGrants, 'schemaGrants', row.schemaGrants);
  if (row.name === 'analysis.compose_promotion_step') console.log('  definition equals approved source (CREATE OR ALTER kept as CREATE):', def.trim() === normalized.trim(), 'sha256:' + crypto.createHash('sha256').update(def, 'utf8').digest('hex'), def.slice(0, 60).replace(/\n/g, ' '));
}
