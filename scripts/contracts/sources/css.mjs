// @ts-check
/**
 * Read-only source for generated enums: every class name the stylesheets in public/css define a rule for.
 * Feeds contracts/generated/css-classes.json, so contracts/observed/rendered-classes.schema.json can
 * require every class a page renders (or the client script toggles) to be styled.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CSS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'public', 'css');

/**
 * Class names a stylesheet defines rules for (any selector mentioning `.name`). Declaration values never
 * contain `.letter…` tokens in this codebase, except a file's extension inside url(...), which is dropped first, so a
 * token scan is exact enough.
 * @param {string} css
 */
export function cssClasses(css) {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
}

export const cssClassNames = [
  ...new Set(
    fs
      .readdirSync(CSS_DIR)
      .filter((f) => f.endsWith('.css'))
      .flatMap((f) => cssClasses(fs.readFileSync(path.join(CSS_DIR, f), 'utf8')))
  ),
].sort();
