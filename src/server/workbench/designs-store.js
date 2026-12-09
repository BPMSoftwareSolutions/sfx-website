// @ts-check
/**
 * Published designs (collection `designs`, contracts/cms/design.schema.json; Workbench › Designs, docs/workbench.md#designs): the repository's
 * designs as the publish tool (scripts/designs/publish.mjs) captured them, kept in the content store and served by the app at the designs
 * endpoint, the address each one's own server serves it at. A design's document is the light part the list reads; what it serves is its
 * manifest (cms/design-manifest), a binary kept by its own digest; every file the manifest names is kept once by its SHA-256 as the binary
 * `design-<first 24 hex digits>`, whichever designs serve it, so publishing again sends only what is new.
 *
 *   publish(design, manifest, bytesOf, {actor, now})   stores the files the store does not hold yet (bytesOf: digest -> bytes), the
 *                                                      manifest, and the document when anything in it changed. -> {doc, written, sent}
 *   current()                                          every published design, in name order: read once and held, and read again in the
 *                                                      background once the held copy is older than policy/designs list.seconds
 *   get(name)                                          one, from the held copy
 *   find(address, from)                                what an address (a path from the root, without its leading slash) serves, or
 *                                                      null: looked up in the manifest of the design whose folder it is under, then of
 *                                                      the design whose page asked for it (from), then of every other
 *   bytes(sha256)                                      a file's bytes, or null when the store holds none that hash to it
 */
import { createHash } from 'node:crypto';
import { assertDocument } from '../../store/content/documents.js';
import { validate as validateManifest } from '../../generated/validators/cms-design-manifest.js';
import { describeErrors } from '../../lib/validate.js';

/** The binary a digest is kept under. @param {string} sha256 */
export const designBinary = (sha256) => `design-${sha256.slice(0, 24)}`;
const sha = (/** @type {Buffer} */ bytes) => createHash('sha256').update(bytes).digest('hex');
/** A manifest as its bytes: its files in address order, so the same manifest always hashes the same. @param {any} manifest */
export const manifestBytes = (manifest) => Buffer.from(JSON.stringify({ design: manifest.design, files: Object.fromEntries(Object.keys(manifest.files).sort().map((k) => [k, manifest.files[k]])) }));
/** The design an address is under, when it is under the designs folder. @param {string} address @param {string} folder */
const designOf = (address, folder) => (address.startsWith(`${folder}/`) ? address.slice(folder.length + 1).split('/')[0] || null : null);

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore, folder: string, listSeconds: number, uploads?: number,
 *   now?: () => number, logger?: import('../../lib/logger.js').Logger,
 * }} deps folder: policy/designs folder; listSeconds: policy/designs list.seconds; uploads: files sent at once (policy/designs publish)
 */
