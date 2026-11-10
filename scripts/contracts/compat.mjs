// @ts-check
/**
 * Schema version gate (docs/architecture.md section 7.6, "Breaking-change gate").
 *
 * Authored contracts are IMMUTABLE PER $id: once a schema version is on the base branch, any change
 * other than annotations (title, description, $comment, examples) must publish a new version, i.e.
 * bump `.../vN.json` in its $id. Changing a contract is then always visible and deliberate, and every
 * reference to it has to be updated on purpose (the contract suite fails on unknown $refs).
 *
 *   node scripts/contracts/compat.mjs [--base <ref>] [--require-base]
 *
 * Base = a git ref (default: $CONTRACTS_BASE_REF or origin/main), read with `git show` (no checkout).
 * Head = the working tree. Exempt: contracts/generated/** and contracts/editor/** (both GENERATED;
 * they change whenever their sources change) and anything that is not an authored *.schema.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOT } from './lib.mjs';

/** Keywords that never affect validation; changing them needs no new version. */
export const ANNOTATIONS = new Set(['title', 'description', '$comment', 'examples']);

/** Keywords whose value is an object of NAME -> schema (the names are data, never annotations). */
const SCHEMA_MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']);

/** Keywords whose value is a schema (or, for draft-07 `items`/`additionalItems`, possibly an array of schemas). */
const SCHEMA_VALUES = new Set([
  'items', 'additionalItems', 'contains', 'not', 'if', 'then', 'else',
  'additionalProperties', 'unevaluatedProperties', 'unevaluatedItems', 'propertyNames', 'contentSchema',
]);

/** Keywords whose value is an array of schemas. */
const SCHEMA_ARRAYS = new Set(['allOf', 'anyOf', 'oneOf', 'prefixItems']);

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Remove annotation keywords, walking the schema keyword-aware: under `properties` (and the other
 * SCHEMA_MAPS) the keys are names and are kept even when a property is literally called "title" or
 * "description". Every other keyword (const, enum, default, custom x-* keywords, ...) is semantic and
 * is kept verbatim.
 * @param {unknown} schema
 * @returns {unknown}
 */
export function stripAnnotations(schema) {
  if (!isObject(schema)) return schema; // boolean schemas, or values reached through verbatim keywords
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, value] of Object.entries(schema)) {
    if (ANNOTATIONS.has(key)) continue;
    if (SCHEMA_MAPS.has(key) && isObject(value)) {
      out[key] = Object.fromEntries(Object.entries(value).map(([name, sub]) => [name, stripAnnotations(sub)]));
    } else if (SCHEMA_VALUES.has(key)) {
      out[key] = Array.isArray(value) ? value.map(stripAnnotations) : stripAnnotations(value);
    } else if (SCHEMA_ARRAYS.has(key) && Array.isArray(value)) {
      out[key] = value.map(stripAnnotations);
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Canonical form: object keys sorted recursively (JSON object key order is not meaningful).
 * Array order is kept: it is compared verbatim.
 * @param {unknown} v
 * @returns {unknown}
 */
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical);
  if (isObject(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])]));
  return v;
}

