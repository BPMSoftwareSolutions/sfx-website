// @ts-check
import { SqlError } from './values.js';

/** @param {string} text */
export function parseJson(text) {
  try { return { ok: true, v: JSON.parse(text) }; } catch (e) { return { ok: false, v: undefined }; }
}
/** @param {string} path '$.a.b[0]' (optionally prefixed lax/strict) @returns {(string|number)[]} */
export function parsePath(path) {
  let p = String(path).trim().replace(/^(lax|strict)\s+/i, '');
  if (p[0] !== '$') throw new SqlError(13607, `JSON path is not properly formatted. Unexpected character '${p[0] ?? ''}' is found at position 0.`);
  const out = [];
  let i = 1;
  while (i < p.length) {
    if (p[i] === '.') {
      i++;
      if (p[i] === '"') { const j = p.indexOf('"', i + 1); out.push(p.slice(i + 1, j)); i = j + 1; }
      else { let j = i; while (j < p.length && p[j] !== '.' && p[j] !== '[') j++; out.push(p.slice(i, j)); i = j; }
    } else if (p[i] === '[') { const j = p.indexOf(']', i); out.push(Number(p.slice(i + 1, j))); i = j + 1; }
    else throw new SqlError(13607, `JSON path is not properly formatted. Unexpected character '${p[i]}' is found at position ${i}.`);
  }
  return out;
}
/** @param {*} v @param {(string|number)[]} steps @returns {{found:boolean,v:*}} */
export function walk(v, steps) {
  let cur = v;
  for (const s of steps) {
    if (typeof s === 'number') { if (!Array.isArray(cur) || s >= cur.length) return { found: false, v: undefined }; cur = cur[s]; }
    else { if (cur === null || typeof cur !== 'object' || Array.isArray(cur) || !(s in cur)) return { found: false, v: undefined }; cur = cur[s]; }
  }
  return { found: true, v: cur };
}
/** JSON_VALUE: scalar as text, null for objects/arrays/missing */
export function jsonValue(text, path) {
  const r = parseJson(text);
  if (!r.ok) throw new SqlError(13609, 'JSON text is not properly formatted. Unexpected character is found at position 0.');
  const w = walk(r.v, parsePath(path));
  if (!w.found || w.v === null || typeof w.v === 'object') return null;
  return typeof w.v === 'boolean' ? (w.v ? 'true' : 'false') : String(w.v);
}
export function jsonQuery(text, path) {
  const r = parseJson(text);
  if (!r.ok) throw new SqlError(13609, 'JSON text is not properly formatted. Unexpected character is found at position 0.');
  const w = walk(r.v, parsePath(path));
  if (!w.found || w.v === null || typeof w.v !== 'object') return null;
  return JSON.stringify(w.v);
}
/** a JSON scalar or subtree as the text OPENJSON returns for `value` */
export function jsonText(v) { if (v === null || v === undefined) return null; if (typeof v === 'object') return JSON.stringify(v); if (typeof v === 'boolean') return v ? 'true' : 'false'; return String(v); }
/** OPENJSON type code */
export function jsonType(v) { if (v === null) return 0; if (typeof v === 'string') return 1; if (typeof v === 'number') return 2; if (typeof v === 'boolean') return 3; return Array.isArray(v) ? 4 : 5; }
