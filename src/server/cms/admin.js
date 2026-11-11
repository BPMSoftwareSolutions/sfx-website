// @ts-check
/**
 * The content-management interface under the adminContent endpoint: authenticated editors create,
 * preview, publish, schedule, update, unpublish and archive articles, browse and restore revisions,
 * manage authors, categories, videos, media and publishing settings, and capture estate readings. Every
 * change goes through the publishing service (./service.js) or the readings service (./readings.js); this
 * module never touches the content store, and never sees an API answer: a capture hands the readings
 * service the editor's bearer (editorBearer, from the sealed session) and shows only its disposition.
 *
 * Every request: admin enabled (else 404), method guard, the admin gate (the `content` role, Basic or a
 * signed-in SideFX identity, the lockout shared with /admin, X-Robots-Tag), private caching. Every page shows
 * who is signed in (`viewer`), and every write records them (actorOf: a Basic user name as before, or a
 * SideFX identity). Every POST, in this order: same-origin (Origin, else
 * Referer, must be present and match) -> content type -> bounded body -> signed form token bound to the
 * signed-in editor -> the post's input contract (contracts/cms/input/) -> mapping to service input.
 * Successful writes redirect (303, Post/Redirect/Get) with a notice code from the editor's query contract.
 * Page titles come from injected copy; every other string is the views' (src/views/pages/admin-content*.js).
 */
import { firstHeader, readBody } from '../../lib/http.js';
import { isSameOrigin } from '../../lib/security.js';
import { readQuery } from '../../lib/validate.js';
import { multipartBoundary, parseMultipart } from '../../lib/multipart.js';
import { editorPaths, RESERVED_ID } from '../../lib/editor-paths.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { schemas as inputSchemas, validators as inputValidators } from '../../generated/cms-input.js';
import { allowedTransitions, visibility } from './service.js';
import { actorOf, viewerKey } from '../viewer.js';

/** @typedef {import('../viewer.js').Viewer} Viewer */

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('./service.js').Article} Article */
/** @typedef {import('./service.js').FieldError} FieldError */
/** @typedef {import('../../lib/editor-paths.js').EditorRoute} EditorRoute */
/** @typedef {import('../../lib/editor-paths.js').EntitySection} EntitySection */
/** @typedef {'publish'|'schedule'|'unpublish'|'archive'} Transition */
/** @typedef {{title: string, description: string}} PageCopy */

/** The status changes the editor offers: exactly the ones the service allows (one rule, in service.js). */
export const offeredTransitions = allowedTransitions;

/** Notice code after each kind of successful article write (contracts/query/editor.schema.json). */
const NOTICE_AFTER = /** @type {const} */ ({ save: 'saved', publish: 'published', schedule: 'scheduled', unpublish: 'unpublished', archive: 'archived' });

/** Input contract of each entity section's form (contracts/cms/input/<name>.schema.json). */
const ENTITY_INPUT = /** @type {const} */ ({ authors: 'author', categories: 'category', videos: 'video' });

/** Copy key of each entity page (src/content/cms-admin.json `pages`). */
const ENTITY_PAGES = /** @type {const} */ ({
  authors: { list: 'authors', new: 'authorNew', edit: 'authorEdit' },
  categories: { list: 'categories', new: 'categoryNew', edit: 'categoryEdit' },
  videos: { list: 'videos', new: 'videoNew', edit: 'videoEdit' },
});

/** Drop undefined values (view data is checked against its contract, where a present-but-undefined key is not absent). @param {Record<string, any>} o */
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** @param {unknown} v */
const trim = (v) => (typeof v === 'string' ? v.trim() : '');

/** Browsers post textarea line breaks as CRLF; documents store LF. @param {unknown} v */
const lines = (v) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : '');

/** Comma- or newline-separated slugs, lower-cased, de-duplicated, in order. @param {unknown} v */
const slugList = (v) => [...new Set(trim(v).split(/[,\n]/).map((s) => s.trim().toLowerCase()).filter(Boolean))];

/** A datetime-local value (YYYY-MM-DDTHH:MM[:SS]) read as UTC, as an ISO timestamp; undefined when it is not one. @param {unknown} v */
function utcFromLocal(v) {
  const value = trim(v);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) return undefined;
  const ms = Date.parse(`${value.length === 16 ? `${value}:00` : value}Z`);
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString();
}

/**
 * A YouTube video id from what an editor pastes: the id itself, or a youtube.com / youtu.be link.
 * Anything else is returned as typed, so the video contract refuses it next to the field.
 * @param {unknown} v
 */
export function youtubeIdFrom(v) {
  const value = trim(v);
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
  let url;
  try {
    url = new URL(value);
  } catch {
    return value;
  }
  const host = url.hostname.replace(/^(?:www|m)\./, '');
  const id = host === 'youtu.be' ? url.pathname.slice(1) : host === 'youtube.com' || host === 'youtube-nocookie.com' ? (url.searchParams.get('v') ?? url.pathname.split('/')[2] ?? '') : '';
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : value;
}

