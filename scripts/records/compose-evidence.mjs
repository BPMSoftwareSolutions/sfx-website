#!/usr/bin/env node
// @ts-check
/**
 * The Capability Composer's first evidence (docs/capability-composer-plan.md section 9.2, EV1 to EV6), read from the
 * declared SideFX API and run from a terminal, never by a browser:
 *
 *   node scripts/records/compose-evidence.mjs --cli-session
 *
 * It uses the user session the installed SideFX CLI holds (`sfx-api login`: the established credential custody path,
 * docs/records/README.md), opened in this process only through scripts/records/cli-session.mjs, against that session's
 * endpoint; the bearer is never printed, logged or written. Sign-in and sign-out are never called, so the CLI stays
 * signed in. It sends GET reads only, through the website's own client (src/sfx-api/client.js and estate.js, with the
 * website's policy and contracts); its fetch refuses any other method, and it never imports the run admission. What it
 * reads, bounded by the constants below:
 *
 *   the catalog (GET /circuits), every row                     EV4 (what a row carries), EV1 and EV5 (searched)
 *   the details and scenario reads of the named capabilities
 *     and of a sample across the namespaces                    EV2 (sets, contract roles), EV3 (navigation kinds)
 *   ?detailId=contract:<pk> for OV3's input contracts and for
 *     one other capability's contract                          EV3 (what a contract detail holds), EV6 (OV3's input)
 *   the installed CLI's help (sfx-api --help, help, capability --help)   EV5
 *
 * and writes a dated record to docs/records/compose-evidence-<date>[-n].json (docs/records/README.md), validated against
 * its contract (contracts/records/compose-evidence.schema.json, compiled into scripts/records/generated/records.js)
 * before it is written; one that violates it is not written, and is printed with the rules it broke. The record holds
 * counts, member, set, column and kind names, codes, string kinds and length ranges, published capability and contract
 * ids with their digests, declared contracts' structure and every answer's contract verdict: never a token, an
 * objective or a declaration's words (a name, a promise or a user story is matched and measured here, never kept).
 * Exit code: 0 when the record is written, 1 when the record violates its contract or the run failed, 2 on usage errors
 * or when the CLI session cannot be opened.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../../src/config.js';
import { createLogger } from '../../src/lib/logger.js';
import { describeErrors } from '../../src/lib/validate.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { workbenchPolicy } from '../../src/policy/workbench.js';
import { schemas as apiSchemas, validators } from '../../src/generated/sfx-api.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createEstate } from '../../src/sfx-api/estate.js';
import { schemas as recordSchemas, validators as recordValidators } from './generated/records.js';
import { launchedModule, openCliSession } from './cli-session.mjs';

/** OV3, the objective entry (policy/workbench ov3): EV6 reads its input contracts. */
const OV3 = workbenchPolicy.ov3.capability;
/** The capabilities read by name when the catalog lists them: the financial chain the source names, the page capability and OV3. */
const NAMED = [
  'read-yahoo-financial-statements',
  'fetch-financial-fundamentals',
  'normalize-financial-position',
  'analyze-financial-position',
  'score-financial-performance',
  'generate-executive-financial-report',
  'deliver-financial-report',
  'render-markdown-html-page',
  OV3,
];
/** How many more capabilities the details and scenario reads take, across the catalog's namespaces. */
const ACROSS = 25;
/** At most how many ?detailId=contract:<pk> reads: OV3's input contracts first (all but one), then one other capability's. */
const CONTRACT_DETAILS = 3;
/** At most how many EV1 matches the record keeps (their count is always whole). */
const MATCHES_KEPT = 400;
/** At most how many capability ids EV5 keeps per term. */
const IDS_PER_TERM = 20;
/** The installed CLI's help, asked as a person would: `sfx-api <args>`, its output read and nothing else. */
const HELP = [['--help'], ['help'], ['capability', '--help']];
/** How long one help invocation may take. */
const HELP_TIMEOUT_MS = 30000;
/** The catalog members EV1 and EV5 search (their words are matched here, never kept). */
const FIELDS = ['capabilityId', 'name', 'promise', 'userStory'];

/**
 * EV1's terms: what would declare an assembly, a binding, a composition or its validation, a candidate, a projection or
 * simulation, a fixture, a change proposal, wiring or a topology. Matched case-insensitively against words (snake_case
 * and camelCase split).
 * @type {[string, RegExp][]}
 */
const EV1_TERMS = [
  ['assembly', /assembl/i],
  ['binding', /\bbind(?:s|ing|ings)?\b/i],
  ['composition', /\bcompos/i],
  ['validation', /\bvalidat/i],
  ['candidate', /\bcandidate/i],
  ['projection', /\bproject(?:ion|ions|or)\b/i],
  ['simulation', /\bsimulat|\bdry[\s-]?run|\bwalk[\s-]?through/i],
  ['fixture', /\bfixture/i],
  ['proposal', /\bpropos/i],
  ['wiring', /\bwir(?:e|es|ed|ing)\b/i],
  ['topology', /\btopolog/i],
];
/** EV5's terms: the source's altitude names and "assembly". @type {[string, RegExp][]} */
const EV5_TERMS = [
  ['circuit-domain', /circuit[\s-]*domains?/i],
  ['circuit-assembly', /circuit[\s-]*assembl/i],
  ['capability-circuit', /capability[\s-]*circuits?/i],
  ['detailed-circuits', /detailed[\s-]*circuits?/i],
  ['assembly', /assembl/i],
  ['altitude', /altitude/i],
];

const CODE = /^[A-Z][A-Z0-9_]{0,79}$/;
const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const INSTANT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,9})?(?:Z|[+-][0-9]{2}:[0-9]{2})$/;
const SHA = /^sha256:[0-9a-f]{64}$/;
const HEX = /^[0-9a-f]{64}$/;
const IDENT = /^[a-z][a-z0-9]*(?:[.:/_-][a-z0-9]+)*$/;
/** What the record keeps as an id, a name, a vocabulary value and a digest (its contract's $defs). */
const ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
const NAME = /^[A-Za-z0-9_$@][A-Za-z0-9_$@.:/-]{0,99}$/;
const VOCAB = /^(?:[A-Z][A-Z0-9_]{0,79}|[a-z][a-z0-9]*(?:[.:/_-][a-z0-9]+)*)$/;
const DIGEST = /^(?:sha256:)?[0-9a-f]{64}$/;
/** A versioned id: how a contract id reads (render-markdown-html-page-request.v1). */
const VERSIONED = /^[a-z0-9][a-z0-9._-]*\.v[0-9]+$/;
/** A name that names a contract or a port, as a word (after words()). */
const CONTRACT_WORD = /(?:^|\s)contracts?(?:\s|$)/i;
const PORT_WORD = /(?:^|\s)ports?(?:\s|$)/i;
/** The website's own patterns: the ids a details or scenario read can name, and the navigation ids ?detailId= can open. */
const CAPABILITY_ID = new RegExp(sfxApiPolicy.pathParameters.capabilityId, 'u');
const DETAIL_ID = new RegExp(sfxApiPolicy.queryParameters.detailId, 'u');
const TYPE_NAMES = ['string', 'integer', 'number', 'boolean', 'null', 'object', 'array'];

