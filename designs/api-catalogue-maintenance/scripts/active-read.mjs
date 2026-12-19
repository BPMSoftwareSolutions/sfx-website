// @ts-check
/**
 * Reads the active API catalogue where sfx-api keeps it on staging (its catalogue store, a Cloud Storage bucket) and writes the index the
 * publishing scenes start from: data/active.json. Read only, as your own gcloud sign-in on this machine: the pointer (active.json) and its
 * object generation (the pointer's version), the manifest it names and each manifest before it back to the first generation the record of the
 * light publication form measures, and every document the active manifest names. Nothing is written to the store and no run is admitted.
 *
 * What is kept is an index, never a copy (AGENTS.md rule 13): each command by its ID and its document's digest and size, its route and
 * callers, each fixture by its digest and size with the outcome it expects and whether that proves a success, the capabilities it calls, and
 * its outline (its circuit as the circuit maintenance design draws it, every binding named by its digest and left to the document). For each
 * generation: its digest, the one it follows, its manifest's size and what changed from the one before.
 *
 *   node designs/api-catalogue-maintenance/scripts/active-read.mjs [--bucket <name>] [--back <n>]           write data/active.json
 *   node designs/api-catalogue-maintenance/scripts/active-read.mjs [--bucket <name>] [--back <n>] --check   write nothing; exit 1 when it differs from the store now
 *   node designs/api-catalogue-maintenance/scripts/active-read.mjs --back 10 --out data/ready-store.json   the store as the readiness scenes start
 *                                                                                                            from (generation 93, back to 83),
 *                                                                                                            beside data/active.json, which stays
 *
 * The bucket defaults to the one data/catalogue.json names for the host's store. Downloads are cached by digest under the system's temporary
 * folder (a document under its digest never changes), so a second read fetches only the pointer and what is new.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DESIGN } from './bundle.mjs';
import { circuitOf } from './circuit-of.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const opt = (/** @type {string} */ k, /** @type {string} */ d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const catalogue = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/catalogue.json'), 'utf8'));
const BUCKET = opt('--bucket', catalogue.host.store.bucket);
const BACK = Number(opt('--back', '5'));
const OUT = path.join(DESIGN, opt('--out', 'data/active.json'));
const SELF = 'designs/api-catalogue-maintenance/scripts/active-read.mjs';
const CACHE = path.join(os.tmpdir(), 'sfx-active-read');
fs.mkdirSync(CACHE, { recursive: true });

const gcloud = process.platform === 'win32' ? 'gcloud.cmd' : 'gcloud';
/** @param {string[]} a */
const run = (a) => execFileSync(gcloud, a, { encoding: 'utf8', maxBuffer: 1 << 28, shell: process.platform === 'win32' });
/** @param {string} t */
const sha = (t) => `sha256:${crypto.createHash('sha256').update(t, 'utf8').digest('hex')}`;
const hex = (/** @type {string} */ d) => d.replace(/^sha256:/, '');
const url = (/** @type {string} */ d) => `gs://${BUCKET}/documents/sha256/${hex(d)}.json`;
const cached = (/** @type {string} */ d) => path.join(CACHE, `${hex(d)}.json`);

/** Fetch every document named (by digest) not cached yet, in one copy. @param {string[]} digests */
function fetchAll(digests) {
  const want = [...new Set(digests)].filter((d) => !fs.existsSync(cached(d)));
  for (let i = 0; i < want.length; i += 60) run(['storage', 'cp', ...want.slice(i, i + 60).map(url), CACHE]);
}
/** A document's text as stored, held to its digest. @param {string} d */
function textOf(d) {
  fetchAll([d]);
  const t = fs.readFileSync(cached(d), 'utf8');
  if (sha(t) !== d) throw new Error(`active-read: ${d} is stored as other bytes (sha ${sha(t)})`);
  return t;
}

// ------------------------------------------------------------------ the pointer and the manifests

