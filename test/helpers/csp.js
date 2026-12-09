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
 *
 * The review page alone (docs/gcp-integration-plan.md GD12; policy/http v2 responseClasses.reviewPage, whose CSP
 * frames this origin) may hold one more: a same-origin <iframe> with an empty sandbox (no allowance) whose source is
 * the review's page route of the conversation the page shows. A page is the review page when it carries the review
 * panel's hook (data-wb-review) and, when it names its own URL (og:url), that URL is the conversation's review route.
 *
 * A design page alone (Workbench › Designs; policy/http v3 responseClasses.designPage, whose CSP frames the loopback host) may
 * hold one more: its frame (wb-des-frame) whose source is one the class frames, showing the design the page names for itself
 * (og:url, a design's route) under the designs folder (policy/designs folder), and the link that opens that same source in its
 * own tab (target _blank, rel noopener).
 *
 * assertDeliveredDocument({html, headers}): the document the review's page route serves (the delivered page's
 * verified bytes) checked against its own response class instead (policy/http v2 responseClasses.deliveredDocument):
 * the response carries exactly that class's CSP (a sandbox with no allowance, then the class's directives, no script
 * source), and the markup runs nothing and loads nothing it does not grant: no script, handler, frame, object, base
 * or loading link, and images only from data: (its inline styles are what the class allows).
 */
import assert from 'node:assert/strict';
import { outboundLinks } from '../../src/content/site.js';
import { httpPolicy } from '../../src/policy/http.js';
import { endpoints } from '../../src/policy/endpoints.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { designsPolicy } from '../../src/policy/designs.js';

/** https origins the CSP lets a page load frames and images from. */
const frameOrigins = (httpPolicy.csp.directives['frame-src'] ?? []).filter((s) => s.startsWith('https://'));
const imageOrigins = httpPolicy.csp.directives['img-src'].filter((s) => s.startsWith('https://'));
/** @param {string} url @param {string[]} origins */
const fromOrigin = (url, origins) => origins.some((o) => url.startsWith(`${o}/`));

const ABSOLUTE_URL = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i;
const wb = workbenchPaths(endpoints.adminWorkbench);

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
 * The conversation whose review page this document is, or null when it is not the review page: it carries the review
 * panel's hook, and the URL it names for itself (og:url), when it names one, is that conversation's review route.
 * @param {string} html @param {string} conversationId the conversation the frame's source names
 */
function isReviewPageOf(html, conversationId) {
  if (!/\sdata-wb-review(?:[\s=>])/.test(html)) return false;
  const own = /<meta\s+property="og:url"\s+content="([^"]*)"/.exec(html)?.[1];
  if (own === undefined) return true;
  try {
    // Fixture renderings name themselves by path alone; served pages by absolute URL. Either way the path decides.
    return new URL(decode(own), 'http://same-origin.invalid').pathname === wb.review(conversationId);
  } catch {
    return false;
  }
}

/**
 * Whether an iframe is the review page's own frame: an empty sandbox, a same-origin source on the review's page route.
 * @param {{name: string, value: string}[]} attrs @param {string} html
 */
function reviewFrame(attrs, html) {
  const sandbox = attrs.find((a) => a.name === 'sandbox');
  const src = attrs.find((a) => a.name === 'src')?.value ?? '';
  if (!sandbox || sandbox.value.trim() !== '' || ABSOLUTE_URL.test(src)) return false;
  let url;
  try {
    url = new URL(src, 'http://same-origin.invalid');
  } catch {
    return false;
  }
  const route = wb.parse(url.pathname);
  if (route?.kind !== 'review-page' || url.host !== 'same-origin.invalid') return false;
  // Only the query the page route reads: the delivered turn.
  if ([...url.searchParams.keys()].some((k) => k !== 'turn')) return false;
  return isReviewPageOf(html, route.id);
}

/** The sources the design page's class frames, each a scheme, a host and any port (http://127.0.0.1:*). */
const designSources = httpPolicy.responseClasses.designPage.frameSrc.map((p) => /^([a-z]+):\/\/([^:/]+):\*$/.exec(p)).filter((m) => m !== null);

/**
 * The source of a design page's frame, or null when this is not a design page or its frame is not one the class allows: the page names
 * itself (og:url) by a design's route, and its frame (wb-des-frame) shows that design under the designs folder from a source the class
 * frames.
 * @param {string} html
 */
function designFrameOf(html) {
  const own = /<meta\s+property="og:url"\s+content="([^"]*)"/.exec(html)?.[1];
  const src = /<iframe\b[^>]*\sclass="wb-des-frame"[^>]*\ssrc="([^"]*)"/.exec(html)?.[1];
  if (own === undefined || src === undefined) return null;
  try {
    const route = wb.parse(new URL(decode(own), 'http://same-origin.invalid').pathname);
    const url = new URL(decode(src));
    const framed = designSources.some((m) => url.protocol === `${m[1]}:` && url.hostname === m[2] && url.port !== '');
    return route?.kind === 'design' && framed && url.pathname.startsWith(`/${designsPolicy.folder}/${route.id}/`) ? decode(src) : null;
  } catch {
    return null;
  }
}

