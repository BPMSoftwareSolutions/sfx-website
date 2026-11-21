// @ts-check
/**
 * Development content store: one JSON file per document under <dir>/<collection>/<id>.json, media bytes
 * under <dir>/binary/<id>. Never used in production (the env contract requires Azure Blob there).
 *
 * Same boundary as every ContentStore (./documents.js): documents are validated before they are written and
 * after they are read. Writes are atomic (temp file + rename, so a crash never leaves half a document) and
 * serialized per document within the process, so a conditional write's check and its write can't interleave
 * with another write to the same document.
 */
import crypto from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { storagePolicy } from '../../policy/storage.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ContentConflictError, assertCollection, assertDocument, assertSafeId, readDocument } from './documents.js';

const BINARY_DIR = 'binary';

/** Strong ETag of stored bytes. @param {string | Buffer} data */
const etagOf = (data) => `"${crypto.createHash('sha256').update(data).digest('hex').slice(0, 32)}"`;

/** @param {unknown} err */
const isMissing = (err) => /** @type {NodeJS.ErrnoException} */ (err)?.code === 'ENOENT';

/**
 * @param {{dir: string}} opts  dir: the content root (DATA_DIR/content)
 * @returns {import('./documents.js').ContentStore & {dir: string}}
 */
export function createFileContentStore({ dir }) {
  const root = path.resolve(dir);
  /** Per-key write queue: each write waits for the previous one on the same document. @type {Map<string, Promise<unknown>>} */
  const queues = new Map();

  /** @param {string} collection @param {string} id */
  const docPath = (collection, id) => path.join(root, collection, `${id}.json`);
  /** @param {string} id */
  const binPath = (id) => path.join(root, BINARY_DIR, id);

  /**
   * @template T
   * @param {string} key @param {() => Promise<T>} work
   * @returns {Promise<T>}
   */
  function serialized(key, work) {
    const previous = queues.get(key) ?? Promise.resolve();
    const next = previous.catch(() => {}).then(work);
    const settled = next.catch(() => {});
    queues.set(key, settled);
    settled.then(() => {
      if (queues.get(key) === settled) queues.delete(key);
    });
    return next;
  }

  /** Write a file atomically: temp file in the same directory, then rename over the target. @param {string} file @param {string | Buffer} data */
  async function writeAtomic(file, data) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try {
      await fs.writeFile(tmp, data);
      // On Windows an open reader may briefly disallow renaming the destination.
      // Keep the same temporary bytes and conditional-write lock across retries.
      const waits = storagePolicy.file.renameRetryDelaysMs;
      for (let attempt = 0; ; attempt++) {
        try {
          await fs.rename(tmp, file);
          break;
        } catch (error) {
          if (process.platform !== 'win32' || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || attempt >= waits.length) throw error;
          await delay(waits[attempt]);
        }
      }
    } catch (err) {
      await fs.rm(tmp, { force: true }).catch(() => {});
      throw err;
    }
  }

  /** @param {string} file @returns {Promise<string | null>} */
  async function readText(file) {
    try {
      return await fs.readFile(file, 'utf8');
    } catch (err) {
      if (isMissing(err)) return null;
      throw err;
    }
  }

  return {
    kind: 'file',
    describe: `file ${root}`,
    dir: root,

    async init() {
      await fs.mkdir(root, { recursive: true });
    },

    async get(collection, id) {
      assertCollection(collection);
      assertSafeId(id);
      const raw = await readText(docPath(collection, id));
      if (raw === null) return null;
      const doc = readDocument(collection, id, raw);
      return doc ? { doc, etag: etagOf(raw) } : null;
    },

    async list(collection, { prefix = '', report } = {}) {
      assertCollection(collection);
      let names;
      try {
        names = await fs.readdir(path.join(root, collection));
      } catch (err) {
        if (isMissing(err)) return [];
        throw err;
      }
      const out = [];
      for (const name of names.filter((n) => n.endsWith('.json')).sort()) {
        const id = name.slice(0, -'.json'.length);
        if (!id.startsWith(prefix)) continue;
        const raw = await readText(path.join(root, collection, name));
        if (raw === null) continue; // removed while listing
        const doc = readDocument(collection, id, raw, report);
        if (doc) out.push({ doc, etag: etagOf(raw) });
      }
      return out;
    },

    async put(collection, id, doc, opts = {}) {
      assertDocument(collection, id, doc);
      const file = docPath(collection, id);
      return serialized(file, async () => {
        if (opts.ifMatch !== undefined) {
          const current = await readText(file);
          if (opts.ifMatch === null ? current !== null : current === null || etagOf(current) !== opts.ifMatch) {
            throw new ContentConflictError(collection, id);
          }
        }
        const raw = JSON.stringify(doc);
        await writeAtomic(file, raw);
        return { etag: etagOf(raw) };
      });
    },

    async remove(collection, id) {
      assertCollection(collection);
      assertSafeId(id);
      const file = docPath(collection, id);
      await serialized(file, () => fs.rm(file, { force: true }));
    },

    async getBinary(id) {
      assertSafeId(id);
      try {
        const bytes = await fs.readFile(binPath(id));
        return { bytes, etag: etagOf(bytes) };
      } catch (err) {
        if (isMissing(err)) return null;
        throw err;
      }
    },

    async putBinary(id, bytes) {
      assertSafeId(id);
      const file = binPath(id);
      await serialized(file, () => writeAtomic(file, bytes));
    },

    async removeBinary(id) {
      assertSafeId(id);
      const file = binPath(id);
      await serialized(file, () => fs.rm(file, { force: true }));
    },

    async check() {
      await fs.mkdir(root, { recursive: true });
      await fs.access(root, fs.constants.R_OK | fs.constants.W_OK);
    },
  };
}
