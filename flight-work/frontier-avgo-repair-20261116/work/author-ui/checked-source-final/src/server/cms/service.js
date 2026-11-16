// @ts-check
/**
 * The publishing lifecycle: the one place that decides what an edit, a transition or an upload does to
 * stored content. Public delivery (./public.js) and the authenticated editor (./admin.js) both go through
 * it; neither touches the content store directly.
 *
 *   Contracts decide shape   every document is validated against its contract by the store
 *                            (src/store/content/documents.js); contract violations come back to the editor
 *                            as field errors, never as a partial write.
 *   This module decides      what a contract can't see in one document: slug uniqueness, the slug freezing
 *                            once published, references to authors/categories/videos/media existing, the
 *                            allowed status transitions, stale edits (revision check), and visibility.
 *
 * Visibility is computed on read (a scheduled article is public once publishAt has passed), so no job has
 * to run. Public reads come from an in-memory snapshot bounded by policy.cache.publicTtlSeconds; every
 * write on this instance drops it.
 */
import crypto from 'node:crypto';
import { sniffImage } from '../../lib/image.js';
import { errorFields } from '../../lib/logger.js';
import { COLLECTIONS, ContentConflictError, ContentContractError, newContentReadReport } from '../../store/content/documents.js';

/** @typedef {import('../../store/content/documents.js').Collection} Collection */
/** @typedef {import('../../store/content/documents.js').ContentStore} ContentStore */

/**
 * A stored article (contracts/cms/article.schema.json).
 * @typedef {{
 *   id: string, slug: string, kind: 'article'|'post', status: 'draft'|'scheduled'|'published'|'archived',
 *   title: string, summary: string, body: string, category?: string, tags: string[], authors: string[],
 *   heroImage?: {mediaId: string, alt: string}, videos: string[],
 *   seo: {title?: string, description?: string, image?: {mediaId: string, alt: string}, noindex?: boolean},
 *   publishAt?: string, publishedAt?: string, createdAt: string, updatedAt: string, updatedBy: Actor, revision: number,
 * }} Article
 */

/**
 * Who made a change (contracts/identity/actor.schema.json): a Basic user name, recorded exactly as before
 * identity sign-in, or a SideFX identity {principalId, name}.
 * @typedef {import('../viewer.js').Actor} Actor
 */

/**
 * How a log record names an actor: a Basic user name as before, a SideFX identity by principal id only, never
 * by name (contracts/observed/log-record.schema.json v2; docs/sfx-api-integration-plan.md H5).
 * @param {Actor} actor
 */
const actorLabel = (actor) => (typeof actor === 'string' ? actor : `principal:${actor.principalId.toLowerCase()}`);

/**
 * The fields an editor controls; the service owns id, status, dates, revision and updatedBy.
 * @typedef {Pick<Article, 'slug'|'kind'|'title'|'summary'|'body'|'category'|'tags'|'authors'|'heroImage'|'videos'|'seo'>} ArticleInput
 */

/**
 * Why an edit was refused, per field. `rule` is a stable code the editor's copy maps to a message:
 *   contract   the field violates the document contract (`keyword`/`params` are Ajv's, value-free)
 *   unique     another document already uses this value (slug, id)
 *   frozen     the slug of a published article is its permanent URL
 *   unknown    a reference to an author, category, video or media item that does not exist
 *   placement  a ::video[id] line names a video the article is not associated with
 *   past       a schedule time that is not in the future
 *   state      the transition is not allowed from the current status (`params.status`)
 *   inUse      the document is referenced by articles (`params.articles`) and can't be deleted
 *   type       an upload that is not an accepted image type
 *   tooLarge   an upload over the media limit (`params.maxBytes`)
 * @typedef {{field: string, rule: string, keyword?: string, params?: Record<string, unknown>}} FieldError
 */

/**
 * @template T
 * @typedef {{ok: true, value: T} | {ok: false, errors: FieldError[]} | {ok: false, conflict: true} | {ok: false, notFound: true}} Result
 */

/** @typedef {'listed'|'unlisted'|'hidden'} Visibility */
/** @typedef {'publish'|'schedule'|'unpublish'|'archive'} Transition */

const VIDEO_LINE = /^::video\[([A-Za-z0-9_-]{11})\]\s*$/gm;

