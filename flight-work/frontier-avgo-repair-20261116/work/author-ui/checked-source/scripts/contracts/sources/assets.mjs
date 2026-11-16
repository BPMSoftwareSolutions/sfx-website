// @ts-check
/**
 * Read-only source for generated enums: every file the site serves from public/, as its URL path
 * ("/favicon.svg", "/img/og.png", ...). Feeds contracts/generated/public-assets.json, so contracts can
 * require a reference (e.g. a web-manifest icon) to point at a file that actually exists.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'public');

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? walk(f) : [`/${path.relative(PUBLIC_DIR, f).split(path.sep).join('/')}`];
  });
}

export const publicAssetPaths = walk(PUBLIC_DIR).sort();
