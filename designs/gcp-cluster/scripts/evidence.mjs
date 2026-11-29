#!/usr/bin/env node
// @ts-check
/**
 * Read-only reads of the estate's retained run evidence, for the GCP cluster research (designs/gcp-cluster/README.md).
 * It signs in as your `az login` identity through the site's own database client (src/lib/tds.js), runs one SELECT
 * and prints the answer as JSON. It writes nothing and starts no run.
 *
 *   node designs/gcp-cluster/scripts/evidence.mjs databases                 the databases on the server
 *   node designs/gcp-cluster/scripts/evidence.mjs schema [--db <name>]      the evidence schema's tables and columns
 *   node designs/gcp-cluster/scripts/evidence.mjs sql <file.sql> [--db <name>]  one read-only statement from a file in this folder
 *
 * --db defaults to the run evidence store's database (EVIDENCE_DB below). The server is the estate's (AGENTS.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { executeBatch } from '../../../src/lib/tds.js';
import { azureCliTokenSource } from '../../../src/store/azure-auth.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = 'bpmsoftwaresolutions.database.windows.net';
const EVIDENCE_DB = 'sfx-identity-database';

const [mode, ...rest] = process.argv.slice(2);
const flag = (/** @type {string} */ name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};
const stop = (/** @type {string} */ m) => {
  console.error(m);
  process.exit(1);
};

/** @type {Record<string, () => {db: string, sql: string}>} */
const MODES = {
  databases: () => ({ db: 'master', sql: 'SELECT name FROM sys.databases ORDER BY name' }),
  schema: () => ({
    db: flag('--db') ?? EVIDENCE_DB,
    sql: `SELECT c.TABLE_SCHEMA AS s, c.TABLE_NAME AS t, c.COLUMN_NAME AS col, c.DATA_TYPE AS type
            FROM INFORMATION_SCHEMA.COLUMNS c WHERE c.TABLE_SCHEMA = N'evidence' ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION`,
  }),
  sql: () => {
    const file = rest[0];
    if (!file) stop('sql needs a .sql file');
    const full = path.resolve(file);
    if (!full.startsWith(HERE + path.sep)) stop('the statement must be a file in designs/gcp-cluster/scripts/');
    const sql = fs.readFileSync(full, 'utf8');
    if (/\b(INSERT|UPDATE|DELETE|MERGE|DROP|ALTER|CREATE|EXEC|EXECUTE|TRUNCATE|GRANT)\b/i.test(sql.replace(/--.*$/gm, ''))) stop('read-only: SELECT only');
    return { db: flag('--db') ?? EVIDENCE_DB, sql };
  },
};

if (!mode || !MODES[mode]) stop(`usage: ${Object.keys(MODES).join(' | ')} (see the top of this file)`);
const { db, sql } = MODES[mode]();
const { token } = await azureCliTokenSource({ resource: 'https://database.windows.net/' })();
const answer = await executeBatch({
  host: SERVER,
  port: 1433,
  database: db,
  auth: { kind: 'token', token },
  sql: `SET NOCOUNT ON; SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;\n${sql}`,
  appName: 'sfx-website gcp-cluster research',
  connectTimeoutMs: 30_000,
  requestTimeoutMs: 120_000,
  maxAnswerBytes: 64 * 1024 * 1024,
});
if (answer.errors.length) stop(answer.errors.map((e) => `${e.number}: ${e.message}`).join('\n'));
const sets = answer.resultSets.map((r) => r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]]))));
process.stdout.write(JSON.stringify(sets.length === 1 ? sets[0] : sets, null, 1) + '\n');
