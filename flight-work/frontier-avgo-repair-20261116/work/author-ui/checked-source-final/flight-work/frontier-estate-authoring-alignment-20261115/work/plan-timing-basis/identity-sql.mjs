// Plan timing basis (planning stage, read-only): one read-only statement against sfx-identity-database through the
// admitted sql-database-reader capability. Every call is itself a retained API run; its run identity is printed.
//   node identity-sql.mjs "<SELECT ... FOR JSON PATH>"        (the statement is wrapped as a single JSON value)
import { observe } from '../../../frontier-compose-promotion-20261115/work/pin-inputs-and-reuse/estate.mjs';

/** @param {string} select a SELECT whose rows are returned as one JSON array */
export async function identityRows(select) {
  const statement = `SELECT ISNULL((${select} FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]') AS value;`; // no rows: an empty array, never NULL
  const r = await observe('sql-database-reader', { dataSource: 'sfx-identity-database', resultColumn: 'value', statement }, { timeout: 180 });
  if (r.exitCode !== 0) throw new Error(`sql-database-reader failed (run ${r.runId}, exit ${r.exitCode}): ${r.error || r.text.slice(0, 600)}`);
  return { runId: r.runId, rows: r.output?.value ?? [] };
}

if (process.argv[2]) {
  const r = await identityRows(process.argv[2]);
  console.error(`[identity-sql] run=${r.runId} rows=${r.rows.length}`);
  console.log(JSON.stringify(r.rows, null, 1));
}
