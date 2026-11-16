// @ts-check
/**
 * View loading. A page with code has a module at src/views/pages/<key>.js, loaded by path, never imported
 * statically by the server, so server code has no compile-time dependency on views. A page made only of
 * blocks has no module: the composition root injects `contentView`, which renders its content file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../config.js';

/** @typedef {(key: string) => Promise<{default?: (ctx: import('../views/layout.js').PageContext) => unknown} | undefined>} ViewLoader */

export class ViewNotFoundError extends Error {
  /** @param {string} key */
  constructor(key) {
    super(`View not found: ${key}`);
    this.name = 'ViewNotFoundError';
    this.key = key;
  }
}

/**
 * @param {string} [viewsDir]
 * @param {{contentView?: (key: string) => Promise<{default: (ctx: import('../views/layout.js').PageContext) => unknown} | undefined>}} [opts]
 *   contentView: the view of a page that has no module (its content file), or undefined if it has none
 * @returns {ViewLoader}
 */
export function defaultViewLoader(viewsDir = path.join(ROOT_DIR, 'src', 'views', 'pages'), opts = {}) {
  return async (key) => {
    if (!/^[a-z0-9-]+$/.test(key)) throw new ViewNotFoundError(key);
    const file = path.join(viewsDir, `${key}.js`);
    if (fs.existsSync(file)) return import(pathToFileURL(file).href);
    const fromContent = await opts.contentView?.(key);
    if (fromContent) return fromContent;
    throw new ViewNotFoundError(key);
  };
}
