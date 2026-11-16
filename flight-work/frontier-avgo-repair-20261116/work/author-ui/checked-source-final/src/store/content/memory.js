// @ts-check
import crypto from 'node:crypto';
import { ContentConflictError, assertCollection, assertDocument, assertSafeId, readDocument } from './documents.js';

/**
 * Volatile content store for tests. Same boundary as the durable stores: documents are validated before
 * they are kept and after they are read, and conditional writes behave the same way.
 * @returns {import('./documents.js').ContentStore & {docs: Map<string, {raw: string, etag: string}>}}
 */
export function createMemoryContentStore() {
  /** key `<collection>/<id>` -> stored JSON text and etag */
  const docs = new Map();
  /** @type {Map<string, {bytes: Buffer, etag: string}>} */
  const binaries = new Map();
  const etagOf = (/** @type {string | Buffer} */ data) => `"${crypto.createHash('sha256').update(data).digest('hex').slice(0, 16)}"`;

  return {
    kind: 'memory',
    describe: 'memory',
    docs,
    async init() {},
    async get(collection, id) {
      assertCollection(collection);
      assertSafeId(id);
      const entry = docs.get(`${collection}/${id}`);
      if (!entry) return null;
      const doc = readDocument(collection, id, entry.raw);
      return doc ? { doc, etag: entry.etag } : null;
    },
    async list(collection, { prefix = '', report } = {}) {
      assertCollection(collection);
      const out = [];
      for (const key of [...docs.keys()].sort()) {
        const [c, id] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)];
        if (c !== collection || !id.startsWith(prefix)) continue;
        const entry = /** @type {{raw: string, etag: string}} */ (docs.get(key));
        const doc = readDocument(collection, id, entry.raw, report);
        if (doc) out.push({ doc, etag: entry.etag });
      }
      return out;
    },
    async put(collection, id, doc, opts = {}) {
      assertDocument(collection, id, doc);
      const key = `${collection}/${id}`;
      const current = docs.get(key);
      if (opts.ifMatch === null && current) throw new ContentConflictError(collection, id);
      if (typeof opts.ifMatch === 'string' && current?.etag !== opts.ifMatch) throw new ContentConflictError(collection, id);
      const raw = JSON.stringify(doc);
      const etag = etagOf(raw + String(Date.now()) + crypto.randomUUID());
      docs.set(key, { raw, etag });
      return { etag };
    },
    async remove(collection, id) {
      assertCollection(collection);
      assertSafeId(id);
      docs.delete(`${collection}/${id}`);
    },
    async getBinary(id) {
      assertSafeId(id);
      return binaries.get(id) ?? null;
    },
    async putBinary(id, bytes) {
      assertSafeId(id);
      binaries.set(id, { bytes: Buffer.from(bytes), etag: etagOf(bytes) });
    },
    async removeBinary(id) {
      assertSafeId(id);
      binaries.delete(id);
    },
    async check() {},
  };
}
