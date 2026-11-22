// @ts-check
/**
 * The estate's providers, read where they live, against the layer's emblems: for each provider the estate keeps (model.provider), whether an emblem
 * (a recipe in the emblems set, data/layer.json photocraft sets) names it at the digest of its current definition. An emblem names its provider by
 * identity and digest only (its recipe's subject); nothing read here is kept, so a definition that changes shows here as a stale emblem.
 *
 *   node designs/infographic-layer/scripts/providers.mjs                 every provider: drawn, stale (drawn from another definition) or none, and
 *                                                                        each emblem whose provider the estate no longer keeps
 *   node designs/infographic-layer/scripts/providers.mjs --context [<id> ...]   also what each is, as an emblem is authored from it: its name, effect,
 *                                                                        role, the dependency and operation it binds, its runtime, the capabilities
 *                                                                        it implements and the visuals the estate's media store requires of it
 *
 * One read-only SELECT (data/layer.json photocraft providers), signed in as your Azure CLI sign-in (`az login`) to the estate database .env.proof
 * names, as the local proof does; no secret is read, printed or written. About 0.7 MB comes back for some 200 providers. Exit code: 0 when every
 * provider has an emblem drawn from its current definition, 1 when one does not, 2 when the estate cannot be read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseDotEnv } from '../../../src/lib/dotenv.js';
import { executeBatch } from '../../../src/lib/tds.js';
import { azureCliTokenSource } from '../../../src/store/azure-auth.js';
import { estateDatabasePolicy as db } from '../../../src/policy/estate-database.js';
import { ROOT, loadLayer } from './layer.mjs';

const args = process.argv.slice(2), context = args.includes('--context'), only = new Set(args.filter((a) => !a.startsWith('--')));
const L = loadLayer(), pc = L.layer.photocraft;
const set = pc.sets.find((/** @type {any} */ s) => s.gallery) ?? pc.sets[pc.sets.length - 1];
const emblems = Object.entries(L.recipes).filter(([id, r]) => L.recipeSet[id] === set && r.subject).map(([id, r]) => ({ id, ...r.subject }));

let rows;
try {
  const proof = parseDotEnv(fs.readFileSync(path.join(ROOT, '.env.proof'), 'utf8'));
  const { token } = await azureCliTokenSource({ resource: db.resource })();
  const answer = await executeBatch({
    host: proof.ESTATE_DATABASE_SERVER, port: db.port, database: proof.ESTATE_DATABASE_NAME, auth: { kind: 'token', token }, sql: pc.providers.statement,
    appName: db.appName, connectTimeoutMs: db.connectTimeoutSeconds * 1000, requestTimeoutMs: db.requestTimeoutSeconds * 1000, maxAnswerBytes: db.maxAnswerBytes,
  });
  if (answer.errors.length) throw new Error(answer.errors.map((e) => e.message).join('; '));
  const [set0] = answer.resultSets;
  rows = set0.rows.map((r) => /** @type {Record<string, any>} */ (Object.fromEntries(set0.columns.map((c, i) => [c, r[i]]))));
} catch (e) {
  console.error(`The estate could not be read: ${/** @type {Error} */ (e).message}`);
  process.exit(2);
}

/** What a provider is, in one line, from its definition: the facts an emblem is drawn from. @param {Record<string, any>} row */
function about(row) {
  /** @type {any} */
  let s = {};
  try { s = JSON.parse(row.definition ?? '{}').semantics ?? {}; } catch { return 'its definition is not JSON'; }
  // Definitions differ by declaration profile: a list here may be absent, or kept as something else.
  const list = (/** @type {any} */ v) => (Array.isArray(v) ? v : []);
  const pp = list(s.providerProfiles)[0];
  const operations = list(s.operations).map((/** @type {any} */ o) => [o?.method, o?.operationId].filter(Boolean).join(' ')).filter(Boolean);
  const targets = [...new Set(list(s.capabilities).map((/** @type {any} */ c) => c?.projectionTarget).filter(Boolean))];
  return [
    s.name && `"${s.name}"`,
    s.effectClassification && `effect ${s.effectClassification}`,
    s.providerRole && `role ${s.providerRole}`,
    s.catalogType && `catalog ${s.catalogType}`,
    s.transport?.host && `over ${s.transport.protocol ?? ''} ${s.transport.host}`.replace('  ', ' '),
    s.runtimeFamily && `runtime ${s.runtimeFamily}`,
    s.module && `module ${s.module}#${s.export}`,
    s.dependency && `binds ${s.dependency.id}/${s.dependency.operationId}`,
    pp && `${pp.language} ${pp.providerModule}`,
    operations.length && `operations ${operations.join(', ')}`,
    targets.length && `targets ${targets.join(', ')}`,
    row.implements && `implements ${row.implements}`,
    row.visuals && `visuals ${row.visuals}`,
  ].filter(Boolean).join(' | ');
}

const kept = new Map(rows.map((r) => [r.id, r]));
const counts = { drawn: 0, stale: 0, none: 0, gone: 0 };
for (const row of rows) {
  if (only.size && !only.has(row.id)) continue;
  const e = emblems.find((x) => x.id === row.id);
  const status = !e ? 'none' : e.digest === row.digest ? 'drawn' : 'stale';
  counts[status] += 1;
  console.log(`${status.padEnd(5)}  ${row.id}  ${row.digest ?? 'no selected definition'}${e ? `  emblem ${e.id}` : ''}`);
  if (context) console.log(`       ${about(row)}`);
}
for (const e of emblems) if (!kept.has(e.id) && (!only.size || only.has(e.id))) { counts.gone += 1; console.log(`gone   ${e.id}  the estate keeps no such provider`); }
console.log(`${rows.length} providers in the estate: ${counts.drawn} drawn from their current definition, ${counts.stale} stale, ${counts.none} without an emblem; ${counts.gone} emblems of providers it no longer keeps`);
process.exit(counts.stale || counts.none || counts.gone ? 1 : 0);
