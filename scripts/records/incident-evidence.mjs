#!/usr/bin/env node
// @ts-check
/**
 * Incident operations' first evidence (docs/incident-operations-plan.md 9.2: FE1, FE2, FE7) and the GCP plan's P0.2(j),
 * read from the declared SideFX API and run from a terminal, never by a browser:
 *
 *   node scripts/records/incident-evidence.mjs --cli-session
 *
 * It uses the user session the installed SideFX CLI holds (`sfx-api login`: the established credential custody path,
 * docs/records/README.md), opened in this process only through scripts/records/cli-session.mjs, against that session's
 * endpoint; the bearer is never printed, logged or written. Sign-in and sign-out are never called. It sends GET reads only,
 * through the website's own client (src/sfx-api/client.js and estate.js, with the website's policy and contracts); its
 * fetch refuses any other method, and it never imports the run admission. What it reads, as its configuration names it
 * (scripts/records/incident-evidence.config.json, contract records/incident-evidence-config, validated first):
 *
 *   the catalog (GET /circuits), every row, searched for the configuration's terms     FE1
 *   the details and scenario reads of every capability the configuration names (the
 *     plan's named capabilities, each row's candidates, the nearest search matches,
 *     FE2's flight chain, P0.2(j)'s actions) that the catalog lists                   FE1, FE2, P0.2(j)
 *   ?detailId=contract:<pk> for every contract item those scenarios list               FE2, FE7's census, P0.2(j)
 *
 * and writes a dated record to docs/records/incident-evidence-<date>[-n].json (docs/records/README.md), validated against
 * its contract (contracts/records/incident-evidence.schema.json, compiled into scripts/records/generated/records.js)
 * before it is written; one that violates it is not written, and is printed with the rules it broke. The record keeps
 * published ids, codes, member names, digests and counts, and the configuration's judgments with whether each held
 * against the reads; a declaration's words (a name, a promise, a user story, a schema's descriptions) are matched here
 * and never kept. Exit code: 0 when the record is written, 1 when the record violates its contract or the run failed,
 * 2 on usage errors, an invalid configuration, or when the CLI session cannot be opened.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../../src/config.js';
import { createLogger } from '../../src/lib/logger.js';
import { describeErrors } from '../../src/lib/validate.js';
import { sfxApiPolicy } from '../../src/policy/sfx-api.js';
import { validators } from '../../src/generated/sfx-api.js';
import { createSfxApiClient } from '../../src/sfx-api/client.js';
import { createEstate } from '../../src/sfx-api/estate.js';
import { schemas as recordSchemas, validators as recordValidators } from './generated/records.js';
import { openCliSession } from './cli-session.mjs';

const CONFIG_FILE = path.join(ROOT_DIR, 'scripts', 'records', 'incident-evidence.config.json');
/** The catalog members the search reads (their words are matched here, never kept). */
const FIELDS = /** @type {const} */ (['capabilityId', 'name', 'promise', 'userStory']);
const CODE = /^[A-Z][A-Z0-9_]{0,79}$/;
const HEX = /^[0-9a-f]{64}$/;
const SHA = /^sha256:[0-9a-f]{64}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
const NAME = /^[A-Za-z0-9_$@][A-Za-z0-9_$@.:/-]{0,99}$/;
const KEYWORD = /^[$A-Za-z][A-Za-z0-9-]{0,39}$/;
const DIALECT = /^https?:\/\/[A-Za-z0-9./_#-]{1,190}$/;
const DETAIL_ID = new RegExp(sfxApiPolicy.queryParameters.detailId, 'u');
const TYPES = ['string', 'integer', 'number', 'boolean', 'null', 'object', 'array'];
/** Schema positions: keys whose values are maps of schemas, schemas, or arrays of schemas (JSON Schema 2020-12). */
const SCHEMA_MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']);
const SCHEMA_VALUES = new Set(['items', 'additionalItems', 'contains', 'not', 'if', 'then', 'else', 'additionalProperties', 'unevaluatedProperties', 'unevaluatedItems', 'propertyNames', 'contentSchema']);
const SCHEMA_ARRAYS = new Set(['allOf', 'anyOf', 'oneOf', 'prefixItems']);

/** @param {unknown} v @returns {v is Record<string, any>} */
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
/** @param {unknown} v @returns {Record<string, any>[]} */
const objectsIn = (v) => (Array.isArray(v) ? v.filter(isObject) : []);
/** Words as the search reads them: hyphens and underscores as spaces, camelCase split. @param {unknown} s */
export const words = (s) => String(s ?? '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
/** @param {unknown} v @param {RegExp} re */
const idOr = (v, re = ID) => (typeof v === 'string' && re.test(v) ? v : null);
/** @param {string} s */
const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

/**
 * FE1's search: every row's members matched against each term, case-insensitive.
 * @param {Record<string, any>[]} rows @param {{term: string, pattern: string}[]} terms @param {number} kept
 */
export function searchCatalog(rows, terms, kept) {
  const compiled = terms.map((t) => ({ ...t, re: new RegExp(t.pattern, 'iu') }));
  /** @type {Map<string, {capabilityId: string, definitionDigest: string | null, terms: string[], members: string[]}>} */
  const matches = new Map();
  const counts = compiled.map((t) => {
    let n = 0;
    for (const row of rows) {
      const members = FIELDS.filter((f) => t.re.test(words(row[f])));
      if (!members.length || !idOr(row.capabilityId)) continue;
      n += 1;
      const m = matches.get(row.capabilityId) ?? { capabilityId: row.capabilityId, definitionDigest: idOr(row.definitionDigest, SHA), terms: [], members: [] };
      m.terms.push(t.term);
      for (const f of members) if (!m.members.includes(f)) m.members.push(f);
      matches.set(row.capabilityId, m);
    }
    return { term: t.term, pattern: t.pattern, rows: n };
  });
  const all = [...matches.values()];
  return { members: [...FIELDS], rows: rows.length, terms: counts, matches: all.slice(0, kept), matchesKept: Math.min(all.length, kept), total: all.length };
}

/** A details read's contracts rows. @param {any} details */
function contractRowsOf(details) {
  const body = details?.disposition === 'answer' && isObject(details.body) ? details.body : null;
  return objectsIn(body?.sets?.contracts)
    .filter((r) => r.row_state !== 'EMPTY')
    .map((r) => ({
      scenarioId: idOr(r.scenario_id),
      role: idOr(r.contract_role, CODE),
      contractId: idOr(r.contract_id),
      versionPk: Number.isInteger(r.contract_version_pk) && r.contract_version_pk > 0 ? r.contract_version_pk : null,
      definitionDigest: idOr(r.definition_digest, HEX),
      schemaDigest: idOr(r.schema_digest, HEX),
    }));
}

/** Every outcome variant a details read's scenarios declare. @param {any} details */
function variantsOf(details) {
  const sets = details?.disposition === 'answer' ? details.body?.sets : null;
  const out = new Set();
  for (const s of objectsIn(sets?.scenarios)) for (const v of String(s.variants ?? '').split(',')) if (CODE.test(v.trim())) out.add(v.trim());
  for (const r of objectsIn(sets?.capability_intent)) if (r.field === 'variant' && typeof r.value === 'string' && CODE.test(r.value)) out.add(r.value);
  return [...out].sort().slice(0, 40);
}

/** A scenario read's contract navigation items. @param {any} scenario */
function contractItemsOf(scenario) {
  const body = scenario?.disposition === 'answer' && isObject(scenario.body) ? scenario.body : null;
  return objectsIn(body?.navigation?.items).filter((i) => i.kind === 'contract' && typeof i.id === 'string' && DETAIL_ID.test(i.id));
}

/** Every keyword a schema uses in schema positions. @param {unknown} node @param {Set<string>} out */
export function keywordsOf(node, out = new Set()) {
  if (!isObject(node)) return out;
  for (const [k, v] of Object.entries(node)) {
    if (KEYWORD.test(k)) out.add(k);
    if (SCHEMA_MAPS.has(k) && isObject(v)) for (const x of Object.values(v)) keywordsOf(x, out);
    else if (SCHEMA_VALUES.has(k)) keywordsOf(v, out);
    else if (SCHEMA_ARRAYS.has(k) && Array.isArray(v)) for (const x of v) keywordsOf(x, out);
  }
  return out;
}

/** A top-level member's types and its code values. @param {any} p */
function propertySummary(p) {
  const types = new Set();
  for (const t of [p?.type].flat()) if (TYPES.includes(t)) types.add(t);
  if (p && 'const' in p) types.add(p.const === null ? 'null' : Array.isArray(p.const) ? 'array' : typeof p.const === 'number' ? (Number.isInteger(p.const) ? 'integer' : 'number') : typeof p.const === 'object' ? 'object' : typeof p.const);
  const raw = Array.isArray(p?.enum) ? p.enum : p && 'const' in p ? [p.const] : [];
  const values = raw.every((v) => typeof v === 'string' && CODE.test(v)) ? raw.slice(0, 40) : [];
  return { types: [...types].filter((t) => TYPES.includes(t)), values };
}

/**
 * One contract detail read, as the record keeps it: the schema's structure and whether its digest is the declared one
 * (the SHA-256 of the schema serialized compactly, members in the answer's order).
 * @param {{capabilityId: string, item: any, result: any}} read @param {ReturnType<typeof contractRowsOf>} rows
 */
export function schemaRead(read, rows) {
  const detail = read.result?.disposition === 'answer' ? read.result.body?.detail : null;
  const body = isObject(detail?.body) ? detail.body : null;
  const pk = Number(String(read.item.id).split(':')[1]);
  const row = rows.find((r) => r.versionPk === pk) ?? rows.find((r) => r.contractId === read.item.label) ?? null;
  const props = isObject(body?.properties) ? body.properties : {};
  return {
    capabilityId: read.capabilityId,
    contractId: idOr(read.item.label) ?? idOr(row?.contractId) ?? 'unnamed',
    role: row?.role ?? null,
    itemId: `contract:${pk}`,
    disposition: read.result?.disposition ?? 'not-read',
    status: idOr(detail?.status, CODE),
    schemaDigest: row?.schemaDigest ?? null,
    digestMatches: body && row?.schemaDigest ? sha256(JSON.stringify(body)) === row.schemaDigest : null,
    dialect: idOr(body?.$schema, DIALECT),
    closed: body ? body.additionalProperties === false : null,
    required: (Array.isArray(body?.required) ? body.required : []).filter((n) => typeof n === 'string' && NAME.test(n)).slice(0, 100),
    properties: Object.entries(props).filter(([n]) => NAME.test(n)).slice(0, 200).map(([name, p]) => ({ name, ...propertySummary(p) })),
    keywords: body ? [...keywordsOf(body)].sort().slice(0, 80) : [],
    /** Not kept: the schema itself, for the checks of FE2 and the census. */
    _body: body,
  };
}

/**
 * Whether one FE2 basis holds against the reads.
 * @param {any} b @param {Map<string, any>} caps @param {any[]} schemas
 */
export function basisHeld(b, caps, schemas) {
  const cap = caps.get(b.capabilityId);
  if (!cap?.listed) return false;
  if (b.variant) return Boolean(cap.details?.variants.includes(b.variant));
  if (!b.contractId) return true;
  if (!cap.details?.contracts.some((/** @type {any} */ c) => c.contractId === b.contractId)) return false;
  if (!b.member) return true;
  const s = schemas.find((x) => x.capabilityId === b.capabilityId && x.contractId === b.contractId && x._body);
  if (!s) return false;
  const p = isObject(s._body.properties) ? s._body.properties[b.member] : undefined;
  if (b.absent) return p === undefined;
  if (p === undefined) return false;
  if (!b.value) return true;
  return (Array.isArray(p.enum) && p.enum.includes(b.value)) || p.const === b.value;
}

/**
 * The record, from what was read and the configuration's judgments.
 * @param {{config: any, configDigest: string, origin: string, website: string | null, recordedAt: string, seconds: number, catalog: any, rows: Record<string, any>[], search: ReturnType<typeof searchCatalog>, caps: Map<string, any>, schemas: any[], answers: any[]}} o
 */
export function buildRecord(o) {
  const { config, caps, schemas } = o;
  const digestOf = (/** @type {string} */ id) => caps.get(id)?.definitionDigest ?? null;
  const listed = (/** @type {string} */ id) => Boolean(caps.get(id)?.listed);

  const rows = config.rows.map((/** @type {any} */ r) => {
    const isListed = [r.proposed, ...r.alternatives].some(listed);
    /** @type {string[]} */
    const failures = [];
    if (isListed && r.resolution !== 'reuse') failures.push('PROPOSED_DECLARED');
    if (r.candidates.some((/** @type {string} */ c) => !listed(c)) && r.resolution !== 'new') failures.push('CANDIDATE_NOT_DECLARED');
    return { proposed: r.proposed, alternatives: r.alternatives, listed: isListed, resolution: r.resolution, candidates: r.candidates.map((/** @type {string} */ c) => ({ capabilityId: c, definitionDigest: digestOf(c) })), basis: r.basis, held: failures.length === 0, failures };
  });

  const reviewed = new Map(config.reviews.map((/** @type {any} */ r) => [r.capabilityId, r]));
  const reviews = o.search.matches.map((m) => {
    const r = reviewed.get(m.capabilityId);
    return r ? { capabilityId: m.capabilityId, disposition: r.disposition, basis: r.basis } : { capabilityId: m.capabilityId, disposition: 'UNREVIEWED', basis: null };
  });

  const answers2 = config.fe2.answers.map((/** @type {any} */ a) => {
    const basis = a.basis.map((/** @type {any} */ b) => ({
      capabilityId: b.capabilityId,
      contractId: b.contractId ?? null,
      member: b.member ?? null,
      value: b.value ?? null,
      variant: b.variant ?? null,
      absent: b.absent === true,
      definitionDigest: digestOf(b.capabilityId),
      held: basisHeld(b, caps, schemas),
    }));
    return { question: a.question, answer: a.answer, statement: a.statement, corrects: a.corrects, basis, held: basis.every((/** @type {any} */ b) => b.held) };
  });

  // FE7's census: every distinct declared schema read (by its declared digest, else its own), its dialect and keywords.
  const states = new Map(config.fe7.keywords.map((/** @type {any} */ k) => [k.keyword, k.state]));
  /** @type {Map<string, any>} */
  const distinct = new Map();
  for (const s of schemas) if (s._body) distinct.set(s.schemaDigest ?? sha256(JSON.stringify(s._body)), s);
  /** @type {Record<string, number>} */
  const dialects = {};
  /** @type {Record<string, number>} */
  const keywordCounts = {};
  for (const s of distinct.values()) {
    const d = s.dialect ?? 'null';
    dialects[d] = (dialects[d] ?? 0) + 1;
    for (const k of s.keywords) keywordCounts[k] = (keywordCounts[k] ?? 0) + 1;
  }

  const p02j = config.p02j.actions.map((/** @type {any} */ a) => {
    const cap = caps.get(a.capabilityId);
    const inputs = [...new Map((cap?.details?.contracts ?? []).filter((/** @type {any} */ c) => c.role === 'INPUT' && c.contractId).map((/** @type {any} */ c) => [c.contractId, c])).values()].map((/** @type {any} */ c) => {
      const s = schemas.find((x) => x.capabilityId === a.capabilityId && x.contractId === c.contractId);
      return { contractId: c.contractId, itemId: s?.itemId ?? null, disposition: s ? s.disposition : 'no-item', schemaDigest: c.schemaDigest, digestMatches: s ? s.digestMatches : null };
    });
    return { action: a.action, capabilityId: a.capabilityId, listed: Boolean(cap?.listed), definitionDigest: cap?.definitionDigest ?? null, inputs };
  });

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
    record: 'incident-evidence',
    format: 1,
    recordedAt: o.recordedAt,
    api: new URL(o.origin).host,
    website: o.website,
    signIn: 'cli-session',
    signOut: 'not-exercised',
    admittedRuns: 0,
    configDigest: `sha256:${o.configDigest}`,
    catalog: {
      route: 'GET /sfx/v1/circuits',
      disposition: o.catalog.disposition,
      rows: o.rows.length,
      digest: idOr(o.catalog.digest, SHA),
      namespaces: new Set(o.rows.map((r) => r.namespaceId)).size,
    },
    capabilities: [...caps.values()].map((c) => ({ capabilityId: c.capabilityId, why: c.why, listed: c.listed, namespaceId: c.namespaceId, definitionDigest: c.definitionDigest, details: c.details })),
    schemas: schemas.map(({ _body, ...s }) => s),
    fe1: { rows, search: { members: o.search.members, rows: o.search.rows, terms: o.search.terms, matches: o.search.matches, matchesKept: o.search.matchesKept }, reviews },
    fe2: { answers: answers2 },
    fe7: {
      sources: config.fe7,
      census: {
        schemas: distinct.size,
        dialects: Object.entries(dialects).map(([dialect, n]) => ({ dialect: dialect === 'null' ? null : dialect, schemas: n })),
        keywords: Object.entries(keywordCounts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([keyword, n]) => ({ keyword, schemas: n, state: states.get(keyword) ?? 'NOT_LISTED' })),
      },
    },
    p02j: { actions: p02j, byId: config.p02j.byId },
    answers: o.answers,
    contracts: Object.values(verdicts),
    seconds: Math.round(o.seconds * 10) / 10,
  };
}

/** Where the record goes: docs/records/incident-evidence-<date>[-n].json. @param {string} date */
function recordFile(date) {
  const dir = path.join(ROOT_DIR, 'docs', 'records');
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const file = path.join(dir, `incident-evidence-${date}${n > 1 ? `-${n}` : ''}.json`);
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
    console.error('Usage: node scripts/records/incident-evidence.mjs --cli-session\n  It reads through the user session the installed SideFX CLI holds (run `sfx-api login` first). It reads only: nothing is admitted, run or changed.');
    return 2;
  }
  const text = fs.readFileSync(CONFIG_FILE, 'utf8');
  const config = JSON.parse(text);
  const validateConfig = recordValidators['incident-evidence-config'];
  if (!validateConfig(config)) {
    console.error(`${path.relative(ROOT_DIR, CONFIG_FILE)} violates ${recordSchemas['incident-evidence-config'].$id}, so nothing is read:\n  ${describeErrors(validateConfig.errors).slice(0, 20).join('\n  ')}`);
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
  /** @param {string} c */
  const expect = (c) => void (pending = c);
  /** Reads only: any other method is refused before it is sent. @type {typeof globalThis.fetch} */
  const readingFetch = async (input, init) => {
    const method = String(init?.method ?? 'GET').toUpperCase();
    if (method !== 'GET') throw new Error(`incident-evidence sends GET reads only; a ${method} was refused before it was sent.`);
    const t0 = Date.now();
    const res = await fetch(input, init);
    const url = new URL(String(input));
    const operation = `GET ${url.pathname}${url.search ? ' ?' + [...url.searchParams.keys()].join('&') : ''}`;
    const body = await res.clone().text();
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = undefined;
    }
    const contract = res.status >= 400 ? 'refusal' : pending;
    /** @type {{operation: string, status: number, ms: number, bytes: number, contract: string | null, passed?: boolean, problems?: string[]}} */
    const entry = { operation, status: res.status, ms: Date.now() - t0, bytes: Buffer.byteLength(body), contract };
    if (contract && parsed !== undefined) {
      const validate = /** @type {any} */ (validators)[contract];
      if (validate) {
        entry.passed = Boolean(validate(parsed));
        if (!entry.passed) entry.problems = describeErrors(validate.errors).slice(0, 10);
      }
    }
    answers.push(entry);
    return res;
  };

  const client = createSfxApiClient({ origin, policy: sfxApiPolicy, logger: createLogger({ level: 'silent' }), fetch: readingFetch });
  const estate = createEstate({ client });
  console.log(`Incident operations evidence (FE1, FE2, FE7; P0.2(j)) against ${new URL(origin).host}: GET reads only, through the installed CLI's session. Nothing is admitted, run or changed.`);

  expect('circuits');
  const catalog = await estate.read('readCircuits', token);
  const rows = catalog.disposition === 'answer' ? objectsIn(catalog.body) : [];
  console.log(`Catalog: ${catalog.disposition}, ${rows.length} rows.`);
  /** @type {Map<unknown, Record<string, any>>} */
  const byId = new Map();
  for (const r of rows) if (!byId.has(r.capabilityId)) byId.set(r.capabilityId, r);
  const search = searchCatalog(rows, config.terms, config.matchesKept);
  console.log(`Search: ${search.total} entries match ${config.terms.length} terms.`);

  // What is read, and why.
  /** @type {Map<string, Set<string>>} */
  const why = new Map();
  const want = (/** @type {string} */ id, /** @type {string} */ reason) => why.set(id, (why.get(id) ?? new Set()).add(reason));
  for (const id of config.named) want(id, 'named');
  for (const r of config.rows) {
    for (const id of [r.proposed, ...r.alternatives]) want(id, 'proposed');
    for (const id of r.candidates) want(id, 'candidate');
  }
  for (const r of config.reviews) if (r.disposition === 'NEAREST') want(r.capabilityId, 'nearest');
  for (const id of config.fe2.capabilities) want(id, 'fe2');
  for (const a of config.p02j.actions) want(a.capabilityId, 'p02j');

  /** @type {Map<string, any>} */
  const caps = new Map();
  /** @type {any[]} */
  const schemas = [];
  let ended = catalog.disposition !== 'answer';
  for (const [capabilityId, reasons] of why) {
    const row = byId.get(capabilityId);
    const cap = { capabilityId, why: [...reasons], listed: Boolean(row), namespaceId: idOr(row?.namespaceId), definitionDigest: idOr(row?.definitionDigest, SHA), details: /** @type {any} */ (null) };
    caps.set(capabilityId, cap);
    if (!row || ended) continue;
    expect('details');
    const details = await estate.readDetails({ capabilityId, token });
    if (details.disposition === 'ended') ended = true;
    const contractRows = contractRowsOf(details);
    cap.details = {
      disposition: details.disposition,
      status: details.disposition === 'answer' ? idOr(/** @type {any} */ (details.body)?.status, CODE) : null,
      scenarios: details.disposition === 'answer' ? objectsIn(/** @type {any} */ (details.body)?.sets?.scenarios).filter((s) => s.row_state !== 'EMPTY').length : 0,
      variants: variantsOf(details),
      contracts: contractRows,
    };
    if (ended || details.disposition !== 'answer') continue;
    expect('scenario');
    const scenario = await estate.readScenario({ capabilityId, token });
    if (scenario.disposition === 'ended') ended = true;
    for (const item of contractItemsOf(scenario)) {
      if (ended) break;
      expect('scenario');
      const result = await estate.readScenario({ capabilityId, token, detailId: item.id });
      if (result.disposition === 'ended') ended = true;
      schemas.push(schemaRead({ capabilityId, item, result }, contractRows));
    }
    console.log(`  ${capabilityId}: details ${details.disposition}, ${schemas.filter((s) => s.capabilityId === capabilityId).length} contract schemas read.`);
  }
  if (ended) console.warn('The session ended before every read was made; what was not read is recorded as such.');

  const record = buildRecord({ config, configDigest: sha256(text), origin, website: commit(), recordedAt, seconds: (Date.now() - started) / 1000, catalog, rows, search, caps, schemas, answers });
  const validateRecord = recordValidators['incident-evidence'];
  if (!validateRecord(record)) {
    console.error(`The record violates ${recordSchemas['incident-evidence'].$id}, so it is not written:\n  ${describeErrors(validateRecord.errors).slice(0, 25).join('\n  ')}`);
    console.error(`Its content, for you to keep (published ids, codes, digests and the configuration's judgments only):\n${JSON.stringify(record)}`);
    return 1;
  }
  for (const r of record.fe1.rows) if (!r.held) console.warn(`FE1 ${r.proposed}: the resolution ${r.resolution} does not hold (${r.failures.join(', ')}).`);
  for (const a of record.fe2.answers) if (!a.held) console.warn(`FE2 ${a.question}: a basis the answer rests on is not in the read.`);
  const unreviewed = record.fe1.reviews.filter((r) => r.disposition === 'UNREVIEWED').length;
  if (unreviewed) console.warn(`${unreviewed} search matches have no review in the configuration.`);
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
