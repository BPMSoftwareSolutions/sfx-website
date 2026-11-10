// @ts-check
/**
 * In-memory static asset server for /public.
 *
 * Every file is read once at startup, hashed (ETag + fingerprint) and, for text types,
 * precompressed with brotli and gzip. Requests are resolved by exact map lookup only —
 * user input is never joined onto a filesystem path.
 *
 * In development, changed files are re-read on access and the directory is rescanned
 * (at most once per second) when a lookup misses, so edits show up without a restart.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { etagMatches, negotiateEncoding } from './http.js';

const TYPES = /** @type {Record<string, string>} */ ({
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.pdf': 'application/pdf',
});

const COMPRESSIBLE = new Set(['.css', '.js', '.mjs', '.svg', '.webmanifest', '.json', '.xml', '.txt', '.html', '.ico']);

const IMMUTABLE = 'public, max-age=31536000, immutable';
const SHORT = 'public, max-age=300';

/**
 * @typedef {Object} Asset
 * @property {string} urlPath
 * @property {string} filePath
 * @property {Buffer} body
 * @property {Buffer | null} br
 * @property {Buffer | null} gzip
 * @property {string} etag
 * @property {string} hash      short content hash used as the ?v= fingerprint
 * @property {string} contentType
 * @property {boolean} compressible
 * @property {number} mtimeMs
 * @property {number} size
 */

/**
 * @param {string} filePath
 * @param {string} urlPath
 * @returns {Asset}
 */
function loadAsset(filePath, urlPath) {
  const stat = fs.statSync(filePath);
  const body = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const digest = crypto.createHash('sha256').update(body).digest('hex');
  const compressible = COMPRESSIBLE.has(ext);
  let br = null;
  let gzip = null;
  if (compressible && body.length > 256) {
    const b = zlib.brotliCompressSync(body, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length },
    });
    const g = zlib.gzipSync(body, { level: 9 });
    if (b.length < body.length) br = b;
    if (g.length < body.length) gzip = g;
  }
  return {
    urlPath,
    filePath,
    body,
    br,
    gzip,
    etag: `W/"${digest.slice(0, 20)}"`,
    hash: digest.slice(0, 8),
    contentType: TYPES[ext] ?? 'application/octet-stream',
    compressible,
    mtimeMs: stat.mtimeMs,
    size: stat.size,
  };
}

/**
 * @param {string} rootDir
 * @returns {Map<string, Asset>}
 */
function scanDir(rootDir) {
  /** @type {Map<string, Asset>} */
  const map = new Map();
  if (!fs.existsSync(rootDir)) return map;
  /** @param {string} dir */
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const urlPath = '/' + path.relative(rootDir, full).split(path.sep).join('/');
        map.set(urlPath, loadAsset(full, urlPath));
      }
    }
  };
  walk(rootDir);
  return map;
}

/**
 * @param {string} rootDir
 * @param {{dev?: boolean}} [opts]
 */
export function createStaticAssets(rootDir, opts = {}) {
  const dev = opts.dev ?? false;
  let assets = scanDir(rootDir);
  let lastScan = Date.now();

  /**
   * @param {string} urlPath decoded request path, e.g. "/css/site.css"
   * @returns {Asset | undefined}
   */
  function get(urlPath) {
    let asset = assets.get(urlPath);
    if (!dev) return asset;
    if (asset) {
      try {
        const stat = fs.statSync(asset.filePath);
        if (stat.mtimeMs !== asset.mtimeMs || stat.size !== asset.size) {
          asset = loadAsset(asset.filePath, urlPath);
          assets.set(urlPath, asset);
        }
      } catch {
        assets.delete(urlPath);
        return undefined;
      }
      return asset;
    }
    if (Date.now() - lastScan > 1000) {
      assets = scanDir(rootDir);
      lastScan = Date.now();
      asset = assets.get(urlPath);
    }
    return asset;
  }

  /**
   * Fingerprinted URL for templates: "/css/site.css" -> "/css/site.css?v=1a2b3c4d".
   * Unknown files are returned unchanged.
   * @param {string} urlPath
   */
  function url(urlPath) {
    const asset = get(urlPath);
    return asset ? `${urlPath}?v=${asset.hash}` : urlPath;
  }

  return { get, url, count: () => assets.size };
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {Asset} asset
 * @param {string | null} version  value of the ?v= query parameter
 */
export function serveAsset(req, res, asset, version) {
  res.setHeader('Content-Type', asset.contentType);
  res.setHeader('ETag', asset.etag);
  res.setHeader('Cache-Control', version && version === asset.hash ? IMMUTABLE : SHORT);
  if (asset.compressible) res.setHeader('Vary', 'Accept-Encoding');

  if (etagMatches(req.headers['if-none-match'], asset.etag)) {
    res.statusCode = 304;
    res.removeHeader('Content-Type');
    res.end();
    return;
  }

  /** @type {string[]} */
  const available = [];
  if (asset.br) available.push('br');
  if (asset.gzip) available.push('gzip');
  const encoding = available.length ? negotiateEncoding(req.headers['accept-encoding'], available) : null;
  const body = encoding === 'br' ? asset.br : encoding === 'gzip' ? asset.gzip : asset.body;
  if (encoding) res.setHeader('Content-Encoding', encoding);

  res.statusCode = 200;
  res.setHeader('Content-Length', /** @type {Buffer} */ (body).length);
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}
