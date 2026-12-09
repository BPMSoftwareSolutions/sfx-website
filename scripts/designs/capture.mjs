// @ts-check
/**
 * What a design serves, captured for publishing (scripts/designs/publish.mjs; policy/designs publish): every address under the designs
 * folder, or another folder the files server serves (policy/designs files.roots), that the design reaches, as its own server or the files
 * server answers it on this machine (scripts/designs/host.mjs), each kept by its digest. It starts from the design's pages and every file the repository tracks in its folder (outside any folder policy/designs
 * publish.skip names), and follows every address a text response names (its attributes, its stylesheets' url() and @import, its scripts'
 * imports and fetches, and any quoted path ending in an extension the files server knows, policy/designs files.types) until nothing new
 * is named. A reference is read as from the address that names it, from the design's own page, from the own page of the design the naming
 * address is under (a script's fetch resolves against the page that runs it), and from the site's root (data names paths from there). A
 * redirect is followed to where it points; what answers anything but 200 is not kept. Each distinct response is read for addresses once,
 * so a page that names itself under a deeper path cannot run on forever.
 *
 * A file its folder tracks that the design's own server doesn't answer is kept as the files server answers it (its bytes, typed by its
 * extension, policy/designs files.types): another design's server may serve it at that address, building it when a page asks (the
 * infographic layer's artwork, by digest), and the app finds it under the design whose folder holds it.
 *
 *   capture({ origin, name, pages, tracked, policy, readTracked, fetchImpl })
 *     -> { files: {<address>: {sha256, type, bytes}}, bytesOf: Map<sha256, Buffer>, missed: string[] }
 *   origin: where the design is served (http://127.0.0.1:<port>); pages: its pages (cms/design pages); tracked: the paths its folder's
 *   files have under the repository's root; readTracked: a tracked file's bytes, by that path; missed: each address named that didn't
 *   answer, with what it answered (a reference counts as missed only when it answered from none of the places it is read from)
 */
import { createHash } from 'node:crypto';

/** @typedef {import('../../src/policy/designs.js').DesignsPolicy} DesignsPolicy */

/** An address (a path from the root, without its leading slash) as a URL path: each segment encoded, its slashes kept. @param {string} a */
const encodePath = (a) => a.split('/').map(encodeURIComponent).join('/');

/** A content type as a manifest keeps it: its media type, and its charset when it names one. @param {string | null} header @param {string} other */
export function typeOf(header, other) {
  const [main, ...params] = String(header ?? '').toLowerCase().split(';').map((s) => s.trim());
  if (!/^[a-z]+\/[a-z0-9.+-]+$/.test(main)) return other;
  const charset = params.find((p) => /^charset=[a-z0-9-]+$/.test(p));
  return charset ? `${main}; ${charset}` : main;
}

/**
 * Every reference a text names, as it is written.
 * @param {string} text @param {string[]} extensions the extensions a quoted path may end in (policy/designs files.types)
 * @returns {string[]}
 */