/** How many names the record could not keep (not the API's name shape): printed, never recorded. */
let droppedNames = 0;

/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
/** @param {unknown} v @returns {Record<string, any>[]} */
const objectsIn = (v) => (Array.isArray(v) ? v.filter(isObject) : []);
/** Words as a search reads them: snake_case and camelCase split, so a term matches a name as it matches prose. @param {string} s */
const words = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_+/g, ' ');
/** @param {Record<string, number>} m @param {string} k @param {number} [n] */
const bump = (m, k, n = 1) => void (m[k] = (m[k] ?? 0) + n);
/** @param {Record<string, number>} m @param {string} k */
const bumpName = (m, k) => (NAME.test(k) ? bump(m, k) : void (droppedNames += 1));
/** The names the record may keep, distinct and sorted. @param {Iterable<string>} list */
function keepNames(list) {
  /** @type {string[]} */
  const out = [];
  for (const n of new Set(list)) {
    if (NAME.test(n)) out.push(n);
    else droppedNames += 1;
  }
  return out.sort().slice(0, 300);
}
/** @param {{min: number, max: number} | null} r @param {number} x */
const widen = (r, x) => (r ? { min: Math.min(r.min, x), max: Math.max(r.max, x) } : { min: x, max: x });
/** @param {string} a @param {string} b */
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** @param {unknown} v @returns {'string'|'integer'|'number'|'boolean'|'null'|'object'|'array'} */
function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  if (typeof v === 'string') return 'string';
  if (typeof v === 'boolean') return 'boolean';
  return 'object';
}

/** A string holding a JSON object or array, parsed; undefined for any other string. @param {string} v */
function jsonIn(v) {
  const t = v.trim();
  if (!((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']')))) return undefined;
  try {
    const j = JSON.parse(t);
    return j && typeof j === 'object' ? j : undefined;
  } catch {
    return undefined;
  }
}

/** A string's kind, never its words. @param {string} v */
export function stringKind(v) {
  const j = jsonIn(v);
  if (j !== undefined) return Array.isArray(j) ? 'json-array' : 'json-object';
  if (CODE.test(v)) return 'code';
  if (UUID.test(v)) return 'uuid';
  if (INSTANT.test(v)) return 'instant';
  if (SHA.test(v)) return 'sha256-digest';
  if (HEX.test(v)) return 'hex64';
  if (IDENT.test(v) && v.length <= 120) return 'identifier';
  return 'text';
}

/**
 * An id's form: a leading lower-case word kept (the id's own kind word), then <n> a number, <capability> the capability
 * read, <CODE> a code, <hex> a digest, <id> another identifier, <text> anything else.
 * @param {unknown} id @param {string} capabilityId
 */
export function idForm(id, capabilityId) {
  if (typeof id !== 'string' || !id) return '<none>';
  const parts = id.split(':');
  return parts
    .map((part, i) => {
      if (/^[0-9]+$/.test(part)) return '<n>';
      if (part === capabilityId) return '<capability>';
      if (i === 0 && parts.length > 1 && /^[a-z][a-z_-]{0,39}$/.test(part)) return part;
      if (CODE.test(part)) return '<CODE>';
      if (/^[0-9a-f]{16,}$/.test(part)) return '<hex>';
      if (IDENT.test(part) && part.length <= 120) return '<id>';
      return '<text>';
    })
    .join(':');
}

/** Counts of every term's matches in a text. @param {string} text @param {[string, RegExp][]} terms */
function termCounts(text, terms) {
  const w = words(text);
  return Object.fromEntries(terms.map(([term, re]) => [term, (w.match(new RegExp(re.source, 'gi')) ?? []).length]));
}

/**
 * EV4: every catalog row's members: presence, JSON types, string kinds and lengths, number ranges, booleans, distinct
 * counts, how many strings equal the row's capabilityId, the vocabulary of a member whose values are all codes or
 * identifiers (at most 8), and the member names of strings holding JSON objects.
 * @param {Record<string, any>[]} rows
 */
export function memberSummaries(rows) {
  /** @type {Map<string, any>} */
  const acc = new Map();
  for (const row of rows) {
    for (const [member, v] of Object.entries(row)) {
      if (!NAME.test(member)) {
        droppedNames += 1;
        continue;
      }
      let a = acc.get(member);
      if (!a) acc.set(member, (a = { rows: 0, types: {}, kinds: {}, length: null, range: null, booleans: null, distinct: new Set(), equals: 0, strings: 0, vocab: true, values: new Map(), json: {}, object: {} }));
      a.rows += 1;
      bump(a.types, typeOf(v));
      if (typeof v === 'string') {
        const kind = stringKind(v);
        a.strings += 1;
        bump(a.kinds, kind);
        a.length = widen(a.length, v.length);
        a.distinct.add(v);
        if (v === row.capabilityId) a.equals += 1;
        if ((kind === 'code' || kind === 'identifier') && (a.values.has(v) || a.values.size < 8)) a.values.set(v, (a.values.get(v) ?? 0) + 1);
        else a.vocab = false;
        if (kind === 'json-object') for (const k of Object.keys(/** @type {object} */ (jsonIn(v)))) bumpName(a.json, k);
      } else {
        a.vocab = false;
        if (typeof v === 'number') {
          a.range = widen(a.range, v);
          a.distinct.add(v);
        } else if (typeof v === 'boolean') {
          a.booleans ??= { true: 0, false: 0 };
          a.booleans[String(v)] += 1;
        } else if (isObject(v)) for (const k of Object.keys(v)) bumpName(a.object, k);
      }
    }
  }
  return [...acc.keys()].sort(byText).map((member) => {
    const a = acc.get(member);
    return {
      member,
      rows: a.rows,
      types: a.types,
      ...(a.strings ? { kinds: a.kinds, length: a.length, equalsCapabilityId: a.equals } : {}),
      ...(a.range ? { range: a.range } : {}),
      ...(a.booleans ? { booleans: a.booleans } : {}),
      ...(a.distinct.size ? { distinct: a.distinct.size } : {}),
      ...(a.vocab && a.values.size ? { values: Object.fromEntries([...a.values].sort(([x], [y]) => byText(x, y))) } : {}),
      ...(Object.keys(a.json).length ? { jsonMembers: a.json } : {}),
      ...(Object.keys(a.object).length ? { objectMembers: a.object } : {}),
    };
  });
}

/**
 * EV4 over the catalog read.
 * @param {{disposition: string}} catalog @param {Record<string, any>[]} rows
 */
