// @ts-check
/**
 * A landscape's logos made into tiles by PhotoCraft, by reference (data/landscapes/<id>.json, contracts/landscape.draft.schema.json). Its list and
 * logos are read where they live, at the pinned commit. Each distinct logo is sized so its longer side is the tile's mark (scripts/vectors.mjs)
 * and placed on a transparent tile by the PhotoCraft CLI. The tiles go to <out>/logos/<logo>.png, never into the repository.
 *
 * Each tile has its vector beside it (<logo>.svg), and a logo drawn in one dark color its white version for a dark ground (<logo>.white.svg and
 * .png). <out>/index.json names every item: its category, subcategory, logo, tile, and the tile's SHA-256. <out>/sheets/<category>-<n>.png lays a
 * category's tiles out for review, 120 to a sheet. A run again makes only what is not made yet (a tile whose prepared logo has the same digest is
 * kept), so an interrupted run goes on where it stopped. A logo that cannot be made is named in the index, with why.
 *
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/landscape.mjs <id> <out-dir> [--limit <n>] [--jobs <n>]
 *
 *   --limit   only the first n logos, in name order (a trial)
 *   --jobs    how many tiles PhotoCraft makes at once (default 4)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { loadLayer } from './layer.mjs';
import { prepared, wrapped, darkOnly } from './vectors.mjs';

const run = promisify(execFile);
const args = process.argv.slice(2);
const option = (/** @type {string} */ flag, /** @type {string} */ fallback) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const limit = Number(option('--limit', '0')), jobs = Number(option('--jobs', '4')), cli = option('--cli', process.env.PHOTOCRAFT_CLI ?? '');
const [id, outArg] = args;
if (!id || !outArg) { console.error('usage: landscape.mjs <id> <out-dir> [--limit <n>] [--jobs <n>]'); process.exit(2); }
if (!cli || !fs.existsSync(cli)) { console.error('PhotoCraft\'s CLI: set PHOTOCRAFT_CLI (or --cli) to photocraft-cli.exe of the release data/layer.json names'); process.exit(2); }
const L = loadLayer(), release = L.layer.photocraft;
const own = L.found.filter((/** @type {string} */ f) => f.includes(`data/landscapes/${id}.json`));
if (own.length) { console.error(own.join('\n')); process.exit(1); }
const S = L.landscapes[id];
if (!S) { console.error(`${id}: none of data/landscapes`); process.exit(2); }
const version = execFileSync(cli, ['--version'], { encoding: 'utf8' }).trim();
if (!version.includes(`${release.version} (${release.commit}`)) { console.error(`${cli} is ${version}; the layer's artwork is made with PhotoCraft ${release.version} (${release.commit})`); process.exit(2); }

const out = path.resolve(outArg), base = `https://raw.githubusercontent.com/${S.from.repo}/${S.from.commit}/`;
fs.mkdirSync(path.join(out, 'logos'), { recursive: true });
fs.mkdirSync(path.join(out, 'sheets'), { recursive: true });
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-landscape-'));

/**
 * The list's items, each with the category and subcategory it stands in (the CNCF landscape.yml form: categories, their subcategories, their
 * items; an item's own name and logo are the fields at its own indent, so nothing nested under it is taken for them).
 * @param {string} yml
 */
