// @ts-check
/**
 * Public delivery of CMS content: collection listings (articles, videos), articles at their permanent
 * URLs, uploaded media, the articles Atom feed and the sitemap's content URLs. Reads only through the
 * publishing service (./service.js), which never hands out what the public may not see.
 *
 *   listing   the articles listing (search, topic, category, page: contracts/query/articles.schema.json) or
 *             the videos page, rendered by the collection page's own view with the collection as ctx.data
 *   item      <articles route>/<slug>: the article view (key `article`) with service.articleView() as
 *             ctx.data; 404 unless the article is public; archived articles render, noindex
 *   media     <media endpoint>/<id><extension>: the stored bytes, immutable caching (the id is the content
 *             hash), sandboxed and never sniffed (contracts/cms/media.schema.json)
 *   marks     <marks endpoint>/<first 24 hex digits><extension>: a product logo's file (contracts/cms/mark.schema.json), served as media
 *   feed     the articles Atom feed: the serialization of feedModel() (contracts/observed/articles-feed)
 */
import { escapeHtml } from '../../lib/html.js';
import { renderMarkdown } from '../../lib/markdown.js';
import { atomXmlFrom } from '../../lib/seo.js';
import { readQuery } from '../../lib/validate.js';
import { schemas as querySchemas, validators as queryValidators } from '../../generated/query.js';
import { displayDate } from './service.js';
import { fill } from '../text.js';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {import('../../content/site.js').PageDef} PageDef */
/** @typedef {import('./service.js').Article} Article */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * When readers last saw the article change: its last edit, or its publication when a schedule made it public
 * after that edit (an article is never "updated" before it was published).
 * @param {Article} a
 */
const lastChange = (a) => (displayDate(a) > a.updatedAt ? displayDate(a) : a.updatedAt);
const MEDIA_FILE = /^([a-f0-9]{24})(\.[a-z0-9]{2,5})$/;

/**
 * `policy` is the publishing policy (contracts/policy/cms.schema.json), `endpoints` the system endpoints;
 * `articlesPath` the registered page listing articles (null when none is registered: no article URLs, an
 * empty feed); `feedCopy` the feed's copy (src/content/articles.json `feed`); `lastmod` the site date.
 * @param {{
 *   cms: import('./service.js').Cms,
 *   marks: ReturnType<typeof import('./marks.js').createMarks>,
 *   http: import('../../lib/http.js').Http,
 *   renderer: import('../render.js').Renderer,
 *   policy: import('../../policy/cms.js').CmsPolicy,
 *   endpoints: {media: string, marks: string, articlesFeed: string},
 *   articlesPath: string | null,
 *   siteName: string,
 *   feedCopy: {title: string, subtitle: string},
 *   lastmod: string,
 * }} deps
 */