/** @param {string} key */
const pointerToken = (key) => key.replace(/~/g, '~0').replace(/\//g, '~1');

/** @param {unknown} v */
function show(v) {
  if (v === undefined) return '(absent)';
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 77)}...` : s;
}

/**
 * JSON Pointer of the first difference between two canonical values, with "old -> new".
 * @param {unknown} a @param {unknown} b @param {string} [at]
 * @returns {string | null}
 */
export function firstDifference(a, b, at = '') {
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = firstDifference(a[i], b[i], `${at}/${i}`);
      if (d) return d;
    }
    return null;
  }
  if (isObject(a) && isObject(b)) {
    for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
      const d = firstDifference(a[key], b[key], `${at}/${pointerToken(key)}`);
      if (d) return d;
    }
    return null;
  }
  return JSON.stringify(a) === JSON.stringify(b) ? null : `${at || '/'}: ${show(a)} -> ${show(b)}`;
}

/**
 * Is this repo-relative path an authored contract the gate protects?
 * @param {string} p
 */
export function isGated(p) {
  const rel = p.replace(/\\/g, '/');
  return rel.startsWith('contracts/') && rel.endsWith('.schema.json') && !rel.startsWith('contracts/generated/') && !rel.startsWith('contracts/editor/');
}

/** @param {string} id */
function parseVersionedId(id) {
  const m = /^(.*)\/v([1-9][0-9]*)\.json$/.exec(id);
  return m ? { stem: m[1], version: Number(m[2]) } : null;
}

/**
 * @typedef {{kind: 'changed-without-bump' | 'bad-version-move', file: string, id: string, detail: string}} Violation
 */

/**
 * Compare two schema sets (repo-relative path -> parsed schema). Pure: no git, no fs.
 * @param {Record<string, any>} baseMap
 * @param {Record<string, any>} headMap
 * @returns {Violation[]}
 */
export function compareSchemaSets(baseMap, headMap) {
  /** @param {Record<string, any>} map */
  const byId = (map) => {
    /** @type {Map<string, {file: string, schema: any}>} */
    const ids = new Map();
    for (const [file, schema] of Object.entries(map)) {
      if (!isGated(file) || !isObject(schema) || typeof schema.$id !== 'string') continue;
      ids.set(schema.$id, { file: file.replace(/\\/g, '/'), schema });
    }
    return ids;
  };
  const base = byId(baseMap);
  const head = byId(headMap);
  /** @type {Violation[]} */
  const violations = [];

  // 1. The same $id must mean the same contract (annotations aside).
  for (const [id, h] of head) {
    const b = base.get(id);
    if (!b) continue; // new contract (or a new version): fine
    const diff = firstDifference(canonical(stripAnnotations(b.schema)), canonical(stripAnnotations(h.schema)));
    if (diff) violations.push({ kind: 'changed-without-bump', file: h.file, id, detail: `${diff} (bump the version in $id)` });
  }

  // 2. A file that keeps its path but changes its $id must be a version bump of the same id.
  /** @param {Record<string, any>} map */
  const byPath = (map) => new Map(Object.entries(map).filter(([f]) => isGated(f)).map(([f, s]) => [f.replace(/\\/g, '/'), s]));
  const headByPath = byPath(headMap);
  for (const [file, bSchema] of byPath(baseMap)) {
    const hSchema = headByPath.get(file);
    if (!isObject(bSchema) || !isObject(hSchema)) continue;
    const from = bSchema.$id;
    const to = hSchema.$id;
    if (typeof from !== 'string' || typeof to !== 'string' || from === to) continue;
    const a = parseVersionedId(from);
    const b = parseVersionedId(to);
    if (!a || !b || a.stem !== b.stem) {
      violations.push({ kind: 'bad-version-move', file, id: to, detail: `$id changed from ${from} to ${to}: only a version bump of the same id path is allowed` });
    } else if (b.version <= a.version) {
      violations.push({ kind: 'bad-version-move', file, id: to, detail: `$id version went from v${a.version} to v${b.version}: versions must increase` });
    }
  }

  return violations.sort((x, y) => x.file.localeCompare(y.file) || x.kind.localeCompare(y.kind));
}

/** @param {Violation} v */
export function formatViolation(v) {
  return `${v.file}  ${v.id}\n    ${v.kind}: ${v.detail}`;
}

/* --------------------------------------------------------------------------- git and working tree */

/** @param {string[]} args */
function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

/** @param {string} ref */
export function refExists(ref) {
  try {
    git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return true;
  } catch {
    return false;
  }
}

/** @param {string} text @param {string} where */
function parseJson(text, where) {
  try {
    return JSON.parse(text.replace(/\r\n/g, '\n'));
  } catch (err) {
    throw new Error(`${where}: invalid JSON (${/** @type {Error} */ (err).message})`);
  }
}

/** Authored contracts at a git ref: path -> schema. @param {string} ref */
export function readBase(ref) {
  /** @type {Record<string, any>} */
  const out = {};
  const files = git(['ls-tree', '-r', '--name-only', ref, '--', 'contracts']).split('\n').map((s) => s.trim()).filter(isGated);
  for (const file of files) out[file] = parseJson(git(['show', `${ref}:${file}`]), `${ref}:${file}`);
  return out;
}

/** Authored contracts in the working tree: path -> schema. */
export function readHead() {
  /** @type {Record<string, any>} */
  const out = {};
  /** @param {string} dir */
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      const rel = path.relative(ROOT, file).split(path.sep).join('/');
      if (entry.isDirectory()) walk(file);
      else if (isGated(rel)) out[rel] = parseJson(fs.readFileSync(file, 'utf8'), rel);
    }
  };
  walk(path.join(ROOT, 'contracts'));
  return out;
}

/**
 * Run the gate against a base ref.
 * @param {{base?: string}} [opts]
 * @returns {{status: 'skipped', base: string, reason: string} | {status: 'ok' | 'violations', base: string, violations: Violation[], compared: number}}
 */
export function runGate(opts = {}) {
  const base = opts.base || process.env.CONTRACTS_BASE_REF || 'origin/main';
  let available = false;
  try {
    git(['--version']);
    available = refExists(base);
  } catch {
    available = false;
  }
  if (!available) return { status: 'skipped', base, reason: `base ref "${base}" is not available (no git, or the ref was not fetched)` };
  const baseMap = readBase(base);
  const headMap = readHead();
  const violations = compareSchemaSets(baseMap, headMap);
  return { status: violations.length ? 'violations' : 'ok', base, violations, compared: Object.keys(headMap).length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const baseArg = args.includes('--base') ? args[args.indexOf('--base') + 1] : undefined;
  const requireBase = args.includes('--require-base');
  const result = runGate({ base: baseArg });
  if (result.status === 'skipped') {
    console.log(`Schema version gate skipped: ${result.reason}.`);
    process.exit(requireBase ? 1 : 0);
  }
  if (result.status === 'ok') {
    console.log(`Schema version gate: ${result.compared} authored contracts checked against ${result.base}; every change is a new version.`);
    process.exit(0);
  }
  console.error(`Schema version gate: ${result.violations.length} contract change(s) against ${result.base} need a new version:\n`);
  for (const v of result.violations) console.error(`  ${formatViolation(v)}`);
  console.error('\nAuthored contracts are immutable per $id. Bump .../vN.json in the $id (and update every reference to it).');
  process.exit(1);
}
