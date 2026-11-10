// @ts-check
/**
 * assertCspSafe(html, origin): markup the strict Content-Security-Policy (src/lib/security.js) will
 * render without breaking, and that loads nothing from other origins. One definition, used over every
 * page the server can produce (test/invariants/csp.test.js).
 */
import assert from 'node:assert/strict';
import { outboundLinks } from '../../src/content/site.js';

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
    if (tag === 'script' && !attrs.some((a) => a.name === 'src')) problems.push(`inline <script>: ${raw}`);
    if (['iframe', 'object', 'embed', 'frame'].includes(tag)) problems.push(`<${tag}> is not allowed: ${raw}`);
    for (const { name, value } of attrs) {
      if (name === 'style') problems.push(`style attribute: ${raw}`);
      if (/^on[a-z]+$/.test(name)) problems.push(`inline event handler ${name}: ${raw}`);
      if (/^\s*javascript:/i.test(value)) problems.push(`javascript: URL in ${name}: ${raw}`);
      if (['href', 'src', 'srcset', 'action', 'poster', 'data', 'content', 'formaction', 'xlink:href'].includes(name) && ABSOLUTE_URL.test(value.trim())) {
        const url = value.trim();
        const own = url === origin || url.startsWith(`${origin}/`);
        const approvedLink = tag === 'a' && name === 'href' && outboundLinks.includes(url);
        if (!own && !approvedLink) problems.push(`external URL in <${tag} ${name}>: ${url}`);
      }
    }
  }
  assert.deepEqual(problems, [], `${label} is not CSP-safe:\n  ${problems.join('\n  ')}`);
}
