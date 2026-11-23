// @ts-check
/**
 * Marks (collection `marks`, contracts/cms/mark.schema.json): product logos kept once and named by reference as `mark:<id>` (the approved
 * design, designs/marks). A mark is published whole by the tool that made it (scripts/marks/publish.mjs), never typed. Its files are stored
 * once each by their SHA-256, as the binaries `mark-<first 24 hex digits>`, apart from the editors' media, so deleting an article's image can
 * never remove a logo. Its document names their digests. Each is served at <marks endpoint>/<first 24 hex digits><extension>, the extension
 * the bytes' own type decides (src/lib/image.js), as media is.
 *
 *   publish(mark, files, {actor, now})   files: the bytes of its svg, png, svgWhite and pngWhite (png required); stores the bytes it does not
 *                                        hold yet and writes the document when anything in it changed. -> {doc, written}
 *   file(name)                           the bytes and type of <first 24 hex digits><extension>, or null
 *   url(mark, kind)                      where a file of a mark is served
 *   current()                            every mark, in name order: read once and held, and read again in the background once the held copy is
 *                                        older than the content's own bound (policy/cms cache.publicTtlSeconds), so a page never waits on it
 *                                        but the first; each read also keeps the drawings' index (src/lib/marks.js), so `mark:<id>` resolves
 *   get(id)                              one mark
 */
import { createHash } from 'node:crypto';
import { sniffImage } from '../../lib/image.js';
import { assertDocument } from '../../store/content/documents.js';
import { useMarks } from '../../lib/marks.js';

/** A served file's name: its digest's first 24 hex digits and an extension. */
export const MARK_FILE = /^([a-f0-9]{24})(\.[a-z0-9]{2,5})$/;
/** @typedef {'svg'|'png'|'svgWhite'|'pngWhite'} MarkFileKind */
/** @type {readonly MarkFileKind[]} */
const KINDS = ['svg', 'png', 'svgWhite', 'pngWhite'];
/** @type {Readonly<Record<MarkFileKind, string>>} */
const TYPE = { svg: 'image/svg+xml', png: 'image/png', svgWhite: 'image/svg+xml', pngWhite: 'image/png' };
const binaryId = (/** @type {string} */ sha256) => `mark-${sha256.slice(0, 24)}`;
const sha = (/** @type {Buffer} */ bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * @param {{
 *   store: import('../../store/content/documents.js').ContentStore, extensions: Record<string, string>, path: string,
 *   ttlSeconds?: number, now?: () => number, logger?: import('../../lib/logger.js').Logger,
 * }} deps
 *   extensions: content type to extension (src/policy/cms.json media.extensions); path: where marks are served (src/policy/endpoints.json);
 *   ttlSeconds: how long the held marks are answered before they are read again (src/policy/cms.json cache.publicTtlSeconds)
 */
export function createMarks({ store, extensions, path, ttlSeconds = 0, now = Date.now, logger }) {
  /** The marks as last read, and when. @type {{ at: number, docs: any[] } | null} */
  let held = null;
  /** The read under way, shared by everyone who asks meanwhile. @type {Promise<any[]> | null} */
  let reading = null;
  /**
   * @param {any} mark the document without its files, publishedAt and publishedBy
   * @param {Partial<Record<MarkFileKind, Buffer>>} files
   * @param {{ actor: unknown, now: () => number }} opts
   */
  async function publish(mark, files, { actor, now }) {
    const existing = await store.get('marks', mark.id);
    /** @type {Record<string, any>} */
    const described = {};
    for (const kind of KINDS) {
      const bytes = files[kind];
      if (!bytes) continue;
      const image = sniffImage(bytes);
      if (!image || image.contentType !== TYPE[kind]) throw new Error(`${mark.id}: its ${kind} is not ${TYPE[kind]}`);
      described[kind] = { sha256: sha(bytes), bytes: bytes.length, ...(TYPE[kind] === 'image/png' ? { width: image.width, height: image.height } : {}) };
    }
    const doc = { ...mark, files: described, publishedAt: new Date(now()).toISOString(), publishedBy: actor };
    // The whole mark holds its contract before anything of it is stored, so a refused mark leaves no bytes behind.
    assertDocument('marks', mark.id, doc);
    for (const kind of KINDS) {
      const bytes = files[kind], f = described[kind];
      // Bytes the store holds already, as this mark's same file, are not sent again.
      if (bytes && existing?.doc.files?.[kind]?.sha256 !== f.sha256) await store.putBinary(binaryId(f.sha256), bytes, TYPE[kind]);
    }
    const unchanged = (/** @type {any} */ d) => JSON.stringify({ ...d, publishedAt: '', publishedBy: '' });
    if (existing && unchanged(existing.doc) === unchanged(doc)) return { doc: existing.doc, written: false };
    await store.put('marks', mark.id, doc, { ifMatch: existing ? existing.etag : null });
    // Published here, it shows at once: the held marks are read again when next asked for.
    held = null;
    return { doc, written: true };
  }

  /** @param {string} name e.g. 1f4c0b2a9e3d5f6a7b8c9d0e.svg */
  async function file(name) {
    const m = MARK_FILE.exec(name);
    if (!m) return null;
    const bin = await store.getBinary(binaryId(m[1]));
    const image = bin ? sniffImage(bin.bytes) : null;
    if (!bin || !image || extensions[image.contentType] !== m[2]) return null;
    return { bytes: bin.bytes, etag: bin.etag, contentType: image.contentType };
  }

  /** @param {any} mark @param {MarkFileKind} kind */
  const url = (mark, kind) => {
    const f = mark.files?.[kind];
    return f ? `${path}/${f.sha256.slice(0, 24)}${extensions[TYPE[kind]]}` : null;
  };

  /** What the drawings need of a mark: its tile, its white tile where it is drawn white on a dark ground, and the tile's size. @param {any} d */
  const artOf = (d) => ({
    png: /** @type {string} */ (url(d, 'png')),
    ...(d.onDark === 'white' && d.files.pngWhite ? { pngWhite: /** @type {string} */ (url(d, 'pngWhite')) } : {}),
    size: /** @type {[number, number]} */ ([d.files.png.width, d.files.png.height]),
  });

  const read = () => (reading ??= store.list('marks').then((list) => {
    const docs = list.map((s) => s.doc).sort((a, b) => a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id));
    held = { at: now(), docs };
    useMarks(new Map(docs.map((d) => [d.id, artOf(d)])));
    return docs;
  }).finally(() => { reading = null; }));

  async function current() {
    if (!held) return read();
    if (now() - held.at >= ttlSeconds * 1000) read().catch((err) => logger?.warn('marks: reading them again failed; the held copy stands', { error: /** @type {Error} */ (err).message }));
    return held.docs;
  }

  return {
    publish,
    file,
    url,
    current,
    /** @param {string} id */
    get: async (id) => (await store.get('marks', id))?.doc ?? null,
  };
}
