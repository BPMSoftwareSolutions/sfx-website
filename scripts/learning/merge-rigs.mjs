// @ts-check
/**
 * Puts drafted rigs into the Learning Studio's objects (src/content/workbench-learning-objects.json): each drafted type's parts that stay and its
 * rig take the place of the type's own parts, in the file's own style (a part on a line), and nothing else in the file changes. A draft is what
 * `node scripts/spatial/check-rigs.mjs draft <file>` checks, { "<type id>": { "parts": [...], "rig": {...} } }: check each draft before merging.
 *
 *   node scripts/learning/merge-rigs.mjs <draft.json> [...]
 *
 * Then `node scripts/spatial/check-rigs.mjs learning` holds every type's rig to the rules.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'content', 'workbench-learning-objects.json');
const drafts = process.argv.slice(2);
if (!drafts.length) {
  console.error('usage: node scripts/learning/merge-rigs.mjs <draft.json> [...]');
  process.exit(2);
}

/** A value on one line, as the file writes a part: an outer object spaced at both ends, an inner one closed against its last member. @param {unknown} v @param {number} depth */
const inline = (v, depth = 0) => {
  if (Array.isArray(v)) return `[${v.map((x) => inline(x, depth + 1)).join(', ')}]`;
  if (v && typeof v === 'object') return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x, depth + 1)}`).join(', ')}${depth ? '}' : ' }'}`;
  return JSON.stringify(v);
};
/** Whether a value is written on one line: a part, an action's key, or a list of plain values. @param {unknown} v */
const oneLine = (v) => (Array.isArray(v) ? v.every((x) => x === null || typeof x !== 'object') : !!v && typeof v === 'object' && ('mesh' in v || ('at' in v && 'joints' in v)));
/** A value laid out as the file lays it out, at an indent. @param {unknown} v @param {string} pad */
const layout = (v, pad) => {
  if (oneLine(v)) return inline(v);
  const inner = pad + '  ';
  if (Array.isArray(v)) return `[\n${v.map((x) => inner + layout(x, inner)).join(',\n')}\n${pad}]`;
  if (v && typeof v === 'object') return `{\n${Object.entries(v).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${layout(x, inner)}`).join(',\n')}\n${pad}}`;
  return JSON.stringify(v);
};

let text = fs.readFileSync(FILE, 'utf8');
const doc = JSON.parse(text);
let merged = 0;
for (const file of drafts) {
  const draft = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  for (const [id, d] of Object.entries(draft)) {
    if (!doc.types[id]) throw new Error(`${file}: ${id} is no type of ${FILE}`);
    const { parts: _parts, rig: _rig, ...own } = doc.types[id];
    const block = `    ${JSON.stringify(id)}: ${layout({ ...own, parts: d.parts, rig: d.rig }, '    ')}`;
    // The type's own block: from its line at the types' indent to the closing brace at the same indent.
    const lines = text.split('\n'), start = lines.indexOf(`    ${JSON.stringify(id)}: {`);
    const end = lines.findIndex((l, i) => i > start && (l === '    }' || l === '    },'));
    if (start < 0 || end < 0) throw new Error(`${id}: its block is not where the file keeps its types`);
    lines.splice(start, end - start + 1, block + (lines[end].endsWith(',') ? ',' : ''));
    text = lines.join('\n');
    merged += 1;
  }
}
JSON.parse(text);
fs.writeFileSync(FILE, text);
console.log(`merged ${merged} rig(s) into ${path.relative(process.cwd(), FILE)}`);
