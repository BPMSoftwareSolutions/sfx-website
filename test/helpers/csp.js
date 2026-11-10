// @ts-check
/**
 * assertCspSafe(html, origin): markup the strict Content-Security-Policy (src/lib/security.js) will
 * render without breaking, and that loads nothing from other origins. One definition, used over every
 * page the server can produce (test/invariants/csp.test.js).
 *
 * The only exceptions are the ones the CSP itself grants (src/policy/http.json): frames from the frame-src
 * origins (the privacy-enhanced YouTube embed), images from the https origins of img-src (YouTube
 * thumbnails), JSON-LD data blocks (type application/ld+json: data, never executed), and external links
 * that carry rel=noopener (article content and share links; navigation only, nothing is loaded).
 */
import assert from 'node:assert/strict';
import { outboundLinks } from '../../src/content/site.js';
import { httpPolicy } from '../../src/policy/http.js';

/** https origins the CSP lets a page load frames and images from. */
const frameOrigins = (httpPolicy.csp.directives['frame-src'] ?? []).filter((s) => s.startsWith('https://'));
const imageOrigins = httpPolicy.csp.directives['img-src'].filter((s) => s.startsWith('https://'));
/** @param {string} url @param {string[]} origins */
const fromOrigin = (url, origins) => origins.some((o) => url.startsWith(`${o}/`));

const ABSOLUTE_URL = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i;

/** @param {string} s */
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/**
 * Tags with their attributes (comments and text excluded).
 * @param {string} html
 */
function* tags(html) {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of withoutComments.matchAll(/<([a-zA-Z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const attrs = [...m[2].matchAll(/([^\s"'=/<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((a) => ({
      name: a[1].toLowerCase(),
      value: decode(a[2] ?? a[3] ?? a[4] ?? ''),
    }));
    yield { tag: m[1].toLowerCase(), attrs, raw: m[0] };
  }
}

/**
 * @param {string} html
 * @param {string} origin  the page's own origin (canonical / og:url / og:image point at it)
 * @param {string} [label]
 */
export function assertCspSafe(html, origin, label = 'page') {
  const problems = [];
  for (const { tag, attrs, raw } of tags(html)) {
    if (tag === 'style') problems.push(`<style> element: ${raw}`);
    const attr = (/** @type {string} */ n) => attrs.find((a) => a.name === n)?.value;
    const jsonLd = tag === 'script' && attr('type') === 'application/ld+json' && attr('src') === undefined;
    if (tag === 'script' && attr('src') === undefined && !jsonLd) problems.push(`inline <script>: ${raw}`);
    const allowedFrame = tag === 'iframe' && fromOrigin(attr('src') ?? '', frameOrigins);
    if (['iframe', 'object', 'embed', 'frame'].includes(tag) && !allowedFrame) problems.push(`<${tag}> is not allowed: ${raw}`);
    for (const { name, value } of attrs) {
      if (name === 'style') problems.push(`style attribute: ${raw}`);
      if (/^on[a-z]+$/.test(name)) problems.push(`inline event handler ${name}: ${raw}`);
      if (/^\s*javascript:/i.test(value)) problems.push(`javascript: URL in ${name}: ${raw}`);
      if (['href', 'src', 'srcset', 'action', 'poster', 'data', 'content', 'formaction', 'xlink:href'].includes(name) && ABSOLUTE_URL.test(value.trim())) {
        const url = value.trim();
        const own = url === origin || url.startsWith(`${origin}/`);
        const approvedLink = tag === 'a' && name === 'href' && (outboundLinks.includes(url) || (url.startsWith('https://') && /(?:^|\s)noopener(?:\s|$)/.test(attr('rel') ?? '')));
        const allowedLoad = (tag === 'iframe' && name === 'src' && allowedFrame) || (tag === 'img' && name === 'src' && fromOrigin(url, imageOrigins));
        if (!own && !approvedLink && !allowedLoad) problems.push(`external URL in <${tag} ${name}>: ${url}`);
      }
    }
  }
  assert.deepEqual(problems, [], `${label} is not CSP-safe:\n  ${problems.join('\n  ')}`);
}