export function referencesIn(text, extensions) {
  const ext = extensions.map((e) => e.replace(/^\./, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const patterns = [
    /\b(?:src|href|poster|data|action)\s*=\s*["']([^"'<>]+)["']/gi,
    /url\(\s*["']?([^"')]+?)["']?\s*\)/gi,
    /@import\s+["']([^"']+)["']/gi,
    /\b(?:import|export)\s[^;'"`]*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["'`]([^"'`$]+)["'`]\s*\)/g,
    /\bimport\s+["']([^"']+)["']/g,
    /\bfetch\s*\(\s*["'`]([^"'`$]+)["'`]/g,
    new RegExp(`["'\`]([^"'\`\\s<>()]+?\\.(?:${ext}))(?:[?#][^"'\`\\s]*)?["'\`]`, 'gi'),
  ];
  /** @type {string[]} */
  const found = [];
  for (const pattern of patterns) for (const m of text.matchAll(pattern)) found.push(m[1].trim());
  for (const m of text.matchAll(/\bsrcset\s*=\s*["']([^"']+)["']/gi)) for (const part of m[1].split(',')) found.push(part.trim().split(/\s+/)[0]);
  return found.filter((r) => r && !/^(?:data|blob|javascript|mailto|about):/i.test(r) && !r.startsWith('#') && !r.includes('${'));
}

/**
 * @param {{
 *   origin: string, name: string, pages: string[], tracked: string[], policy: DesignsPolicy,
 *   readTracked: (path: string) => Buffer, fetchImpl?: typeof fetch,
 * }} opts
 */
export async function capture({ origin, name, pages, tracked, policy: P, readTracked, fetchImpl = fetch }) {
  const folder = P.folder;
  const own = `${folder}/${name}/`;
  const extensions = Object.keys(P.files.types);
  /** @type {Record<string, {sha256: string, type: string, bytes: number}>} */
  const files = {};
  /** @type {Map<string, Buffer>} */
  const bytesOf = new Map();
  /** What each address answered. @type {Map<string, number>} */
  const status = new Map();
  /** Every address named, each with the places it may be read as: one for a page, up to four for a reference. A tracked file is not named: a
   * design's own server may serve its folder's files or not, as it chooses. @type {string[][]} */
  const named = [];
  /** Each distinct response read for addresses once. */
  const read = new Set();
  const seen = new Set();
  /** @type {string[]} */
  const queue = [];

  /**
   * The address a URL names, when it is one of this origin's under the designs folder or another folder the files server serves (policy/
   * designs files.roots), which a design's pages read from the root: the repository's stylesheets, say. @param {URL} url
   */
  const addressOf = (url) => {
    if (url.origin !== origin) return null;
    let address;
    try { address = decodeURIComponent(url.pathname).slice(1); } catch { return null; }
    if (!address.includes('/') || !P.files.roots.includes(address.split('/')[0]) || address.split('/').some((s) => s.startsWith('.')) || /[\\\0]/.test(address)) return null;
    return address;
  };
  /** @param {string} address */
  const add = (address) => { if (!seen.has(address)) { seen.add(address); queue.push(address); } };
  /** A reference, from each place it may be read from (above). @param {string} ref @param {string} from */
  const follow = (ref, from) => {
    /** @type {string[]} */
    const as = [];
    const under = from.split('/').slice(0, 2).join('/');
    for (const base of [`${origin}/${encodePath(from)}`, `${origin}/${encodePath(own)}`, `${origin}/${encodePath(`${under}/`)}`, `${origin}/`]) {
      try {
        const address = addressOf(new URL(ref, base));
        if (address && !as.includes(address)) as.push(address);
      } catch { /* not an address */ }
    }
    if (as.length) named.push(as);
    as.forEach(add);
  };

  /** @param {string} address */
  async function one(address) {
    const res = await fetchImpl(`${origin}/${encodePath(address)}`, { redirect: 'manual' });
    status.set(address, res.status);
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.arrayBuffer().catch(() => {});
      follow(/** @type {string} */ (res.headers.get('location')), address);
      return;
    }
    if (res.status !== 200) {
      await res.arrayBuffer().catch(() => {});
      return;
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const type = typeOf(res.headers.get('content-type'), P.files.other);
    files[address] = { sha256, type, bytes: bytes.length };
    bytesOf.set(sha256, bytes);
    if (P.publish.read.includes(type.split(';')[0]) && !read.has(sha256)) {
      read.add(sha256);
      for (const ref of referencesIn(bytes.toString('utf8'), extensions)) follow(ref, address);
    }
  }

  for (const page of pages) { named.push([`${own}${page}`]); add(`${own}${page}`); }
  const sweep = tracked.filter((file) => {
    const rest = file.startsWith(own) ? file.slice(own.length) : null;
    return rest && !P.publish.skip.includes(rest.split('/')[0]) && !rest.split('/').some((s) => s.startsWith('.'));
  });
  sweep.forEach(add);

  await new Promise((resolve, reject) => {
    let active = 0;
    const pump = () => {
      if (!queue.length && !active) return resolve(undefined);
      while (active < P.publish.concurrency.requests && queue.length) {
        const address = /** @type {string} */ (queue.shift());
        active += 1;
        one(address).then(() => { active -= 1; pump(); }, reject);
      }
    };
    pump();
  });
  const answered = (/** @type {string} */ a) => { const n = status.get(a) ?? 0; return n === 200 || (n >= 300 && n < 400); };
  // What its folder tracks and its own server doesn't answer, as the files server answers it.
  for (const file of sweep.filter((f) => !answered(f))) {
    const bytes = readTracked(file);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const ext = /\.[^./]+$/.exec(file)?.[0].toLowerCase() ?? '';
    files[file] = { sha256, type: typeOf(P.files.types[ext] ?? null, P.files.other), bytes: bytes.length };
    bytesOf.set(sha256, bytes);
  }
  const missed = [...new Set(named.filter((as) => !as.some(answered)).map((as) => `${status.get(as[0])} ${as[0]}`))].sort();
  return { files, bytesOf, missed };
}
