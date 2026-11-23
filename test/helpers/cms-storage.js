// @ts-check
/**
 * CMS storage observations for the contract observation tests (test/helpers/observe.js): what the durable content
 * stores write and read back, observed against their contracts.
 *
 * The publishing service drives each store through a full article lifecycle (create, publish, edit, archive,
 * restore) plus every other collection. Every input comes from a contract's examples (exampleOf) or from a
 * real file in public/; nothing is typed here. Observed:
 *   - every document the Blob store writes (captured by a fake Blob service that verifies Shared Key)
 *   - every document the Blob and file stores read back, per collection
 *   - every List Blobs page, parsed as the store parses it (continuation pages included)
 *   - /healthz/ready with the Blob store healthy, and with a content store that fails its check
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cmsPolicy } from '../../src/policy/cms.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { createLogger } from '../../src/lib/logger.js';
import { createCms } from '../../src/server/cms/service.js';
import { createMarks } from '../../src/server/cms/marks.js';
import { COLLECTION_NAMES } from '../../src/store/content/documents.js';
import { blobSharedKeyAuth, createBlobContentStore, parseBlobList } from '../../src/store/content/blob.js';
import { createFileContentStore } from '../../src/store/content/file.js';
import { createMemoryContentStore } from '../../src/store/content/memory.js';
import { contractId, contractValidator, exampleOf } from './contracts.js';
import { identityActor } from './cms-admin.js';
import { DEV_ACCOUNT, DEV_KEY, fakeBlobServer } from './blob-fake.js';
import { PUBLIC_DIR } from './real-app.js';
import { startApp } from './server-harness.js';

/** The contract file of each collection's documents. @type {Record<import('../../src/store/content/documents.js').Collection, string>} */
const CONTRACT_FILE = {
  articles: 'cms/article.schema.json',
  revisions: 'cms/revision.schema.json',
  authors: 'cms/author.schema.json',
  categories: 'cms/category.schema.json',
  videos: 'cms/video.schema.json',
  media: 'cms/media.schema.json',
  settings: 'cms/settings.schema.json',
  readings: 'cms/estate-reading.schema.json',
  marks: 'cms/mark.schema.json',
};

/** A real image shipped in public/ (the upload input). */
const UPLOAD = path.join(PUBLIC_DIR, 'img', 'og.png');

/**
 * Drive the publishing service over `store` through every collection and a full article lifecycle.
 * @param {import('../../src/store/content/documents.js').ContentStore} store
 */
