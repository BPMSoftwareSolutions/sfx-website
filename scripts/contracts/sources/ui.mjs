// @ts-check
/**
 * Read-only source for generated enums: class names the client script depends on, from the declared
 * hook contract (contracts/ui/hooks.json). Feeds contracts/generated/ui-hook-classes.json, so any
 * contract that lets content emit a class can be restricted to (or checked against) the script's hooks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'ui', 'hooks.json'), 'utf8'));

/** Classes site.js toggles, checks or queries by class selector. */
export const hookClasses = [
  ...new Set([
    ...hooks.toggledClasses.map((/** @type {{class: string}} */ t) => t.class),
    ...hooks.checkedClasses.map((/** @type {{class: string}} */ t) => t.class),
    ...hooks.selectors.flatMap((/** @type {{selector: string}} */ s) => [...s.selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1])),
  ]),
].sort();
