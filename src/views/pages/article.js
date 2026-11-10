// @ts-check
/**
 * An article at its permanent URL (<articles route>/<slug>), and the editor's preview of one.
 *
 * ctx.data is the publishing service's articleView() (contracts/page-context.schema.json $defs.articleData):
 * the article plus its resolved authors, category, videos, media, related articles and YouTube channel.
 * Nothing here depends on the request, so the editor's preview renders exactly what readers will get.
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { site } from '../../content/site.js';
import {
  articleBody,
  articleCard,
  articlePath,
  articlesPath,
  copy,
  displayDate,
  embedUrl,
  fill,
  listingHref,
  mediaImage,
  shareLinks,
  thumbnailUrl,
  time,
  topicChips,
  videoEmbed,
  watchUrl,
} from '../cms/parts.js';

/** Ids the page itself uses; heading anchors in the body never take them. */
const RESERVED_IDS = ['main', 'nav-menu', 'share-heading', 'related-heading', 'videos-heading'];

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = ctx.data;
  /** @type {import('../cms/parts.js').Article} */
  const a = d.article;
  const url = ctx.origin + articlePath(a);
  const published = displayDate(a);
  const placed = new Set();
  const body = articleBody(a, d, placed, RESERVED_IDS);
  const rest = d.videos.filter((/** @type {{id: string}} */ v) => !placed.has(v.id));
  const hero = a.heroImage && d.media[a.heroImage.mediaId];
  const shareImage = (a.seo.image && d.media[a.seo.image.mediaId]) || hero || null;
  const shareAlt = a.seo.image?.alt ?? a.heroImage?.alt;
  const authorNames = d.authors.map((/** @type {{name: string}} */ p) => p.name);
  // Never "updated" before it was published (a schedule can make an article public after its last edit).
  const modified = published > a.updatedAt ? published : a.updatedAt;
  const updatedDiffers = modified.slice(0, 10) !== published.slice(0, 10);

  const page = html`<article class="article">
  <header class="article-head">
    <div class="article-wrap">
      ${d.preview ? html`<p class="article-notice is-preview" role="status">${copy.article.previewNotice}</p>` : ''}
      ${d.visibility === 'unlisted' ? html`<p class="article-notice" role="note">${copy.article.archivedNotice}</p>` : ''}
      <nav class="article-breadcrumb" aria-label="${copy.article.breadcrumbLabel}"><a href="${articlesPath}">${copy.article.backToArticles}</a></nav>
      <p class="article-kicker"><span>${copy.article.kinds[a.kind]}</span>${d.category ? html` <span aria-hidden="true">·</span> <a href="${listingHref({ category: d.category.id })}">${d.category.name}</a>` : ''}</p>
      <h1 class="article-title">${a.title}</h1>
      <p class="article-summary">${a.summary}</p>
      <div class="article-meta">
        ${d.authors.length
          ? html`<p class="article-byline">${copy.article.by} ${d.authors.map(
              (/** @type {{name: string, role?: string}} */ p, /** @type {number} */ i) =>
                html`${i ? ', ' : ''}<span class="article-author">${p.name}</span>${p.role ? html` <span class="article-author-role">(${p.role})</span>` : ''}`
            )}</p>`
          : ''}
        <p class="article-dates"><span>${copy.article.published} ${time(published)}</span>${updatedDiffers ? html` <span>${copy.article.updated} ${time(modified)}</span>` : ''}</p>
      </div>
      ${topicChips(a.tags, { label: copy.article.topicsLabel })}
    </div>
  </header>
  ${hero ? html`<figure class="article-hero">${mediaImage(hero, /** @type {{alt: string}} */ (a.heroImage).alt, { eager: true })}</figure>` : ''}
  <div class="article-wrap">
    <div class="article-body">
${body}
    </div>
    ${rest.length
      ? html`<section class="article-videos" aria-labelledby="videos-heading">
      <h2 id="videos-heading" class="article-section-title">${copy.article.videosHeading}</h2>
      ${rest.map(videoEmbed)}
    </section>`
      : ''}
    ${d.channel && d.videos.length ? html`<p class="channel-link"><a href="${d.channel.url}" rel="noopener noreferrer">${fill(copy.article.channelLink, { channel: d.channel.name })}</a></p>` : ''}
    ${shareLinks(url, a.title)}
  </div>
  ${d.related.length
    ? html`<section class="article-related" aria-labelledby="related-heading">
    <div class="wrap">
      <h2 id="related-heading" class="article-section-title">${copy.article.relatedHeading}</h2>
      <ul class="article-grid">${d.related.map((/** @type {import('../cms/parts.js').Article} */ r) => articleCard(r, d.media, { heading: 'h3' }))}</ul>
    </div>
  </section>`
    : ''}
</article>`;

  return layout(ctx, {
    body: page,
    title: a.seo.title ?? a.title,
    description: a.seo.description ?? a.summary,
    styles: ['/css/articles.css'],
    social: {
      type: 'article',
      ...(shareImage ? { image: { url: shareImage.url, width: shareImage.width, height: shareImage.height, alt: shareAlt } } : {}),
      publishedTime: published,
      modifiedTime: modified,
      authors: authorNames,
      ...(d.category ? { section: d.category.name } : {}),
      tags: a.tags,
    },
    jsonLd: d.preview ? [] : [structuredData(ctx.origin, url, d, published, modified, shareImage)],
  });
}

