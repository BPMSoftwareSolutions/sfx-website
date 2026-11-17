// Build step 2d: every contract whose meaning changed against main as deployed (adad636) takes its next version, and
// every reference to it follows, to a fixpoint (a schema that references a bumped one changes meaning too). Adapted
// from flight-work/frontier-promote-inquiry-20261116/work/version-promotion-contracts.mjs, with a directory walk.
//   node flight-work/frontier-composition-correction-20261116/work/build/08-versions.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripAnnotations } from '../../../../scripts/contracts/compat.mjs';

const BASE = process.env.BASE ?? 'adad636';
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.posix.join(dir, d.name)) : [path.posix.join(dir, d.name)]));
const skip = (p) => p.startsWith('contracts/generated/') || p.startsWith('contracts/editor/') || p.startsWith('src/generated/');
const canonical = (v) => (Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canonical(x)])) : v);
const meaning = (s) => JSON.stringify(canonical(stripAnnotations(s)));

const files = walk('contracts').filter((p) => p.endsWith('.schema.json') && !skip(p)).map((p) => {
  const text = fs.readFileSync(p, 'utf8');
  let was;
  try { was = JSON.parse(execFileSync('git', ['show', `${BASE}:${p}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 })); } catch { /* new */ }
  return { p, text, schema: JSON.parse(text), was };
});
/** @type {Map<string, string>} */
const changed = new Map();
for (let again = true; again; ) {
  again = false;
  for (const f of files) {
    if (!f.was || meaning(f.schema) === meaning(f.was)) continue;
    const old = f.was.$id;
    if (changed.has(old)) continue;
    const next = old === f.schema.$id ? old.replace(/\/v(\d+)\.json$/, (_, n) => `/v${Number(n) + 1}.json`) : f.schema.$id;
    if (next === old) throw new Error(`no versioned id: ${f.p}`);
    changed.set(old, next);
    again = true;
  }
  for (const f of files) {
    let text = f.text;
    for (const [from, to] of changed) text = text.replaceAll(`"${from}`, `"${to}`);
    if (text !== f.text) { f.text = text; f.schema = JSON.parse(text); }
  }
}
for (const f of files) if (fs.readFileSync(f.p, 'utf8') !== f.text) fs.writeFileSync(f.p, f.text);
// Registries, data files and code name the same published versions.
const refs = ['contracts', 'src', 'test', 'scripts'].flatMap(walk).filter((p) => /\.(?:json|js|mjs)$/.test(p) && !skip(p) && !p.endsWith('.schema.json'));
let touched = 0;
for (const p of refs) {
  const text = fs.readFileSync(p, 'utf8');
  let updated = text;
  for (const [from, to] of changed) updated = updated.replaceAll(from, to);
  if (updated !== text) { fs.writeFileSync(p, updated); touched += 1; }
}
fs.writeFileSync('flight-work/frontier-composition-correction-20261116/work/build/version-map.json', `${JSON.stringify(Object.fromEntries(changed), null, 2)}\n`);
console.log(JSON.stringify({ versions: changed.size, files: touched }, null, 2));
for (const [a, b] of changed) console.log(a.replace('https://www.sidefx.io/contracts/', ''), '->', b.replace(/.*\//, ''));