/**
 * Who may see an article, and where.
 *   listed     public at its URL, in listings, search, feed and sitemap
 *   unlisted   public at its URL only (archived: the permanent URL keeps working)
 *   hidden     not public (draft, or scheduled for later)
 * @param {Article} article @param {number} at epoch ms
 * @returns {Visibility}
 */
export function visibility(article, at) {
  switch (article.status) {
    case 'published':
      return 'listed';
    case 'scheduled':
      return Date.parse(/** @type {string} */ (article.publishAt)) <= at ? 'listed' : 'hidden';
    case 'archived':
      return 'unlisted';
    default:
      return 'hidden';
  }
}

/** Statuses each transition may start from. @type {Record<Transition, Article['status'][]>} */
const FROM = {
  publish: ['draft', 'scheduled', 'archived'],
  schedule: ['draft', 'scheduled', 'archived'],
  unpublish: ['scheduled', 'published', 'archived'],
  archive: ['published', 'scheduled'],
};

/**
 * The status changes allowed for an article now: the one rule the service enforces and the editor offers.
 * Archiving needs the article to be live (a scheduled article only once its time has passed).
 * @param {Article} article @param {number} at epoch ms
 * @returns {Transition[]}
 */
export function allowedTransitions(article, at) {
  return /** @type {Transition[]} */ (Object.keys(FROM)).filter(
    (action) => FROM[action].includes(article.status) && (action !== 'archive' || visibility(article, at) === 'listed')
  );
}

/** The date readers see: first publication, or the scheduled time of an article published by schedule. @param {Article} a */
export function displayDate(a) {
  return /** @type {string} */ (a.publishedAt ?? a.publishAt ?? a.createdAt);
}

/** Newest first by display date. @param {Article} a @param {Article} b */
const newestFirst = (a, b) => (displayDate(a) < displayDate(b) ? 1 : displayDate(a) > displayDate(b) ? -1 : 0);

/** @param {number} ms */
const iso = (ms) => new Date(ms).toISOString();

/** Generated document id: base36 time, then random base36 (contracts/cms/defs.schema.json#/$defs/id). @param {number} at */
export function newDocumentId(at) {
  const random = [...crypto.randomBytes(8)].map((b) => (b % 36).toString(36)).join('');
  return `${at.toString(36)}${random}`;
}

/** Revision document id: <articleId>.<revision as 6 digits>, so ids sort in revision order. @param {string} articleId @param {number} revision */
export function revisionId(articleId, revision) {
  return `${articleId}.${String(revision).padStart(6, '0')}`;
}

