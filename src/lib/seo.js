// @ts-check
/**
 * robots.txt, sitemap.xml and the changelog Atom feed.
 */

/** @param {unknown} value */
export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** @param {string} origin */
export function robotsTxt(origin) {
  return ['User-agent: *', 'Allow: /', 'Disallow: /admin', '', `Sitemap: ${origin}/sitemap.xml`, ''].join('\n');
}

/**
 * @param {string} origin
 * @param {import('../content/site.js').PageDef[]} pages
 * @param {string} lastmod  YYYY-MM-DD
 */
export function sitemapXml(origin, pages, lastmod) {
  const urls = pages
    .filter((p) => p.sitemap !== false && !p.noindex)
    .map(
      (p) =>
        `  <url>\n    <loc>${escapeXml(origin + p.path)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n  </url>`
    );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * @param {string} origin
 * @param {import('../content/changelog.js').ChangelogEntry[]} entries
 * @param {{siteName: string}} opts
 */
export function changelogAtom(origin, entries, { siteName }) {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const updated = sorted[0] ? `${sorted[0].date}T00:00:00Z` : new Date().toISOString();
  const page = `${origin}/changelog`;

  const items = sorted.map((e) => {
    const link = `${page}#${encodeURIComponent(e.slug)}`;
    const contentHtml =
      `<p>${escapeXml(e.summary)}</p>` +
      (e.items?.length ? `<ul>${e.items.map((i) => `<li>${escapeXml(i)}</li>`).join('')}</ul>` : '');
    return [
      '  <entry>',
      `    <title>${escapeXml(e.title)}</title>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(link)}"/>`,
      `    <id>${escapeXml(link)}</id>`,
      `    <updated>${escapeXml(e.date)}T00:00:00Z</updated>`,
      `    <summary>${escapeXml(e.summary)}</summary>`,
      // contentHtml is already escaped markup; escape it again as the text of type="html" content.
      `    <content type="html">${escapeXml(contentHtml)}</content>`,
      ...(e.tags ?? []).map((t) => `    <category term="${escapeXml(t)}"/>`),
      '  </entry>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <title>${escapeXml(siteName)} changelog</title>`,
    `  <subtitle>New features, improvements and fixes shipped to ${escapeXml(siteName)}.</subtitle>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(page)}"/>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(origin + '/changelog.xml')}"/>`,
    `  <id>${escapeXml(page)}</id>`,
    `  <updated>${escapeXml(updated)}</updated>`,
    `  <author><name>${escapeXml(siteName)}</name></author>`,
    ...items,
    '</feed>',
    '',
  ].join('\n');
}
