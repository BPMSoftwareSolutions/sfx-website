// @ts-check
/**
 * View loading. Page views live at src/views/pages/<key>.js and are loaded by path, never imported
 * statically by the server, so server code has no compile-time dependency on views.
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
 * @returns {ViewLoader}
 */
export function defaultViewLoader(viewsDir = path.join(ROOT_DIR, 'src', 'views', 'pages')) {
  return async (key) => {
    if (!/^[a-z0-9-]+$/.test(key)) throw new ViewNotFoundError(key);
    const file = path.join(viewsDir, `${key}.js`);
    if (!fs.existsSync(file)) throw new ViewNotFoundError(key);
    return import(pathToFileURL(file).href);
  };
}
