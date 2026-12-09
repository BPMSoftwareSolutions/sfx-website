// @ts-check
/**
 * Publishes the repository's designs so the live app serves them (Workbench › Designs, docs/workbench.md#designs; collection `designs`,
 * contracts/cms/design.schema.json; policy/designs publish). Each design is served on this machine as it is while it is designed, by its
 * own server or the files server (scripts/designs/host.mjs); every address its pages reach is captured as it answers
 * (scripts/designs/capture.mjs); and it is stored through the app's own module (src/server/workbench/designs-store.js): every file once
 * by its digest, its manifest, and its document, so publishing again sends only what changed.
 *
 *   node scripts/designs/publish.mjs                       every design
 *   node scripts/designs/publish.mjs marks sre-coach       the designs named
 *     --production    into production's store, not the local proof's (data/proof): the owner's word first. Its Blob endpoint comes from
 *                     AZURE_STORAGE_BLOB_ENDPOINT (container CONTENT_CONTAINER, default content), signed in with your az login; without it
 *                     the tool stops rather than publish anywhere else
 *     --by <name>     who publishes (default: this machine's user)
 *     --missed        list, for each design, every address it names that didn't answer, and what it answered
 *
 * The local proof's store is where `node scripts/proof/local.mjs` reads, so what is published there shows in the proof at once. A design
 * whose server doesn't start, or whose pages don't answer, is reported and left as it was published before.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT_DIR, loadConfig } from '../../src/config.js';
import { loadDotEnv } from '../../src/lib/dotenv.js';
import { createContentStore } from '../../src/store/content/index.js';
import { createDesignStore } from '../../src/server/workbench/designs-store.js';
import { designsPolicy as P } from '../../src/policy/designs.js';
import { proofEnv } from '../proof/env.mjs';
import { createDesignHost } from './host.mjs';
import { capture } from './capture.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ flag, /** @type {string} */ fallback) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const production = args.includes('--production');
const listMissed = args.includes('--missed');
const by = option('--by', os.userInfo().username);
const names = args.filter((a) => !a.startsWith('--'));
const quiet = { info() {}, warn() {}, error() {}, debug() {} };

loadDotEnv(path.join(ROOT_DIR, '.env'));
const config = loadConfig(production ? process.env : proofEnv());
const content = createContentStore(config, { logger: quiet, timeoutMs: P.publish.uploadSeconds * 1000 });
// Production is the Blob store and nothing else: a --production that found no Blob endpoint would publish into a local folder.
const where = String(/** @type {any} */ (content).describe ?? 'a local folder');
if (production && !where.startsWith('azure-blob')) {
  console.error("--production needs AZURE_STORAGE_BLOB_ENDPOINT, production's Blob endpoint: nothing was published.");
  process.exit(2);
}
await content.init();
const store = createDesignStore({ store: content, folder: P.folder, listSeconds: P.list.seconds, uploads: P.publish.concurrency.uploads });

const lister = createDesignHost({ root: ROOT_DIR, policy: P });
const designs = names.length ? names.map((n) => lister.find(n) ?? n) : lister.list();
const unknown = designs.filter((d) => typeof d === 'string');
if (unknown.length) {
  console.error(`No design is named ${unknown.join(', ')}: nothing was published.`);
  process.exit(2);
}
/** Every file the repository tracks under the designs folder. */
const tracked = execFileSync('git', ['ls-files', '-z', '--', P.folder], { cwd: ROOT_DIR, maxBuffer: 64 * 1024 * 1024 }).toString('utf8').split('\0').filter(Boolean);
const mb = (/** @type {number} */ n) => `${(n / 1048576).toFixed(1)} MB`;

console.log(`${designs.length} designs into ${production ? `production's store, ${where}` : "the local proof's store (data/proof)"}, published by ${by}`);
/** @type {string[]} */
const failed = [];
let written = 0, same = 0, sentAll = 0;
for (const design of /** @type {import('./host.mjs').Design[]} */ (designs)) {
  const started = Date.now();
  // A host for each design, closed when it is captured, so no design's server outlives its capture.
  const host = createDesignHost({ root: ROOT_DIR, policy: P });
  try {
    let served = await host.open(design);
    while (served.state === 'starting') served = await host.open(design);
    if (served.state !== 'serving' || !served.origin) {
      const why = served.seconds ? `it didn't answer within ${served.seconds} seconds` : `it ended with code ${served.code}`;
      failed.push(`${design.name}: its server didn't start: ${why}${served.output?.length ? `\n      ${served.output.slice(-5).join('\n      ')}` : ''}`);
      continue;
    }
    const got = await capture({ origin: served.origin, name: design.name, pages: design.pages, tracked, policy: P, readTracked: (file) => fs.readFileSync(path.join(ROOT_DIR, file)) });
    const pages = design.pages.filter((p) => Object.hasOwn(got.files, `${P.folder}/${design.name}/${p}`));
    const lost = design.pages.filter((p) => !pages.includes(p));
    const doc = { id: design.name, title: design.title.slice(0, 200), ...(design.about ? { about: design.about } : {}), kind: design.kind, pages };
    const r = await store.publish(doc, { design: design.name, files: got.files }, got.bytesOf, { actor: by, now: Date.now });
    if (r.written) written += 1; else same += 1;
    sentAll += r.sent;
    const n = Object.keys(got.files).length;
    console.log(`${design.name}: ${n} addresses, ${mb(r.doc.manifest.bytes)}, ${r.sent ? `${mb(r.sent)} sent` : 'nothing new to send'}${r.written ? '' : ', unchanged'}`
      + `${got.missed.length ? `; ${got.missed.length} named addresses it doesn't serve` : ''} (${Math.round((Date.now() - started) / 1000)}s)`);
    if (listMissed && got.missed.length) console.log(`  ${got.missed.join('\n  ')}`);
    if (lost.length) failed.push(`${design.name}: these pages didn't answer and aren't published: ${lost.map((p) => p || '(its own page)').join(', ')}`);
  } catch (e) {
    failed.push(`${design.name}: ${/** @type {Error} */ (e).message.slice(0, 400)}`);
  } finally {
    await host.close();
  }
}
console.log(`${written} published, ${same} unchanged, ${mb(sentAll)} sent, ${failed.length} not published${failed.length ? `:\n  ${failed.join('\n  ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