async function exercise(store) {
  await store.init();
  const cms = createCms({ store, policy: cmsPolicy, mediaPath: endpoints.media, logger: createLogger({ level: 'silent' }), now: Date.now });
  // Both kinds of actor are written and read back: a Basic user name (as before identity sign-in) and a
  // SideFX identity (contracts/identity/actor.schema.json).
  const actor = 'observation';
  const identity = identityActor();
  /** @template T @param {import('../../src/server/cms/service.js').Result<T>} r @param {string} step @returns {T} */
  const ok = (r, step) => {
    if (!r.ok) throw new Error(`cms-storage observation: ${step} was refused: ${JSON.stringify(r)}`);
    return r.value;
  };
  const example = (/** @type {string} */ file) => exampleOf(contractId(file));

  ok(await cms.saveEntity('authors', example(CONTRACT_FILE.authors), { actor, create: true }), 'author');
  ok(await cms.saveEntity('categories', example(CONTRACT_FILE.categories), { actor: identity, create: true }), 'category');
  ok(await cms.saveEntity('videos', example(CONTRACT_FILE.videos), { actor, create: true }), 'video');
  ok(await cms.saveEntity('settings', example(CONTRACT_FILE.settings), { actor: identity, create: true }), 'settings');
  const media = ok(await cms.uploadMedia({ bytes: fs.readFileSync(UPLOAD), filename: path.basename(UPLOAD), alt: example(CONTRACT_FILE.media).alt }, { actor: identity }), 'media upload');

  const sample = example(CONTRACT_FILE.articles);
  const input = { ...sample, heroImage: { mediaId: media.id, alt: sample.heroImage?.alt ?? media.alt } };
  let article = ok(await cms.createArticle(input, { actor }), 'create');
  article = ok(await cms.transition(article.id, 'publish', { actor: identity, revision: article.revision }), 'publish');
  article = ok(await cms.saveArticle(article.id, { ...input, summary: `${input.summary} (edited)` }, { actor, revision: article.revision }), 'save');
  article = ok(await cms.transition(article.id, 'archive', { actor: identity, revision: article.revision }), 'archive');
  article = ok(await cms.restoreRevision(article.id, 1, { actor, revision: article.revision }), 'restore');
  await cms.revisions(article.id);
  await cms.mediaFile(media.id);
  // An estate reading, as a capture stores it: create-only, never rewritten (src/server/cms/readings.js).
  const reading = example(CONTRACT_FILE.readings);
  await store.put('readings', reading.id, reading, { ifMatch: null });
  // A mark, as the publish tool writes it (src/server/cms/marks.js): its files stored by digest, then the document naming them; published
  // again unchanged, nothing is written.
  const marks = createMarks({ store, extensions: cmsPolicy.media.extensions, path: endpoints.marks });
  const { files, publishedAt, publishedBy, onDark, ...mark } = /** @type {any} */ (contractValidator().getSchema(contractId(CONTRACT_FILE.marks))?.schema).examples[1];
  const logo = { png: fs.readFileSync(UPLOAD), svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>') };
  await marks.publish(mark, logo, { actor: identity, now: Date.now });
  await marks.publish(mark, logo, { actor, now: Date.now });
  return { article };
}

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   add: (file: string, label: string, value: unknown) => void,
 * }} ctx  add: record an observation for the contract at contracts/<file>
 */
export async function observeCmsStorage({ t, add }) {
  // ---- Azure Blob (fake service, Shared Key verified; small pages so continuation is exercised)
  const fake = await fakeBlobServer(t, { pageSize: 2 });
  const blob = createBlobContentStore({ endpoint: fake.endpoint, container: 'content', auth: blobSharedKeyAuth({ account: DEV_ACCOUNT, key: DEV_KEY }), retryDelaysMs: [] });
  await exercise(blob);
  for (const { name, body } of fake.written()) {
    const collection = /** @type {keyof typeof CONTRACT_FILE} */ (name.slice(0, name.indexOf('/')));
    if (Object.hasOwn(CONTRACT_FILE, collection) && name.endsWith('.json')) add(CONTRACT_FILE[collection], `${name} written by the Blob store`, JSON.parse(body.toString('utf8')));
  }
  for (const collection of COLLECTION_NAMES) {
    for (const { doc } of await blob.list(collection)) add(CONTRACT_FILE[collection], `${collection}/${doc.id} read back from the Blob store`, doc);
  }
  fake.listPages.forEach((xml, i) => add('external/blob-list.schema.json', `List Blobs page ${i + 1} served to the Blob store`, parseBlobList(xml)));

  // ---- File store (development): the same lifecycle, read back.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-content-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = createFileContentStore({ dir });
  await exercise(file);
  for (const collection of COLLECTION_NAMES) {
    for (const { doc } of await file.list(collection)) add(CONTRACT_FILE[collection], `${collection}/${doc.id} read back from the file store`, doc);
  }

  // ---- Readiness with the Blob store, and with a content store whose check fails.
  /** @param {import('../../src/store/content/documents.js').ContentStore} content @param {string} label */
  const ready = async (content, label) => {
    const app = await startApp(t, { content });
    add('health-ready.schema.json', `${endpoints.ready} (${label})`, JSON.parse((await app.request({ path: endpoints.ready })).text));
  };
  await ready(blob, 'content on Azure Blob');
  await ready(Object.assign(createMemoryContentStore(), { check: async () => { throw new Error('content storage down'); } }), 'content store degraded');
}
