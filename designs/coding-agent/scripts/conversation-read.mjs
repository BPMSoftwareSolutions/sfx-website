#!/usr/bin/env node
// @ts-check
/**
 * Reads what the identity database has for conversations today, for the backend team's reference: the `conversation` schema of the SFX identity database (its tables, columns, keys, check rules and
 * the one procedure that manages them, conversation.manage) and what that procedure accepts: each operation its input names and each refusal
 * it answers. Metadata only: no row of any table is read. One batch of SELECTs from the catalog views, through the site's own database client
 * (src/lib/tds.js) signed in as your `az login` identity, on the server AGENTS.md names, the way run analysis reads the whole catalogue
 * (designs/run-analysis/scripts/objects-read.mjs). The procedure's text is read to list its operations and refusals and is kept by its SHA-256
 * only, never written. It writes data/identity/conversation.json, with where and when it was read. Nothing in the design is decided by it: the screens say what the backend must do, and the backend team decides how. It starts
 * no run and changes nothing.
 *
 *   node designs/coding-agent/scripts/conversation-read.mjs            read again and write data/identity/conversation.json
 *   node designs/coding-agent/scripts/conversation-read.mjs --print    read and print what it found, write nothing
 *   node designs/coding-agent/scripts/conversation-read.mjs --text     print the procedures' text to the terminal (never written)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const SERVER = 'bpmsoftwaresolutions.database.windows.net';
const DATABASE = 'sfx-identity';
const OUT = path.join(DESIGN, 'data/identity/conversation.json');
const PRINT = process.argv.includes('--print'), TEXT = process.argv.includes('--text');

const { executeBatch } = await import(pathToFileURL(path.join(ROOT, 'src/lib/tds.js')).href);
const { azureCliTokenSource } = await import(pathToFileURL(path.join(ROOT, 'src/store/azure-auth.js')).href);

/** The objects read: the conversation schema whole, and the identity procedures that register a conversation's model and binding. */
const SCOPE = `(s.name = 'conversation' OR (s.name = 'identity' AND o.name LIKE '%conversation%'))`;
const SETS = ['objects', 'columns', 'parameters', 'checks', 'defaults', 'definitions'];
const SQL = `
SELECT o.object_id AS id, s.name AS [schema], o.name, RTRIM(o.type) AS type, o.create_date AS created, o.modify_date AS modified
  FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.is_ms_shipped = 0 AND o.type IN ('U','P') AND ${SCOPE} ORDER BY s.name, o.name;
SELECT c.object_id AS id, c.column_id AS n, c.name, TYPE_NAME(c.user_type_id) AS type, c.max_length AS bytes, c.is_nullable AS nullable
  FROM sys.columns c JOIN sys.objects o ON o.object_id = c.object_id JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.type = 'U' AND ${SCOPE} ORDER BY c.object_id, c.column_id;
SELECT p.object_id AS id, p.parameter_id AS n, p.name, TYPE_NAME(p.user_type_id) AS type, p.is_output AS output
  FROM sys.parameters p JOIN sys.objects o ON o.object_id = p.object_id JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.type = 'P' AND ${SCOPE} ORDER BY p.object_id, p.parameter_id;
SELECT k.parent_object_id AS id, k.name, k.definition FROM sys.check_constraints k JOIN sys.objects o ON o.object_id = k.parent_object_id JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE ${SCOPE};
SELECT d.parent_object_id AS id, COL_NAME(d.parent_object_id, d.parent_column_id) AS col, d.definition FROM sys.default_constraints d JOIN sys.objects o ON o.object_id = d.parent_object_id JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE ${SCOPE};
SELECT m.object_id AS id, m.definition FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.type = 'P' AND ${SCOPE};
`;

const { token } = await azureCliTokenSource({ resource: 'https://database.windows.net/' })();
const at = new Date().toISOString();
const answer = await executeBatch({
  host: SERVER, port: 1433, database: DATABASE, auth: { kind: 'token', token },
  sql: `SET NOCOUNT ON;\n${SQL}`, appName: 'sfx-website coding-agent design (metadata only)',
  connectTimeoutMs: 30_000, requestTimeoutMs: 120_000, maxAnswerBytes: 16 * 1024 * 1024,
});
if (answer.errors.length) { console.error(answer.errors.map((/** @type {any} */ e) => `${e.number}: ${e.message}`).join('\n')); process.exit(1); }
/** @type {Record<string, any[]>} */
const R = {};
answer.resultSets.forEach((/** @type {any} */ r, /** @type {number} */ i) => { R[SETS[i]] = r.rows.map((/** @type {any[]} */ row) => Object.fromEntries(r.columns.map((/** @type {string} */ c, /** @type {number} */ j) => [c, row[j]]))); });
const iso = (/** @type {any} */ v) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));
const bit = (/** @type {any} */ v) => v === true || v === 1;

if (TEXT) { for (const d of R.definitions) { const o = R.objects.find((x) => x.id === d.id); console.log(`\n-- ${o.schema}.${o.name}\n${d.definition}`); } process.exit(0); }

/** The actions a procedure's input names (the list it refuses any other action against) and the refusal codes it throws. Read from the text,
 *  kept as lists. @param {string} text */
function surfaceOf(text) {
  const list = text.match(/@action\s+IS\s+NULL\s+OR\s+@action\s+NOT\s+IN\s*\(([^)]*)\)/i)?.[1] ?? '';
  const operations = [...list.matchAll(/'([a-z][a-z0-9_-]*)'/g)].map((m) => m[1]);
  const codes = new Set([...text.matchAll(/THROW\s+\d+\s*,\s*'([A-Z][A-Z0-9_]*)'/g)].map((m) => m[1]));
  return { operations, codes: [...codes].sort() };
}

const tables = R.objects.filter((o) => o.type === 'U').map((o) => ({
  name: `${o.schema}.${o.name}`, created: iso(o.created),
  columns: R.columns.filter((c) => c.id === o.id).map((c) => ({ name: c.name, type: c.type, ...(c.bytes > 0 && /char|binary/.test(c.type) ? { length: /^n/.test(c.type) ? c.bytes / 2 : c.bytes } : c.bytes === -1 ? { length: 'max' } : {}), nullable: bit(c.nullable) })),
  checks: R.checks.filter((k) => k.id === o.id).map((k) => k.definition),
  defaults: Object.fromEntries(R.defaults.filter((d) => d.id === o.id).map((d) => [d.col, d.definition])),
}));
const procedures = R.objects.filter((o) => o.type === 'P').map((o) => {
  const text = R.definitions.find((d) => d.id === o.id)?.definition ?? '';
  return {
    name: `${o.schema}.${o.name}`, created: iso(o.created), modified: iso(o.modified),
    parameters: R.parameters.filter((p) => p.id === o.id).map((p) => ({ name: p.name, type: p.type, ...(bit(p.output) ? { output: true } : {}) })),
    definition: { sha256: crypto.createHash('sha256').update(text, 'utf16le').digest('hex'), bytes: Buffer.byteLength(text, 'utf16le') },
    ...surfaceOf(text),
  };
});

const doc = {
  $schema: '../../contracts/identity.draft.schema.json',
  read: { server: SERVER, database: DATABASE, at, by: 'designs/coding-agent/scripts/conversation-read.mjs', statement: `sha256:${crypto.createHash('sha256').update(SQL).digest('hex')}`, rows: 'none: catalog views only' },
  tables, procedures,
};
if (PRINT) { console.log(JSON.stringify(doc, null, 2)); process.exit(0); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`wrote ${path.relative(ROOT, OUT)}: ${tables.length} tables, ${procedures.length} procedures, read ${at}`);
