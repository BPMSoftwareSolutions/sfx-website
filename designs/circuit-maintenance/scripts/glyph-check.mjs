// @ts-check
/**
 * A design's glyphs are data: its code names roles of its data/glyphs.json, never glyphs (js/glyph-guard.js, data/glyph-forms.json).
 * A design's check calls glyphCheck(its folder) and fails on any finding. Reads the design's code (js/, the scripts whose output a page
 * draws, and the pages' own scripts), its data/glyphs.json, the shared forms with its own (data/glyph-forms.json, its helpers that take a
 * glyph), and the app's sprite (src/views/workbench/icons.js).
 *
 *   import { glyphCheck } from '../../circuit-maintenance/scripts/glyph-check.mjs';
 *   const found = await glyphCheck(DESIGN);   // DESIGN: the design's folder → findings, each a line
 *
 *   node designs/circuit-maintenance/scripts/glyph-check.mjs <design>   prints a design's findings
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { glyphFindings } from '../js/glyph-guard.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DESIGNS = path.resolve(HERE, '../..');
const ROOT = path.resolve(DESIGNS, '..');
/** Scripts that draw nothing a page shows: the checks, the server, the walks. */
const UNDRAWN = /^(check|serve|look|walk|shot|publish|glyph-)/;

const SHARED = path.resolve(HERE, '../data/glyph-forms.json');
/** Where a glyph goes: the shared forms, with a design's own helpers (its data/glyph-forms.json) over them by name. @param {string} [design] */
export function forms(design) {
  const shared = JSON.parse(fs.readFileSync(SHARED, 'utf8'));
  const p = design ? path.resolve(design, 'data/glyph-forms.json') : SHARED;
  if (p === SHARED || !fs.existsSync(p)) return shared;
  const own = JSON.parse(fs.readFileSync(p, 'utf8'));
  const calls = new Map(shared.calls.map((/** @type {any} */ c) => [c.call, c]));
  for (const c of own.calls) calls.set(c.call, c);
  return { ...shared, calls: [...calls.values()], members: [...new Set([...shared.members, ...own.members])], meanings: { ...shared.meanings, ...own.meanings }, generic: [...shared.generic, ...(own.generic ?? [])] };
}

/** The app's sprite: every glyph it holds. */
export async function sprite() {
  const { iconSprite } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
  return new Set([...String(iconSprite().value ?? iconSprite()).matchAll(/id="i-([a-z0-9-]+)"/g)].map((m) => m[1]));
}

/** The design's code: its js/ (every file), the scripts whose output a page draws, and its pages' own scripts. @param {string} design */
export function codeOf(design) {
  /** @type {{ name: string, file: string, text: string, page?: boolean }[]} */
  const out = [];
  const js = path.join(design, 'js');
  if (fs.existsSync(js)) for (const f of /** @type {string[]} */ (fs.readdirSync(js, { recursive: true }))) if (/\.m?js$/.test(f) && !/(^|[\\/])vendor[\\/]/.test(f)) out.push({ name: `js/${f.replace(/\\/g, '/')}`, file: path.join(js, f), text: fs.readFileSync(path.join(js, f), 'utf8') });
  const sc = path.join(design, 'scripts');
  if (fs.existsSync(sc)) for (const f of fs.readdirSync(sc)) if (/\.m?js$/.test(f) && !UNDRAWN.test(f)) out.push({ name: `scripts/${f}`, file: path.join(sc, f), text: fs.readFileSync(path.join(sc, f), 'utf8') });
  for (const f of fs.readdirSync(design)) if (f.endsWith('.html')) {
    const html = fs.readFileSync(path.join(design, f), 'utf8');
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
    if (inline.trim()) out.push({ name: f, file: path.join(design, f), text: inline, page: true });
  }
  return out;
}

/** The design's roles. @param {string} design */
export const rolesOf = (design) => { const p = path.join(design, 'data/glyphs.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {}; };

/** What a contract finds wrong in a document. @param {string} contract its file in contracts/ @param {any} doc @param {string} name */
function held(contract, doc, name) {
  const v = new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(fs.readFileSync(path.join(HERE, '../contracts', contract), 'utf8')));
  return v(doc) ? [] : (v.errors ?? []).map((e) => `${name}${e.instancePath} ${e.message}`);
}

/** @param {string} design the design's folder */
export async function glyphCheck(design) {
  const roles = rolesOf(design), F = forms(design), read = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(p, 'utf8'));
  const own = fs.existsSync(path.join(design, 'data/glyphs.json')) ? held('glyphs.draft.schema.json', roles, 'data/glyphs.json') : [];
  const ownForms = path.resolve(design, 'data/glyph-forms.json') !== SHARED && fs.existsSync(path.join(design, 'data/glyph-forms.json')) ? held('glyph-forms.draft.schema.json', read(path.join(design, 'data/glyph-forms.json')), 'data/glyph-forms.json') : [];
  // Roles a data document names (the explorer's row and tools, say) are named as surely as the code's.
  /** @param {any} v @param {string[]} keys @returns {string[]} */
  const walk = (v, keys) => (v == null ? [] : Array.isArray(v) ? v.flatMap((x) => walk(x, keys)) : keys.length ? walk(v[keys[0]], keys.slice(1)) : typeof v === 'string' ? [v] : []);
  const byData = Object.entries(F.named ?? {}).flatMap(([doc, fields]) => fs.existsSync(path.join(design, doc)) ? /** @type {string[]} */ (fields).flatMap((f) => walk(read(path.join(design, doc)), f.split('.'))) : []);
  return [...held('glyph-forms.draft.schema.json', read(SHARED), 'circuit-maintenance/data/glyph-forms.json'), ...own, ...ownForms, ...glyphFindings({ files: codeOf(design), sprite: await sprite(), roles, forms: F, named: byData })];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const name = process.argv[2];
  if (!name) { console.error('usage: node designs/circuit-maintenance/scripts/glyph-check.mjs <design>'); process.exit(2); }
  const found = await glyphCheck(path.join(DESIGNS, name));
  console.log(found.length ? found.join('\n') : `${name}: every glyph is a role of its data/glyphs.json`);
  process.exit(found.length ? 1 : 0);
}
