// @ts-check
/**
 * Azure Blob content store over the REST API (no SDK). One container:
 *
 *   <collection>/<id>.json   a CMS document (application/json)
 *   binary/<id>              media bytes, stored with their content type
 *
 * Boundaries: every document is checked against its collection's contract before it is written and after it
 * is read (./documents.js), and every List Blobs page is parsed and checked against
 * contracts/external/blob-list.schema.json before it is read at all.
 *
 * Conditional writes map to Blob preconditions: ifMatch <etag> -> If-Match, ifMatch null -> If-None-Match: *.
 * A lost race (409/412) is a ContentConflictError, never a retry. Listings re-read only documents whose ETag
 * changed since this instance last read them, so the publishing service's periodic reload costs one List Blobs
 * call per collection plus the edits made elsewhere.
 */
import crypto from 'node:crypto';
import { ContentConflictError, assertCollection, assertDocument, assertSafeId, readDocument } from './documents.js';
import { validate as validateBlobList } from '../../generated/validators/blob-list.js';
import { describeErrors } from '../../lib/validate.js';
import { storagePolicy } from '../../policy/storage.js';

const POLICY = storagePolicy.blob;
const TRANSIENT = new Set(POLICY.retryStatuses);
const BINARY_PREFIX = 'binary/';
/**
 * Collections whose documents this instance keeps in memory between listings (revisions grow without bound;
 * estate readings are immutable and small, and grow only by an editor's capture; marks are small, about 0.6 KB each, and change only when a set
 * is published again, so listing them again reads only what changed; published designs likewise, about 0.5 KB each, their manifests apart).
 */
const CACHED = new Set(['articles', 'authors', 'categories', 'videos', 'media', 'settings', 'readings', 'marks', 'designs']);

export class BlobError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) {
    super(`Blob storage ${status}${code ? ` ${code}` : ''}: ${message}`);
    this.name = 'BlobError';
    this.status = status;
    this.code = code;
  }
}

/** @param {Response} res */
async function blobError(res) {
  const text = await res.text().catch(() => '');
  const code = res.headers.get('x-ms-error-code') ?? /<Code>([^<]*)<\/Code>/.exec(text)?.[1] ?? '';
  const message = /<Message>([^<]*)<\/Message>/.exec(text)?.[1] ?? text.slice(0, 300);
  return new BlobError(res.status, code, message.replace(/\s+/g, ' ').trim());
}

/** @param {Response} res */
const errorCode = (res) => res.headers.get('x-ms-error-code') ?? '';

/** @param {number} ms */
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Authentication of one Blob request.
 * @typedef {Object} BlobAuth
 * @property {'bearer'|'sharedKey'} kind
 * @property {(method: string, url: URL, headers: Record<string, string>) => Promise<Record<string, string>>} headers
 *           the Authorization header for a request carrying `headers` (Shared Key signs them)
 * @property {() => void} [invalidate]   drop any cached credential (called after a 401)
 */

/**
 * Entra ID bearer tokens (managed identity on App Service, Azure CLI locally): see ../azure-auth.js.
 * @param {{getToken: () => Promise<string>, invalidate: () => void}} provider
 * @returns {BlobAuth}
 */
export function blobBearerAuth(provider) {
  return {
    kind: 'bearer',
    async headers() {
      return { Authorization: `Bearer ${await provider.getToken()}` };
    },
    invalidate: () => provider.invalidate(),
  };
}

/**
 * The Blob service's Shared Key string-to-sign (it differs from the Table service's Shared Key Lite):
 *   VERB \n Content-Encoding \n Content-Language \n Content-Length (empty when 0) \n Content-MD5 \n
 *   Content-Type \n Date (empty: x-ms-date is sent) \n If-Modified-Since \n If-Match \n If-None-Match \n
 *   If-Unmodified-Since \n Range \n CanonicalizedHeaders CanonicalizedResource
 * CanonicalizedHeaders: every x-ms- header, lowercased, sorted, "name:value\n".
 * CanonicalizedResource: "/" + account + path, then "\nname:value" per query parameter (lowercased names,
 * sorted; repeated values joined by commas).
 * @param {string} method @param {URL} url @param {Record<string, string>} headers @param {string} account
 */