export function createCmsPublic({ cms, marks, http, renderer, policy, endpoints, articlesPath, siteName, feedCopy, lastmod }) {
  /**
   * The media the given ids name, with the URL each is served at.
   * @param {Map<string, any>} all @param {(string | undefined)[]} ids
   */
  function mediaMap(all, ids) {
    /** @type {Record<string, any>} */
    const out = {};
    for (const id of ids) {
      const doc = id ? all.get(id) : undefined;
      if (doc) out[doc.id] = { ...doc, url: cms.mediaUrl(doc) };
    }
    return out;
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {PageDef} page */
  async function listing(req, res, url, page) {
    const tax = await cms.taxonomy();
    if (page.collection === 'videos') {
      const videos = await cms.videos();
      const data = { videos, channel: tax.settings?.youtubeChannel ?? null, media: mediaMap(tax.media, videos.map((v) => v.video.thumbnail?.mediaId)) };
      return renderer.renderPage(req, res, url, page, { data }, 200);
    }
    // contracts/query/articles.schema.json: only declared, valid parameters reach the service.
    const { page: pageParam, ...query } = /** @type {{q?: string, tag?: string, category?: string, page?: string}} */ (
      readQuery(/** @type {any} */ (querySchemas).articles, /** @type {any} */ (queryValidators).articles, url.searchParams)
    );
    const [results, topics] = await Promise.all([cms.search({ ...query, page: pageParam ? Number(pageParam) : 1 }), cms.topics()]);
    const categories = [...tax.categories.values()].sort((a, b) => a.name.localeCompare(b.name));
    const data = { query, results, topics, categories, media: mediaMap(tax.media, results.items.map((a) => a.heroImage?.mediaId)) };
    return renderer.renderPage(req, res, url, page, { data }, 200);
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {PageDef} collectionPage @param {string} slug */
  async function item(req, res, url, collectionPage, slug) {
    if (collectionPage.collection !== 'articles' || !SLUG.test(slug)) return renderer.notFound(req, res, url);
    const found = await cms.bySlug(slug);
    if (!found) return renderer.notFound(req, res, url);
    const { article, visibility } = found;
    const data = await cms.articleView(article, { visibility });
    const page = {
      path: url.pathname,
      key: 'article',
      title: article.seo.title ?? article.title,
      description: article.seo.description ?? article.summary,
      sitemap: false,
      noindex: visibility !== 'listed' || Boolean(article.seo.noindex),
    };
    return renderer.renderPage(req, res, url, page, { data }, 200);
  }

  /** @param {Req} req @param {Res} res @param {URL} url */
  async function media(req, res, url) {
    const m = MEDIA_FILE.exec(url.pathname.slice(endpoints.media.length + 1));
    const file = m ? await cms.mediaFile(m[1]) : null;
    if (!m || !file || policy.media.extensions[file.media.contentType] !== m[2]) return renderer.notFound(req, res, url);
    // Opened directly, a file renders sandboxed (no script, unique origin); the type is never sniffed.
    const csp = res.getHeader('Content-Security-Policy');
    return http.send(req, res, {
      body: file.bytes,
      contentType: file.media.contentType,
      cacheControl: http.cacheControl.versionedAsset,
      etag: true,
      compress: file.media.contentType === 'image/svg+xml',
      headers: { 'Content-Security-Policy': `${csp ? `${csp}; ` : ''}sandbox`, 'X-Content-Type-Options': 'nosniff' },
    });
  }

  /**
   * The articles feed model: the newest listed articles, at their permanent URLs, with the rendered body
   * (images absolute, videos as links: feed readers get no frames).
   * @param {string} origin
   */
  async function feedModel(origin) {
    const listingUrl = origin + (articlesPath ?? '');
    const newest = articlesPath ? (await cms.listed()).slice(0, policy.listing.feedSize) : [];
    const tax = await cms.taxonomy();
    const entries = newest.map((a) => {
      const link = `${listingUrl}/${a.slug}`;
      const html = String(
        renderMarkdown(a.body, {
          image: (id, alt) => {
            const m = tax.media.get(id);
            return m ? `<img src="${escapeHtml(origin + cms.mediaUrl(m))}" alt="${escapeHtml(alt || m.alt)}">` : null;
          },
          video: (id) => `<p><a href="${escapeHtml(policy.youtube.watchUrl + id)}">${escapeHtml(tax.videos.get(id)?.title ?? id)}</a></p>`,
        })
      );
      return {
        id: link,
        title: a.title,
        link,
        published: displayDate(a),
        updated: lastChange(a),
        summary: a.summary,
        contentHtml: html || `<p>${escapeHtml(a.summary)}</p>`,
        categories: [...a.tags],
        authors: a.authors.map((id) => tax.authors.get(id)?.name).filter(Boolean),
      };
    });
    const updated = entries.reduce((max, e) => (e.updated > max ? e.updated : max), '') || `${lastmod}T00:00:00Z`;
    return {
      title: fill(feedCopy.title, { site: siteName }),
      subtitle: feedCopy.subtitle,
      id: listingUrl,
      alternate: listingUrl,
      self: origin + endpoints.articlesFeed,
      updated,
      author: siteName,
      entries,
    };
  }

  /** @param {Req} req @param {Res} res */
  async function feed(req, res) {
    const body = atomXmlFrom(await feedModel(renderer.origin(req)));
    return http.send(req, res, { body, contentType: 'application/atom+xml; charset=utf-8', cacheControl: http.cacheControl.feed });
  }

  /** Every listed article the sitemap lists (not those the editor marked noindex), at its update date. */
  async function contentUrls() {
    if (!articlesPath) return [];
    return (await cms.listed()).filter((a) => !a.seo.noindex).map((a) => ({ path: `${articlesPath}/${a.slug}`, lastmod: lastChange(a).slice(0, 10) }));
  }

  /**
   * A mark's file (src/server/cms/marks.js): served as media is, immutable (its name is its digest), sandboxed and never sniffed.
   * @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res @param {URL} url
   */
  async function markFile(req, res, url) {
    const file = await marks.file(url.pathname.slice(endpoints.marks.length + 1));
    if (!file) return renderer.notFound(req, res, url);
    const csp = res.getHeader('Content-Security-Policy');
    return http.send(req, res, {
      body: file.bytes,
      contentType: file.contentType,
      cacheControl: http.cacheControl.versionedAsset,
      etag: true,
      compress: file.contentType === 'image/svg+xml',
      headers: { 'Content-Security-Policy': `${csp ? `${csp}; ` : ''}sandbox`, 'X-Content-Type-Options': 'nosniff' },
    });
  }

  return { listing, item, media, marks: markFile, feed, feedModel, contentUrls };
}

/** @typedef {ReturnType<typeof createCmsPublic>} CmsPublic */
