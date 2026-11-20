// @ts-check
/**
 * Read-only source for generated enums: the names the Spatial view's mechanics use, built from their data, so the contracts prove
 * every name resolves (docs/testing.md rule 8). Feeds contracts/generated/estate-families.json (a family file of
 * src/content/workbench-estate-kinds, which a family and the policy's list of them name) and estate-kind-ids.json (every kind of
 * those families, which a kind's sample circuit names).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'content', 'workbench-estate-kinds');
const files = fs.readdirSync(FOLDER).filter((name) => name.endsWith('.json')).sort();

/** The families: the files' names, sorted. */
export const estateFamilies = files.map((name) => name.slice(0, -'.json'.length));
/** Every kind's id, family by family. */
export const estateKindIds = files.flatMap((name) => Object.keys(JSON.parse(fs.readFileSync(path.join(FOLDER, name), 'utf8')).kinds));
