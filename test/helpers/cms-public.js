// @ts-check
/**
 * Public CMS pages for the observation tests: every kind of page public delivery renders (listings, search and topic
 * states, articles, videos, empty states), seeded into the content store from the contracts' own
 * `examples` (exampleOf). Only ids, slugs and statuses are set here: what a state IS comes from the
 * contracts, and what each output must look like is decided by the observed contracts.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../src/config.js';
import { pages } from '../../src/content/site.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { cmsPolicy } from '../../src/policy/cms.js';
import { readQuery } from '../../src/lib/validate.js';
import { atomXmlFrom } from '../../src/lib/seo.js';
import { schemas as querySchemas, validators as queryValidators } from '../../src/generated/query.js';
import { createMemoryContentStore } from '../../src/store/content/memory.js';
import { createMarks } from '../../src/server/cms/marks.js';
import { contractId, exampleOf } from './contracts.js';

/** @param {string} name */
const cms = (name) => contractId(`cms/${name}.schema.json`);

/** The registered page listing a collection. @param {'articles'|'videos'} c */
const collectionPath = (c) => /** @type {string} */ (pages.find((p) => p.collection === c)?.path);

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/**
 * Seed a content store with one document of each collection (from the contract examples) and articles in
 * every status: published (rich body, hero, video), a blog post, one published by a schedule that has
 * passed, one archived, one scheduled for later, one draft, and enough more to need a second page.
 * @param {import('../../src/store/content/documents.js').ContentStore} store
 * @param {string} prefix  slug prefix, keeping this seeding apart from any other in the same store
 */
