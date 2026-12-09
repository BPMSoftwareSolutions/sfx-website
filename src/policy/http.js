// @ts-check
/**
 * HTTP policy (Ring 0 data). Every security header, CSP directive, cache policy, compression level,
 * content type and request/limiter bound the server applies lives in src/policy/http.json, governed by
 * contracts/policy/http.schema.json — which encodes the security invariants as constraints, so
 * weakening them is a contract change (new version + review), not a data edit.
 *
 * Loaded through loadData(), which validates the file against its contract when this module is
 * imported: an invalid policy stops the server at startup with every violation listed.
 * The composition root (src/app.js) injects these values; library modules that still offer
 * defaults read them from here, never from literals.
 */
import { loadData } from '../lib/data.js';

/**
 * @typedef {{noCache: true} | {noStore: true} | {public: true, maxAgeSeconds: number, immutable?: true}} CacheDirective
 * @typedef {{compressAboveBytes: number, brotliQuality: number, gzipLevel: number}} CompressionLevels
 * @typedef {{
 *   csp: {directives: Record<string, string[]>, productionDirectives: string[]},
 *   headers: {
 *     contentTypeOptions: string, referrerPolicy: string, frameOptions: string,
 *     permissionsPolicy: Record<string, string[]>, crossOriginOpenerPolicy: string, crossOriginResourcePolicy: string,
 *     hsts: {maxAgeSeconds: number, includeSubDomains: boolean, preload: boolean, appliesWhen: 'production-or-https'},
 *     privateRobots: string,
 *   },
 *   responseClasses: {
 *     deliveredDocument: {
 *       csp: {sandbox: string[], directives: Record<string, string[]>},
 *       frameOptions: string, cacheControl: string, contentTypeOptions: string, contentType: string,
 *       disposition: {inline: string, download: string},
 *     },
 *     reviewPage: {frameSrc: string[]},
 *     designPage: {frameSrc: string[]},
 *     designFile: {csp: Record<string, string[]>, frameOptions: string, cacheControl: string},
 *   },
 *   cache: {page: CacheDirective, private: CacheDirective, versionedAsset: CacheDirective, unversionedAsset: CacheDirective, feed: CacheDirective},
 *   compression: {encodings: string[], dynamic: CompressionLevels, static: CompressionLevels},
 *   static: {contentTypes: Record<string, string>, defaultContentType: string, compressibleExtensions: string[]},
 *   limits: {formBodyBytes: number, rateLimiterMaxKeys: number},
 *   formTokens: {maxAgeSeconds: number, maxClockSkewSeconds: number},
 *   admin: {listLimit: number, csvExportLimit: number, authFailures: {max: number, windowSeconds: number}},
 *   health: {readinessTimeoutSeconds: number},
 * }} HttpPolicy
 */

/** @template T @param {T} value @returns {T} */
function deepFreeze(value) {
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

/** @type {HttpPolicy} */
export const httpPolicy = deepFreeze((({ $schema, ...policy }) => policy)(loadData('policy/http.json')));
