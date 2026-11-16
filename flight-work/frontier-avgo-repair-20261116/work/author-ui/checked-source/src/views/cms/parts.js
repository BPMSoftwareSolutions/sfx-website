// @ts-check
/**
 * Shared pieces of the public CMS views (articles listing, article, videos). The articles themselves come
 * from the content store via ctx.data; copy from src/content/articles.json; the YouTube origins from the
 * publishing policy (src/policy/cms.json), which the CSP allows (contracts/policy/youtube-csp.schema.json).
 */
import { html, raw } from '../../lib/html.js';
import { renderMarkdown } from '../../lib/markdown.js';
import { articlesCopy } from '../../content/articles.js';
import { pages } from '../../content/site.js';
import { cmsPolicy } from '../../policy/cms.js';

export const copy = articlesCopy;

/** The registered page listing a collection (src/content/routes.json `collection`). @param {'articles'|'videos'} c */
const collectionPath = (c) => pages.find((p) => p.collection === c)?.path;

/** Path of the articles listing; articles live at <path>/<slug>. */
export const articlesPath = collectionPath('articles') ?? '/';
/** Path of the videos page, if one is registered. */
export const videosPath = collectionPath('videos');

/**
 * @typedef {import('../../server/cms/service.js').Article} Article
 * @typedef {{id: string, url: string, alt: string, width?: number, height?: number, contentType: string}} MediaView
 * @typedef {Record<string, MediaView>} MediaMap
 * @typedef {{id: string, title: string, description?: string, topics: string[], duration?: string, recordedAt?: string, createdAt: string, thumbnail?: {mediaId: string, alt: string}}} Video
 */

/** @param {string} template @param {Record<string, string | number>} values */
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
}

/** The permanent URL path of an article. @param {{slug: string}} a */
export const articlePath = (a) => `${articlesPath}/${a.slug}`;

/** @param {Record<string, string | undefined>} params */
export function listingHref(params) {
  const qs = new URLSearchParams(Object.entries(params).filter(/** @returns {e is [string, string]} */ (e) => Boolean(e[1]))).toString();
  return qs ? `${articlesPath}?${qs}` : articlesPath;
}

/** @param {string} tag */
export const topicHref = (tag) => listingHref({ tag });

/**
 * The date readers see: first publication, or the time a scheduled article went live; a draft in preview
 * shows its creation date (the same rule as src/server/cms/service.js displayDate).
 * @param {Article} a
 */
export const displayDate = (a) => /** @type {string} */ (a.publishedAt ?? a.publishAt ?? a.createdAt);

/** "November 10, 2026" from an ISO timestamp or date, in UTC. @param {string} iso */
export function formatDate(iso) {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return `${copy.months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** "12:30" or "1:02:03" from an ISO 8601 duration. @param {string | undefined} iso */
export function formatDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? '');
  if (!m) return '';
  const [h, min, s] = [Number(m[1] ?? 0), Number(m[2] ?? 0), Number(m[3] ?? 0)];
  const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(min)}:${pad(s)}` : `${min}:${pad(s)}`;
}

/** @param {string} iso */
export const time = (iso) => html`<time datetime="${iso}">${formatDate(iso)}</time>`;

/**
 * An uploaded image.
 * @param {MediaView} media @param {string} alt @param {{className?: string, eager?: boolean}} [opts]
 */
export function mediaImage(media, alt, opts = {}) {
  return html`<img${opts.className ? raw(` class="${opts.className}"`) : ''} src="${media.url}" alt="${alt}"${media.width && media.height ? raw(` width="${media.width}" height="${media.height}"`) : ''} loading="${opts.eager ? 'eager' : 'lazy'}" decoding="async">`;
}

/** @param {string} id */
export const watchUrl = (id) => `${cmsPolicy.youtube.watchUrl}${id}`;
/** @param {string} id */
export const embedUrl = (id) => `${cmsPolicy.youtube.embedOrigin}/embed/${id}`;

/**
 * A video's thumbnail: its own uploaded image, or YouTube's.
 * @param {Video} video @param {MediaMap} media
 */
export function thumbnailUrl(video, media) {
  const own = video.thumbnail && media[video.thumbnail.mediaId];
  return own ? own.url : `${cmsPolicy.youtube.thumbnailOrigin}/vi/${video.id}/hqdefault.jpg`;
}

