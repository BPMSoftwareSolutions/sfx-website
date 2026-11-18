// @ts-check
/**
 * A course's retained source (Ring 0, pure): the files a course declares by repository, pinned revision, path and
 * qualified content digest (content/workbench-learning-catalog course.source), resolved against the objects the image
 * retains by that digest (content/workbench-learning-sources; designs/learning-studio, INTEGRATION.md v0.6). Reading a
 * file reads exactly one retained object, and its bytes are checked against the declared digest before anything draws
 * them: a file whose object is not retained is missing, and one whose bytes do not match (or pass the bound) is held.
 * Neither ever falls back to other bytes, a different revision or the network.
 */
import { createHash } from 'node:crypto';

/**
 * @typedef {'ok'|'held'|'missing'} SourceState
 * @typedef {{path: string, name: string, digest: string, state: SourceState, text?: string}} RetainedSource
 *   name: the file's own name, unique in its course (the reader's address); text: only when ok
 */

/** The qualified SHA-256 digest of a text's UTF-8 bytes. @param {string} text */
export const sourceDigest = (text) => `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;

/**
 * Resolve every declared file once, in declared order.
 * @param {{files: {path: string, digest: string}[], objects: Readonly<Record<string, string>>, maxBytes: number}} o
 * @returns {ReadonlyMap<string, RetainedSource>} by path
 */
export function retainSources({ files, objects, maxBytes }) {
  /** @type {Map<string, RetainedSource>} */
  const byPath = new Map();
  const names = new Set();
  for (const { path, digest } of files) {
    const name = path.slice(path.lastIndexOf('/') + 1);
    // The reader addresses a file by its name, so two declared files never share one (the content is wrong otherwise).
    if (names.has(name.toLowerCase())) throw new Error(`Two course files are named ${name}`);
    names.add(name.toLowerCase());
    const text = Object.hasOwn(objects, digest) ? objects[digest] : undefined;
    /** @type {SourceState} */
    const state = text === undefined ? 'missing'
      : Buffer.byteLength(text, 'utf8') > maxBytes || sourceDigest(text) !== digest ? 'held' : 'ok';
    byPath.set(path, Object.freeze({ path, name, digest, state, ...(state === 'ok' ? { text } : {}) }));
  }
  return byPath;
}
