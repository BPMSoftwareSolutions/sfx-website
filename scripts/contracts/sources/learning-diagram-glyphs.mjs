// @ts-check
/**
 * Read-only source for generated enums: every glyph the teaching diagrams' theme declares (src/policy/learning-diagram-theme.json,
 * icons.glyphs). Feeds contracts/generated/learning-diagram-glyphs.json, so a diagram (content/workbench-learning-diagram) names only
 * glyphs the theme draws, and a new glyph is data in the theme, never a code change.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THEME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'policy', 'learning-diagram-theme.json');

/** The glyph names, in the theme's order. */
export const glyphNames = Object.keys(JSON.parse(fs.readFileSync(THEME, 'utf8')).icons.glyphs);