export function blobStringToSign(method, url, headers, account) {
  /** @type {Record<string, string>} */
  const h = {};
  for (const [k, v] of Object.entries(headers)) h[k.toLowerCase()] = String(v);
  const length = h['content-length'] && h['content-length'] !== '0' ? h['content-length'] : '';
  const fixed = [method.toUpperCase(), h['content-encoding'] ?? '', h['content-language'] ?? '', length, h['content-md5'] ?? '', h['content-type'] ?? '', '', h['if-modified-since'] ?? '', h['if-match'] ?? '', h['if-none-match'] ?? '', h['if-unmodified-since'] ?? '', h.range ?? ''];
  const canonicalHeaders = Object.keys(h)
    .filter((k) => k.startsWith('x-ms-'))
    .sort()
    .map((k) => `${k}:${h[k].replace(/\s+/g, ' ').trim()}\n`)
    .join('');
  /** @type {Map<string, string[]>} */
  const params = new Map();
  for (const [k, v] of url.searchParams) params.set(k.toLowerCase(), [...(params.get(k.toLowerCase()) ?? []), v]);
  let resource = `/${account}${url.pathname}`;
  for (const name of [...params.keys()].sort()) resource += `\n${name}:${/** @type {string[]} */ (params.get(name)).sort().join(',')}`;
  return `${fixed.map((f) => `${f}\n`).join('')}${canonicalHeaders}${resource}`;
}

/**
 * Shared Key for connection strings and the Azurite emulator (development only; production storage has
 * shared keys disabled and uses Entra ID).
 * @param {{account: string, key: string}} opts
 * @returns {BlobAuth}
 */
export function blobSharedKeyAuth({ account, key }) {
  const keyBytes = Buffer.from(key, 'base64');
  return {
    kind: 'sharedKey',
    async headers(method, url, headers) {
      const signature = crypto.createHmac('sha256', keyBytes).update(blobStringToSign(method, url, headers, account), 'utf8').digest('base64');
      return { Authorization: `SharedKey ${account}:${signature}` };
    },
  };
}

/** @param {string} s */
function decodeXml(s) {
  return s.replace(/&(?:#x([0-9a-fA-F]+)|#([0-9]+)|(amp|lt|gt|quot|apos));/g, (_, hex, dec, named) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[/** @type {'amp'} */ (named)]
  );
}

/** Text of the first <tag> element in `xml` (attributes allowed), or null. @param {string} xml @param {string} tag */
function element(xml, tag) {
  const m = new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml);
  if (!m) return null;
  const text = decodeXml(m[2]);
  // Names with characters XML can't carry come percent-encoded, flagged Encoded="true".
  return /\bEncoded="true"/.test(m[1] ?? '') ? decodeURIComponent(text) : text;
}

/** ETags in the quoted form the ETag header uses. @param {string} etag */
const quoted = (etag) => `"${etag.replace(/^"|"$/g, '')}"`;

/**
 * One List Blobs page (XML) reduced to what the store reads (contracts/external/blob-list.schema.json).
 * Anything that isn't a List Blobs document yields an object the contract refuses.
 * @param {string} xml
 * @returns {{blobs?: {name?: string, etag?: string, contentLength?: number, contentType?: string}[], nextMarker?: string}}
 */
