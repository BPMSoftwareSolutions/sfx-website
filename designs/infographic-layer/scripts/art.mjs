// @ts-check
/**
 * Makes the infographic layer's artwork from its recipes, with PhotoCraft's headless CLI: each recipe (data/recipes/<id>.json, under
 * contracts/recipe.draft.schema.json) is a new document and the commands run on it in order; its PNG is retained once under its SHA-256 digest
 * (data/artwork/<sha256>.png) and recorded in data/artwork.json (its digest, description, producer, recipe and size). The same recipe makes the same
 * bytes: the CLI runs without the GPU and writes no metadata, every noise names its seed and no text is baked in. A digest that changes replaces the
 * PNG it had; a PNG no asset names any more is removed. --check makes every recipe again into a scratch folder and says whether each comes out byte for
 * byte as retained, writing nothing. The CLI is not in the repository: it is the portable release data/layer.json names, found through PHOTOCRAFT_CLI
 * or --cli, and its version is checked against that release first. PhotoCraft sizes its working memory to what the machine has free at the moment and
 * refuses a filter it cannot fit ("not enough working memory … wait for other jobs"); such a refusal is waited out and run again from the start, as
 * many times and as long apart as data/layer.json photocraft says, and a run that is refused every time says so, in PhotoCraft's own words.
 *
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs [<recipe-id> ...]    make these recipes' artwork (default all)
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs --check              make each again and compare, writing nothing
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs <id> --preview <dir>  make it into a folder to look at (throwaway), the catalog untouched
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESIGN, loadLayer, contracts } from './layer.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--cli'), cli = at >= 0 ? args.splice(at, 2)[1] : process.env.PHOTOCRAFT_CLI;
const pv = args.indexOf('--preview'), preview = pv >= 0 ? args.splice(pv, 2)[1] : null;
const check = args.includes('--check'), wanted = args.filter((a) => !a.startsWith('--'));
if (!cli || !fs.existsSync(cli)) { console.error('PhotoCraft\'s CLI: set PHOTOCRAFT_CLI (or --cli) to photocraft-cli.exe of the release data/layer.json names'); process.exit(2); }
const L = loadLayer(), release = L.layer.photocraft;
const version = execFileSync(cli, ['--version'], { encoding: 'utf8' }).trim();
if (!version.includes(`${release.version} (${release.commit}`)) { console.error(`${cli} is ${version}; the recipes are made with PhotoCraft ${release.version} (${release.commit})`); process.exit(2); }
const producer = `PhotoCraft CLI ${release.version} (${release.commit})`;
const recipes = wanted.length ? wanted : Object.keys(L.recipes);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-art-'));
const catalogFile = path.join(DESIGN, 'data/artwork.json'), catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const { validators } = contracts();
let differ = 0;
try {
  for (const id of recipes) try {
    const r = L.recipes[id];
    if (!r) { console.error(`${id}: no such recipe`); differ += 1; continue; }
    if (!validators.recipe(r)) { console.error(`${id}: the recipe breaks its contract`); differ += 1; continue; }
    // One run of the CLI: the new document, each command with its parameters, the PNG with no metadata. Arguments go as an array, never a shell
    // string (a shell would strip the JSON's quotes or rewrite its paths).
    const file = path.join(scratch, `${id}.png`), argv = ['run', '--no-gpu', '--new', JSON.stringify(r.document)];
    for (const [command, params] of r.ops) argv.push('--cmd', command, '--params', JSON.stringify(params));
    argv.push('--out', file, '--metadata', 'none');
    for (let attempt = 1; ; attempt++) {
      try { execFileSync(cli, argv, { stdio: ['ignore', 'ignore', 'pipe'] }); break; } catch (e) {
        const lines = String(/** @type {any} */ (e).stderr ?? e).trim().split(/\r?\n/);
        const said = lines.find((l) => l.startsWith('error')) ?? lines[0];
        if (!/not enough working memory/.test(said) || attempt > release.retries) throw new Error(`${id}: ${said}${attempt > 1 ? ` (after ${attempt} tries)` : ''}`);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, release.wait * 1000);
      }
    }
    const bytes = fs.readFileSync(file), sha256 = createHash('sha256').update(bytes).digest('hex');
    const was = catalog.assets[id];
    if (preview) {
      fs.mkdirSync(preview, { recursive: true });
      fs.copyFileSync(file, path.join(preview, `${id}.png`));
      console.log(`${path.join(preview, `${id}.png`)}: ${sha256} (${bytes.length} bytes)`);
      continue;
    }
    if (check) {
      const same = was && was.sha256 === sha256;
      if (!same) differ += 1;
      console.log(`${id}: ${same ? 'the same bytes' : was ? `made ${sha256}, retained ${was.sha256}` : 'not retained yet'} (${bytes.length} bytes)`);
      continue;
    }
    fs.copyFileSync(file, path.join(DESIGN, 'data/artwork', `${sha256}.png`));
    catalog.assets[id] = { sha256, description: r.description, producer, recipe: id, size: [r.document.width, r.document.height] };
    console.log(`${id}: ${sha256} (${bytes.length} bytes)${was && was.sha256 !== sha256 ? `, replacing ${was.sha256}` : ''}`);
  } catch (e) { console.error(/** @type {Error} */ (e).message); differ += 1; }
  if (!check && !preview) {
    fs.writeFileSync(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`);
    const named = new Set(Object.values(catalog.assets).map((/** @type {any} */ a) => `${a.sha256}.png`));
    for (const name of fs.readdirSync(path.join(DESIGN, 'data/artwork'))) if (!named.has(name)) { fs.rmSync(path.join(DESIGN, 'data/artwork', name)); console.log(`removed ${name}: no asset names it`); }
  }
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
process.exit(differ ? 1 : 0);