const pointerText = run(['storage', 'cat', `gs://${BUCKET}/active.json`]);
const pointerMeta = JSON.parse(run(['storage', 'objects', 'describe', `gs://${BUCKET}/active.json`, '--format=json']));
const read = new Date().toISOString();
const activeDigest = JSON.parse(pointerText).catalogDigest;
/** @type {{ digest: string, bytes: number, m: any }[]} */
const chain = [];
for (let d = activeDigest, n = 0; d && n <= BACK; n += 1) {
  const t = textOf(d), m = JSON.parse(t);
  chain.unshift({ digest: d, bytes: Buffer.byteLength(t, 'utf8'), m });
  d = m.previousCatalogDigest;
}
const active = chain[chain.length - 1].m;

/** A fixture's identity: the digest of its canonical JSON. @param {any} f */
const fixtureDigest = (f) => sha(JSON.stringify(f));
/** Each command's entry by id, with its routes. @param {any} m */
const entriesOf = (m) => new Map(m.capabilities.map((/** @type {any} */ c) => [c.capabilityId, { doc: c.documentDigest, fixtures: (c.fixtures ?? []).map(fixtureDigest).join(), routes: m.operations.filter((/** @type {any} */ o) => o.resolves?.capabilityId === c.capabilityId).map((/** @type {any} */ o) => `${o.method} ${o.path}`).join() }]));

/** A fixture by its digest and size, with the outcome it expects and what that proves (a success, a refusal, held, or nothing), as the
 * command's own outcome variants classify it. @param {any} f @param {Map<string, string>} variants */
function fixtureRefOf(f, variants) {
  const x = f.expected, bytes = Buffer.byteLength(JSON.stringify(f), 'utf8');
  const outcome = x && typeof x === 'object' ? (typeof x.status === 'number' ? `HTTP ${x.status}` : x.status ?? x.contractId ?? x.code ?? null) : null;
  const cls = !x || typeof x !== 'object' ? 'none'
    : typeof x.status === 'number' ? (x.status < 400 ? 'success' : 'refusal')
      : typeof x.status === 'string' ? (variants.get(x.status) ?? (x.status === 'HELD' ? 'held' : /REFUS|NOT_FOUND|INVALID/.test(x.status) ? 'refusal' : 'success'))
        : x.code && x.message ? 'refusal' : 'success';
  return { digest: fixtureDigest(f), bytes, outcome, proves: cls };
}
/** A document's outcome variants, by id. @param {string} d */
const variantsOf = (d) => { const doc = JSON.parse(textOf(d)); return new Map((doc.graphSource?.scenarioOutcomes ?? []).flatMap((/** @type {any} */ o) => o.variants ?? []).map((/** @type {any} */ v) => [v.variantId, v.classification])); };

const generations = chain.map(({ digest, bytes, m }, i) => {
  const now = entriesOf(m), was = i ? entriesOf(chain[i - 1].m) : null;
  const ids = [...now.keys()];
  return {
    generation: m.generation, digest, follows: m.previousCatalogDigest ?? null, bytes,
    commands: ids.length,
    fixtures: m.capabilities.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + (c.fixtures ?? []).length, 0),
    routes: m.operations.length,
    // What changed from the generation before (null for the first one read, whose predecessor isn't read).
    changed: was ? {
      added: ids.filter((id) => !was.has(id)),
      revised: ids.filter((id) => was.has(id) && was.get(id).doc !== now.get(id).doc),
      fixtures: ids.filter((id) => was.has(id) && was.get(id).doc === now.get(id).doc && was.get(id).fixtures !== now.get(id).fixtures),
      routes: ids.filter((id) => was.has(id) && was.get(id).routes !== now.get(id).routes),
      retired: [...was.keys()].filter((id) => !now.has(id)),
      // Each command the generation added or changed, as the change would be sent alone: its document before and after, and the fixtures it
      // added and dropped, each by digest and size, so a revision can be weighed against what publishing it whole cost.
      detail: ids.filter((id) => !was.has(id) || was.get(id).doc !== now.get(id).doc || was.get(id).fixtures !== now.get(id).fixtures).map((id) => {
        const fx = (/** @type {any} */ mm, /** @type {string} */ d) => { const vs = variantsOf(d); return new Map((mm.capabilities.find((/** @type {any} */ c) => c.capabilityId === id)?.fixtures ?? []).map((/** @type {any} */ f) => { const r = fixtureRefOf(f, vs); return [r.digest, r]; })); };
        const a = fx(m, now.get(id).doc), b = was.has(id) ? fx(chain[i - 1].m, was.get(id).doc) : new Map();
        const docOf = (/** @type {string | undefined} */ d) => (d ? { digest: d, bytes: Buffer.byteLength(textOf(d), 'utf8') } : null);
        return {
          id,
          before: docOf(was.get(id)?.doc),
          after: docOf(now.get(id).doc),
          added: [...a].filter(([d]) => !b.has(d)).map(([, r]) => r),
          dropped: [...b].filter(([d]) => !a.has(d)).map(([, r]) => r),
        };
      }),
    } : null,
  };
});

