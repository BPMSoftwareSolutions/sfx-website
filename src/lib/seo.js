// @ts-check
/**
 * robots.txt, sitemap.xml and the changelog Atom feed.
 *
 * Each feed is built in two steps: a MODEL (plain data, the contract: contracts/observed/robots.schema.json,
 * contracts/observed/sitemap.schema.json and contracts/observed/atom-feed.schema.json) and a serializer
 * from that model. The server serves the serialization of the model; tests observe the model against its
 * contract. robots.txt rules are crawler POLICY (src/policy/crawlers.json, contracts/policy/crawlers.schema.json).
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

/**
 * @typedef {{userAgent: string, allow: string[], disallow: string[]}} RobotsRule
 * @typedef {{rules: RobotsRule[], sitemap: string}} RobotsModel
 */

/**
 * @param {string} origin
 * @param {{rules: RobotsRule[]}} crawlers  crawler policy
 * @param {string} sitemapPath              the sitemap endpoint (system endpoints)
 * @returns {RobotsModel}
 */
export function robotsModel(origin, crawlers, sitemapPath) {
  return {
    rules: crawlers.rules.map((r) => ({ userAgent: r.userAgent, allow: [...r.allow], disallow: [...r.disallow] })),
    sitemap: `${origin}${sitemapPath}`,
  };
}

/** @param {RobotsModel} model */
export function robotsTxtFrom(model) {
  const lines = [];
  for (const r of model.rules) {
    lines.push(`User-agent: ${r.userAgent}`, ...r.allow.map((p) => `Allow: ${p}`), ...r.disallow.map((p) => `Disallow: ${p}`), '');
  }
  lines.push(`Sitemap: ${model.sitemap}`, '');
  return lines.join('\n');
}

/**
 * @typedef {{urls: {loc: string, lastmod: string}[]}} SitemapModel
 */

/**
 * Registered pages (at the site date), then the content pages the content store publishes (each at its
 * own date, e.g. every listed article at its permanent URL).
 * @param {string} origin
 * @param {import('../content/site.js').PageDef[]} pages
 * @param {string} lastmod  YYYY-MM-DD
 * @param {{path: string, lastmod: string}[]} [content]  published content pages; lastmod YYYY-MM-DD
 * @returns {SitemapModel}
 */
export function sitemapModel(origin, pages, lastmod, content = []) {
  return {
    urls: [
      ...pages.filter((p) => p.sitemap !== false && !p.noindex).map((p) => ({ loc: origin + p.path, lastmod })),
      ...content.map((c) => ({ loc: origin + c.path, lastmod: c.lastmod })),
    ],
  };
}

/** @param {SitemapModel} model */
export function sitemapXmlFrom(model) {
  const urls = model.urls.map(
    (u) => `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n  </url>`
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * @param {string} origin
 * @param {import('../content/site.js').PageDef[]} pages
 * @param {string} lastmod  YYYY-MM-DD
 */
export function sitemapXml(origin, pages, lastmod) {
  return sitemapXmlFrom(sitemapModel(origin, pages, lastmod));
}

/**
 * `published` and `authors` are optional: the changelog feed has neither, the articles feed both.
 * @typedef {{id: string, title: string, link: string, published?: string, updated: string, summary: string, contentHtml: string, categories: string[], authors?: string[]}} AtomEntry
 * @typedef {{title: string, subtitle: string, id: string, alternate: string, self: string, updated: string, author: string, entries: AtomEntry[]}} AtomModel
 */

/**
 * The feed's `updated` is the newest entry's date. With no entries (a valid, empty Atom feed) it is
 * `lastmod`, the same site date the sitemap uses, so the feed stays deterministic.
 * @param {string} origin
 * @param {import('../content/changelog.js').ChangelogEntry[]} entries
 * @param {{siteName: string, lastmod: string}} opts  lastmod: YYYY-MM-DD
 * @returns {AtomModel}
 */
export function atomModel(origin, entries, { siteName, lastmod }) {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const page = `${origin}/changelog`;
  return {
    title: `${siteName} changelog`,
    subtitle: `Release notes for ${siteName}.`,
    id: page,
    alternate: page,
    self: `${origin}/changelog.xml`,
    updated: `${sorted[0]?.date ?? lastmod}T00:00:00Z`,
    author: siteName,
    entries: sorted.map((e) => {
      const link = `${page}#${encodeURIComponent(e.slug)}`;
      return {
        id: link,
        title: e.title,
        link,
        updated: `${e.date}T00:00:00Z`,
        summary: e.summary,
        // Escaped markup; the serializer escapes it again as the text of type="html" content.
        contentHtml: `<p>${escapeXml(e.summary)}</p>` + (e.items?.length ? `<ul>${e.items.map((i) => `<li>${escapeXml(i)}</li>`).join('')}</ul>` : ''),
        categories: [...(e.tags ?? [])],
      };
    }),
  };
}

/** @param {AtomModel} model */
export function atomXmlFrom(model) {
  const items = model.entries.map((e) =>
    [
      '  <entry>',
      `    <title>${escapeXml(e.title)}</title>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(e.link)}"/>`,
      `    <id>${escapeXml(e.id)}</id>`,
      ...(e.published ? [`    <published>${escapeXml(e.published)}</published>`] : []),
      `    <updated>${escapeXml(e.updated)}</updated>`,
      ...(e.authors ?? []).map((a) => `    <author><name>${escapeXml(a)}</name></author>`),
      `    <summary>${escapeXml(e.summary)}</summary>`,
      `    <content type="html">${escapeXml(e.contentHtml)}</content>`,
      ...e.categories.map((t) => `    <category term="${escapeXml(t)}"/>`),
      '  </entry>',
    ].join('\n')
  );
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <title>${escapeXml(model.title)}</title>`,
    `  <subtitle>${escapeXml(model.subtitle)}</subtitle>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(model.alternate)}"/>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(model.self)}"/>`,
    `  <id>${escapeXml(model.id)}</id>`,
    `  <updated>${escapeXml(model.updated)}</updated>`,
    `  <author><name>${escapeXml(model.author)}</name></author>`,
    ...items,
    '</feed>',
    '',
  ].join('\n');
}

/**
 * @param {string} origin
 * @param {import('../content/changelog.js').ChangelogEntry[]} entries
 * @param {{siteName: string, lastmod: string}} opts
 */
export function changelogAtom(origin, entries, opts) {
  return atomXmlFrom(atomModel(origin, entries, opts));
}
