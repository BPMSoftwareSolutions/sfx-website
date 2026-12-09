// @ts-check
/**
 * A part's picture, wherever it is drawn: the picture its data names by asset id (an `art`, resolved by the bundle into D.art from the
 * infographic layer's retained artwork), else its glyph. A product's logo stands on a plate that sets it off (light behind a dark mark, dark
 * behind a light one) and is named by its product; an estate provider's emblem and a crafted tile are their own medallions. Nothing here
 * names an asset.
 *
 *   picSvg(D, art, glyph, x, y, size, cls)   in a drawing
 *   picHtml(D, art, glyph, cls)              in the lens, a tile or a popup
 *   artWord(D, art)                          what the picture shows: a logo's product, else as its catalog describes it ('' with no picture)
 */
import { esc, glyph } from '../../circuit-maintenance/js/draw.js';
import { icon } from '../../circuit-maintenance/js/lens.js';

/** @param {any} D @param {string | undefined | null} id @returns {{ kind: string, description: string, url: string, name?: string, plate?: string } | null} */
const artOf = (D, id) => (id ? D.art?.[id] ?? null : null);

/** @param {any} D @param {string | undefined | null} art @param {string} g @param {number} x @param {number} y @param {number} size @param {string} [cls] */
export function picSvg(D, art, g, x, y, size, cls = 'chip-g') {
  const A = artOf(D, art);
  if (!A) return glyph(g, x, y, size, cls);
  if (A.kind === 'mark') return `<rect class="art-plate p-${A.plate}" x="${x - 3}" y="${y - 3}" width="${size + 6}" height="${size + 6}" rx="7"/><image class="art-img" href="${esc(A.url)}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
  return `<image class="art-img" href="${esc(A.url)}" x="${x - 4}" y="${y - 4}" width="${size + 8}" height="${size + 8}"/>`;
}

/** @param {any} D @param {string | undefined | null} art @param {string} g @param {string} [cls] */
export function picHtml(D, art, g, cls = '') {
  const A = artOf(D, art);
  return A ? `<img class="art-pic a-${A.kind}${A.plate ? ` p-${A.plate}` : ''}${cls ? ` ${cls}` : ''}" alt="" src="${esc(A.url)}">` : icon(g, cls);
}

/** @param {any} D @param {string | undefined | null} art */
export const artWord = (D, art) => { const A = artOf(D, art); return A ? A.name ?? A.description : ''; };
