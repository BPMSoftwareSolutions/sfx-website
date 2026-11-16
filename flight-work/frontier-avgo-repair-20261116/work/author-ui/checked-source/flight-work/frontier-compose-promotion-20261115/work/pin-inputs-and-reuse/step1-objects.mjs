// Step 1.3: find existing estate procedures/functions for DSL re-expression, identity mapping and composition (read-only).
import { observe } from './estate.mjs';
const pattern = process.argv[2] ?? '%dsl%';
const statement = `SELECT (SELECT s.name + N'.' + o.name AS name, o.type_desc AS type, LEN(OBJECT_DEFINITION(o.object_id)) AS chars FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.type IN ('P','FN','IF','TF','V') AND (${pattern.split('|').map((p) => `o.name LIKE N'${p}'`).join(' OR ')}) ORDER BY 1 FOR JSON PATH) AS value;`;
const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement });
console.log(`run=${r.runId} exit=${r.exitCode} ${r.error}`);
for (const row of r.output?.value ?? []) console.log(row.name, row.type, row.chars);
