// @ts-check
/**
 * The JSON style the design's data files keep: two spaces, with a label and its explanation (an array of two strings under any key but
 * versions) on one line, as data/meaning.json writes them. Used when a tool writes one of those files, so its diff is only what changed.
 *
 *   import { styled } from './json-style.mjs';   styled(value) → text
 */
/** @param {any} value */
export const styled = (value) => `${JSON.stringify(value, null, 2).replace(/("(?!versions")[^"]+"): \[\n\s+("(?:[^"\\]|\\.)*"),\n\s+("(?:[^"\\]|\\.)*")\n\s+\]/g, '$1: [$2, $3]')}\n`;
