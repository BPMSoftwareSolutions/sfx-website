// @ts-check
/**
 * Everything the craft-suite design keeps, checked in seconds, with no app run and no network; it prints one line for each check and exits 1 when
 * anything is found:
 *
 *   - every data file holds its draft contract (data/<name>.json under contracts/<name>.draft.schema.json);
 *   - every kept icon is its digest (data/marks/<sha256>.png), every app the suite pins has a mark (kept or withheld), and nothing else sits in data/marks;
 *   - every recipe holds the recipe contract, names a pinned app with a driver, and takes inputs only from outputs other recipes make, with no cycle;
 *   - every recipe is made, every kept output is its digest in data/made, and nothing else sits there;
 *   - the page stands every pinned app, features only recipes, and draws only glyphs of the app's icon set.
 *
 *   node designs/craft-suite/scripts/check.mjs
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { pathToFileURL } from 'node:url';
import { DESIGN, ROOT } from './suite.mjs';

const started = Date.now();
const json = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(path.join(DESIGN, p), 'utf8'));
const sha = (/** @type {string} */ p) => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
let found = 0;
const report = (/** @type {string} */ what, /** @type {string[]} */ list, /** @type {string} */ held) => {
  found += list.length;
  console.log(list.length ? `${what}: ${list.length} found\n  ${list.join('\n  ')}` : `${what}: holds (${held})`);
};

// Each data file and its contract.
const ajv = new Ajv2020({ allErrors: true, strict: false });
const data = fs.readdirSync(path.join(DESIGN, 'data')).filter((f) => f.endsWith('.json'));
const broken = [];
for (const f of data) {
  const name = f.replace(/\.json$/, ''), contract = `contracts/${name}.draft.schema.json`;
  if (!fs.existsSync(path.join(DESIGN, contract))) { broken.push(`data/${f}: no contract (${contract})`); continue; }
  const valid = ajv.compile(json(contract));
  if (!valid(json(`data/${f}`))) broken.push(`data/${f}: ${ajv.errorsText(valid.errors, { separator: '; ' })}`);
}
report('data holds its contracts', broken, `${data.length} files`);

// The apps' icons.
const suite = json('data/suite.json'), marks = json('data/marks.json').marks, dir = path.join(DESIGN, 'data/marks');
const iconFound = [];
for (const app of Object.keys(suite.apps)) if (!marks[app]) iconFound.push(`${app}: no mark, kept or withheld`);
const kept = new Set();
for (const [app, m] of Object.entries(marks)) {
  if (!suite.apps[app]) iconFound.push(`${app}: a mark for an app the suite does not pin`);
  if (!m.sha256) continue;
  const p = path.join(dir, `${m.sha256}.png`);
  kept.add(`${m.sha256}.png`);
  if (!fs.existsSync(p)) iconFound.push(`${app}: data/marks/${m.sha256}.png is missing`);
  else if (sha(p) !== m.sha256) iconFound.push(`${app}: data/marks/${m.sha256}.png is not its digest`);
}
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (!kept.has(f)) iconFound.push(`data/marks/${f}: no mark names it`);
report('icons', iconFound, `${kept.size} kept, ${Object.values(marks).filter((m) => m.withheld).length} withheld`);

