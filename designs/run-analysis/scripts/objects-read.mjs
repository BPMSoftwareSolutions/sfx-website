#!/usr/bin/env node
// @ts-check
/**
 * Reads what the SFX identity database is made of: its schemas, tables, views, columns and types, keys, indexes, constraints, routines and
 * their parameters, triggers, synonyms, dependencies and each table's row count, with every routine's definition named by its SHA-256 and
 * size (never its text). Metadata only: no row of any table is read. One batch of SELECTs from the catalog views, through the site's own
 * database client (src/lib/tds.js) signed in as your `az login` identity, on the server AGENTS.md names. It writes data/identity/objects.json,
 * the Object Explorer's fixture, with where and when it was read. It starts no run and changes nothing.
 *
 *   node designs/run-analysis/scripts/objects-read.mjs            read again and write data/identity/objects.json
 *   node designs/run-analysis/scripts/objects-read.mjs --print    read and print a summary, write nothing
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const SERVER = 'bpmsoftwaresolutions.database.windows.net';
const DATABASE = 'sfx-identity'; // the data source sfx-identity-database names this database
const OUT = path.join(DESIGN, 'data/identity/objects.json');

const { executeBatch } = await import(pathToFileURL(path.join(ROOT, 'src/lib/tds.js')).href);
const { azureCliTokenSource } = await import(pathToFileURL(path.join(ROOT, 'src/store/azure-auth.js')).href);

/** Each result set the batch returns, in order, by the name the file keeps it under. */
const SETS = ['database', 'objects', 'columns', 'parameters', 'indexes', 'foreignKeys', 'checks', 'rows', 'definitions', 'dependencies', 'triggers', 'synonyms'];
const SQL = `
SELECT DB_NAME() AS name, d.compatibility_level AS compatibility, d.collation_name AS collation, d.is_read_committed_snapshot_on AS rcsi,
       d.snapshot_isolation_state_desc AS snapshot, CONVERT(varchar(30), SERVERPROPERTY('EngineEdition')) AS edition, @@VERSION AS version
  FROM sys.databases d WHERE d.name = DB_NAME();
SELECT o.object_id AS id, s.name AS [schema], o.name, RTRIM(o.type) AS type, o.type_desc AS kind, o.create_date AS created, o.modify_date AS modified
  FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
 WHERE o.is_ms_shipped = 0 AND o.type IN ('U','V','P','FN','IF','TF','TR','SN','SO','PC','FS','FT')
 ORDER BY s.name, o.name;
SELECT c.object_id AS id, c.column_id AS n, c.name, TYPE_NAME(c.user_type_id) AS type, c.max_length AS bytes, c.precision, c.scale,
       c.is_nullable AS nullable, c.is_identity AS [identity], c.is_computed AS computed
  FROM sys.columns c JOIN sys.objects o ON o.object_id = c.object_id
 WHERE o.is_ms_shipped = 0 AND o.type IN ('U','V','IF','TF')
 ORDER BY c.object_id, c.column_id;
SELECT p.object_id AS id, p.parameter_id AS n, p.name, TYPE_NAME(p.user_type_id) AS type, p.max_length AS bytes, p.is_output AS [output],
       p.has_default_value AS defaulted
  FROM sys.parameters p JOIN sys.objects o ON o.object_id = p.object_id
 WHERE o.is_ms_shipped = 0
 ORDER BY p.object_id, p.parameter_id;
SELECT i.object_id AS id, i.index_id AS n, i.name, i.type_desc AS kind, i.is_primary_key AS [primary], i.is_unique AS [unique],
       i.is_unique_constraint AS constraint_, ic.key_ordinal AS ord, COL_NAME(ic.object_id, ic.column_id) AS col, ic.is_included_column AS included,
       ic.is_descending_key AS descending
  FROM sys.indexes i JOIN sys.objects o ON o.object_id = i.object_id
  LEFT JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
 WHERE o.is_ms_shipped = 0 AND i.type > 0
 ORDER BY i.object_id, i.index_id, ic.is_included_column, ic.key_ordinal, ic.index_column_id;
SELECT fk.name, fk.parent_object_id AS id, COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS col,
       fk.referenced_object_id AS ref, COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ref_col,
       fk.delete_referential_action_desc AS on_delete
  FROM sys.foreign_keys fk JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id = fk.object_id
 ORDER BY fk.parent_object_id, fk.name, fkc.constraint_column_id;
SELECT cc.parent_object_id AS id, cc.name, cc.definition FROM sys.check_constraints cc ORDER BY cc.parent_object_id, cc.name;
SELECT p.object_id AS id, SUM(p.rows) AS rows FROM sys.partitions p JOIN sys.objects o ON o.object_id = p.object_id
 WHERE o.is_ms_shipped = 0 AND o.type = 'U' AND p.index_id IN (0, 1) GROUP BY p.object_id;
SELECT m.object_id AS id, DATALENGTH(m.definition) AS bytes, CONVERT(varchar(64), HASHBYTES('SHA2_256', m.definition), 2) AS sha256
  FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id WHERE o.is_ms_shipped = 0;
SELECT d.referencing_id AS id, d.referenced_schema_name AS [schema], d.referenced_entity_name AS name, d.referenced_id AS ref
  FROM sys.sql_expression_dependencies d JOIN sys.objects o ON o.object_id = d.referencing_id WHERE o.is_ms_shipped = 0
 ORDER BY d.referencing_id, d.referenced_schema_name, d.referenced_entity_name;
SELECT t.object_id AS id, t.parent_id AS parent, t.is_instead_of_trigger AS instead, t.is_disabled AS disabled FROM sys.triggers t WHERE t.parent_class = 1;
SELECT sn.object_id AS id, sn.base_object_name AS base FROM sys.synonyms sn;
`;

