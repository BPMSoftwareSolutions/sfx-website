// @ts-check
/**
 * Reads what the engineering areas of the API catalogue maintenance screens draw, from where each is kept, into data/engineering.json and
 * data/sources/:
 *   - the estate's SQL objects (every procedure, function, view, trigger and table its database holds, each with its size, the SHA-256 of
 *     its definition's UTF-8 text as the estate's change record names it, when it last changed and how many objects it uses and is used by),
 *     through the capability console's read-only window on the estate database (designs/capability-maintenance/scripts/estate.mjs: SELECTs
 *     only, signed in as your Azure CLI sign-in);
 *   - the estate's record of every engineering change (model.engineering_change), each change with its objects and their digests before
 *     and after;
 *   - the identity database's SQL objects as sfx-api declares them (its declarations/*.identity.sql), read from the sfx-api repository;
 *   - the credential references this repository's records and the estate's circuits name (a reference name and the records that name it;
 *     a value is never read);
 *   - sfx-api's commit the host's image was built from (data/catalogue.json host.built) and every commit since, the releases that could follow;
 *   - the whole source of the few objects the scenes open (data/kinds.json areas.sql.keep), with what each uses and is used by.
 * The infrastructure the screens draw is not copied: scripts/bundle.mjs reads infra/ where it is kept.
 *
 *   node designs/api-catalogue-maintenance/scripts/engineering-read.mjs [--api <sfx-api folder>]          write data/engineering.json and data/sources/
 *   node designs/api-catalogue-maintenance/scripts/engineering-read.mjs [--api <sfx-api folder>] --check  write nothing; exit 1 when they differ
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { DESIGN, ROOT } from './bundle.mjs';
import { read as readEstate } from '../../capability-maintenance/scripts/estate.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const API = path.resolve(args.includes('--api') ? args[args.indexOf('--api') + 1] : path.join(ROOT, '../sfx-api'));
const K = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/kinds.json'), 'utf8'));
const sha = (/** @type {string} */ s) => createHash('sha256').update(s, 'utf8').digest('hex');
const at = (/** @type {any} */ v) => (v == null ? null : new Date(v).toISOString().slice(0, 19) + 'Z');
const num = (/** @type {any} */ v) => (v == null ? null : Number(v));
const lit = (/** @type {string} */ s) => `N'${s.replace(/'/g, "''")}'`;
const DIGEST = `LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CAST(m.definition COLLATE Latin1_General_100_CI_AS_SC_UTF8 AS varchar(max))), 2))`;

// ------------------------------------------------------------------ the estate's SQL objects
const [objects] = await readEstate(`SET NOCOUNT ON;
SELECT s.name AS sch, o.name, RTRIM(o.type) AS type, LEN(m.definition) AS len, ${DIGEST} AS digest, o.modify_date AS modified,
  (SELECT COUNT(DISTINCT d.referenced_id) FROM sys.sql_expression_dependencies d WHERE d.referencing_id = o.object_id AND d.referenced_id IS NOT NULL) AS uses,
  (SELECT COUNT(DISTINCT d.referencing_id) FROM sys.sql_expression_dependencies d WHERE d.referenced_id = o.object_id) AS used_by,
  CASE WHEN o.type = 'U' THEN (SELECT COUNT(*) FROM sys.columns c WHERE c.object_id = o.object_id) END AS cols
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id LEFT JOIN sys.sql_modules m ON m.object_id = o.object_id
WHERE o.is_ms_shipped = 0 AND o.type IN ('P','FN','IF','TF','V','TR','U')
ORDER BY s.name, o.type, o.name;`);
const [db] = (await readEstate('SET NOCOUNT ON; SELECT DB_NAME() AS name;'))[0];

// ------------------------------------------------------------------ the estate's record of engineering changes
const [rows] = await readEstate(`SET NOCOUNT ON;
SELECT CONVERT(varchar(36), change_id) AS id, changed_at AS at, change_kind AS kind, mode, disposition, evidence_kind AS ev, LEFT(note, 200) AS note,
  object_name AS obj, object_type AS otype, LOWER(CONVERT(varchar(64), before_digest, 2)) AS b, LOWER(CONVERT(varchar(64), after_digest, 2)) AS a
FROM model.engineering_change ORDER BY engineering_change_pk;`);
/** @type {Map<string, any>} */
const changes = new Map();
for (const r of rows) {
  const id = String(r.id).toLowerCase();
  if (!changes.has(id)) changes.set(id, [id, at(r.at), r.kind, r.mode, r.disposition, r.ev, r.note ?? '', []]);
  // A digest in the record is kept to its first 16 hex characters: enough to tell one definition from another and to find the installed
  // one by (the inventory keeps each installed digest whole).
  changes.get(id)[7].push([r.obj ?? '', r.otype ?? '', r.b ? r.b.slice(0, 16) : null, r.a ? r.a.slice(0, 16) : null]);
}