export function createDesignStore({ store, folder, listSeconds, uploads = 1, now = Date.now, logger }) {
  /** The published designs as last read, and when. @type {{ at: number, docs: any[] } | null} */
  let held = null;
  /** @type {Promise<any[]> | null} */
  let reading = null;
  /** Manifests read, by their digest: what a digest names never changes. @type {Map<string, Record<string, {sha256: string, type: string, bytes: number}>>} */
  const manifests = new Map();

  const read = () => (reading ??= store.list('designs').then((list) => {
    const docs = list.map((s) => s.doc).sort((a, b) => a.id.localeCompare(b.id, 'en'));
    held = { at: now(), docs };
    return docs;
  }).finally(() => { reading = null; }));

  async function current() {
    if (!held) return read();
    if (now() - held.at >= listSeconds * 1000) read().catch((err) => logger?.warn('designs: reading them again failed; the held copy stands', { error: /** @type {Error} */ (err).message }));
    return held.docs;
  }

  /** A design's manifest, checked against its digest and its contract, or null. @param {any} doc */
  async function manifestOf(doc) {
    const want = doc.manifest.sha256;
    const known = manifests.get(want);
    if (known) return known;
    const bin = await store.getBinary(designBinary(want));
    if (!bin || sha(bin.bytes) !== want) { logger?.warn('designs: a manifest the store holds does not hash to its digest', { design: doc.id }); return null; }
    let parsed;
    try { parsed = JSON.parse(bin.bytes.toString('utf8')); } catch { return null; }
    if (!validateManifest(parsed)) { logger?.warn('designs: a manifest violates its contract', { design: doc.id, errors: describeErrors(validateManifest.errors) }); return null; }
    manifests.set(want, parsed.files);
    return parsed.files;
  }

  /**
   * @param {any} design the document without its manifest, publishedAt and publishedBy
   * @param {{design: string, files: Record<string, {sha256: string, type: string, bytes: number}>}} manifest
   * @param {Map<string, Buffer>} bytesOf every file's bytes, by digest
   * @param {{ actor: unknown, now: () => number }} opts
   */
  async function publish(design, manifest, bytesOf, { actor, now: at }) {
    if (!validateManifest(manifest)) throw new Error(`${design.id}: its manifest violates its contract: ${describeErrors(validateManifest.errors)}`);
    const body = manifestBytes(manifest);
    const files = Object.values(manifest.files);
    const doc = {
      ...design,
      manifest: { sha256: sha(body), files: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0) },
      publishedAt: new Date(at()).toISOString(),
      publishedBy: actor,
    };
    // The whole design holds its contract before anything of it is stored, so a refused one leaves no bytes behind.
    assertDocument('designs', design.id, doc);
    // What any published design's manifest names is held already, and is not sent again.
    const holding = new Set();
    for (const d of await read()) for (const f of Object.values((await manifestOf(d)) ?? {})) holding.add(f.sha256);
    const send = [...new Set(files.map((f) => f.sha256))].filter((digest) => !holding.has(digest));
    let sent = 0;
    const queue = [...send];
    await Promise.all(Array.from({ length: Math.min(uploads, queue.length) }, async () => {
      for (let digest = queue.shift(); digest; digest = queue.shift()) {
        const bytes = bytesOf.get(digest);
        if (!bytes || sha(bytes) !== digest) throw new Error(`${design.id}: no bytes that hash to ${digest}`);
        await store.putBinary(designBinary(digest), bytes, 'application/octet-stream');
        sent += bytes.length;
      }
    }));
    const existing = await store.get('designs', design.id);
    if (existing?.doc.manifest.sha256 !== doc.manifest.sha256) await store.putBinary(designBinary(doc.manifest.sha256), body, 'application/json');
    const unchanged = (/** @type {any} */ d) => JSON.stringify({ ...d, publishedAt: '', publishedBy: '' });
    if (existing && unchanged(existing.doc) === unchanged(doc)) return { doc: existing.doc, written: false, sent };
    await store.put('designs', design.id, doc, { ifMatch: existing ? existing.etag : null });
    // Published here, it shows at once: the held designs are read again when next asked for.
    held = null;
    return { doc, written: true, sent };
  }

  /** @param {string} address @param {string | null} from the design whose page asked for it */
  async function find(address, from) {
    const docs = await current();
    const own = designOf(address, folder);
    const order = [...new Set([own, from].filter(Boolean)), ...docs.map((d) => d.id)];
    for (const name of new Set(order)) {
      const doc = docs.find((d) => d.id === name);
      const files = doc ? await manifestOf(doc) : null;
      if (files && Object.hasOwn(files, address)) return files[address];
    }
    return null;
  }

  /** @param {string} digest */
  async function bytes(digest) {
    const bin = await store.getBinary(designBinary(digest));
    return bin && sha(bin.bytes) === digest ? bin.bytes : null;
  }

  return {
    publish,
    current,
    /** @param {string} name */
    get: async (name) => (await current()).find((d) => d.id === name) ?? null,
    find,
    bytes,
    /** The design an address is under. @param {string} address */
    designOf: (address) => designOf(address, folder),
  };
}

/** @typedef {ReturnType<typeof createDesignStore>} DesignStore */