export function catalogItem(catalog, rows) {
  const example = /** @type {{examples?: unknown[]}} */ (apiSchemas.circuits).examples?.[0];
  const documented = [...new Set(objectsIn(example).flatMap((r) => Object.keys(r)))];
  const members = memberSummaries(rows);
  const carried = new Set(members.map((m) => m.member));
  /** @type {Map<unknown, Set<unknown>>} */
  const namespacesById = new Map();
  for (const r of rows) {
    const set = namespacesById.get(r.capabilityId) ?? new Set();
    set.add(r.namespaceId);
    namespacesById.set(r.capabilityId, set);
  }
  /** @type {Record<string, number>} */
  const namespaces = {};
  for (const r of rows) if (typeof r.namespaceId === 'string' && ID.test(r.namespaceId)) bump(namespaces, r.namespaceId);
  return {
    disposition: catalog.disposition,
    rows: rows.length,
    sortedByCapabilityId: rows.every((r, i) => i === 0 || String(rows[i - 1].capabilityId) <= String(r.capabilityId)),
    idsInSeveralNamespaces: [...namespacesById.values()].filter((s) => s.size > 1).length,
    idsOutsidePolicy: rows.filter((r) => typeof r.capabilityId !== 'string' || !CAPABILITY_ID.test(r.capabilityId)).length,
    namespaces: Object.keys(namespaces).sort(byText).map((namespaceId) => ({ namespaceId, rows: namespaces[namespaceId] })),
    members,
    documented: keepNames(documented),
    notCarried: keepNames(documented.filter((m) => !carried.has(m))),
    undocumented: keepNames([...carried].filter((m) => !documented.includes(m))),
  };
}

/**
 * The sample across namespaces: at least one per namespace, the rest by each namespace's size, evenly spaced by id;
 * never a named capability, an id taken already or one the website's capabilityId pattern refuses.
 * @param {Record<string, any>[]} rows @param {Iterable<string>} exclude @param {number} [n]
 */
export function chooseAcross(rows, exclude, n = ACROSS) {
  const taken = new Set(exclude);
  /** @type {Map<string, Record<string, any>[]>} */
  const byNamespace = new Map();
  for (const r of rows) {
    if (typeof r.capabilityId !== 'string' || !CAPABILITY_ID.test(r.capabilityId) || taken.has(r.capabilityId)) continue;
    const ns = typeof r.namespaceId === 'string' ? r.namespaceId : '';
    const list = byNamespace.get(ns) ?? [];
    list.push(r);
    byNamespace.set(ns, list);
  }
  const namespaces = [...byNamespace.keys()].sort(byText);
  /** @type {Map<string, number>} */
  const quota = new Map(namespaces.map((ns) => [ns, 0]));
  let left = n;
  for (const ns of namespaces) {
    if (left === 0) break;
    quota.set(ns, 1);
    left -= 1;
  }
  while (left > 0) {
    let best = null;
    let score = 0;
    for (const ns of namespaces) {
      const q = /** @type {number} */ (quota.get(ns));
      const size = /** @type {Record<string, any>[]} */ (byNamespace.get(ns)).length;
      if (q < size && size / (q + 1) > score) {
        best = ns;
        score = size / (q + 1);
      }
    }
    if (best === null) break;
    quota.set(best, /** @type {number} */ (quota.get(best)) + 1);
    left -= 1;
  }
  /** @type {Record<string, any>[]} */
  const chosen = [];
  for (const ns of namespaces) {
    const list = /** @type {Record<string, any>[]} */ (byNamespace.get(ns)).slice().sort((a, b) => byText(a.capabilityId, b.capabilityId));
    const q = /** @type {number} */ (quota.get(ns));
    for (let i = 0; i < q; i += 1) {
      let k = Math.floor(((i + 0.5) * list.length) / q);
      while (k < list.length && taken.has(list[k].capabilityId)) k += 1;
      if (k >= list.length) continue;
      taken.add(list[k].capabilityId);
      chosen.push(list[k]);
    }
  }
  return chosen;
}

/**
 * Which rows' searched members match each term: per term its rows, members and ids; per row its terms and members.
 * @param {Record<string, any>[]} rows @param {[string, RegExp][]} terms
 */
export function searchCatalog(rows, terms) {
  /** @type {Map<string, {rows: number, fields: Record<string, number>, ids: string[]}>} */
  const byTerm = new Map(terms.map(([term]) => [term, { rows: 0, fields: {}, ids: [] }]));
  /** @type {{row: Record<string, any>, terms: string[], fields: string[]}[]} */
  const hits = [];
  for (const row of rows) {
    /** @type {Set<string>} */
    const rowTerms = new Set();
    /** @type {Set<string>} */
    const rowFields = new Set();
    for (const [term, re] of terms) {
      const t = /** @type {{rows: number, fields: Record<string, number>, ids: string[]}} */ (byTerm.get(term));
      let hit = false;
      for (const field of FIELDS) {
        const v = row[field];
        if (typeof v !== 'string' || !re.test(words(v))) continue;
        hit = true;
        rowFields.add(field);
        bump(t.fields, field);
      }
      if (!hit) continue;
      rowTerms.add(term);
      t.rows += 1;
      if (typeof row.capabilityId === 'string' && ID.test(row.capabilityId)) t.ids.push(row.capabilityId);
    }
    if (rowTerms.size) hits.push({ row, terms: [...rowTerms], fields: FIELDS.filter((f) => rowFields.has(f)) });
  }
  return { byTerm, hits };
}

/** A details read's contracts rows (an EMPTY row is no row). @param {any} details */
function contractRowsOf(details) {
  const body = details?.disposition === 'answer' && isObject(details.body) ? details.body : null;
  return objectsIn(body?.sets?.contracts)
    .filter((r) => r.row_state !== 'EMPTY')
    .map((r) => ({
      role: typeof r.contract_role === 'string' ? r.contract_role : null,
      contractId: typeof r.contract_id === 'string' ? r.contract_id : null,
      scenarioId: typeof r.scenario_id === 'string' ? r.scenario_id : null,
    }));
}

/** A scenario read's contract navigation items. @param {any} scenario */
function contractItemsOf(scenario) {
  const body = scenario?.disposition === 'answer' && isObject(scenario.body) ? scenario.body : null;
  return objectsIn(body?.navigation?.items).filter((i) => i.kind === 'contract' && typeof i.id === 'string');
}

/** @param {string | null} v */
const vocabOrNull = (v) => (typeof v === 'string' && v.length <= 120 && VOCAB.test(v) ? v : null);
/** @param {unknown} v */
const idOrNull = (v) => (typeof v === 'string' && ID.test(v) ? v : null);

/**
 * Per member or column whose every value is a code (at most 30 distinct): each code with its count.
 * @param {Map<string, {ok: boolean, counts: Record<string, number>}>} cols
 */
function codesOf(cols) {
  return Object.fromEntries(
    [...cols]
      .filter(([name, c]) => c.ok && Object.keys(c.counts).length && NAME.test(name))
      .sort(([a], [b]) => byText(a, b))
      .map(([name, c]) => [name, c.counts])
  );
}

/**
 * Notes a value toward its column's codes: kept while every value is a code and there are at most 30.
 * @param {Map<string, {ok: boolean, counts: Record<string, number>}>} cols @param {string} name @param {unknown} v
 */
function noteCode(cols, name, v) {
  let c = cols.get(name);
  if (!c) cols.set(name, (c = { ok: true, counts: {} }));
  if (v === null || v === undefined) return;
  if (typeof v === 'string' && CODE.test(v) && (v in c.counts || Object.keys(c.counts).length < 30)) bump(c.counts, v);
  else c.ok = false;
}

