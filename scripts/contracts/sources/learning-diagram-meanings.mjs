// @ts-check
/**
 * Read-only source for generated enums: every meaning the teaching diagrams' theme declares for an edge and for a group
 * (src/policy/learning-diagram-theme.json, meanings). Feeds contracts/generated/learning-diagram-edge-meanings.json and
 * learning-diagram-group-meanings.json, so a diagram (content/workbench-learning-diagram) declares only meanings the theme draws, and a
 * new meaning is data in the theme, never a code change (designs/learning-studio/AUTHORING.md §5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THEME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'policy', 'learning-diagram-theme.json');
const meanings = JSON.parse(fs.readFileSync(THEME, 'utf8')).meanings;

/** What an edge can mean, in the theme's order. */
export const edgeMeanings = Object.keys(meanings.edges);
/** What a group can be, in the theme's order. */
export const groupMeanings = Object.keys(meanings.groups);
