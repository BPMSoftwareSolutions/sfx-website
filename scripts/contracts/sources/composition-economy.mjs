// @ts-check
/**
 * Read-only measurements for contracts/architecture/composition-economy (docs/composition-by-reference.md section 4).
 * No allowed member, bound or exemption lives here: the architecture contract states them, independently of the
 * contracts and files it governs, and judges what this module reads.
 *
 *   permittedEconomy  what the stored composition, its kept revision and the promotion request may carry, read from their
 *                     own contracts with every reference followed: their members and the candidate's, and every object
 *                     left open, every list and every string left unbounded, by path
 *   shippedEconomy    every committed composition case (test/fixtures/composition-promotion-cases), in bytes
 *   storedEconomy     one stored composition, kept revision or prepared promotion request, in bytes (the compose observation tests
 *                     measures each one it sees: test/helpers/workbench-compose.js)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BASE = 'https://www.sidefx.io/contracts/';

/** @param {string} dir @returns {string[]} */
const walkDir = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walkDir(path.join(dir, d.name)) : [path.join(dir, d.name)]));
/** Every contract of the repository by its $id. */
const byId = new Map(walkDir(path.join(ROOT, 'contracts'))
  .filter((f) => f.endsWith('.schema.json') && !/[\\/](generated|editor)[\\/]/.test(path.relative(ROOT, f)))
  .map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))
  .filter((s) => typeof s.$id === 'string')
  .map((s) => [s.$id, s]));

/** The contract a path under contracts/ names, at the version the repository declares. @param {string} name */
const contractNamed = (name) => [...byId.values()].find((s) => s.$id.startsWith(`${BASE}${name}/v`));

/** A JSON pointer's value. @param {any} doc @param {string} pointer */
const at = (doc, pointer) => pointer.split('/').slice(1).map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((v, k) => v?.[k], doc);

/** A reference resolved: the schema it names and the document it lies in. @param {string} ref @param {any} doc */
function resolve(ref, doc) {
  const [file, pointer = ''] = ref.split('#');
  const target = file ? byId.get(new URL(file, doc.$id).href) : doc;
  if (!target) throw new Error(`composition economy: unresolved reference ${ref} in ${doc.$id}`);
  return { schema: pointer ? at(target, pointer) : target, doc: target };
}

/**
 * A pattern whose every repetition is bounded and which is anchored at both ends (a character class's own characters,
 * and escaped ones, are literal).
 * @param {string} p
 */
const boundedPattern = (p) => {
  const bare = p.replace(/\\./g, 'x').replace(/\[[^\]]*\]/g, 'x');
  return bare.startsWith('^') && bare.endsWith('$') && !/[*+]/.test(bare) && !/\{\d+,\}/.test(bare);
};

/**
 * Every open object, unbounded list and unbounded string a schema permits, by path, every reference followed (once
 * per reference on a path, so a recursive definition ends).
 * @param {any} root the contract
 */