/**
 * EV2 over the details reads.
 * @param {any[]} reads @param {Map<unknown, Record<string, any>>} catalogById
 */
export function detailsItem(reads, catalogById) {
  /** @type {Record<string, number>} */
  const dispositions = {};
  /** @type {Record<string, number>} */
  const statuses = {};
  /** @type {Record<string, number>} */
  const members = {};
  /** @type {{min: number, max: number} | null} */
  let setsPerAnswer = null;
  /** @type {Map<string, {capabilities: number, rows: number, columns: Set<string>, contractValued: Set<string>, codes: Map<string, {ok: boolean, counts: Record<string, number>}>}>} */
  const sets = new Map();
  /** @type {Map<string | null, {rows: number, capabilities: Set<string>, maxPerCapability: number, rootScenario: number, otherScenario: number, noScenario: number}>} */
  const roles = new Map();
  const several = { capabilities: 0, pairs: /** @type {Record<string, number>} */ ({}), examples: /** @type {string[]} */ ([]) };
  /** @type {Map<string, {capabilityId: string, role: string | null}[]>} */
  const producers = new Map();
  /** @type {Map<string, string[]>} */
  const consumers = new Map();
  const perCapability = [];
  for (const r of reads) {
    bump(dispositions, r.details.disposition);
    const body = r.details.disposition === 'answer' && isObject(r.details.body) ? r.details.body : null;
    if (!body) {
      perCapability.push({ capabilityId: r.capabilityId, disposition: r.details.disposition, status: null, contracts: [] });
      continue;
    }
    if (typeof body.status === 'string' && CODE.test(body.status)) bump(statuses, body.status);
    for (const k of Object.keys(body)) bumpName(members, k);
    const docSets = isObject(body.sets) ? body.sets : null;
    if (docSets) setsPerAnswer = widen(setsPerAnswer, Object.keys(docSets).length);
    const contracts = contractRowsOf(r.details);
    const known = new Set(contracts.map((c) => c.contractId).filter(Boolean));
    for (const [name, raw] of Object.entries(docSets ?? {})) {
      if (!NAME.test(name)) {
        droppedNames += 1;
        continue;
      }
      let s = sets.get(name);
      if (!s) sets.set(name, (s = { capabilities: 0, rows: 0, columns: new Set(), contractValued: new Set(), codes: new Map() }));
      const all = objectsIn(raw);
      const real = all.filter((x) => x.row_state !== 'EMPTY');
      if (real.length) s.capabilities += 1;
      s.rows += real.length;
      for (const row of all) for (const col of Object.keys(row)) s.columns.add(col);
      for (const row of real) {
        for (const [col, v] of Object.entries(row)) {
          if (typeof v === 'string' && (known.has(v) || VERSIONED.test(v))) s.contractValued.add(col);
          if (col !== 'row_state' && col !== 'result_set') noteCode(s.codes, col, v);
        }
      }
    }
    // The contract roles: per role its rows, and whether each row is the root scenario's.
    const rootId = catalogById.get(r.capabilityId)?.declaredRootScenarioId ?? null;
    /** @type {Map<string | null, number>} */
    const perRole = new Map();
    /** @type {Map<string, Set<string>>} */
    const rolesById = new Map();
    const listed = [];
    for (const c of contracts) {
      const role = vocabOrNull(c.role);
      let a = roles.get(role);
      if (!a) roles.set(role, (a = { rows: 0, capabilities: new Set(), maxPerCapability: 0, rootScenario: 0, otherScenario: 0, noScenario: 0 }));
      a.rows += 1;
      a.capabilities.add(r.capabilityId);
      perRole.set(role, (perRole.get(role) ?? 0) + 1);
      const scenario = c.scenarioId === null ? 'none' : rootId !== null && c.scenarioId === rootId ? 'root' : 'other';
      if (scenario === 'root') a.rootScenario += 1;
      else if (scenario === 'other') a.otherScenario += 1;
      else a.noScenario += 1;
      listed.push({ role, contractId: idOrNull(c.contractId), scenario });
      if (c.contractId) {
        const set = rolesById.get(c.contractId) ?? new Set();
        set.add(c.role && /^[A-Za-z0-9_-]+$/.test(c.role) ? c.role : 'OTHER');
        rolesById.set(c.contractId, set);
        if (c.role === 'INPUT') consumers.set(c.contractId, [...(consumers.get(c.contractId) ?? []), r.capabilityId]);
        else producers.set(c.contractId, [...(producers.get(c.contractId) ?? []), { capabilityId: r.capabilityId, role }]);
      }
    }
    for (const [role, count] of perRole) {
      const a = /** @type {{maxPerCapability: number}} */ (roles.get(role));
      a.maxPerCapability = Math.max(a.maxPerCapability, count);
    }
    let twice = false;
    for (const set of rolesById.values()) {
      if (set.size < 2) continue;
      twice = true;
      bump(several.pairs, [...set].sort(byText).join('+'));
    }
    if (twice) {
      several.capabilities += 1;
      if (several.examples.length < 10 && ID.test(r.capabilityId)) several.examples.push(r.capabilityId);
    }
    perCapability.push({ capabilityId: r.capabilityId, disposition: r.details.disposition, status: typeof body.status === 'string' && CODE.test(body.status) ? body.status : null, contracts: listed.slice(0, 60) });
  }
  // Bindings the declarations would type: a contract one capability lists under a role other than INPUT, another as INPUT.
  /** @type {{from: string, to: string, contractId: string, fromRole: string | null}[]} */
  const chains = [];
  const seen = new Set();
  for (const [contractId, from] of [...producers].sort(([a], [b]) => byText(a, b))) {
    for (const to of consumers.get(contractId) ?? []) {
      for (const p of from) {
        const key = `${p.capabilityId}>${to}>${contractId}`;
        if (p.capabilityId === to || seen.has(key) || !ID.test(contractId) || chains.length >= 100) continue;
        seen.add(key);
        chains.push({ from: p.capabilityId, to, contractId, fromRole: p.role });
      }
    }
  }
  return {
    reads: reads.length,
    dispositions,
    statuses,
    members,
    setsPerAnswer,
    sets: [...sets.keys()]
      .sort(byText)
      .slice(0, 100)
      .map((name) => {
        const s = /** @type {any} */ (sets.get(name));
        const columns = keepNames(s.columns);
        return {
          name,
          capabilities: s.capabilities,
          rows: s.rows,
          columns,
          contractColumns: columns.filter((c) => CONTRACT_WORD.test(words(c))),
          portColumns: columns.filter((c) => PORT_WORD.test(words(c))),
          contractValued: keepNames(s.contractValued),
          codes: codesOf(s.codes),
        };
      }),
    roles: [...roles]
      .sort(([a], [b]) => byText(a ?? '~', b ?? '~'))
      .slice(0, 30)
      .map(([role, a]) => ({ role, rows: a.rows, capabilities: a.capabilities.size, maxPerCapability: a.maxPerCapability, rootScenario: a.rootScenario, otherScenario: a.otherScenario, noScenario: a.noScenario })),
    sameContractSeveralRoles: several,
    chains,
    perCapability,
  };
}