// The recipes: each holds the recipe contract, names a pinned app with a driver, and takes inputs only from outputs other recipes make, with no cycle.
const apps = json('data/apps.json').apps, rdir = path.join(DESIGN, 'data/recipes');
const recipes = new Map(fs.existsSync(rdir) ? fs.readdirSync(rdir).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), json(`data/recipes/${f}`)]) : []);
const validRecipe = ajv.compile(json('contracts/recipe.draft.schema.json'));
const recipeFound = [];
for (const [id, r] of recipes) {
  if (!validRecipe(r)) { recipeFound.push(`${id}: ${ajv.errorsText(validRecipe.errors, { separator: '; ' })}`); continue; }
  if (!suite.apps[r.app]) recipeFound.push(`${id}: app ${r.app} is not pinned`);
  else if (!apps[r.app]) recipeFound.push(`${id}: app ${r.app} has no driver`);
  for (const [name, ref] of Object.entries(r.inputs ?? {})) {
    const up = recipes.get(/** @type {any} */ (ref).recipe);
    if (!up) recipeFound.push(`${id}: input ${name} names recipe ${/** @type {any} */ (ref).recipe}, which does not exist`);
    else if (!up.outputs?.[/** @type {any} */ (ref).output]) recipeFound.push(`${id}: input ${name} names an output ${/** @type {any} */ (ref).recipe} does not make`);
  }
}
const cycle = (/** @type {string} */ id, /** @type {string[]} */ stack) => {
  if (stack.includes(id)) return [...stack, id];
  for (const ref of Object.values(recipes.get(id)?.inputs ?? {})) { const c = cycle(/** @type {any} */ (ref).recipe, [...stack, id]); if (c) return c; }
  return null;
};
for (const id of recipes.keys()) { const c = cycle(id, []); if (c) { recipeFound.push(`a cycle of inputs: ${c.join(' → ')}`); break; } }
report('recipes', recipeFound, `${recipes.size} recipes`);

// The catalog: every recipe made, every entry a recipe's, every kept output its digest in data/made, and nothing else there.
const made = fs.existsSync(path.join(DESIGN, 'data/made.json')) ? json('data/made.json').recipes : {};
const madeDir = path.join(DESIGN, 'data/made'), keptFiles = new Set(), madeFound = [];
for (const id of recipes.keys()) if (!made[id]) madeFound.push(`${id}: not made (node designs/craft-suite/scripts/craft.mjs ${id})`);
for (const [id, m] of Object.entries(made)) {
  const r = recipes.get(id);
  if (!r) { madeFound.push(`${id}: in the catalog, but no recipe`); continue; }
  for (const [name, o] of Object.entries(/** @type {any} */ (m).outputs)) {
    if (!r.outputs[name]) madeFound.push(`${id}: the catalog has an output ${name} its recipe does not make`);
    if (!o.kept) continue;
    const f = `${o.sha256}${path.extname(o.file).toLowerCase()}`;
    keptFiles.add(f);
    if (!fs.existsSync(path.join(madeDir, f))) madeFound.push(`${id}: data/made/${f} is missing`);
    else if (sha(path.join(madeDir, f)) !== o.sha256) madeFound.push(`${id}: data/made/${f} is not its digest`);
  }
}
for (const f of fs.existsSync(madeDir) ? fs.readdirSync(madeDir) : []) if (!keptFiles.has(f)) madeFound.push(`data/made/${f}: no output names it`);
report('made', madeFound, `${Object.keys(made).length} made, ${keptFiles.size} files kept`);

// The page: every pinned app stands in its order, every featured piece is a recipe, and every glyph is one of the app's icon set.
const page = json('data/page.json'), pageFound = [];
const { iconNames } = await import(pathToFileURL(path.join(ROOT, 'src/views/workbench/icons.js')).href);
for (const app of Object.keys(suite.apps)) if (!page.order.includes(app)) pageFound.push(`order: ${app} is pinned but not placed`);
for (const app of page.order) if (!suite.apps[app]) pageFound.push(`order: ${app} is not pinned`);
for (const id of page.featured) if (!recipes.has(id)) pageFound.push(`featured: ${id} is not a recipe`);
const glyphs = [...Object.values(page.glyphs.feeds), ...Object.entries(page.glyphs).filter(([k]) => k !== 'feeds').map(([, v]) => v)];
for (const g of glyphs) if (!iconNames.includes(g)) pageFound.push(`glyph ${g} is not in src/views/workbench/icons.js`);
report('page', pageFound, `${page.order.length} apps placed, ${glyphs.length} glyphs`);

console.log(`\n${found ? `${found} found` : 'everything holds'} in ${Date.now() - started} ms`);
process.exit(found ? 1 : 0);