export function parseBlobList(xml) {
  const root = /<EnumerationResults\b[^>]*>([\s\S]*)<\/EnumerationResults>/.exec(xml)?.[1];
  if (root === undefined) return {};
  const blobs = [...root.matchAll(/<Blob>([\s\S]*?)<\/Blob>/g)].map(([, body]) => {
    const props = /<Properties>([\s\S]*?)<\/Properties>/.exec(body)?.[1] ?? '';
    const name = element(body, 'Name');
    const etag = element(props, 'Etag');
    const length = element(props, 'Content-Length');
    const contentType = element(props, 'Content-Type');
    return Object.fromEntries(
      Object.entries({
        name: name ?? undefined,
        etag: etag ? quoted(etag) : undefined,
        contentLength: length !== null && /^[0-9]+$/.test(length) ? Number(length) : undefined,
        contentType: contentType || undefined,
      }).filter(([, v]) => v !== undefined)
    );
  });
  return { blobs, nextMarker: element(root, 'NextMarker') ?? '' };
}

/**
 * Run `fn` over `items` with at most `limit` in flight; results keep the input order.
 * @template T, R
 * @param {T[]} items @param {number} limit @param {(item: T) => Promise<R>} fn
 * @returns {Promise<R[]>}
 */
async function mapLimit(items, limit, fn) {
  /** @type {R[]} */
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * @param {{
 *   endpoint: string,
 *   container: string,
 *   auth: BlobAuth,
 *   logger?: import('../../lib/logger.js').Logger,
 *   fetchImpl?: typeof fetch,
 *   retryDelaysMs?: number[],
 *   timeoutMs?: number,
 * }} opts  endpoint: the account's blob endpoint (path-style for Azurite: http://127.0.0.1:10000/devstoreaccount1)
 * @returns {import('./documents.js').ContentStore & {endpoint: string, container: string}}
 */
export function createBlobContentStore({ endpoint, container, auth, logger, fetchImpl = fetch, retryDelaysMs = POLICY.retryDelaysMs, timeoutMs = POLICY.requestTimeoutSeconds * 1000 }) {
  const base = endpoint.replace(/\/+$/, '');
  /** Documents read by this instance, by blob name, with the ETag they were read at. @type {Map<string, {etag: string, raw: string}>} */
  const cache = new Map();

  /** @param {string} collection @param {string} id */
  const docName = (collection, id) => `${collection}/${id}.json`;
  /** @param {string} name @param {string} etag @param {string} raw */
  const remember = (name, etag, raw) => {
    if (CACHED.has(name.slice(0, name.indexOf('/')))) cache.set(name, { etag, raw });
  };

  /**
   * One logical request with retries for network errors / transient statuses and a single credential
   * refresh on 401 (outside the retry budget, as in the Table store).
   * @param {'GET'|'PUT'|'DELETE'|'HEAD'} method
   * @param {string} pathAndQuery
   * @param {{body?: Buffer, headers?: Record<string, string>}} [opts]
   * @returns {Promise<{res: Response, attempt: number}>}
   */
  async function request(method, pathAndQuery, { body, headers: extra = {} } = {}) {
    const url = new URL(base + pathAndQuery);
    /** @type {unknown} */
    let lastError;
    let refreshedAuth = false;
    for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
      if (attempt > 0) await delay(retryDelaysMs[attempt - 1]);
      /** @type {Record<string, string>} */
      const headers = { 'x-ms-date': new Date().toUTCString(), 'x-ms-version': POLICY.apiVersion, ...extra };
      // fetch sets Content-Length from the body itself; Shared Key must sign the same value.
      const signed = await auth.headers(method, url, body ? { ...headers, 'Content-Length': String(body.length) } : headers);
      /** @type {Response} */
      let res;
      try {
        res = await fetchImpl(url, { method, headers: { ...headers, ...signed }, body, signal: AbortSignal.timeout(timeoutMs) });
      } catch (err) {
        lastError = err;
        logger?.warn('blob request failed, retrying', { method, path: url.pathname, attempt, error: String(err) });
        continue;
      }
      if (res.status === 401 && auth.invalidate && !refreshedAuth) {
        refreshedAuth = true;
        auth.invalidate();
        lastError = await blobError(res);
        attempt--;
        continue;
      }
      if (TRANSIENT.has(res.status) && attempt < retryDelaysMs.length) {
        lastError = await blobError(res);
        logger?.warn('blob request transient failure, retrying', { method, path: url.pathname, status: res.status, attempt });
        continue;
      }
      return { res, attempt };
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  /** Create the container; true when it exists afterwards. */
  async function createContainer() {
    const { res } = await request('PUT', `/${container}?restype=container`);
    await res.arrayBuffer().catch(() => {});
    if (res.ok || res.status === 409) return true; // created, or ContainerAlreadyExists
    if (res.status === 403) {
      logger?.warn('no permission to create the content container; assuming it already exists', { container });
      return false;
    }
    throw await blobError(res);
  }

  /**
   * A write that creates the container once when it is missing (it can be deleted, or the role that allows
   * creating it can be granted after this instance started).
   * @param {'PUT'} method @param {string} pathAndQuery @param {{body?: Buffer, headers?: Record<string, string>}} opts
   */
  async function write(method, pathAndQuery, opts) {
    const first = await request(method, pathAndQuery, opts);
    if (first.res.status !== 404 || errorCode(first.res) !== 'ContainerNotFound') return first;
    await first.res.arrayBuffer().catch(() => {});
    await createContainer();
    return request(method, pathAndQuery, opts);
  }

  /**
   * Every blob whose name starts with `prefix`, in name order. A missing container lists as empty.
   * @param {string} prefix
   */
  async function listBlobs(prefix) {
    /** @type {{name: string, etag: string, contentLength: number, contentType?: string}[]} */
    const out = [];
    let marker = '';
    do {
      let query = `?restype=container&comp=list&prefix=${encodeURIComponent(prefix)}&maxresults=${POLICY.listPageSize}`;
      if (marker) query += `&marker=${encodeURIComponent(marker)}`;
      const { res } = await request('GET', `/${container}${query}`);
      if (res.status === 404 && errorCode(res) === 'ContainerNotFound') {
        await res.arrayBuffer().catch(() => {});
        return out;
      }
      if (!res.ok) throw await blobError(res);
      const page = parseBlobList(await res.text());
      if (!validateBlobList(page)) {
        throw new BlobError(res.status, 'ResponseContractViolation', `list response violates contracts/external/blob-list.schema.json: ${describeErrors(validateBlobList.errors).join('; ')}`);
      }
      const valid = /** @type {{blobs: typeof out, nextMarker: string}} */ (page);
      out.push(...valid.blobs);
      marker = valid.nextMarker;
    } while (marker);
    return out;
  }

  /**
   * A document's text and ETag; null when absent. Revalidates a cached copy with If-None-Match.
   * @param {string} name
   * @returns {Promise<{raw: string, etag: string} | null>}
   */
  async function readText(name) {
    const cached = cache.get(name);
    const { res } = await request('GET', `/${container}/${name}`, cached ? { headers: { 'If-None-Match': cached.etag } } : {});
    if (res.status === 304 && cached) {
      await res.arrayBuffer().catch(() => {});
      return cached;
    }
    if (res.status === 404) {
      await res.arrayBuffer().catch(() => {});
      cache.delete(name);
      return null;
    }
    if (!res.ok) throw await blobError(res);
    const raw = await res.text();
    const etag = quoted(res.headers.get('etag') ?? '');
    remember(name, etag, raw);
    return { raw, etag };
  }

  return {
    kind: 'azure-blob',
    describe: `azure-blob ${base}/${container}`,
    endpoint: base,
    container,

    async init() {
      await createContainer();
    },

    async get(collection, id) {
      assertCollection(collection);
      assertSafeId(id);
      const found = await readText(docName(collection, id));
      if (!found) return null;
      const doc = readDocument(collection, id, found.raw);
      return doc ? { doc, etag: found.etag } : null;
    },

    async list(collection, { prefix = '', report } = {}) {
      assertCollection(collection);
      const blobs = (await listBlobs(`${collection}/${prefix}`)).filter((b) => {
        const id = b.name.slice(collection.length + 1, -'.json'.length);
        return b.name.endsWith('.json') && !id.includes('/') && /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(id) && !id.includes('..');
      });
      const read = await mapLimit(blobs, POLICY.readConcurrency, async (b) => {
        const id = b.name.slice(collection.length + 1, -'.json'.length);
        const cached = cache.get(b.name);
        const found = cached && cached.etag === b.etag ? cached : await readText(b.name);
        if (!found) return null; // deleted between the listing and the read
        const doc = readDocument(collection, id, found.raw, report);
        return doc ? { doc, etag: found.etag } : null;
      });
      return /** @type {import('./documents.js').StoredDocument[]} */ (read.filter(Boolean));
    },

    async put(collection, id, doc, opts = {}) {
      assertDocument(collection, id, doc);
      const name = docName(collection, id);
      const raw = JSON.stringify(doc);
      /** @type {Record<string, string>} */
      const condition = opts.ifMatch === null ? { 'If-None-Match': '*' } : typeof opts.ifMatch === 'string' ? { 'If-Match': opts.ifMatch } : {};
      const { res, attempt } = await write('PUT', `/${container}/${name}`, {
        body: Buffer.from(raw, 'utf8'),
        headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'application/json; charset=utf-8', ...condition },
      });
      if (res.ok) {
        await res.arrayBuffer().catch(() => {});
        const etag = quoted(res.headers.get('etag') ?? '');
        remember(name, etag, raw);
        return { etag };
      }
      if ((res.status === 409 || res.status === 412) && opts.ifMatch !== undefined) {
        await res.arrayBuffer().catch(() => {});
        // A retried conditional write whose first attempt landed fails its own precondition: the stored
        // document is then exactly this one, and the write succeeded.
        if (attempt > 0) {
          cache.delete(name);
          const current = await readText(name);
          if (current && current.raw === raw) return { etag: current.etag };
        }
        throw new ContentConflictError(collection, id);
      }
      throw await blobError(res);
    },

    async remove(collection, id) {
      assertCollection(collection);
      assertSafeId(id);
      const name = docName(collection, id);
      const { res } = await request('DELETE', `/${container}/${name}`);
      cache.delete(name);
      if (res.ok || res.status === 404) {
        await res.arrayBuffer().catch(() => {});
        return;
      }
      throw await blobError(res);
    },

    async getBinary(id) {
      assertSafeId(id);
      const { res } = await request('GET', `/${container}/${BINARY_PREFIX}${id}`);
      if (res.status === 404) {
        await res.arrayBuffer().catch(() => {});
        return null;
      }
      if (!res.ok) throw await blobError(res);
      return { bytes: Buffer.from(await res.arrayBuffer()), etag: quoted(res.headers.get('etag') ?? '') };
    },

    async putBinary(id, bytes, contentType) {
      assertSafeId(id);
      const { res } = await write('PUT', `/${container}/${BINARY_PREFIX}${id}`, {
        body: Buffer.from(bytes),
        headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': contentType },
      });
      if (!res.ok) throw await blobError(res);
      await res.arrayBuffer().catch(() => {});
    },

    async removeBinary(id) {
      assertSafeId(id);
      const { res } = await request('DELETE', `/${container}/${BINARY_PREFIX}${id}`);
      if (res.ok || res.status === 404) {
        await res.arrayBuffer().catch(() => {});
        return;
      }
      throw await blobError(res);
    },

    async check() {
      // One authenticated, contract-checked listing call; a missing container is created (or reported).
      const { res } = await request('GET', `/${container}?restype=container&comp=list&maxresults=1`);
      if (res.status === 404 && errorCode(res) === 'ContainerNotFound') {
        await res.arrayBuffer().catch(() => {});
        if (!(await createContainer())) throw new BlobError(404, 'ContainerNotFound', `container ${container} does not exist`);
        return;
      }
      if (!res.ok) throw await blobError(res);
      const page = parseBlobList(await res.text());
      if (!validateBlobList(page)) throw new BlobError(res.status, 'ResponseContractViolation', describeErrors(validateBlobList.errors).join('; '));
    },
  };
}
