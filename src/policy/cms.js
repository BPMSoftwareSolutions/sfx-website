// @ts-check
/**
 * Publishing policy (Ring 0 data): listing and feed sizes, public cache bound, media limits and
 * extensions, admin body limits and the YouTube origins. Validated against
 * contracts/policy/cms.schema.json when imported; the composition root injects it.
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{
 *   listing: {pageSize: number, relatedCount: number, feedSize: number, searchMaxTerms: number},
 *   cache: {publicTtlSeconds: number},
 *   media: {maxBytes: number, extensions: Record<string, string>},
 *   marks: {pageSize: number},
 *   admin: {formBodyBytes: number, uploadBodyBytes: number, revisionsLimit: number},
 *   youtube: {embedOrigin: string, watchUrl: string, thumbnailOrigin: string},
 * }} CmsPolicy
 */

/** @template T @param {T} value @returns {T} */
function deepFreeze(value) {
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

/** @type {CmsPolicy} */
export const cmsPolicy = deepFreeze((({ $schema, ...policy }) => policy)(loadData('policy/cms.json')));
