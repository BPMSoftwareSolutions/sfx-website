// @ts-check
/**
 * Makes the layer's VectorCraft artwork from its recipes (data/layer.json vectorcraft: <id>.json in its recipes folder, under
 * contracts/crafted.draft.schema.json), with VectorCraft's headless CLI: the recipe's steps run in order on a new document, then each layer the recipe
 * names is exported alone (every other layer hidden) as a PNG of the document's full size at the recipe's scale, with a transparent ground. Each PNG is
 * retained once under its SHA-256 (data/artwork/<sha256>.png) and recorded in the vectorcraft catalog as an asset (its digest, description, producer,
 * recipe and size), so a type lays a picture's layers one over another in its box and its rig moves each. The same recipe makes the same bytes: the
 * document's creation time is fixed and no text is baked in. A digest that changes replaces the PNG it had; a PNG no catalog names any more is
 * removed. The CLI is not in the repository: it is the release data/layer.json names (designs/craft-suite/scripts/install.mjs puts it under
 * ~/.local/artcraft), found through VECTORCRAFT_CLI or --cli, and its version is checked first.
 *
 *   VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs [<recipe-id> ...]       make these recipes (default all)
 *   VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs --check                 make each again and compare, writing nothing
 *   VECTORCRAFT_CLI=<vectorcraft-cli> node designs/infographic-layer/scripts/crafted.mjs <id|draft.json> --preview <dir>   make it into <dir> only
 *                                                                        (throwaway): each layer, and the whole picture as <id>.png
 *   ... --preview <dir> --ground <#rrggbb>                               also the whole picture over a solid ground, <id>-ground.png (ffmpeg: FFMPEG,
 *                                                                        or ffmpeg on the PATH), to look at a glow drawn for a dark poster as it stands
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, loadLayer, contracts } from './layer.mjs';

const args = process.argv.slice(2);
const option = (/** @type {string} */ f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const cli = option('--cli') ?? process.env.VECTORCRAFT_CLI, preview = option('--preview'), ground = option('--ground');
const check = args.includes('--check'), wanted = args.filter((a) => !a.startsWith('--'));
if (!cli || !fs.existsSync(cli)) { console.error('VectorCraft\'s CLI: set VECTORCRAFT_CLI (or --cli) to vectorcraft-cli of the release data/layer.json names'); process.exit(2); }
if (check && preview) { console.error('--check compares with the catalog and --preview makes into a folder: one or the other'); process.exit(2); }
if (ground && !(preview && /^#[0-9a-fA-F]{6}$/.test(ground))) { console.error('--ground <#rrggbb> lays a preview over a solid ground: it goes with --preview'); process.exit(2); }
const L = loadLayer(), release = L.layer.vectorcraft;
const version = execFileSync(cli, ['--version'], { encoding: 'utf8' }).trim();
if (!version.endsWith(release.version)) { console.error(`${cli} is ${version}; the recipes are made with VectorCraft ${release.version}`); process.exit(2); }
const producer = `VectorCraft CLI ${release.version}`;
const catalogFile = path.join(ROOT, release.catalog), catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const dir = path.join(path.dirname(catalogFile), 'artwork');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-crafted-'));
const { validators } = contracts();
let differ = 0;
try {
  for (const item of wanted.length ? wanted : Object.keys(L.crafted)) try {
    // A draft is a recipe file not in the folder yet: it is only ever made into a preview folder.
    const draft = item.endsWith('.json'), r = draft ? JSON.parse(fs.readFileSync(item, 'utf8')) : L.crafted[item], id = draft ? String(r?.id) : item;
    if (!r) { console.error(`${id}: no such recipe`); differ += 1; continue; }
    if (draft && !preview) { console.error(`${item}: a draft recipe is only made into --preview <dir>`); differ += 1; continue; }
    if (draft && !validators.crafted(r)) { console.error(`${item}: ${validators.crafted.errors?.map((e) => `${e.instancePath} ${e.message}`).join('; ')}`); differ += 1; continue; }
    // The steps, then each named layer alone: hide the others, export, show them all again. A layer is reached by the id its layer.new step returned.
    const work = path.join(scratch, id);
    fs.mkdirSync(work, { recursive: true });
    const steps = [...r.steps], outs = /** @type {[string, string][]} */ ([]);
    for (const [asset, l] of Object.entries(r.layers)) {
      const at = r.steps.findIndex((/** @type {any} */ s) => s.command === 'layer.new' && s.params?.name === /** @type {any} */ (l).layer);
      if (at < 0) throw new Error(`${id}: ${asset} names layer ${/** @type {any} */ (l).layer}, which no layer.new step makes`);
      const file = path.join(work, `${asset}.png`);
      steps.push({ command: 'layer.hideOthers', params: { id: `$${at}.id` } }, { command: 'document.export', params: { path: file, scale: r.scale } }, { command: 'layer.showAll', params: {} });
      outs.push([asset, file]);
    }
    if (preview) steps.push({ command: 'document.export', params: { path: path.join(work, `${id}.png`), scale: r.scale } });
    fs.writeFileSync(path.join(work, 'steps.json'), JSON.stringify(steps));
    try { execFileSync(cli, ['run', '--commands', path.join(work, 'steps.json')], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }); } catch (e) {
      const said = String(/** @type {any} */ (e).stdout ?? '').split('\n').find((l) => /"error"/.test(l)) ?? String(/** @type {any} */ (e).stderr ?? e).trim().split('\n')[0];
      throw new Error(`${id}: ${said}`);
    }
    const { width, height } = r.steps[0].params, size = [Math.round(width * r.scale), Math.round(height * r.scale)];
    if (preview) {
      fs.mkdirSync(preview, { recursive: true });
      for (const [asset, file] of [...outs, [id, path.join(work, `${id}.png`)]]) {
        fs.copyFileSync(file, path.join(preview, `${asset}.png`));
        console.log(`${path.join(preview, `${asset}.png`)}: ${createHash('sha256').update(fs.readFileSync(file)).digest('hex')}`);
      }
      if (ground) {
        const [w, h] = size, on = path.join(preview, `${id}-ground.png`);
        execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x${ground.slice(1)}:s=${w}x${h}`, '-i', path.join(work, `${id}.png`), '-filter_complex', '[0][1]overlay=0:0', '-frames:v', '1', on]);
        console.log(`${on}: on ${ground}`);
      }
      continue;
    }
    for (const [asset, file] of outs) {
      const bytes = fs.readFileSync(file), sha256 = createHash('sha256').update(bytes).digest('hex'), was = catalog.assets[asset];
      if (check) {
        const same = was && was.sha256 === sha256;
        if (!same) differ += 1;
        console.log(`${asset}: ${same ? 'the same bytes' : was ? `made ${sha256}, retained ${was.sha256}` : 'not retained yet'} (${bytes.length} bytes)`);
        continue;
      }
      fs.copyFileSync(file, path.join(dir, `${sha256}.png`));
      catalog.assets[asset] = { sha256, description: r.layers[asset].description, producer, recipe: id, size };
      console.log(`${asset}: ${sha256} (${bytes.length} bytes)${was && was.sha256 !== sha256 ? `, replacing ${was.sha256}` : ''}`);
    }
  } catch (e) { console.error(/** @type {Error} */ (e).message); differ += 1; }
  if (!check && !preview) {
    // The catalog is shared with PhotoCraft's set: a VectorCraft asset whose recipe no longer makes it leaves it, and the folder keeps only what some
    // catalog beside it names.
    for (const [asset, a] of Object.entries(catalog.assets)) if (/** @type {any} */ (a).producer.startsWith('VectorCraft') && !L.crafted[/** @type {any} */ (a).recipe]?.layers?.[asset]) delete catalog.assets[asset];
    fs.writeFileSync(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`);
    const beside = L.layer.artwork.map((/** @type {string} */ c) => path.join(ROOT, c)).filter((/** @type {string} */ c) => path.join(path.dirname(c), 'artwork') === dir);
    const named = new Set(beside.flatMap((/** @type {string} */ c) => Object.values(JSON.parse(fs.readFileSync(c, 'utf8')).assets).map((/** @type {any} */ a) => `${a.sha256}.png`)));
    for (const name of fs.readdirSync(dir)) if (!named.has(name)) { fs.rmSync(path.join(dir, name)); console.log(`removed ${name}: no catalog names it`); }
  }
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
process.exit(differ ? 1 : 0);