/**
 * @param {string} html
 * @param {string} origin  the page's own origin (canonical / og:url / og:image point at it)
 * @param {string} [label]
 */
export function assertCspSafe(html, origin, label = 'page') {
  const problems = [];
  const designFrame = designFrameOf(html);
  for (const { tag, attrs, raw } of tags(html)) {
    if (tag === 'style') problems.push(`<style> element: ${raw}`);
    const attr = (/** @type {string} */ n) => attrs.find((a) => a.name === n)?.value;
    const jsonLd = tag === 'script' && attr('type') === 'application/ld+json' && attr('src') === undefined;
    if (tag === 'script' && attr('src') === undefined && !jsonLd) problems.push(`inline <script>: ${raw}`);
    const allowedFrame = tag === 'iframe' && (fromOrigin(attr('src') ?? '', frameOrigins) || reviewFrame(attrs, html) || (designFrame !== null && attr('src') === designFrame));
    if (['iframe', 'object', 'embed', 'frame'].includes(tag) && !allowedFrame) problems.push(`<${tag}> is not allowed: ${raw}`);
    for (const { name, value } of attrs) {
      if (name === 'style') problems.push(`style attribute: ${raw}`);
      if (/^on[a-z]+$/.test(name)) problems.push(`inline event handler ${name}: ${raw}`);
      if (/^\s*javascript:/i.test(value)) problems.push(`javascript: URL in ${name}: ${raw}`);
      if (['href', 'src', 'srcset', 'action', 'poster', 'data', 'content', 'formaction', 'xlink:href'].includes(name) && ABSOLUTE_URL.test(value.trim())) {
        const url = value.trim();
        const own = url === origin || url.startsWith(`${origin}/`);
        const noopener = /(?:^|\s)noopener(?:\s|$)/.test(attr('rel') ?? '');
        const approvedLink = tag === 'a' && name === 'href' && (outboundLinks.includes(url) || (url.startsWith('https://') && noopener)
          || (designFrame !== null && url === designFrame && noopener && attr('target') === '_blank'));
        const allowedLoad = (tag === 'iframe' && name === 'src' && allowedFrame) || (tag === 'img' && name === 'src' && fromOrigin(url, imageOrigins));
        if (!own && !approvedLink && !allowedLoad) problems.push(`external URL in <${tag} ${name}>: ${url}`);
      }
    }
  }
  assert.deepEqual(problems, [], `${label} is not CSP-safe:\n  ${problems.join('\n  ')}`);
}

/** The directives of a CSP header value, by name. @param {string} value */
const directivesOf = (value) => new Map(value.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const [name, ...sources] = d.split(/\s+/); return [name, sources]; }));

/**
 * A delivered document checked against its own response class (GD12), not the site's.
 * @param {{html: string, headers: import('node:http').IncomingHttpHeaders, label: string}} doc
 */
export function assertDeliveredDocument({ html, headers, label }) {
  const cls = httpPolicy.responseClasses.deliveredDocument;
  const problems = [];
  const csp = String(headers['content-security-policy'] ?? '');
  const directives = directivesOf(csp);
  const [first] = directives.keys();
  if (first !== 'sandbox' || (directives.get('sandbox') ?? []).length !== cls.csp.sandbox.length) problems.push(`the CSP does not open with a sandbox without allowances: ${csp}`);
  const expected = new Map([['sandbox', cls.csp.sandbox], ...Object.entries(cls.csp.directives)]);
  if (JSON.stringify([...directives]) !== JSON.stringify([...expected])) problems.push(`the CSP is not the delivered document's: ${csp}`);
  if (headers['x-frame-options'] !== cls.frameOptions) problems.push(`X-Frame-Options ${headers['x-frame-options']}`);
  if (headers['x-content-type-options'] !== cls.contentTypeOptions) problems.push(`X-Content-Type-Options ${headers['x-content-type-options']}`);
  for (const { tag, attrs, raw } of tags(html)) {
    const attr = (/** @type {string} */ n) => attrs.find((a) => a.name === n)?.value;
    if (tag === 'script') problems.push(`<script>: ${raw}`);
    if (['iframe', 'object', 'embed', 'frame', 'base'].includes(tag)) problems.push(`<${tag}>: ${raw}`);
    if (tag === 'link' && /(?:^|\s)(?:stylesheet|preload|prefetch|modulepreload|icon|manifest)(?:\s|$)/i.test(attr('rel') ?? '')) problems.push(`a loading <link>: ${raw}`);
    if (tag === 'img' && !(attr('src') ?? '').startsWith('data:')) problems.push(`an image not from data:: ${raw}`);
    for (const { name, value } of attrs) {
      if (/^on[a-z]+$/.test(name)) problems.push(`inline event handler ${name}: ${raw}`);
      if (/^\s*javascript:/i.test(value)) problems.push(`javascript: URL in ${name}: ${raw}`);
      if (name === 'srcset') problems.push(`srcset: ${raw}`);
    }
  }
  assert.deepEqual(problems, [], `${label} is not safe under its own response class:\n  ${problems.join('\n  ')}`);
}
