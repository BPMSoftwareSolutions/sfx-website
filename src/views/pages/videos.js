// @ts-check
/**
 * The videos page: every video with its thumbnail, description, topics, a link to the original on YouTube,
 * and the articles that feature it; the channel link when the publishing settings name one.
 *
 * ctx.data (contracts/page-context.schema.json $defs.videosData): the videos with their listed articles, the
 * channel (or null), and thumbnail overrides.
 */
import { html } from '../../lib/html.js';
import { layout } from '../layout.js';
import { pageHero } from '../components.js';
import { articlePath, articlesPath, copy, fill, formatDuration, thumbnailUrl, topicChips, watchUrl } from '../cms/parts.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const { videos, channel, media } = ctx.data;
  const t = copy.videos;

  const body = html`${pageHero({ kicker: t.kicker, title: t.title, sub: t.sub })}
<section class="section videos-listing">
  <div class="wrap">
    ${channel ? html`<p class="channel-link"><a href="${channel.url}" rel="noopener noreferrer">${fill(t.channel, { channel: channel.name })}</a></p>` : ''}
    ${videos.length
      ? html`<ul class="video-grid">${videos.map(
          (/** @type {{video: import('../cms/parts.js').Video, articles: import('../cms/parts.js').Article[]}} */ { video, articles }) => html`<li class="video-card">
        <a class="video-thumb" href="${watchUrl(video.id)}" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><img src="${thumbnailUrl(video, media)}" alt="" width="480" height="360" loading="lazy" decoding="async"></a>
        <div class="video-card-body">
          <h2 class="video-card-title"><a href="${watchUrl(video.id)}" rel="noopener noreferrer">${video.title}</a></h2>
          ${video.duration ? html`<p class="video-meta"><span class="video-duration">${formatDuration(video.duration)}</span></p>` : ''}
          ${video.description ? html`<p class="video-description">${video.description}</p>` : ''}
          ${topicChips(video.topics)}
          ${articles.length
            ? html`<p class="video-articles-label">${t.featuredIn}</p>
          <ul class="video-articles">${articles.map((a) => html`<li><a href="${articlePath(a)}">${a.title}</a></li>`)}</ul>`
            : ''}
          <p class="video-watch"><a class="text-link" href="${watchUrl(video.id)}" rel="noopener noreferrer">${t.watch}</a></p>
        </div>
      </li>`
        )}</ul>`
      : html`<div class="articles-empty"><p>${t.empty}</p></div>`}
    <p class="articles-links"><a class="text-link" href="${articlesPath}">${t.articlesLink}</a></p>
  </div>
</section>`;

  return layout(ctx, { body, styles: ['/css/articles.css'] });
}
