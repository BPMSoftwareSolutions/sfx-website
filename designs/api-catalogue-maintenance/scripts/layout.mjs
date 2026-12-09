// @ts-check
/**
 * Lays a JSON document out the way the design's compact data files are laid out (data/kinds.json and data/surface.json): two spaces, and an
 * object or array whose members are all leaves (or arrays of leaves) on one line when it fits the width, from the third level down. Data
 * written by a script goes through it, so a file keeps one layout however it was changed.
 *
 *   node designs/api-catalogue-maintenance/scripts/layout.mjs --test <file.json>...    says whether each file is laid out so, and where it first differs
 *   node designs/api-catalogue-maintenance/scripts/layout.mjs --write <file.json>...   lays each file out so
 *   import { layout } from './layout.mjs';   fs.writeFileSync(f, layout(value));
 *
 *   W    the width a line may reach (default 160)
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const W = Number(process.env.W ?? 160);
/** A value is a leaf, or holds only leaves and arrays of leaves. @param {any} v */
const leaf = (v) => v === null || typeof v !== 'object' || (Array.isArray(v) ? v.every((x) => x === null || typeof x !== 'object') : Object.values(v).every((x) => x === null || typeof x !== 'object' || (Array.isArray(x) && x.every((y) => y === null || typeof y !== 'object'))));
/** @param {any} v @returns {string} */
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : v && typeof v === 'object' ? (Object.keys(v).length ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : '{}') : JSON.stringify(v));
/** @param {any} v @param {number} depth @param {number} lead the line's length before the value @returns {string} */
function lay(v, depth, lead) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  const pad = '  '.repeat(depth + 1), end = '  '.repeat(depth);
  if (depth >= 2 && leaf(v)) { const one = inline(v); if (lead + one.length <= W) return one; }
  if (Array.isArray(v)) { if (!v.length) return '[]'; return `[\n${v.map((x) => pad + lay(x, depth + 1, pad.length)).join(',\n')}\n${end}]`; }
  const e = Object.entries(v);
  if (!e.length) return '{}';
  return `{\n${e.map(([k, x]) => { const head = `${pad}${JSON.stringify(k)}: `; return head + lay(x, depth + 1, head.length); }).join(',\n')}\n${end}}`;
}
/** @param {any} v */
export const layout = (v) => `${lay(v, 0, 0)}\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const [mode, ...files] = process.argv.slice(2);
  if (mode !== '--test' && mode !== '--write') { console.error('usage: node designs/api-catalogue-maintenance/scripts/layout.mjs --test|--write <file.json>...'); process.exit(2); }
  let differs = 0;
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8'), o = layout(JSON.parse(t));
    if (mode === '--write') { fs.writeFileSync(f, o); continue; }
    if (o === t) { console.log(`${f}: laid out`); continue; }
    differs += 1;
    const a = o.split('\n'), b = t.split('\n'), i = a.findIndex((l, k) => l !== b[k]);
    console.log(`${f}: differs at line ${i + 1}\n  laid out: ${JSON.stringify(a[i]).slice(0, 200)}\n  the file: ${JSON.stringify(b[i]).slice(0, 200)}`);
  }
  process.exit(differs ? 1 : 0);
}