/**
 * Per kind, what the elements of several answers carry: members, id forms, detailId-shaped ids, codes, label lengths
 * and digest kinds.
 * @param {{capabilityId: string, list: Record<string, any>[]}[]} lists
 */
export function kindSummaries(lists) {
  /** @type {Map<string | null, any>} */
  const by = new Map();
  for (const { capabilityId, list } of lists) {
    /** @type {Set<string | null>} */
    const seen = new Set();
    for (const el of list) {
      const kind = typeof el.kind === 'string' && ID.test(el.kind) ? el.kind : null;
      let a = by.get(kind);
      if (!a) by.set(kind, (a = { items: 0, capabilities: 0, members: {}, idForms: {}, detailIdShaped: 0, codes: new Map(), label: null, digestKinds: {} }));
      a.items += 1;
      if (!seen.has(kind)) {
        seen.add(kind);
        a.capabilities += 1;
      }
      for (const k of Object.keys(el)) bumpName(a.members, k);
      const form = idForm(el.id, capabilityId);
      if (form in a.idForms || Object.keys(a.idForms).length < 10) bump(a.idForms, form);
      if (typeof el.id === 'string' && DETAIL_ID.test(el.id)) a.detailIdShaped += 1;
      if (typeof el.label === 'string') a.label = widen(a.label, el.label.length);
      if (typeof el.definitionDigest === 'string') bump(a.digestKinds, stringKind(el.definitionDigest));
      for (const [k, v] of Object.entries(el)) if (k !== 'kind' && k !== 'id') noteCode(a.codes, k, v);
    }
  }
  return [...by.keys()]
    .sort((a, b) => byText(a ?? '~', b ?? '~'))
    .slice(0, 100)
    .map((kind) => {
      const a = by.get(kind);
      return { kind, items: a.items, capabilities: a.capabilities, members: a.members, idForms: a.idForms, detailIdShaped: a.detailIdShaped, codes: codesOf(a.codes), labelLength: a.label, digestKinds: a.digestKinds };
    });
}

/**
 * EV3 over the scenario reads (the contract details are added beside it).
 * @param {any[]} reads
 */
export function scenarioItem(reads) {
  /** @type {Record<string, number>} */
  const dispositions = {};
  /** @type {Record<string, number>} */
  const statuses = {};
  /** @type {Record<string, number>} */
  const members = {};
  /** @type {Record<string, number>} */
  const navigationMembers = {};
  let navigationItems = 0;
  /** @type {Record<string, {capabilityId: string, list: Record<string, any>[]}[]>} */
  const lists = { items: [], links: [], nodes: [], edges: [] };
  const perCapability = [];
  for (const r of reads) {
    bump(dispositions, r.scenario.disposition);
    const body = r.scenario.disposition === 'answer' && isObject(r.scenario.body) ? r.scenario.body : null;
    const nav = body && isObject(body.navigation) ? body.navigation : null;
    const items = objectsIn(nav?.items);
    if (body) {
      if (typeof body.status === 'string' && CODE.test(body.status)) bump(statuses, body.status);
      for (const k of Object.keys(body)) bumpName(members, k);
      if (nav) for (const k of Object.keys(nav)) bumpName(navigationMembers, k);
      navigationItems += items.length;
      lists.items.push({ capabilityId: r.capabilityId, list: items });
      lists.links.push({ capabilityId: r.capabilityId, list: objectsIn(nav?.links) });
      lists.nodes.push({ capabilityId: r.capabilityId, list: objectsIn(body.nodes) });
      lists.edges.push({ capabilityId: r.capabilityId, list: objectsIn(body.edges) });
    }
    /** @type {Record<string, number>} */
    const kinds = {};
    for (const i of items) if (typeof i.kind === 'string' && ID.test(i.kind)) bump(kinds, i.kind);
    perCapability.push({ capabilityId: r.capabilityId, disposition: r.scenario.disposition, status: r.scenarioStatus ?? null, scenarioStatus: body && typeof body.status === 'string' && CODE.test(body.status) ? body.status : null, items: items.length, kinds });
  }
  /** @param {{list: unknown[]}[]} l */
  const total = (l) => l.reduce((n, x) => n + x.list.length, 0);
  return {
    reads: reads.length,
    dispositions,
    statuses,
    members,
    navigation: { members: navigationMembers, items: navigationItems, kinds: kindSummaries(lists.items), links: { count: total(lists.links), kinds: kindSummaries(lists.links) } },
    nodes: { count: total(lists.nodes), kinds: kindSummaries(lists.nodes) },
    edges: { count: total(lists.edges), kinds: kindSummaries(lists.edges) },
    perCapability,
    /** @type {any[]} */
    contractDetails: [],
  };
}

