// @ts-check
/**
 * Bump authored contracts to their next version and update every reference, the way the version gate asks (scripts/contracts/
 * compat.mjs: a contract that changes beyond its annotations publishes a new version, and so does every contract that $refs it).
 *
 *   node scripts/contracts/bump.mjs <contract file or id stem> [...]            bump these, and every contract that refers to them, in turn
 *   node scripts/contracts/bump.mjs --dry <contract file or id stem> [...]      list what would be bumped; change nothing
 *
 * A contract is named by its file (contracts/query/workbench.schema.json) or its id without the base and the version
 * (query/workbench). Each one named, and each authored contract whose text refers to one that is bumped (its $ref to the old id),
 * moves from vN to vN+1 in its $id; every other mention of an old id (other contracts, contracts/manifest.json, contracts/
 * boundaries.json) is rewritten to the new one. Generated files (contracts/generated, contracts/editor, src/generated) are not
 * touched: run `node scripts/contracts/generate.mjs` after. Edit the contract's content first or after, as you like: only the ids
 * move here. Prose that says "v17" in a description is left as it is.
 */
import fs from 'node:fs';
import path from 'node:path';
import { CONTRACTS_DIR, ID_BASE, ROOT, rel } from './lib.mjs';
import { isGated } from './compat.mjs';

/** Every versioned contract id in a text: its stem and its version. */
const MENTION = new RegExp(`${ID_BASE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([a-z0-9/-]+)/v([1-9][0-9]*)\\.json`, 'g');

/** @param {string} dir @returns {string[]} every .json file under dir, outside the generated and editor directories */
function jsonFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return ['generated', 'editor'].includes(entry.name) && dir === CONTRACTS_DIR ? [] : jsonFiles(file);
    return entry.name.endsWith('.json') ? [file] : [];
  });
}

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const named = args.filter((a) => a !== '--dry');
if (!named.length) {
  console.error('usage: node scripts/contracts/bump.mjs [--dry] <contract file or id stem> [...]');
  process.exit(2);
}

const files = jsonFiles(CONTRACTS_DIR).map((file) => ({ file, text: fs.readFileSync(file, 'utf8') }));
/** The authored contracts: file, id stem, version, and the ids (stem and version) their text mentions besides their own. */
const contracts = files.filter((f) => isGated(rel(f.file))).map((f) => {
  const id = JSON.parse(f.text).$id;
  const own = new RegExp(MENTION.source).exec(id);
  const mentions = [...f.text.matchAll(MENTION)].map((m) => `${m[1]}/v${m[2]}`).filter((m) => m !== `${own?.[1]}/v${own?.[2]}`);
  return { ...f, stem: /** @type {string} */ (own?.[1]), version: Number(own?.[2]), mentions: new Set(mentions) };
});

/** The stems to bump: those named, then every contract that mentions the old id of one already in. */
const bump = new Map(); // stem -> old version
for (const n of named) {
  const found = contracts.find((c) => rel(c.file) === n.replace(/\\/g, '/') || c.stem === n);
  if (!found) throw new Error(`no authored contract is named ${n}`);
  bump.set(found.stem, found.version);
}
for (let grew = true; grew; ) {
  grew = false;
  for (const c of contracts) {
    if (bump.has(c.stem)) continue;
    if ([...bump].some(([stem, version]) => c.mentions.has(`${stem}/v${version}`))) {
      bump.set(c.stem, c.version);
      grew = true;
    }
  }
}

console.log(`${bump.size} contract(s) ${dry ? 'would move' : 'move'} to their next version:`);
for (const [stem, version] of bump) console.log(`  ${stem}  v${version} -> v${version + 1}`);
if (dry) process.exit(0);

let changed = 0;
for (const { file, text } of files) {
  const next = text.replace(MENTION, (whole, stem, version) => (bump.get(stem) === Number(version) ? `${ID_BASE}${stem}/v${Number(version) + 1}.json` : whole));
  if (next !== text) {
    fs.writeFileSync(file, next);
    changed++;
  }
}
console.log(`${changed} file(s) rewritten under ${path.relative(ROOT, CONTRACTS_DIR)}/. Next: node scripts/contracts/generate.mjs`);
