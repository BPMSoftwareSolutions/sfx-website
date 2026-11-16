// Step 2: find the existing mechanism that grants EXECUTE on an engineering-change object (read-only).
import { observe } from '../pin-inputs-and-reuse/estate.mjs';
const statement = "SELECT (SELECT OBJECT_SCHEMA_NAME(m.object_id) + N'.' + OBJECT_NAME(m.object_id) AS name, SUBSTRING(m.definition, CHARINDEX(N'GRANT EXECUTE', m.definition) - 600, 1600) AS around FROM sys.sql_modules m WHERE m.definition LIKE N'%GRANT EXECUTE%' OR m.definition LIKE N'%grantExecuteOn%' FOR JSON PATH) AS value;";
const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement });
console.log('run', r.runId, r.exitCode);
for (const row of r.output?.value ?? []) console.log('=== ' + row.name + '\n' + row.around + '\n');