/** A local $ref (#/...) resolved against the schema's root, once. @param {any} node @param {any} root */
function deref(node, root) {
  if (!isObject(node) || typeof node.$ref !== 'string' || !node.$ref.startsWith('#/')) return node;
  /** @type {any} */
  let at = root;
  for (const part of node.$ref.slice(2).split('/')) at = isObject(at) ? at[part.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined;
  return isObject(at) ? { ...at, ...Object.fromEntries(Object.entries(node).filter(([k]) => k !== '$ref')) } : node;
}

/** The types the nodes name, as one, several or none. @param {any[]} nodes */
function typesOf(nodes) {
  const t = [...new Set(nodes.flatMap((b) => (Array.isArray(b.type) ? b.type : typeof b.type === 'string' ? [b.type] : [])))].filter((x) => TYPE_NAMES.includes(x));
  return t.length === 0 ? null : t.length === 1 ? t[0] : t;
}

/** A node with its anyOf and oneOf branches, local refs resolved once. @param {any} node @param {any} root */
function branchesOf(node, root) {
  const n = deref(node, root);
  if (!isObject(n)) return { all: /** @type {any[]} */ ([]), variants: 0, ref: false };
  const raw = [...(Array.isArray(n.anyOf) ? n.anyOf : []), ...(Array.isArray(n.oneOf) ? n.oneOf : [])];
  const branches = raw.map((b) => deref(b, root)).filter(isObject);
  const ref = (isObject(node) && typeof node.$ref === 'string') || raw.some((b) => isObject(b) && typeof b.$ref === 'string');
  return { all: [n, ...branches], variants: branches.length, ref };
}

/** One property of a declared JSON Schema, as structure. @param {string} name @param {any} node @param {any} root */
function propertySummary(name, node, root) {
  const { all, variants, ref } = branchesOf(node, root);
  /** @param {string} k */
  const first = (k) => {
    for (const b of all) if (Number.isInteger(b[k]) && b[k] >= 0) return /** @type {number} */ (b[k]);
    return null;
  };
  const itemsNode = all.map((b) => b.items).find(isObject);
  const items = itemsNode ? branchesOf(itemsNode, root).all : null;
  const itemProps = items ? items.map((b) => b.properties).find(isObject) : undefined;
  const nested = all.map((b) => b.properties).find(isObject);
  const enumList = all.map((b) => b.enum).find(Array.isArray);
  const format = all.map((b) => b.format).find((f) => typeof f === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(f));
  return {
    name,
    type: typesOf(all),
    maxLength: first('maxLength'),
    minLength: first('minLength'),
    format: format ?? null,
    enum: enumList ? enumList.length : null,
    ref,
    variants,
    maxItems: first('maxItems'),
    items: items && items.length ? { type: typesOf(items), members: itemProps ? keepNames(Object.keys(itemProps)) : null, required: keepNames(items.flatMap((b) => (Array.isArray(b.required) ? b.required.filter((x) => typeof x === 'string') : []))) } : null,
    members: nested ? keepNames(Object.keys(nested)) : null,
  };
}

/**
 * A declared contract's JSON Schema as structure: its $id, type, top-level properties (types and bounds), required
 * names and whether it is closed. Never a description, a title or an example.
 * @param {Record<string, any>} schema
 */
export function schemaSummary(schema) {
  const props = isObject(schema.properties) ? schema.properties : {};
  return {
    id: typeof schema.$id === 'string' && /^[^\s\u0000-\u001f]{1,400}$/.test(schema.$id) ? schema.$id : null,
    type: typesOf([schema]),
    properties: Object.keys(props)
      .filter((n) => NAME.test(n) || void (droppedNames += 1))
      .slice(0, 200)
      .map((n) => propertySummary(n, props[n], schema)),
    required: keepNames(Array.isArray(schema.required) ? schema.required.filter((x) => typeof x === 'string') : []),
    additionalProperties: schema.additionalProperties === undefined ? null : typeof schema.additionalProperties === 'boolean' ? schema.additionalProperties : 'schema',
  };
}

/**
 * What a ?detailId=contract:<pk> answer holds: its members, its detail's members and kind, and its body (whether it is
 * a JSON Schema, and that schema's structure).
 * @param {{capabilityId: string, item: Record<string, any>, role: string | null, why: 'ov3-input'|'other', result: any, status: number | null}} d
 */
export function detailSummary(d) {
  const body = d.result.disposition === 'answer' && isObject(d.result.body) ? d.result.body : null;
  const detail = body && isObject(body.detail) ? body.detail : null;
  const raw = detail ? detail.body : undefined;
  const parsed = typeof raw === 'string' ? jsonIn(raw) : undefined;
  const inner = parsed !== undefined ? parsed : raw;
  const obj = isObject(inner) ? inner : null;
  const jsonSchema = Boolean(obj && ['$schema', 'type', 'properties', '$defs', 'anyOf', 'oneOf'].some((k) => k in obj));
  return {
    capabilityId: d.capabilityId,
    itemId: d.item.id,
    contractId: idOrNull(d.item.label),
    role: vocabOrNull(d.role),
    why: d.why,
    disposition: d.result.disposition,
    status: d.status,
    members: body ? keepNames(Object.keys(body)) : [],
    detail: detail
      ? {
          members: keepNames(Object.keys(detail)),
          kind: idOrNull(detail.kind),
          idEchoed: detail.id === d.item.id,
          body: {
            type: raw === undefined ? 'absent' : typeOf(raw),
            inString: parsed !== undefined,
            jsonSchema,
            dialect: obj && typeof obj.$schema === 'string' && /^https?:\/\/\S{1,290}$/.test(obj.$schema) ? obj.$schema : null,
            members: obj ? keepNames(Object.keys(obj)) : [],
          },
        }
      : null,
    schema: jsonSchema && obj ? schemaSummary(obj) : null,
  };
}

/** The API's vocabulary the answers read named: where EV1's and EV5's terms are looked for beside the catalog's words. */
function vocabularyPlaces(/** @type {any} */ ev4, /** @type {any} */ ev2, /** @type {any} */ ev3) {
  /** @param {any[]} kinds */
  const kindNames = (kinds) => kinds.map((k) => k.kind).filter(Boolean);
  /** @param {any[]} kinds */
  const memberNames = (kinds) => [...new Set(kinds.flatMap((k) => Object.keys(k.members)))];
  return [
    ...new Set([
      ...ev4.members.map((/** @type {any} */ m) => `catalog.member:${m.member}`),
      ...Object.keys(ev2.members).map((m) => `details.member:${m}`),
      ...ev2.sets.map((/** @type {any} */ s) => `details.set:${s.name}`),
      ...ev2.sets.flatMap((/** @type {any} */ s) => s.columns.map((/** @type {string} */ c) => `details.column:${s.name}.${c}`)),
      ...Object.keys(ev3.members).map((m) => `scenario.member:${m}`),
      ...kindNames(ev3.navigation.kinds).map((k) => `navigation.kind:${k}`),
      ...memberNames(ev3.navigation.kinds).map((m) => `navigation.member:${m}`),
      ...kindNames(ev3.navigation.links.kinds).map((k) => `link.kind:${k}`),
      ...kindNames(ev3.nodes.kinds).map((k) => `node.kind:${k}`),
      ...memberNames(ev3.nodes.kinds).map((m) => `node.member:${m}`),
      ...kindNames(ev3.edges.kinds).map((k) => `edge.kind:${k}`),
      ...memberNames(ev3.edges.kinds).map((m) => `edge.member:${m}`),
    ]),
  ];
}

/**
 * Per term, the vocabulary places it matches, each on its own name (a column's, not its set's).
 * @param {[string, RegExp][]} terms @param {string[]} places
 */
const vocabularyMatches = (terms, places) =>
  terms.map(([term, re]) => ({
    term,
    places: places
      .filter((p) => {
        const name = p.slice(p.indexOf(':') + 1);
        return re.test(words(p.startsWith('details.column:') ? name.slice(name.indexOf('.') + 1) : name));
      })
      .slice(0, 50),
  }));

/**
 * The record from what was read: pure, so the reads' summaries can be checked against the contract without the API.
 * @param {{origin: string, website: string | null, recordedAt: string, seconds: number, catalog: any, named: {capabilityId: string, listed: boolean | null}[], reads: any[], details: any[], cli: {build: string | null, invocations: any[], text: string}, answers: any[]}} o
 */
export function buildRecord(o) {
  const rows = o.catalog.disposition === 'answer' ? objectsIn(o.catalog.body) : [];
  /** @type {Map<unknown, Record<string, any>>} */
  const catalogById = new Map();
  for (const r of rows) if (!catalogById.has(r.capabilityId)) catalogById.set(r.capabilityId, r);
  const ev4 = catalogItem(o.catalog, rows);
  const ev2 = detailsItem(o.reads, catalogById);
  const ev3 = scenarioItem(o.reads);
  ev3.contractDetails = o.details.map(detailSummary);
  const places = vocabularyPlaces(ev4, ev2, ev3);

  const ev1Search = searchCatalog(rows, EV1_TERMS);
  const ev1 = {
    terms: EV1_TERMS.map(([term, re]) => ({ term, pattern: re.source })),
    fields: FIELDS,
    rows: rows.length,
    perTerm: Object.fromEntries([...ev1Search.byTerm].map(([term, t]) => [term, t.rows])),
    matched: ev1Search.hits.length,
    truncated: ev1Search.hits.length > MATCHES_KEPT,
    matches: ev1Search.hits
      .filter((h) => typeof h.row.capabilityId === 'string' && ID.test(h.row.capabilityId))
      .slice(0, MATCHES_KEPT)
      .map((h) => ({ capabilityId: h.row.capabilityId, namespaceId: idOrNull(h.row.namespaceId), definitionDigest: typeof h.row.definitionDigest === 'string' && DIGEST.test(h.row.definitionDigest) ? h.row.definitionDigest : null, terms: h.terms, fields: h.fields })),
    vocabulary: vocabularyMatches(EV1_TERMS, places),
  };

  const ev5Search = searchCatalog(rows, EV5_TERMS);
  const vocabulary5 = vocabularyMatches(EV5_TERMS, places);
  const cliText = words(o.cli.text);
  const ev5 = {
    terms: EV5_TERMS.map(([term, re]) => ({ term, pattern: re.source })),
    statedBy: EV5_TERMS.map(([term, re], i) => {
      const t = /** @type {{rows: number, fields: Record<string, number>, ids: string[]}} */ (ev5Search.byTerm.get(term));
      return { term, catalog: { rows: t.rows, fields: t.fields, capabilities: t.ids.slice(0, IDS_PER_TERM) }, vocabulary: vocabulary5[i].places, cli: (cliText.match(new RegExp(re.source, 'gi')) ?? []).length };
    }),
    cli: { build: o.cli.build, invocations: o.cli.invocations },
  };

  const ov3Read = o.reads.find((r) => r.capabilityId === OV3);
  const ov3Contracts = ov3Read ? contractRowsOf(ov3Read.details) : [];
  const ov3Items = ov3Read ? contractItemsOf(ov3Read.scenario) : [];
  const ev6 = {
    capabilityId: OV3,
    listed: o.named.find((n) => n.capabilityId === OV3)?.listed ?? null,
    details: ov3Read ? ov3Read.details.disposition : null,
    contracts: ov3Contracts.slice(0, 60).map((c) => ({ role: vocabOrNull(c.role), contractId: idOrNull(c.contractId) })),
    inputs: [...new Set(ov3Contracts.filter((c) => c.role === 'INPUT' && c.contractId && ID.test(c.contractId)).map((c) => /** @type {string} */ (c.contractId)))].slice(0, 4).map((contractId) => {
      const item = ov3Items.find((i) => i.label === contractId);
      if (!item) return { contractId, itemId: null, disposition: 'no-item', schema: null };
      const read = o.details.find((d) => d.capabilityId === OV3 && d.item.id === item.id);
      if (!read) return { contractId, itemId: idOrNull(item.id), disposition: 'not-read', schema: null };
      const s = detailSummary(read);
      return { contractId, itemId: idOrNull(item.id), disposition: s.disposition, schema: s.schema };
    }),
  };

  // Every answer's contract verdict, by contract.
  /** @type {Record<string, any>} */
  const verdicts = {};
  for (const a of o.answers) {
    if (!a.contract) continue;
    const c = (verdicts[a.contract] ??= { contract: `external/sfx-api/${a.contract}`, answers: 0, passed: 0, failed: 0, problems: [] });
    c.answers += 1;
    if (a.passed === true) c.passed += 1;
    if (a.passed === false) {
      c.failed += 1;
      for (const p of a.problems ?? []) if (!c.problems.includes(p) && c.problems.length < 20) c.problems.push(p);
    }
  }

  return {
    record: 'compose-evidence',
    format: 1,
    recordedAt: o.recordedAt,
    api: new URL(o.origin).host,
    website: o.website,
    signIn: { disposition: 'cli-session', exercised: false },
    signOut: { disposition: 'not-exercised', reason: 'the CLI session stays signed in' },
    bounds: { across: ACROSS, contractDetails: CONTRACT_DETAILS, matchesKept: MATCHES_KEPT, idsPerTerm: IDS_PER_TERM },
    sample: {
      named: o.named,
      read: o.reads.map((r) => ({ capabilityId: r.capabilityId, namespaceId: idOrNull(r.namespaceId), chosen: r.chosen })),
    },
    items: { ev1, ev2, ev3, ev4, ev5, ev6 },
    answers: o.answers,
    contracts: Object.values(verdicts),
    seconds: o.seconds,
  };
}

/** The commands a help text's usage lines name. @param {string} text */
export function usageOf(text) {
  /** @type {Set<string>} */
  const out = new Set();
  for (const m of text.matchAll(/(?:^|[\s:])sfx-api\s+([a-z][a-z|-]*(?:[ \t]+[a-z][a-z|-]*)?)/g)) {
    const usage = m[1].replace(/\s+/g, ' ');
    if (usage.length <= 100) out.add(usage);
  }
  return [...out].slice(0, 20);
}

/**
 * The installed CLI's help, asked as a person would (`sfx-api <args>` through the shell, the command on PATH): its exit
 * code, line count, the commands its usage names and the terms it states. Its text stays in this process.
 */
function cliHelp() {
  const found = launchedModule();
  const build = 'module' in found ? path.basename(path.dirname(found.module)) : null;
  /** @type {string[]} */
  const texts = [];
  const invocations = HELP.map((args) => {
    const run =
      process.platform === 'win32'
        ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', ['sfx-api', ...args].join(' ')], { encoding: 'utf8', timeout: HELP_TIMEOUT_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
        : spawnSync('sfx-api', args, { encoding: 'utf8', timeout: HELP_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'pipe'] });
    const text = `${run.stdout ?? ''}\n${run.stderr ?? ''}`;
    texts.push(text);
    return { args, exitCode: typeof run.status === 'number' ? run.status : null, lines: text.split(/\r?\n/).filter((l) => l.trim()).length, usage: usageOf(text), terms: termCounts(text, [...EV5_TERMS, ...EV1_TERMS]) };
  });
  return { build: build && /^[0-9a-f]{16,64}$/.test(build) ? build : null, invocations, text: texts.join('\n') };
}

