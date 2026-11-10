// @ts-check
/**
 * Content loader. Content is DATA: JSON files under src/content/ (they ship with src/), each starting
 * with a "$schema" pointer to its contract in contracts/ so the editor validates while someone types.
 * CI validates every content file against its schema (contracts/manifest.json "sources"), so this
 * loader only reads and parses; it never re-checks shapes.
 *
 * Files are read synchronously at import time (fs, not JSON import attributes: no experimental
 * warnings on Node 20, identical behavior on Node 24).
 */
import fs from 'node:fs';

/**
 * @param {string} relPath path relative to src/content/, e.g. 'changelog.json' or 'pages/intake.json'
 * @returns {any}
 */
export function loadContent(relPath) {
  const url = new URL(relPath, import.meta.url);
  try {
    return JSON.parse(fs.readFileSync(url, 'utf8'));
  } catch (err) {
    throw new Error(`content ${relPath}: ${/** @type {Error} */ (err).message}`);
  }
}
