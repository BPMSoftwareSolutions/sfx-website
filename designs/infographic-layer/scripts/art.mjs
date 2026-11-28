// @ts-check
/**
 * Makes the infographic layer's artwork from its recipes, with PhotoCraft's headless CLI: each recipe (<id>.json in a set's recipes folder, data/layer.json
 * photocraft sets, under contracts/recipe.draft.schema.json) is a new document and the commands run on it in order, each motif it uses put in place
 * (layer.mjs recipeOps); its PNG is retained once under its SHA-256 digest (data/artwork/<sha256>.png) and recorded in its set's catalog (its digest,
 * description, producer, recipe and size): the layer's artwork in data/artwork.json, the emblems of the estate's providers in data/emblems.json. The
 * same recipe makes the same bytes: the CLI runs without the GPU and writes no metadata, every noise names its seed and no text is baked in. A digest
 * that changes replaces the PNG it had; a PNG no catalog names any more is removed. --check makes every recipe again into a scratch folder and says whether each comes out byte for
 * byte as retained, writing nothing. The CLI is not in the repository: it is the portable release data/layer.json names, found through PHOTOCRAFT_CLI
 * or --cli, and its version is checked against that release first. PhotoCraft sizes its working memory to what the machine has free at the moment and
 * refuses a filter it cannot fit ("not enough working memory … wait for other jobs"); such a refusal is waited out and run again from the start, as
 * many times and as long apart as data/layer.json photocraft says, and a run that is refused every time says so, in PhotoCraft's own words.
 *
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs [<recipe-id> ...]    make these recipes' artwork (default all)
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs --check              make each again and compare, writing nothing
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs <id> --preview <dir>  make it into a folder to look at (throwaway), the catalog untouched
 *   PHOTOCRAFT_CLI=<photocraft-cli.exe> node designs/infographic-layer/scripts/art.mjs <draft.json> ... --preview <dir>   a recipe not in a set yet,
 *                                                                        held to the same contract and motifs, made only into the folder
 *   ... --preview <dir> --sheet <columns>                               also lay what was made out on one contact sheet (PhotoCraft's own), <dir>/sheet.png
 *   ... --preview <dir> --ground <#rrggbb>                              also each piece over a solid ground, <dir>/<id>-ground.png, to see a cut-out's edge
 *
 * A crop recipe takes its object out of an image supplied to the design (crop.from, where it was given): an outline cuts it to a polygon, and a cut
 * lets PhotoCraft find it (Object Selection in a rectangle, or Select Subject), the polygons it gives filling holes and taking away what stands in
 * front, its edge refined and cleaned of the ground it stood on.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, loadLayer, recipeOps } from './layer.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--cli'), cli = at >= 0 ? args.splice(at, 2)[1] : process.env.PHOTOCRAFT_CLI;
const pv = args.indexOf('--preview'), preview = pv >= 0 ? args.splice(pv, 2)[1] : null;
const sh = args.indexOf('--sheet'), columns = sh >= 0 ? Number(args.splice(sh, 2)[1]) : 0;
if (columns && (!preview || !Number.isInteger(columns) || columns < 1)) { console.error('--sheet <columns> lays out a --preview <dir>'); process.exit(2); }
const gr = args.indexOf('--ground'), ground = gr >= 0 ? args.splice(gr, 2)[1] : null;
if (ground && !(preview && /^#[0-9a-fA-F]{6}$/.test(ground))) { console.error('--ground <#rrggbb> lays a preview over a solid ground: it goes with --preview'); process.exit(2); }
/** @type {string[]} */
const made = [];
const check = args.includes('--check'), wanted = args.filter((a) => !a.startsWith('--'));
if (!cli || !fs.existsSync(cli)) { console.error('PhotoCraft\'s CLI: set PHOTOCRAFT_CLI (or --cli) to photocraft-cli.exe of the release data/layer.json names'); process.exit(2); }
const L = loadLayer(), release = L.layer.photocraft;
const version = execFileSync(cli, ['--version'], { encoding: 'utf8' }).trim();
if (!version.includes(`${release.version} (${release.commit}`)) { console.error(`${cli} is ${version}; the recipes are made with PhotoCraft ${release.version} (${release.commit})`); process.exit(2); }
const producer = `PhotoCraft CLI ${release.version} (${release.commit})`;
const recipes = wanted.length ? wanted : Object.keys(L.recipes);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-art-'));
// Each set's catalog, read once and written once at the end; its PNGs beside it, in artwork/.
const catalogs = new Map((release.sets ?? []).map((/** @type {any} */ s) => [s.catalog, JSON.parse(fs.readFileSync(path.join(ROOT, s.catalog), 'utf8'))]));
const dirOf = (/** @type {string} */ c) => path.join(path.dirname(path.join(ROOT, c)), 'artwork');
let differ = 0;
try {
  for (const item of recipes) try {
    // A draft is a recipe file not in a set yet: it is only ever made into a preview folder.
    const draft = item.endsWith('.json'), r = draft ? JSON.parse(fs.readFileSync(item, 'utf8')) : L.recipes[item], id = draft ? String(r?.id) : item;
    if (!r) { console.error(`${id}: no such recipe`); differ += 1; continue; }
    if (draft && !preview) { console.error(`${item}: a draft recipe is only made into --preview <dir>`); differ += 1; continue; }
    const { ops, found, original } = recipeOps(L, r);
    if (found.length) { console.error(`${id}: ${found.join('; ')}`); differ += 1; continue; }
    const set = draft ? null : L.recipeSet[id], catalog = set ? catalogs.get(set.catalog) : { assets: {} };
    // One run of the CLI: the new document, each command with its parameters, the PNG with no metadata. Arguments go as an array, never a shell
    // string (a shell would strip the JSON's quotes or rewrite its paths).
    const file = path.join(scratch, `${id}.png`), argv = ['run', '--no-gpu'];
    if (r.crop && original) {
      const [x, y] = r.crop.at, { width, height } = r.document;
      const [cropWidth, cropHeight] = r.crop.size ?? [width, height];
      argv.push(original, '--cmd', 'image.crop', '--params', JSON.stringify({ x, y, width: cropWidth, height: cropHeight }));
      if (r.crop.outline) {
        argv.push('--cmd', 'layer.new.layerFromBackground', '--params', '{"ifPresent":true}',
          '--cmd', 'select.lasso', '--params', JSON.stringify({ points: r.crop.outline, polygonal: true, antiAlias: false }),
          '--cmd', 'layer.layerMask.revealSelection');
      }
      if (cropWidth !== width || cropHeight !== height) {
        argv.push('--cmd', 'image.imageSize', '--params', JSON.stringify({ width, height }));
      }
      // A cut: the object found (Object Selection in its rectangle, Select Subject, or its traced outline), its holes and what stands in front of it
      // put right by the polygons, its edge refined and cleaned of the ground, onto a layer of its own with a mask; nothing else shows.
      const cut = r.crop.cut;
      if (cut) {
        const lasso = (/** @type {number[][][]} */ list, /** @type {string} */ mode) => (list ?? []).map((points) => ({ tool: 'lasso', points, mode }));
        const e = cut.edge ?? {}, radius = e.radius ?? 0;
        const find = cut.subject ? ['select.subject', {}] : cut.lasso ? ['select.lasso', { points: cut.lasso, polygonal: true, antiAlias: true }] : ['select.object', { rect: cut.object }];
        argv.push('--cmd', 'layer.new.layerFromBackground', '--params', '{"ifPresent":true}', '--cmd', String(find[0]), '--params', JSON.stringify(find[1]),
          '--cmd', 'select.refineEdge', '--params', JSON.stringify({
            edits: [...lasso(cut.add, 'add'), ...lasso(cut.subtract, 'subtract')],
            radius, smartRadius: radius > 0, smooth: e.smooth ?? 0, contrast: e.contrast ?? 0, shiftEdge: e.shift ?? 0,
            decontaminate: e.decontaminate ?? true, output: 'layerMask',
          }));
      }
    } else {
      argv.push('--new', JSON.stringify(r.document));
      if (original) argv.push('--cmd', 'file.placeEmbedded', '--params', JSON.stringify({ path: original, fit: true, smartObject: false }));
    }
    for (const [command, params] of ops) argv.push('--cmd', command, '--params', JSON.stringify(params));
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
      made.push(path.resolve(preview, `${id}.png`));
      if (ground) {
        // A cut-out over a solid ground, so a fringe of the ground it was cut from, or a hole, shows (ffmpeg: FFMPEG, or ffmpeg on the PATH).
        const [w, h] = [r.document.width, r.document.height], on = path.join(preview, `${id}-ground.png`);
        execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x${ground.slice(1)}:s=${w}x${h}`, '-i', file, '-filter_complex', '[0][1]overlay=0:0', '-frames:v', '1', on]);
        console.log(`${on}: on ${ground}`);
      }
      console.log(`${path.join(preview, `${id}.png`)}: ${sha256} (${bytes.length} bytes)`);
      continue;
    }
    if (check) {
      const same = was && was.sha256 === sha256;
      if (!same) differ += 1;
      console.log(`${id}: ${same ? 'the same bytes' : was ? `made ${sha256}, retained ${was.sha256}` : 'not retained yet'} (${bytes.length} bytes)`);
      continue;
    }
    fs.copyFileSync(file, path.join(dirOf(set.catalog), `${sha256}.png`));
    catalog.assets[id] = { sha256, description: r.description, producer, recipe: id, size: [r.document.width, r.document.height] };
    console.log(`${id}: ${sha256} (${bytes.length} bytes)${was && was.sha256 !== sha256 ? `, replacing ${was.sha256}` : ''}`);
  } catch (e) { console.error(/** @type {Error} */ (e).message); differ += 1; }
  if (preview && columns && made.length) {
    // The contact sheet: each piece in a 180 px cell, in the order made, no captions (the file names are the pieces' ids).
    const rows = Math.ceil(made.length / columns), out = path.resolve(preview, 'sheet.png');
    const params = { input: made, units: 'pixels', width: columns * 180, height: rows * 180, resolution: 72, columns, rows, caption: false, flatten: true };
    execFileSync(cli, ['run', '--no-gpu', '--new', JSON.stringify({ width: 16, height: 16 }), '--cmd', 'file.automate.contactSheetII', '--params', JSON.stringify(params), '--out', out, '--metadata', 'none'], { stdio: ['ignore', 'ignore', 'pipe'] });
    console.log(`${out}: ${made.length} pieces, ${columns} across`);
  }
  if (!check && !preview) {
    for (const [file, c] of catalogs) fs.writeFileSync(path.join(ROOT, file), `${JSON.stringify(c, null, 2)}\n`);
    // The sets share a folder, so a PNG stays while any catalog beside it names it.
    for (const dir of new Set([...catalogs.keys()].map(dirOf))) {
      const named = new Set([...catalogs].filter(([c]) => dirOf(c) === dir).flatMap(([, c]) => Object.values(c.assets).map((/** @type {any} */ a) => `${a.sha256}.png`)));
      for (const name of fs.readdirSync(dir)) if (!named.has(name)) { fs.rmSync(path.join(dir, name)); console.log(`removed ${name}: no catalog names it`); }
    }
  }
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
process.exit(differ ? 1 : 0);