/**
 * The editable fields of an article, in a fixed order, for "did the form change anything" comparisons.
 * @param {Partial<import('./service.js').ArticleInput>} a
 */
function editableKey(a) {
  return JSON.stringify([
    a.slug, a.kind, a.title, a.summary, a.body ?? '', a.category ?? null, a.tags ?? [], a.authors ?? [],
    a.heroImage ? [a.heroImage.mediaId, a.heroImage.alt] : null, a.videos ?? [],
    a.seo?.title ?? null, a.seo?.description ?? null, a.seo?.image ? [a.seo.image.mediaId, a.seo.image.alt] : null, a.seo?.noindex ?? null,
  ]);
}

/**
 * @param {{
 *   config: {siteUrl: string | null},
 *   gate: import('../admin-auth.js').AdminGate,
 *   cms: import('./service.js').Cms,
 *   http: import('../../lib/http.js').Http,
 *   renderer: import('../render.js').Renderer,
 *   respond: import('../respond.js').Responder,
 *   logger: import('../../lib/logger.js').Logger,
 *   tokens: ReturnType<typeof import('../../lib/form-token.js').createFormTokens>,
 *   policy: import('../../policy/cms.js').CmsPolicy,
 *   endpoints: {adminContent: string},
 *   articlesPath: string | null,
 *   copy: {pages: Record<string, PageCopy>},
 *   protocol: {badRequest: {title: string, text: string}, forbidden: {title: string, text: string}, unsupportedEncoding: {title: string, text: string}},
 *   now: () => number,
 *   signOutForm: (viewer: import('../viewer.js').Viewer) => {action: string, token: string} | undefined,
 *   readings: import('./readings.js').Readings,
 *   editorBearer: (req: import('node:http').IncomingMessage) => string | null,
 * }} deps  articlesPath: the registered page listing the articles collection (its items live below it), if any.
 *   signOutForm: the sign-out form every editor page shows its viewer (src/server/viewer.js createSignOutForm).
 *   readings: estate readings (src/server/cms/readings.js), captured with the editor's own SideFX session.
 *   editorBearer: the signed-in editor's API bearer, read from their sealed session after the gate admitted the
 *   request; null for a viewer without a SideFX session. It never reaches a view, a URL or a log (plan H5).
 */