// ------------------------------------------------------------------ the sources the scenes open, whole
/** @type {Record<string, string>} */
const out = {};
for (const ref of K.areas.sql.keep) {
  const [dbId, name] = ref.split(':');
  if (dbId !== 'estate') continue;
  const [[m], uses, usedBy] = await readEstate(`SET NOCOUNT ON;
SELECT m.definition AS source, ${DIGEST} AS digest, RTRIM(o.type) AS type FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id WHERE m.object_id = OBJECT_ID(${lit(name)});
SELECT DISTINCT OBJECT_SCHEMA_NAME(d.referenced_id) + '.' + OBJECT_NAME(d.referenced_id) AS name FROM sys.sql_expression_dependencies d WHERE d.referencing_id = OBJECT_ID(${lit(name)}) AND d.referenced_id IS NOT NULL ORDER BY 1;
SELECT DISTINCT OBJECT_SCHEMA_NAME(d.referencing_id) + '.' + OBJECT_NAME(d.referencing_id) AS name FROM sys.sql_expression_dependencies d WHERE d.referenced_id = OBJECT_ID(${lit(name)}) ORDER BY 1;`);
  if (!m) throw new Error(`the estate holds no ${name}`);
  if (sha(m.source) !== m.digest) throw new Error(`${name}: the UTF-8 digest of its source is not the estate's`);
  out[`data/sources/${dbId}/${name}.json`] = JSON.stringify({ $schema: '../../../contracts/source.draft.schema.json', database: dbId, object: name, type: m.type, digest: m.digest, source: m.source, uses: uses.map((/** @type {any} */ x) => x.name).filter(Boolean), usedBy: usedBy.map((/** @type {any} */ x) => x.name).filter(Boolean) }, null, 1) + '\n';
}

// ------------------------------------------------------------------ the identity database, as sfx-api declares it
const commit = execFileSync('git', ['-C', API, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const identity = [];
for (const f of fs.readdirSync(path.join(API, 'declarations')).filter((x) => x.endsWith('.identity.sql')).sort()) {
  const text = fs.readFileSync(path.join(API, 'declarations', f), 'utf8').replace(/\r\n/g, '\n');
  // Each CREATE OR ALTER statement up to the next one (or a batch separator) is one object's definition.
  const starts = [...text.matchAll(/^CREATE OR ALTER (PROCEDURE|FUNCTION|VIEW|TRIGGER)\s+([A-Za-z_][\w]*\.[A-Za-z_][\w]*)/gim)];
  starts.forEach((s, i) => {
    const end = i + 1 < starts.length ? /** @type {number} */ (starts[i + 1].index) : text.length;
    const source = text.slice(/** @type {number} */ (s.index), end).replace(/\n\s*GO\s*\n?\s*$/i, '\n').trimEnd() + '\n';
    const type = { PROCEDURE: 'P', FUNCTION: 'FN', VIEW: 'V', TRIGGER: 'TR' }[s[1].toUpperCase()];
    const name = s[2];
    identity.push([name.split('.')[0], name.split('.')[1], type, source.length, sha(source), null, null, null, null, `declarations/${f}`]);
    out[`data/sources/identity/${name}.json`] = JSON.stringify({ $schema: '../../../contracts/source.draft.schema.json', database: 'identity', object: name, type, digest: sha(source), source, uses: [], usedBy: [], declared: `declarations/${f}` }, null, 1) + '\n';
  });
}

// ------------------------------------------------------------------ the credential references this repository's records name
/** @type {Map<string, Set<string>>} */
const refs = new Map();
const walk = (/** @type {string} */ dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', '.git', 'checked-source', 'checked-source-final'].includes(e.name)) walk(p); continue; }
    if (!/\.(json|md)$/.test(e.name)) continue;
    const text = fs.readFileSync(p, 'utf8');
    // A reference named directly, as a step's literal input ({"op": "literal", "value": ...}), or as a vault key's name.
    const named = [
      ...[...text.matchAll(/\\?"(?:credentialReference|referenceName)\\?"\s*:\s*\\?"([A-Za-z0-9_.-]+)\\?"/g)].map((m) => m[1]),
      ...[...text.matchAll(/\\?"credentialReference\\?"\s*:\s*\{[^}]*?\\?"value\\?"\s*:\s*\\?"([A-Za-z0-9_.-]+)\\?"/g)].map((m) => m[1]),
      ...[...text.matchAll(/\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_(?:API_KEY|SECRET|TOKEN))\b/g)].map((m) => m[1]),
    ];
    for (const n of named) {
      if (!refs.has(n)) refs.set(n, new Set());
      /** @type {Set<string>} */ (refs.get(n)).add(path.relative(ROOT, p).replace(/\\/g, '/'));
    }
  }
};
for (const d of K.areas.credentials.read) walk(path.join(ROOT, d));

