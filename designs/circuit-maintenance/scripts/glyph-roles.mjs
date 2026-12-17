// @ts-check
/**
 * Moves the glyphs a design's code writes where a glyph goes (data/glyph-forms.json) into its data/glyphs.json as roles, and names the
 * role in the code instead (GL.role), importing the design's glyphs where a file names one. A role is named for what the glyph marks:
 * the meaning a glyph named for its shape has (glyph-forms meanings), else the target of the action it stands on, else the words it
 * stands beside, else the glyph's own name; a role another glyph already plays takes the glyph's name instead. Existing roles are kept.
 * Prints what moved, and the literals naming a glyph that no form places, for a person to read.
 *
 *   node designs/circuit-maintenance/scripts/glyph-roles.mjs <design>            what would move, and the literals no form places
 *   node designs/circuit-maintenance/scripts/glyph-roles.mjs <design> --write    moves them
 */
import fs from 'node:fs';
import path from 'node:path';
import { classify, glyphSites } from '../js/glyph-guard.js';
import { DESIGNS, codeOf, forms as formsOf, rolesOf, sprite as spriteOf } from './glyph-check.mjs';

const name = process.argv[2], write = process.argv.includes('--write');
if (!name) { console.error('usage: node designs/circuit-maintenance/scripts/glyph-roles.mjs <design> [--write]'); process.exit(2); }
const design = path.join(DESIGNS, name);
const forms = formsOf(design), sprite = await spriteOf();
const calls = new Map(forms.calls.map((/** @type {any} */ c) => [c.call, c]));
const generic = new Set(forms.generic);
const roles = rolesOf(design);
delete roles.$schema;

/** @param {string} s */
const camel = (s) => s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/^[0-9]/, (c) => `n${c}`);
/** @param {string} g */
const glyphRole = (g) => forms.meanings?.[g] ?? camel(g);

