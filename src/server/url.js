// @ts-check
/** Request-target parsing. */

/**
 * Parse the request target. Leading runs of slashes/backslashes are collapsed so
 * "//evil.example/x" can never be read as a host.
 * @param {string | undefined} raw
 * @returns {URL | null}
 */
export function parseUrl(raw) {
  let target = raw || '/';
  if (!target.startsWith('/') && !target.startsWith('\\')) {
    try {
      const abs = new URL(target); // absolute-form request target
      target = abs.pathname + abs.search;
    } catch {
      return null;
    }
  }
  target = target.replace(/^[/\\]+/, '/');
  try {
    return new URL(target, 'http://internal.invalid');
  } catch {
    return null;
  }
}

/**
 * Query parameters as a plain object (first value wins).
 * @param {URL} url
 * @returns {Record<string, string>}
 */
export function queryObject(url) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [k, v] of url.searchParams) if (!Object.hasOwn(out, k)) out[k] = v;
  return out;
}