/**
 * schema.org graph: the article (Article or BlogPosting), a breadcrumb back to the listing, and a
 * VideoObject per associated video (contracts/observed/article-jsonld.schema.json).
 * @param {string} origin @param {string} url @param {any} d @param {string} published @param {string} modified
 * @param {{url: string} | null} image
 */
function structuredData(origin, url, d, published, modified, image) {
  /** @type {import('../cms/parts.js').Article} */
  const a = d.article;
  const videos = d.videos.map((/** @type {import('../cms/parts.js').Video} */ v) => ({
    '@type': 'VideoObject',
    '@id': `${url}#video-${v.id}`,
    name: v.title,
    description: v.description?.trim() || v.title,
    thumbnailUrl: [absolute(origin, thumbnailUrl(v, d.media))],
    uploadDate: v.recordedAt ?? v.createdAt,
    embedUrl: embedUrl(v.id),
    contentUrl: watchUrl(v.id),
    ...(v.duration ? { duration: v.duration } : {}),
  }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': a.kind === 'post' ? 'BlogPosting' : 'Article',
        '@id': `${url}#article`,
        headline: a.title,
        description: a.seo.description ?? a.summary,
        url,
        mainEntityOfPage: url,
        datePublished: published,
        dateModified: modified,
        author: d.authors.map((/** @type {{name: string, role?: string, links: {url: string}[]}} */ p) => ({
          '@type': 'Person',
          name: p.name,
          ...(p.role ? { jobTitle: p.role } : {}),
          ...(p.links.length ? { sameAs: p.links.map((l) => l.url) } : {}),
        })),
        publisher: { '@type': 'Organization', name: site.name, url: `${origin}/` },
        ...(image ? { image: [origin + image.url] } : {}),
        ...(a.tags.length ? { keywords: a.tags } : {}),
        ...(d.category ? { articleSection: d.category.name } : {}),
        inLanguage: 'en',
        ...(videos.length ? { video: videos.map((v) => ({ '@id': v['@id'] })) } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: site.name, item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: copy.listing.kicker, item: origin + articlesPath },
          { '@type': 'ListItem', position: 3, name: a.title, item: url },
        ],
      },
      ...videos,
    ],
  };
}

/** @param {string} origin @param {string} url a path on this site or an absolute URL */
function absolute(origin, url) {
  return url.startsWith('/') ? origin + url : url;
}

