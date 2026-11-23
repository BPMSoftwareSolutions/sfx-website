// @ts-check
/**
 * Product logos named by reference (the approved design, designs/marks): content writes `mark:<id>` where it would name a picture, and this one
 * rule draws the file each place needs, so an infographic's artwork, a Spatial scene's panels and a Learning Studio diagram's icons resolve a
 * reference alike. The server keeps the index current from the content store (src/server/cms/marks.js current()); a reference to a mark the
 * store does not hold resolves to nothing, and what draws it leaves it out.
 *
 *   isMarkReference(value)                     whether a value names a mark
 *   markArt(reference, ground)                 {url, size} of the file a ground needs: the 512 px tile, or its white tile on a dark ground for
 *                                              a mark drawn in one dark color (its document's onDark); null for a mark the store does not hold
 *   artworkUrl(asset, catalog, path, ground)   where any artwork asset is served: a mark by the rule above, else the catalog's PNG by its digest
 *   useMarks(index)                            the index the server keeps: mark id -> {png, pngWhite?, size}
 */

/** `mark:<set>.<mark>`: the mark contract's id (contracts/cms/mark.schema.json) after `mark:`. */
export const MARK_REFERENCE = /^mark:([a-z][a-z0-9-]{0,47}\.[a-z0-9][a-z0-9._-]{0,79})$/;

/** Every set at once, as the library's ?set names it: what Insert a logo searches (contracts/query/workbench-library). */
export const ALL_SETS = 'all';

/** @typedef {{ png: string, pngWhite?: string, size: [number, number] }} MarkArt */

/** @type {ReadonlyMap<string, MarkArt>} */
let index = new Map();

/** @param {unknown} value @returns {value is string} */
export const isMarkReference = (value) => typeof value === 'string' && MARK_REFERENCE.test(value);

/** @param {ReadonlyMap<string, MarkArt>} next */
export function useMarks(next) {
  index = next;
}

/**
 * @param {string} reference @param {string} [ground] the ground it stands on: 'dark' or 'light'
 * @returns {{ url: string, size: [number, number] } | null}
 */
export function markArt(reference, ground) {
  const m = MARK_REFERENCE.exec(reference);
  const art = m ? index.get(m[1]) : undefined;
  if (!art) return null;
  return { url: ground === 'dark' && art.pngWhite ? art.pngWhite : art.png, size: art.size };
}

/**
 * @param {string} asset @param {Record<string, {sha256: string}>} catalog the layer's own artwork @param {string} path where it is served
 * @param {string} [ground]
 * @returns {string | undefined}
 */
export function artworkUrl(asset, catalog, path, ground) {
  if (isMarkReference(asset)) return markArt(asset, ground)?.url;
  const own = Object.hasOwn(catalog, asset) ? catalog[asset] : undefined;
  return own ? `${path}${own.sha256}.png` : undefined;
}