/** The keys of the words paths in text, in order: W.rows.title → rows. @param {string} text */
function wordsKeys(text) {
  const out = [];
  for (const m of text.matchAll(/(?<![\w$.])([A-Z][A-Za-z]{0,3})((?:\.[A-Za-z_$][\w$]*|\[\s*['"][\w -]+['"]\s*\])+)/g)) {
    if (m[1] === 'S' || m[1] === 'GL') continue;
    const segs = [...m[2].matchAll(/\.([A-Za-z_$][\w$]*)|\[\s*['"]([\w -]+)['"]\s*\]/g)].map((x) => x[1] ?? x[2]);
    if (/^\s*\(/.test(text.slice(/** @type {number} */ (m.index) + m[0].length))) segs.pop();
    while (segs.length && generic.has(segs[segs.length - 1])) segs.pop();
    if (segs.length) { const c = camel(segs[segs.length - 1]), bare = c.replace(/(Head|Title|About|Label|Word|Sub|Note|Mark)$/, ''); out.push(bare || c); }
  }
  return out;
}
/** @param {string} text */
const wordsKey = (text) => wordsKeys(text)[0] ?? null;

/** The role a site's glyph plays: the nth of count literals one value can take. @param {string} t @param {Uint8Array} k @param {any} s @param {number} n @param {number} count */
function roleOf(t, k, s, n = 0, count = 1) {
  if (forms.meanings?.[s.value]) return forms.meanings[s.value];
  const lineEnd = t.indexOf('\n', s.end) < 0 ? t.length : t.indexOf('\n', s.end);
  if (s.call) {
    const f = calls.get(s.call);
    if (f.role != null && s.args[f.role] && count === 1) {
      const lead = /^\s*['"`]([^'"`$]*)/.exec(t.slice(s.args[f.role].from, s.args[f.role].to));
      const seg = lead?.[1].split(':').filter(Boolean).pop();
      if (seg) return camel(seg);
    }
    if (f.words != null && s.args[f.words]) { const ws = wordsKeys(t.slice(s.args[f.words].from, s.args[f.words].to)); const w = count === 1 ? ws[0] : ws.length === count ? ws[n] : null; if (w) return w; }
    if (f.role == null && f.words == null) {
      // The words a bare glyph stands beside: up to the element's close, a comma of the code, or the next glyph.
      let to = Math.min(lineEnd, s.close + 200);
      const tag = t.indexOf('</', s.close);
      if (tag >= 0) to = Math.min(to, tag);
      for (let i = s.close + 1; i < to; i++) if (k[i] === 0 && t[i] === ',') { to = i; break; }
      const next = /(?<![\w$.])(icon|ic|glyph|guide|wbIcon)\s*\(/.exec(t.slice(s.close + 1, to));
      if (next) to = s.close + 1 + next.index;
      const ws = wordsKeys(t.slice(s.close + 1, to));
      const w = count === 1 ? ws[0] : ws.length >= count ? ws[n] : null;
      if (w) return w;
    }
  } else {
    const lineStart = t.lastIndexOf('\n', s.at) + 1;
    const id = [...t.slice(lineStart, s.at).matchAll(/\b(?:id|kind|key)\s*:\s*['"]([\w:.-]+)['"]/g)].pop();
    if (id) { const seg = id[1].split(/[:.]/).filter(Boolean).pop(); if (seg) return camel(seg); }
    const w = wordsKey(t.slice(s.end, Math.min(lineEnd, s.end + 160)));
    if (w) return w;
  }
  return glyphRole(s.value);
}

/** A role for glyph g, named want if it is free or already g's. @param {string} want @param {string} g */
function assign(want, g) {
  for (const r of [want, glyphRole(g), `${want}${glyphRole(g).replace(/^./, (c) => c.toUpperCase())}`]) if (!(r in roles) || roles[r] === g) { roles[r] = g; return r; }
  let n = 2;
  while (`${want}${n}` in roles && roles[`${want}${n}`] !== g) n++;
  roles[`${want}${n}`] = g;
  return `${want}${n}`;
}

/** The literals naming a glyph that no form places, outside comparisons, cases, keys and lookups: for a person to read. @param {string} t @param {Set<number>} placed */
function unplaced(t, placed) {
  const k = classify(t);
  const out = [];
  for (let i = 0; i < t.length; i++) {
    if (k[i] !== 2 || (t[i] !== "'" && t[i] !== '"') || (i > 0 && k[i - 1] === 2)) continue;
    let j = i + 1;
    while (j < t.length && !(t[j] === t[i] && t[j - 1] !== '\\')) j++;
    const v = t.slice(i + 1, j);
    if (sprite.has(v) && !placed.has(i)) {
      const before = t.slice(Math.max(0, i - 24), i), after = t.slice(j + 1, j + 3);
      if (!/(===?|!==?|case|includes\(|\.get\(|\.set\(|\.has\(|\.delete\(|\.add\(|searchParams\.\w+\(|data-[\w-]+=)\s*$/.test(before) && !/^\s*:/.test(after) && !/^\s*[=!]==?/.test(after)) {
        const line = t.slice(0, i).split('\n').length;
        out.push(`${line}: '${v}' in ${t.slice(Math.max(0, i - 60), j + 40).replace(/\s+/g, ' ')}`);
      }
    }
    i = j;
  }
  return out;
}

const moved = [], left = [];
for (const f of codeOf(design)) {
  const t = f.text, k = classify(t);
  const sites = glyphSites(t, forms).filter((s) => sprite.has(s.value));
  const placed = new Set(glyphSites(t, forms).map((s) => s.at));
  for (const u of unplaced(t, placed)) left.push(`${f.name}:${u}`);
  if (!sites.length) continue;
  if (f.page) { for (const s of sites) left.push(`${f.name}:${s.line}: names ${s.value} in the page's own script: move it by hand`); continue; }
  // Roles are named in the order the code reads, the literals one value can take (a ternary's branches) together.
  /** @type {Map<string, any[]>} */
  const groups = new Map();
  for (const s of sites) { const key = s.call ? `${s.close}:${s.arg}` : `m${s.at}`; groups.set(key, [...(groups.get(key) ?? []), s]); }
  /** @type {Map<number, string>} */
  const named = new Map();
  for (const g of groups.values()) g.forEach((s, n) => named.set(s.at, assign(roleOf(t, k, s, n, g.length), s.value)));
  let out = t;
  for (const s of [...sites].reverse()) {
    const role = /** @type {string} */ (named.get(s.at));
    out = `${out.slice(0, s.at)}GL.${role}${out.slice(s.end)}`;
    moved.push(`${f.name}:${s.line} ${s.value} → GL.${role}`);
  }
  if (!/^import GL from /m.test(out)) {
    const rel = path.relative(path.dirname(f.file), path.join(design, 'data/glyphs.json')).replace(/\\/g, '/');
    const line = `import GL from '${rel.startsWith('.') ? rel : `./${rel}`}' with { type: 'json' };`;
    const lines = out.split('\n');
    // After the imports the file opens with (its head of comments, then its imports, one or many lines each).
    let at = -1, inImport = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (inImport) { if (/from\s['"].*['"];?\s*$/.test(l)) { inImport = false; at = i; } continue; }
      if (/^import\s/.test(l)) { if (/from\s['"].*['"];?\s*$|^import\s['"].*['"];?\s*$/.test(l)) at = i; else inImport = true; continue; }
      if (/^\s*(\/\/|\/\*|\*|$)/.test(l)) continue;
      break;
    }
    if (at < 0) { at = 0; while (at < lines.length && /^\s*(\/\/|\/\*|\*|$)/.test(lines[at])) at++; at--; }
    lines.splice(at + 1, 0, line);
    out = lines.join('\n');
  }
  if (write) fs.writeFileSync(f.file, out);
}

const ordered = Object.fromEntries(Object.entries(roles).sort(([a], [b]) => a.localeCompare(b)));
const schema = path.relative(path.join(design, 'data'), path.join(DESIGNS, 'circuit-maintenance/contracts/glyphs.draft.schema.json')).replace(/\\/g, '/');
if (write && moved.length) fs.writeFileSync(path.join(design, 'data/glyphs.json'), `${JSON.stringify({ $schema: schema, ...ordered }, null, 2)}\n`);
console.log(`${name}: ${moved.length} glyphs moved to ${Object.keys(ordered).length} roles${write ? '' : ' (dry run: --write moves them)'}`);
if (process.argv.includes('--verbose')) console.log(moved.join('\n'));
console.log(Object.entries(ordered).map(([r, g]) => `${r}=${g}`).join('  '));
if (left.length) console.log(`\nliterals naming a glyph that no form places (read each):\n${left.join('\n')}`);
