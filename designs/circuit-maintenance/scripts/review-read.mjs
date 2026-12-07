// @ts-check
/**
 * Reads the estate's ontology as the review of 2026-12-05 read it, into a kept-read folder outside the repository: the capability catalogue
 * (GET /sfx/v1/circuits) and the full declarations of the sample the checks name (GET /sfx/v1/circuits/{id}/details, data/review/checks.json sample),
 * one request in flight so the API host stays usable. It goes through the website's own client (src/sfx-api: readCircuits, readCircuitDetails) with the
 * session the installed SideFX CLI keeps (`sfx login`, scripts/records/cli-session.mjs): GET reads only, nothing admitted, run or changed, and the bearer
 * is never printed, logged or written. What it keeps is the answers as they came, with a log of every read (status, bytes, time, the answer's SHA-256).
 *
 *   node designs/circuit-maintenance/scripts/review-read.mjs --into <dir> [--all]
 *     --into <dir>   where the kept read goes (outside the repository: a declaration is never copied into it, CE rules)
 *     --all          every declaration in the catalogue, not the sample (occupies the API host for 45 to 90 minutes)
 *
 * Then lay the design's documents out from it: node designs/circuit-maintenance/scripts/review.mjs --read <dir>
 *
 * The estate topology (estate-topology-result.v1: what the review's finding about relationships rests on) has no operation in the website's client,
 * and none is invented for it (AGENTS.md rule 2); the lay-out reads a kept topology.json beside the catalogue when there is one.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createLogger } from '../../../src/lib/logger.js';
import { sfxApiPolicy } from '../../../src/policy/sfx-api.js';
import { createSfxApiClient } from '../../../src/sfx-api/client.js';
import { openCliSession } from '../../../scripts/records/cli-session.mjs';
import { DESIGN } from './serve.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--into');
if (at < 0 || !args[at + 1]) { console.error('Usage: review-read.mjs --into <dir> [--all]'); process.exit(2); }
const into = path.resolve(args[at + 1]);
if (into.startsWith(path.resolve(DESIGN, '..', '..'))) { console.error('The kept read goes outside the repository: the design keeps only what it lays out from it.'); process.exit(2); }
fs.mkdirSync(path.join(into, 'details'), { recursive: true });

const checks = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/review/checks.json'), 'utf8'));
const session = await openCliSession();
if ('why' in session) { console.error(session.why); process.exit(2); }

/** Reads only: any other method is refused before it is sent. @type {typeof globalThis.fetch} */
const reading = async (input, init) => {
  const method = String(init?.method ?? 'GET').toUpperCase();
  if (method !== 'GET') throw new Error(`capture sends GET reads only; a ${method} was refused before it was sent.`);
  return fetch(input, init);
};
const client = createSfxApiClient({ origin: session.endpoint, policy: sfxApiPolicy, logger: createLogger({ level: 'silent' }), fetch: reading });
const sha = (/** @type {string} */ s) => crypto.createHash('sha256').update(s).digest('hex');
/** @type {any[]} */
const log = [];

console.log(`Reading the estate's ontology from ${new URL(session.endpoint).host}: GET reads only, through the installed CLI's session.`);
const started = Date.now();
const cat = await client.call('readCircuits', { answer: 'circuits', token: session.token });
if (cat.kind !== 'answer') { console.error(`The catalogue was not read (${cat.kind}${'status' in cat ? ` ${cat.status}` : ''}).`); process.exit(1); }
const catalogue = /** @type {any[]} */ (Array.isArray(cat.body) ? cat.body : /** @type {any} */ (cat.body).circuits ?? []);
const catalogueText = JSON.stringify(catalogue);
fs.writeFileSync(path.join(into, 'circuits.json'), catalogueText);
log.push({ route: 'GET /sfx/v1/circuits', status: 200, bytes: catalogueText.length, ms: Date.now() - started, sha256: sha(catalogueText), entries: catalogue.length });
console.log(`Catalogue: ${catalogue.length} entries.`);

// The sample: the ids the checks name first, then every stride-th id in order, as the review read it.
const ids = catalogue.map((e) => e.capabilityId).sort();
const has = new Set(ids);
const S = checks.sample;
const pick = args.includes('--all') ? ids : [...new Set([...S.include.filter((/** @type {string} */ i) => has.has(i)), ...ids.filter((_, i) => i % S.stride === S.offset)])];
for (const id of pick) {
  const t0 = Date.now();
  const out = await client.call('readCircuitDetails', { answer: 'details', token: session.token, params: { capabilityId: id } });
  const entry = { route: `GET /sfx/v1/circuits/${id}/details`, id, status: out.kind === 'answer' ? 200 : 'status' in out ? out.status : out.kind, ms: Date.now() - t0 };
  if (out.kind === 'answer') {
    const text = JSON.stringify(out.body);
    fs.writeFileSync(path.join(into, 'details', `${id}.json`), text);
    Object.assign(entry, { bytes: text.length, sha256: sha(text) });
  } else if ('body' in out && out.body && typeof out.body === 'object') {
    const code = /** @type {any} */ (out.body).error?.code;
    if (code) Object.assign(entry, { code });
  }
  log.push(entry);
  console.log(`  ${String(entry.status).padEnd(4)} ${id}`);
}
fs.writeFileSync(path.join(into, 'sample-log.json'), JSON.stringify({ readAt: new Date(started).toISOString(), host: new URL(session.endpoint).host, reads: log }, null, 1));
console.log(`Kept in ${into}: ${pick.length} declarations tried, ${log.filter((l) => l.status === 200).length - 1} read, in ${Math.round((Date.now() - started) / 1000)} s.`);