/** Where the record goes: docs/records/compose-evidence-<date>[-n].json. @param {string} date */
function recordFile(date) {
  const dir = path.join(ROOT_DIR, 'docs', 'records');
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const file = path.join(dir, `compose-evidence-${date}${n > 1 ? `-${n}` : ''}.json`);
    if (!fs.existsSync(file)) return file;
  }
}

/** The website's commit, when git is there. */
function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

async function main() {
  if (!process.argv.includes('--cli-session')) {
    console.error('Usage: node scripts/records/compose-evidence.mjs --cli-session\n  It reads through the user session the installed SideFX CLI holds (run `sfx-api login` first). It reads only: nothing is admitted, run or changed.');
    return 2;
  }
  const session = await openCliSession();
  if ('why' in session) {
    console.error(session.why);
    return 2;
  }
  const origin = session.endpoint;
  const token = session.token;
  const started = Date.now();
  const recordedAt = new Date().toISOString();

  /** Every answer the client received, as the record keeps it. @type {{operation: string, status: number, ms: number, bytes: number, contract: string | null, passed?: boolean, problems?: string[]}[]} */
  const answers = [];
  let pending = /** @type {string | null} */ (null);
  /** The contract the next answer is read with. @param {string} c */
  const expect = (c) => void (pending = c);
  /** Reads only: any other method is refused before it is sent. @type {typeof globalThis.fetch} */
  const readingFetch = async (input, init) => {
    const method = String(init?.method ?? 'GET').toUpperCase();
    if (method !== 'GET') throw new Error(`compose-evidence sends GET reads only; a ${method} was refused before it was sent.`);
    const t0 = Date.now();
    const res = await fetch(input, init);
    const url = new URL(String(input));
    const operation = `GET ${url.pathname}${url.search ? ' ?' + [...url.searchParams.keys()].join('&') : ''}`;
    const text = await res.clone().text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    const contract = res.status >= 400 ? 'refusal' : pending;
    /** @type {{operation: string, status: number, ms: number, bytes: number, contract: string | null, passed?: boolean, problems?: string[]}} */
    const entry = { operation, status: res.status, ms: Date.now() - t0, bytes: Buffer.byteLength(text), contract };
    if (contract && body !== undefined) {
      const validate = /** @type {any} */ (validators)[contract];
      if (validate) {
        entry.passed = Boolean(validate(body));
        if (!entry.passed) entry.problems = describeErrors(validate.errors).slice(0, 10);
      }
    }
    answers.push(entry);
    return res;
  };
  /** The status the last answer since a mark ended with; null when nothing was sent. @param {number} mark */
  const statusSince = (mark) => (answers.length > mark ? /** @type {any} */ (answers.at(-1)).status : null);

  const logger = createLogger({ level: 'silent' });
  const client = createSfxApiClient({ origin, policy: sfxApiPolicy, logger, fetch: readingFetch });
  const estate = createEstate({ client });
  console.log(`Composer evidence (EV1 to EV6) against ${new URL(origin).host}: GET reads only, through the installed CLI's session. Nothing is admitted, run or changed.`);

  expect('circuits');
  const catalog = await estate.read('readCircuits', token);
  const rows = catalog.disposition === 'answer' ? objectsIn(catalog.body) : [];
  console.log(`Catalog: ${catalog.disposition}, ${rows.length} rows.`);
  /** @type {Map<unknown, Record<string, any>>} */
  const catalogById = new Map();
  for (const r of rows) if (!catalogById.has(r.capabilityId)) catalogById.set(r.capabilityId, r);
  const named = NAMED.map((capabilityId) => ({ capabilityId, listed: catalog.disposition === 'answer' ? catalogById.has(capabilityId) : null }));
  const targets = [
    ...named.filter((n) => n.listed !== false).map((n) => ({ capabilityId: n.capabilityId, namespaceId: catalogById.get(n.capabilityId)?.namespaceId ?? null, chosen: 'named' })),
    ...chooseAcross(rows, NAMED).map((r) => ({ capabilityId: r.capabilityId, namespaceId: r.namespaceId, chosen: 'across' })),
  ];
  let ended = catalog.disposition === 'ended';
  /** @type {any[]} */
  const reads = [];
  for (const t of targets) {
    if (ended) break;
    let mark = answers.length;
    expect('details');
    const details = await estate.readDetails({ capabilityId: t.capabilityId, token });
    const detailsStatus = statusSince(mark);
    mark = answers.length;
    expect('scenario');
    const scenario = details.disposition === 'ended' ? { disposition: 'ended' } : await estate.readScenario({ capabilityId: t.capabilityId, token });
    const scenarioStatus = statusSince(mark);
    reads.push({ ...t, details, detailsStatus, scenario, scenarioStatus });
    if (details.disposition === 'ended' || scenario.disposition === 'ended') ended = true;
  }
  console.log(`Details and scenario reads: ${reads.length} capabilities${ended ? ' (the session ended; the rest were not read)' : ''}.`);

  // The contract details: OV3's input contracts (all but one read), then one other capability's contract.
  /** @type {{capabilityId: string, item: Record<string, any>, role: string | null, why: 'ov3-input'|'other', result: any, status: number | null}[]} */
  const details = [];
  /** @param {string} capabilityId @param {Record<string, any>} item @param {string | null} role @param {'ov3-input'|'other'} why */
  const readDetail = async (capabilityId, item, role, why) => {
    const mark = answers.length;
    expect('scenario');
    const result = await estate.readScenario({ capabilityId, token, detailId: item.id });
    if (result.disposition === 'ended') ended = true;
    details.push({ capabilityId, item, role, why, result, status: statusSince(mark) });
  };
  const ov3Read = reads.find((r) => r.capabilityId === OV3);
  if (ov3Read) {
    const items = contractItemsOf(ov3Read.scenario);
    const inputs = [...new Set(contractRowsOf(ov3Read.details).filter((c) => c.role === 'INPUT' && c.contractId).map((c) => c.contractId))];
    for (const contractId of inputs) {
      const item = items.find((i) => i.label === contractId && DETAIL_ID.test(i.id));
      if (!item || ended || details.length >= CONTRACT_DETAILS - 1) continue;
      await readDetail(OV3, item, 'INPUT', 'ov3-input');
    }
  }
  for (const r of reads) {
    if (ended || details.length >= CONTRACT_DETAILS) break;
    if (r.capabilityId === OV3) continue;
    const items = contractItemsOf(r.scenario).filter((i) => DETAIL_ID.test(i.id));
    if (!items.length) continue;
    const contracts = contractRowsOf(r.details);
    const inputs = new Set(contracts.filter((c) => c.role === 'INPUT').map((c) => c.contractId));
    const item = items.find((i) => inputs.has(i.label)) ?? items[0];
    await readDetail(r.capabilityId, item, contracts.find((c) => c.contractId === item.label)?.role ?? null, 'other');
    break;
  }
  console.log(`Contract details: ${details.length}.`);

  const cli = cliHelp();
  console.log(`CLI help: ${cli.invocations.map((i) => `sfx-api ${i.args.join(' ')} exited ${i.exitCode}`).join('; ')}.`);

  const record = buildRecord({ origin, website: commit(), recordedAt, seconds: (Date.now() - started) / 1000, catalog, named, reads, details, cli, answers });
  if (droppedNames) console.warn(`${droppedNames} names were not the API's name shape and were left out of the record.`);
  const validateRecord = recordValidators['compose-evidence'];
  if (!validateRecord(record)) {
    console.error(`The record violates ${recordSchemas['compose-evidence'].$id}, so it is not written:\n  ${describeErrors(validateRecord.errors).slice(0, 25).join('\n  ')}`);
    console.error(`Its content, for you to keep (counts, names, codes and published ids only):\n${JSON.stringify(record)}`);
    return 1;
  }
  const file = recordFile(recordedAt.slice(0, 10));
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`Recorded: ${path.relative(ROOT_DIR, file)}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : 'failed');
      process.exit(1);
    }
  );
}