// ------------------------------------------------------------------ the active generation's commands

fetchAll(active.capabilities.map((/** @type {any} */ c) => c.documentDigest));
const since = (/** @type {string} */ id) => generations.find((g) => g.changed?.added.includes(id))?.generation ?? null;
let documents = 0;
const commands = active.capabilities.map((/** @type {any} */ e) => {
  const raw = textOf(e.documentDigest), doc = JSON.parse(raw);
  documents += Buffer.byteLength(raw, 'utf8');
  const ops = active.operations.filter((/** @type {any} */ o) => o.resolves?.capabilityId === e.capabilityId);
  const op = ops[0] ?? null;
  const responsibility = (doc.closure ?? []).find((/** @type {any} */ r) => r.owning_capability_id === e.capabilityId)?.responsibility ?? null;
  const c = circuitOf(doc, e.documentDigest, { intent: responsibility, promise: op?.meaning ?? null }, { self: SELF, at: read });
  const variants = new Map(c.then.variants.map((/** @type {any} */ v) => [v.id, v.classification]));
  // The outline: the circuit with every binding left to the document, named by its digest.
  const outline = { ...c, operations: c.operations.map((/** @type {any} */ o) => ({ ...o, binding: '' })) };
  return {
    id: e.capabilityId,
    route: op ? { method: op.method, path: op.path } : null,
    callers: op?.callers ?? [],
    document: { digest: e.documentDigest, bytes: Buffer.byteLength(raw, 'utf8') },
    fixtures: (e.fixtures ?? []).map((/** @type {any} */ f) => fixtureRefOf(f, variants)),
    calls: [...new Set(c.operations.map((/** @type {any} */ o) => o.calls).filter(Boolean))],
    since: since(e.capabilityId),
    outline,
  };
});

const out = {
  $schema: '../contracts/active.draft.schema.json',
  about: 'The active API catalogue as its store on staging keeps it, read by scripts/active-read.mjs: the pointer and its version, the generations back to the first the light publication form was measured on, each with what changed, and every capability of the active generation as an index (its document and each fixture by digest and size, its route, callers and calls, and its outline). Nothing here is a document: each is named by its digest where the store keeps it.',
  source: { file: SELF, store: `gs://${BUCKET}`, pointer: 'active.json', read },
  pointer: { digest: activeDigest, version: String(pointerMeta.generation), bytes: Buffer.byteLength(pointerText, 'utf8') },
  whole: { manifest: chain[chain.length - 1].bytes, documents },
  generations,
  commands,
};
const text = `${JSON.stringify(out, null, 1)}\n`;
// --check holds everything but when it was read.
const same = (/** @type {string} */ a, /** @type {string} */ b) => a.replace(/"read": "[^"]*"/g, '') === b.replace(/"read": "[^"]*"/g, '');
const was = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
const NAME = path.relative(DESIGN, OUT).replace(/\\/g, '/');
if (check) { const ok = same(was, text); console.log(ok ? `${NAME} is what the store holds now (generation ${active.generation})` : `${NAME} differs from the store now (generation ${active.generation}): run scripts/active-read.mjs`); process.exit(ok ? 0 : 1); }
if (!same(was, text)) fs.writeFileSync(OUT, text);
console.log(`${NAME} from gs://${BUCKET}: generation ${active.generation} (${hex(activeDigest).slice(0, 8)}), pointer version ${pointerMeta.generation}, ${commands.length} commands, ${active.operations.length} routes, ${generations.length} generations read; the manifest ${(chain[chain.length - 1].bytes / 1024).toFixed(0)} KB and its documents ${(documents / 1024).toFixed(0)} KB; the index ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`);
