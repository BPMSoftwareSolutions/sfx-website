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
 *
 * Content types, compressibility, compression levels, offered encodings and the cache policy for
 * versioned / unversioned assets come only from the injected HTTP policy (src/policy/http.json).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { cacheControlHeader, etagMatches, negotiateEncoding } from './http.js';

/** @typedef {import('../policy/http.js').HttpPolicy} HttpPolicy */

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
 * @param {string} rootDir
 * @param {{dev?: boolean, policy: HttpPolicy}} opts
 */
export function createStaticAssets(rootDir, opts) {
  const dev = opts.dev ?? false;
  const { contentTypes, defaultContentType } = opts.policy.static;
  const compressibleExtensions = new Set(opts.policy.static.compressibleExtensions);
  const { encodings, static: levels } = opts.policy.compression;
  const versionedCache = cacheControlHeader(opts.policy.cache.versionedAsset);
  const unversionedCache = cacheControlHeader(opts.policy.cache.unversionedAsset);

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
    const compressible = compressibleExtensions.has(ext);
    let br = null;
    let gzip = null;
    if (compressible && body.length > levels.compressAboveBytes) {
      if (encodings.includes('br')) {
        const b = zlib.brotliCompressSync(body, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: levels.brotliQuality, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length },
        });
        if (b.length < body.length) br = b;
      }
      if (encodings.includes('gzip')) {
        const g = zlib.gzipSync(body, { level: levels.gzipLevel });
        if (g.length < body.length) gzip = g;
      }
    }
    return {
      urlPath,
      filePath,
      body,
      br,
      gzip,
      etag: `W/"${digest.slice(0, 20)}"`,
      hash: digest.slice(0, 8),
      contentType: Object.hasOwn(contentTypes, ext) ? contentTypes[ext] : defaultContentType,
      compressible,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
    };
  }

  /**
   * @returns {Map<string, Asset>}
   */
  function scanDir() {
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

  let assets = scanDir();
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
      assets = scanDir();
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

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {Asset} asset
   * @param {string | null} version  value of the ?v= query parameter
   */
  function serve(req, res, asset, version) {
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('ETag', asset.etag);
    res.setHeader('Cache-Control', version && version === asset.hash ? versionedCache : unversionedCache);
    if (asset.compressible) res.setHeader('Vary', 'Accept-Encoding');

    if (etagMatches(req.headers['if-none-match'], asset.etag)) {
      res.statusCode = 304;
      res.removeHeader('Content-Type');
      res.end();
      return;
    }

    // Offered codings in policy preference order, limited to the ones this asset was precompressed with.
    const available = encodings.filter((e) => (e === 'br' ? asset.br : e === 'gzip' ? asset.gzip : null));
    const encoding = available.length ? negotiateEncoding(req.headers['accept-encoding'], available) : null;
    const body = encoding === 'br' ? asset.br : encoding === 'gzip' ? asset.gzip : asset.body;
    if (encoding) res.setHeader('Content-Encoding', encoding);

    res.statusCode = 200;
    res.setHeader('Content-Length', /** @type {Buffer} */ (body).length);
    if (req.method === 'HEAD') res.end();
    else res.end(body);
  }

  return { get, url, serve, count: () => assets.size };
}