export function createCmsAdmin({ config, gate, cms, http, renderer, respond, logger, tokens, policy, endpoints, articlesPath, copy, protocol, now, signOutForm, readings, editorBearer }) {
  const paths = editorPaths(endpoints.adminContent);
  const privateHeaders = () => ({ 'Cache-Control': http.cacheControl.private });
  /** Upload posts: the upload contract's fields plus the file part. */
  const maxUploadParts = Object.keys(/** @type {any} */ (inputSchemas).upload.properties ?? {}).length + 1;

  /** Form tokens are bound to the viewer who rendered the form (a Basic viewer by user name, as before). @param {Viewer} viewer */
  const formId = (viewer) => `cms-editor|${viewerKey(viewer)}`;

  /** The viewer of each request the gate admitted (set once, in the entry below), for the page chrome. @type {WeakMap<Req, Viewer>} */
  const viewers = new WeakMap();

  /**
   * Who is signed in, as every editor page shows it (contracts/identity/view.schema.json viewer): never a
   * credential, only the name, the roles and the sign-out form when the viewer holds a session.
   * @param {Req} req
   */
  function viewerContext(req) {
    const viewer = /** @type {Viewer} */ (viewers.get(req));
    const signOut = signOutForm(viewer);
    return { kind: viewer.kind, name: viewer.name, roles: [...viewer.roles], ...(signOut ? { signOut } : {}) };
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url
   * @param {string} key view key @param {string} pageName copy key in `pages` @param {Record<string, any>} data
   * @param {number} [status] @param {{title?: string, description?: string}} [override]
   */
  function render(req, res, url, key, pageName, data, status = 200, override = {}) {
    const p = copy.pages[pageName];
    const page = { path: url.pathname, key, title: override.title ?? p.title, description: override.description ?? p.description, sitemap: false, noindex: true };
    return renderer.renderPage(req, res, url, page, { data: compact(data), viewer: viewerContext(req) }, status, privateHeaders());
  }

  /** @param {Res} res @param {string} path @param {string} notice */
  const done = (res, path, notice) => http.redirect(res, 303, paths.withQuery(path, { notice }));

  /** @param {Req} req @param {string} slug */
  const publicUrl = (req, slug) => (articlesPath && slug ? `${renderer.origin(req)}${articlesPath}/${slug}` : null);

  async function mediaOptions() {
    const media = /** @type {any[]} */ (await cms.adminList('media'));
    return media.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((m) => ({ media: m, url: cms.mediaUrl(m) }));
  }

  async function articleOptions() {
    /** @param {any} a @param {any} b */
    const byName = (a, b) => String(a.name ?? a.title).localeCompare(String(b.name ?? b.title));
    const [authors, categories, videos, media] = await Promise.all([cms.adminList('authors'), cms.adminList('categories'), cms.adminList('videos'), mediaOptions()]);
    return { authors: authors.sort(byName), categories: categories.sort(byName), videos: videos.sort(byName), media };
  }

  // ------------------------------------------------------------------ POST pipeline

  /**
   * The checks every editor POST passes before its handler sees it. Sends the refusal itself and returns
   * null; otherwise the post as the input contract accepted it.
   * @param {Req} req @param {Res} res @param {Viewer} viewer
   * @param {string | ((fields: Map<string, string[]>) => string)} choose  the input contract, or how to pick it from
   *        the posted fields (a form whose buttons post different intents)
   * @param {'form'|'upload'} kind
   * @returns {Promise<{contract: string, input: Record<string, any>, files: import('../../lib/multipart.js').FilePart[], expired: boolean} | null>}
   */
  async function readPost(req, res, viewer, choose, kind) {
    const source = firstHeader(req.headers.origin) || firstHeader(req.headers.referer);
    if (!source || !isSameOrigin(req, config.siteUrl)) {
      req.resume();
      logger.warn('editor post rejected: not same-origin', { path: (req.url ?? '').split('?')[0] });
      respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);
      return null;
    }
    const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    const boundary = kind === 'upload' ? multipartBoundary(req.headers['content-type']) : null;
    if (kind === 'upload' ? !boundary : type !== 'application/x-www-form-urlencoded') {
      req.resume();
      respond.sendSimple(req, res, 415, protocol.unsupportedEncoding.title, protocol.unsupportedEncoding.text);
      return null;
    }
    const body = await readBody(req, kind === 'upload' ? policy.admin.uploadBodyBytes : policy.admin.formBodyBytes);
    /** @type {Map<string, string[]>} */
    let fields;
    /** @type {import('../../lib/multipart.js').FilePart[]} */
    let files = [];
    if (boundary) {
      ({ fields, files } = parseMultipart(body, boundary, { maxParts: maxUploadParts }));
    } else {
      fields = new Map();
      for (const [k, v] of new URLSearchParams(body.toString('utf8'))) fields.set(k, [...(fields.get(k) ?? []), v]);
    }

    const token = tokens.verify(fields.get('_token')?.[0] ?? '', formId(viewer));
    if (!token.ok && token.reason !== 'expired') {
      logger.warn('editor post rejected: form token', { reason: token.reason });
      respond.sendSimple(req, res, 403, protocol.forbidden.title, protocol.forbidden.text);
      return null;
    }

    // Repeated fields become arrays exactly where the input contract declares an array.
    const contract = typeof choose === 'function' ? choose(fields) : choose;
    const schema = /** @type {any} */ (inputSchemas)[contract];
    /** @type {Record<string, any>} */
    const input = {};
    for (const [name, values] of fields) input[name] = schema.properties?.[name]?.type === 'array' ? values : values[0];
    const validate = /** @type {any} */ (inputValidators)[contract];
    if (!validate(input)) {
      logger.warn('editor post rejected: violates its input contract', { contract, problems: (validate.errors ?? []).slice(0, 5).map((/** @type {any} */ e) => `${e.instancePath || '(root)'} ${e.keyword}`) });
      respond.sendSimple(req, res, 400, protocol.badRequest.title, protocol.badRequest.text);
      return null;
    }
    return { contract, input, files, expired: !token.ok };
  }

  /**
   * The details of a refused service result.
   * @param {import('./service.js').Result<any>} result
   * @returns {{errors?: FieldError[], conflict?: true, notFound?: true}}
   */
  const refusalOf = (result) => /** @type {any} */ (result);

  /** @type {FieldError} */
  const EXPIRED = { field: '', rule: 'expired' };

  // ------------------------------------------------------------------ articles

  /** @param {Article} a */
  function valuesFromArticle(a) {
    return {
      slug: a.slug,
      kind: a.kind,
      title: a.title,
      summary: a.summary,
      body: a.body,
      category: a.category ?? '',
      tags: a.tags.join(', '),
      authors: a.authors,
      heroImage: a.heroImage?.mediaId ?? '',
      heroAlt: a.heroImage?.alt ?? '',
      videos: a.videos,
      seoTitle: a.seo.title ?? '',
      seoDescription: a.seo.description ?? '',
      seoImage: a.seo.image?.mediaId ?? '',
      seoNoindex: Boolean(a.seo.noindex),
      publishAt: a.publishAt ? a.publishAt.slice(0, 16) : '',
    };
  }

  /** What was posted, as the form shows it again. @param {Record<string, any>} p */
  function valuesFromPost(p) {
    return {
      slug: p.slug ?? '',
      kind: p.kind ?? 'article',
      title: p.title ?? '',
      summary: p.summary ?? '',
      body: lines(p.body),
      category: p.category ?? '',
      tags: p.tags ?? '',
      authors: p.authors ?? [],
      heroImage: p.heroImage ?? '',
      heroAlt: p.heroAlt ?? '',
      videos: p.videos ?? [],
      seoTitle: p.seoTitle ?? '',
      seoDescription: p.seoDescription ?? '',
      seoImage: p.seoImage ?? '',
      seoNoindex: p.seoNoindex === 'on',
      publishAt: p.publishAt ?? '',
    };
  }

  const EMPTY_ARTICLE = valuesFromPost({});

  /**
   * The posted form as publishing-service input. Alternative text left empty falls back to the media
   * item's default text.
   * @param {Record<string, any>} p @param {Map<string, any>} mediaById
   * @returns {import('./service.js').ArticleInput}
   */
  function articleInput(p, mediaById) {
    /** @param {string} id @param {unknown} alt */
    const image = (id, alt) => (id ? { mediaId: id, alt: trim(alt) || mediaById.get(id)?.alt || '' } : undefined);
    return /** @type {any} */ ({
      slug: trim(p.slug),
      kind: p.kind ?? 'article',
      title: trim(p.title),
      summary: trim(p.summary),
      body: lines(p.body),
      category: p.category || undefined,
      tags: slugList(p.tags),
      authors: p.authors ?? [],
      heroImage: image(p.heroImage, p.heroAlt),
      videos: p.videos ?? [],
      seo: compact({ title: trim(p.seoTitle) || undefined, description: trim(p.seoDescription) || undefined, image: image(p.seoImage, ''), noindex: p.seoNoindex === 'on' ? true : undefined }),
    });
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url
   * @param {{article?: Article, values: Record<string, any>, errors?: FieldError[], conflict?: boolean, notice?: string, token: string}} state
   * @param {number} [status]
   */
  async function renderArticle(req, res, url, state, status = 200) {
    const a = state.article;
    const data = {
      section: 'articles',
      mode: a ? 'edit' : 'new',
      notice: state.notice,
      token: state.token,
      values: state.values,
      errors: state.errors ?? [],
      conflict: state.conflict ?? false,
      transitions: a ? offeredTransitions(a, now()) : [],
      publicUrl: publicUrl(req, a?.slug ?? ''),
      article: a,
      visibility: a ? visibility(a, now()) : undefined,
      options: await articleOptions(),
    };
    return render(req, res, url, 'admin-content-article', a ? 'articleEdit' : 'articleNew', data, status, a ? { title: a.title } : {});
  }

  /**
   * A refused write, shown on the form with what was posted.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer
   * @param {import('./service.js').Result<any>} result  a refusal (ok false)
   * @param {Record<string, any>} p @param {Article | undefined} article  the stored article (after any partial save)
   * @param {string} [notice]
   */
  function refusedArticle(req, res, url, viewer, result, p, article, notice) {
    const refusal = refusalOf(result);
    if (refusal.notFound) return renderer.notFound(req, res, url);
    const state = { article, values: valuesFromPost(p), token: tokens.issue(formId(viewer)), notice };
    if (refusal.conflict) return renderArticle(req, res, url, { ...state, conflict: true }, 409);
    return renderArticle(req, res, url, { ...state, errors: refusal.errors ?? [] }, 422);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string | null} id null: a new article */
  async function postArticle(req, res, url, viewer, id) {
    const post = await readPost(req, res, viewer, 'article', 'form');
    if (!post) return;
    const p = post.input;
    const current = id ? await cms.adminArticle(id) : null;
    if (id && !current) return renderer.notFound(req, res, url);
    if (post.expired) return renderArticle(req, res, url, { article: current ?? undefined, values: valuesFromPost(p), errors: [EXPIRED], token: tokens.issue(formId(viewer)) }, 422);

    const mediaById = new Map((await cms.adminList('media')).map((m) => [m.id, m]));
    const input = articleInput(p, mediaById);
    /** @type {'save'|Transition} */
    const intent = p.intent;
    let article = current;
    if (!article) {
      const created = await cms.createArticle(input, { actor: actorOf(viewer) });
      if (!created.ok) return refusedArticle(req, res, url, viewer, created, p, undefined);
      article = created.value;
    } else if (intent === 'save' || editableKey(article) !== editableKey(input)) {
      const saved = await cms.saveArticle(article.id, input, { actor: actorOf(viewer), revision: Number(p.revision ?? 0) });
      if (!saved.ok) return refusedArticle(req, res, url, viewer, saved, p, article);
      article = saved.value;
    } else if (Number(p.revision ?? 0) !== article.revision) {
      return refusedArticle(req, res, url, viewer, { ok: false, conflict: true }, p, article);
    }
    if (intent !== 'save') {
      const changed = await cms.transition(article.id, intent, { actor: actorOf(viewer), revision: article.revision, publishAt: utcFromLocal(p.publishAt) });
      // The edit may already be saved: the form then shows the saved article with the transition's refusal.
      if (!changed.ok) return refusedArticle(req, res, url, viewer, changed, p, article, article.revision !== current?.revision ? (current ? 'saved' : 'created') : undefined);
      article = changed.value;
    }
    return done(res, paths.article(article.id), current ? NOTICE_AFTER[intent] : intent === 'save' ? 'created' : NOTICE_AFTER[intent]);
  }

  // ------------------------------------------------------------------ entities (authors, categories, videos)

  /** @param {EntitySection} section @param {any} [doc] */
  function entityValues(section, doc) {
    const d = doc ?? {};
    if (section === 'authors') {
      return {
        id: d.id ?? '',
        name: d.name ?? '',
        role: d.role ?? '',
        bio: d.bio ?? '',
        avatar: d.avatar?.mediaId ?? '',
        avatarAlt: d.avatar?.alt ?? '',
        links: (d.links ?? []).map((/** @type {{label: string, url: string}} */ l) => `${l.label} | ${l.url}`).join('\n'),
      };
    }
    if (section === 'categories') return { id: d.id ?? '', name: d.name ?? '', description: d.description ?? '' };
    return {
      id: d.id ?? '',
      title: d.title ?? '',
      description: d.description ?? '',
      topics: (d.topics ?? []).join(', '),
      duration: d.duration ?? '',
      recordedAt: d.recordedAt ?? '',
      thumbnail: d.thumbnail?.mediaId ?? '',
      thumbnailAlt: d.thumbnail?.alt ?? '',
    };
  }

  /** Posted entity fields as text, for showing the form again. @param {EntitySection} section @param {Record<string, any>} p */
  function entityValuesFromPost(section, p) {
    const keys = Object.keys(entityValues(section));
    return Object.fromEntries(keys.map((k) => [k, typeof p[k] === 'string' ? lines(p[k]) : '']));
  }

  /**
   * The posted entity as service input.
   * @param {EntitySection} section @param {Record<string, any>} p @param {string | null} id  the existing id (edit)
   * @param {Map<string, any>} mediaById
   */
  function entityInput(section, p, id, mediaById) {
    /** @param {string} mid @param {unknown} alt */
    const image = (mid, alt) => (mid ? { mediaId: mid, alt: trim(alt) || mediaById.get(mid)?.alt || '' } : undefined);
    if (section === 'authors') {
      const links = lines(p.links)
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const cut = l.lastIndexOf('|');
          return cut < 0 ? { label: '', url: l } : { label: l.slice(0, cut).trim(), url: l.slice(cut + 1).trim() };
        });
      return compact({ id: id ?? trim(p.id), name: trim(p.name), role: trim(p.role), bio: lines(p.bio).trim(), avatar: image(p.avatar, p.avatarAlt), links });
    }
    if (section === 'categories') return compact({ id: id ?? trim(p.id), name: trim(p.name), description: trim(p.description) });
    return compact({
      id: id ?? youtubeIdFrom(p.id),
      title: trim(p.title),
      description: lines(p.description).trim(),
      topics: slugList(p.topics),
      duration: trim(p.duration),
      recordedAt: trim(p.recordedAt),
      thumbnail: image(p.thumbnail, p.thumbnailAlt),
    });
  }

  /** @param {EntitySection} section */
  async function entityItems(section) {
    const items = await cms.adminList(section);
    return items.sort((a, b) => String(a.name ?? a.title).localeCompare(String(b.name ?? b.title)));
  }

  /** Titles of the articles that block a delete. @param {string[]} ids */
  async function titled(ids) {
    const { articles } = await cms.adminArticles();
    return articles.filter(({ article }) => ids.includes(article.id)).map(({ article }) => ({ id: article.id, title: article.title }));
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {EntitySection} section
   * @param {{token: string, notice?: string, refused?: {id: string, articles: {id: string, title: string}[]}}} state @param {number} [status]
   */
  async function renderEntities(req, res, url, section, state, status = 200) {
    return render(req, res, url, 'admin-content-entities', ENTITY_PAGES[section].list, { section, items: await entityItems(section), ...state }, status);
  }

  /**
   * @param {Req} req @param {Res} res @param {URL} url @param {EntitySection} section
   * @param {{mode: 'new'|'edit', token: string, values: Record<string, string>, errors?: FieldError[], notice?: string, refused?: object}} state @param {number} [status]
   */
  async function renderEntity(req, res, url, section, state, status = 200) {
    const pageName = ENTITY_PAGES[section][state.mode];
    return render(req, res, url, 'admin-content-entity', pageName, { section, errors: [], options: { media: await mediaOptions() }, ...state }, status);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {EntitySection} section @param {string | null} id null: create */
  async function postEntity(req, res, url, viewer, section, id) {
    const existing = id ? await cms.adminGet(section, id) : null;
    if (id && !existing) return renderer.notFound(req, res, url);
    // One form per entity, two buttons: delete posts intent=delete (its own contract); everything else saves.
    const post = await readPost(req, res, viewer, (fields) => (id && fields.get('intent')?.[0] === 'delete' ? 'delete' : ENTITY_INPUT[section]), 'form');
    if (!post) return;
    const p = post.input;
    const isDelete = post.contract === 'delete';
    const mode = id ? 'edit' : 'new';
    const token = tokens.issue(formId(viewer));
    if (post.expired) {
      return renderEntity(req, res, url, section, { mode, token, values: isDelete ? entityValues(section, existing) : entityValuesFromPost(section, { ...p, id: id ?? p.id }), errors: [EXPIRED] }, 422);
    }
    if (isDelete) {
      const result = await cms.deleteEntity(section, /** @type {string} */ (id), { actor: actorOf(viewer) });
      if (result.ok) return done(res, paths.list(section), 'deleted');
      if ('notFound' in result) return renderer.notFound(req, res, url);
      const inUse = 'errors' in result ? result.errors.find((e) => e.rule === 'inUse') : undefined;
      const articles = await titled(/** @type {string[]} */ (inUse?.params?.articles ?? []));
      return renderEntity(req, res, url, section, { mode, token, values: entityValues(section, existing), refused: articles.length ? { id: /** @type {string} */ (id), articles } : undefined }, 409);
    }
    const mediaById = new Map((await cms.adminList('media')).map((m) => [m.id, m]));
    const doc = entityInput(section, p, id, mediaById);
    const values = entityValuesFromPost(section, { ...p, id: id ?? p.id });
    if (!id && doc.id === RESERVED_ID) return renderEntity(req, res, url, section, { mode, token, values, errors: [{ field: 'id', rule: 'unique' }] }, 422);
    const result = await cms.saveEntity(section, doc, { actor: actorOf(viewer), create: !id });
    if (result.ok) return done(res, id ? paths.entity(section, id) : paths.list(section), id ? 'saved' : 'created');
    if ('notFound' in result) return renderer.notFound(req, res, url);
    if ('conflict' in result) return renderEntity(req, res, url, section, { mode, token, values, errors: [{ field: '', rule: 'unique' }] }, 409);
    return renderEntity(req, res, url, section, { mode, token, values, errors: refusalOf(result).errors ?? [] }, 422);
  }

  // ------------------------------------------------------------------ media

  /**
   * @param {Req} req @param {Res} res @param {URL} url
   * @param {{token: string, notice?: string, errors?: FieldError[], values?: Record<string, string>, refused?: object}} state @param {number} [status]
   */
  async function renderMedia(req, res, url, state, status = 200) {
    const items = [];
    const { articles } = await cms.adminArticles();
    for (const item of await mediaOptions()) {
      const ids = await cms.referencedBy('media', item.media.id);
      items.push({ item, referencedBy: articles.filter(({ article }) => ids.includes(article.id)).map(({ article }) => ({ id: article.id, title: article.title })) });
    }
    return render(req, res, url, 'admin-content-media', 'media', { section: 'media', items, errors: [], values: { alt: '' }, maxBytes: policy.media.maxBytes, ...state }, status);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer */
  async function postUpload(req, res, url, viewer) {
    const post = await readPost(req, res, viewer, 'upload', 'upload');
    if (!post) return;
    const token = tokens.issue(formId(viewer));
    const values = { alt: trim(post.input.alt) };
    if (post.expired) return renderMedia(req, res, url, { token, values, errors: [EXPIRED] }, 422);
    const file = post.files.find((f) => f.name === 'file' && f.data.length > 0);
    if (!file) return renderMedia(req, res, url, { token, values, errors: [{ field: 'file', rule: 'missing' }] }, 422);
    const result = await cms.uploadMedia({ bytes: file.data, filename: file.filename, alt: values.alt }, { actor: actorOf(viewer) });
    if (result.ok) return done(res, paths.media(), 'uploaded');
    return renderMedia(req, res, url, { token, values, errors: 'errors' in result ? result.errors : [] }, 422);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id */
  async function postMediaDelete(req, res, url, viewer, id) {
    if (!(await cms.adminGet('media', id))) return renderer.notFound(req, res, url);
    const post = await readPost(req, res, viewer, 'delete', 'form');
    if (!post) return;
    const token = tokens.issue(formId(viewer));
    if (post.expired) return renderMedia(req, res, url, { token, errors: [EXPIRED] }, 422);
    const result = await cms.deleteEntity('media', id, { actor: actorOf(viewer) });
    if (result.ok) return done(res, paths.media(), 'deleted');
    if ('notFound' in result) return renderer.notFound(req, res, url);
    const inUse = 'errors' in result ? result.errors.find((e) => e.rule === 'inUse') : undefined;
    const articles = await titled(/** @type {string[]} */ (inUse?.params?.articles ?? []));
    return renderMedia(req, res, url, { token, refused: articles.length ? { id, articles } : undefined }, 409);
  }

  // ------------------------------------------------------------------ settings

  /** @param {any} doc */
  const settingsValues = (doc) => ({ channelName: doc?.youtubeChannel?.name ?? '', channelUrl: doc?.youtubeChannel?.url ?? '' });

  /** @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer */
  async function postSettings(req, res, url, viewer) {
    const post = await readPost(req, res, viewer, 'settings', 'form');
    if (!post) return;
    const p = post.input;
    const token = tokens.issue(formId(viewer));
    const values = { channelName: trim(p.channelName), channelUrl: trim(p.channelUrl) };
    if (post.expired) return render(req, res, url, 'admin-content-settings', 'settings', { section: 'settings', token, values, errors: [EXPIRED] }, 422);
    const exists = Boolean(await cms.adminGet('settings', 'publishing'));
    const input = compact({ youtubeChannel: values.channelName || values.channelUrl ? { name: values.channelName, url: values.channelUrl } : undefined });
    const result = await cms.saveEntity('settings', input, { actor: actorOf(viewer), create: !exists });
    if (result.ok) return done(res, paths.settings(), 'saved');
    const errors = 'errors' in result ? result.errors : [{ field: '', rule: 'unique' }];
    return render(req, res, url, 'admin-content-settings', 'settings', { section: 'settings', token, values, errors }, 422);
  }

  // ------------------------------------------------------------------ estate readings

  /**
   * Whether a viewer can capture now (contracts/cms/editor-view.schema.json readings.capture): SideFX sign-in
   * must be on, and the viewer signed in with it; a break-glass or Basic viewer holds no SideFX session.
   * @param {Viewer} viewer @returns {'available'|'disabled'|'needs-identity'}
   */
  const captureState = (viewer) => (!readings.enabled() ? 'disabled' : viewer.kind === 'identity' ? 'available' : 'needs-identity');

  /**
   * The status of the page after a capture that stored nothing: the feature is off or the API failed (503), the
   * viewer has no SideFX session to read with (403), the API ended that session (401), or a valid answer held
   * no storable value (502).
   * @type {Record<Exclude<import('./readings.js').CaptureResult['disposition'], 'captured'>, number>}
   */
  const CAPTURE_REFUSED = { disabled: 503, 'needs-identity': 403, ended: 401, unavailable: 503, unusable: 502 };

  /**
   * Every declared kind with its history, newest first (the first is what public pages render).
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer
   * @param {{token: string, notice?: string, errors?: FieldError[], refused?: {kind: string, disposition: string}}} state
   * @param {number} [status]
   */
  async function renderReadings(req, res, url, viewer, state, status = 200) {
    const kinds = await Promise.all(readings.kinds().map(async (k) => ({ ...k, history: await readings.history(k.kind, policy.admin.revisionsLimit) })));
    return render(req, res, url, 'admin-content-readings', 'readings', { section: 'readings', capture: captureState(viewer), kinds, errors: [], ...state }, status);
  }

  /**
   * Capture a reading of one declared kind (the input contract allows no other) with the editor's own session.
   * Success redirects with the `captured` notice; a refusal shows the page again with its reason, having stored
   * nothing.
   * @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer
   */
  async function postCapture(req, res, url, viewer) {
    const post = await readPost(req, res, viewer, 'reading', 'form');
    if (!post) return;
    const token = tokens.issue(formId(viewer));
    if (post.expired) return renderReadings(req, res, url, viewer, { token, errors: [EXPIRED] }, 422);
    const kind = String(post.input.kind);
    // The bearer goes from the sealed session straight to the readings service: never into view data, a URL or a log.
    const result = await readings.capture(kind, { actor: actorOf(viewer), token: viewer.kind === 'identity' ? editorBearer(req) : null });
    if (result.disposition === 'captured') return done(res, paths.readings(), 'captured');
    return renderReadings(req, res, url, viewer, { token, refused: { kind, disposition: result.disposition } }, CAPTURE_REFUSED[result.disposition]);
  }

  // ------------------------------------------------------------------ revisions

  /** @param {Req} req @param {Res} res @param {URL} url @param {Viewer} viewer @param {string} id @param {number} n */
  async function postRestore(req, res, url, viewer, id, n) {
    const [article, revision] = await Promise.all([cms.adminArticle(id), cms.revision(id, n)]);
    if (!article || !revision) return renderer.notFound(req, res, url);
    const post = await readPost(req, res, viewer, 'restore', 'form');
    if (!post) return;
    const token = tokens.issue(formId(viewer));
    if (post.expired) return render(req, res, url, 'admin-content-revision', 'revision', { section: 'articles', article, revision, token, conflict: false }, 422);
    const result = await cms.restoreRevision(id, n, { actor: actorOf(viewer), revision: Number(post.input.revision) });
    if (result.ok) return done(res, paths.article(id), 'restored');
    if ('notFound' in result) return renderer.notFound(req, res, url);
    const latest = (await cms.adminArticle(id)) ?? article;
    return render(req, res, url, 'admin-content-revision', 'revision', { section: 'articles', article: latest, revision, token, conflict: true }, 409);
  }

  // ------------------------------------------------------------------ dispatch

  /**
   * Methods each editor route answers.
   * @param {EditorRoute | null} route
   */
  function methodsFor(route) {
    if (!route) return ['GET', 'HEAD'];
    if (route.kind === 'mediaItem') return ['POST'];
    if (route.kind === 'dashboard' || route.kind === 'preview' || route.kind === 'revisions' || route.kind === 'list') return ['GET', 'HEAD'];
    return ['GET', 'HEAD', 'POST'];
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {EditorRoute} route @param {Viewer} viewer */
  async function get(req, res, url, route, viewer) {
    const query = readQuery(/** @type {any} */ (querySchemas).editor, /** @type {any} */ (queryValidators).editor, url.searchParams);
    const notice = query.notice;
    const token = tokens.issue(formId(viewer));
    switch (route.kind) {
      case 'dashboard': {
        const { articles, unreadable } = await cms.adminArticles();
        const status = query.status ?? 'all';
        const counts = { all: articles.length, draft: 0, scheduled: 0, published: 0, archived: 0 };
        for (const { article } of articles) counts[article.status] += 1;
        const rows = articles
          .filter(({ article }) => status === 'all' || article.status === status)
          .map((row) => compact({ ...row, publicUrl: row.visibility === 'hidden' ? undefined : (publicUrl(req, row.article.slug) ?? undefined) }));
        return render(req, res, url, 'admin-content', 'dashboard', { section: 'articles', notice, status, counts, articles: rows, unreadable, publicBase: articlesPath ? `${renderer.origin(req)}${articlesPath}` : null });
      }
      case 'articleNew':
        return renderArticle(req, res, url, { values: EMPTY_ARTICLE, token, notice });
      case 'article': {
        const article = await cms.adminArticle(route.id);
        if (!article) return renderer.notFound(req, res, url);
        return renderArticle(req, res, url, { article, values: valuesFromArticle(article), token, notice });
      }
      case 'preview': {
        const article = await cms.adminArticle(route.id);
        if (!article) return renderer.notFound(req, res, url);
        const data = await cms.articleView(article, { visibility: visibility(article, now()), preview: true });
        const page = { path: url.pathname, key: 'article', title: article.title, description: article.summary, sitemap: false, noindex: true };
        return renderer.renderPage(req, res, url, page, { data, viewer: viewerContext(req) }, 200, privateHeaders());
      }
      case 'revisions': {
        const article = await cms.adminArticle(route.id);
        if (!article) return renderer.notFound(req, res, url);
        return render(req, res, url, 'admin-content-revisions', 'revisions', { section: 'articles', notice, article, revisions: await cms.revisions(route.id), token });
      }
      case 'revision': {
        const [article, revision] = await Promise.all([cms.adminArticle(route.id), cms.revision(route.id, route.revision)]);
        if (!article || !revision) return renderer.notFound(req, res, url);
        return render(req, res, url, 'admin-content-revision', 'revision', { section: 'articles', article, revision, token, conflict: false });
      }
      case 'list':
        return renderEntities(req, res, url, route.section, { token, notice });
      case 'entityNew':
        return renderEntity(req, res, url, route.section, { mode: 'new', token, values: entityValues(route.section), notice });
      case 'entity': {
        const doc = await cms.adminGet(route.section, route.id);
        if (!doc) return renderer.notFound(req, res, url);
        return renderEntity(req, res, url, route.section, { mode: 'edit', token, values: entityValues(route.section, doc), notice });
      }
      case 'media':
        return renderMedia(req, res, url, { token, notice });
      case 'readings':
        return renderReadings(req, res, url, viewer, { token, notice });
      case 'settings': {
        const doc = await cms.adminGet('settings', 'publishing');
        return render(req, res, url, 'admin-content-settings', 'settings', { section: 'settings', notice, token, values: settingsValues(doc), errors: [] });
      }
      default:
        return renderer.notFound(req, res, url);
    }
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {EditorRoute} route @param {Viewer} viewer */
  async function post(req, res, url, route, viewer) {
    switch (route.kind) {
      case 'articleNew':
        return postArticle(req, res, url, viewer, null);
      case 'article':
        return postArticle(req, res, url, viewer, route.id);
      case 'revision':
        return postRestore(req, res, url, viewer, route.id, route.revision);
      case 'entityNew':
        return postEntity(req, res, url, viewer, route.section, null);
      case 'entity':
        return postEntity(req, res, url, viewer, route.section, route.id);
      case 'media':
        return postUpload(req, res, url, viewer);
      case 'mediaItem':
        return postMediaDelete(req, res, url, viewer, route.id);
      case 'readings':
        return postCapture(req, res, url, viewer);
      case 'settings':
        return postSettings(req, res, url, viewer);
      default:
        req.resume();
        return renderer.notFound(req, res, url);
    }
  }

  /** @param {Req} req @param {Res} res @param {URL} url */
  return async function cmsAdmin(req, res, url) {
    if (!gate.enabled()) return renderer.notFound(req, res, url);
    const route = paths.parse(url.pathname);
    if (!respond.allow(req, res, methodsFor(route))) return;
    const viewer = await gate.authenticate(req, res, 'content');
    if (!viewer) return;
    // Every page this request renders shows who is signed in; every write records actorOf(viewer), and every
    // form token is bound to viewerKey(viewer) (a Basic viewer by user name, exactly as before).
    viewers.set(req, viewer);
    if (!route) return renderer.notFound(req, res, url);
    return req.method === 'POST' ? post(req, res, url, route, viewer) : get(req, res, url, route, viewer);
  };
}
