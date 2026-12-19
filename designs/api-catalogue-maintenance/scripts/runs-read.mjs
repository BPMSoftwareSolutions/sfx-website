// @ts-check
/**
 * Reads the publisher's runs from the staging API, as the owner signed in: every run of publish-host-capabilities the run store retains for
 * them (GET /retained-runs), and the receipt each completed one answered (GET /runs/{runId}/output). Published GETs only: nothing is admitted
 * and nothing is written to the API. Writes data/runs.json: each run by its ID, when it was admitted and completed, its state, and from its
 * receipt what it did (publish, activate, roll back or read), the generation it named and how much it verified; a run with no receipt stays
 * as the store retains it.
 *
 *   node scripts/proof/cli-session.mjs | node designs/api-catalogue-maintenance/scripts/runs-read.mjs [--since <ISO time>] [--probe <file>]
 *   node scripts/proof/cli-session.mjs | node designs/api-catalogue-maintenance/scripts/runs-read.mjs --since 2026-12-17T19:39:50Z --keep 10 --out data/ready-runs.json
 *        the runs since data/active.json was read, as the readiness scenes start from (data/runs.json stays as it is)
 *
 * The session comes on stdin from the owner's `sfx-api login` (scripts/proof/cli-session.mjs) and is never printed or kept. --probe writes the
 * list and the first outputs as the API answered them to a file, for reading their shape. The origin is data/catalogue.json's host.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './bundle.mjs';

const args = process.argv.slice(2);
const opt = (/** @type {string} */ k, /** @type {string | null} */ d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const SINCE = opt('--since', '2026-12-15T00:00:00Z');
const PROBE = opt('--probe', null);
const catalogue = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/catalogue.json'), 'utf8'));
const ORIGIN = catalogue.host.origin;
const OUT = path.join(DESIGN, opt('--out', 'data/runs.json'));
const SELF = 'designs/api-catalogue-maintenance/scripts/runs-read.mjs';
const PUBLISHER = catalogue.circuits.publish;

if (process.stdin.isTTY) { console.error('Pipe the session in: node scripts/proof/cli-session.mjs | node ' + SELF); process.exit(1); }
const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const session = JSON.parse(Buffer.concat(chunks).toString('utf8'));

/** A published GET as the owner. @param {string} p */
async function get(p) {
  const r = await fetch(`${ORIGIN}${p}`, { headers: { authorization: `Bearer ${session.token}`, accept: 'application/json' } });
  const text = await r.text();
  if (!r.ok) return { status: r.status, body: text.slice(0, 400) };
  return { status: r.status, body: JSON.parse(text) };
}

/** @type {any[]} */
const listed = [];
let before = null;
for (let page = 0; page < 10; page += 1) {
  const r = await get(`/retained-runs?capabilityId=${encodeURIComponent(PUBLISHER)}&limit=200${before ? `&before=${encodeURIComponent(before)}` : ''}`);
  if (r.status !== 200) { console.error(`GET /retained-runs answered ${r.status}: ${typeof r.body === 'string' ? r.body : ''}`); process.exit(1); }
  const runs = r.body.runs ?? r.body.items ?? r.body.value?.runs ?? [];
  listed.push(...runs);
  const last = runs.at(-1);
  if (!last || runs.length < 200 || (last.admittedAt ?? last.admission ?? '') < SINCE) break;
  before = last.admittedAt ?? last.admission;
}
if (PROBE) {
  const first = listed.slice(0, 4);
  const outputs = [];
  for (const x of first) outputs.push(await get(`/runs/${x.runId ?? x.run}/output`));
  fs.writeFileSync(PROBE, JSON.stringify({ listed: listed.slice(0, 30), keys: Object.keys(listed[0] ?? {}), outputs }, null, 1));
  console.log(`probe: ${listed.length} runs listed; shape written to ${PROBE}`);
  process.exit(0);
}

// ------------------------------------------------------------------ each run since, and what its receipt says it did

const crypto = await import('node:crypto');
/** @param {any} v */
const digestOf = (v) => `sha256:${crypto.createHash('sha256').update(JSON.stringify(v), 'utf8').digest('hex')}`;
const since = listed.filter((x) => x.admittedAt >= SINCE).reverse();
/** @type {any[]} */
const runs = [];
/** @type {any[]} */
const evidence = [];
// How many activations' observations are kept: the last ones read, newest last, so a generation and the one it follows each have theirs.
const KEEP = Number(opt('--keep', '2'));
for (const x of since) {
  const base = { run: x.runId, admitted: x.admittedAt, completed: x.completedAt ?? null, state: x.state ?? null, capture: x.captureStatus ?? null };
  if (!x.completedAt) { runs.push({ ...base, receipt: null }); continue; }
  const r = await get(`/runs/${x.runId}/output`);
  const o = r.status === 200 ? r.body.output : null;
  if (!o) { runs.push({ ...base, receipt: null }); continue; }
  const fx = o.fixtures ?? [];
  runs.push({
    ...base,
    receipt: {
      contract: o.contractId, operation: o.operation, status: o.status ?? null, generation: o.generation ?? null,
      candidate: o.candidateDigest ?? null, follows: o.previousCatalogDigest ?? null,
      pointer: { before: o.pointerGenerationBefore != null ? String(o.pointerGenerationBefore) : null, after: o.pointerGenerationAfter != null ? String(o.pointerGenerationAfter) : null },
      change: o.change ? { contract: o.change.contractId, capability: o.change.capabilityId ?? null, action: o.change.action ?? null, document: !!o.change.document, fixtures: !!o.change.fixtures, edits: (o.change.edits ?? []).length, routes: (o.change.routes ?? []).length, input: o.change.inputDigest ?? null } : null,
      writes: (o.writes ?? []).map((/** @type {any} */ w) => ({ operation: w.operation, digest: w.digest ?? null, status: w.status ?? null })),
      fixtures: { ran: fx.length, passed: fx.filter((/** @type {any} */ y) => y.passed).length },
      failures: (o.failures ?? []).length,
    },
  });
  // The observations of the last activations read: each fixture's, by its command, ordinal and the authority revision it ran under.
  if (o.operation === 'activate' && fx.length) evidence.push({ run: x.runId, generation: o.generation, observations: fx.map((/** @type {any} */ y) => ({ capability: y.capabilityId, ordinal: y.fixtureOrdinal, revision: y.authorityRevision, passed: !!y.passed, outcome: y.outcome && typeof y.outcome === 'object' ? (typeof y.outcome.status === 'number' ? `HTTP ${y.outcome.status}` : y.outcome.status ?? y.outcome.contractId ?? null) : null, digest: digestOf(y.outcome ?? null) })) });
}
evidence.splice(0, Math.max(0, evidence.length - KEEP));
const out = {
  $schema: '../contracts/runs.draft.schema.json',
  about: 'The publisher runs the run store retains for the owner, read by scripts/runs-read.mjs with published GETs: each run by its ID, when it was admitted and completed, its state, and what its receipt says it did; a run with no receipt as the store keeps it. And the observations of the last two activations read, each fixture by its command, ordinal and authority revision, its outcome named and digested.',
  source: { file: SELF, origin: ORIGIN, capability: PUBLISHER, since: SINCE, read: new Date().toISOString() },
  runs,
  evidence,
};
fs.writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`${path.relative(DESIGN, OUT).replace(/\\/g, '/')}: ${runs.length} publisher runs since ${SINCE} (${runs.filter((r) => !r.receipt).length} with no receipt), the observations of ${evidence.map((e) => `${e.run.slice(0, 8)} (${e.observations.length})`).join(' and ') || 'no activation'}`);