// ------------------------------------------------------------------ sfx-api's commits since the image the host serves was built
const C = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/catalogue.json'), 'utf8'));
const log = (/** @type {string[]} */ a) => execFileSync('git', ['-C', API, 'log', '--format=%h|%cI|%s', ...a], { encoding: 'utf8' }).trim().split('\n').filter(Boolean).map((l) => { const [h, t, ...m] = l.split('|'); return [h, at(t), m.join('|').slice(0, 140)]; });
const built = log(['-1', C.host.built])[0];
const since = log([`${C.host.built}..${commit}`]).reverse();

const doc = {
  $schema: '../contracts/engineering.draft.schema.json',
  about: 'What the engineering areas draw, read by scripts/engineering-read.mjs: the estate\'s SQL objects and its record of engineering changes (SELECTs only), the identity database\'s objects as sfx-api declares them, and the credential references the repository\'s records name. Infrastructure is read where it is kept (infra/), by scripts/bundle.mjs.',
  source: { file: 'designs/api-catalogue-maintenance/scripts/engineering-read.mjs', at: new Date().toISOString().slice(0, 10), estate: db.name, api: { repo: 'sfx-api', commit } },
  releases: { built, since },
  databases: [
    { id: 'estate', name: db.name, objects: objects.map((/** @type {any} */ o) => [o.sch, o.name, o.type, num(o.len), o.digest ?? null, at(o.modified), num(o.uses), num(o.used_by), num(o.cols), null]) },
    { id: 'identity', name: 'sfx-identity-database', objects: identity },
  ],
  // The record's SQL changes in full; changes to declarations (the DSL builder's commits, a path the 2026-12-07 decision retires) are
  // counted, since the declarations area draws the circuit workbench's own history.
  record: [...changes.values()].filter((c) => K.areas.sql.recordKinds.includes(c[2])),
  declarations: (() => { const d = [...changes.values()].filter((c) => !K.areas.sql.recordKinds.includes(c[2])); return { changes: d.length, kinds: [...new Set(d.map((c) => c[2]))], first: d[0]?.[1] ?? null, last: d.at(-1)?.[1] ?? null, objects: new Set(d.flatMap((c) => c[7].map((/** @type {any} */ o) => o[0]))).size }; })(),
  credentials: [...refs].sort(([a], [b]) => a.localeCompare(b)).map(([reference, files]) => ({ reference, named: [...files].sort() })),
};
out['data/engineering.json'] = JSON.stringify(doc) + '\n';

let differs = 0;
const kept = (/** @type {string} */ dir) => (fs.existsSync(path.join(DESIGN, dir)) ? fs.readdirSync(path.join(DESIGN, dir), { recursive: true }).map(String).filter((f) => f.endsWith('.json')).map((f) => `${dir}/${f.replace(/\\/g, '/')}`) : []);
for (const [rel, body] of Object.entries(out)) {
  const file = path.join(DESIGN, rel);
  // The record's "at" is the day it was read; a check compares what was read, not the day.
  const was = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const same = was === body || (rel === 'data/engineering.json' && was && JSON.stringify({ ...JSON.parse(was), source: { ...JSON.parse(was).source, at: null } }) === JSON.stringify({ ...JSON.parse(body), source: { ...JSON.parse(body).source, at: null } }));
  if (check) { if (!same) { differs += 1; console.log(`differs: ${rel}`); } continue; }
  if (!same) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, body); }
}
for (const rel of kept('data/sources').filter((r) => !out[r])) { if (check) { differs += 1; console.log(`no longer read: ${rel}`); } else fs.rmSync(path.join(DESIGN, rel)); }
if (check) { console.log(differs ? `${differs} documents differ from what the estate and sfx-api give now` : 'data/engineering.json and data/sources are what the estate and sfx-api give now'); process.exit(differs ? 1 : 0); }
console.log(`${objects.length} estate objects, ${changes.size} changes in the record, ${identity.length} identity objects, ${refs.size} credential references, ${Object.keys(out).length - 1} sources kept`);