/** Drop undefined values, so an absent field is absent rather than present-and-undefined. @param {Record<string, any>} obj */
function compact(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

/** An optional editor value: an empty string means "not set". @param {unknown} v */
const optional = (v) => (v === '' || v === null ? undefined : v);

/**
 * Ajv errors as field errors: the first path segment names the field (the property for `required`).
 * @param {import('../../lib/validate.js').Validator['errors']} errors
 * @returns {FieldError[]}
 */
function contractErrors(errors) {
  /** @type {FieldError[]} */
  const out = [];
  const seen = new Set();
  for (const e of errors ?? []) {
    if (['if', 'allOf', 'anyOf', 'oneOf'].includes(e.keyword)) continue;
    const top = e.instancePath.split('/')[1] ?? '';
    const field = top || String(e.params?.missingProperty ?? e.params?.additionalProperty ?? '');
    const key = `${field}:${e.keyword}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ field, rule: 'contract', keyword: e.keyword, params: { ...e.params, path: e.instancePath } });
  }
  return out;
}

/**
 * @param {Collection} collection @param {unknown} doc
 * @returns {FieldError[]}
 */
function check(collection, doc) {
  const { validate } = COLLECTIONS[collection];
  return validate(doc) ? [] : contractErrors(validate.errors);
}

/**
 * @param {{
 *   store: ContentStore,
 *   policy: import('../../policy/cms.js').CmsPolicy,
 *   mediaPath: string,
 *   logger: import('../../lib/logger.js').Logger,
 *   now: () => number,
 * }} deps  mediaPath: the media endpoint (contracts/policy/endpoints.schema.json)
 */
export function createCms({ store, policy, mediaPath, logger, now }) {
  const ttlMs = policy.cache.publicTtlSeconds * 1000;

  /**
   * Everything the public site renders from, read in one pass.
   * @typedef {{
   *   at: number,
   *   articles: Article[],
   *   authors: Map<string, any>, categories: Map<string, any>, videos: Map<string, any>, media: Map<string, any>,
   *   settings: any | null,
   * }} Snapshot
   */
  /** @type {Snapshot | null} */
  let snapshot = null;
  /** @type {Promise<Snapshot> | null} */
  let loading = null;

  /** @returns {Promise<Snapshot>} */
  async function load() {
    const report = newContentReadReport();
    const [articles, authors, categories, videos, media, settings] = await Promise.all(
      /** @type {Collection[]} */ (['articles', 'authors', 'categories', 'videos', 'media', 'settings']).map((c) => store.list(c, { report }))
    );
    if (report.unreadable) {
      logger.warn('content documents excluded: they violate their contract', { count: report.unreadable, ids: report.unreadableIds.slice(0, 50) });
    }
    /** @param {{doc: any}[]} list */
    const byId = (list) => new Map(list.map(({ doc }) => [doc.id, doc]));
    return {
      at: now(),
      articles: articles.map(({ doc }) => doc),
      authors: byId(authors),
      categories: byId(categories),
      videos: byId(videos),
      media: byId(media),
      settings: settings.find(({ doc }) => doc.id === 'publishing')?.doc ?? null,
    };
  }

  /** The public snapshot, at most policy.cache.publicTtlSeconds old. Concurrent readers share one load. */
  async function current() {
    if (snapshot && now() - snapshot.at < ttlMs) return snapshot;
    loading ??= load().finally(() => {
      loading = null;
    });
    snapshot = await loading;
    return snapshot;
  }

  function invalidate() {
    snapshot = null;
  }

  /** @param {{contentType: string, id: string}} media */
  function mediaUrl(media) {
    return `${mediaPath}/${media.id}${policy.media.extensions[media.contentType]}`;
  }

  // ---------------------------------------------------------------- public reads

  /** Listed articles, newest first. */
  async function listed() {
    const s = await current();
    const at = now();
    return s.articles.filter((a) => visibility(a, at) === 'listed').sort(newestFirst);
  }

  /**
   * The public article at `slug`, or null when there is none the public may see.
   * @param {string} slug
   * @returns {Promise<{article: Article, visibility: Visibility} | null>}
   */
  async function bySlug(slug) {
    const s = await current();
    const article = s.articles.find((a) => a.slug === slug);
    if (!article) return null;
    const v = visibility(article, now());
    return v === 'hidden' ? null : { article, visibility: v };
  }

  /**
   * Listed articles matching every search word (title, summary, body, tags), a topic (tag) and a category,
   * newest first, one page at a time.
   * @param {{q?: string, tag?: string, category?: string, page?: number}} query
   */
  async function search({ q, tag, category, page = 1 }) {
    const all = await listed();
    const terms = (q ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, policy.listing.searchMaxTerms);
    const matches = all.filter((a) => {
      if (tag && !a.tags.includes(tag)) return false;
      if (category && a.category !== category) return false;
      if (!terms.length) return true;
      const text = `${a.title}\n${a.summary}\n${a.body}\n${a.tags.join(' ')}`.toLowerCase();
      return terms.every((t) => text.includes(t));
    });
    const size = policy.listing.pageSize;
    const pages = Math.max(1, Math.ceil(matches.length / size));
    const p = Math.min(Math.max(1, page), pages);
    return { items: matches.slice((p - 1) * size, p * size), total: matches.length, page: p, pages };
  }

  /** Topics in use by listed articles, most used first. */
  async function topics() {
    const counts = new Map();
    for (const a of await listed()) for (const t of a.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([tag, count]) => ({ tag, count }));
  }

  /**
   * Listed articles most related to `article`: same category, then shared topics, then recency.
   * @param {Article} article
   */
  async function related(article) {
    const score = (/** @type {Article} */ a) => (article.category && a.category === article.category ? 3 : 0) + a.tags.filter((t) => article.tags.includes(t)).length * 2;
    return (await listed())
      .filter((a) => a.id !== article.id)
      .map((a) => ({ a, s: score(a) }))
      .filter(({ s }) => s > 0)
      .sort((x, y) => y.s - x.s || newestFirst(x.a, y.a))
      .slice(0, policy.listing.relatedCount)
      .map(({ a }) => a);
  }

  /** Every video, newest recording first, each with the listed articles that feature it. */
  async function videos() {
    const s = await current();
    const live = await listed();
    return [...s.videos.values()]
      .sort((a, b) => String(b.recordedAt ?? b.createdAt).localeCompare(String(a.recordedAt ?? a.createdAt)))
      .map((video) => ({ video, articles: live.filter((a) => a.videos.includes(video.id)) }));
  }

  /**
   * Everything the article view renders (src/views/pages/article.js receives it as ctx.data, from public
   * delivery and from the editor's preview alike), resolved from the article's references. Missing
   * references are left out rather than rendered broken.
   * @param {Article} article
   * @param {{visibility: Visibility, preview?: boolean}} opts  preview reads fresh content (the editor's latest save)
   */
  async function articleView(article, { visibility: v, preview = false }) {
    const s = preview ? await load() : await current();
    const mediaIds = new Set([article.heroImage?.mediaId, article.seo.image?.mediaId, ...(article.body.match(/\b[a-f0-9]{24}\b/g) ?? [])].filter(Boolean));
    /** @type {Record<string, any>} */
    const media = {};
    for (const id of mediaIds) {
      const doc = s.media.get(id);
      if (doc) media[doc.id] = { ...doc, url: mediaUrl(doc) };
    }
    return {
      article,
      visibility: v,
      preview,
      authors: article.authors.map((id) => s.authors.get(id)).filter(Boolean),
      category: (article.category && s.categories.get(article.category)) || null,
      videos: article.videos.map((id) => s.videos.get(id)).filter(Boolean),
      media,
      related: preview ? [] : await related(article),
      channel: s.settings?.youtubeChannel ?? null,
    };
  }

  /** Authors, categories, videos, media and settings, for rendering references. */
  async function taxonomy() {
    const { authors, categories, videos: v, media, settings } = await current();
    return { authors, categories, videos: v, media, settings };
  }

  /**
   * Media bytes and metadata by id; null when either is missing.
   * @param {string} id
   */
  async function mediaFile(id) {
    if (!/^[a-f0-9]{24}$/.test(id)) return null;
    const meta = await store.get('media', id);
    if (!meta) return null;
    const bin = await store.getBinary(id);
    return bin ? { media: meta.doc, bytes: bin.bytes, etag: bin.etag } : null;
  }

  // ---------------------------------------------------------------- editor reads

  /** Every article (any status), most recently updated first, with its current visibility. Always fresh. */
  async function adminArticles() {
    const report = newContentReadReport();
    const list = (await store.list('articles', { report })).map(({ doc }) => /** @type {Article} */ (doc));
    const at = now();
    return {
      articles: list.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).map((article) => ({ article, visibility: visibility(article, at) })),
      unreadable: report.unreadable,
    };
  }

  /** @param {string} id */
  async function adminArticle(id) {
    const found = await store.get('articles', id);
    return found ? /** @type {Article} */ (found.doc) : null;
  }

  /** Newest revisions of an article first. @param {string} id */
  async function revisions(id) {
    const list = await store.list('revisions', { prefix: `${id}.` });
    return list.map(({ doc }) => doc).reverse().slice(0, policy.admin.revisionsLimit);
  }

  /** @param {string} id @param {number} revision */
  async function revision(id, revision) {
    const found = await store.get('revisions', revisionId(id, revision));
    return found?.doc ?? null;
  }

  /**
   * Every document of a collection (authors, categories, videos, media), fresh.
   * @param {'authors'|'categories'|'videos'|'media'} collection
   */
  async function adminList(collection) {
    return (await store.list(collection)).map(({ doc }) => doc);
  }

  /** @param {'authors'|'categories'|'videos'|'media'|'settings'} collection @param {string} id */
  async function adminGet(collection, id) {
    return (await store.get(collection, id))?.doc ?? null;
  }

  // ---------------------------------------------------------------- writes

  /**
   * Cross-document rules for an article about to be written.
   * @param {Article} next @param {Article | null} prev
   * @returns {Promise<FieldError[]>}
   */
  async function articleRules(next, prev) {
    /** @type {FieldError[]} */
    const errors = [];
    const all = (await store.list('articles')).map(({ doc }) => /** @type {Article} */ (doc));
    if (all.some((a) => a.id !== next.id && a.slug === next.slug)) errors.push({ field: 'slug', rule: 'unique' });
    if (prev?.publishedAt && prev.slug !== next.slug) errors.push({ field: 'slug', rule: 'frozen', params: { slug: prev.slug } });
    const exists = async (/** @type {Collection} */ c, /** @type {string} */ id) => Boolean(await store.get(c, id));
    if (next.category && !(await exists('categories', next.category))) errors.push({ field: 'category', rule: 'unknown', params: { id: next.category } });
    for (const id of next.authors ?? []) if (!(await exists('authors', id))) errors.push({ field: 'authors', rule: 'unknown', params: { id } });
    for (const id of next.videos ?? []) if (!(await exists('videos', id))) errors.push({ field: 'videos', rule: 'unknown', params: { id } });
    if (next.heroImage && !(await exists('media', next.heroImage.mediaId))) errors.push({ field: 'heroImage', rule: 'unknown', params: { id: next.heroImage.mediaId } });
    if (next.seo?.image && !(await exists('media', next.seo.image.mediaId))) errors.push({ field: 'seo', rule: 'unknown', params: { id: next.seo.image.mediaId } });
    for (const m of (next.body ?? '').matchAll(VIDEO_LINE)) {
      if (!(next.videos ?? []).includes(m[1])) errors.push({ field: 'body', rule: 'placement', params: { id: m[1] } });
    }
    return errors;
  }

  /**
   * Validate, apply the cross-document rules, write the article (conditionally on the etag read) and its
   * revision snapshot.
   * @param {Article} next @param {{article: Article, etag: string} | null} prev
   * @param {'create'|'save'|'publish'|'schedule'|'unpublish'|'archive'|'restore'} action
   * @param {{actor: Actor, restoredFrom?: number}} meta
   * @returns {Promise<Result<Article>>}
   */
  async function writeArticle(next, prev, action, meta) {
    const contract = check('articles', next);
    const rules = await articleRules(next, prev?.article ?? null);
    if (contract.length || rules.length) return { ok: false, errors: [...contract, ...rules] };
    try {
      await store.put('articles', next.id, next, { ifMatch: prev ? prev.etag : null });
    } catch (err) {
      if (err instanceof ContentConflictError) return { ok: false, conflict: true };
      throw err;
    }
    invalidate();
    const snapshotDoc = compact({ id: revisionId(next.id, next.revision), articleId: next.id, revision: next.revision, action, at: next.updatedAt, by: meta.actor, restoredFrom: meta.restoredFrom, article: next });
    try {
      await store.put('revisions', snapshotDoc.id, snapshotDoc, { ifMatch: null });
    } catch (err) {
      // The article is written; only its history entry is missing. Never fail the editor's save for it.
      logger.error('article revision snapshot failed', { articleId: next.id, revision: next.revision, ...errorFields(err) });
    }
    logger.info('article written', { articleId: next.id, revision: next.revision, action, status: next.status, by: actorLabel(meta.actor) });
    return { ok: true, value: next };
  }

  /** @param {string} id @param {number} expectedRevision */
  async function loadForWrite(id, expectedRevision) {
    const found = await store.get('articles', id);
    if (!found) return /** @type {const} */ ({ notFound: true });
    const article = /** @type {Article} */ (found.doc);
    if (article.revision !== expectedRevision) return /** @type {const} */ ({ conflict: true });
    return { prev: { article, etag: found.etag } };
  }

  /** @param {ArticleInput} input */
  function editable(input) {
    return {
      slug: input.slug,
      kind: input.kind,
      title: input.title,
      summary: input.summary,
      body: input.body ?? '',
      category: optional(input.category),
      tags: input.tags ?? [],
      authors: input.authors ?? [],
      heroImage: optional(input.heroImage),
      videos: input.videos ?? [],
      seo: compact(Object.fromEntries(Object.entries(input.seo ?? {}).map(([k, v]) => [k, optional(v)]))),
    };
  }

  /**
   * A new draft.
   * @param {ArticleInput} input @param {{actor: Actor}} meta
   * @returns {Promise<Result<Article>>}
   */
  async function createArticle(input, { actor }) {
    const at = iso(now());
    const next = /** @type {Article} */ (compact({ ...editable(input), id: newDocumentId(now()), status: 'draft', createdAt: at, updatedAt: at, updatedBy: actor, revision: 1 }));
    return writeArticle(next, null, 'create', { actor });
  }

  /**
   * Save an edit. The status is kept: editing a published article updates it live.
   * @param {string} id @param {ArticleInput} input @param {{actor: Actor, revision: number}} meta
   * @returns {Promise<Result<Article>>}
   */
  async function saveArticle(id, input, { actor, revision: expected }) {
    const loaded = await loadForWrite(id, expected);
    if (!('prev' in loaded)) return { ok: false, ...loaded };
    const { article: p } = loaded.prev;
    const next = /** @type {Article} */ (
      compact({ ...editable(input), id, status: p.status, publishAt: p.publishAt, publishedAt: p.publishedAt, createdAt: p.createdAt, updatedAt: iso(now()), updatedBy: actor, revision: p.revision + 1 })
    );
    return writeArticle(next, loaded.prev, 'save', { actor });
  }

  /**
   * Change an article's status.
   *   publish    live now; publishedAt is set on first publication and kept afterwards
   *   schedule   live at `publishAt` (must be in the future)
   *   unpublish  back to draft; the URL stops resolving, the slug stays reserved and frozen
   *   archive    off listings, the permanent URL keeps working
   * @param {string} id @param {Transition} action
   * @param {{actor: Actor, revision: number, publishAt?: string}} meta
   * @returns {Promise<Result<Article>>}
   */
  async function transition(id, action, { actor, revision: expected, publishAt }) {
    const loaded = await loadForWrite(id, expected);
    if (!('prev' in loaded)) return { ok: false, ...loaded };
    const p = loaded.prev.article;
    const at = now();
    if (!allowedTransitions(p, at).includes(action)) return { ok: false, errors: [{ field: 'status', rule: 'state', params: { status: p.status, action } }] };
    if (action === 'schedule' && !(publishAt && Date.parse(publishAt) > at)) return { ok: false, errors: [{ field: 'publishAt', rule: 'past' }] };
    const status = /** @type {const} */ ({ publish: 'published', schedule: 'scheduled', unpublish: 'draft', archive: 'archived' })[action];
    const firstPublished = p.publishedAt ?? (action === 'publish' ? iso(at) : action === 'archive' ? p.publishAt : undefined);
    const next = /** @type {Article} */ (
      compact({ ...p, status, publishAt: action === 'schedule' ? new Date(/** @type {string} */ (publishAt)).toISOString() : undefined, publishedAt: firstPublished, updatedAt: iso(at), updatedBy: actor, revision: p.revision + 1 })
    );
    return writeArticle(next, loaded.prev, action, { actor });
  }

  /**
   * Restore the editable content of an earlier revision as a new revision. The status, dates and slug lock
   * stay as they are now: restoring never publishes or unpublishes anything by itself.
   * @param {string} id @param {number} from @param {{actor: Actor, revision: number}} meta
   * @returns {Promise<Result<Article>>}
   */
  async function restoreRevision(id, from, { actor, revision: expected }) {
    const old = await revision(id, from);
    if (!old) return { ok: false, notFound: true };
    const loaded = await loadForWrite(id, expected);
    if (!('prev' in loaded)) return { ok: false, ...loaded };
    const p = loaded.prev.article;
    const next = /** @type {Article} */ (
      compact({ ...editable(old.article), id, status: p.status, publishAt: p.publishAt, publishedAt: p.publishedAt, createdAt: p.createdAt, updatedAt: iso(now()), updatedBy: actor, revision: p.revision + 1 })
    );
    return writeArticle(next, loaded.prev, 'restore', { actor, restoredFrom: from });
  }

  /**
   * Create or update an author, category or video. `create` refuses an id in use; an update keeps
   * createdAt. Settings use the single id `publishing`.
   * @param {'authors'|'categories'|'videos'|'settings'} collection
   * @param {Record<string, any>} input  the document's editable fields, including `id`
   * @param {{actor: Actor, create: boolean}} meta
   * @returns {Promise<Result<any>>}
   */
  async function saveEntity(collection, input, { actor, create }) {
    const at = iso(now());
    const id = collection === 'settings' ? 'publishing' : String(input.id ?? '');
    const prev = id ? await store.get(collection, id).catch(() => null) : null;
    if (create && prev) return { ok: false, errors: [{ field: 'id', rule: 'unique' }] };
    if (!create && !prev) return { ok: false, notFound: true };
    const doc = compact({ ...Object.fromEntries(Object.entries(input).map(([k, v]) => [k, optional(v)])), id, ...(collection === 'settings' ? {} : { createdAt: prev?.doc.createdAt ?? at }), updatedAt: at, updatedBy: actor });
    const errors = check(collection, doc);
    if (errors.length) return { ok: false, errors };
    if (doc.avatar && !(await store.get('media', doc.avatar.mediaId))) return { ok: false, errors: [{ field: 'avatar', rule: 'unknown', params: { id: doc.avatar.mediaId } }] };
    if (doc.thumbnail && !(await store.get('media', doc.thumbnail.mediaId))) return { ok: false, errors: [{ field: 'thumbnail', rule: 'unknown', params: { id: doc.thumbnail.mediaId } }] };
    try {
      await store.put(collection, id, doc, { ifMatch: prev ? prev.etag : null });
    } catch (err) {
      if (err instanceof ContentConflictError) return { ok: false, conflict: true };
      throw err;
    }
    invalidate();
    logger.info('content document written', { collection, docId: id, by: actorLabel(actor) });
    return { ok: true, value: doc };
  }

  /**
   * Articles that reference a document (an author, category, video or media item).
   * @param {'authors'|'categories'|'videos'|'media'} collection @param {string} id
   */
  async function referencedBy(collection, id) {
    const all = (await store.list('articles')).map(({ doc }) => /** @type {Article} */ (doc));
    const uses = {
      authors: (/** @type {Article} */ a) => a.authors.includes(id),
      categories: (/** @type {Article} */ a) => a.category === id,
      videos: (/** @type {Article} */ a) => a.videos.includes(id),
      media: (/** @type {Article} */ a) => a.heroImage?.mediaId === id || a.seo.image?.mediaId === id || a.body.includes(id),
    }[collection];
    return all.filter(uses).map((a) => a.id);
  }

  /**
   * Delete an author, category, video or media item that no article references.
   * @param {'authors'|'categories'|'videos'|'media'} collection @param {string} id @param {{actor: Actor}} meta
   * @returns {Promise<Result<null>>}
   */
  async function deleteEntity(collection, id, { actor }) {
    if (!(await store.get(collection, id))) return { ok: false, notFound: true };
    const articles = await referencedBy(collection, id);
    if (articles.length) return { ok: false, errors: [{ field: 'id', rule: 'inUse', params: { articles } }] };
    await store.remove(collection, id);
    // Media bytes go with their metadata; the bytes are removed second so a failure leaves only an orphan blob, never a dangling document.
    if (collection === 'media') await store.removeBinary(id);
    invalidate();
    logger.info('content document deleted', { collection, docId: id, by: actorLabel(actor) });
    return { ok: true, value: null };
  }

  /**
   * Store an uploaded image. The type comes from the bytes; the id is the content hash, so uploading the
   * same file twice returns the existing item.
   * @param {{bytes: Buffer, filename: string, alt: string}} upload @param {{actor: Actor}} meta
   * @returns {Promise<Result<any>>}
   */
  async function uploadMedia({ bytes, filename, alt }, { actor }) {
    if (bytes.length > policy.media.maxBytes) return { ok: false, errors: [{ field: 'file', rule: 'tooLarge', params: { maxBytes: policy.media.maxBytes } }] };
    const image = bytes.length ? sniffImage(bytes) : null;
    if (!image) return { ok: false, errors: [{ field: 'file', rule: 'type' }] };
    const id = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 24);
    const existing = await store.get('media', id);
    if (existing) return { ok: true, value: existing.doc };
    const safeName = filename.replace(/[^A-Za-z0-9._ -]/g, '').slice(-120).trim() || `upload${policy.media.extensions[image.contentType]}`;
    const doc = compact({ id, contentType: image.contentType, bytes: bytes.length, width: image.width, height: image.height, filename: safeName, alt, createdAt: iso(now()), updatedBy: actor });
    const errors = check('media', doc);
    if (errors.length) return { ok: false, errors };
    await store.putBinary(id, bytes, image.contentType);
    await store.put('media', id, doc);
    invalidate();
    logger.info('media uploaded', { docId: id, contentType: image.contentType, bytes: bytes.length, by: actorLabel(actor) });
    return { ok: true, value: doc };
  }

  return {
    mediaUrl,
    invalidate,
    // public
    listed,
    bySlug,
    search,
    topics,
    related,
    videos,
    articleView,
    taxonomy,
    mediaFile,
    // editor
    adminArticles,
    adminArticle,
    revisions,
    revision,
    adminList,
    adminGet,
    createArticle,
    saveArticle,
    transition,
    restoreRevision,
    saveEntity,
    deleteEntity,
    uploadMedia,
    referencedBy,
  };
}

export { ContentContractError };

/** @typedef {ReturnType<typeof createCms>} Cms */