export async function seedPublicContent(store, prefix) {
  const author = { ...exampleOf(cms('author')), id: `${prefix}author` };
  const category = { ...exampleOf(cms('category')), id: `${prefix}category` };
  const video = exampleOf(cms('video'), { include: ['description', 'duration'] });
  const settings = exampleOf(cms('settings'), { include: ['youtubeChannel'] });
  const bytes = fs.readFileSync(path.join(ROOT_DIR, 'public', 'img', 'og.png'));
  const media = { ...exampleOf(cms('media')), bytes: bytes.length };
  await store.put('authors', author.id, author);
  await store.put('categories', category.id, category);
  await store.put('videos', video.id, video);
  await store.put('settings', settings.id, settings);
  await store.put('media', media.id, media);
  await store.putBinary(media.id, bytes, media.contentType);
  // A product logo, as the publish tool writes it: a PNG tile and its vector, each stored by digest (src/server/cms/marks.js).
  const marks = createMarks({ store, extensions: cmsPolicy.media.extensions, path: endpoints.marks });
  const mark = (await marks.publish({ id: `${prefix.replace(/[^a-z0-9-]/g, '')}set.logo`, set: `${prefix.replace(/[^a-z0-9-]/g, '')}set`, title: 'Logo', standsFor: ['Logo'], source: { kind: 'vector', url: 'https://example.com/logo.svg', terms: 'The mark is its owner\x27s trademark.' } },
    { png: bytes, svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>') }, { actor: 'observation', now: Date.now })).doc;

  const base = exampleOf(cms('article'), { include: ['heroImage', 'category', 'seo'] });
  const idBase = prefix.replace(/[^a-z0-9]/g, '').slice(0, 12).padEnd(6, '0');
  let n = 0;
  /** @param {string} name @param {Record<string, unknown>} over @param {string[]} [drop] */
  const article = async (name, over = {}, drop = []) => {
    const doc = { ...base, id: `${idBase}${String(++n).padStart(8, '0')}`, slug: `${prefix}${name}`, category: category.id, authors: [author.id], ...over };
    for (const k of drop) delete (/** @type {Record<string, unknown>} */ (doc))[k];
    await store.put('articles', doc.id, doc);
    return doc;
  };
  const later = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const earlier = new Date(Date.now() - 86_400_000).toISOString();
  const published = await article('published');
  const post = await article('post', { kind: 'post', tags: ['delivery'], videos: [], body: base.body.replace(/^::video.*$/m, '') }, ['heroImage']);
  const due = await article('due', { status: 'scheduled', publishAt: earlier }, ['publishedAt']);
  const archived = await article('archived', { status: 'archived' });
  const scheduled = await article('scheduled', { status: 'scheduled', publishAt: later }, ['publishedAt']);
  const draft = await article('draft', { status: 'draft' }, ['publishedAt']);
  for (let i = 0; i < cmsPolicy.listing.pageSize; i++) await article(`more-${i + 1}`, { tags: ['observability'], videos: [], body: base.body.replace(/^::video.*$/m, '') }, ['heroImage']);
  return { author, category, video, media, mark, published, post, due, archived, scheduled, draft };
}

/**
 * The public URLs the seeded content gives: every listing state, every article state, the videos page.
 * @param {Awaited<ReturnType<typeof seedPublicContent>>} seeded
 */
function publicRequests(seeded) {
  const articles = collectionPath('articles');
  const tag = seeded.published.tags[0];
  return {
    ok: [
      ['articles listing', articles],
      ['articles search', `${articles}?q=${encodeURIComponent(seeded.published.title.split(' ').pop() ?? '')}`],
      ['articles by topic', `${articles}?tag=${tag}`],
      ['articles by category', `${articles}?category=${seeded.category.id}`],
      ['articles page 2', `${articles}?page=2`],
      ['articles with no results', `${articles}?q=${encodeURIComponent('no-article-has-this-word')}`],
      ['published article', `${articles}/${seeded.published.slug}`],
      ['blog post', `${articles}/${seeded.post.slug}`],
      ['article published by schedule', `${articles}/${seeded.due.slug}`],
      ['archived article', `${articles}/${seeded.archived.slug}`],
      ['videos', collectionPath('videos')],
    ],
    notFound: [
      ['scheduled article (not yet public)', `${articles}/${seeded.scheduled.slug}`],
      ['draft article', `${articles}/${seeded.draft.slug}`],
      ['unknown article', `${articles}/no-such-article`],
      ['media with the wrong extension', `${endpoints.media}/${seeded.media.id}.gif`],
      ['unknown media', `${endpoints.media}/${'0'.repeat(24)}.png`],
      ["a mark's file with the wrong extension", `${endpoints.marks}/${seeded.mark.files.png.sha256.slice(0, 24)}.svg`],
      ['unknown mark file', `${endpoints.marks}/${'0'.repeat(24)}.png`],
    ],
  };
}

/**
 * Render every kind of public CMS page (feeds G2 and the rendered-classes contract via real-app.js).
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderCmsPublicPages({ t, grab, bootReal }) {
  const content = createMemoryContentStore();
  const seeded = await seedPublicContent(content, 'render-public-');
  const app = await bootReal(t, { content });
  const { ok, notFound } = publicRequests(seeded);
  for (const [label, p] of ok) await grab(app, `${label} (${p})`, { path: p });
  for (const [label, p] of notFound) await grab(app, `${label} (${p})`, { path: p });
}

/**
 * Public CMS observations for the contract observation tests (test/helpers/observe.js), on the observation tests' own app so page
 * contexts and logs are recorded too: page contexts of every listing and article state (page-context),
 * the queries the rendered links carry (query/articles), the article JSON-LD (observed/article-jsonld),
 * the articles feed (observed/articles-feed, proven to be what the endpoint serves) and media responses
 * (observed/media-response).
 * @param {{
 *   t: import('node:test').TestContext,
 *   app: any,
 *   get: (label: string, req: import('./server-harness.js').RequestOptions, status?: number) => Promise<{status: number, text: string, headers: import('node:http').IncomingHttpHeaders}>,
 *   add: (file: string, label: string, value: unknown) => void,
 * }} ctx
 */
export async function observeCmsPublic({ app, get, add }) {
  const seeded = await seedPublicContent(app.content, 'observe-public-');
  // Seeded straight into the store, as another instance would write it: drop this instance's public snapshot
  // (policy cache.publicTtlSeconds) instead of waiting it out.
  app.app.cms.invalidate();
  const { ok, notFound } = publicRequests(seeded);
  const articles = collectionPath('articles');

  /** @type {Map<string, string>} */
  const rendered = new Map();
  for (const [label, p] of ok) rendered.set(label, (await get(`${label} (${p})`, { path: p }, 200)).text);
  for (const [label, p] of notFound) await get(`${label} (${p})`, { path: p }, 404);

  // Every query string the rendered CMS pages link the listing with.
  for (const [label, body] of rendered) {
    for (const m of body.matchAll(/\shref="([^"#?]*)\?([^"#]+)"/g)) {
      if (m[1] !== articles) continue;
      const qs = decode(m[2]);
      add('query/articles.schema.json', `${articles}?${qs} (linked from ${label})`, readQuery(/** @type {any} */ (querySchemas).articles, /** @type {any} */ (queryValidators).articles, new URLSearchParams(qs)));
    }
  }

  // Structured data of every article page that renders it (previews never do).
  let jsonLd = 0;
  for (const [label, body] of rendered) {
    for (const m of body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      jsonLd++;
      add('observed/article-jsonld.schema.json', `JSON-LD on ${label}`, JSON.parse(m[1]));
    }
  }
  assert.ok(jsonLd > 0, 'article pages carry structured data');

  // The feed is served as exactly the serialization of its model.
  const feedRes = await get(endpoints.articlesFeed, { path: endpoints.articlesFeed }, 200);
  const model = await app.app.cmsPublic.feedModel(app.origin);
  assert.equal(feedRes.text, atomXmlFrom(model), `${endpoints.articlesFeed} is the serialization of its model`);
  add('observed/articles-feed.schema.json', endpoints.articlesFeed, model);

  // Media: every seeded file, GET and HEAD.
  const mediaPath = `${endpoints.media}/${seeded.media.id}${cmsPolicy.media.extensions[seeded.media.contentType]}`;
  for (const method of ['GET', 'HEAD']) {
    const res = await app.request({ method, path: mediaPath });
    add('observed/media-response.schema.json', `${method} ${mediaPath}`, { method, status: res.status, headers: res.headers });
  }
  // A mark's files, served as media is: its tile and its vector, GET and HEAD.
  for (const kind of /** @type {const} */ (['png', 'svg'])) {
    const markPath = /** @type {string} */ (app.app.marks.url(seeded.mark, kind));
    for (const method of ['GET', 'HEAD']) {
      const res = await app.request({ method, path: markPath });
      add('observed/media-response.schema.json', `${method} ${markPath}`, { method, status: res.status, headers: res.headers });
    }
  }
}