const { token } = await azureCliTokenSource({ resource: 'https://database.windows.net/' })();
const at = new Date().toISOString();
const answer = await executeBatch({
  host: SERVER, port: 1433, database: DATABASE, auth: { kind: 'token', token },
  sql: `SET NOCOUNT ON;\n${SQL}`, appName: 'sfx-website run-analysis design (metadata only)',
  connectTimeoutMs: 30_000, requestTimeoutMs: 120_000, maxAnswerBytes: 64 * 1024 * 1024,
});
if (answer.errors.length) { console.error(answer.errors.map((/** @type {any} */ e) => `${e.number}: ${e.message}`).join('\n')); process.exit(1); }
/** @type {Record<string, any[]>} */
const R = {};
answer.resultSets.forEach((/** @type {any} */ r, /** @type {number} */ i) => { R[SETS[i]] = r.rows.map((/** @type {any[]} */ row) => Object.fromEntries(r.columns.map((/** @type {string} */ c, /** @type {number} */ j) => [c, row[j]]))); });
const bit = (/** @type {any} */ v) => v === true || v === 1;
const iso = (/** @type {any} */ v) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

const byId = new Map(R.objects.map((o) => [o.id, o]));
const nameOf = (/** @type {number} */ id) => { const o = byId.get(id); return o ? `${o.schema}.${o.name}` : null; };
/** @type {Map<number, any>} */
const idx = new Map();
for (const r of R.indexes) {
  const k = `${r.id}:${r.n}`;
  if (!idx.has(k)) idx.set(k, { id: r.id, name: r.name, kind: r.kind, primary: bit(r.primary), unique: bit(r.unique), keys: [], includes: [] });
  if (r.col) (bit(r.included) ? idx.get(k).includes : idx.get(k).keys).push(bit(r.descending) ? `${r.col} DESC` : r.col);
}
/** @type {Map<string, any>} */
const fks = new Map();
for (const r of R.foreignKeys) {
  const k = `${r.id}:${r.name}`;
  if (!fks.has(k)) fks.set(k, { id: r.id, name: r.name, references: nameOf(r.ref), columns: [], refColumns: [], onDelete: r.on_delete });
  fks.get(k).columns.push(r.col); fks.get(k).refColumns.push(r.ref_col);
}
const TYPES = { U: 'table', V: 'view', P: 'procedure', FN: 'scalar-function', IF: 'inline-function', TF: 'table-function', TR: 'trigger', SN: 'synonym', SO: 'sequence', PC: 'clr-procedure', FS: 'clr-function', FT: 'clr-table-function' };
const objects = R.objects.map((o) => {
  const def = R.definitions.find((d) => d.id === o.id);
  const rows = R.rows.find((r) => r.id === o.id);
  const tr = R.triggers.find((t) => t.id === o.id);
  const sn = R.synonyms.find((s) => s.id === o.id);
  return {
    schema: o.schema, name: o.name, type: /** @type {any} */ (TYPES)[o.type] ?? o.kind.toLowerCase(), created: iso(o.created), modified: iso(o.modified),
    ...(rows ? { rows: Number(rows.rows) } : {}),
    ...(R.columns.some((c) => c.id === o.id) ? { columns: R.columns.filter((c) => c.id === o.id).map((c) => ({ name: c.name, type: c.type, ...(['varchar', 'nvarchar', 'varbinary', 'char', 'nchar', 'binary'].includes(c.type) ? { length: c.bytes === -1 ? 'max' : c.type.startsWith('n') ? c.bytes / 2 : c.bytes } : {}), ...(['decimal', 'numeric'].includes(c.type) ? { precision: c.precision, scale: c.scale } : {}), nullable: bit(c.nullable), ...(bit(c.identity) ? { identity: true } : {}), ...(bit(c.computed) ? { computed: true } : {}) })) } : {}),
    ...(R.parameters.some((p) => p.id === o.id) ? { parameters: R.parameters.filter((p) => p.id === o.id && p.name).map((p) => ({ name: p.name, type: p.type, ...(bit(p.output) ? { output: true } : {}), ...(bit(p.defaulted) ? { defaulted: true } : {}) })) } : {}),
    ...([...idx.values()].some((i) => i.id === o.id) ? { indexes: [...idx.values()].filter((i) => i.id === o.id).map(({ id, ...i }) => i) } : {}),
    ...([...fks.values()].some((f) => f.id === o.id) ? { foreignKeys: [...fks.values()].filter((f) => f.id === o.id).map(({ id, ...f }) => f) } : {}),
    ...(R.checks.some((c) => c.id === o.id) ? { checks: R.checks.filter((c) => c.id === o.id).map((c) => ({ name: c.name, definition: c.definition })) } : {}),
    ...(def ? { definition: { sha256: String(def.sha256).toLowerCase(), bytes: Number(def.bytes) } } : {}),
    ...(R.dependencies.some((d) => d.id === o.id) ? { references: [...new Set(R.dependencies.filter((d) => d.id === o.id).map((d) => `${d.schema ?? o.schema}.${d.name}`))] } : {}),
    ...(tr ? { on: nameOf(tr.parent), instead: bit(tr.instead), disabled: bit(tr.disabled) } : {}),
    ...(sn ? { base: sn.base } : {}),
  };
});
const db = R.database[0] ?? {};
const doc = {
  $schema: '../../contracts/objects.draft.schema.json',
  read: { server: SERVER, database: DATABASE, at, by: 'designs/run-analysis/scripts/objects-read.mjs', statement: `sha256:${crypto.createHash('sha256').update(SQL).digest('hex')}`, rows: 'none: catalog views only' },
  engine: { compatibility: db.compatibility, collation: db.collation, readCommittedSnapshot: bit(db.rcsi), snapshotIsolation: db.snapshot, edition: db.edition, version: String(db.version ?? '').split('\n')[0].trim() },
  schemas: [...new Set(objects.map((o) => o.schema))].sort(),
  objects,
};
if (process.argv.includes('--print')) {
  const by = /** @type {Record<string, number>} */ ({});
  for (const o of objects) by[o.type] = (by[o.type] ?? 0) + 1;
  console.log(JSON.stringify({ engine: doc.engine, schemas: doc.schemas, by }, null, 1));
  for (const o of objects.filter((x) => x.type === 'table')) console.log(`${o.schema}.${o.name}  ${o.rows ?? 0} rows  ${(o.columns ?? []).length} columns`);
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`${path.relative(ROOT, OUT)}: ${objects.length} objects in ${doc.schemas.length} schemas, read ${at}`);
}
