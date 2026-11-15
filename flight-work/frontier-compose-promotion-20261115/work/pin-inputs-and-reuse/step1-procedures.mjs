// Step 1.3: definitions of the existing estate procedures the promotion reuses (read-only).
import fs from 'node:fs';
import { observe } from './estate.mjs';
const names = process.argv.slice(2);
const list = names.map((n) => `(N'${n}')`).join(',');
const statement = `SELECT (SELECT v.n AS name, OBJECT_DEFINITION(OBJECT_ID(v.n)) AS definition FROM (VALUES ${list}) v(n) FOR JSON PATH, INCLUDE_NULL_VALUES) AS value;`;
const r = await observe('sql-database-reader', { dataSource: 'sfx-estate-database', resultColumn: 'value', statement });
console.log(`run=${r.runId} exit=${r.exitCode} ${r.error}`);
for (const row of r.output?.value ?? []) {
  const file = new URL(`./reads/proc-${row.name}.sql`, import.meta.url);
  fs.writeFileSync(file, row.definition ?? '');
  console.log(row.name, (row.definition ?? '').length);
}
