// @ts-check
/**
 * A read-only window on the estate database for this design: runs one SELECT batch and prints its result sets as JSON. The design's data
 * (data/capabilities/<id>.json) is drawn from what this reads; nothing read is kept beyond the view data written by capture.mjs.
 *
 *   node designs/capability-maintenance/scripts/estate.mjs "<SELECT ...>"        run one read-only batch, print every result set
 *   node designs/capability-maintenance/scripts/estate.mjs --file <query.sql>    the same, the batch read from a file
 *
 * Signed in as your Azure CLI sign-in (`az login`) to the estate database .env.proof names, as the local proof does; no secret is read, printed
 * or written. A batch that writes is refused before it is sent (INSERT, UPDATE, DELETE, MERGE, EXEC, CREATE, ALTER, DROP, TRUNCATE, GRANT).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDotEnv } from '../../../src/lib/dotenv.js';
import { executeBatch } from '../../../src/lib/tds.js';
import { azureCliTokenSource } from '../../../src/store/azure-auth.js';
import { estateDatabasePolicy as db } from '../../../src/policy/estate-database.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const WRITES = /\b(insert|update|delete|merge|exec|execute|create|alter|drop|truncate|grant|revoke|deny)\b/i;

/** Run one read-only batch; answer its result sets as arrays of row objects. @param {string} sql */
export async function read(sql) {
  const bare = sql.replace(/--[^\n]*/g, '').replace(/'(?:[^']|'')*'/g, "''");
  if (WRITES.test(bare)) throw new Error(`refused: the batch writes (${bare.match(WRITES)?.[0]})`);
  const proof = parseDotEnv(fs.readFileSync(path.join(ROOT, '.env.proof'), 'utf8'));
  const { token } = await azureCliTokenSource({ resource: db.resource })();
  const answer = await executeBatch({
    host: proof.ESTATE_DATABASE_SERVER, port: db.port, database: proof.ESTATE_DATABASE_NAME, auth: { kind: 'token', token }, sql,
    appName: db.appName, connectTimeoutMs: db.connectTimeoutSeconds * 1000, requestTimeoutMs: db.requestTimeoutSeconds * 1000, maxAnswerBytes: db.maxAnswerBytes,
  });
  if (answer.errors.length) throw new Error(answer.errors.map((/** @type {any} */ e) => e.message).join('; '));
  return answer.resultSets.map((/** @type {any} */ s) => s.rows.map((/** @type {any[]} */ r) => Object.fromEntries(s.columns.map((/** @type {string} */ c, /** @type {number} */ i) => [c, r[i]]))));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  const sql = a[0] === '--file' ? fs.readFileSync(a[1], 'utf8') : a.join(' ');
  try {
    console.log(JSON.stringify(await read(sql), (_k, v) => (typeof v === 'bigint' ? Number(v) : v instanceof Uint8Array ? Buffer.from(v).toString('hex') : v), 2));
  } catch (e) {
    console.error(/** @type {Error} */ (e).message);
    process.exit(2);
  }
}