function itemsOf(yml) {
  /** @type {{ category: string, subcategory: string, name?: string, logo?: string }[]} */
  const items = [];
  let category = '', subcategory = '', want = '', indent = -1;
  /** @type {any} */ let item = null;
  const unquote = (/** @type {string} */ v) => v.trim().replace(/^(['"])(.*)\1$/, '$2');
  for (const line of yml.split(/\r?\n/)) {
    const m = /^(\s*)(- )?([A-Za-z_]+):\s*(.*)$/.exec(line);
    if (!m) continue;
    const [, space, dash, key, value] = m;
    if (dash && (key === 'category' || key === 'subcategory')) { want = key; item = null; continue; }
    if (dash && key === 'item') { item = { category, subcategory }; items.push(item); indent = space.length + 2; want = ''; continue; }
    if (key === 'name' && want === 'category') { category = unquote(value); want = ''; continue; }
    if (key === 'name' && want === 'subcategory') { subcategory = unquote(value); want = ''; continue; }
    if (item && space.length === indent && (key === 'name' || key === 'logo') && !(key in item)) item[key] = key === 'logo' ? unquote(value).replace(/^\.\//, '') : unquote(value);
  }
  return items;
}

const digest = (/** @type {string} */ file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** A prepared vector placed on a transparent tile by the PhotoCraft CLI, waited out where it refuses for memory. @param {string} svg @param {string} png */
async function placed(svg, png) {
  const file = path.join(scratch, `${createHash('sha256').update(svg).digest('hex').slice(0, 16)}.svg`);
  fs.writeFileSync(file, svg);
  const argv = ['run', '--no-gpu', '--new', JSON.stringify({ width: S.tile.size, height: S.tile.size, background: 'transparent' }),
    '--cmd', 'file.placeEmbedded', '--params', JSON.stringify({ path: file, fit: true, smartObject: false }), '--out', png, '--metadata', 'none'];
  for (let attempt = 1; ; attempt++) {
    try { await run(cli, argv, { maxBuffer: 1 << 24 }); return; } catch (e) {
      const said = String(/** @type {any} */ (e).stderr ?? e).trim().split(/\r?\n/).find((l) => l.startsWith('error')) ?? String(e);
      if (!/not enough working memory/.test(said) || attempt > release.retries) throw new Error(said);
      await new Promise((ok) => setTimeout(ok, release.wait * 1000));
    }
  }
}

/** @template T @param {T[]} list @param {number} n @param {(x: T) => Promise<void>} each */
async function inTurn(list, n, each) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (next < list.length) await each(list[next++]); }));
}

const res = await fetch(base + S.from.list);
if (!res.ok) throw new Error(`${S.from.list}: ${res.status}`);
const items = itemsOf(await res.text()).filter((i) => i.name && i.logo);
const byLogo = new Map();
for (const i of items) byLogo.set(i.logo, [...(byLogo.get(i.logo) ?? []), i]);
let logos = [...byLogo.keys()].sort();
if (limit > 0) logos = logos.slice(0, limit);
console.log(`${S.title} at ${S.from.commit.slice(0, 7)}: ${items.length} items, ${byLogo.size} logos${limit ? `, making the first ${logos.length}` : ''}`);

// What a run before made, kept where the logo it was made from is the same.
const indexFile = path.join(out, 'index.json');
const before = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : { tiles: {} };
/** @type {Record<string, { tile: string, sha256: string, logoSha256: string }>} */
const tiles = {};
/** @type {{ logo: string, why: string }[]} */
const failed = [];
const slug = (/** @type {string} */ logo) => logo.replace(/\.(svg|png)$/i, '').replace(/[^A-Za-z0-9._-]+/g, '-');
let made = 0, kept = 0, done = 0;
await inTurn(logos, jobs, async (logo) => {
  try {
    const r = await fetch(`${base}${S.from.logos}/${encodeURIComponent(logo)}`);
    if (!r.ok) throw new Error(`answered ${r.status}`);
    // A logo the landscape keeps as a PNG is held in a vector document at its own size, as every other is placed.
    const body = /\.png$/i.test(logo) ? wrapped(Buffer.from(await r.arrayBuffer()), logo) : await r.text();
    const svg = prepared(body, S.tile.mark, undefined, logo), logoSha256 = createHash('sha256').update(svg).digest('hex');
    const name = slug(logo), tile = `logos/${name}.png`, vector = `logos/${name}.svg`, png = path.join(out, tile), was = before.tiles?.[logo];
    const same = was && was.logoSha256 === logoSha256;
    // The vector beside its tile; the tile made only where the logo changed or it is missing.
    fs.writeFileSync(path.join(out, vector), svg);
    const keep = same && fs.existsSync(png);
    if (!keep) await placed(svg, png);
    /** @type {any} */
    const entry = { tile, sha256: keep ? was.sha256 : digest(png), vector, logoSha256 };
    // A logo drawn in one dark color gets its white version for a dark ground, as a curated mark does.
    if (darkOnly(svg)) {
      const white = prepared(svg, S.tile.mark, '#FFFFFF', logo), wTile = `logos/${name}.white.png`, wPng = path.join(out, wTile);
      fs.writeFileSync(path.join(out, `logos/${name}.white.svg`), white);
      const keepWhite = same && was.white && fs.existsSync(wPng);
      if (!keepWhite) await placed(white, wPng);
      entry.white = { tile: wTile, sha256: keepWhite ? was.white.sha256 : digest(wPng), vector: `logos/${name}.white.svg` };
    }
    tiles[logo] = entry;
    if (keep) kept += 1; else made += 1;
  } catch (e) {
    failed.push({ logo, why: /** @type {Error} */ (e).message.slice(0, 300) });
  } finally {
    done += 1;
    if (done % 100 === 0) console.log(`${done} of ${logos.length}`);
  }
});

// The index: every item made a tile of, by category, and what could not be made.
const index = {
  landscape: { id: S.id, title: S.title, repo: S.from.repo, commit: S.from.commit, page: S.from.page, terms: S.from.terms },
  tile: S.tile,
  items: items.filter((i) => tiles[/** @type {string} */ (i.logo)]).map((i) => ({ name: i.name, category: i.category, subcategory: i.subcategory, logo: i.logo, tile: tiles[/** @type {string} */ (i.logo)].tile })),
  tiles,
  failed,
};
fs.writeFileSync(indexFile, `${JSON.stringify(index, null, 1)}\n`);

// A review sheet per category: its tiles in name order, 120 to a sheet, 12 across, by PhotoCraft's own contact sheet.
const categories = [...new Set(items.map((i) => i.category))];
for (const category of categories) {
  const own = [...new Set(items.filter((i) => i.category === category && tiles[/** @type {string} */ (i.logo)]).map((i) => i.logo))].sort();
  for (let k = 0; k * 120 < own.length; k++) {
    const part = own.slice(k * 120, k * 120 + 120), columns = 12, rows = Math.ceil(part.length / columns);
    const sheet = path.join(out, 'sheets', `${slug(category.toLowerCase())}-${k + 1}.png`);
    const params = { input: part.map((l) => path.join(out, tiles[/** @type {string} */ (l)].tile)), units: 'pixels', width: columns * 180, height: rows * 180, resolution: 72, columns, rows, caption: false, flatten: true };
    await run(cli, ['run', '--no-gpu', '--new', JSON.stringify({ width: 16, height: 16 }), '--cmd', 'file.automate.contactSheetII', '--params', JSON.stringify(params), '--out', sheet, '--metadata', 'none'], { maxBuffer: 1 << 24 });
  }
}
fs.rmSync(scratch, { recursive: true, force: true });
console.log(`${made} tiles made, ${kept} kept, ${failed.length} not made${failed.length ? `: ${failed.map((f) => f.logo).join(', ')}` : ''}. ${index.items.length} items in ${out}`);
