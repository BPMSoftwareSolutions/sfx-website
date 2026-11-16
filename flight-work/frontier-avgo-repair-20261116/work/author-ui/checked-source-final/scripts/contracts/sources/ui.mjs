// @ts-check
/**
 * Read-only source for generated enums: class names the client scripts depend on, from their declared hook
 * contracts (one file per script under contracts/ui/, each a manifest source of the ui/hooks contract). Feeds
 * contracts/generated/ui-hook-classes.json, so any contract that lets content emit a class can be restricted to
 * (or checked against) the scripts' hooks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

/** Every hooks file the manifest declares: the sources validated by the ui/hooks contract. */
const HOOKS_CONTRACT = /^https:\/\/www\.sidefx\.io\/contracts\/ui\/hooks\/v\d+\.json$/;
const hookFiles = read('contracts/manifest.json')
  .sources.filter((/** @type {{schema: string}} */ s) => HOOKS_CONTRACT.test(s.schema))
  .map((/** @type {{file: string}} */ s) => s.file);
if (hookFiles.length === 0) throw new Error('contracts/manifest.json declares no client-hook files (ui/hooks)');

/** Classes the client scripts toggle, check or query by class selector. */
export const hookClasses = [
  ...new Set(
    hookFiles.map(read).flatMap((hooks) => [
      ...hooks.toggledClasses.map((/** @type {{class: string}} */ t) => t.class),
      ...hooks.checkedClasses.map((/** @type {{class: string}} */ t) => t.class),
      ...hooks.selectors.flatMap((/** @type {{selector: string}} */ s) => [...s.selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1])),
    ])
  ),
].sort();