/**
 * An embedded YouTube player (privacy-enhanced origin), with the title and a link to the original.
 * @param {Video} video
 */
export function videoEmbed(video) {
  return html`<figure class="video-embed" id="video-${video.id}">
  <div class="video-frame"><iframe src="${embedUrl(video.id)}" title="${fill(copy.article.videoFrameTitle, { title: video.title })}" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
  <figcaption class="video-caption"><span class="video-caption-title">${video.title}</span>${video.duration ? html` <span class="video-duration">${formatDuration(video.duration)}</span>` : ''} <a href="${watchUrl(video.id)}" rel="noopener noreferrer">${copy.article.watchOnYouTube}</a></figcaption>
</figure>`;
}

/**
 * The article body, with media images and `::video[id]` lines resolved. `placed` collects the videos the
 * body embedded, so the page lists the rest after it.
 * @param {Article} article @param {{media: MediaMap, videos: Video[]}} refs @param {Set<string>} placed
 * @param {Iterable<string>} reservedIds
 */
export function articleBody(article, refs, placed, reservedIds) {
  return renderMarkdown(article.body, {
    reservedIds,
    image: (id, alt) => {
      const m = refs.media[id];
      return m ? html`<figure class="article-figure">${mediaImage(m, alt || m.alt)}${alt ? html`<figcaption>${alt}</figcaption>` : ''}</figure>` : null;
    },
    video: (id) => {
      const v = refs.videos.find((x) => x.id === id);
      if (!v || placed.has(id)) return null;
      placed.add(id);
      return videoEmbed(v);
    },
  });
}

/** @param {string[]} tags @param {{label?: string, current?: string}} [opts] */
export function topicChips(tags, opts = {}) {
  if (!tags.length) return '';
  return html`<ul class="topic-chips"${opts.label ? raw(` aria-label="${opts.label}"`) : ''}>${tags.map(
    (t) => html`<li><a class="topic-chip" href="${topicHref(t)}"${opts.current === t ? raw(' aria-current="page"') : ''}>${t}</a></li>`
  )}</ul>`;
}

/**
 * An article teaser for listings and related articles.
 * @param {Article} a @param {MediaMap} media @param {{heading: 'h2' | 'h3'}} opts
 */
export function articleCard(a, media, { heading }) {
  const hero = a.heroImage && media[a.heroImage.mediaId];
  const title = html`<a href="${articlePath(a)}">${a.title}</a>`;
  return html`<li class="article-card">
  ${hero ? html`<a class="article-card-media" href="${articlePath(a)}" tabindex="-1" aria-hidden="true">${mediaImage(hero, '')}</a>` : ''}
  <div class="article-card-body">
    <p class="article-card-meta"><span>${copy.article.kinds[a.kind]}</span> <span aria-hidden="true">·</span> ${time(displayDate(a))}</p>
    ${heading === 'h2' ? html`<h2 class="article-card-title">${title}</h2>` : html`<h3 class="article-card-title">${title}</h3>`}
    <p class="article-card-summary">${a.summary}</p>
    ${topicChips(a.tags)}
  </div>
</li>`;
}

/**
 * Share links (src/content/articles.json `share`) and the copy-link control for channels without a share
 * endpoint (Slack, community channels). The copy control appears only when the script can copy.
 * @param {string} url absolute permanent URL @param {string} title
 */
export function shareLinks(url, title) {
  const enc = { url: encodeURIComponent(url), title: encodeURIComponent(title) };
  return html`<section class="article-share" aria-labelledby="share-heading">
  <h2 id="share-heading" class="article-section-title">${copy.article.shareHeading}</h2>
  <ul class="share-list">
    ${copy.share.map((s) => html`<li><a class="share-link" href="${fill(s.url, enc)}" rel="noopener noreferrer" target="_blank">${s.label}</a></li>`)}
    <li><button type="button" class="share-link share-copy" data-copy="${url}" hidden><span class="share-copy-label">${copy.article.copyLink}</span><span class="share-copy-done" aria-live="polite">${copy.article.copied}</span></button></li>
  </ul>
  <p class="permalink">${copy.article.permalink}: <a href="${url}">${url}</a></p>
</section>`;
}