function openings(root) {
  /** @type {{openObjects: string[], unboundedLists: string[], unboundedStrings: string[]}} */
  const out = { openObjects: [], unboundedLists: [], unboundedStrings: [] };
  /**
   * @param {any} s @param {any} doc @param {string} where @param {Set<string>} seen
   * @param {boolean} [branch] an allOf member or a condition's branch: it narrows the object its parent closes and cannot
   *   widen it, so it is never judged an open object of its own (its members' lists and strings still are)
   */
  const visit = (s, doc, where, seen, branch = false) => {
    if (s === true || s === undefined) { if (s === true) out.openObjects.push(where); return; }
    if (s === false || typeof s !== 'object') return;
    /** The same level's schema with its reference's members under it (a $ref beside members applies both). */
    let level = s;
    let levelDoc = doc;
    const chain = new Set(seen);
    while (level.$ref) {
      const key = `${levelDoc.$id}|${level.$ref}`;
      if (chain.has(key)) return;
      chain.add(key);
      const r = resolve(level.$ref, levelDoc);
      const { $ref: _r, ...rest } = level;
      // Members written beside the reference narrow what it permits; its own members are read in its own document.
      visit(r.schema, r.doc, where, chain);
      if (!Object.keys(rest).some((k) => !['$comment', 'description', 'title', 'examples'].includes(k))) return;
      level = rest;
      levelDoc = doc;
    }
    const types = Array.isArray(level.type) ? level.type : level.type ? [level.type] : [];
    const objecty = !branch && (types.includes('object') || level.properties || level.additionalProperties !== undefined);
    // Closed: no member beyond those named, or a map whose every value is a schema and whose size is bounded.
    const closed = level.additionalProperties === false || level.unevaluatedProperties === false || (typeof level.additionalProperties === 'object' && level.maxProperties !== undefined);
    if (objecty && !closed && !s.$ref) out.openObjects.push(where);
    if ((types.includes('array') || level.items !== undefined) && level.maxItems === undefined && !(level.prefixItems && level.items === false)) out.unboundedLists.push(where);
    if (types.includes('string') && level.maxLength === undefined && level.const === undefined && level.enum === undefined && !(typeof level.pattern === 'string' && boundedPattern(level.pattern))) out.unboundedStrings.push(where);
    if (!types.length && level.const === undefined && level.enum === undefined && !level.$ref && !level.properties && !level.items && !level.anyOf && !level.oneOf && !level.allOf && !level.not && !level.if && Object.keys(level).every((k) => ['$comment', 'description', 'title', 'examples', 'default'].includes(k))) out.openObjects.push(where);
    for (const [k, v] of Object.entries(level.properties ?? {})) visit(v, levelDoc, `${where}/${k}`, chain, branch);
    if (level.additionalProperties && typeof level.additionalProperties === 'object') visit(level.additionalProperties, levelDoc, `${where}/*`, chain);
    for (const [k, v] of Object.entries(level.patternProperties ?? {})) visit(v, levelDoc, `${where}/~${k}`, chain);
    if (level.items && typeof level.items === 'object') visit(level.items, levelDoc, `${where}/[]`, chain);
    (level.prefixItems ?? []).forEach((/** @type {any} */ v, /** @type {number} */ i) => visit(v, levelDoc, `${where}/${i}`, chain));
    // An alternative (anyOf, oneOf) stands for the whole value; an allOf member only narrows it.
    for (const k of ['anyOf', 'oneOf', 'allOf']) (level[k] ?? []).forEach((/** @type {any} */ v, /** @type {number} */ i) => visit(v, levelDoc, `${where}/${k}${i}`, chain, k === 'allOf' || branch));
    for (const k of ['then', 'else']) if (level[k]) visit(level[k], levelDoc, `${where}/${k}`, chain, true);
  };
  visit(root, root, '', new Set());
  const unique = (/** @type {string[]} */ l) => [...new Set(l)].map((p) => p || '/');
  return { openObjects: unique(out.openObjects), unboundedLists: unique(out.unboundedLists), unboundedStrings: unique(out.unboundedStrings) };
}

/** The member names a schema's top level permits (its own and its reference's). @param {any} s @param {any} doc @returns {string[]} */
function membersOf(s, doc) {
  /** @type {string[]} */
  const names = Object.keys(s.properties ?? {});
  if (s.$ref) {
    const r = resolve(s.$ref, doc);
    names.push(...membersOf(r.schema, r.doc));
  }
  return [...new Set(names)];
}

/** A governed document's measurement. @param {string} document @param {string} name contract path under contracts/ */
function permittedOf(document, name) {
  const contract = contractNamed(name);
  if (!contract) throw new Error(`composition economy: no contract ${name}`);
  const candidate = contract.properties?.candidate;
  return {
    document,
    contract: contract.$id,
    members: membersOf(contract, contract),
    ...(candidate ? { candidate: membersOf(candidate, contract) } : {}),
    ...openings(contract),
  };
}

export const permittedEconomy = {
  scope: 'permitted',
  documents: [
    permittedOf('composition', 'workbench/composition'),
    permittedOf('composition-revision', 'workbench/composition-revision'),
    permittedOf('promotion-request', 'workbench/compose/promotion-request'),
  ],
};

const CASES = 'test/fixtures/composition-promotion-cases';
export const shippedEconomy = {
  scope: 'shipped',
  cases: fs.readdirSync(path.join(ROOT, CASES)).filter((n) => n.endsWith('.json')).sort().map((n) => ({ file: `${CASES}/${n}`, bytes: fs.statSync(path.join(ROOT, CASES, n)).size })),
};

/**
 * One stored composition, kept revision or prepared promotion request as the observation run saw it, in bytes (its JSON text).
 * @param {'composition'|'composition-revision'|'promotion-request'} document @param {unknown} value
 */
export const storedEconomy = (document, value) => ({ scope: 'exercised', stored: { document, bytes: Buffer.byteLength(JSON.stringify(value)) } });
