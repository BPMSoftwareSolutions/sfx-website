// @ts-check
/** A landed scene, kept once under its content digest (workbench/learning-scene-artifact). The composition that
 * landed it names it by identity and digest; reading it back checks both. */
import { canonicalDigest } from '../../lib/authoring.js';
import { ContentConflictError } from '../../store/content/documents.js';

/** @typedef {{id: string, digest: string}} Reference */
/** @typedef {{grammar: 'world'|'pattern'|'estate', artifact: any, compositionId: string}} Scene */
/** @typedef {Scene & {id: string, digest: string, principalId: string}} RetainedScene */

/** @param {string} principal @param {string} digest */
const artifactId = (principal, digest) => `p${principal.replaceAll('-', '')}.${digest.slice(7)}`;

/** @param {{store: import('../../store/content/documents.js').ContentStore}} deps */
export function createSceneArtifacts({ store }) {
  /** @param {string} principal @param {Scene} scene @returns {Promise<Reference>} */
  async function retain(principal, scene) {
    const digest = canonicalDigest(scene);
    const id = artifactId(principal, digest);
    const reference = { id, digest };
    try {
      await store.put('learning-scene-artifacts', id, { ...scene, id, principalId: principal, digest }, { ifMatch: null });
    } catch (error) {
      if (!(error instanceof ContentConflictError) || !await read(principal, reference)) throw error;
    }
    return reference;
  }

  /** @param {string} principal @param {Reference} reference @returns {Promise<RetainedScene | null>} */
  async function read(principal, reference) {
    if (reference.id !== artifactId(principal, reference.digest)) return null;
    const { doc } = await store.get('learning-scene-artifacts', reference.id) ?? {};
    if (!doc || doc.principalId !== principal || doc.digest !== reference.digest) return null;
    const { id: _id, principalId: _principal, digest: _digest, ...scene } = doc;
    return canonicalDigest(scene) === reference.digest ? doc : null;
  }

  return { retain, read };
}
