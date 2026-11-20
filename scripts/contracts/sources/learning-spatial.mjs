// @ts-check
/**
 * Read-only source for generated enums: the names the Learning Studio's Spatial view data uses, built from that data, so its
 * contracts prove every name resolves (docs/testing.md rule 8). Feeds contracts/generated/learning-object-types.json (every entity
 * type of content/workbench-learning-objects, which a diagram's scene names), learning-object-families.json (its families, which a
 * type names) and learning-spatial-colors.json (every named color of policy/learning-spatial, which a part, a ring, a plate, the
 * floor, an arc, the dot, a mix and a tint name).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src');
const read = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
const objects = read('content/workbench-learning-objects.json');

/** The entity types, in their file's order. */
export const objectTypes = Object.keys(objects.types);
/** The families, in their file's order. */
export const objectFamilies = objects.families.map((/** @type {{id: string}} */ f) => f.id);
/** The palette's named colors, in the policy's order. */
export const spatialColors = Object.keys(read('policy/learning-spatial.json').palette);
